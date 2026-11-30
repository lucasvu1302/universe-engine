import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, fireEvent, screen, cleanup } from '@testing-library/react';
import { readSrc } from '@/tests/helpers/repoPaths';

const vector3Tracker = vi.hoisted(() => ({ count: 0 }));

vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  class TrackedVector3 extends actual.Vector3 {
    constructor(x?: number, y?: number, z?: number) {
      super(x, y, z);
      vector3Tracker.count++;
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
    camera: new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 80000),
    scene: new THREE.Scene(),
    gl: { domElement: document.createElement('canvas') },
  })),
  Canvas: ({ children }: { children?: React.ReactNode }) => React.createElement('div', null, children),
}));

import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useAppStore } from '@/stores/useAppStore';
import { SANDBOX_BOUNDS, usePlanetSandboxStore } from '@/stores/usePlanetSandboxStore';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { CameraManager } from '@/engine/camera/CameraManager';
import { decodeCosmosHash, encodeCosmosHash } from '@/engine/share/CosmosUrlCodec';
import { TrojanKuiperLayer } from '@/entities/Asteroids/TrojanKuiperLayer';
import { TargetHUD } from '@/ui/SolarSystem/TargetHUD';
import { ObservatoryMegaHub } from '@/ui/Core/ObservatoryMegaHub';
import { CommandPalette } from '@/ui/Core/CommandPalette';
import { MissionPlannerExtendedTabs } from '@/ui/SolarSystem/MissionPlannerExtendedTabs';
import { GalaxyAtlasHUD } from '@/ui/SolarSystem/GalaxyAtlasHUD';
import { useI18nStore } from '@/i18n';
import { en } from '@/i18n/locales/en';
import { vi as viLocale } from '@/i18n/locales/vi';

