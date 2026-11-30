import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import * as THREE from 'three';
import { readSrc } from '@/tests/helpers/repoPaths';

const mockThreeScene = new THREE.Scene();

vi.mock('@react-three/fiber', () => ({
  useFrame: vi.fn(),
  useThree: () => ({
    camera: new THREE.PerspectiveCamera(50, 1.77, 0.1, 1000),
    scene: mockThreeScene,
  }),
}));

import {
  CONSTELLATION_SPECS,
  ZODIAC_CONSTELLATION_IDS,
  NORTH_SOUTH_CONSTELLATION_IDS,
} from '@/data/starCatalog';
import { MESSIER_CATALOG, getMessierObjectById } from '@/data/messierCatalog';
import {
  PRECESSION_PERIOD_YEARS,
  PRECESSION_MIN_YEAR,
  PRECESSION_MAX_YEAR,
  OBLIQUITY_J2000_DEG,
  POLE_STAR_MILESTONES,
  computeNorthCelestialPoleEquatorialJ2000,
  angularSeparationDeg,
  precessEquatorialToEpochDirection,
  buildPrecessionPoleTrailPoints,
  galacticToEquatorialJ2000,
  eclipticToEquatorialJ2000,
} from '@/simulation/ephemeris/AxialPrecessionPhysics';
import {
  CelestialOverlay,
  buildConstellationPositions,
  buildCoordGridPositions,
} from '@/entities/Constellations/CelestialOverlay';
import {
  EarthTelescopeModal,
  TARGET_OPTIONS,
  buildTelescopeOpticalScene,
} from '@/ui/Modals/EarthTelescopeModal';
import {
  TELESCOPE_EYEPIECE_PRESETS,
  computeApparentSkyMetrics,
} from '@/simulation/ephemeris/ApparentSkyPhysics';
import { useAppStore } from '@/stores/useAppStore';
import { useI18nStore } from '@/i18n';

