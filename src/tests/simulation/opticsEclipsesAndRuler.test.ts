import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import * as THREE from 'three';

import {
  TELESCOPE_EYEPIECE_PRESETS,
  computeApparentSkyMetrics,
} from '@/simulation/ephemeris/ApparentSkyPhysics';
import * as EarthTelescopeMod from '@/ui/Modals/EarthTelescopeModal';
import * as SurfaceRulerMod from '@/entities/Planet/SurfaceGeodesicRuler';
import * as EclipseMod from '@/entities/Planet/eclipseUniforms';
import { latLonToVector3 } from '@/data/planetaryLandmarksData';
import { useI18nStore } from '@/i18n';
import { readSrc } from '@/tests/helpers/repoPaths';

describe('Wave 39 Slice S4: Optical Telescope, Geodesic Ruler 3D & Elevation Card, Zero-Alloc Eclipses', () => {
  beforeEach(() => {
    useI18nStore.setState({ language: 'en' });
  });

  describe('R4: HiDPI Optical Planetary Synthesizer in EarthTelescopeModal', () => {
    it('exports buildTelescopeOpticalScene helper with authentic planetary features and diffraction optics', () => {
      const buildScene = (EarthTelescopeMod as Record<string, unknown>).buildTelescopeOpticalScene as
        | ((
            targetId: string,
            metrics: ReturnType<typeof computeApparentSkyMetrics>,
            preset: (typeof TELESCOPE_EYEPIECE_PRESETS)[number]
          ) => {
            targetId: string;
            discRadiusPx: number;
            phaseFraction: number;
            limbDarkeningStrength: number;
            seeingBlurPx: number;
            isSpaceTelescope: boolean;
            diffractionSpikesCount: number;
            jupiterBelts?: unknown[];
            greatRedSpot?: { latNorm: number; lonOffset: number } | null;
            galileanMoons?: Array<{ id: string; name: string }>;
            saturnRings?: {
              tiltDeg: number;
              isEdgeOn: boolean;
              hasCassiniDivision: boolean;
              bands: Array<{ id: string }>;
            } | null;
            saturnMoons?: Array<{ id: string; name: string }>;
            marsFeatures?: { hasSyrtisMajor: boolean; hasPolarCap: boolean } | null;
            venusFeatures?: { hasUvCloudShading: boolean } | null;
            moonFeatures?: { hasMaria: boolean; hasTychoCrater: boolean } | null;
          })
        | undefined;

      expect(typeof buildScene).toBe('function');

      const dobPreset = TELESCOPE_EYEPIECE_PRESETS.find((p) => p.id === '8_inch_dobsonian')!;
      const hubblePreset = TELESCOPE_EYEPIECE_PRESETS.find((p) => p.id === 'hubble_jwst')!;

      // Jupiter: cloud belts, Great Red Spot, 4 Galilean moons
      const jupMetrics = computeApparentSkyMetrics('jupiter', {
        eyepieceId: 'hubble_jwst',
        geometryPreset: 'opposition',
      });
      const jupScene = buildScene!('jupiter', jupMetrics, hubblePreset);
      expect(jupScene.isSpaceTelescope).toBe(true);
      expect(jupScene.diffractionSpikesCount).toBeGreaterThanOrEqual(4);
      expect(jupScene.limbDarkeningStrength).toBeGreaterThan(0);
      expect(jupScene.seeingBlurPx).toBe(0);
      expect(jupScene.jupiterBelts?.length).toBeGreaterThanOrEqual(4);
      expect(jupScene.greatRedSpot).toBeTruthy();
      expect(jupScene.galileanMoons?.map((m) => m.id)).toEqual([
        'io',
        'europa',
        'ganymede',
        'callisto',
      ]);

      // Saturn: open tilted A/B/C rings + Cassini Division + Titan vs edge-on ring_plane_crossing
      const satOpenMetrics = computeApparentSkyMetrics('saturn', {
        eyepieceId: '8_inch_dobsonian',
        geometryPreset: 'opposition',
      });
      const satOpenScene = buildScene!('saturn', satOpenMetrics, dobPreset);
      expect(satOpenScene.seeingBlurPx).toBeGreaterThan(0);
      expect(satOpenScene.saturnRings).toBeTruthy();
      expect(satOpenScene.saturnRings!.isEdgeOn).toBe(false);
      expect(satOpenScene.saturnRings!.hasCassiniDivision).toBe(true);
      expect(satOpenScene.saturnRings!.bands.map((b) => b.id)).toEqual(
        expect.arrayContaining(['A', 'B', 'C', 'cassini'])
      );
      expect(satOpenScene.saturnMoons?.some((m) => m.id === 'titan')).toBe(true);

      const satEdgeMetrics = computeApparentSkyMetrics('saturn', {
        eyepieceId: '8_inch_dobsonian',
        geometryPreset: 'ring_plane_crossing',
      });
      const satEdgeScene = buildScene!('saturn', satEdgeMetrics, dobPreset);
      expect(satEdgeScene.saturnRings!.isEdgeOn).toBe(true);

      // Mars: Syrtis Major + Polar Cap
      const marsMetrics = computeApparentSkyMetrics('mars', {
        eyepieceId: 'hubble_jwst',
        geometryPreset: 'opposition',
      });
      const marsScene = buildScene!('mars', marsMetrics, hubblePreset);
      expect(marsScene.marsFeatures?.hasSyrtisMajor).toBe(true);
      expect(marsScene.marsFeatures?.hasPolarCap).toBe(true);

      // Venus: UV cloud shading + thin crescent at inferior conjunction
      const venusMetrics = computeApparentSkyMetrics('venus', {
        eyepieceId: '8_inch_dobsonian',
        geometryPreset: 'inferior_conjunction',
      });
      const venusScene = buildScene!('venus', venusMetrics, dobPreset);
      expect(venusScene.venusFeatures?.hasUvCloudShading).toBe(true);
      expect(venusScene.phaseFraction).toBeLessThan(0.15);

      // Moon: Maria + Tycho crater relief
      const moonMetrics = computeApparentSkyMetrics('moon', {
        eyepieceId: '8_inch_dobsonian',
        geometryPreset: 'current',
      });
      const moonScene = buildScene!('moon', moonMetrics, dobPreset);
      expect(moonScene.moonFeatures?.hasMaria).toBe(true);
      expect(moonScene.moonFeatures?.hasTychoCrater).toBe(true);
    });

    it('renders <canvas data-testid="telescope-optical-canvas"> safely in jsdom (null 2d context) and preserves controls', () => {
      const { EarthTelescopeModal } = EarthTelescopeMod;
      render(
        React.createElement(EarthTelescopeModal, {
          isOpen: true,
          onClose: () => {},
          initialTargetId: 'jupiter',
          language: 'en',
        })
      );

      expect(screen.getByTestId('earth-telescope-modal')).toBeInTheDocument();
      const canvas = screen.getByTestId('telescope-optical-canvas') as HTMLCanvasElement;
      expect(canvas).toBeInTheDocument();
      expect(canvas.tagName.toLowerCase()).toBe('canvas');

      expect(screen.getByTestId('eyepiece-preset-10x50')).toBeInTheDocument();
      expect(screen.getByTestId('eyepiece-preset-8_inch_dobsonian')).toBeInTheDocument();
      expect(screen.getByTestId('eyepiece-preset-hubble_jwst')).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('eyepiece-preset-hubble_jwst'));
      expect(screen.getByTestId('telescope-seeing-value').textContent).toContain('0.0');
    });
  });

  describe('R4.a: SurfaceGeodesicRuler 3D TubeGeometry, localPointToLatLon & GeodesicElevationProfileCard', () => {
    it('exports localPointToLatLon with both (x,y,z) and ({x,y,z}) overloads, -z convention, and degenerate guards', () => {
      const localPointToLatLon = (SurfaceRulerMod as Record<string, unknown>)
        .localPointToLatLon as
        | ((
            xOrPoint: number | { x: number; y: number; z: number },
            y?: number,
            z?: number
          ) => { latDeg: number; lonDeg: number })
        | undefined;

      expect(typeof localPointToLatLon).toBe('function');

      // -z convention: (0, 0, -1) -> { latDeg: 0, lonDeg: 90 }
      const eastTuple = localPointToLatLon!(0, 0, -1);
      expect(eastTuple.latDeg).toBeCloseTo(0, 5);
      expect(eastTuple.lonDeg).toBeCloseTo(90, 5);

      const eastObj = localPointToLatLon!({ x: 0, y: 0, z: -2.5 });
      expect(eastObj.latDeg).toBeCloseTo(0, 5);
      expect(eastObj.lonDeg).toBeCloseTo(90, 5);

      // Prime meridian (1, 0, 0) -> { latDeg: 0, lonDeg: 0 }
      const prime = localPointToLatLon!({ x: 3, y: 0, z: 0 });
      expect(prime.latDeg).toBeCloseTo(0, 5);
      expect(prime.lonDeg).toBeCloseTo(0, 5);

      // North pole (0, 1, 0) -> latDeg = 90
      const pole = localPointToLatLon!(0, 5, 0);
      expect(pole.latDeg).toBeCloseTo(90, 5);

      // Round-trip with latLonToVector3
      const v = latLonToVector3(-18.65, 133.8, 3.2);
      const back = localPointToLatLon!(v);
      expect(back.latDeg).toBeCloseTo(-18.65, 3);
      expect(back.lonDeg).toBeCloseTo(133.8, 3);

      // Degenerate zero-length & NaN guards
      expect(localPointToLatLon!(0, 0, 0)).toEqual({ latDeg: 0, lonDeg: 0 });
      expect(localPointToLatLon!({ x: 1e-8, y: 0, z: 0 })).toEqual({ latDeg: 0, lonDeg: 0 });
      expect(localPointToLatLon!(Number.NaN, 1, 0)).toEqual({ latDeg: 0, lonDeg: 0 });
      expect(localPointToLatLon!({ x: 0, y: Number.POSITIVE_INFINITY, z: 1 })).toEqual({
        latDeg: 0,
        lonDeg: 0,
      });
    });

    it('renders GeodesicElevationProfileCard with SVG profile, elevation bounds, distance, and travel times in en & vi', () => {
      const Card = (SurfaceRulerMod as Record<string, unknown>)
        .GeodesicElevationProfileCard as React.FC<{
        arc: SurfaceRulerMod.GeodesicArcResult;
        language?: 'vi' | 'en';
        startLabel?: string;
        endLabel?: string;
      }>;

      expect(typeof Card).toBe('function');

      const arc = SurfaceRulerMod.computeGeodesicArcKm(
        'mars',
        3389.5,
        { latDeg: 18.65, lonDeg: -133.8, elevationKm: 21.9 },
        { latDeg: -14.6, lonDeg: -59.2, elevationKm: -7.0 }
      );

      const { rerender } = render(
        React.createElement(Card, {
          arc,
          language: 'en',
          startLabel: 'Olympus Mons',
          endLabel: 'Valles Marineris',
        })
      );

      expect(screen.getByTestId('geodesic-elevation-profile-card')).toBeInTheDocument();
      expect(screen.getByTestId('geodesic-elevation-svg')).toBeInTheDocument();
      expect(screen.getByText(/Olympus Mons/i)).toBeInTheDocument();
      expect(screen.getByText(/Valles Marineris/i)).toBeInTheDocument();
      expect(screen.getByText(/Rover/i)).toBeInTheDocument();
      expect(screen.getByText(/Aircraft/i)).toBeInTheDocument();

      rerender(
        React.createElement(Card, {
          arc,
          language: 'vi',
          startLabel: 'Olympus Mons',
          endLabel: 'Valles Marineris',
        })
      );

      expect(screen.getByText(/Mặt cắt địa hình/i)).toBeInTheDocument();
      expect(screen.getByText(/Xe tự hành/i)).toBeInTheDocument();
    });

    it('upgrades SurfaceGeodesicRuler 3D overlay to use TubeGeometry, pulsing beacons, and tick markers with .dispose()', () => {
      const src = readSrc('entities/Planet/SurfaceGeodesicRuler.tsx');
      expect(src).toContain('TubeGeometry');
      expect(src).toContain('#10b981');
      expect(src).toContain('#f59e0b');
      expect(src).toContain('0.25');
      expect(src).toContain('0.5');
      expect(src).toContain('0.75');
      expect(src).toContain('.dispose()');
    });
  });

  describe('R4.b: Zero-Allocation computeLunarEclipse & PLANET_SHADOW_MOONS', () => {
    it('exports PLANET_SHADOW_MOONS with accurate major moons for Earth, Jupiter, Saturn, Uranus, and Neptune', () => {
      const shadowMoons = (EclipseMod as Record<string, unknown>).PLANET_SHADOW_MOONS as
        | Record<string, ReadonlyArray<{ id: string; radius: number }>>
        | undefined;

      expect(shadowMoons).toBeDefined();
      expect(shadowMoons!.earth).toEqual([{ id: 'moon', radius: 0.45 }]);
      expect(shadowMoons!.jupiter).toEqual([
        { id: 'io', radius: 0.65 },
        { id: 'europa', radius: 0.6 },
        { id: 'ganymede', radius: 0.85 },
        { id: 'callisto', radius: 0.78 },
      ]);
      expect(shadowMoons!.saturn).toEqual([
        { id: 'titan', radius: 0.82 },
        { id: 'rhea', radius: 0.42 },
        { id: 'dione', radius: 0.36 },
        { id: 'tethys', radius: 0.35 },
      ]);
      expect(shadowMoons!.uranus).toEqual([
        { id: 'titania', radius: 0.42 },
        { id: 'oberon', radius: 0.4 },
        { id: 'umbriel', radius: 0.34 },
        { id: 'ariel', radius: 0.34 },
      ]);
      expect(shadowMoons!.neptune).toEqual([{ id: 'triton', radius: 0.55 }]);
    });

    it('reuses scratch THREE.Color inside computeLunarEclipse for zero per-frame allocations while returning valid finite fields', () => {
      const sunPos = new THREE.Vector3(0, 0, 0);
      const jupiterPos = new THREE.Vector3(140, 0, 0);
      const ioEclipsed = new THREE.Vector3(150.5, 0, 0);
      const ioSunlit = new THREE.Vector3(140, 0, 12);

      const first = EclipseMod.computeLunarEclipse(ioEclipsed, 0.65, jupiterPos, 6.8, sunPos);
      expect(first.isEclipsed).toBe(true);
      expect(Number.isFinite(first.tintColor.r)).toBe(true);
      expect(Number.isFinite(first.tintColor.g)).toBe(true);
      expect(Number.isFinite(first.tintColor.b)).toBe(true);
      expect(first.tintColor.r).toBeGreaterThan(first.tintColor.b);

      const second = EclipseMod.computeLunarEclipse(ioSunlit, 0.65, jupiterPos, 6.8, sunPos);
      expect(second.isEclipsed).toBe(false);
      expect(second.tintColor).toBe(first.tintColor);
      expect(second.tintColor.r).toBeCloseTo(1, 5);
      expect(second.tintColor.g).toBeCloseTo(1, 5);
      expect(second.tintColor.b).toBeCloseTo(1, 5);

      const eclipseSrc = readSrc('entities/Planet/eclipseUniforms.ts');
      expect(eclipseSrc).toContain('_lunarTintScratch');
      const fnStart = eclipseSrc.indexOf('export function computeLunarEclipse');
      expect(fnStart).toBeGreaterThan(-1);
      expect(eclipseSrc.slice(fnStart)).not.toContain('new THREE.Color(');
    });
  });

  describe('INV1: Static Invariants for S4 files', () => {
    it('maintains zero dynamic lights, zero external network fetches, and clean Three.js disposal', () => {
      const files = [
        'ui/Modals/EarthTelescopeModal.tsx',
        'entities/Planet/SurfaceGeodesicRuler.tsx',
        'entities/Planet/eclipseUniforms.ts',
      ];
      for (const f of files) {
        const src = readSrc(f);
        expect(src, `${f} must not add PointLight/SpotLight`).not.toMatch(
          /<pointLight|<spotLight|new THREE\.PointLight|new THREE\.SpotLight/
        );
        expect(src, `${f} must stay offline-first`).not.toMatch(/https?:\/\/|fetch\s*\(/);
      }

      const rulerSrc = readSrc('entities/Planet/SurfaceGeodesicRuler.tsx');
      expect(rulerSrc).toContain('.dispose()');
    });
  });
});
