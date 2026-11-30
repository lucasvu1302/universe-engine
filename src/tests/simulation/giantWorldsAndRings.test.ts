import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import { readSrc } from '@/tests/helpers/repoPaths';

type EclipseMod = typeof import('@/entities/Planet/eclipseUniforms');
type OuterMapsMod = typeof import('@/engine/assets/ProceduralOuterWorldMaps');
type FluxMod = typeof import('@/entities/Phenomena/JovianFluxTubeOverlay');
type PlumeMod = typeof import('@/entities/Planet/MoonPlumeRimLayer');
type SaturnERingMod = typeof import('@/entities/Planet/SaturnERingAndPlume');
type AuroraMod = typeof import('@/entities/Planet/PlanetaryAuroraAndLightning');
type DwarfMod = typeof import('@/entities/DwarfPlanets/DwarfPlanetsLayer');
type TrojanMod = typeof import('@/entities/Asteroids/TrojanKuiperLayer');

const loadDyn = <T,>(specifier: string): Promise<T> => import(/* @vite-ignore */ specifier) as Promise<T>;
const loadEclipse = (): Promise<EclipseMod> => loadDyn<EclipseMod>('@/entities/Planet/eclipseUniforms');
const loadOuterMaps = (): Promise<OuterMapsMod> => loadDyn<OuterMapsMod>('@/engine/assets/ProceduralOuterWorldMaps');
const loadFlux = (): Promise<FluxMod> => loadDyn<FluxMod>('@/entities/Phenomena/JovianFluxTubeOverlay');
const loadPlume = (): Promise<PlumeMod> => loadDyn<PlumeMod>('@/entities/Planet/MoonPlumeRimLayer');
const loadSaturnERing = (): Promise<SaturnERingMod> => loadDyn<SaturnERingMod>('@/entities/Planet/SaturnERingAndPlume');
const loadAurora = (): Promise<AuroraMod> => loadDyn<AuroraMod>('@/entities/Planet/PlanetaryAuroraAndLightning');
type EphemerisMod = typeof import('@/simulation/ephemeris/EphemerisJ2000Physics');
const loadEphemeris = (): Promise<EphemerisMod> => loadDyn<EphemerisMod>('@/simulation/ephemeris/EphemerisJ2000Physics');
const loadDwarf = (): Promise<DwarfMod> => loadDyn<DwarfMod>('@/entities/DwarfPlanets/DwarfPlanetsLayer');
const loadTrojan = (): Promise<TrojanMod> => loadDyn<TrojanMod>('@/entities/Asteroids/TrojanKuiperLayer');

