import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { readSrc } from '@/tests/helpers/repoPaths';

let vector3ConstructCount = 0;
const capturedFrameCallbacks: Array<(state: { clock: { elapsedTime: number } }, delta: number) => void> = [];

vi.mock('@react-three/fiber', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@react-three/fiber')>();
  return {
    ...actual,
    useFrame: (cb: (state: { clock: { elapsedTime: number } }, delta: number) => void) => {
      capturedFrameCallbacks.push(cb);
    },
  };
});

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

import * as THREE from 'three';
import {
  EARTH_OBSERVATORY_SITES,
  computeLocalSiderealTimeHours,
  equatorialToHorizontal,
  computeMaxAltitudeDeg,
  horizontalToDomePosition,
  getVisibleObservatorySkyTargets,
  buildObservatorySkyBuffers,
  EarthObservatoryScene,
} from '@/scenes/CosmicLabs/SolarAndPlanetary/EarthObservatoryScene';
import {
  EARTH_ORBIT_SHELLS,
  computeJ2NodalPrecessionRateDegPerDay,
  computeSatelliteOrbitalState,
  EarthOrbitalPassLayer,
  type EarthOrbitShellFilter,
} from '@/entities/Planet/EarthOrbitalPassLayer';
import { EarthObservatoryHUD } from '@/ui/CosmicLabs/EarthObservatoryHUD';

