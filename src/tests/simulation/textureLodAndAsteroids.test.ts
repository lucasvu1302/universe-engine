import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';

import {
  disposeProceduralPlanetMaps,
  getPlanetMapDimensionsForLod,
  getProceduralPlanetMaps,
  getProceduralPlanetMapsCacheStats,
  sampleRockyPlanetField,
} from '@/engine/assets/ProceduralPlanetMaps';
import {
  clearOuterWorldMapCache,
  getOuterWorldMapCacheSize,
  getOuterWorldMaps,
  type OuterWorldMapTier,
} from '@/engine/assets/ProceduralOuterWorldMaps';
import { readSrc } from '@/tests/helpers/repoPaths';

describe('Wave 39 Slice S1: Texture LOD, Procedural Landmarks & Asteroid Belt Upgrade', () => {
  beforeEach(() => {
    disposeProceduralPlanetMaps();
    clearOuterWorldMapCache();
  });

  afterEach(() => {
    disposeProceduralPlanetMaps();
    clearOuterWorldMapCache();
  });

  describe('R1: ProceduralPlanetMaps LOD dimensions, normalization & crisp relief', () => {
    it('resolves LOD dimensions for closeup (1024x512) and overview/unknown (256x128)', () => {
      expect(getPlanetMapDimensionsForLod('closeup')).toEqual({ width: 1024, height: 512 });
      expect(getPlanetMapDimensionsForLod('overview')).toEqual({ width: 256, height: 128 });
      expect(getPlanetMapDimensionsForLod('unrecognized')).toEqual({ width: 256, height: 128 });
      expect(getPlanetMapDimensionsForLod('')).toEqual({ width: 256, height: 128 });
    });

    it('normalizes invalid/non-positive dimensions to 256x128 before clamping while preserving small positive sizes', () => {
      const zeroDims = getProceduralPlanetMaps('mars', 0, -20);
      expect(zeroDims.texWidth).toBe(256);
      expect(zeroDims.texHeight).toBe(128);

      const nanDims = getProceduralPlanetMaps('mercury', Number.NaN, Number.POSITIVE_INFINITY);
      expect(nanDims.texWidth).toBe(256);
      expect(nanDims.texHeight).toBe(128);

      const smallDims = getProceduralPlanetMaps('moon', 64, 32);
      expect(smallDims.texWidth).toBe(64);
      expect(smallDims.texHeight).toBe(32);

      const tinyDims = getProceduralPlanetMaps('venus', 16, 8);
      expect(tinyDims.texWidth).toBe(16);
      expect(tinyDims.texHeight).toBe(8);

      expect(getProceduralPlanetMapsCacheStats().maxEntries).toBe(8);
    });

    it('generates crisp 1024x512 rocky planet maps with sharp Sobel normals and enhanced geological landmarks', () => {
      const marsHigh = getProceduralPlanetMaps('mars', 1024, 512);
      expect(marsHigh.texWidth).toBe(1024);
      expect(marsHigh.texHeight).toBe(512);
      expect(marsHigh.albedo.image.width).toBe(1024);
      expect(marsHigh.albedo.image.height).toBe(512);

      // Verify Sobel normal map vectors remain valid unit-ish normals (z > 0.5 => byte > 127)
      const normalData = marsHigh.normal.image.data as Uint8Array;
      let validNormals = 0;
      for (let i = 0; i < normalData.length; i += 4096) {
        const nx = (normalData[i] / 255) * 2 - 1;
        const ny = (normalData[i + 1] / 255) * 2 - 1;
        const nz = (normalData[i + 2] / 255) * 2 - 1;
        const len = Math.hypot(nx, ny, nz);
        expect(len).toBeGreaterThan(0.9);
        expect(len).toBeLessThan(1.1);
        expect(nz).toBeGreaterThan(0);
        validNormals++;
      }
      expect(validNormals).toBeGreaterThan(100);

      // Olympus Mons caldera scarp: summit peak vs caldera depression or steep basal scarp
      const olympusPeak = sampleRockyPlanetField('mars', 18.65, -133.8);
      const olympusFlank = sampleRockyPlanetField('mars', 23.0, -133.8);
      expect(olympusPeak.heightKm).toBeGreaterThan(18.0);
      expect(olympusPeak.heightKm - olympusFlank.heightKm).toBeGreaterThan(5.0);

      // Valles Marineris stepped cliff walls: deep floor vs rim
      const canyonFloor = sampleRockyPlanetField('mars', -13.9, -65.0);
      const canyonRim = sampleRockyPlanetField('mars', -9.0, -65.0);
      expect(canyonFloor.heightKm).toBeLessThan(-4.5);
      expect(canyonRim.heightKm - canyonFloor.heightKm).toBeGreaterThan(5.5);

      // Moon Tycho bright ejecta rays vs surrounding highland/mare
      const tychoCore = sampleRockyPlanetField('moon', -43.3, -11.2);
      expect(tychoCore.albedoRgb[0]).toBeGreaterThan(0.75);

      // Venus tessera ridge variation across Aphrodite / Maxwell
      const maxwell = sampleRockyPlanetField('venus', 65.2, 3.3);
      expect(maxwell.heightKm).toBeGreaterThan(9.0);
    });
  });

  describe('R1.a: ProceduralOuterWorldMaps standard/high tiers, LRU=36 & landmark fidelity', () => {
    it('supports standard (256x128) and high (1024x512) tiers with safe fallback and distinct cache keys up to 36 entries', () => {
      const stdTitan = getOuterWorldMaps('titan', 'standard');
      const highTitan = getOuterWorldMaps('titan', 'high');
      expect(stdTitan).not.toBe(highTitan);
      expect(stdTitan.albedoMap.image.width).toBe(256);
      expect(stdTitan.albedoMap.image.height).toBe(128);
      expect(highTitan.albedoMap.image.width).toBe(1024);
      expect(highTitan.albedoMap.image.height).toBe(512);

      // Invalid tier and empty rawId fallback safely to standard 256x128
      const invalidTier = getOuterWorldMaps('europa', 'ultra' as OuterWorldMapTier);
      expect(invalidTier.albedoMap.image.width).toBe(256);
      expect(invalidTier.albedoMap.image.height).toBe(128);

      const emptyId = getOuterWorldMaps('   ');
      expect(emptyId.albedoMap).toBeInstanceOf(THREE.DataTexture);
      expect(emptyId.albedoMap.image.width).toBe(256);
      expect(emptyId.albedoMap.image.height).toBe(128);

      // Fill cache beyond 28 up to 36 without premature eviction, and cap at 36
      const worldIds = [
        'io', 'europa', 'ganymede', 'callisto', 'titan', 'iapetus',
        'mimas', 'tethys', 'miranda', 'umbriel', 'triton', 'dwarf_pluto',
        'charon', 'dwarf_ceres', 'dwarf_haumea', 'dwarf_eris', 'dwarf_quaoar',
        'vesta', 'psyche', 'bennu',
      ];
      clearOuterWorldMapCache();
      for (const id of worldIds) {
        getOuterWorldMaps(id, 'standard');
      }
      for (const id of worldIds) {
        getOuterWorldMaps(id, 'high');
      }
      // 40 distinct (id, tier) entries requested -> LRU cap must equal 36
      expect(getOuterWorldMapCacheSize()).toBe(36);
    }, 15_000);

    it('satisfies strict geological landmark contrast & material thresholds on both standard and high tiers', () => {
      for (const tier of ['standard', 'high'] as const) {
        // Titan northern Kraken/Ligeia Mare specular > 200
        const titan = getOuterWorldMaps('titan', tier);
        const titanSpec = titan.specularMap!.image.data as Uint8Array;
        let maxNorthSpec = 0;
        const northCutoff = Math.floor(titan.specularMap!.image.height * 0.25) * titan.specularMap!.image.width * 4;
        for (let i = 0; i < northCutoff; i += 4) {
          if (titanSpec[i] > maxNorthSpec) maxNorthSpec = titanSpec[i];
        }
        expect(maxNorthSpec, `titan ${tier} specular`).toBeGreaterThan(200);

        // Ceres Occator faculae > 240
        const ceres = getOuterWorldMaps('dwarf_ceres', tier);
        const ceresData = ceres.albedoMap.image.data as Uint8Array;
        let maxCeresLuma = 0;
        for (let i = 0; i < ceresData.length; i += 4) {
          if (ceresData[i] > maxCeresLuma) maxCeresLuma = ceresData[i];
        }
        expect(maxCeresLuma, `ceres ${tier} faculae`).toBeGreaterThan(240);

        // Iapetus sharp V-shaped Cassini Regio contrast > 3.0
        const iapetus = getOuterWorldMaps('iapetus', tier);
        const iapData = iapetus.albedoMap.image.data as Uint8Array;
        const w = iapetus.albedoMap.image.width;
        const midRow = Math.floor(iapetus.albedoMap.image.height / 2) * w * 4;
        const leadingLuma = iapData[midRow + Math.floor(w * 0.25) * 4];
        const trailingLuma = iapData[midRow + Math.floor(w * 0.75) * 4];
        const contrast = Math.max(leadingLuma, trailingLuma) / Math.max(1, Math.min(leadingLuma, trailingLuma));
        expect(contrast, `iapetus ${tier} contrast`).toBeGreaterThan(3.0);

        // Eris meanLuma > 215
        const eris = getOuterWorldMaps('dwarf_eris', tier);
        const erisData = eris.albedoMap.image.data as Uint8Array;
        let erisSum = 0;
        for (let i = 0; i < erisData.length; i += 4) erisSum += erisData[i];
        expect(erisSum / (erisData.length / 4), `eris ${tier} meanLuma`).toBeGreaterThan(215);

        // Psyche metalness 0.78 and varied cratered roughness
        const psyche = getOuterWorldMaps('psyche', tier);
        expect(psyche.metalness).toBeCloseTo(0.78, 2);
        const psycheRough = psyche.roughnessMap.image.data as Uint8Array;
        let minR = 255;
        let maxR = 0;
        for (let i = 0; i < psycheRough.length; i += 16) {
          if (psycheRough[i] < minR) minR = psycheRough[i];
          if (psycheRough[i] > maxR) maxR = psycheRough[i];
        }
        expect(maxR - minR, `psyche ${tier} cratered roughness`).toBeGreaterThan(25);

        // Io active volcanic calderas (Tvashtar/Loki) emissive > 200
        const io = getOuterWorldMaps('io', tier);
        const ioEmissive = io.emissiveMap!.image.data as Uint8Array;
        let maxIoEmissive = 0;
        for (let i = 0; i < ioEmissive.length; i += 4) {
          if (ioEmissive[i] > maxIoEmissive) maxIoEmissive = ioEmissive[i];
        }
        expect(maxIoEmissive, `io ${tier} caldera emissive`).toBeGreaterThan(200);

        // Pluto Sputnik Planitia bright nitrogen cells vs dark Cthulhu Macula
        const pluto = getOuterWorldMaps('dwarf_pluto', tier);
        const plutoData = pluto.albedoMap.image.data as Uint8Array;
        let minPluto = 255;
        let maxPluto = 0;
        for (let i = 0; i < plutoData.length; i += 4) {
          if (plutoData[i] < minPluto) minPluto = plutoData[i];
          if (plutoData[i] > maxPluto) maxPluto = plutoData[i];
        }
        expect(maxPluto - minPluto, `pluto ${tier} Sputnik vs Cthulhu`).toBeGreaterThan(120);
      }
    });
  });

  describe('R1.b & INV1: AsteroidBelt sculpted cratered icosahedron, 128x64 maps, 6.0-unit proximity fade & disposal', () => {
    it('upgrades AsteroidBelt geometry, procedural 128x64 textures, near-camera fade shader, and clean disposal', () => {
      const src = readSrc('entities/Asteroids/AsteroidBelt.tsx');

      // Sculpted IcosahedronGeometry(1, 2) replaces DodecahedronGeometry(1, 0)
      expect(src).not.toContain('DodecahedronGeometry');
      expect(src).toMatch(/new\s+THREE\.IcosahedronGeometry\(\s*1\s*,\s*2\s*\)/);
      expect(src).toContain('computeVertexNormals');

      // Procedural 128x64 silicate cratered DataTextures for map + bumpMap
      expect(src).toContain('DataTexture');
      expect(src).toContain('128');
      expect(src).toContain('64');
      expect(src).toContain('bumpMap');

      // Near-camera proximity fade/shrink within 6.0 world units via onBeforeCompile
      expect(src).toContain('onBeforeCompile');
      expect(src).toContain('cameraPosition');
      expect(src).toMatch(/6\.0|6\b/);

      // INV1: Zero dynamic lights and full disposal
      expect(src).not.toMatch(/<pointLight|<spotLight|new\s+THREE\.PointLight\b|new\s+THREE\.SpotLight\b/);
      expect(src).toContain('.dispose()');
    });
  });
});
