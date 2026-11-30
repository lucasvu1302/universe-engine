import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readSrc } from '@/tests/helpers/repoPaths';

const capturedUseFrameCallbacks: Array<(state: unknown, delta: number) => void> = [];

vi.mock('@react-three/fiber', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@react-three/fiber')>();
  return {
    ...actual,
    useFrame: (cb: (state: unknown, delta: number) => void) => {
      capturedUseFrameCallbacks.push(cb);
    },
  };
});

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import * as THREE from 'three';

import {
  BOLIDE_PRESETS,
  COMET_PRESETS,
  COMET_TARGET_IDS,
  METEOR_STREAM_IDS,
  buildCometNucleusGeometryData,
  evaluateCometNucleusRadius,
  evaluatePhilaeAtTime,
  simulateBolideEntry,
  simulateCometNucleus,
  simulateMeteoroidStream,
  simulatePhilaeBounce,
  type MeteorStreamId,
} from '@/simulation/cosmic/CometBolidePhysics';
import { useCometBolideStore } from '@/stores/labs/useCometBolideStore';
import CometBolideSceneDefault, { CometBolideScene } from '@/scenes/CosmicLabs/SpacecraftAndExploration/CometBolideScene';
import CometBolideHUDDefault, { CometBolideHUD } from '@/ui/CosmicLabs/CometBolideHUD';

const VI_DIACRITICS_RE = /[ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝàáâãèéêìíòóôõùúýĂăĐđĨĩŨũƠơƯưẠ-ỹ]/u;

