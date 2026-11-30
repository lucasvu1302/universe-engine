import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as THREE from 'three';

import {
  CAMERA_FILTER_INDEX,
  MARS_EPOCH_INDEX,
  THEMATIC_MODE_INDEX,
  evaluateEarthSeasonalState,
  evaluateEarthshineIntensity,
  evaluateHapkeOppositionFactor,
  evaluateMarsDustStormMask,
  evaluateMarsEpochState,
  evaluateMarsPolarCapCoverage,
  evaluateMarsSolarLongitude,
  evaluateSolarIrradianceWm2,
  evaluateVenusCloudAndThermalState,
} from '@/simulation/ephemeris/PlanetarySeasonsPhysics';
import {
  disposeProceduralPlanetMaps,
  getProceduralPlanetMaps,
  getProceduralPlanetMapsCacheStats,
  sampleRockyPlanetField,
  type RockyPlanetMapId,
} from '@/engine/assets/ProceduralPlanetMaps';
import {
  MARIANA_TRENCH_COORD,
  RING_OF_FIRE_VOLCANOES,
  TECTONIC_PLATE_BOUNDARIES_15,
  THERMOHALINE_CONVEYOR_POINTS,
  latLonToVec3,
} from '@/entities/Planet/EarthTectonicsAndCurrentsLayer';
import {
  evaluateExosphereTailProfile,
} from '@/entities/Planet/PlanetaryExosphereTail';

import rockyPlanetVert from '@/shaders/rockyPlanet.vert.glsl';
import rockyPlanetFrag from '@/shaders/rockyPlanet.frag.glsl';
import earthGroundFrag from '@/shaders/earth/earthGround.frag.glsl';
import atmosphereFrag from '@/shaders/atmosphere/atmosphere.frag.glsl';
import { readSrc } from '@/tests/helpers/repoPaths';

