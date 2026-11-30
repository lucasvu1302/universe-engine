import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen, cleanup } from '@testing-library/react';
import * as THREE from 'three';

import { CELESTIAL_BODIES, PLANET_KEYS, ALL_CELESTIAL_KEYS, getLocalizedBodyData } from '@/data/celestialData';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { CameraManager } from '@/engine/camera/CameraManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useAppStore } from '@/stores/useAppStore';
import { useI18nStore } from '@/i18n';
import { SRC_ROOT } from '@/tests/helpers/repoPaths';

function readIfExists(relPath: string): string {
  const full = path.join(SRC_ROOT, relPath);
  return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : '';
}

describe('Wave 3 Niche Astrophysical Phenomena & Deep Solar Observatory (SPEC-UNIV-2026-11-27-001)', () => {
  beforeEach(() => {
    cleanup();
    SimulationClock.getInstance().reset();
    SimulationClock.getInstance().setPaused(false);
    ModeOrchestrator.getInstance().exitAllModes();
    useAppStore.setState({
      soundEnabled: false,
      targetId: 'earth',
      cameraMode: 'ORBIT',
    });
    useI18nStore.getState().setLanguage('vi');
  });

  describe('R1: Active High-Eccentricity Comets & Dual Ion/Dust Tail Activity', () => {
    it('R1.a computes 3 comets with monotonic perihelion activity surge and 0 Vector3 allocations', async () => {
      expect(PLANET_KEYS).toHaveLength(8);
      expect(ALL_CELESTIAL_KEYS).toContain('comet_halley');
      expect(ALL_CELESTIAL_KEYS).toContain('comet_halebopp');
      expect(ALL_CELESTIAL_KEYS).toContain('comet_neowise');
      expect(CELESTIAL_BODIES.comet_halley?.type).toBe('comet');

      const cometPath = path.join(SRC_ROOT, 'data/cometCatalog.ts');
      expect(fs.existsSync(cometPath)).toBe(true);
      const cometModId = '@/data/cometCatalog';
      const cometMod = await import(/* @vite-ignore */ cometModId);

      const near = cometMod.evaluateCometActivity(42, 'comet_halley');
      const mid = cometMod.evaluateCometActivity(95, 'comet_halley');
      const far = cometMod.evaluateCometActivity(195, 'comet_halley');

      expect(near.activity).toBeGreaterThan(mid.activity);
      expect(mid.activity).toBeGreaterThan(far.activity);
      expect(near.ionTailLength).toBeGreaterThan(far.ionTailLength);
      expect(near.dustTailLength).toBeGreaterThan(far.dustTailLength);

      const out = new THREE.Vector3();
      const cloneSpy = vi.spyOn(THREE.Vector3.prototype, 'clone');
      for (let i = 0; i < 60; i++) {
        cometMod.computeCometWorldPosition('comet_halley', i * 0.5, out);
      }
      expect(cloneSpy).toHaveBeenCalledTimes(0);
      expect(Number.isFinite(out.x) && Number.isFinite(out.y) && Number.isFinite(out.z)).toBe(true);
      cloneSpy.mockRestore();

      const cam = CameraManager.getInstance();
      const camPos = cam.getLiveBodyPosition('comet_halley', new THREE.Vector3());
      expect(camPos.length()).toBeGreaterThan(10);
    });

    it('R1.b (neg) clamps zero, negative, and NaN heliocentric distances safely', async () => {
      const cometPath = path.join(SRC_ROOT, 'data/cometCatalog.ts');
      expect(fs.existsSync(cometPath)).toBe(true);
      const cometModId = '@/data/cometCatalog';
      const cometMod = await import(/* @vite-ignore */ cometModId);

      for (const bad of [0, -50, Number.NaN, Number.POSITIVE_INFINITY]) {
        const res = cometMod.evaluateCometActivity(bad, 'comet_halley');
        expect(Number.isFinite(res.activity)).toBe(true);
        expect(Number.isFinite(res.ionTailLength)).toBe(true);
        expect(Number.isFinite(res.dustTailLength)).toBe(true);
        expect(res.activity).toBeGreaterThanOrEqual(0);
        expect(res.activity).toBeLessThanOrEqual(1);
      }
    });
  });

  describe('R2: J2000 Calendar Time-Machine & Alignment / Perihelion Scanner', () => {
    it('R2.a converts simTime <-> J2000 UTC/JD and finds future Earth-Mars opposition and Halley perihelion', async () => {
      const scanPath = path.join(SRC_ROOT, 'engine/ephemeris/AlignmentScanner.ts');
      expect(fs.existsSync(scanPath)).toBe(true);
      const scannerModId = '@/engine/ephemeris/AlignmentScanner';
      const scanner = await import(/* @vite-ignore */ scannerModId);

      const j2000 = scanner.simTimeToAstronomicalDate(0);
      expect(j2000.isoDate).toBe('2000-01-01');
      expect(j2000.julianDay).toBeCloseTo(2451545.0, 1);

      const t1977 = scanner.astronomicalDateToSimTime('1977-09-05T12:56:00Z');
      expect(t1977).toBeLessThan(0);
      const back1977 = scanner.simTimeToAstronomicalDate(t1977);
      expect(back1977.isoDate.startsWith('1977-09')).toBe(true);

      const opp = scanner.scanNextAlignment({
        primaryId: 'earth',
        targetId: 'mars',
        mode: 'opposition',
        startSimTime: 0,
      });
      expect(opp.valid).toBe(true);
      expect(opp.foundSimTime).toBeGreaterThan(0);
      expect(opp.phaseAngleDeg).toBeLessThan(1.0);

      const peri = scanner.scanNextAlignment({
        primaryId: 'earth',
        targetId: 'comet_halley',
        mode: 'perihelion',
        startSimTime: 0,
      });
      expect(peri.valid).toBe(true);
      expect(peri.foundSimTime).toBeGreaterThan(0);
      expect(peri.heliocentricRadiusVisual).toBeLessThan(45);
    });

    it('R2.b (neg) returns valid=false with finite fields on identical bodies, unknown IDs, or NaN time', async () => {
      const scanPath = path.join(SRC_ROOT, 'engine/ephemeris/AlignmentScanner.ts');
      expect(fs.existsSync(scanPath)).toBe(true);
      const scannerModId = '@/engine/ephemeris/AlignmentScanner';
      const scanner = await import(/* @vite-ignore */ scannerModId);

      const same = scanner.scanNextAlignment({
        primaryId: 'earth',
        targetId: 'earth',
        mode: 'opposition',
        startSimTime: 0,
      });
      expect(same.valid).toBe(false);
      expect(Number.isFinite(same.phaseAngleDeg)).toBe(true);

      const unknown = scanner.scanNextAlignment({
        primaryId: 'earth',
        targetId: 'planet_x_fake',
        mode: 'opposition',
        startSimTime: 0,
      });
      expect(unknown.valid).toBe(false);

      const nanTime = scanner.scanNextAlignment({
        primaryId: 'earth',
        targetId: 'mars',
        mode: 'opposition',
        startSimTime: Number.NaN,
      });
      expect(nanTime.valid).toBe(false);
      expect(Number.isFinite(nanTime.foundSimTime)).toBe(true);
    });
  });

  describe('R3: Magnetar & Fast Radio Burst (FRB) Lab Physics & Audio Safety', () => {
    it('R3.a evaluates Schwinger ratio, linear DM dispersion delay, and muted AudioManager safety', async () => {
      const physPath = path.join(SRC_ROOT, 'simulation/cosmic/MagnetarFrbPhysics.ts');
      expect(fs.existsSync(physPath)).toBe(true);
      const w3ModId = '@/simulation/cosmic/MagnetarFrbPhysics';
      const w3 = await import(/* @vite-ignore */ w3ModId);

      const lowDm = w3.evaluateMagnetarFrb(14.8, 45, 100);
      const highDm = w3.evaluateMagnetarFrb(14.8, 45, 1500);

      expect(lowDm.bFieldGauss).toBeGreaterThan(4.4e13);
      expect(lowDm.schwingerRatio).toBeGreaterThan(1);
      expect(highDm.sweepDelayMs).toBeGreaterThan(lowDm.sweepDelayMs * 10);

      const audio = AudioManager.getInstance() as unknown as Record<string, unknown>;
      expect(typeof audio.playFrbSweep).toBe('function');
      expect(() => (audio.playFrbSweep as (dm?: number) => void).call(audio, 650)).not.toThrow();
    });

    it('R3.b (neg) clamps NaN and out-of-range Magnetar parameters to finite bounds', async () => {
      const physPath = path.join(SRC_ROOT, 'simulation/cosmic/MagnetarFrbPhysics.ts');
      expect(fs.existsSync(physPath)).toBe(true);
      const w3ModId = '@/simulation/cosmic/MagnetarFrbPhysics';
      const w3 = await import(/* @vite-ignore */ w3ModId);

      const bad = w3.evaluateMagnetarFrb(Number.NaN, 999, -500);
      expect(Number.isFinite(bad.bFieldGauss)).toBe(true);
      expect(Number.isFinite(bad.schwingerRatio)).toBe(true);
      expect(Number.isFinite(bad.sweepDelayMs)).toBe(true);
      expect(bad.twistDeg).toBeLessThanOrEqual(90);
      expect(bad.dispersionMeasure).toBeGreaterThanOrEqual(50);
    });
  });

  describe('R4: Lagrange Points L1-L5 & Trojan Routh Stability', () => {
    it('R4.a orders L3 < 0 < L1 < secondary < L2, forms equilateral L4/L5, and flips Routh stability at 0.03852', async () => {
      const physPath = path.join(SRC_ROOT, 'simulation/cosmic/LagrangeKirkwoodPhysics.ts');
      expect(fs.existsSync(physPath)).toBe(true);
      const w3ModId = '@/simulation/cosmic/LagrangeKirkwoodPhysics';
      const w3 = await import(/* @vite-ignore */ w3ModId);

      const stable = w3.evaluateLagrangeSystem(0.001);
      const unstable = w3.evaluateLagrangeSystem(0.05);

      expect(stable.trojanStable).toBe(true);
      expect(unstable.trojanStable).toBe(false);
      expect(stable.l3.x).toBeLessThan(0);
      expect(stable.l1.x).toBeGreaterThan(0);
      expect(stable.l1.x).toBeLessThan(stable.secondary.x);
      expect(stable.l2.x).toBeGreaterThan(stable.secondary.x);
      expect(stable.l4.z).toBeGreaterThan(0);
      expect(stable.l5.z).toBeCloseTo(-stable.l4.z, 4);
      expect(Math.hypot(stable.l4.x - stable.primary.x, stable.l4.z)).toBeCloseTo(1, 2);
    });
  });

  describe('R5: Yarkovsky Drift, YORP Spin-Up & Kirkwood Resonance Gaps', () => {
    it('R5.a flips Yarkovsky drift across 90deg obliquity, triggers binary fission <= 2.2h, and carves 3:1/2:1 belt gaps', async () => {
      const physPath = path.join(SRC_ROOT, 'simulation/cosmic/LagrangeKirkwoodPhysics.ts');
      expect(fs.existsSync(physPath)).toBe(true);
      const w3ModId = '@/simulation/cosmic/LagrangeKirkwoodPhysics';
      const w3 = await import(/* @vite-ignore */ w3ModId);

      const prograde = w3.evaluateKirkwoodYarkovsky('3:1', 15, 2.0, 0.4);
      const retrograde = w3.evaluateKirkwoodYarkovsky('3:1', 165, 2.0, 0.4);
      expect(prograde.yarkovskyDriftAUPerMyr).toBeGreaterThan(0);
      expect(retrograde.yarkovskyDriftAUPerMyr).toBeLessThan(0);

      const fission = w3.evaluateKirkwoodYarkovsky('5:2', 30, 0.8, 0.98);
      expect(fission.spinPeriodHours).toBeLessThanOrEqual(2.2);
      expect(fission.isSpinBarrierFission).toBe(true);

      const gap31 = w3.computeKirkwoodBeltDensity(2.5);
      const safeBelt = w3.computeKirkwoodBeltDensity(2.7);
      expect(gap31).toBeLessThan(safeBelt * 0.4);
    });
  });

  describe('R6 & U2: Heliosphere Lab, Bilingual Navigation, GPU Discipline & Responsive HUDs', () => {
    it('R6.a models pressure-scaled Heliosphere boundaries, GCR surge past Heliopause, and 0 dynamic lights across all Wave 3 3D scenes', async () => {
      const physPath = path.join(SRC_ROOT, 'simulation/cosmic/HeliospherePhysics.ts');
      expect(fs.existsSync(physPath)).toBe(true);
      const w3ModId = '@/simulation/cosmic/HeliospherePhysics';
      const w3 = await import(/* @vite-ignore */ w3ModId);

      const inside = w3.evaluateHeliosphereCrossing(45, 1.0, 0.5);
      const outside = w3.evaluateHeliosphereCrossing(165, 1.0, 0.5);
      const compressed = w3.evaluateHeliosphereCrossing(165, 0.5, 1.8);

      expect(inside.region).toBe('SUPERSONIC_SOLAR_WIND');
      expect(outside.region).toBe('INTERSTELLAR_SPACE');
      expect(outside.gcrFluxNorm).toBeGreaterThan(inside.gcrFluxNorm * 3);
      expect(compressed.heliopauseAU).toBeLessThan(outside.heliopauseAU);

      const sceneFiles = [
        'entities/Comets/CometsLayer.tsx',
        'entities/Orbits/AlignmentSightlinesOverlay.tsx',
        'scenes/CosmicLabs/RelativisticAndCompact/MagnetarFrbScene.tsx',
        'scenes/CosmicLabs/CosmologyAndAstrophysics/LagrangeTrojanScene.tsx',
        'scenes/CosmicLabs/CosmologyAndAstrophysics/KirkwoodYarkovskyScene.tsx',
        'scenes/CosmicLabs/CosmologyAndAstrophysics/HeliosphereScene.tsx',
      ];

      for (const rel of sceneFiles) {
        const src = readIfExists(rel);
        expect(src.length, `${rel} must exist`).toBeGreaterThan(50);
        expect(src, `${rel} must not use dynamic pointLight`).not.toContain('<pointLight');
        expect(src, `${rel} must not use dynamic spotLight`).not.toContain('<spotLight');
        expect(src, `${rel} must disable decorative raycast via NOOP_RAYCAST`).toContain('NOOP_RAYCAST');
        expect(src, `${rel} must dispose GPU resources`).toContain('.dispose()');
        const instancedBlocks = src.match(/<instancedMesh[\s\S]*?\/>/g) ?? [];
        for (const block of instancedBlocks) {
          expect(block, `${rel} InstancedMesh must disable frustum culling`).toContain('frustumCulled={false}');
        }
      }

      // Bilingual Comet & Lab checks
      useI18nStore.getState().setLanguage('en');
      const halleyEn = getLocalizedBodyData('comet_halley');
      expect(halleyEn.name).toContain('Halley');
      expect(halleyEn.description).not.toMatch(/Sao chổi|Mặt Trời|cận nhật/i);

      // ModeOrchestrator + HUD entry check
      const { ObservatoryMegaHub } = await import('@/ui/Core/ObservatoryMegaHub');
      const { unmount } = render(
        React.createElement(ObservatoryMegaHub, {
          onClose: vi.fn(),
          onLandClick: vi.fn(),
          onCompareClick: vi.fn(),
        })
      );
      expect(screen.getByTestId('nav-magnetar-frb')).toBeTruthy();
      expect(screen.getByTestId('nav-lagrange-trojans')).toBeTruthy();
      expect(screen.getByTestId('nav-kirkwood-yarkovsky')).toBeTruthy();
      expect(screen.getByTestId('nav-heliosphere-voyager')).toBeTruthy();
      expect(screen.getByTestId('nav-alignment-scanner')).toBeTruthy();

      fireEvent.click(screen.getByTestId('nav-magnetar-frb'));
      expect(useAppStore.getState().activeCosmicLab).toBe('magnetar_frb');
      unmount();

      // Alignment HUD mobile right-dock classes
      const alignHudPath = path.join(SRC_ROOT, 'ui/SolarSystem/AlignmentObservatoryHUD.tsx');
      expect(fs.existsSync(alignHudPath)).toBe(true);
      const alignHudModId = '@/ui/SolarSystem/AlignmentObservatoryHUD';
      const { AlignmentObservatoryHUD } = await import(/* @vite-ignore */ alignHudModId);
      ModeOrchestrator.getInstance().toggleAlignmentObservatory(true);
      const { unmount: unmountAlign } = render(React.createElement(AlignmentObservatoryHUD));
      const panel = screen.getByTestId('alignment-observatory-hud');
      expect(panel.className).toContain('max-h-[46dvh]');
      unmountAlign();
    });
  });
});