describe('Waves 60..61: Comet 67P Nucleus, Meteoroid Streams & Bolide Atmospheric Entry', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    capturedUseFrameCallbacks.length = 0;
    useCometBolideStore.getState().resetAll();
  });

  describe('Sub-mode 1: Comet Nucleus (4 Presets, Bi-Lobate 67P, Sublimation Jets, Marsden Torque, Philae 3-Bounce)', () => {
    it('defines all 4 canonical comet presets with physical parameters and bilingual metadata', () => {
      expect(COMET_TARGET_IDS).toEqual(['67p', '1p_halley', '109p_swift_tuttle', '3200_phaethon']);

      for (const id of COMET_TARGET_IDS) {
        const preset = COMET_PRESETS[id];
        expect(preset).toBeDefined();
        expect(preset.id).toBe(id);
        expect(preset.rotationPeriodHours).toBeGreaterThan(0);
        expect(preset.perihelionAu).toBeGreaterThan(0);
        expect(preset.aphelionAu).toBeGreaterThan(preset.perihelionAu);
        expect(preset.name.en).not.toMatch(VI_DIACRITICS_RE);
        expect(preset.name.vi.length).toBeGreaterThan(2);
        expect(preset.summary.en).not.toMatch(VI_DIACRITICS_RE);
      }
    });

    it('sculpts 67P as a deterministic bi-lobate nucleus with a pinched Hapi neck and Imhotep cliffs', () => {
      const geo67p = buildCometNucleusGeometryData('67p', 24, 36);
      expect(geo67p.positions.length).toBeGreaterThan(0);
      expect(geo67p.normals.length).toBe(geo67p.positions.length);
      expect(geo67p.indices.length).toBeGreaterThan(0);
      expect(geo67p.neckPinchRatio).toBeLessThan(0.72);
      expect(geo67p.lobeSpanRatio).toBeGreaterThan(1.15);

      const rMajorLobe = evaluateCometNucleusRadius('67p', -1, 0, 0);
      const rMinorLobe = evaluateCometNucleusRadius('67p', 1, 0, 0);
      const rNeck = evaluateCometNucleusRadius('67p', 0, 1, 0);
      expect(rMajorLobe).toBeGreaterThan(rMinorLobe);
      expect(rNeck).toBeLessThan(rMinorLobe);
    });

    it('scales sunlit cliff sublimation jets with 1/r^2 and computes Marsden A1/A2/A3 torque shift', () => {
      const near = simulateCometNucleus('67p', 1.0, 0);
      const mid = simulateCometNucleus('67p', 2.0, 0);
      const far = simulateCometNucleus('67p', 4.0, 0);

      // 1/r^2 scaling: 1 AU has >= 4x the total sublimation flux of 2 AU
      expect(near.totalFluxNormalized / mid.totalFluxNormalized).toBeGreaterThanOrEqual(3.8);
      expect(mid.totalFluxNormalized).toBeGreaterThan(far.totalFluxNormalized);
      expect(near.gasProductionKgPerSec).toBeGreaterThan(mid.gasProductionKgPerSec * 3.8);

      // Sunlit vents strongly exceed nightside vents
      const sunlitVents = near.jets.filter((j) => j.sunlitFactor > 0.2);
      const nightVents = near.jets.filter((j) => j.sunlitFactor <= 0.01);
      expect(sunlitVents.length).toBeGreaterThanOrEqual(1);
      if (nightVents.length > 0) {
        expect(sunlitVents[0].intensity).toBeGreaterThan(nightVents[0].intensity * 5);
      }

      // Marsden non-gravitational torque & orbital period shift
      expect(Math.abs(near.marsdenTorqueNm)).toBeGreaterThan(Math.abs(far.marsdenTorqueNm));
      expect(near.periodShiftSecPerOrbit).not.toBe(0);

      // Different sign of A2 between 67P (negative) and 1P/Halley (positive) flips period shift sign
      const halleyNear = simulateCometNucleus('1p_halley', 1.0, 0);
      expect(Math.sign(near.periodShiftSecPerOrbit)).not.toBe(Math.sign(halleyNear.periodShiftSecPerOrbit));
    });

    it('simulates Philae 3-bounce failed-harpoon dynamics vs successful anchor', () => {
      const bounceSim = simulatePhilaeBounce(false);
      expect(bounceSim.harpoonsFired).toBe(false);
      expect(bounceSim.bounces).toHaveLength(3);
      expect(bounceSim.bounces[0].apexAltitudeM).toBeGreaterThan(bounceSim.bounces[1].apexAltitudeM);
      expect(bounceSim.bounces[1].apexAltitudeM).toBeGreaterThan(bounceSim.bounces[2].apexAltitudeM);
      expect(bounceSim.finalSiteName).toBe('Abydos');

      const midFlight = evaluatePhilaeAtTime(bounceSim, bounceSim.bounces[0].contactTimeS + 300);
      expect(midFlight.altitudeM).toBeGreaterThan(0);
      expect(midFlight.bounceIndex).toBe(1);

      const anchoredSim = simulatePhilaeBounce(true);
      expect(anchoredSim.harpoonsFired).toBe(true);
      expect(anchoredSim.outcome).toBe('anchored');
      expect(anchoredSim.bounces).toHaveLength(1);
      expect(anchoredSim.finalSiteName).toBe('Agilkia');
    });
  });

  describe('Sub-mode 2: Meteoroid Stream (Radiant RA/Dec, v_inf, ZHR Outburst Modulation)', () => {
    it('computes heliocentric dust tube, geocentric radiant (RA, Dec), v_inf, and ZHR modulation', () => {
      expect(METEOR_STREAM_IDS).toEqual(['perseids', 'geminids', 'leonids', 'eta_aquariids']);

      const expectations: Record<MeteorStreamId, { minV: number; maxV: number; raApprox: number }> = {
        perseids: { minV: 56, maxV: 62, raApprox: 48 },
        geminids: { minV: 32, maxV: 38, raApprox: 112 },
        leonids: { minV: 68, maxV: 74, raApprox: 152 },
        eta_aquariids: { minV: 63, maxV: 69, raApprox: 338 },
      };

      for (const id of METEOR_STREAM_IDS) {
        const peak = simulateMeteoroidStream(id, 0, 1.0);
        const offNode = simulateMeteoroidStream(id, 3.0, 1.0);
        const denseFilament = simulateMeteoroidStream(id, 0, 4.0);

        expect(peak.radiantRaDeg).toBeGreaterThanOrEqual(0);
        expect(peak.radiantRaDeg).toBeLessThan(360);
        expect(peak.radiantDecDeg).toBeGreaterThanOrEqual(-90);
        expect(peak.radiantDecDeg).toBeLessThanOrEqual(90);
        expect(Math.abs(peak.radiantRaDeg - expectations[id].raApprox)).toBeLessThan(10);
        expect(peak.vInfKmS).toBeGreaterThanOrEqual(expectations[id].minV);
        expect(peak.vInfKmS).toBeLessThanOrEqual(expectations[id].maxV);

        // Node offset & filament density modulate ZHR
        expect(peak.zhrPerHour).toBeGreaterThan(offNode.zhrPerHour * 2);
        expect(denseFilament.zhrPerHour).toBeCloseTo(peak.zhrPerHour * 4, 1);
        expect(peak.orbitPoints.length).toBeGreaterThanOrEqual(48);
        expect(peak.name.en).not.toMatch(VI_DIACRITICS_RE);
      }
    });
  });

  describe('Sub-mode 3: Bolide Entry (120 -> 0 km Ablation & Pancake Fragmentation, Chelyabinsk 27..32 km Airburst)', () => {
    it('airbursts Chelyabinsk (20 m, 19 km/s, 18 deg, stony) cleanly inside [27.0, 32.0] km with M_v < -25 and delayed infrasound', () => {
      const chelyabinskPreset = BOLIDE_PRESETS.chelyabinsk;
      expect(chelyabinskPreset.diameterM).toBe(20);
      expect(chelyabinskPreset.velocityKmS).toBe(19);
      expect(chelyabinskPreset.entryAngleDeg).toBe(18);
      expect(chelyabinskPreset.composition).toBe('stony');

      const sim = simulateBolideEntry({
        diameterM: 20,
        velocityKmS: 19,
        entryAngleDeg: 18,
        composition: 'stony',
        observerRangeKm: 25,
      });

      expect(sim.airburstAltitudeKm).toBeGreaterThanOrEqual(27.0);
      expect(sim.airburstAltitudeKm).toBeLessThanOrEqual(32.0);
      expect(sim.groundImpact).toBe(false);
      expect(sim.peakMagnitudeMv).toBeLessThan(-25);
      expect(sim.totalYieldKt).toBeGreaterThan(200);
      expect(sim.totalYieldKt).toBeLessThan(1200);
      expect(sim.acousticArrivalTimeS).toBeGreaterThan(sim.flashTimeS + 60);
      expect(sim.peakOverpressurePa).toBeGreaterThan(400);
      expect(sim.windowBreakRadiusKm).toBeGreaterThan(20);
      expect(sim.samples.length).toBeGreaterThanOrEqual(30);
      expect(sim.samples[0].altitudeKm).toBeCloseTo(120, 0);
    });

    it('differentiates carbonaceous airburst vs iron deep penetration', () => {
      const carb = simulateBolideEntry({
        diameterM: 20,
        velocityKmS: 19,
        entryAngleDeg: 18,
        composition: 'carbonaceous',
      });
      const iron = simulateBolideEntry({
        diameterM: 50,
        velocityKmS: 12.8,
        entryAngleDeg: 45,
        composition: 'iron',
      });

      expect(carb.airburstAltitudeKm).toBeGreaterThan(33);
      expect(iron.airburstAltitudeKm).toBeLessThan(15);
      expect(iron.groundImpact).toBe(true);
    });
  });

  describe('Architecture, GPU & HUD Invariants', () => {
    it('keeps CometBolidePhysics free of module-level Vector3/Matrix4/Color and enforces Scene GPU & throttle rules', () => {
      const physicsSrc = readSrc('simulation/cosmic/CometBolidePhysics.ts');
      expect(physicsSrc).not.toMatch(/new\s+THREE\.(?:Vector3|Matrix4|Color)\s*\(/);

      const sceneSrc = readSrc('scenes/CosmicLabs/SpacecraftAndExploration/CometBolideScene.tsx');
      const hudSrc = readSrc('ui/CosmicLabs/CometBolideHUD.tsx');

      expect(CometBolideSceneDefault).toBe(CometBolideScene);
      expect(CometBolideHUDDefault).toBe(CometBolideHUD);

      // Zero dynamic point/spot lights
      expect(sceneSrc).not.toContain('<pointLight');
      expect(sceneSrc).not.toContain('<spotLight');

      // NOOP_RAYCAST, disposeObjectTree, createHudThrottle
      expect(sceneSrc).toContain('NOOP_RAYCAST');
      expect(sceneSrc).toContain('disposeObjectTree');
      expect(sceneSrc).toContain('createHudThrottle');
      expect(sceneSrc).toContain('.dispose()');

      const instancedBlocks = sceneSrc.match(/<instancedMesh[\s\S]*?\/>/g) ?? [];
      expect(instancedBlocks.length).toBeGreaterThanOrEqual(1);
      for (const block of instancedBlocks) {
        expect(block).toContain('frustumCulled={false}');
        expect(block).toContain('NOOP_RAYCAST');
      }

      // Zero Vector3 / clone inside useFrame
      const useFrameStart = sceneSrc.indexOf('useFrame(');
      expect(useFrameStart).toBeGreaterThan(-1);
      const useFrameSection = sceneSrc.slice(useFrameStart, sceneSrc.indexOf('return (', useFrameStart));
      expect(useFrameSection).not.toMatch(/new\s+THREE\.Vector3/);
      expect(useFrameSection).not.toContain('.clone(');

      // HUD throttle interval <= 15Hz (>= 67ms) if setInterval used
      const intervalMatches = [...hudSrc.matchAll(/setInterval\([^,]+,\s*(\d+)\s*\)/g)];
      for (const m of intervalMatches) {
        expect(Number(m[1])).toBeGreaterThanOrEqual(67);
      }

      // Mount scene across all 3 sub-modes, run useFrame, and verify disposal
      const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
      const matDisposeSpy = vi.spyOn(THREE.Material.prototype, 'dispose');
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const { rerender, unmount } = render(React.createElement(CometBolideScene, { subMode: 'comet_nucleus' }));
      rerender(React.createElement(CometBolideScene, { subMode: 'meteoroid_stream' }));
      rerender(React.createElement(CometBolideScene, { subMode: 'bolide_entry' }));

      const cloneSpy = vi.spyOn(THREE.Vector3.prototype, 'clone');
      const latestFrameCb = capturedUseFrameCallbacks[capturedUseFrameCallbacks.length - 1];
      expect(typeof latestFrameCb).toBe('function');
      for (let i = 0; i < 10; i++) {
        latestFrameCb({ clock: { elapsedTime: i * 0.05 } }, 0.016);
      }
      expect(cloneSpy).toHaveBeenCalledTimes(0);

      unmount();
      expect(geoDisposeSpy.mock.calls.length).toBeGreaterThanOrEqual(3);
      expect(matDisposeSpy.mock.calls.length).toBeGreaterThanOrEqual(3);

      cloneSpy.mockRestore();
      geoDisposeSpy.mockRestore();
      matDisposeSpy.mockRestore();
      consoleErrorSpy.mockRestore();
    });

    it('renders CometBolideHUD across 3 sub-modes with required testids, Chelyabinsk 27..32 km airburst, and clean EN/VI copy', () => {
      const onSelectSubMode = vi.fn();
      const { container, unmount } = render(
        React.createElement(CometBolideHUD, {
          isVi: false,
          onSelectSubMode,
        })
      );

      expect(screen.getByTestId('comet-bolide-hud')).toBeTruthy();
      expect(screen.getByTestId('cb-tab-nucleus')).toBeTruthy();
      expect(screen.getByTestId('cb-tab-stream')).toBeTruthy();
      expect(screen.getByTestId('cb-tab-bolide')).toBeTruthy();
      expect(screen.getByTestId('cb-philae-drop-btn')).toBeTruthy();
      expect(container.textContent).not.toMatch(VI_DIACRITICS_RE);

      // Trigger Philae drop
      fireEvent.click(screen.getByTestId('cb-philae-drop-btn'));
      expect(useCometBolideStore.getState().philaeActive).toBe(true);

      // Switch to meteoroid stream tab
      fireEvent.click(screen.getByTestId('cb-tab-stream'));
      expect(onSelectSubMode).toHaveBeenCalledWith('meteoroid_stream');
      expect(container.textContent).not.toMatch(VI_DIACRITICS_RE);
      expect(container.textContent).toContain('ZHR');

      // Switch to bolide entry tab and click Chelyabinsk preset
      fireEvent.click(screen.getByTestId('cb-tab-bolide'));
      expect(onSelectSubMode).toHaveBeenCalledWith('bolide_entry');
      const chelyBtn = screen.getByTestId('cb-bolide-preset-chelyabinsk');
      fireEvent.click(chelyBtn);

      const altNode = screen.getByTestId('cb-airburst-alt');
      const match = altNode.textContent?.match(/(\d+(?:\.\d+)?)/);
      expect(match).not.toBeNull();
      const altVal = Number(match![1]);
      expect(altVal).toBeGreaterThanOrEqual(27.0);
      expect(altVal).toBeLessThanOrEqual(32.0);
      expect(container.textContent).not.toMatch(VI_DIACRITICS_RE);

      unmount();
    });
  });
});