describe('Waves 28–29 Inner Worlds & Mars (T2: P08..P21)', () => {
  beforeEach(() => {
    disposeProceduralPlanetMaps();
  });

  afterEach(() => {
    disposeProceduralPlanetMaps();
  });

  describe('R2: ProceduralPlanetMaps LRU cache & real planetary landmarks', () => {
    it('generates and LRU-caches albedo, normal, roughness, height, and thermal DataTextures for mercury, venus, moon, mars', () => {
      const ids: RockyPlanetMapId[] = ['mercury', 'venus', 'moon', 'mars'];
      for (const id of ids) {
        const maps = getProceduralPlanetMaps(id, 64, 32);
        expect(maps.id).toBe(id);
        expect(maps.texWidth).toBe(64);
        expect(maps.texHeight).toBe(32);
        expect(maps.albedo).toBeInstanceOf(THREE.DataTexture);
        expect(maps.normal).toBeInstanceOf(THREE.DataTexture);
        expect(maps.roughness).toBeInstanceOf(THREE.DataTexture);
        expect(maps.height).toBeInstanceOf(THREE.DataTexture);
        expect(maps.thermal).toBeInstanceOf(THREE.DataTexture);
      }

      const statsAfterMisses = getProceduralPlanetMapsCacheStats();
      expect(statsAfterMisses.size).toBe(4);
      expect(statsAfterMisses.misses).toBeGreaterThanOrEqual(4);

      const cachedMars = getProceduralPlanetMaps('mars', 64, 32);
      expect(cachedMars.id).toBe('mars');
      const statsAfterHit = getProceduralPlanetMapsCacheStats();
      expect(statsAfterHit.hits).toBeGreaterThanOrEqual(1);

      disposeProceduralPlanetMaps('mars');
      expect(getProceduralPlanetMapsCacheStats().size).toBe(3);

      // Verify LRU eviction caps cache at maxEntries (8) without leaking
      for (const w of [16, 24, 32, 40, 48, 56, 72]) {
        getProceduralPlanetMaps('mercury', w, 16);
      }
      expect(getProceduralPlanetMapsCacheStats().size).toBeLessThanOrEqual(
        getProceduralPlanetMapsCacheStats().maxEntries
      );

      disposeProceduralPlanetMaps();
      expect(getProceduralPlanetMapsCacheStats().size).toBe(0);
    });

    it('works safely under a minimal headless vi.mock("three") DataTexture mock', async () => {
      vi.resetModules();
      vi.doMock('three', () => ({
        DataTexture: class MockDataTexture {
          image: { data: Uint8Array; width: number; height: number };
          userData: Record<string, unknown> = {};
          dispose = vi.fn();
          constructor(data: Uint8Array, width: number, height: number) {
            this.image = { data, width, height };
          }
        },
      }));

      const mod = await import('@/engine/assets/ProceduralPlanetMaps');
      const maps = mod.getProceduralPlanetMaps('mars', 16, 8);
      expect(maps.id).toBe('mars');
      expect(maps.albedo).toBeDefined();
      expect(() => mod.disposeProceduralPlanetMaps()).not.toThrow();

      vi.doUnmock('three');
      vi.resetModules();
    });

    it('captures authentic geological features across Mercury, Venus, Moon, and Mars', () => {
      // Mercury: Caloris Basin depression vs Weird Terrain & Rupes, plus polar shadow ice
      const caloris = sampleRockyPlanetField('mercury', 30.5, -170.2);
      const rupes = sampleRockyPlanetField('mercury', -2.0, 100.9);
      const mercuryPole = sampleRockyPlanetField('mercury', 88.0, 15.0);
      expect(caloris.heightKm).toBeLessThan(rupes.heightKm);
      expect(mercuryPole.crustIce).toBeGreaterThan(0.5);

      // Venus: Maxwell Montes > 10 km with PbS metallic frost vs lowland thermal glow
      const maxwell = sampleRockyPlanetField('venus', 65.2, 3.3);
      const venusLowland = sampleRockyPlanetField('venus', 10.0, -40.0);
      expect(maxwell.heightKm).toBeGreaterThan(8.5);
      expect(maxwell.heightKm).toBeGreaterThan(venusLowland.heightKm);
      expect(venusLowland.thermal).toBeGreaterThan(maxwell.thermal);

      // Moon: Nearside Oceanus Procellarum dark mare + Mascon gravity vs Farside highlands & SPA basin
      const procellarum = sampleRockyPlanetField('moon', 18.4, -57.4);
      const farsideHighland = sampleRockyPlanetField('moon', 12.0, 145.0);
      const spaBasin = sampleRockyPlanetField('moon', -53.0, -169.0);
      expect(procellarum.albedoRgb[0]).toBeLessThan(farsideHighland.albedoRgb[0]);
      expect(procellarum.bouguerMgal).toBeGreaterThan(0);
      expect(spaBasin.heightKm).toBeLessThan(-5.0);

      // Mars: Olympus Mons (+21.9 km) vs Vastitas Borealis & Hellas (-7 km) & Valles Marineris
      const olympus = sampleRockyPlanetField('mars', 18.65, -133.8);
      const hellas = sampleRockyPlanetField('mars', -42.4, 70.5);
      const vastitas = sampleRockyPlanetField('mars', 65.0, 10.0);
      const marineris = sampleRockyPlanetField('mars', -13.9, -65.0);
      expect(olympus.heightKm).toBeGreaterThan(18.0);
      expect(hellas.heightKm).toBeLessThan(-4.5);
      expect(vastitas.heightKm).toBeLessThan(-2.5);
      expect(marineris.heightKm).toBeLessThan(-3.5);
    });
  });

  describe('R2.a: Venus cloudPeel, Mars Ls polar caps, Dust Storm & Noachian Epoch', () => {
    it('peels Venus cloud deck smoothly at cloudPeel = 1 and boosts PbS frost above 2.6 km', () => {
      const veiled = evaluateVenusCloudAndThermalState(0.0, 10.5, -0.6);
      const peeled = evaluateVenusCloudAndThermalState(1.0, 10.5, -0.6);
      const lowlandNight = evaluateVenusCloudAndThermalState(1.0, 0.2, -0.7);

      expect(veiled.cloudOpacity).toBeGreaterThan(0.8);
      expect(peeled.cloudOpacity).toBe(0);
      expect(peeled.metallicFrostFactor).toBeGreaterThan(0.5);
      expect(lowlandNight.nightThermalGlow).toBeGreaterThan(peeled.nightThermalGlow);
    });

    it('reverses Mars North/South CO2 polar caps monotonically from Ls = 90° to 270° and opens Noachian Oceanus Borealis', () => {
      const ls90 = evaluateMarsPolarCapCoverage(90);
      const ls180 = evaluateMarsPolarCapCoverage(180);
      const ls270 = evaluateMarsPolarCapCoverage(270);

      expect(ls90.northExtentNorm).toBeLessThan(ls180.northExtentNorm);
      expect(ls180.northExtentNorm).toBeLessThan(ls270.northExtentNorm);

      expect(ls90.southExtentNorm).toBeGreaterThan(ls180.southExtentNorm);
      expect(ls180.southExtentNorm).toBeGreaterThan(ls270.southExtentNorm);

      expect(ls90.spiralChasmaStrength).toBeGreaterThan(0);
      expect(ls90.atmosphericPressureMbar).toBeGreaterThan(0);

      const noachian = evaluateMarsEpochState('noachian');
      const amazonian = evaluateMarsEpochState('amazonian');
      const ringed = evaluateMarsEpochState('ringed_future');
      expect(noachian.oceanSeaLevelKm).toBeGreaterThan(-3.0);
      expect(amazonian.oceanSeaLevelKm).toBeLessThan(-9.0);
      expect(ringed.hasPhobosRing).toBe(true);

      const marsLon = evaluateMarsSolarLongitude(120);
      expect(marsLon).toBeGreaterThanOrEqual(0);
      expect(marsLon).toBeLessThan(360);
    });

    it('shrouds Mars lowlands during global dust storm while keeping Olympus Mons summit visible', () => {
      const lowland = evaluateMarsDustStormMask(-4.5, 1.0);
      const olympus = evaluateMarsDustStormMask(21.9, 1.0);
      expect(lowland.dustOpacity).toBeGreaterThan(0.75);
      expect(olympus.summitVisibility).toBeGreaterThan(0.65);
      expect(olympus.dustOpacity).toBeLessThan(lowland.dustOpacity);
    });
  });

  describe('R2.b: Moon Hapke opposition surge & Earthshine Da Vinci glow + Solar photometry', () => {
    it('evaluates Hapke opposition factor higher at 0° than 60° and positive Earthshine on dark crescent', () => {
      const hapke0 = evaluateHapkeOppositionFactor(0);
      const hapke15 = evaluateHapkeOppositionFactor(15);
      const hapke60 = evaluateHapkeOppositionFactor(60);

      expect(hapke0).toBeGreaterThan(hapke15);
      expect(hapke15).toBeGreaterThan(hapke60);
      expect(Number.isFinite(evaluateHapkeOppositionFactor(Number.NaN))).toBe(true);

      const crescentEarthshine = evaluateEarthshineIntensity(145);
      const quarterEarthshine = evaluateEarthshineIntensity(90);
      expect(crescentEarthshine).toBeGreaterThan(0.05);
      expect(crescentEarthshine).toBeGreaterThan(quarterEarthshine);
    });

    it('computes 1/r^2 solar irradiance accurately across inner planets and outer boundary', () => {
      const mercury = evaluateSolarIrradianceWm2(0.387);
      const earth = evaluateSolarIrradianceWm2(1.0);
      const pluto = evaluateSolarIrradianceWm2(39.48);

      expect(mercury.irradianceWm2).toBeGreaterThan(8500);
      expect(earth.irradianceWm2).toBeCloseTo(1361, 0);
      expect(pluto.irradianceWm2).toBeLessThan(1.2);
    });

    it('evaluates Earth 12-month seasonal snow/NDVI shift and noctilucent clouds', () => {
      const jan = evaluateEarthSeasonalState(1);
      const jul = evaluateEarthSeasonalState(7);
      expect(jan.northSnowLatDeg).toBeLessThan(jul.northSnowLatDeg);
      expect(jul.northNdviBoost).toBeGreaterThan(jan.northNdviBoost);
      expect(jul.noctilucentIntensity).toBeGreaterThan(0);
    });
  });

  describe('R2 Shader Contracts & Extensions (rockyPlanet, earthGround, atmosphere)', () => {
    it('defines rockyPlanet vertex/fragment shaders with required uniforms, thematic modes, and filters', () => {
      expect(rockyPlanetVert).toContain('vWorldPosition');
      expect(rockyPlanetVert).toContain('vObjPos');

      for (const uniformName of [
        'uAlbedoMap',
        'uNormalMap',
        'uRoughnessMap',
        'uHeightMap',
        'uThermalMap',
        'uCloudPeel',
        'uPhaseAngleDeg',
        'uEarthshineStrength',
        'uMarsLsDeg',
        'uDustStormLevel',
        'uMarsEpoch',
        'uThematicMode',
        'uSeaLevelKm',
        'uCameraFilter',
        'uSolarIntensity',
        'uPhotometryTrueInverseSquare',
      ]) {
        expect(rockyPlanetFrag).toContain(uniformName);
      }

      expect(CAMERA_FILTER_INDEX.true_rgb).toBe(0);
      expect(CAMERA_FILTER_INDEX.radar_sar).toBe(5);
      expect(THEMATIC_MODE_INDEX.natural).toBe(0);
      expect(THEMATIC_MODE_INDEX.crust_subsurface_ice).toBe(3);
      expect(MARS_EPOCH_INDEX.noachian).toBe(0);
      expect(MARS_EPOCH_INDEX.ringed_future).toBe(3);
    });

    it('preserves existing earthGround and atmosphere uniforms while adding Sunglint, Airglow, Noctilucent & Mars Mie blue sunset', () => {
      // Legacy earthGround contract
      for (const legacyUniform of [
        'uDayMap',
        'uNightMap',
        'uSpecularMap',
        'uCloudsMap',
        'vUv',
        'vNormal',
        'vWorldPosition',
        'vSunDirection',
        'vObjPos',
      ]) {
        expect(earthGroundFrag).toContain(legacyUniform);
      }
      // New earthGround extensions
      expect(earthGroundFrag).toContain('uSeasonMonth');
      expect(earthGroundFrag).toContain('uSeaLevelKm');
      expect(earthGroundFrag).toContain('uCameraFilter');

      // Legacy atmosphere contract
      for (const legacyAtmo of [
        'uSunPosition',
        'uAtmosphereColor',
        'uOpacity',
        'vNormal',
        'vWorldPosition',
      ]) {
        expect(atmosphereFrag).toContain(legacyAtmo);
      }
      // New atmosphere extensions (557.7/630 nm airglow, noctilucent, Mars blue Mie sunset)
      expect(atmosphereFrag).toContain('uAtmosphereKind');
      expect(atmosphereFrag).toContain('uDustStormLevel');
      expect(atmosphereFrag).toContain('uSeasonPhase');
    });
  });

  describe('P08, P12, P75, INV1: EarthTectonicsAndCurrentsLayer & PlanetaryExosphereTail', () => {
    it('provides 15 tectonic plate boundaries, 40+ Ring of Fire volcanoes, Mariana Trench, and thermohaline loop', () => {
      expect(TECTONIC_PLATE_BOUNDARIES_15.length).toBe(15);
      expect(RING_OF_FIRE_VOLCANOES.length).toBeGreaterThanOrEqual(40);
      expect(MARIANA_TRENCH_COORD.depthKm).toBeLessThan(-10);
      expect(THERMOHALINE_CONVEYOR_POINTS.length).toBeGreaterThanOrEqual(8);

      // F4: Spherical convention matches Three.js SphereGeometry equirectangular UVs & latLonToLocalNormal
      const radius = 2.5;
      const east90 = latLonToVec3(0, 90, radius);
      expect(east90.x).toBeCloseTo(0, 6);
      expect(east90.y).toBeCloseTo(0, 6);
      expect(east90.z).toBeCloseTo(-radius, 6);
    });

    it('computes Mercury perihelion sodium tail enhancement, Pluto escaping haze, and magnetosphere-off ion stripping', () => {
      const mercPeri = evaluateExosphereTailProfile('mercury', 0.307, true);
      const mercAphel = evaluateExosphereTailProfile('mercury', 0.467, true);
      expect(mercPeri.tailLengthScale).toBeGreaterThan(mercAphel.tailLengthScale);
      expect(mercPeri.sodiumIntensity).toBeGreaterThan(mercAphel.sodiumIntensity);

      const pluto = evaluateExosphereTailProfile('dwarf_pluto', 39.48, false);
      expect(pluto.hazeEscapeOpacity).toBeGreaterThan(0);

      const earthShielded = evaluateExosphereTailProfile('earth', 1.0, true);
      const earthStripped = evaluateExosphereTailProfile('earth', 1.0, false);
      expect(earthStripped.ionStrippingRate).toBeGreaterThan(earthShielded.ionStrippingRate * 3);
    });

    it('INV1: contains zero dynamic PointLight/SpotLight and properly calls .dispose() in T2 3D layers', () => {
      const tectonicsSrc = readSrc('entities/Planet/EarthTectonicsAndCurrentsLayer.tsx');
      const tailSrc = readSrc('entities/Planet/PlanetaryExosphereTail.tsx');
      const mapsSrc = readSrc('engine/assets/ProceduralPlanetMaps.ts');

      for (const src of [tectonicsSrc, tailSrc]) {
        expect(src).not.toMatch(/<pointLight|<spotLight|new THREE\.PointLight|new THREE\.SpotLight/);
        expect(src).toContain('.dispose()');
      }
      expect(mapsSrc).toContain('.dispose');
    });
  });
});
