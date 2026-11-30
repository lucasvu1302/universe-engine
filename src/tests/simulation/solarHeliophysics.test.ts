import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, cleanup } from '@testing-library/react';
import { readSrc } from '@/tests/helpers/repoPaths';

const tracker = vi.hoisted(() => ({
  vector3ConstructCount: 0,
  capturedFrameCallbacks: [] as Array<
    (
      state: {
        clock: { elapsedTime: number; getElapsedTime: () => number };
        camera: { position: import('three').Vector3 };
      },
      delta: number
    ) => void
  >,
}));

vi.mock('@react-three/fiber', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@react-three/fiber')>();
  return {
    ...actual,
    useFrame: (
      cb: (
        state: {
          clock: { elapsedTime: number; getElapsedTime: () => number };
          camera: { position: import('three').Vector3 };
        },
        delta: number
      ) => void
    ) => {
      tracker.capturedFrameCallbacks.push(cb);
    },
  };
});

vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  class TrackedVector3 extends actual.Vector3 {
    constructor(x?: number, y?: number, z?: number) {
      super(x, y, z);
      tracker.vector3ConstructCount++;
    }
  }
  return {
    ...actual,
    Vector3: TrackedVector3,
  };
});

import * as THREE from 'three';
import sunFrag from '@/shaders/sun/sun.frag.glsl';
import {
  SOLAR_CHANNELS,
  SOLAR_INTERIOR_ZONES,
  getSolarChannelMeta,
  getSolarDifferentialRotationPeriodDays,
  getSolarDifferentialAngularRateRadPerDay,
  computeSolarCycleState,
  evaluatePModeDisplacement,
  computeParkerSpiralPoint,
  computeParkerAzimuthDeltaAt1AuRad,
  computeHcsElevationAu,
} from '@/simulation/heliophysics/SolarHelioPhysics';
import { SolarInPlaceCutaway } from '@/entities/Sun/SolarInPlaceCutaway';
import { ParkerSpiralOverlay } from '@/entities/Sun/ParkerSpiralOverlay';
import { Sun } from '@/entities/Sun/Sun';