describe('Waves 27–38 Slice T3: Gas/Ice Giants, Rings, Outer Moons & TNOs (P22..P49)', () => {
  beforeEach(async () => {
    try {
      const { clearOuterWorldMapCache } = await loadOuterMaps();
      clearOuterWorldMapCache();
    } catch {
      // Red phase before ProceduralOuterWorldMaps exists
    }
  });

  describe('R3.a: Moon Transit Umbra/Penumbra & Lunar Eclipse Copper-Red Refraction', () => {
    it('projects at least one positive-radius umbra/penumbra disc onto Jupiter when Io transits between Sun and Jupiter', async () => {
      const { MAX_ECLIPSE_MOONS, createEclipseUniformState, updateEclipseUniforms } = await loadEclipse();
      const state = createEclipseUniformState();
      const sunPos = new THREE.Vector3(0, 0, 0);
      const jupiterPos = new THREE.Vector3(140, 0, 0);
      const jupiterRadius = 6.8;
      // Place Io directly between Sun and Jupiter's sunlit face
      const ioPos = new THREE.Vector3(140 - 10.5, 0, 0);

      updateEclipseUniforms(
        state,
        sunPos,
        jupiterPos,
        jupiterRadius,
        [{ position: ioPos, radius: 0.65 }],
        0.02
      );

      expect(state.umbra.length).toBe(MAX_ECLIPSE_MOONS);
      expect(state.penumbra.length).toBe(MAX_ECLIPSE_MOONS);
      expect(state.umbra[0]).toBeGreaterThan(0);
      expect(state.penumbra[0]).toBeGreaterThanOrEqual(state.umbra[0]);
      expect(state.activeCount).toBe(1);
      expect(state.moonPosRadius[0].w).toBeCloseTo(0.65, 4);
      expect(state.umbraPenumbra[0].z).toBe(1);
    });

    it('darkens Io and computes copper-red refraction factor when Io enters Jupiter shadow cone', async () => {
      const { computeLunarEclipse } = await loadEclipse();
      const sunPos = new THREE.Vector3(0, 0, 0);
      const jupiterPos = new THREE.Vector3(140, 0, 0);
      const jupiterRadius = 6.8;
      // Behind Jupiter along +X away from Sun
      const ioEclipsedPos = new THREE.Vector3(140 + 10.5, 0, 0);
      const ioLitPos = new THREE.Vector3(140, 0, 10.5);

      const eclipsed = computeLunarEclipse(ioEclipsedPos, 0.65, jupiterPos, jupiterRadius, sunPos);
      const sunlit = computeLunarEclipse(ioLitPos, 0.65, jupiterPos, jupiterRadius, sunPos);

      expect(eclipsed.isEclipsed).toBe(true);
      expect(eclipsed.umbraDepth).toBeGreaterThan(0.5);
      expect(eclipsed.darkeningFactor).toBeLessThan(0.35);
      expect(eclipsed.copperRedFactor).toBeGreaterThan(0.3);

      expect(sunlit.isEclipsed).toBe(false);
      expect(sunlit.darkeningFactor).toBe(1);
      expect(sunlit.copperRedFactor).toBe(0);
    });

    it('clamps more than 4 moons and ignores invalid/non-positive radii without NaN', async () => {
      const { MAX_ECLIPSE_MOONS, createEclipseUniformState, updateEclipseUniforms } = await loadEclipse();
      const state = createEclipseUniformState();
      const sunPos = new THREE.Vector3(0, 0, 0);
      const planetPos = new THREE.Vector3(140, 0, 0);

      updateEclipseUniforms(state, sunPos, planetPos, 6.8, [
        { position: new THREE.Vector3(130, 0, 0), radius: 0.6 },
        { position: new THREE.Vector3(128, 0.5, 0), radius: 0.5 },
        { position: new THREE.Vector3(126, -0.5, 0), radius: 0.8 },
        { position: new THREE.Vector3(124, 0, 0.5), radius: 0.7 },
        { position: new THREE.Vector3(122, 0, -0.5), radius: 0.9 },
        { position: new THREE.Vector3(Number.NaN, 0, 0), radius: -1 },
      ]);

      expect(state.activeCount).toBeLessThanOrEqual(MAX_ECLIPSE_MOONS);
      for (let i = 0; i < MAX_ECLIPSE_MOONS; i++) {
        expect(Number.isFinite(state.umbra[i])).toBe(true);
        expect(Number.isFinite(state.penumbra[i])).toBe(true);
      }
    });
  });

  describe('R3.b: Saturn North Polar Hexagon, Adams Arcs, Offset Aurorae & Pluto 20 Haze Shells', () => {
    it('evaluates Saturn North Polar Hexagon with exactly 6 vertices', async () => {
      const { SATURN_HEXAGON_SIDES, evaluateSaturnHexagon } = await loadOuterMaps();
      expect(SATURN_HEXAGON_SIDES).toBe(6);
      const samples = 360;
      let peaks = 0;
      const values: number[] = [];
      for (let i = 0; i < samples; i++) {
        const theta = (i / samples) * Math.PI * 2;
        values.push(evaluateSaturnHexagon(theta, 0).vertexProximity);
      }
      for (let i = 0; i < samples; i++) {
        const prev = values[(i - 1 + samples) % samples];
        const curr = values[i];
        const next = values[(i + 1) % samples];
        if (curr > prev && curr >= next && curr > 0.8) {
          peaks++;
        }
      }
      expect(peaks).toBe(6);

      const rotated = evaluateSaturnHexagon(0, 2.5);
      expect(Number.isFinite(rotated.radiusNormalized)).toBe(true);
    });

    it('concentrates Neptune 5 discrete Adams arcs (Courage, Liberté, Égalité 1/2, Fraternité) within a 40° arc', async () => {
      const { ADAMS_RING_ARCS, evaluateAdamsArcsDistribution } = await loadOuterMaps();
      expect(ADAMS_RING_ARCS.map((a) => a.name)).toEqual([
        'Courage',
        'Liberté',
        'Égalité 1',
        'Égalité 2',
        'Fraternité',
      ]);

      const minCenter = Math.min(...ADAMS_RING_ARCS.map((a) => a.centerDeg));
      const maxCenter = Math.max(...ADAMS_RING_ARCS.map((a) => a.centerDeg));
      expect(maxCenter - minCenter).toBeLessThan(40);

      let inside40DegSum = 0;
      let totalSum = 0;
      const windowStart = minCenter - 4;
      const windowEnd = windowStart + 40;
      for (let deg = 0; deg < 360; deg += 1) {
        const val = evaluateAdamsArcsDistribution(deg);
        totalSum += val;
        if (deg >= windowStart && deg <= windowEnd) {
          inside40DegSum += val;
        }
      }
      expect(inside40DegSum / totalSum).toBeGreaterThan(0.85);
    });

    it('configures Uranus 59° and Neptune 47° offset quadrupole aurorae & Pluto 20 concentric haze shells', async () => {
      const { PLANETARY_AURORA_TILT_DEG, computeQuadrupoleAuroraTransform } = await loadAurora();
      const { PLUTO_HAZE_SHELL_COUNT, PLUTO_HAZE_SHELL_RADII, QUAOAR_PROFILE, QUAOAR_DUAL_RINGS } =
        await loadDwarf();
      expect(PLANETARY_AURORA_TILT_DEG.uranus).toBe(59);
      expect(PLANETARY_AURORA_TILT_DEG.neptune).toBe(47);

      const ura = computeQuadrupoleAuroraTransform('uranus');
      const nep = computeQuadrupoleAuroraTransform('neptune');
      expect(ura.tiltDeg).toBe(59);
      expect(nep.tiltDeg).toBe(47);
      expect(ura.dipoleOffsetRadii).toBeGreaterThan(0.2);
      expect(nep.dipoleOffsetRadii).toBeGreaterThan(0.4);

      expect(PLUTO_HAZE_SHELL_COUNT).toBe(20);
      expect(PLUTO_HAZE_SHELL_RADII.length).toBe(20);
      for (let i = 1; i < PLUTO_HAZE_SHELL_RADII.length; i++) {
        expect(PLUTO_HAZE_SHELL_RADII[i]).toBeGreaterThan(PLUTO_HAZE_SHELL_RADII[i - 1]);
      }

      // Quaoar dual rings positioned beyond the fluid Roche limit (~2.44 R) & canonical QUAOAR_DWARF_PROFILE
      const { QUAOAR_DWARF_PROFILE, computeJ2000VisualPosition } = await loadEphemeris();
      const { computeDwarfBodyOrBinaryPosition, getExtendedDwarfProfile, sampleDwarfJ2000OrbitPoints } =
        await loadDwarf();
      expect(QUAOAR_PROFILE).toBe(QUAOAR_DWARF_PROFILE);
      expect(QUAOAR_PROFILE.key).toBe('dwarf_quaoar');
      expect(QUAOAR_PROFILE.hasRing).toBe(true);
      expect(QUAOAR_DUAL_RINGS.innerRadiusScale).toBeGreaterThan(2.5);
      expect(QUAOAR_DUAL_RINGS.outerRadiusScale).toBeGreaterThan(QUAOAR_DUAL_RINGS.innerRadiusScale);

      // getExtendedDwarfProfile resolves all 7 dwarf planets safely
      const allSeven = [
        'dwarf_ceres',
        'dwarf_pluto',
        'dwarf_haumea',
        'dwarf_makemake',
        'dwarf_eris',
        'dwarf_sedna',
        'dwarf_quaoar',
      ] as const;
      for (const k of allSeven) {
        expect(getExtendedDwarfProfile(k)?.key).toBe(k);
      }
      expect(getExtendedDwarfProfile('unknown_body')).toBeNull();

      // J2000 dwarf position computation (including distScale & Pluto-Charon mutual binary offset parity when outCharon/outBary omitted)
      const qPos = new THREE.Vector3();
      const qExpected = computeJ2000VisualPosition('dwarf_quaoar', 2026, 10, QUAOAR_PROFILE.visualDistance * 1.25, new THREE.Vector3());
      computeDwarfBodyOrBinaryPosition(QUAOAR_PROFILE, 1.8, true, 2026, 1, qPos, undefined, undefined, 1.25);
      expect(qPos.distanceTo(qExpected)).toBeLessThan(1e-4);

      const { DWARF_PLANET_CATALOG } = await loadDyn<typeof import('@/data/dwarfPlanetCatalog')>('@/data/dwarfPlanetCatalog');
      const plutoOut = new THREE.Vector3();
      const plutoOutOmitted = new THREE.Vector3();
      const charonOut = new THREE.Vector3();
      const baryOut = new THREE.Vector3();
      computeDwarfBodyOrBinaryPosition(
        DWARF_PLANET_CATALOG.dwarf_pluto,
        2.0,
        true,
        2026,
        15,
        plutoOut,
        charonOut,
        baryOut,
        1.5
      );
      computeDwarfBodyOrBinaryPosition(
        DWARF_PLANET_CATALOG.dwarf_pluto,
        2.0,
        true,
        2026,
        15,
        plutoOutOmitted,
        undefined,
        undefined,
        1.5
      );
      expect(plutoOutOmitted.distanceTo(plutoOut)).toBeLessThan(1e-5);
      const expectedBary = computeJ2000VisualPosition(
        'dwarf_pluto',
        2026,
        25,
        DWARF_PLANET_CATALOG.dwarf_pluto.visualDistance * 1.5,
        new THREE.Vector3()
      );
      expect(baryOut.distanceTo(expectedBary)).toBeLessThan(1e-4);
      expect(plutoOut.distanceTo(charonOut)).toBeCloseTo(
        DWARF_PLANET_CATALOG.dwarf_pluto.binarySeparationVisual ?? 3.1,
        3
      );
      expect(plutoOut.distanceTo(baryOut)).toBeLessThan(charonOut.distanceTo(baryOut));

      // Custom J2000 orbit sampling returns closed 256-segment loop
      const orbitPts = sampleDwarfJ2000OrbitPoints(QUAOAR_PROFILE, 2026, 1, 1.1);
      expect(orbitPts.length).toBeGreaterThanOrEqual(256);
      expect(orbitPts[0].distanceTo(orbitPts[orbitPts.length - 1])).toBeLessThan(1e-4);
    });
  });

  describe('R3: Shaders (gasGiant, saturnPlanet, saturnRing, ringMicroPhysics) & Phenomena Helpers', () => {
    it('contains all required gas/ice giant shader features and preserves Saturn existing uniforms/varyings', () => {
      const gasFrag = readSrc('shaders/gasGiant.frag.glsl');
      for (const token of [
        'uSunPosition',
        'uPlanetType',
        'uCameraFilter',
        'uSolarIntensity',
        'uPhotometryTrueInverseSquare',
        'uEclipseMoonPosRadius',
        'uEclipseUmbraPenumbra',
        'uRingNormal',
        '889',
      ]) {
        expect(gasFrag).toContain(token);
      }

      const satPlanetFrag = readSrc('shaders/saturn/saturnPlanet.frag.glsl');
      for (const preserved of [
        'uniform sampler2D uSurfaceTexture;',
        'uniform vec3 uSunPosition;',
        'uniform vec3 uRingNormal;',
        'uniform vec3 uPlanetCenter;',
        'uniform float uRingInnerRadius;',
        'uniform float uRingOuterRadius;',
        'varying vec2 vUv;',
        'varying vec3 vWorldPosition;',
        'varying vec3 vNormal;',
      ]) {
        expect(satPlanetFrag).toContain(preserved);
      }
      expect(satPlanetFrag).toMatch(/6\.0\s*\*/); // 6-sided hexagon
      expect(satPlanetFrag).toContain('uGreatWhiteSpot');

      const satRingFrag = readSrc('shaders/saturn/saturnRing.frag.glsl');
      for (const preserved of [
        'uniform vec3 uSunPosition;',
        'uniform vec3 uPlanetCenter;',
        'uniform float uPlanetRadius;',
        'uniform float uInnerRadius;',
        'uniform float uOuterRadius;',
        'varying vec2 vUv;',
        'varying vec3 vWorldPosition;',
        'varying vec3 vLocalPosition;',
        'varying vec3 vNormal;',
      ]) {
        expect(satRingFrag).toContain(preserved);
      }
      expect(satRingFrag).toContain('0.09796'); // 9.8% oblate shadow
      expect(satRingFrag).toContain('oppositionSurge');
      expect(satRingFrag).toMatch(/spokes/i);

      const microFrag = readSrc('shaders/ringMicroPhysics.frag.glsl');
      expect(microFrag).toContain('uRingPreset');
      expect(microFrag).toMatch(/epsilon|adams/i);
    });

    it('provides Jovian 5 MA flux tube, Io 300 km umbrella, Triton 8 km + 90 deg 150 km plumes, Enceladus Tiger Stripes & Bennu dust', async () => {
      const { JOVIAN_FLUX_CURRENT_AMPS, computeAlfvenFluxTubePoints } = await loadFlux();
      const { MOON_PLUME_SPECS, buildIoUmbrellaPlumePoints, buildTritonBentPlumePoints } = await loadPlume();
      const { ENCELADUS_TIGER_STRIPES, evaluateERingDensity } = await loadSaturnERing();
      const { BENNU_EJECTION_CONFIG } = await loadTrojan();

      expect(JOVIAN_FLUX_CURRENT_AMPS).toBe(5_000_000);
      const tubePoints = computeAlfvenFluxTubePoints(6.8, 10.5, 0, 1);
      expect(tubePoints.length).toBeGreaterThanOrEqual(16);
      expect(tubePoints[0].length()).toBeCloseTo(6.8 * 1.02, 1);
      expect(tubePoints[tubePoints.length - 1].length()).toBeGreaterThan(9.5);

      expect(MOON_PLUME_SPECS.io.umbrellaHeightKm).toBe(300);
      expect(MOON_PLUME_SPECS.triton.riseKm).toBe(8);
      expect(MOON_PLUME_SPECS.triton.bendDeg).toBe(90);
      expect(MOON_PLUME_SPECS.triton.driftKm).toBe(150);
      const ioPts = buildIoUmbrellaPlumePoints(0.65, 24);
      expect(ioPts.length).toBe(24);
      const tritonPts = buildTritonBentPlumePoints(0.55, 16);
      expect(tritonPts.length).toBe(16);

      expect(ENCELADUS_TIGER_STRIPES.length).toBe(4);
      expect(evaluateERingDensity(10.0, 10.0)).toBeGreaterThan(evaluateERingDensity(22.0, 10.0));
      expect(BENNU_EJECTION_CONFIG.particleCount).toBeGreaterThan(0);
    });
  });

  describe('R3: ProceduralOuterWorldMaps & Material Physics', () => {
    const requiredWorlds = [
      'io',
      'europa',
      'ganymede',
      'callisto',
      'titan',
      'iapetus',
      'mimas',
      'tethys',
      'miranda',
      'umbriel',
      'triton',
      'dwarf_pluto',
      'charon',
      'dwarf_ceres',
      'dwarf_haumea',
      'dwarf_eris',
      'dwarf_quaoar',
      'vesta',
      'psyche',
      'bennu',
    ] as const;

    it('generates and caches deterministic PBR maps for all outer moons, dwarfs & asteroids', async () => {
      const { getOuterWorldMaps, getOuterWorldMapCacheSize, clearOuterWorldMapCache } = await loadOuterMaps();
      for (const id of requiredWorlds) {
        const first = getOuterWorldMaps(id);
        const second = getOuterWorldMaps(id);
        expect(first).toBe(second);
        expect(first.albedoMap).toBeInstanceOf(THREE.DataTexture);
        expect(first.normalMap).toBeInstanceOf(THREE.DataTexture);
        expect(first.roughnessMap).toBeInstanceOf(THREE.DataTexture);
      }

      const titan = getOuterWorldMaps('titan');
      expect(titan.specularMap).toBeDefined();
      const titanSpecData = titan.specularMap!.image.data as Uint8Array;
      let maxNorthSpec = 0;
      for (let i = 0; i < titanSpecData.length / 4; i += 4) {
        if (titanSpecData[i] > maxNorthSpec) maxNorthSpec = titanSpecData[i];
      }
      expect(maxNorthSpec).toBeGreaterThan(180);

      const eris = getOuterWorldMaps('dwarf_eris');
      expect(eris.targetAlbedo).toBeCloseTo(0.96, 2);
      const erisData = eris.albedoMap.image.data as Uint8Array;
      let erisSum = 0;
      for (let i = 0; i < erisData.length; i += 4) erisSum += erisData[i];
      expect(erisSum / (erisData.length / 4)).toBeGreaterThan(210);

      const psyche = getOuterWorldMaps('psyche');
      expect(psyche.metalness).toBeCloseTo(0.78, 2);

      const ceres = getOuterWorldMaps('dwarf_ceres');
      const ceresData = ceres.albedoMap.image.data as Uint8Array;
      let maxCeresLuma = 0;
      for (let i = 0; i < ceresData.length; i += 4) {
        if (ceresData[i] > maxCeresLuma) maxCeresLuma = ceresData[i];
      }
      expect(maxCeresLuma).toBeGreaterThan(225);

      const iapetus = getOuterWorldMaps('iapetus');
      const iapData = iapetus.albedoMap.image.data as Uint8Array;
      const w = iapetus.albedoMap.image.width;
      const midRowOffset = Math.floor(iapetus.albedoMap.image.height / 2) * w * 4;
      const leadingLuma = iapData[midRowOffset + Math.floor(w * 0.25) * 4];
      const trailingLuma = iapData[midRowOffset + Math.floor(w * 0.75) * 4];
      expect(Math.max(leadingLuma, trailingLuma) / Math.max(1, Math.min(leadingLuma, trailingLuma))).toBeGreaterThan(2.5);

      expect(getOuterWorldMapCacheSize()).toBeGreaterThan(0);
      clearOuterWorldMapCache();
      expect(getOuterWorldMapCacheSize()).toBe(0);
    });
  });

  describe('INV1: Zero Dynamic PointLight/SpotLight & Clean .dispose() Across T3 Components', () => {
    it('never introduces PointLight or SpotLight and always disposes GPU resources on unmount', () => {
      const tsxFiles = [
        'entities/Phenomena/JovianFluxTubeOverlay.tsx',
        'entities/Planet/MoonPlumeRimLayer.tsx',
        'entities/Planet/SaturnERingAndPlume.tsx',
        'entities/Planet/PlanetaryAuroraAndLightning.tsx',
        'entities/DwarfPlanets/DwarfPlanetsLayer.tsx',
        'entities/Asteroids/TrojanKuiperLayer.tsx',
      ];

      for (const file of tsxFiles) {
        const src = readSrc(file);
        expect(src, `${file} must not create PointLight`).not.toMatch(/<pointLight|new\s+THREE\.PointLight\b/);
        expect(src, `${file} must not create SpotLight`).not.toMatch(/<spotLight|new\s+THREE\.SpotLight\b/);
        expect(src, `${file} must dispose GPU resources`).toContain('.dispose()');
      }
    });
  });
});
