import { describe, it, expect } from 'vitest';
import * as THREE from 'three';

import {
  PLANETARY_LANDMARKS,
  getLandmarksForBody,
  getLandmarkById,
  latLonToVector3,
} from '@/data/planetaryLandmarksData';
import { filterAtlasLandmarks } from '@/entities/Planet/PlanetaryAtlasLayer';
import {
  computeLocalSolarTime,
  computeLocalSunDirection,
  getPrimeMeridianMeta,
  buildGraticuleSegments,
} from '@/entities/Planet/PlanetaryGraticuleOverlay';
import {
  computeGeodesicArcKm,
  estimateSurfaceTravelTime,
} from '@/entities/Planet/SurfaceGeodesicRuler';
import {
  EVENT_SURFACE_ARCHETYPE_STAGE,
  PlanetaryEventSurfaceScene,
  resolveEventSurfaceSelection,
  resolveEventSurfaceDomMeta,
  cleanupExitedEventSurfaceSelections,
  getLandingSiteConfig,
  getCloudDeckAerostatConfig,
  computeParentPlanetSkyAngularDeg,
  getParentPlanetSkyMetrics,
  NAMED_LANDING_SITE_IDS,
} from '@/scenes/EventSurface/PlanetaryEventSurfaceScene';
import { useAppStore } from '@/stores/useAppStore';
import { readSrc } from '@/tests/helpers/repoPaths';