describe('Waves 46–47 (T4): 24 Constellations, 25,772y Axial Precession, 3 Sky Grids & 16 Messier Objects', () => {
  beforeEach(() => {
    useAppStore.setState({ showStarMap: true, targetId: 'earth', hoveredId: null });
    useI18nStore.setState({ language: 'en' });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('R5.1: 24 IAU Constellations (12 Zodiac + 12 North/South) with positive distancePc', () => {
    it('exports exactly 24 constellations split into 12 zodiac and 12 north/south with distancePc > 0 on every star', () => {
      expect(CONSTELLATION_SPECS).toHaveLength(24);
      expect(ZODIAC_CONSTELLATION_IDS).toHaveLength(12);
      expect(NORTH_SOUTH_CONSTELLATION_IDS).toHaveLength(12);

      const ids = new Set(CONSTELLATION_SPECS.map((c) => c.id));
      expect(ids.size).toBe(24);

      for (const zId of ZODIAC_CONSTELLATION_IDS) {
        expect(ids.has(zId)).toBe(true);
      }
      for (const nsId of NORTH_SOUTH_CONSTELLATION_IDS) {
        expect(ids.has(nsId)).toBe(true);
      }

      // Must include key pole-star and zodiac constellations
      expect(ids.has('constellation_ursa_minor')).toBe(true);
      expect(ids.has('constellation_draco')).toBe(true);
      expect(ids.has('constellation_lyra')).toBe(true);
      expect(ids.has('constellation_andromeda')).toBe(true);
      expect(ids.has('constellation_sagittarius')).toBe(true);

      // CRITICAL INVARIANT: every featuredStar across all 24 constellations must have distancePc > 0
      for (const spec of CONSTELLATION_SPECS) {
        expect(spec.pairs.length).toBeGreaterThanOrEqual(2);
        expect(spec.featuredStars.length).toBeGreaterThanOrEqual(3);
        expect(spec.labelVi.length).toBeGreaterThan(0);
        expect(spec.labelEn.length).toBeGreaterThan(0);
        for (const star of spec.featuredStars) {
          expect(typeof star.distancePc).toBe('number');
          expect(star.distancePc!).toBeGreaterThan(0);
        }
      }

      const positions = buildConstellationPositions(6500);
      expect(positions.length).toBeGreaterThan(300);
      expect(positions.length % 6).toBe(0);
    });
  });

  describe('R5.2: 16 Authentic Messier Deep-Sky Objects Catalog', () => {
    it('exports 16 Messier objects covering M1..M104 with required metadata and dust lanes for M31, M51, M104', () => {
      expect(MESSIER_CATALOG).toHaveLength(16);

      const expectedIds = [
        'M1', 'M8', 'M13', 'M16', 'M20', 'M27', 'M31', 'M33',
        'M42', 'M44', 'M45', 'M51', 'M57', 'M81', 'M101', 'M104',
      ];
      for (const id of expectedIds) {
        const entry = getMessierObjectById(id);
        expect(entry, `Missing Messier ${id}`).toBeDefined();
        expect(entry!.messierNumber).toBe(Number(id.slice(1)));
        expect(entry!.nameVi.length).toBeGreaterThan(0);
        expect(entry!.nameEn.length).toBeGreaterThan(0);
        expect(entry!.summaryVi.length).toBeGreaterThan(10);
        expect(entry!.summaryEn.length).toBeGreaterThan(10);
        expect(entry!.angularSizeArcmin).toBeGreaterThan(0);
        expect(entry!.distanceLy).toBeGreaterThan(0);
        expect(entry!.raHours).toBeGreaterThanOrEqual(0);
        expect(entry!.raHours).toBeLessThan(24);
        expect(entry!.decDeg).toBeGreaterThanOrEqual(-90);
        expect(entry!.decDeg).toBeLessThanOrEqual(90);
      }

      for (const dustyId of ['M31', 'M51', 'M104']) {
        const dusty = getMessierObjectById(dustyId)!;
        expect(dusty.type).toBe('spiral_galaxy');
        expect(dusty.dustLaneIntensity).toBeGreaterThan(0);
      }
    });
  });

  describe('R5.a: 25,772-Year Axial Precession & 3 Sky Coordinate Frames', () => {
    it('moves NCP from Polaris (~2000) to within <5 deg of Vega at +14000 and near Thuban at -2800', () => {
      expect(PRECESSION_PERIOD_YEARS).toBe(25772);
      expect(PRECESSION_MIN_YEAR).toBe(-13000);
      expect(PRECESSION_MAX_YEAR).toBe(15000);
      expect(OBLIQUITY_J2000_DEG).toBeCloseTo(23.4392911, 5);
      expect(POLE_STAR_MILESTONES).toHaveLength(4);

      const ncp2000 = computeNorthCelestialPoleEquatorialJ2000(2000);
      expect(ncp2000.decDeg).toBeCloseTo(90, 4);

      // R5.a: at year = 14000, NCP is within < 5 deg of Vega
      const vega = POLE_STAR_MILESTONES.find((m) => m.id === 'vega')!;
      const ncp14000 = computeNorthCelestialPoleEquatorialJ2000(14000);
      const sepVega = angularSeparationDeg(
        ncp14000.raHours,
        ncp14000.decDeg,
        vega.raHours,
        vega.decDeg
      );
      expect(sepVega).toBeLessThan(5.0);

      // At year = -2800, NCP passes close to Thuban (< 2 deg)
      const thuban = POLE_STAR_MILESTONES.find((m) => m.id === 'thuban')!;
      const ncpMinus2800 = computeNorthCelestialPoleEquatorialJ2000(-2800);
      const sepThuban = angularSeparationDeg(
        ncpMinus2800.raHours,
        ncpMinus2800.decDeg,
        thuban.raHours,
        thuban.decDeg
      );
      expect(sepThuban).toBeLessThan(2.0);

      // Zero-alloc precessEquatorialToEpochDirection brings Vega near +Y pole at year 14000
      const out: [number, number, number] = [0, 0, 0];
      const vegaEpochDir = precessEquatorialToEpochDirection(
        vega.raHours,
        vega.decDeg,
        14000,
        1,
        out
      );
      expect(vegaEpochDir).toBe(out);
      // dot((0,1,0), vegaEpochDir) = y = cos(sepVega) > cos(5 deg)
      expect(vegaEpochDir[1]).toBeGreaterThan(Math.cos((5 * Math.PI) / 180));
    });

    it('transforms ecliptic and galactic coordinates accurately and builds full 25,772y pole trail', () => {
      // Ecliptic pole (lon=0, lat=90) -> RA=18h, Dec=66.56 deg
      const nep = eclipticToEquatorialJ2000(0, 90);
      expect(nep.raHours).toBeCloseTo(18, 2);
      expect(nep.decDeg).toBeCloseTo(90 - OBLIQUITY_J2000_DEG, 3);

      // Vernal equinox (lon=0, lat=0) -> RA=0h, Dec=0 deg
      const vernal = eclipticToEquatorialJ2000(0, 0);
      expect(vernal.decDeg).toBeCloseTo(0, 4);

      // Galactic center (l=0, b=0) -> Sgr A* (~RA 17.76h, Dec -28.94 deg)
      const gc = galacticToEquatorialJ2000(0, 0);
      expect(gc.raHours).toBeCloseTo(17.76, 1);
      expect(gc.decDeg).toBeCloseTo(-28.94, 0);

      const trail = buildPrecessionPoleTrailPoints(6430, 128);
      expect(trail).toBeInstanceOf(Float32Array);
      expect(trail.length).toBe(128 * 6);
    });
  });

  describe('R5.3: CelestialOverlay 3 Coordinate Grids & GPU Invariants (INV1..INV3)', () => {
    it('builds valid equatorial, ecliptic, and galactic grid geometry buffers', () => {
      for (const mode of ['equatorial', 'ecliptic', 'galactic'] as const) {
        const buf = buildCoordGridPositions(mode, 6440);
        expect(buf).toBeInstanceOf(Float32Array);
        expect(buf.length).toBeGreaterThanOrEqual(240);
        expect(buf.length % 6).toBe(0);
        for (let i = 0; i < buf.length; i++) {
          expect(Number.isFinite(buf[i])).toBe(true);
        }
      }
    });

    it('mounts CelestialOverlay with grids/trail, maintains zero lights, NOOP_RAYCAST, zero useFrame Vector3 allocs & disposes on unmount', () => {
      const overlaySrc = readSrc('entities/Constellations/CelestialOverlay.tsx');
      expect(overlaySrc).not.toContain('<pointLight');
      expect(overlaySrc).not.toContain('<spotLight');
      expect(overlaySrc).toContain('NOOP_RAYCAST');
      expect(overlaySrc).toContain('.dispose()');
      expect(overlaySrc).toContain('getSoftParticleMap');

      const useFrameIdx = overlaySrc.indexOf('useFrame(');
      const returnIdx = overlaySrc.indexOf('return (', useFrameIdx);
      const useFrameBody = overlaySrc.slice(useFrameIdx, returnIdx);
      expect(useFrameBody).not.toContain('new THREE.Vector3');

      const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
      const matDisposeSpy = vi.spyOn(THREE.Material.prototype, 'dispose');

      const { unmount } = render(
        React.createElement(CelestialOverlay, {
          skyCoordGridMode: 'equatorial',
          precessionYear: 14000,
          showPrecessionTrail: true,
        })
      );
      unmount();

      expect(geoDisposeSpy).toHaveBeenCalled();
      expect(matDisposeSpy).toHaveBeenCalled();
    });
  });

  describe('R5.4: EarthTelescopeModal 16 Messier Optics & M31 Spiral + Dust Lanes', () => {
    it('builds authentic Messier optical descriptors (spiralDisk + dustLanes for M31/M51/M104, nebulaFilament, planetaryRing, starCluster)', () => {
      const dobPreset = TELESCOPE_EYEPIECE_PRESETS.find((p) => p.id === '8_inch_dobsonian')!;

      const m31Metrics = computeApparentSkyMetrics('M31', { eyepieceId: '8_inch_dobsonian' });
      const m31Scene = buildTelescopeOpticalScene('M31', m31Metrics, dobPreset);
      expect(m31Scene.messierObject?.id).toBe('M31');
      expect(m31Scene.spiralDisk).toBeTruthy();
      expect(m31Scene.spiralDisk!.hasDustLanes).toBe(true);
      expect(m31Scene.spiralDisk!.dustLaneIntensity).toBeGreaterThan(0);
      expect(m31Scene.spiralDisk!.hasCompanionCores).toBe(true);

      const m104Scene = buildTelescopeOpticalScene('M104', m31Metrics, dobPreset);
      expect(m104Scene.spiralDisk?.hasDustLanes).toBe(true);

      const m42Scene = buildTelescopeOpticalScene('M42', m31Metrics, dobPreset);
      expect(m42Scene.nebulaFilament).toBeTruthy();
      expect(m42Scene.nebulaFilament!.hasTrapeziumCore).toBe(true);

      const m57Scene = buildTelescopeOpticalScene('M57', m31Metrics, dobPreset);
      expect(m57Scene.planetaryRing).toBeTruthy();
      expect(m57Scene.planetaryRing!.hasCentralWhiteDwarf).toBe(true);

      const m13Scene = buildTelescopeOpticalScene('M13', m31Metrics, dobPreset);
      expect(m13Scene.starCluster?.kind).toBe('globular');
      expect(m13Scene.starCluster!.starCount).toBeGreaterThanOrEqual(40);
    });

    it('renders EarthTelescopeModal with all 16 Messier targets and selects M31 cleanly', () => {
      expect(TARGET_OPTIONS).toHaveLength(25);
      render(
        React.createElement(EarthTelescopeModal, {
          isOpen: true,
          onClose: () => {},
          initialTargetId: 'jupiter',
          language: 'en',
        })
      );

      for (const m of MESSIER_CATALOG) {
        expect(screen.getByTestId(`telescope-target-${m.id}`)).toBeInTheDocument();
      }

      const m31Btn = screen.getByTestId('telescope-target-M31');
      fireEvent.click(m31Btn);

      expect(screen.getByTestId('telescope-optical-canvas')).toBeInTheDocument();
      expect(screen.getByTestId('earth-telescope-modal').textContent).toContain('Andromeda');
    });

    it('keeps TelescopeTargetId in useAppStore untouched', () => {
      const storeSrc = readSrc('stores/useAppStore.ts');
      expect(storeSrc).toContain("TelescopeTargetId = 'none' | 'saturn' | 'jupiter' | 'orion_m42'");
    });
  });
});