describe('Wave 48 (T5): 3 Earth Observatories & Earth Orbital Pass Layer (Pillar R6)', () => {
  beforeEach(() => {
    cleanup();
    capturedFrameCallbacks.length = 0;
    vector3ConstructCount = 0;
  });

  describe('R6: 3 Earth Observatory Sites & True Local Sidereal / Latitude Sky Math', () => {
    it('defines mauna_kea (19.82° N), atacama_alma (23.02° S), and svalbard (78.15° N) with authentic coordinates and bilingual metadata', () => {
      expect(Object.keys(EARTH_OBSERVATORY_SITES).sort()).toEqual([
        'atacama_alma',
        'mauna_kea',
        'svalbard',
      ]);

      expect(EARTH_OBSERVATORY_SITES.mauna_kea.latDeg).toBeCloseTo(19.8207, 3);
      expect(EARTH_OBSERVATORY_SITES.mauna_kea.lonDeg).toBeCloseTo(-155.4681, 3);
      expect(EARTH_OBSERVATORY_SITES.mauna_kea.elevationM).toBe(4207);

      expect(EARTH_OBSERVATORY_SITES.atacama_alma.latDeg).toBeCloseTo(-23.0234, 3);
      expect(EARTH_OBSERVATORY_SITES.atacama_alma.lonDeg).toBeCloseTo(-67.7538, 3);
      expect(EARTH_OBSERVATORY_SITES.atacama_alma.elevationM).toBe(5058);

      expect(EARTH_OBSERVATORY_SITES.svalbard.latDeg).toBeCloseTo(78.1531, 3);
      expect(EARTH_OBSERVATORY_SITES.svalbard.lonDeg).toBeCloseTo(16.0289, 3);
      expect(EARTH_OBSERVATORY_SITES.svalbard.elevationM).toBe(458);

      for (const site of Object.values(EARTH_OBSERVATORY_SITES)) {
        expect(site.nameVi.length).toBeGreaterThan(3);
        expect(site.nameEn.length).toBeGreaterThan(3);
        expect(site.instrumentVi.length).toBeGreaterThan(3);
        expect(site.instrumentEn.length).toBeGreaterThan(3);
      }
    });

    it('computes deterministic Local Sidereal Time in [0, 24) shifted by longitude / 15', () => {
      const lstGreenwich = computeLocalSiderealTimeHours(0, 12, 2000);
      expect(lstGreenwich).toBeGreaterThanOrEqual(0);
      expect(lstGreenwich).toBeLessThan(24);
      // At J2000.0 (2000-01-01T12:00Z), GMST is ~18.697h
      expect(lstGreenwich).toBeCloseTo(18.697, 2);

      const lstEast90 = computeLocalSiderealTimeHours(90, 12, 2000);
      expect((lstEast90 - lstGreenwich + 24) % 24).toBeCloseTo(6.0, 3);

      const lstWest90 = computeLocalSiderealTimeHours(-90, 12, 2000);
      expect((lstGreenwich - lstWest90 + 24) % 24).toBeCloseTo(6.0, 3);
    });

    it('R6.a: shows Crux and Galactic Center high/near zenith at atacama_alma during local night', () => {
      const alma = EARTH_OBSERVATORY_SITES.atacama_alma;
      // 03:30 UTC is ~23:00 local solar time in Atacama (lon -67.75° W)
      const sky = getVisibleObservatorySkyTargets('atacama_alma', 3.5);

      const crux = sky.visibleTargets.find((t) => t.id === 'crux');
      const galacticCenter = sky.visibleTargets.find((t) => t.id === 'galactic_center');

      expect(crux).toBeDefined();
      expect(crux!.altitudeDeg).toBeGreaterThan(15);
      expect(crux!.visibleAboveHorizon).toBe(true);

      expect(galacticCenter).toBeDefined();
      expect(galacticCenter!.altitudeDeg).toBeGreaterThan(60);
      expect(galacticCenter!.visibleAboveHorizon).toBe(true);

      // Verify Svalbard sees Polaris near zenith (~78.15° altitude)
      const polarisAtSvalbard = equatorialToHorizontal(
        2.53,
        89.26,
        computeLocalSiderealTimeHours(EARTH_OBSERVATORY_SITES.svalbard.lonDeg, 23.0),
        EARTH_OBSERVATORY_SITES.svalbard.latDeg
      );
      expect(polarisAtSvalbard.altitudeDeg).toBeGreaterThan(75);
      expect(polarisAtSvalbard.visibleAboveHorizon).toBe(true);
      expect(alma.latDeg).toBeLessThan(0);
    });

    it('R6.b (neg): Polaris max altitude at atacama_alma (-23.02° S) is strictly negative and Polaris is never above horizon', () => {
      const almaLat = EARTH_OBSERVATORY_SITES.atacama_alma.latDeg;
      const polarisDec = 89.26;
      const maxAlt = computeMaxAltitudeDeg(polarisDec, almaLat);

      expect(maxAlt).toBeCloseTo(-22.28, 1);
      expect(maxAlt).toBeLessThan(0);

      for (let lst = 0; lst < 24; lst += 0.5) {
        const hz = equatorialToHorizontal(2.53, polarisDec, lst, almaLat);
        expect(hz.altitudeDeg).toBeLessThan(0);
        expect(hz.visibleAboveHorizon).toBe(false);
      }

      const sky = getVisibleObservatorySkyTargets('atacama_alma', 3.5);
      expect(sky.polaris.altitudeDeg).toBeLessThan(0);
      expect(sky.polaris.visibleAboveHorizon).toBe(false);
      expect(sky.visibleTargets.some((t) => t.id === 'polaris')).toBe(false);
    });

    it('horizontalToDomePosition reuses out Vector3 without allocation and maps altitude > 0 to y > 0', () => {
      const out = new THREE.Vector3();
      vector3ConstructCount = 0;

      const zenith = horizontalToDomePosition(90, 0, 80, out);
      expect(zenith).toBe(out);
      expect(zenith.y).toBeCloseTo(80, 4);
      expect(zenith.x).toBeCloseTo(0, 4);
      expect(zenith.z).toBeCloseTo(0, 4);

      const east = horizontalToDomePosition(0, 90, 80, out);
      expect(east.x).toBeCloseTo(80, 4);
      expect(east.y).toBeCloseTo(0, 4);

      const below = horizontalToDomePosition(-22, 0, 80, out);
      expect(below.y).toBeLessThan(0);
      expect(vector3ConstructCount).toBe(0);
    });
  });

  describe('R6: 5 Earth Orbital Shells, J2 Nodal Precession & EarthOrbitalPassLayer', () => {
    it('defines 5 authentic orbital shells (ISS, Hubble, SSO, Molniya, GEO) with accurate J2 precession rates', () => {
      const ids = EARTH_ORBIT_SHELLS.map((s) => s.id);
      expect(ids).toEqual(['iss', 'hubble', 'sso', 'molniya', 'geo']);

      const iss = EARTH_ORBIT_SHELLS.find((s) => s.id === 'iss')!;
      const hubble = EARTH_ORBIT_SHELLS.find((s) => s.id === 'hubble')!;
      const sso = EARTH_ORBIT_SHELLS.find((s) => s.id === 'sso')!;
      const molniya = EARTH_ORBIT_SHELLS.find((s) => s.id === 'molniya')!;
      const geo = EARTH_ORBIT_SHELLS.find((s) => s.id === 'geo')!;

      expect(iss.inclinationDeg).toBeCloseTo(51.6, 1);
      expect(hubble.inclinationDeg).toBeCloseTo(28.5, 1);
      expect(sso.inclinationDeg).toBeCloseTo(97.9, 1);
      expect(molniya.inclinationDeg).toBeCloseTo(63.4, 1);
      expect(molniya.eccentricity).toBeCloseTo(0.72, 2);
      expect(geo.inclinationDeg).toBe(0);

      const j2Iss = computeJ2NodalPrecessionRateDegPerDay(iss.semiMajorKm, iss.eccentricity, iss.inclinationDeg);
      const j2Hubble = computeJ2NodalPrecessionRateDegPerDay(hubble.semiMajorKm, hubble.eccentricity, hubble.inclinationDeg);
      const j2Sso = computeJ2NodalPrecessionRateDegPerDay(sso.semiMajorKm, sso.eccentricity, sso.inclinationDeg);
      const j2Molniya = computeJ2NodalPrecessionRateDegPerDay(molniya.semiMajorKm, molniya.eccentricity, molniya.inclinationDeg);
      const j2Geo = computeJ2NodalPrecessionRateDegPerDay(geo.semiMajorKm, geo.eccentricity, geo.inclinationDeg);

      // Prograde LEO precesses westward (< 0)
      expect(j2Iss).toBeLessThan(-3);
      expect(j2Hubble).toBeLessThan(-5);
      // Retrograde SSO precesses eastward (~ +0.95..+1.0 deg/day to match Earth's solar motion)
      expect(j2Sso).toBeGreaterThan(0.8);
      expect(j2Sso).toBeLessThan(1.2);
      // Molniya & GEO magnitudes
      expect(j2Molniya).toBeLessThan(0);
      expect(Math.abs(j2Geo)).toBeLessThan(0.05);
    });

    it('computes deterministic satellite positions outside earthRadius and advances J2 RAAN', () => {
      const s0 = computeSatelliteOrbitalState('molniya', 0, 2.5);
      const s1 = computeSatelliteOrbitalState('molniya', 86400, 2.5);

      const r0 = Math.hypot(s0.position[0], s0.position[1], s0.position[2]);
      const r1 = Math.hypot(s1.position[0], s1.position[1], s1.position[2]);
      expect(r0).toBeGreaterThan(2.5);
      expect(r1).toBeGreaterThan(2.5);
      expect(s1.raanDeg).not.toBe(s0.raanDeg);

      const subR = Math.hypot(
        s0.subSatellitePosition[0],
        s0.subSatellitePosition[1],
        s0.subSatellitePosition[2]
      );
      expect(subR).toBeCloseTo(2.5 * 1.018, 2);
    });

    it('guards NaN and Infinity inputs to return strictly finite J2 precession and orbital state', () => {
      const badJ2 = computeJ2NodalPrecessionRateDegPerDay(Number.NaN, Number.POSITIVE_INFINITY, Number.NaN);
      expect(Number.isFinite(badJ2)).toBe(true);

      for (const badElapsed of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
        const st = computeSatelliteOrbitalState('iss', badElapsed, Number.NaN);
        expect(st.position.every(Number.isFinite)).toBe(true);
        expect(st.subSatellitePosition.every(Number.isFinite)).toBe(true);
        expect(Number.isFinite(st.subSatelliteLatDeg)).toBe(true);
        expect(Number.isFinite(st.subSatelliteLonDeg)).toBe(true);
        expect(Number.isFinite(st.altitudeKm)).toBe(true);
        expect(Number.isFinite(st.j2PrecessionDegPerDay)).toBe(true);
        expect(Number.isFinite(st.raanDeg)).toBe(true);
        expect(Number.isFinite(st.trueAnomalyDeg)).toBe(true);
        expect(Number.isFinite(st.footprintRadiusDeg)).toBe(true);
      }
    });

    it('throttles orbit/ground-track buffer uploads to <= 10 Hz across 60 frames with zero allocations in useFrame', () => {
      const layerSrc = readSrc('entities/Planet/EarthOrbitalPassLayer.tsx');
      const useFrameIdx = layerSrc.indexOf('useFrame(');
      expect(useFrameIdx).toBeGreaterThan(-1);
      const useFrameBody = layerSrc.slice(useFrameIdx);
      expect(useFrameBody).not.toContain('computeSatelliteOrbitalState');
      expect(useFrameBody).toContain('computeSatelliteKinematics');
      expect(useFrameBody).toContain('writeSubSatellitePointToArray');

      let needsUpdateSets = 0;
      const origDesc = Object.getOwnPropertyDescriptor(THREE.BufferAttribute.prototype, 'needsUpdate');
      Object.defineProperty(THREE.BufferAttribute.prototype, 'needsUpdate', {
        configurable: true,
        set(val: boolean) {
          if (val) needsUpdateSets++;
          origDesc?.set?.call(this, val);
        },
        get() {
          return origDesc?.get?.call(this) ?? false;
        },
      });

      try {
        const { unmount } = render(
          React.createElement(EarthOrbitalPassLayer, {
            visible: true,
            shellFilter: 'iss',
            earthRadius: 2.5,
          })
        );

        // Reset counter after initial useEffect mount upload
        needsUpdateSets = 0;
        vector3ConstructCount = 0;

        // 60 frames over 0..944ms -> >= 100ms throttle allows at most 10 rebuilds (2 buffers each = <= 20 uploads)
        for (let i = 0; i < 60; i++) {
          for (const cb of capturedFrameCallbacks) {
            cb({ clock: { elapsedTime: i * 0.016 } }, 0.016);
          }
        }
        expect(vector3ConstructCount).toBe(0);
        expect(needsUpdateSets).toBeGreaterThan(0);
        expect(needsUpdateSets).toBeLessThanOrEqual(20);
        unmount();
      } finally {
        if (origDesc) {
          Object.defineProperty(THREE.BufferAttribute.prototype, 'needsUpdate', origDesc);
        }
      }
    });

    it('returns null when visible=false, filters shells, disposes GPU assets, and runs useFrame with 0 Vector3 allocations', () => {
      const hidden = render(
        React.createElement(EarthOrbitalPassLayer, { visible: false, earthRadius: 2.5 })
      );
      expect(hidden.container.firstChild).toBeNull();
      hidden.unmount();

      const disposeGeoSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
      const disposeMatSpy = vi.spyOn(THREE.Material.prototype, 'dispose');

      const { container, rerender, unmount } = render(
        React.createElement(EarthOrbitalPassLayer, {
          visible: true,
          shellFilter: 'all',
          earthRadius: 2.5,
        })
      );
      expect(container.querySelector('[name="earth-orbital-pass-layer"]')).not.toBeNull();
      expect(container.querySelectorAll('[data-shell-id]').length).toBe(5);

      rerender(
        React.createElement(EarthOrbitalPassLayer, {
          visible: true,
          shellFilter: 'molniya',
          earthRadius: 2.5,
        })
      );
      expect(container.querySelectorAll('[data-shell-id]').length).toBe(1);

      vector3ConstructCount = 0;
      for (const cb of capturedFrameCallbacks) {
        cb({ clock: { elapsedTime: 12.5 } }, 0.016);
      }
      expect(vector3ConstructCount).toBe(0);

      unmount();
      expect(disposeGeoSpy).toHaveBeenCalled();
      expect(disposeMatSpy).toHaveBeenCalled();
      disposeGeoSpy.mockRestore();
      disposeMatSpy.mockRestore();
    });
  });

  describe('INV2 & INV3: GPU & Loop Discipline for EarthObservatoryScene and EarthOrbitalPassLayer', () => {
    it('keeps 0 dynamic pointLight/spotLight, uses NOOP_RAYCAST, disposes on unmount, and has 0 Vector3 allocs in useFrame', () => {
      for (const file of [
        'scenes/CosmicLabs/SolarAndPlanetary/EarthObservatoryScene.tsx',
        'entities/Planet/EarthOrbitalPassLayer.tsx',
      ]) {
        const src = readSrc(file);
        expect(src).not.toContain('<pointLight');
        expect(src).not.toContain('<spotLight');
        expect(src).toContain('NOOP_RAYCAST');
        expect(src).toContain('.dispose()');
      }

      const disposeGeoSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
      const disposeMatSpy = vi.spyOn(THREE.Material.prototype, 'dispose');

      const { container, rerender, unmount } = render(
        React.createElement(EarthObservatoryScene, {
          observatoryId: 'atacama_alma',
          utcHours: 3.5,
          targetZenith: true,
        })
      );
      expect(container.querySelector('[name="earth-observatory-scene"]')).not.toBeNull();

      rerender(
        React.createElement(EarthObservatoryScene, {
          observatoryId: 'svalbard',
          utcHours: 23.0,
          showSkyGrid: true,
        })
      );

      vector3ConstructCount = 0;
      for (const cb of capturedFrameCallbacks) {
        cb({ clock: { elapsedTime: 5.0 } }, 0.016);
      }
      expect(vector3ConstructCount).toBe(0);

      unmount();
      expect(disposeGeoSpy).toHaveBeenCalled();
      expect(disposeMatSpy).toHaveBeenCalled();
      disposeGeoSpy.mockRestore();
      disposeMatSpy.mockRestore();
    });

    it('produces distinct gridPositions for equatorial, ecliptic, and galactic grid modes and shifts background stars under precessionYear=14000', () => {
      const eq = buildObservatorySkyBuffers({
        observatoryId: 'atacama_alma',
        utcHours: 3.5,
        skyCoordGridMode: 'equatorial',
        precessionYear: 2000,
      });
      const ec = buildObservatorySkyBuffers({
        observatoryId: 'atacama_alma',
        utcHours: 3.5,
        skyCoordGridMode: 'ecliptic',
        precessionYear: 2000,
      });
      const gal = buildObservatorySkyBuffers({
        observatoryId: 'atacama_alma',
        utcHours: 3.5,
        skyCoordGridMode: 'galactic',
        precessionYear: 2000,
      });

      expect(eq.gridSegCount).toBeGreaterThan(20);
      expect(ec.gridSegCount).toBeGreaterThan(20);
      expect(gal.gridSegCount).toBeGreaterThan(20);

      const sliceEq = Array.from(eq.gridPositions.slice(0, eq.gridSegCount * 6));
      const sliceEc = Array.from(ec.gridPositions.slice(0, ec.gridSegCount * 6));
      const sliceGal = Array.from(gal.gridPositions.slice(0, gal.gridSegCount * 6));
      expect(sliceEq).not.toEqual(sliceEc);
      expect(sliceEq).not.toEqual(sliceGal);
      expect(sliceEc).not.toEqual(sliceGal);

      // Background filler stars (past BRIGHT_NAV_STARS) must shift when precessionYear changes from 2000 to 14000
      const epoch14k = buildObservatorySkyBuffers({
        observatoryId: 'atacama_alma',
        utcHours: 3.5,
        skyCoordGridMode: 'equatorial',
        precessionYear: 14000,
      });
      const bgStartIdx = 35 * 3;
      let maxDelta = 0;
      const limit = Math.min(eq.visibleStarCount, epoch14k.visibleStarCount) * 3;
      for (let i = bgStartIdx; i < limit; i++) {
        const d = Math.abs(eq.starPositions[i] - epoch14k.starPositions[i]);
        if (d > maxDelta) maxDelta = d;
      }
      expect(maxDelta).toBeGreaterThan(1.0);
    });
  });

  describe('EarthObservatoryHUD (R6, R8.a, INV4)', () => {
    it('switches 3 sites and 6 orbital pass filters, confirms Atacama Crux/Galactic Center visible and Polaris below horizon, and supports bilingual vi/en', () => {
      const onSelectObs = vi.fn();
      const onChangeShell = vi.fn();
      const onExit = vi.fn();

      const { getByTestId, rerender } = render(
        React.createElement(EarthObservatoryHUD, {
          observatoryId: 'atacama_alma',
          onSelectObservatory: onSelectObs,
          utcHours: 3.5,
          orbitalShellFilter: 'all',
          onChangeShellFilter: onChangeShell,
          onExit,
          isVi: true,
        })
      );

      const hud = getByTestId('earth-observatory-hud');
      expect(hud).toBeDefined();

      // Confirm Crux & Galactic Center visible and Polaris strictly below horizon (< 0°)
      const targetsText = getByTestId('observatory-visible-targets').textContent ?? '';
      expect(targetsText).toMatch(/Crux|Nam Thập Tự/i);
      expect(targetsText).toMatch(/Galactic Center|Tâm Ngân Hà/i);
      const polarisStatus = getByTestId('observatory-polaris-status').textContent ?? '';
      expect(polarisStatus).toMatch(/-\d+/);

      // Mobile viewport overflow safety class
      expect(hud.innerHTML).toContain('max-h-[45dvh]');

      // Click site pills
      fireEvent.click(getByTestId('observatory-site-mauna_kea'));
      expect(onSelectObs).toHaveBeenCalledWith('mauna_kea');
      fireEvent.click(getByTestId('observatory-site-svalbard'));
      expect(onSelectObs).toHaveBeenCalledWith('svalbard');

      // Click orbital shell filter pills
      const filters: EarthOrbitShellFilter[] = ['all', 'iss', 'hubble', 'sso', 'molniya', 'geo'];
      for (const f of filters) {
        fireEvent.click(getByTestId(`orbit-shell-filter-${f}`));
        expect(onChangeShell).toHaveBeenCalledWith(f);
      }

      // Click exit
      fireEvent.click(getByTestId('earth-observatory-exit-btn'));
      expect(onExit).toHaveBeenCalledTimes(1);

      // English check: zero Vietnamese diacritics
      rerender(
        React.createElement(EarthObservatoryHUD, {
          observatoryId: 'atacama_alma',
          utcHours: 3.5,
          orbitalShellFilter: 'iss',
          isVi: false,
        })
      );
      const enText = getByTestId('earth-observatory-hud').textContent ?? '';
      expect(enText).not.toMatch(/[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i);
    });
  });
});