describe('Waves 27–38 T5 (P64–P70) — IAU Atlas, Graticule, Geodesic Ruler & Surface 2.0', () => {
  it('R6 (P64): PLANETARY_LANDMARKS has >= 125 valid IAU landmarks & landers covering required worlds and latLonToVector3', () => {
    expect(PLANETARY_LANDMARKS.length).toBeGreaterThanOrEqual(125);

    const seenIds = new Set<string>();
    for (const lm of PLANETARY_LANDMARKS) {
      expect(lm.id.length).toBeGreaterThan(0);
      expect(seenIds.has(lm.id), `Duplicate landmark id: ${lm.id}`).toBe(false);
      seenIds.add(lm.id);

      expect(lm.bodyId.length).toBeGreaterThan(0);
      expect(lm.nameVi.length).toBeGreaterThan(0);
      expect(lm.nameEn.length).toBeGreaterThan(0);
      expect(lm.summaryVi.length).toBeGreaterThan(0);
      expect(lm.summaryEn.length).toBeGreaterThan(0);
      expect(lm.latDeg).toBeGreaterThanOrEqual(-90);
      expect(lm.latDeg).toBeLessThanOrEqual(90);
      expect(lm.lonDeg).toBeGreaterThanOrEqual(-180);
      expect(lm.lonDeg).toBeLessThanOrEqual(180);
      expect(Number.isFinite(lm.elevationKm)).toBe(true);
    }

    // All 8 planets + key moons + dwarf planets + Vesta
    const bodiesPresent = new Set(PLANETARY_LANDMARKS.map((l) => l.bodyId));
    for (const bodyId of [
      'mercury',
      'venus',
      'earth',
      'moon',
      'mars',
      'jupiter',
      'saturn',
      'uranus',
      'neptune',
      'io',
      'europa',
      'ganymede',
      'callisto',
      'titan',
      'enceladus',
      'miranda',
      'triton',
      'dwarf_pluto',
      'dwarf_ceres',
      'vesta',
    ]) {
      expect(bodiesPresent.has(bodyId), `Missing landmarks for ${bodyId}`).toBe(true);
    }

    // Mars 11 landers/rovers + key geologic wonders
    const marsNames = getLandmarksForBody('mars').map((l) => l.nameEn.toLowerCase());
    for (const expected of [
      'viking 1',
      'viking 2',
      'pathfinder',
      'spirit',
      'opportunity',
      'phoenix',
      'insight',
      'curiosity',
      'perseverance',
      'ingenuity',
      'zhurong',
      'olympus mons',
      'valles marineris',
      'jezero',
      'korolev',
    ]) {
      expect(
        marsNames.some((n) => n.includes(expected)),
        `Missing Mars landmark: ${expected}`
      ).toBe(true);
    }

    // Moon Apollo 11..17 + Chang'e 4/6 + Shackleton + Tycho
    const moonNames = getLandmarksForBody('moon').map((l) => l.nameEn.toLowerCase());
    for (const expected of [
      'apollo 11',
      'apollo 12',
      'apollo 14',
      'apollo 15',
      'apollo 16',
      'apollo 17',
      "chang'e 4",
      "chang'e 6",
      'shackleton',
      'tycho',
    ]) {
      expect(
        moonNames.some((n) => n.includes(expected)),
        `Missing Moon landmark: ${expected}`
      ).toBe(true);
    }

    // Venus, Mercury, Titan, Miranda, Pluto, Ceres, Vesta spot checks
    expect(getLandmarksForBody('venus').some((l) => /venera 13/i.test(l.nameEn))).toBe(true);
    expect(getLandmarksForBody('venus').some((l) => /venera 14/i.test(l.nameEn))).toBe(true);
    expect(getLandmarksForBody('venus').some((l) => /maxwell montes/i.test(l.nameEn))).toBe(true);
    expect(getLandmarksForBody('mercury').some((l) => /caloris/i.test(l.nameEn))).toBe(true);
    expect(getLandmarksForBody('mercury').some((l) => /beagle rupes/i.test(l.nameEn))).toBe(true);
    expect(getLandmarksForBody('titan').some((l) => /huygens/i.test(l.nameEn))).toBe(true);
    expect(getLandmarksForBody('titan').some((l) => /kraken mare/i.test(l.nameEn))).toBe(true);
    expect(getLandmarksForBody('titan').some((l) => /xanadu/i.test(l.nameEn))).toBe(true);
    expect(getLandmarksForBody('miranda').some((l) => /verona rupes/i.test(l.nameEn))).toBe(true);
    expect(getLandmarksForBody('dwarf_pluto').some((l) => /sputnik planitia/i.test(l.nameEn))).toBe(true);
    expect(getLandmarksForBody('dwarf_ceres').some((l) => /occator/i.test(l.nameEn))).toBe(true);
    expect(getLandmarksForBody('dwarf_ceres').some((l) => /ahuna mons/i.test(l.nameEn))).toBe(true);
    expect(getLandmarksForBody('vesta').some((l) => /rheasilvia/i.test(l.nameEn))).toBe(true);

    // Category filter check
    const marsRovers = filterAtlasLandmarks('mars', 'lander_rover');
    expect(marsRovers.length).toBeGreaterThanOrEqual(11);
    expect(marsRovers.every((l) => l.category === 'lander_rover')).toBe(true);

    // latLonToVector3 alignment with Three.js SphereGeometry convention + NaN guard
    const p0 = latLonToVector3(0, 0, 2);
    expect(p0.x).toBeCloseTo(2, 5);
    expect(p0.y).toBeCloseTo(0, 5);
    expect(p0.z).toBeCloseTo(0, 5);

    const pPole = latLonToVector3(90, 45, 3);
    expect(pPole.y).toBeCloseTo(3, 5);

    const pEast = latLonToVector3(0, 90, 2);
    expect(pEast.x).toBeCloseTo(0, 5);
    expect(pEast.z).toBeCloseTo(-2, 5);

    const pNan = latLonToVector3(Number.NaN, Number.POSITIVE_INFINITY, 2);
    expect(Number.isFinite(pNan.x)).toBe(true);
    expect(Number.isFinite(pNan.y)).toBe(true);
    expect(Number.isFinite(pNan.z)).toBe(true);

    expect(getLandmarkById(PLANETARY_LANDMARKS[0].id)).toBeDefined();
  });

  it('R6 (P66): PlanetaryGraticuleOverlay computes local solar time, prime meridian metadata, and finite 15/30 deg grids', () => {
    const noon = computeLocalSolarTime(45, 45);
    expect(noon.hours).toBeCloseTo(12, 4);
    expect(noon.formatted).toBe('12:00');
    expect(noon.isDaylight).toBe(true);

    const dusk = computeLocalSolarTime(90, 0);
    expect(dusk.hours).toBeCloseTo(18, 4);
    expect(dusk.formatted).toBe('18:00');

    const dawn = computeLocalSolarTime(-90, 0);
    expect(dawn.hours).toBeCloseTo(6, 4);
    expect(dawn.formatted).toBe('06:00');

    const midnight = computeLocalSolarTime(180, 0);
    expect(midnight.hours).toBeCloseTo(0, 4);
    expect(midnight.formatted).toBe('00:00');
    expect(midnight.isDaylight).toBe(false);

    const wrap = computeLocalSolarTime(-170, 175);
    expect(wrap.hours).toBeCloseTo(13, 4);

    const safeNan = computeLocalSolarTime(Number.NaN, Number.NaN);
    expect(Number.isFinite(safeNan.hours)).toBe(true);

    expect(getPrimeMeridianMeta('earth').featureEn).toMatch(/Greenwich/i);
    expect(getPrimeMeridianMeta('mars').featureEn).toMatch(/Airy-0/i);
    expect(getPrimeMeridianMeta('mercury').featureEn).toMatch(/Hun Kal/i);

    const grid15 = buildGraticuleSegments({
      radius: 2.0,
      stepDeg: 15,
      axialTiltDeg: 23.44,
      sunDirection: new THREE.Vector3(1, 0, 0),
    });
    expect(grid15.gridPositions.length).toBeGreaterThan(200);
    expect(grid15.equatorPositions.length).toBeGreaterThan(30);
    expect(grid15.primeMeridianPositions.length).toBeGreaterThan(30);
    expect(grid15.tropicPositions.length).toBeGreaterThan(30);
    expect(grid15.polarCirclePositions.length).toBeGreaterThan(30);
    expect(grid15.terminatorPositions.length).toBeGreaterThan(30);
    for (const v of grid15.terminatorPositions) {
      expect(Number.isFinite(v)).toBe(true);
    }

    const grid30 = buildGraticuleSegments({
      radius: 2.0,
      stepDeg: 30,
      axialTiltDeg: 25.19,
      sunDirection: new THREE.Vector3(0, 0, 1),
    });
    expect(grid30.gridPositions.length).toBeLessThan(grid15.gridPositions.length);
  });

  it('R6.a (P67): SurfaceGeodesicRuler computes Mars 90 deg equator arc inside [5310, 5340] km with elevation profile & travel time', () => {
    const res = computeGeodesicArcKm(
      'mars',
      3389.5,
      { latDeg: 0, lonDeg: 0 },
      { latDeg: 0, lonDeg: 90 }
    );
    expect(res.distanceKm).toBeGreaterThanOrEqual(5310);
    expect(res.distanceKm).toBeLessThanOrEqual(5340);
    expect(res.distanceKm).toBeCloseTo(5324.21, 0);
    expect(res.centralAngleDeg).toBeCloseTo(90, 3);
    expect(res.arcPoints.length).toBeGreaterThanOrEqual(16);
    expect(res.elevationProfileKm.length).toBe(res.arcPoints.length);
    for (const elev of res.elevationProfileKm) {
      expect(Number.isFinite(elev)).toBe(true);
    }
    expect(res.travelTimeHours.rover).toBeGreaterThan(1000);
    expect(res.travelTimeHours.aircraft).toBeGreaterThan(0);
    expect(res.travelTimeHours.aircraft).toBeLessThan(res.travelTimeHours.rover);

    // Zero distance & negative/NaN guard
    const zero = computeGeodesicArcKm('mars', 3389.5, { latDeg: 18, lonDeg: 77 }, { latDeg: 18, lonDeg: 77 });
    expect(zero.distanceKm).toBeCloseTo(0, 6);

    const nanSafe = computeGeodesicArcKm(
      'mars',
      Number.NaN,
      { latDeg: Number.NaN, lonDeg: 0 },
      { latDeg: 0, lonDeg: Number.POSITIVE_INFINITY }
    );
    expect(Number.isFinite(nanSafe.distanceKm)).toBe(true);
    expect(estimateSurfaceTravelTime(100, 'rover')).toBeGreaterThan(0);
  });

  it('R6.a (P68–P70): PlanetaryEventSurfaceScene supports 11 landing sites, 5 cloud-deck aerostats, and true apparent moon skybox angular sizes', () => {
    // Preserve existing exports
    expect(Object.keys(EVENT_SURFACE_ARCHETYPE_STAGE)).toHaveLength(14);
    expect(typeof PlanetaryEventSurfaceScene).toBe('function');

    // P68: 11 named landing sites
    expect(NAMED_LANDING_SITE_IDS).toHaveLength(11);
    for (const siteId of [
      'jezero',
      'valles_marineris',
      'olympus_mons',
      'korolev',
      'apollo11',
      'shackleton',
      'tycho',
      'kraken_mare',
      'huygens',
      'occator',
      'conamara_chaos',
    ]) {
      const cfg = getLandingSiteConfig(siteId);
      expect(cfg, `Missing landing site config: ${siteId}`).not.toBeNull();
      expect(cfg!.nameEn.length).toBeGreaterThan(0);
      expect(cfg!.nameVi.length).toBeGreaterThan(0);
      expect(Number.isFinite(cfg!.latDeg)).toBe(true);
      expect(Number.isFinite(cfg!.lonDeg)).toBe(true);
    }
    expect(getLandingSiteConfig('nonexistent_site')).toBeNull();

    // P69: Cloud-deck aerostat presets for Venus (54 km, 0.55 bar) + 4 giant planets (1..5 bar)
    const venusAero = getCloudDeckAerostatConfig('venus');
    expect(venusAero).not.toBeNull();
    expect(venusAero!.altitudeKm).toBe(54);
    expect(venusAero!.pressureBar).toBeGreaterThanOrEqual(0.45);
    expect(venusAero!.pressureBar).toBeLessThanOrEqual(0.65);

    for (const giant of ['jupiter', 'saturn', 'uranus', 'neptune'] as const) {
      const cfg = getCloudDeckAerostatConfig(giant);
      expect(cfg, `Missing aerostat config for ${giant}`).not.toBeNull();
      expect(cfg!.pressureBar).toBeGreaterThanOrEqual(1.0);
      expect(cfg!.pressureBar).toBeLessThanOrEqual(5.0);
      expect(cfg!.hasLightning).toBe(true);
      if (giant !== 'jupiter') {
        expect(cfg!.hasOverheadRings).toBe(true);
      }
    }
    expect(getCloudDeckAerostatConfig('moon')).toBeNull();

    // P70: Apparent angular diameter of parent planet from moon sky
    const ioDeg = computeParentPlanetSkyAngularDeg('io');
    expect(ioDeg).toBeGreaterThanOrEqual(18);
    expect(ioDeg).toBeLessThanOrEqual(21);

    const charonMetrics = getParentPlanetSkyMetrics('charon');
    expect(charonMetrics).not.toBeNull();
    expect(charonMetrics!.parentId).toBe('dwarf_pluto');
    expect(charonMetrics!.isTidallyLocked).toBe(true);
    expect(charonMetrics!.angularDiameterDeg).toBeGreaterThanOrEqual(6.0);
    expect(charonMetrics!.angularDiameterDeg).toBeLessThanOrEqual(8.5);

    const enceladusMetrics = getParentPlanetSkyMetrics('enceladus');
    expect(enceladusMetrics).not.toBeNull();
    expect(enceladusMetrics!.parentId).toBe('saturn');
    expect(enceladusMetrics!.angularDiameterDeg).toBeGreaterThan(10);

    // Sun angular diameter decreases monotonically with heliocentric distance
    const sunIo = ioDeg > 0 ? getParentPlanetSkyMetrics('io')!.sunAngularDiameterDeg : 0;
    const sunMoon = getParentPlanetSkyMetrics('moon')!.sunAngularDiameterDeg;
    const sunCharon = charonMetrics!.sunAngularDiameterDeg;
    expect(sunMoon).toBeGreaterThan(sunIo);
    expect(sunIo).toBeGreaterThan(sunCharon);
    expect(computeParentPlanetSkyAngularDeg('earth')).toBe(0);

    // F2: Store-driven landing site / aerostat fallback when props are omitted
    const storeLandingFallback = resolveEventSurfaceSelection(
      {},
      { selectedLandingSiteId: 'jezero', aerostatBodyId: null }
    );
    expect(storeLandingFallback.landingSiteId).toBe('jezero');
    expect(storeLandingFallback.aerostatBodyId).toBeNull();
    expect(storeLandingFallback.aerostatMode).toBe(false);

    const storeAeroFallback = resolveEventSurfaceSelection(
      {},
      { selectedLandingSiteId: null, aerostatBodyId: 'venus' }
    );
    expect(storeAeroFallback.aerostatBodyId).toBe('venus');
    expect(storeAeroFallback.aerostatMode).toBe(true);

    const sceneSrc = readSrc('scenes/EventSurface/PlanetaryEventSurfaceScene.tsx');
    expect(sceneSrc).toContain('s.selectedLandingSiteId');
    expect(sceneSrc).toContain('s.aerostatBodyId');
    expect(sceneSrc).toContain('data-event-surface-mode');

    // F2 round-2: DOM metadata resolution (landing:jezero vs aerostat:venus) + StrictMode-safe cleanup
    const jezeroMeta = resolveEventSurfaceDomMeta({
      resolvedBodyId: 'mars',
      landingSite: getLandingSiteConfig('jezero'),
      aerostatConfig: null,
      aerostatMode: false,
      activeEventSurfaceId: 'mars_jezero_dust_devils',
    });
    expect(jezeroMeta.mode).toBe('landing:jezero');
    expect(jezeroMeta.body).toBe('mars');
    expect(jezeroMeta.label).toContain('Jezero');

    const venusMeta = resolveEventSurfaceDomMeta({
      resolvedBodyId: 'venus',
      landingSite: null,
      aerostatConfig: getCloudDeckAerostatConfig('venus'),
      aerostatMode: true,
      activeEventSurfaceId: 'venus_acid_lightning',
    });
    expect(venusMeta.mode).toBe('aerostat:venus');
    expect(venusMeta.body).toBe('venus');
    expect(venusMeta.label).toContain('54 km');

    // StrictMode-safe unmount cleanup: does NOT wipe when still active, DOES wipe when exited (null)
    useAppStore.setState({
      activeEventSurfaceId: 'venus_acid_lightning',
      selectedLandingSiteId: 'jezero',
      aerostatBodyId: 'venus',
    });
    expect(cleanupExitedEventSurfaceSelections()).toBe(false);
    expect(useAppStore.getState().selectedLandingSiteId).toBe('jezero');
    expect(useAppStore.getState().aerostatBodyId).toBe('venus');

    useAppStore.setState({ activeEventSurfaceId: null });
    expect(cleanupExitedEventSurfaceSelections()).toBe(true);
    expect(useAppStore.getState().selectedLandingSiteId).toBeNull();
    expect(useAppStore.getState().aerostatBodyId).toBeNull();

    // F3 & F4: Dynamic terminator local sun direction + (0°, +90°E) -> (0, 0, -R) alignment + spinAngleRad
    const east90 = latLonToVector3(0, 90, 5);
    expect(east90.x).toBeCloseTo(0, 6);
    expect(east90.y).toBeCloseTo(0, 6);
    expect(east90.z).toBeCloseTo(-5, 6);

    const sunDir = computeLocalSunDirection(
      [0, 0, 0],
      new THREE.Vector3(68, 0, 0),
      new THREE.Quaternion()
    );
    expect(sunDir.x).toBeCloseTo(-1, 5);
    expect(sunDir.y).toBeCloseTo(0, 5);
    expect(sunDir.z).toBeCloseTo(0, 5);

    // Origin safe fallback (no NaN when planet & sun coincide)
    const originDir = computeLocalSunDirection(
      [0, 0, 0],
      new THREE.Vector3(0, 0, 0),
      new THREE.Quaternion()
    );
    expect(originDir.x).toBeCloseTo(1, 5);

    const graticuleSrc = readSrc('entities/Planet/PlanetaryGraticuleOverlay.tsx');
    expect(graticuleSrc).toContain('spinAngleRad');
    expect(graticuleSrc).toContain('sunWorldPosition');
  });

  it('INV1: All T5 scene/entity files have zero dynamic PointLight/SpotLight, clean .dispose(), zero external network calls, and NaN-safe GLSL', () => {
    const runtimeFiles = [
      'entities/Planet/PlanetaryAtlasLayer.tsx',
      'entities/Planet/PlanetaryGraticuleOverlay.tsx',
      'entities/Planet/SurfaceGeodesicRuler.tsx',
      'scenes/EventSurface/PlanetaryEventSurfaceScene.tsx',
    ];
    for (const rel of runtimeFiles) {
      const src = readSrc(rel);
      expect(src, `${rel} must not use <pointLight`).not.toContain('<pointLight');
      expect(src, `${rel} must not use <spotLight`).not.toContain('<spotLight');
      expect(src, `${rel} must call .dispose()`).toContain('.dispose()');
      expect(src, `${rel} must not fetch external URLs`).not.toMatch(/fetch\s*\(\s*['"]https?:/);
    }

    const sceneSrc = readSrc('scenes/EventSurface/PlanetaryEventSurfaceScene.tsx');
    const inlineShaders = Array.from(sceneSrc.matchAll(/\/\*\s*glsl\s*\*\/\s*`([\s\S]*?)`/g)).map(
      (m, idx) => [`inline-glsl-${idx}`, m[1]] as const
    );
    for (const [name, glsl] of inlineShaders) {
      expect(glsl, `${name} must not call pow with literal 0 or negative base`).not.toMatch(/pow\s*\(\s*-?\d*\.?0+\s*,/);
      expect(glsl, `${name} must not pass max(0.0,...) into pow`).not.toMatch(/pow\s*\(\s*max\s*\(\s*0\.0/);
      expect(glsl, `${name} must not pass unguarded subtraction into pow`).not.toMatch(/pow\s*\(\s*\(?[a-zA-Z0-9_.]+\s*-/);
      expect(glsl, `${name} must not call raw unguarded atan`).not.toMatch(/atan\s*\(\s*0/);
    }
  });
});
