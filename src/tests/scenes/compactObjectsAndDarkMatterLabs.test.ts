import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as THREE from 'three';
import { REPO_ROOT as ROOT, readRepoFile } from '@/tests/helpers/repoPaths';

describe('Wave 4: Dwarf Planets, Multi-Spectral Observatory & 4 Deep-Cosmos Labs', () => {
  it('R1.a/R1.b: computes 5 dwarf planets, Pluto-Charon barycenter, and returns null for unknown IDs', async () => {
    const catalogPath = 'src/data/dwarfPlanetCatalog.ts';
    expect(fs.existsSync(path.join(ROOT, catalogPath))).toBe(true);

    const modId = '@/data/dwarfPlanetCatalog';
    const mod = await import(/* @vite-ignore */ modId);
    expect(mod.DWARF_PLANET_KEYS).toEqual([
      'dwarf_ceres',
      'dwarf_pluto',
      'dwarf_haumea',
      'dwarf_makemake',
      'dwarf_eris',
    ]);
    expect(mod.DWARF_PLANET_LIST).toHaveLength(5);

    const haumea = mod.getDwarfPlanetProfile('dwarf_haumea');
    expect(haumea?.hasRing).toBe(true);
    expect(haumea?.triaxialScale[0]).toBeGreaterThan(haumea?.triaxialScale[2]);

    const bary = new THREE.Vector3();
    const plutoPos = new THREE.Vector3();
    const charonPos = new THREE.Vector3();
    const basePos = mod.computeDwarfPlanetPosition('dwarf_pluto', 12.5, new THREE.Vector3());
    expect(basePos).not.toBeNull();
    mod.computePlutoCharonPositions(12.5, plutoPos, charonPos, bary);

    expect(bary.distanceTo(basePos!)).toBeLessThan(1e-4);
    expect(plutoPos.distanceTo(charonPos)).toBeGreaterThan(0.1);
    // Mutual barycenter lies between Pluto and Charon (closer to Pluto)
    expect(plutoPos.distanceTo(bary)).toBeLessThan(charonPos.distanceTo(bary));

    expect(mod.getDwarfPlanetProfile('dwarf_unknown')).toBeNull();
    expect(mod.computeDwarfPlanetPosition('dwarf_unknown', 12.5)).toBeNull();
    // Ensure no top-level THREE.Vector3 allocation in dwarfPlanetCatalog.ts (TDZ safety)
    const source = readRepoFile(catalogPath);
    const lines = source.split('\n');
    const topLevelNewVec = lines.filter((l) => /^const\s+\w+\s*=\s*new THREE\.Vector3/.test(l.trim()));
    expect(topLevelNewVec).toHaveLength(0);
  });

  it('R3/R4/R5: SpectralBands, CompactMergerJet & DarkMatterHalo model Kilonova r-process, Quasar AGN relativistic jet, Roche tidal disruption, and NFW Dark Matter Halo', async () => {
    const spectralPath = 'src/simulation/cosmic/SpectralBandsPhysics.ts';
    const compactPath = 'src/simulation/cosmic/CompactMergerJetPhysics.ts';
    const dmPath = 'src/simulation/cosmic/DarkMatterHaloPhysics.ts';
    expect(fs.existsSync(path.join(ROOT, spectralPath))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, compactPath))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, dmPath))).toBe(true);

    const spectralModId = '@/simulation/cosmic/SpectralBandsPhysics';
    const compactModId = '@/simulation/cosmic/CompactMergerJetPhysics';
    const dmModId = '@/simulation/cosmic/DarkMatterHaloPhysics';
    const spectralMod = await import(/* @vite-ignore */ spectralModId);
    const compactMod = await import(/* @vite-ignore */ compactModId);
    const dmMod = await import(/* @vite-ignore */ dmModId);
    const mod = { ...spectralMod, ...compactMod, ...dmMod };

    // R2 Spectral band evaluation
    expect(mod.SPECTRAL_BANDS.map((b: { id: string }) => b.id)).toEqual([
      'visible',
      'infrared',
      'ultraviolet',
      'xray',
      'radio',
    ]);
    const xray = mod.evaluateSpectralBand('xray');
    expect(xray.wavelengthLabel).toContain('keV');

    // R3.a Kilonova r-process
    const earlyKilonova = mod.evaluateKilonova(0.25, 0.25, 0.05);
    const lateKilonova = mod.evaluateKilonova(6.0, 0.8, 0.05);
    expect(earlyKilonova.temperatureK).toBeGreaterThan(lateKilonova.temperatureK);
    expect(lateKilonova.colorShiftBlueToRed).toBeGreaterThan(earlyKilonova.colorShiftBlueToRed);
    expect(lateKilonova.rProcessGoldEarthMasses).toBeGreaterThan(0);
    expect(Number.isFinite(lateKilonova.rProcessPlatinumEarthMasses)).toBe(true);

    // R4.a Quasar AGN relativistic Doppler beaming & superluminal motion
    const blazar = mod.evaluateQuasarJet(0.99, 4, 2.5);
    expect(blazar.apparentBetaC).toBeGreaterThan(1.0);
    expect(blazar.fluxBoostRatio).toBeGreaterThan(100);
    expect(blazar.classification).toBe('Blazar');
    // Boundary safety at 0 deg viewing angle
    const zeroAngle = mod.evaluateQuasarJet(0.99, 0, 2.5);
    expect(Number.isFinite(zeroAngle.apparentBetaC)).toBe(true);

    // R4.b Roche tidal disruption limit
    const intact = mod.evaluateRocheTidal(687, 500, 3.6);
    expect(intact.status).toBe('Intact Moon');
    const disrupted = mod.evaluateRocheTidal(687, 500, 1.5);
    expect(disrupted.status).toBe('Catastrophic Ring Disruption');
    expect(disrupted.disruptionRatio).toBeLessThan(1.0);

    // R5.a Dark Matter NFW Halo flat rotation curve
    const outerGalaxy = mod.evaluateDarkMatterHalo(25, 6.0, 120.0, 11);
    expect(outerGalaxy.totalKms).toBeGreaterThan(outerGalaxy.baryonicKms * 1.35);
    expect(outerGalaxy.darkHaloFraction).toBeGreaterThan(0.5);
    expect(outerGalaxy.curveSamples.length).toBeGreaterThanOrEqual(8);
  });

  it('U1/R2.a/R2.b: keeps 8 main planets, adds Wave 4 labs & mutually exclusive Multi-Spectral mode', async () => {
    const celMod = await import('@/data/celestialData');
    expect(celMod.PLANET_KEYS).toHaveLength(8);
    expect(celMod.ALL_CELESTIAL_KEYS).toContain('dwarf_pluto');
    expect(celMod.ALL_CELESTIAL_KEYS).toContain('dwarf_eris');

    const { useAppStore } = await import('@/stores/useAppStore');
    const { ModeOrchestrator } = await import('@/engine/navigation/ModeOrchestrator');
    const orch = ModeOrchestrator.getInstance();

    orch.exitAllModes();
    orch.toggleSolarStorm(true);
    expect(useAppStore.getState().solarStormActive).toBe(true);

    // R2.a & R2.b: toggling scienceMode closes competing right-dock overlays
    orch.toggleScienceMode(true, 'xray');
    const stateAfterScience = useAppStore.getState();
    expect(stateAfterScience.scienceMode).toBe(true);
    expect(stateAfterScience.spectralBand).toBe('xray');
    expect(stateAfterScience.solarStormActive).toBe(false);
    expect(stateAfterScience.missionPlannerOpen).toBe(false);
    expect(stateAfterScience.alignmentObservatoryOpen).toBe(false);

    // Launching a Wave 4 cosmic lab clears scienceMode
    orch.enterCosmicLab('kilonova_rprocess');
    expect(useAppStore.getState().activeCosmicLab).toBe('kilonova_rprocess');
    expect(useAppStore.getState().scienceMode).toBe(false);

    orch.exitCosmicLab();
    expect(useAppStore.getState().activeCosmicLab).toBe('none');
  });

  it('R6.a/U1/U2: mounts all Wave 4 scenes, HUDs, nav entries, locales, and E2E tests cleanly', () => {
    const requiredFiles = [
      'src/entities/DwarfPlanets/DwarfPlanetsLayer.tsx',
      'src/entities/Phenomena/MultiSpectralOverlay.tsx',
      'src/scenes/CosmicLabs/RelativisticAndCompact/KilonovaScene.tsx',
      'src/scenes/CosmicLabs/RelativisticAndCompact/QuasarJetScene.tsx',
      'src/scenes/CosmicLabs/CosmologyAndAstrophysics/RocheTidalScene.tsx',
      'src/scenes/CosmicLabs/CosmologyAndAstrophysics/DarkMatterHaloScene.tsx',
      'src/ui/CosmicLabs/MultiSpectralHUD.tsx',
      'src/ui/CosmicLabs/KilonovaHUD.tsx',
      'src/ui/CosmicLabs/QuasarJetHUD.tsx',
      'src/ui/CosmicLabs/RocheTidalHUD.tsx',
      'src/ui/CosmicLabs/DarkMatterHaloHUD.tsx',
    ];
    for (const rel of requiredFiles) {
      expect(fs.existsSync(path.join(ROOT, rel))).toBe(true);
    }

    const enSrc = readRepoFile('src/i18n/locales/en.ts');
    const viSrc = readRepoFile('src/i18n/locales/vi.ts');
    expect(enSrc).toContain('multiSpectral');
    expect(viSrc).toContain('multiSpectral');
    expect(enSrc).toContain('kilonova');
    expect(enSrc).not.toMatch(/Hành tinh lùn|Đa phổ|Siêu tân tinh/);

    const e2eSrc = readRepoFile('e2e/universe.spec.ts');
    expect(e2eSrc).toContain('Wave 3 & Wave 4');
    expect(e2eSrc).toContain('multi-spectral');
  });
});