describe('Waves 40..51 Full System Integration (T7)', () => {
  beforeEach(() => {
    localStorage.clear();
    useI18nStore.getState().setLanguage('en');
    usePlanetSandboxStore.getState().resetAllSandboxes();
    ModeOrchestrator.getInstance().exitAllModes();
    useAppStore.setState({
      targetId: 'earth',
      hoveredId: null,
      cameraMode: 'ORBIT',
      soundEnabled: false,
      isCommandPaletteOpen: false,
      exoplanetSystemId: 'alpha_centauri',
      earthObservatoryId: 'mauna_kea',
      skyCoordGridMode: 'off',
      precessionYear: 2000,
      showPrecessionTrail: false,
      galaxyAtlasSelectedId: null,
      slingshotPresetId: 'voyager_2',
      slingshotFlybyAltitudeRadii: 4.0,
      slingshotTabActive: false,
      webXrTabletopPreview: false,
      spatialAudioEnabled: false,
      recentExperiences: [],
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('1. Store Extensions, Defaults, Clamping & TelescopeTargetId Invariant', () => {
    it('keeps TelescopeTargetId completely unchanged in useAppStore', () => {
      const storeSrc = readSrc('stores/useAppStore.ts');
      expect(storeSrc).toContain(
        "export type TelescopeTargetId = 'none' | 'saturn' | 'jupiter' | 'orion_m42';"
      );
      expect(useAppStore.getState().planetariumTelescopeTarget).toBe('none');
    });

    it('initializes and clamps new Waves 40..51 fields in useAppStore', () => {
      const st = useAppStore.getState() as unknown as Record<string, unknown>;
      expect(st.exoplanetSystemId).toBe('alpha_centauri');
      expect(st.earthObservatoryId).toBe('mauna_kea');
      expect(st.skyCoordGridMode).toBe('off');
      expect(st.precessionYear).toBe(2000);
      expect(st.showPrecessionTrail).toBe(false);
      expect(st.galaxyAtlasSelectedId).toBeNull();
      expect(st.slingshotPresetId).toBe('voyager_2');
      expect(st.slingshotFlybyAltitudeRadii).toBe(4.0);
      expect(st.slingshotTabActive).toBe(false);
      expect(st.webXrTabletopPreview).toBe(false);
      expect(st.spatialAudioEnabled).toBe(false);

      (st.setExoplanetSystemId as (v: string) => void)('j1407_system');
      expect((useAppStore.getState() as unknown as { exoplanetSystemId: string }).exoplanetSystemId).toBe(
        'j1407_system'
      );

      (st.setEarthObservatoryId as (v: string) => void)('atacama_alma');
      expect(
        (useAppStore.getState() as unknown as { earthObservatoryId: string }).earthObservatoryId
      ).toBe('atacama_alma');

      (st.setSkyCoordGridMode as (v: string) => void)('equatorial');
      expect(
        (useAppStore.getState() as unknown as { skyCoordGridMode: string }).skyCoordGridMode
      ).toBe('equatorial');

      const setPrecYear = st.setPrecessionYear as (y: number) => void;
      setPrecYear(-99999);
      expect((useAppStore.getState() as unknown as { precessionYear: number }).precessionYear).toBe(-13000);
      setPrecYear(99999);
      expect((useAppStore.getState() as unknown as { precessionYear: number }).precessionYear).toBe(15000);
      setPrecYear(Number.NaN);
      expect((useAppStore.getState() as unknown as { precessionYear: number }).precessionYear).toBe(2000);

      const setSlingAlt = st.setSlingshotFlybyAltitudeRadii as (r: number) => void;
      setSlingAlt(0.1);
      expect(
        (useAppStore.getState() as unknown as { slingshotFlybyAltitudeRadii: number })
          .slingshotFlybyAltitudeRadii
      ).toBe(0.8);
      setSlingAlt(80);
      expect(
        (useAppStore.getState() as unknown as { slingshotFlybyAltitudeRadii: number })
          .slingshotFlybyAltitudeRadii
      ).toBe(25.0);
      setSlingAlt(Number.NaN);
      expect(
        (useAppStore.getState() as unknown as { slingshotFlybyAltitudeRadii: number })
          .slingshotFlybyAltitudeRadii
      ).toBe(4.0);

      (st.setShowPrecessionTrail as (v: boolean) => void)(true);
      (st.setGalaxyAtlasSelectedId as (v: string | null) => void)('sgr_a_star');
      (st.setSlingshotPresetId as (v: string) => void)('cassini_vvejga');
      (st.setSlingshotTabActive as (v: boolean) => void)(true);
      (st.setWebXrTabletopPreview as (v: boolean) => void)(true);
      (st.setSpatialAudioEnabled as (v: boolean) => void)(true);

      const updated = useAppStore.getState() as unknown as Record<string, unknown>;
      expect(updated.showPrecessionTrail).toBe(true);
      expect(updated.galaxyAtlasSelectedId).toBe('sgr_a_star');
      expect(updated.slingshotPresetId).toBe('cassini_vvejga');
      expect(updated.slingshotTabActive).toBe(true);
      expect(updated.webXrTabletopPreview).toBe(true);
      expect(updated.spatialAudioEnabled).toBe(true);

      // Invalid enum values must be rejected without corrupting state (allowing null for galaxyAtlasSelectedId)
      (st.setExoplanetSystemId as (v: string) => void)('invalid_exo_system');
      (st.setEarthObservatoryId as (v: string) => void)('invalid_observatory');
      (st.setSkyCoordGridMode as (v: string) => void)('invalid_grid_mode');
      (st.setGalaxyAtlasSelectedId as (v: string | null) => void)('invalid_landmark');
      (st.setSlingshotPresetId as (v: string) => void)('invalid_slingshot');

      const afterInvalid = useAppStore.getState();
      expect(afterInvalid.exoplanetSystemId).toBe('j1407_system');
      expect(afterInvalid.earthObservatoryId).toBe('atacama_alma');
      expect(afterInvalid.skyCoordGridMode).toBe('equatorial');
      expect(afterInvalid.galaxyAtlasSelectedId).toBe('sgr_a_star');
      expect(afterInvalid.slingshotPresetId).toBe('cassini_vvejga');

      // null remains valid for clearing galaxyAtlasSelectedId
      (st.setGalaxyAtlasSelectedId as (v: string | null) => void)(null);
      expect(useAppStore.getState().galaxyAtlasSelectedId).toBeNull();

      // ModeOrchestrator entry methods must also enforce enum validation
      ModeOrchestrator.getInstance().enterExoplanetSystem('invalid_exo' as never);
      expect(useAppStore.getState().exoplanetSystemId).toBe('j1407_system');
      ModeOrchestrator.getInstance().enterEarthObservatory('invalid_site' as never);
      expect(useAppStore.getState().earthObservatoryId).toBe('atacama_alma');
    });

    it('extends usePlanetSandboxStore bounds, defaults, clamping, and resetAllSandboxes()', () => {
      const bounds = SANDBOX_BOUNDS as unknown as Record<string, readonly [number, number]>;
      expect(bounds.solarCycleYear).toEqual([0, 22]);
      expect(bounds.solarWindSpeedKms).toEqual([300, 900]);
      expect(bounds.hcsTiltDeg).toEqual([7, 65]);

      const sb = usePlanetSandboxStore.getState() as unknown as Record<string, unknown>;
      expect(sb.solarChannel).toBe('continuum_6173');
      expect(sb.solarCutawayAngleDeg).toBe(0);
      expect(sb.solarHelioPMode).toBe('none');
      expect(sb.solarCycleYear).toBeNull();
      expect(sb.parkerSpiralEnabled).toBe(false);
      expect(sb.solarWindSpeedKms).toBe(450);
      expect(sb.hcsTiltDeg).toBe(15);
      expect(sb.showEarthOrbitalPass).toBe(false);
      expect(sb.earthOrbitShellFilter).toBe('all');

      (sb.setSolarChannel as (c: string) => void)('hmi_magnetogram');
      (sb.setSolarCutawayAngleDeg as (a: 0 | 90 | 180) => void)(90);
      (sb.setSolarHelioPMode as (m: string) => void)('l6_m4');
      (sb.setSolarCycleYear as (y: number | null) => void)(45);
      expect((usePlanetSandboxStore.getState() as unknown as { solarCycleYear: number | null }).solarCycleYear).toBe(22);
      (sb.setSolarCycleYear as (y: number | null) => void)(-5);
      expect((usePlanetSandboxStore.getState() as unknown as { solarCycleYear: number | null }).solarCycleYear).toBe(0);

      (sb.setParkerSpiralEnabled as (v: boolean) => void)(true);
      (sb.setSolarWindSpeedKms as (v: number) => void)(1200);
      expect((usePlanetSandboxStore.getState() as unknown as { solarWindSpeedKms: number }).solarWindSpeedKms).toBe(900);
      (sb.setSolarWindSpeedKms as (v: number) => void)(100);
      expect((usePlanetSandboxStore.getState() as unknown as { solarWindSpeedKms: number }).solarWindSpeedKms).toBe(300);

      (sb.setHcsTiltDeg as (v: number) => void)(90);
      expect((usePlanetSandboxStore.getState() as unknown as { hcsTiltDeg: number }).hcsTiltDeg).toBe(65);
      (sb.setHcsTiltDeg as (v: number) => void)(1);
      expect((usePlanetSandboxStore.getState() as unknown as { hcsTiltDeg: number }).hcsTiltDeg).toBe(7);

      (sb.setShowEarthOrbitalPass as (v: boolean) => void)(true);
      (sb.setEarthOrbitShellFilter as (v: string) => void)('molniya');

      usePlanetSandboxStore.getState().resetAllSandboxes();
      const reset = usePlanetSandboxStore.getState() as unknown as Record<string, unknown>;
      expect(reset.solarChannel).toBe('continuum_6173');
      expect(reset.solarCutawayAngleDeg).toBe(0);
      expect(reset.solarHelioPMode).toBe('none');
      expect(reset.solarCycleYear).toBeNull();
      expect(reset.parkerSpiralEnabled).toBe(false);
      expect(reset.solarWindSpeedKms).toBe(450);
      expect(reset.hcsTiltDeg).toBe(15);
      expect(reset.showEarthOrbitalPass).toBe(false);
      expect(reset.earthOrbitShellFilter).toBe('all');
    });
  });

  describe('2. ModeOrchestrator, CameraManager & CosmosUrlCodec Integration', () => {
    it('routes ModeOrchestrator.enterExoplanetSystem and enterEarthObservatory and keeps CameraManager updateOrbit zero-alloc', () => {
      const cam = CameraManager.getInstance();
      const persp = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 80000);
      cam.setCamera(persp);

      const orch = ModeOrchestrator.getInstance() as unknown as {
        enterExoplanetSystem: (id: string) => void;
        enterEarthObservatory: (site?: string) => void;
      };
      expect(typeof orch.enterExoplanetSystem).toBe('function');
      expect(typeof orch.enterEarthObservatory).toBe('function');

      orch.enterExoplanetSystem('alpha_centauri');
      expect(useAppStore.getState().activeCosmicLab).toBe('exoplanet_atlas');
      expect(
        (useAppStore.getState() as unknown as { exoplanetSystemId: string }).exoplanetSystemId
      ).toBe('alpha_centauri');
      expect(cam.spherical.radius).toBeGreaterThanOrEqual(5);
      expect(cam.spherical.radius).toBeLessThanOrEqual(95);

      orch.enterEarthObservatory('atacama_alma');
      expect(useAppStore.getState().activeCosmicLab).toBe('earth_observatory');
      expect(
        (useAppStore.getState() as unknown as { earthObservatoryId: string }).earthObservatoryId
      ).toBe('atacama_alma');

      ModeOrchestrator.getInstance().exitCosmicLab();

      // Verify flyToGalaxyLandmark keeps GALAXY mode
      cam.flyToGalaxyView();
      const camAny = cam as unknown as { flyToGalaxyLandmark: (pos: readonly [number, number, number]) => void };
      expect(typeof camAny.flyToGalaxyLandmark).toBe('function');
      camAny.flyToGalaxyLandmark([10, 2, -20]);
      expect(cam.isGalaxyTargetActive()).toBe(true);

      // Zero Vector3 allocations in updateOrbit hot loop
      ModeOrchestrator.getInstance().exitAllModes();
      cam.state = 'ORBIT';
      cam.activeFocusId = 'earth';
      cam.activeScenario = 'none';
      const cloneSpy = vi.spyOn(THREE.Vector3.prototype, 'clone');
      vector3Tracker.count = 0;
      for (let i = 0; i < 60; i++) {
        cam.updateOrbit(0.016);
      }
      expect(cloneSpy).toHaveBeenCalledTimes(0);
      expect(vector3Tracker.count).toBe(0);

      // WebXR Desktop Tabletop Preview framing + adaptive distance [0.5..30] + zero-alloc updateOrbit
      useAppStore.setState({ webXrTabletopPreview: true });
      cam.setTabletopPreviewMode(true, 1.0);
      expect(cam.activeFocusId).toBeNull();
      expect(cam.target.x).toBeCloseTo(0, 4);
      expect(cam.target.y).toBeCloseTo(1.0, 4);
      expect(cam.target.z).toBeCloseTo(-1.1, 4);
      expect(persp.position.x).toBeCloseTo(2.4, 4);
      expect(persp.position.y).toBeCloseTo(2.6, 4);
      expect(persp.position.z).toBeCloseTo(1.5, 4);
      expect(cam.getAdaptiveMinDistance()).toBe(0.5);
      expect(cam.getAdaptiveMaxDistance()).toBe(30.0);

      vector3Tracker.count = 0;
      cloneSpy.mockClear();
      for (let i = 0; i < 60; i++) {
        cam.updateOrbit(0.016);
      }
      expect(cloneSpy).toHaveBeenCalledTimes(0);
      expect(vector3Tracker.count).toBe(0);

      useAppStore.setState({ webXrTabletopPreview: false });
      cam.setTabletopPreviewMode(false, 1.0);
      expect(cam.activeFocusId).toBe('sun');
    });

    it('validates exoplanet_atlas, earth_observatory, and next_gen_astrophysics in CosmosUrlCodec', () => {
      for (const lab of ['exoplanet_atlas', 'earth_observatory', 'next_gen_astrophysics'] as const) {
        const hash = encodeCosmosHash({
          v: 1,
          lab: lab as never,
          targetId: null,
          simTime: 12,
          timeScale: 1,
          band: 'visible',
          camPos: [0, 8, 22],
          camTgt: [0, 0, 0],
          stops: [],
        });
        const decoded = decodeCosmosHash(hash);
        expect(decoded).not.toBeNull();
        expect(decoded!.lab).toBe(lab);
      }
    });
  });

  describe('3. TargetHUD Solar Heliophysics, Parker Spiral, Earth Orbital Pass & Sky Controls', () => {
    it('renders Sun heliophysics & Parker controls and updates usePlanetSandboxStore cleanly without touching planet cutawayAngleDeg', () => {
      usePlanetSandboxStore.getState().setCutawayAngleDeg(180);
      useAppStore.setState({ targetId: 'sun', hoveredId: null });

      render(React.createElement(TargetHUD));
      expect(screen.getByTestId('sun-heliophysics-panel')).toBeTruthy();

      fireEvent.click(screen.getByTestId('solar-channel-hmi_magnetogram'));
      expect((usePlanetSandboxStore.getState() as unknown as { solarChannel: string }).solarChannel).toBe(
        'hmi_magnetogram'
      );

      fireEvent.change(screen.getByTestId('solar-cycle-year-slider'), { target: { value: '15' } });
      expect((usePlanetSandboxStore.getState() as unknown as { solarCycleYear: number }).solarCycleYear).toBe(
        15
      );

      fireEvent.click(screen.getByTestId('solar-cutaway-90-btn'));
      expect(
        (usePlanetSandboxStore.getState() as unknown as { solarCutawayAngleDeg: number })
          .solarCutawayAngleDeg
      ).toBe(90);
      expect(usePlanetSandboxStore.getState().cutawayAngleDeg).toBe(180);

      fireEvent.click(screen.getByTestId('solar-pmode-l6_m4'));
      expect(
        (usePlanetSandboxStore.getState() as unknown as { solarHelioPMode: string }).solarHelioPMode
      ).toBe('l6_m4');

      fireEvent.click(screen.getByTestId('parker-spiral-toggle'));
      expect(
        (usePlanetSandboxStore.getState() as unknown as { parkerSpiralEnabled: boolean })
          .parkerSpiralEnabled
      ).toBe(true);

      fireEvent.change(screen.getByTestId('solar-wind-speed-slider'), { target: { value: '750' } });
      expect(
        (usePlanetSandboxStore.getState() as unknown as { solarWindSpeedKms: number }).solarWindSpeedKms
      ).toBe(750);

      fireEvent.change(screen.getByTestId('hcs-tilt-slider'), { target: { value: '45' } });
      expect((usePlanetSandboxStore.getState() as unknown as { hcsTiltDeg: number }).hcsTiltDeg).toBe(45);
    });

    it('renders Earth orbital pass, observatory launch, sky coordinate grid, precession & telescope controls', () => {
      useAppStore.setState({ targetId: 'earth', hoveredId: null });

      render(React.createElement(TargetHUD));

      fireEvent.click(screen.getByTestId('show-earth-orbital-pass-toggle'));
      expect(
        (usePlanetSandboxStore.getState() as unknown as { showEarthOrbitalPass: boolean })
          .showEarthOrbitalPass
      ).toBe(true);

      fireEvent.click(screen.getByTestId('sky-coord-grid-equatorial'));
      expect(
        (useAppStore.getState() as unknown as { skyCoordGridMode: string }).skyCoordGridMode
      ).toBe('equatorial');

      fireEvent.change(screen.getByTestId('precession-year-slider'), { target: { value: '14000' } });
      expect((useAppStore.getState() as unknown as { precessionYear: number }).precessionYear).toBe(14000);

      fireEvent.click(screen.getByTestId('precession-trail-toggle'));
      expect(
        (useAppStore.getState() as unknown as { showPrecessionTrail: boolean }).showPrecessionTrail
      ).toBe(true);

      fireEvent.click(screen.getByTestId('planet-telescope-btn'));
      expect(usePlanetSandboxStore.getState().earthTelescopeOpen).toBe(true);

      fireEvent.click(screen.getByTestId('earth-observatory-launch-btn'));
      expect(useAppStore.getState().activeCosmicLab).toBe('earth_observatory');
    });
  });

  describe('4. ObservatoryMegaHub, CommandPalette, MissionPlannerExtendedTabs & GalaxyAtlasHUD Wiring', () => {
    it('registers exoplanet_atlas and earth_observatory cards in ObservatoryMegaHub', () => {
      const onClose = vi.fn();
      render(
        React.createElement(ObservatoryMegaHub, {
          onClose,
          onLandClick: vi.fn(),
          onCompareClick: vi.fn(),
        })
      );

      const exoCard = screen.getByTestId('nav-exoplanet-atlas');
      const obsCard = screen.getByTestId('nav-earth-observatory');
      expect(exoCard).toBeTruthy();
      expect(obsCard).toBeTruthy();

      fireEvent.click(exoCard);
      expect(useAppStore.getState().activeCosmicLab).toBe('exoplanet_atlas');
      expect(onClose).toHaveBeenCalled();
    });

    it('registers Waves 40..51 quick commands in CommandPalette', () => {
      useAppStore.setState({ isCommandPaletteOpen: true });
      render(React.createElement(CommandPalette));

      const expectedCmdIds = [
        'cmd-option-exoplanet_atlas',
        'cmd-option-earth_observatory',
        'cmd-option-parker_spiral',
        'cmd-option-slingshot_planner',
        'cmd-option-webxr_tabletop',
        'cmd-option-spatial_audio',
      ];
      for (const domId of expectedCmdIds) {
        expect(document.getElementById(domId), `${domId} must exist in CommandPalette`).not.toBeNull();
      }

      fireEvent.click(document.getElementById('cmd-option-webxr_tabletop')!);
      expect((useAppStore.getState() as unknown as { webXrTabletopPreview: boolean }).webXrTabletopPreview).toBe(
        true
      );
    });

    it('wires MissionPlannerExtendedTabs default store connection for slingshotPresetId, flybyAltitude & tab visibility', () => {
      render(
        React.createElement(
          MissionPlannerExtendedTabs,
          { isVi: false },
          React.createElement('div', null, 'Hohmann')
        )
      );

      fireEvent.click(screen.getByTestId('planner-tab-slingshot'));
      expect((useAppStore.getState() as unknown as { slingshotTabActive: boolean }).slingshotTabActive).toBe(
        true
      );

      fireEvent.click(screen.getByTestId('slingshot-preset-cassini_vvejga'));
      expect((useAppStore.getState() as unknown as { slingshotPresetId: string }).slingshotPresetId).toBe(
        'cassini_vvejga'
      );

      fireEvent.change(screen.getByTestId('slingshot-altitude-slider'), { target: { value: '6.5' } });
      expect(
        (useAppStore.getState() as unknown as { slingshotFlybyAltitudeRadii: number })
          .slingshotFlybyAltitudeRadii
      ).toBe(6.5);
    });

    it('routes GalaxyAtlasHUD alpha_centauri selection to ModeOrchestrator.enterExoplanetSystem and enforces GALAXY TargetHUD hiding in App.tsx', () => {
      const orch = ModeOrchestrator.getInstance() as unknown as {
        enterExoplanetSystem: (id: string) => void;
      };
      const enterExoSpy = vi.spyOn(orch, 'enterExoplanetSystem');

      render(
        React.createElement(GalaxyAtlasHUD, {
          onEnterTarget: (id) => {
            if (id === 'alpha_centauri') orch.enterExoplanetSystem('alpha_centauri');
          },
          isVi: false,
        })
      );

      fireEvent.click(screen.getByTestId('galaxy-landmark-btn-alpha_centauri'));
      expect(screen.getByTestId('galaxy-atlas-distance').textContent).toContain('4.37 ly');

      fireEvent.click(screen.getByTestId('galaxy-atlas-enter-btn'));
      expect(enterExoSpy).toHaveBeenCalledWith('alpha_centauri');

      const appSrc = readSrc('App.tsx');
      const labRegSrc = readSrc('scenes/CosmicLabs/cosmicLabRegistry.ts');
      expect(appSrc).toContain("cameraMode !== 'GALAXY' && cameraMode !== 'FREE_FLIGHT'");
      expect(appSrc).toContain('GalaxyAtlasHUD');
      expect(appSrc).toContain('getCosmicLabEntry');
      expect(labRegSrc).toContain('ExoplanetSystemsScene');
      expect(labRegSrc).toContain('EarthObservatoryScene');
      expect(appSrc).toContain('WebXRTabletopRig');
      expect(appSrc).toContain('SpatialSceneAudioDirector');
      expect(appSrc).toMatch(/<StarField\s*\/>[\s\S]{0,120}<WebXRTabletopRig/);
      expect(appSrc).toContain('omitStarField');

      const solarSceneSrc = readSrc('scenes/SolarSystem/SolarSystemScene.tsx');
      expect(solarSceneSrc).toContain('ParkerSpiralOverlay');
      expect(solarSceneSrc).toContain('GravityAssistOverlay');
      expect(solarSceneSrc).toContain('omitStarField');

      const planetSrc = readSrc('entities/Planet/Planet.tsx');
      expect(planetSrc).toContain('EarthOrbitalPassLayer');
    });
  });

  describe('5. i18n Parity, Zero Vietnamese Diacritics in en.ts & CHANGELOG', () => {
    it('keeps cosmic directly before games in en.ts with zero Vietnamese diacritics in cosmic/planetScience and full vi/en parity', () => {
      const enSrc = readSrc('i18n/locales/en.ts');
      const cosmicMatch = enSrc.match(/cosmic:\s*\{([\s\S]*?)\n\s*\},\s*\n\s*games:/);
      expect(cosmicMatch).not.toBeNull();
      const scienceMatch = enSrc.match(/planetScience:\s*\{([\s\S]*?)\n\s*\}\s*\n\};/);
      expect(scienceMatch).not.toBeNull();
      const viDiacritics = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
      expect(cosmicMatch![1]).not.toMatch(viDiacritics);
      expect(scienceMatch![1]).not.toMatch(viDiacritics);

      const enCosmic = en.cosmic as unknown as Record<string, string>;
      const viCosmic = viLocale.cosmic as unknown as Record<string, string>;
      for (const key of ['exoplanetAtlasTitle', 'exoplanetAtlasSub', 'earthObservatoryTitle', 'earthObservatorySub']) {
        expect(enCosmic[key]).toBeTruthy();
        expect(viCosmic[key]).toBeTruthy();
      }

      const enScience = en.planetScience as unknown as Record<string, string>;
      const viScience = viLocale.planetScience as unknown as Record<string, string>;
      expect(Object.keys(enScience).sort()).toEqual(Object.keys(viScience).sort());
    });
  });

  describe('6. TrojanKuiperLayer Quality Tier Instance Count Clamping', () => {
    it('respects LOW-tier counts.kuiperCount and counts.trojanPerCamp across normal (effScale >= 0.1) and tabletop (effScale < 0.1) frames', () => {
      const prevQuality = useAppStore.getState().graphicsQuality;
      const prevGpuTier = useAppStore.getState().detectedGPUTier;
      useAppStore.setState({ graphicsQuality: 'LOW', detectedGPUTier: 1 });

      const worldScaleState = { value: 1.0 };
      const origCreateElement = document.createElement.bind(document);
      const createSpy = vi
        .spyOn(document, 'createElement')
        .mockImplementation(((tagName: string, options?: ElementCreationOptions) => {
          const el = origCreateElement(tagName, options);
          const lower = tagName.toLowerCase();
          if (
            lower === 'instancedmesh' ||
            lower === 'points' ||
            lower === 'mesh' ||
            lower === 'group'
          ) {
            Object.assign(el, {
              position: new THREE.Vector3(),
              rotation: new THREE.Euler(),
              visible: true,
              count: 0,
              instanceMatrix: { needsUpdate: false },
              setMatrixAt: vi.fn(),
              getWorldScale: (out: THREE.Vector3) =>
                out.set(worldScaleState.value, worldScaleState.value, worldScaleState.value),
            });
          }
          return el;
        }) as typeof document.createElement);

      const mockedUseFrame = vi.mocked(useFrame);
      mockedUseFrame.mockClear();

      try {
        const { container, unmount } = render(
          React.createElement(TrojanKuiperLayer, {
            onSelect: vi.fn(),
            onFocus: vi.fn(),
          })
        );

        const kuiperEl = container.querySelector('instancedmesh[name="kuiper-belt-disk"]') as unknown as {
          count: number;
        };
        const greekEl = container.querySelector(
          'instancedmesh[name="jupiter-l4-greek-trojans"]'
        ) as unknown as { count: number };
        const trojanEl = container.querySelector(
          'instancedmesh[name="jupiter-l5-trojan-camp"]'
        ) as unknown as { count: number };

        expect(kuiperEl.count).toBe(224);
        expect(greekEl.count).toBe(63);
        expect(trojanEl.count).toBe(63);

        expect(mockedUseFrame).toHaveBeenCalled();
        const frameCb = mockedUseFrame.mock.calls[0][0];
        const fakeState = { clock: { elapsedTime: 0 } } as unknown as Parameters<typeof frameCb>[0];

        // Normal scale (effScale >= 0.1): must keep LOW-tier counts (224 / 63), never 640 / 180
        worldScaleState.value = 1.0;
        frameCb(fakeState, 0.016);
        expect(kuiperEl.count).toBe(224);
        expect(greekEl.count).toBe(63);
        expect(trojanEl.count).toBe(63);

        // Tabletop scale (effScale < 0.1): clamped to <= 120 / <= 45
        worldScaleState.value = 0.02;
        frameCb(fakeState, 0.016);
        expect(kuiperEl.count).toBe(120);
        expect(greekEl.count).toBe(45);
        expect(trojanEl.count).toBe(45);

        // Restoring normal scale restores LOW-tier counts (224 / 63)
        worldScaleState.value = 1.0;
        frameCb(fakeState, 0.016);
        expect(kuiperEl.count).toBe(224);
        expect(greekEl.count).toBe(63);
        expect(trojanEl.count).toBe(63);

        unmount();
      } finally {
        createSpy.mockRestore();
        useAppStore.setState({ graphicsQuality: prevQuality, detectedGPUTier: prevGpuTier });
      }
    });
  });
});
