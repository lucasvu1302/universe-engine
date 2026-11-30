import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react';
import { readSrc } from '@/tests/helpers/repoPaths';

let vector3ConstructCount = 0;

vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  class TrackedVector3 extends actual.Vector3 {
    constructor(x?: number, y?: number, z?: number) {
      super(x, y, z);
      vector3ConstructCount++;
    }
  }
  return {
    ...actual,
    Vector3: TrackedVector3,
  };
});

vi.mock('@react-three/fiber', () => ({
  useFrame: vi.fn(),
  useThree: vi.fn(() => ({
    camera: { position: { x: 0, y: 0, z: 10 } },
    gl: { domElement: document.createElement('canvas') },
  })),
}));

import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  SLINGSHOT_PRESETS,
  solveGravityAssistSequence,
  type SlingshotPresetId,
} from '@/engine/ephemeris/GravityAssistPhysics';
import { GravityAssistOverlay } from '@/entities/Missions/GravityAssistOverlay';
import { MissionPlannerExtendedTabs } from '@/ui/SolarSystem/MissionPlannerExtendedTabs';
import { WebXRTabletopRig } from '@/entities/XR/WebXRTabletopRig';
import { WebXRSpatialHUD } from '@/ui/Core/WebXRSpatialHUD';
import {
  WebXRManager,
  MIN_AR_TABLETOP_SCALE,
  MAX_AR_TABLETOP_SCALE,
} from '@/engine/xr/WebXRManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { SpatialSceneAudioDirector } from '@/engine/audio/SpatialSceneAudioDirector';
import { useAppStore } from '@/stores/useAppStore';