describe('Waves 40..42 (T1): Solar Heliophysics, Cutaway & Parker Spiral', () => {
  beforeEach(() => {
    tracker.capturedFrameCallbacks.length = 0;
    tracker.vector3ConstructCount = 0;
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('R1: 6 Solar Wavelength Channels, Differential Rotation, 11y/22y Hale Cycle, 4 Zones & p-Modes', () => {
    it('exports all 6 SDO/AIA/HMI channels with unique shader indices 0..5 and bilingual vi/en labels', () => {
      expect(SOLAR_CHANNELS).toHaveLength(6);
      const ids = SOLAR_CHANNELS.map((c) => c.id);
      expect(ids).toEqual([
        'continuum_6173',
        'aia_171',
        'aia_193',
        'aia_304',
        'aia_131',
        'hmi_magnetogram',
      ]);

      const indices = SOLAR_CHANNELS.map((c) => c.shaderIndex);
      expect(indices).toEqual([0, 1, 2, 3, 4, 5]);

      for (const ch of SOLAR_CHANNELS) {
        expect(ch.wavelengthAngstrom).toBeGreaterThan(0);
        expect(ch.temperatureMK).toBeGreaterThan(0);
        expect(ch.labelEn.length).toBeGreaterThan(2);
        expect(ch.labelVi.length).toBeGreaterThan(2);
        expect(getSolarChannelMeta(ch.id)).toEqual(ch);
      }
    });

    it('computes Snodgrass differential rotation smoothly from 25.05 days at equator to 34.4 days at poles', () => {
      const pEq = getSolarDifferentialRotationPeriodDays(0);
      const pMid = getSolarDifferentialRotationPeriodDays(45);
      const pPoleN = getSolarDifferentialRotationPeriodDays(90);
      const pPoleS = getSolarDifferentialRotationPeriodDays(-90);

      expect(pEq).toBeCloseTo(25.05, 2);
      expect(pPoleN).toBeCloseTo(34.4, 2);
      expect(pPoleS).toBeCloseTo(34.4, 2);
      expect(pMid).toBeGreaterThan(pEq);
      expect(pMid).toBeLessThan(pPoleN);

      const wEq = getSolarDifferentialAngularRateRadPerDay(0);
      const wPole = getSolarDifferentialAngularRateRadPerDay(90);
      expect(wEq).toBeCloseTo((2 * Math.PI) / 25.05, 5);
      expect(wPole).toBeCloseTo((2 * Math.PI) / 34.4, 5);
      expect(wEq).toBeGreaterThan(wPole);
    });

    it('models 11-year sunspot cycle & 22-year Hale polarity flip (cycle year 4 vs 15) deterministically', () => {
      const minCycle25 = computeSolarCycleState({ epochYear: 2019.9 });
      expect(minCycle25.cyclePhase22Yr).toBeCloseTo(0, 4);
      expect(minCycle25.sunspotActivity01).toBeLessThan(0.05);
      expect(minCycle25.halePolaritySign).toBe(1);
      expect(minCycle25.activeLatitudeDeg).toBeCloseTo(30, 1);

      const yr4 = computeSolarCycleState({ solarCycleYear: 4 });
      const yr15 = computeSolarCycleState({ solarCycleYear: 15 });
      expect(yr4.halePolaritySign).toBe(1);
      expect(yr15.halePolaritySign).toBe(-1);
      expect(yr4.sunspotActivity01).toBeCloseTo(yr15.sunspotActivity01, 5);
      expect(yr4.sunspotActivity01).toBeGreaterThan(0.7);
      expect(yr4.activeLatitudeDeg).toBeLessThan(26);
      expect(yr4.activeLatitudeDeg).toBeGreaterThan(10);

      // End of 11-year cycle butterfly band reaches ~8 deg
      const endOfHalfCycle = computeSolarCycleState({ solarCycleYear: 10.99 });
      expect(endOfHalfCycle.activeLatitudeDeg).toBeGreaterThanOrEqual(7.9);
      expect(endOfHalfCycle.activeLatitudeDeg).toBeLessThanOrEqual(9.0);
    });

    it('defines 4 solar interior zones and spherical harmonic p-mode displacements (none, l2_m2, l6_m4, l12_m8)', () => {
      expect(SOLAR_INTERIOR_ZONES.map((z) => z.id)).toEqual([
        'core',
        'radiative_zone',
        'convection_zone',
        'photosphere_chromosphere',
      ]);
      expect(SOLAR_INTERIOR_ZONES[0].innerRadiusNorm).toBe(0);
      expect(SOLAR_INTERIOR_ZONES[0].outerRadiusNorm).toBeCloseTo(0.25, 4);
      expect(SOLAR_INTERIOR_ZONES[1].outerRadiusNorm).toBeCloseTo(0.7, 4);
      expect(SOLAR_INTERIOR_ZONES[2].outerRadiusNorm).toBeCloseTo(1.0, 4);

      expect(evaluatePModeDisplacement(Math.PI / 2, 0.3, 1.2, 'none')).toBe(0);

      const d22A = evaluatePModeDisplacement(Math.PI / 2, 0, 0, 'l2_m2');
      const d22B = evaluatePModeDisplacement(Math.PI / 2, Math.PI / 2, 0, 'l2_m2');
      expect(Math.abs(d22A)).toBeGreaterThan(0.01);
      expect(d22A).toBeCloseTo(-d22B, 5); // m=2 flips sign every 90 deg

      const d64A = evaluatePModeDisplacement(Math.PI / 3, 0, 0, 'l6_m4');
      const d64B = evaluatePModeDisplacement(Math.PI / 3, Math.PI / 4, 0, 'l6_m4');
      expect(Math.abs(d64A)).toBeGreaterThan(0.001);
      expect(d64A).toBeCloseTo(-d64B, 5); // m=4 flips sign every 45 deg

      const d128A = evaluatePModeDisplacement(Math.PI / 2, 0, 0, 'l12_m8');
      const d128B = evaluatePModeDisplacement(Math.PI / 2, Math.PI / 8, 0, 'l12_m8');
      expect(Math.abs(d128A)).toBeGreaterThan(0.001);
      expect(d128A).toBeCloseTo(-d128B, 5); // m=8 flips sign every 22.5 deg
    });

    it('preserves sun.frag.glsl voronoi() without snoise( while adding 6-channel + Hale polarity uniforms', () => {
      const voronoiMatch = sunFrag.match(/float\s+voronoi\s*\([^)]*\)\s*\{([\s\S]*?)\n\}/);
      expect(voronoiMatch).not.toBeNull();
      expect(voronoiMatch![1]).not.toContain('snoise(');
      expect(sunFrag).toContain('hash33');

      expect(sunFrag).toContain('uChannelIndex');
      expect(sunFrag).toContain('uHalePolarity');
      expect(sunFrag).toContain('uCycleActivity');
      expect(sunFrag).toContain('uActiveLatRad');
    });
  });

  describe('R1.a & R1.b: SolarInPlaceCutaway & Sun 3D Lifecycle', () => {
    it('R1.b (neg) returns null (0 draw calls, 0 GPU allocations) when solarCutawayAngleDeg === 0', () => {
      const geoSpy = vi.spyOn(THREE.SphereGeometry.prototype, 'dispose');
      const { container, unmount } = render(
        React.createElement(SolarInPlaceCutaway, {
          sunRadius: 18,
          solarCutawayAngleDeg: 0,
          solarHelioPMode: 'l6_m4',
        })
      );
      expect(container.firstChild).toBeNull();
      expect(tracker.capturedFrameCallbacks).toHaveLength(1);
      // Even if a parent calls useFrame, zero Vector3 allocations occur
      const mockCam = new THREE.Vector3(0, 0, 100);
      tracker.vector3ConstructCount = 0;
      tracker.capturedFrameCallbacks[0](
        { clock: { elapsedTime: 1.5, getElapsedTime: () => 1.5 }, camera: { position: mockCam } },
        0.016
      );
      expect(tracker.vector3ConstructCount).toBe(0);
      unmount();
      expect(geoSpy).not.toHaveBeenCalled();
    });

    it('R1.a renders 4 interior zones + p-mode displacement at 90 deg cutaway, sets NOOP_RAYCAST, disposes on unmount & 0 Vector3 allocs', () => {
      const cutawaySrc = readSrc('entities/Sun/SolarInPlaceCutaway.tsx');
      expect(cutawaySrc).not.toContain('<pointLight');
      expect(cutawaySrc).not.toContain('<spotLight');
      expect(cutawaySrc).toContain('NOOP_RAYCAST');

      const disposeGeoSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
      const disposeMatSpy = vi.spyOn(THREE.Material.prototype, 'dispose');

      const { container, unmount } = render(
        React.createElement(SolarInPlaceCutaway, {
          sunRadius: 18,
          solarCutawayAngleDeg: 90,
          solarHelioPMode: 'l6_m4',
          solarChannel: 'hmi_magnetogram',
          solarCycleYear: 15,
        })
      );

      expect(container.firstChild).not.toBeNull();
      expect(container.querySelectorAll('mesh').length).toBeGreaterThanOrEqual(4);

      const mockCam = new THREE.Vector3(0, 0, 100);
      tracker.vector3ConstructCount = 0;
      for (let i = 0; i < 30; i++) {
        tracker.capturedFrameCallbacks.forEach((cb) =>
          cb(
            {
              clock: { elapsedTime: i * 0.016, getElapsedTime: () => i * 0.016 },
              camera: { position: mockCam },
            },
            0.016
          )
        );
      }
      expect(tracker.vector3ConstructCount).toBe(0);

      unmount();
      expect(disposeGeoSpy).toHaveBeenCalled();
      expect(disposeMatSpy).toHaveBeenCalled();
    });

    it('Sun hides outer photosphere mesh and activates SolarInPlaceCutaway at 90 deg while setting HMI/Hale uniforms', () => {
      const sunSrc = readSrc('entities/Sun/Sun.tsx');
      expect(sunSrc).toContain('SolarInPlaceCutaway');
      expect(sunSrc).toContain('uChannelIndex');
      expect(sunSrc).toContain('uHalePolarity');

      const { container, rerender, unmount } = render(
        React.createElement(Sun, {
          omitLights: true,
          hideEvents: true,
          solarChannel: 'hmi_magnetogram',
          solarCycleYear: 15,
          solarCutawayAngleDeg: 0,
          solarHelioPMode: 'none',
        })
      );
      expect(container.querySelector('[name="solar-in-place-cutaway"]')).toBeNull();

      rerender(
        React.createElement(Sun, {
          omitLights: true,
          hideEvents: true,
          solarChannel: 'hmi_magnetogram',
          solarCycleYear: 15,
          solarCutawayAngleDeg: 90,
          solarHelioPMode: 'l6_m4',
        })
      );
      expect(container.querySelector('[name="solar-in-place-cutaway"]')).not.toBeNull();

      const mockCam = new THREE.Vector3(0, 0, 100);
      tracker.vector3ConstructCount = 0;
      for (let i = 0; i < 20; i++) {
        tracker.capturedFrameCallbacks.forEach((cb) =>
          cb(
            {
              clock: { elapsedTime: i * 0.016, getElapsedTime: () => i * 0.016 },
              camera: { position: mockCam },
            },
            0.016
          )
        );
      }
      expect(tracker.vector3ConstructCount).toBe(0);

      unmount();
    });
  });

  describe('R2 & R2.a: Parker Spiral (0.1–30 AU) & Heliospheric Current Sheet (7°–65°)', () => {
    it('R2.a decreases azimuthal winding angle at 1 AU when solarWindSpeedKms increases from 350 to 750 km/s', () => {
      const delta350 = computeParkerAzimuthDeltaAt1AuRad(350);
      const delta750 = computeParkerAzimuthDeltaAt1AuRad(750);
      expect(delta350).toBeGreaterThan(0.5);
      expect(delta750).toBeGreaterThan(0.2);
      expect(delta750).toBeLessThan(delta350);

      const outA = { x: 0, y: 0, z: 0 };
      const outB = { x: 0, y: 0, z: 0 };
      const pSlow = computeParkerSpiralPoint(1.0, 0, 350, outA);
      const pFast = computeParkerSpiralPoint(1.0, 0, 750, outB);
      expect(pSlow).toBe(outA);
      expect(pFast).toBe(outB);
      expect(Math.hypot(pSlow.x, pSlow.z)).toBeCloseTo(1.0, 5);
      expect(Math.hypot(pFast.x, pFast.z)).toBeCloseTo(1.0, 5);

      const p30 = computeParkerSpiralPoint(30.0, 0, 450);
      expect(Math.hypot(p30.x, p30.z)).toBeCloseTo(30.0, 4);

      const hcsLowTilt = Math.abs(computeHcsElevationAu(10, Math.PI / 2, 7, 0));
      const hcsHighTilt = Math.abs(computeHcsElevationAu(10, Math.PI / 2, 65, 0));
      expect(hcsHighTilt).toBeGreaterThan(hcsLowTilt);
      expect(hcsHighTilt).toBeLessThanOrEqual(10);
    });

    it('returns null when disabled and updates Parker spiral + HCS Float32Array buffers in-place with 0 Vector3 allocations', () => {
      const parkerSrc = readSrc('entities/Sun/ParkerSpiralOverlay.tsx');
      expect(parkerSrc).not.toContain('<pointLight');
      expect(parkerSrc).not.toContain('<spotLight');
      expect(parkerSrc).toContain('NOOP_RAYCAST');

      const { container: offContainer, unmount: unmountOff } = render(
        React.createElement(ParkerSpiralOverlay, { enabled: false })
      );
      expect(offContainer.firstChild).toBeNull();
      unmountOff();

      const disposeGeoSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
      const disposeMatSpy = vi.spyOn(THREE.Material.prototype, 'dispose');

      const { container, rerender, unmount } = render(
        React.createElement(ParkerSpiralOverlay, {
          enabled: true,
          solarWindSpeedKms: 350,
          hcsTiltDeg: 25,
          auToSceneScale: 10,
        })
      );

      expect(container.firstChild).not.toBeNull();
      expect(container.querySelectorAll('lineSegments').length).toBeGreaterThanOrEqual(2);
      expect(container.querySelectorAll('mesh').length).toBeGreaterThanOrEqual(1);

      const mockCam = new THREE.Vector3(0, 120, 220);
      tracker.vector3ConstructCount = 0;
      for (let i = 0; i < 60; i++) {
        tracker.capturedFrameCallbacks.forEach((cb) =>
          cb(
            {
              clock: { elapsedTime: i * 0.016, getElapsedTime: () => i * 0.016 },
              camera: { position: mockCam },
            },
            0.016
          )
        );
      }
      expect(tracker.vector3ConstructCount).toBe(0);

      // Rerendering with higher solarWindSpeedKms (750) keeps the same buffers and updates in-place with 0 Vector3 allocs
      rerender(
        React.createElement(ParkerSpiralOverlay, {
          enabled: true,
          solarWindSpeedKms: 750,
          hcsTiltDeg: 45,
          auToSceneScale: 10,
        })
      );
      expect(disposeGeoSpy).not.toHaveBeenCalled();
      tracker.vector3ConstructCount = 0;
      tracker.capturedFrameCallbacks[tracker.capturedFrameCallbacks.length - 1](
        {
          clock: { elapsedTime: 1.5, getElapsedTime: () => 1.5 },
          camera: { position: mockCam },
        },
        0.016
      );
      expect(tracker.vector3ConstructCount).toBe(0);

      unmount();
      expect(disposeGeoSpy).toHaveBeenCalled();
      expect(disposeMatSpy).toHaveBeenCalled();
    });
  });
});