describe('Waves 49..51 — Multi-planet Gravity Assist, WebXR Tabletop Rig & 3D HRTF Spatial Audio', () => {
  beforeEach(() => {
    useAppStore.setState({
      soundEnabled: false,
      injectedOrbits: [],
    });
    SpatialSceneAudioDirector.getInstance().reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('R7.a & R7.b: Patched-Conic Gravity Assist Physics', () => {
    it('exports all 4 required mission presets with authentic encounter sequences', () => {
      const ids = SLINGSHOT_PRESETS.map((p) => p.id);
      expect(ids).toEqual(['voyager_2', 'cassini_vvejga', 'juice', 'solar_oberth']);

      const voyager = solveGravityAssistSequence('voyager_2', 4.0);
      expect(voyager.sequence).toEqual(['earth', 'jupiter', 'saturn', 'uranus', 'neptune']);
      expect(voyager.encounters.length).toBeGreaterThanOrEqual(3);
      expect(voyager.legs.length).toBe(4);
      expect(voyager.totalDeltaVKms).toBeGreaterThan(0);
      expect(voyager.days).toBeGreaterThan(1000);
    });

    it('R7.a: lowering voyager_2 Jupiter flybyAltitudeRadii from 10 to 4 strictly increases turning angle, Δv gain, and updates outgoing Saturn leg', () => {
      const highFlyby = solveGravityAssistSequence('voyager_2', 10);
      const lowFlyby = solveGravityAssistSequence('voyager_2', 4);

      const jupHigh = highFlyby.encounters.find((e) => e.bodyId === 'jupiter');
      const jupLow = lowFlyby.encounters.find((e) => e.bodyId === 'jupiter');
      expect(jupHigh).toBeDefined();
      expect(jupLow).toBeDefined();

      expect(jupLow!.turnAngleDeg).toBeGreaterThan(jupHigh!.turnAngleDeg);
      expect(jupLow!.deltaVGainKms).toBeGreaterThan(jupHigh!.deltaVGainKms);
      expect(lowFlyby.primaryTurnAngleDeg).toBeGreaterThan(highFlyby.primaryTurnAngleDeg);
      expect(lowFlyby.deltaVGainKms).toBeGreaterThan(highFlyby.deltaVGainKms);

      // Outgoing leg toward Saturn (jupiter -> saturn) must update
      const satLegHigh = highFlyby.legs.find((l) => l.fromId === 'jupiter' && l.toId === 'saturn');
      const satLegLow = lowFlyby.legs.find((l) => l.fromId === 'jupiter' && l.toId === 'saturn');
      expect(satLegHigh).toBeDefined();
      expect(satLegLow).toBeDefined();
      expect(satLegLow!.turnAngleDeg).toBeGreaterThan(satLegHigh!.turnAngleDeg);
      expect(satLegLow!.points).not.toEqual(satLegHigh!.points);
    });

    it('R7.b (neg): triggers collisionWarning and blocks launch when flybyAltitudeRadii < 1.05 or crosses planetary main rings', () => {
      // Safe clearance at 4.0 Rp
      const safe = solveGravityAssistSequence('voyager_2', 4.0);
      expect(safe.collisionWarning).toBe(false);
      expect(safe.launchAllowed).toBe(true);

      // Surface/atmosphere impact (< 1.05 Rp)
      const impact = solveGravityAssistSequence('voyager_2', 0.95);
      expect(impact.collisionWarning).toBe(true);
      expect(impact.launchAllowed).toBe(false);
      expect(impact.collisionReasonEn).toBeTruthy();
      expect(impact.collisionReasonVi).toBeTruthy();

      // Saturn main ring zone (1.24..2.27 Rp)
      const saturnRingCross = solveGravityAssistSequence('cassini_vvejga', 1.75);
      expect(saturnRingCross.collisionWarning).toBe(true);
      expect(saturnRingCross.launchAllowed).toBe(false);
      expect(saturnRingCross.collisionReasonEn?.toLowerCase()).toContain('ring');
      expect(saturnRingCross.collisionReasonVi?.toLowerCase()).toContain('vành');

      // Jupiter / Uranus ring hazard zone also flagged
      const voyagerRingCross = solveGravityAssistSequence('voyager_2', 1.55);
      expect(voyagerRingCross.collisionWarning).toBe(true);
      expect(voyagerRingCross.launchAllowed).toBe(false);
    });

    it('computes finite results for all 4 presets across boundary altitudes', () => {
      const presets: SlingshotPresetId[] = ['voyager_2', 'cassini_vvejga', 'juice', 'solar_oberth'];
      for (const id of presets) {
        const res = solveGravityAssistSequence(id, 4.5);
        expect(Number.isFinite(res.deltaVGainKms)).toBe(true);
        expect(Number.isFinite(res.totalDeltaVKms)).toBe(true);
        expect(Number.isFinite(res.days)).toBe(true);
        expect(res.legs.length).toBeGreaterThanOrEqual(2);
      }
    });
  });

  describe('GravityAssistOverlay GPU & Invariant Discipline', () => {
    it('returns null when visible is false and disposes GPU resources on unmount when visible', () => {
      const { container, unmount } = render(
        React.createElement(GravityAssistOverlay, { visible: false })
      );
      expect(container.firstChild).toBeNull();
      unmount();

      const disposeGeoSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
      const disposeMatSpy = vi.spyOn(THREE.Material.prototype, 'dispose');

      const mounted = render(
        React.createElement(GravityAssistOverlay, {
          visible: true,
          presetId: 'voyager_2',
          flybyAltitudeRadii: 1.5,
        })
      );
      expect(mounted.container.firstChild).not.toBeNull();
      mounted.unmount();

      expect(disposeGeoSpy).toHaveBeenCalled();
      expect(disposeMatSpy).toHaveBeenCalled();

      const overlaySrc = readSrc('entities/Missions/GravityAssistOverlay.tsx');
      expect(overlaySrc).not.toContain('<pointLight');
      expect(overlaySrc).not.toContain('<spotLight');
      expect(overlaySrc).toContain('NOOP_RAYCAST');
      expect(overlaySrc).toContain('.dispose()');
    });

    it('runs GravityAssistOverlay useFrame loop with zero Vector3 allocations', () => {
      const mockedUseFrame = vi.mocked(useFrame);
      mockedUseFrame.mockClear();

      const { unmount } = render(
        React.createElement(GravityAssistOverlay, {
          visible: true,
          presetId: 'voyager_2',
          flybyAltitudeRadii: 4.0,
        })
      );

      expect(mockedUseFrame).toHaveBeenCalled();
      const frameCb = mockedUseFrame.mock.calls[mockedUseFrame.mock.calls.length - 1][0];
      const fakeState = { clock: { elapsedTime: 0 } } as unknown as Parameters<typeof frameCb>[0];

      vector3ConstructCount = 0;
      for (let i = 0; i < 60; i++) {
        (fakeState.clock as { elapsedTime: number }).elapsedTime = i * 0.016;
        frameCb(fakeState, 0.016);
      }
      expect(vector3ConstructCount).toBe(0);
      unmount();
    });
  });

  describe('R7 & R8.a: MissionPlannerExtendedTabs Slingshot Tab', () => {
    it('renders 4th slingshot tab, switches presets, adjusts periapsis slider, and shows collision warning on hazard', () => {
      render(
        React.createElement(
          MissionPlannerExtendedTabs,
          { isVi: false },
          React.createElement('div', null, 'Hohmann Content')
        )
      );

      const slingshotTab = screen.getByTestId('planner-tab-slingshot');
      expect(slingshotTab).toBeTruthy();
      fireEvent.click(slingshotTab);

      const panel = screen.getByTestId('slingshot-panel');
      expect(panel).toBeTruthy();

      expect(screen.getByTestId('slingshot-preset-voyager_2')).toBeTruthy();
      expect(screen.getByTestId('slingshot-preset-cassini_vvejga')).toBeTruthy();
      expect(screen.getByTestId('slingshot-preset-juice')).toBeTruthy();
      expect(screen.getByTestId('slingshot-preset-solar_oberth')).toBeTruthy();

      const slider = screen.getByTestId('slingshot-altitude-slider') as HTMLInputElement;
      expect(slider).toBeTruthy();

      // Safe altitude -> no collision warning
      fireEvent.change(slider, { target: { value: '6.0' } });
      expect(screen.queryByTestId('slingshot-collision-warning')).toBeNull();

      // Impact altitude (< 1.05) -> shows collision warning and blocked launch indicator
      fireEvent.change(slider, { target: { value: '0.95' } });
      expect(screen.getByTestId('slingshot-collision-warning')).toBeTruthy();
      expect(screen.getByTestId('slingshot-launch-blocked')).toBeTruthy();
    });

    it('keeps English labels free of Vietnamese diacritics and renders cleanly in VI mode', () => {
      const viRegex = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;

      const enRender = render(
        React.createElement(
          MissionPlannerExtendedTabs,
          { isVi: false, slingshotFlybyAltitudeRadii: 0.9 },
          React.createElement('div', null, 'Child')
        )
      );
      fireEvent.click(screen.getByTestId('planner-tab-slingshot'));
      expect(screen.getByTestId('slingshot-panel').textContent).not.toMatch(viRegex);
      enRender.unmount();

      render(
        React.createElement(
          MissionPlannerExtendedTabs,
          { isVi: true, slingshotFlybyAltitudeRadii: 0.9 },
          React.createElement('div', null, 'Child')
        )
      );
      fireEvent.click(screen.getByTestId('planner-tab-slingshot'));
      expect(screen.getByTestId('slingshot-collision-warning').textContent).toBeTruthy();
    });
  });

  describe('R7: WebXRTabletopRig & WebXRSpatialHUD Preview Toggle', () => {
    it('applies tabletop scale in [0.002, 0.05] and elevation offset when previewActive is true', () => {
      const xr = WebXRManager.getInstance();
      xr.setTabletopScale(0.015);
      xr.setTabletopElevationM(1.1);

      const { container, rerender, unmount } = render(
        React.createElement(
          WebXRTabletopRig,
          { previewActive: true },
          React.createElement('mesh', { name: 'child-planet' })
        )
      );

      const rigGroup = container.querySelector('[name="webxr-tabletop-rig"]');
      expect(rigGroup).not.toBeNull();
      const scaleAttr = rigGroup!.getAttribute('scale');
      expect(scaleAttr).toBeTruthy();
      const parsedScale = Number(scaleAttr!.split(',')[0]);
      expect(parsedScale).toBeGreaterThanOrEqual(MIN_AR_TABLETOP_SCALE);
      expect(parsedScale).toBeLessThanOrEqual(MAX_AR_TABLETOP_SCALE);
      expect(parsedScale).toBeCloseTo(0.015, 4);

      const posAttr = rigGroup!.getAttribute('position');
      expect(posAttr).toBe('0,1.1,-1.1');

      // When previewActive is false and no active AR session, resets to [1,1,1] at origin
      rerender(
        React.createElement(
          WebXRTabletopRig,
          { previewActive: false },
          React.createElement('mesh', { name: 'child-planet' })
        )
      );
      expect(rigGroup!.getAttribute('scale')).toBe('1,1,1');
      expect(rigGroup!.getAttribute('position')).toBe('0,0,0');

      unmount();

      const rigSrc = readSrc('entities/XR/WebXRTabletopRig.tsx');
      expect(rigSrc).not.toContain('<pointLight');
      expect(rigSrc).not.toContain('<spotLight');
      expect(rigSrc).toContain('NOOP_RAYCAST');
      expect(rigSrc).toContain('.dispose()');
    });

    it('runs WebXRTabletopRig useFrame loop with zero Vector3 allocations', () => {
      const mockedUseFrame = vi.mocked(useFrame);
      mockedUseFrame.mockClear();

      const { unmount } = render(
        React.createElement(
          WebXRTabletopRig,
          { previewActive: true },
          React.createElement('mesh', { name: 'child-planet' })
        )
      );

      expect(mockedUseFrame).toHaveBeenCalled();
      const frameCb = mockedUseFrame.mock.calls[mockedUseFrame.mock.calls.length - 1][0];
      const fakeState = { clock: { elapsedTime: 0 } } as unknown as Parameters<typeof frameCb>[0];

      vector3ConstructCount = 0;
      for (let i = 0; i < 60; i++) {
        (fakeState.clock as { elapsedTime: number }).elapsedTime = i * 0.016;
        frameCb(fakeState, 0.016);
      }
      expect(vector3ConstructCount).toBe(0);
      unmount();
    });

    it('renders desktop tabletop preview toggle in WebXRSpatialHUD while preserving VR/AR controls', () => {
      const onToggle = vi.fn();
      render(
        React.createElement(WebXRSpatialHUD, {
          isOpen: true,
          tabletopPreview: false,
          onToggleTabletopPreview: onToggle,
        })
      );

      expect(screen.getByTestId('webxr-enter-vr')).toBeTruthy();
      expect(screen.getByTestId('webxr-enter-ar')).toBeTruthy();

      const toggle = screen.getByTestId('webxr-tabletop-preview-toggle');
      expect(toggle).toBeTruthy();
      fireEvent.click(toggle);
      expect(onToggle).toHaveBeenCalledWith(true);
    });
  });

  describe('R7 & INV3: SpatialSceneAudioDirector <= 15 Hz & Zero Vector3 Allocations', () => {
    it('throttles updateSpatialListener calls to <= 15 Hz across 60 frames (1000ms) with zero Vector3 allocations', () => {
      const audio = AudioManager.getInstance();
      const updateSpy = vi.spyOn(audio, 'updateSpatialListener').mockImplementation(() => {});

      const director = SpatialSceneAudioDirector.getInstance();
      const pos = new THREE.Vector3(10, 20, 30);
      const fwd = new THREE.Vector3(0, 0, -1);
      const up = new THREE.Vector3(0, 1, 0);

      vector3ConstructCount = 0;

      // Simulate 60 frames @ 60fps across 1000ms
      let nowMs = 1000;
      for (let frame = 0; frame < 60; frame++) {
        pos.x = 10 + frame * 0.5;
        director.updateFromCamera(pos, fwd, up, nowMs, true);
        nowMs += 16.666;
      }

      expect(updateSpy).toHaveBeenCalled();
      expect(updateSpy.mock.calls.length).toBeLessThanOrEqual(15);
      expect(vector3ConstructCount).toBe(0);
    });

    it('is a safe no-op when disabled and throttles triggerLandmarkCue safely', () => {
      const audio = AudioManager.getInstance();
      const updateSpy = vi.spyOn(audio, 'updateSpatialListener').mockImplementation(() => {});
      const cueSpy = vi.spyOn(audio, 'playSpatialCue').mockImplementation(() => true);

      const director = SpatialSceneAudioDirector.getInstance();

      // Disabled -> zero calls
      director.updateFromCamera([1, 2, 3], [0, 0, -1], [0, 1, 0], 5000, false);
      expect(updateSpy).not.toHaveBeenCalled();

      expect(director.triggerLandmarkCue('jupiter', [140, 0, 0], false, 5000)).toBe(false);
      expect(cueSpy).not.toHaveBeenCalled();

      // Enabled -> fires once, then throttles rapid repeat within cooldown
      expect(director.triggerLandmarkCue('jupiter', [140, 0, 0], true, 5000)).toBe(true);
      expect(director.triggerLandmarkCue('jupiter', [140, 0, 0], true, 5020)).toBe(false);
      expect(cueSpy).toHaveBeenCalledTimes(1);
    });
  });
});
