import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import type { TransmissionBin } from '@/simulation/cosmic/ExoplanetSpectraPhysics';
import { readRepoFile } from '@/tests/helpers/repoPaths';

describe('Waves 56-57 (T3): Subsurface Cryo-Ocean & Exoplanet Transmission Retrieval', () => {
  it('R3.1 defines 3 distinct cryo-ocean worlds (europa, enceladus, titan) and Cryobot -> Hydrobot depth/vent transition', async () => {
    const physicsPath = '@/simulation/cosmic/SubsurfaceOceanPhysics';
    const physicsMod = await import(/* @vite-ignore */ physicsPath);

    expect(physicsMod.CRYO_OCEAN_WORLD_IDS).toEqual(['europa', 'enceladus', 'titan']);
    const europa = physicsMod.CRYO_OCEAN_WORLDS.europa;
    const enceladus = physicsMod.CRYO_OCEAN_WORLDS.enceladus;
    const titan = physicsMod.CRYO_OCEAN_WORLDS.titan;

    // Distinct physical crust, floor, pressure, and salinity profiles
    expect(europa.iceShellKm).toBeGreaterThan(enceladus.iceShellKm);
    expect(titan.iceShellKm).toBeGreaterThan(europa.iceShellKm);
    expect(titan.oceanFloorKm).toBeGreaterThan(europa.oceanFloorKm);
    expect(europa.oceanFloorKm).toBeGreaterThan(enceladus.oceanFloorKm);
    expect(titan.maxPressureMPa).toBeGreaterThan(europa.maxPressureMPa);
    expect(europa.maxPressureMPa).toBeGreaterThan(enceladus.maxPressureMPa);
    expect(new Set([europa.salinityPsu, enceladus.salinityPsu, titan.salinityPsu]).size).toBe(3);

    // Depth profile stratification
    const crustSample = physicsMod.sampleDepthProfile('titan', 10);
    const oceanSample = physicsMod.sampleDepthProfile('titan', 90);
    const floorSample = physicsMod.sampleDepthProfile('titan', titan.oceanFloorKm);
    expect(crustSample.zone).toBe('ice_crust');
    expect(oceanSample.pressureMPa).toBeGreaterThan(crustSample.pressureMPa);
    expect(floorSample.zone).toBe('ice_vi_floor');
    expect(floorSample.pressureMPa).toBeCloseTo(titan.maxPressureMPa, 1);

    // Cryobot melt -> Hydrobot cruise -> 350 C hydrothermal vent sampling
    let hydro = physicsMod.createInitialHydrobotState('enceladus');
    expect(hydro.phase).toBe('cryobot_melt');
    expect(hydro.yDepthKm).toBeLessThan(enceladus.iceShellKm);

    // Step downwards through ice shell into liquid ocean
    for (let i = 0; i < 40; i++) {
      hydro = physicsMod.stepHydrobot(hydro, { forward: 0, strafe: 0, ascend: 0, descend: 1 }, 0.25);
    }
    expect(hydro.yDepthKm).toBeGreaterThanOrEqual(enceladus.iceShellKm);
    expect(hydro.phase === 'hydrobot_cruise' || hydro.phase === 'vent_sampling').toBe(true);

    // Dive directly to hydrothermal vent zone
    hydro = physicsMod.diveHydrobotToVent(hydro);
    expect(hydro.nearVent).toBe(true);
    expect(hydro.phase).toBe('vent_sampling');
    expect(hydro.sonarDetectedVent).toBe(true);
    expect(hydro.ventTempC).toBeCloseTo(350, 0);
  });

  it('R3.2 computes 1..200 amu Mass Spectrometry differentiating abiotic alkanes, hydrothermal H2/SiO2, and Glycine(75)/Alanine(89)', async () => {
    const physicsPath = '@/simulation/cosmic/SubsurfaceOceanPhysics';
    const physicsMod = await import(/* @vite-ignore */ physicsPath);

    const abiotic = physicsMod.simulateMassSpectrum('europa', false, 'abiotic');
    const ventPlume = physicsMod.simulateMassSpectrum('enceladus', true, 'hydrothermal_plume');
    const biotic = physicsMod.simulateMassSpectrum('enceladus', true, 'biotic_enriched');

    expect(abiotic.bins).toHaveLength(200);
    expect(abiotic.bins[0].amu).toBe(1);
    expect(abiotic.bins[199].amu).toBe(200);

    // Hydrothermal plume boosts H2 (2 amu) and SiO2 (60 amu)
    expect(ventPlume.keyPeaks.h2_2).toBeGreaterThan(abiotic.keyPeaks.h2_2 * 1.5);
    expect(ventPlume.keyPeaks.sio2_60).toBeGreaterThan(abiotic.keyPeaks.sio2_60 * 1.5);

    // Biotic preset strongly elevates Glycine (75 amu) and Alanine (89 amu) plus enantiomeric excess
    expect(biotic.keyPeaks.glycine_75).toBeGreaterThan(0.6);
    expect(biotic.keyPeaks.alanine_89).toBeGreaterThan(0.55);
    expect(biotic.keyPeaks.glycine_75).toBeGreaterThan(abiotic.keyPeaks.glycine_75 * 2.5);
    expect(biotic.keyPeaks.alanine_89).toBeGreaterThan(abiotic.keyPeaks.alanine_89 * 2.5);
    expect(biotic.keyPeaks.ch4_16).toBeGreaterThan(0.2);
    expect(biotic.keyPeaks.h2o_18).toBeGreaterThan(0.2);
    expect(biotic.keyPeaks.co2_44).toBeGreaterThan(0.15);

    expect(abiotic.abioticScore).toBeGreaterThan(abiotic.bioticLikelihood);
    expect(biotic.bioticLikelihood).toBeGreaterThan(biotic.abioticScore);
    expect(biotic.enantiomericExcessPct).toBeGreaterThan(abiotic.enantiomericExcessPct + 40);
  });

  it('R3.3 models 6 exoplanets & 9 molecules across 0.6..12 um JWST grid with DMS 3.4/6.9 um and chiSquared sensitivity', async () => {
    const retrievalPath = '@/simulation/cosmic/ExoplanetSpectraPhysics';
    const retrievalMod = await import(/* @vite-ignore */ retrievalPath);

    expect(retrievalMod.EXOPLANET_TARGET_IDS).toEqual([
      'trappist_1e',
      'k2_18b',
      'lhs_1140b',
      'toi_270d',
      'wasp_39b',
      'archean_earth',
    ]);
    expect(retrievalMod.TRANSMISSION_MOLECULE_IDS).toEqual([
      'H2O',
      'CH4',
      'CO2',
      'O3',
      'DMS',
      'N2O',
      'NH3',
      'SO2',
      'CO',
    ]);

    // K2-18b retrieval: matching H2O + CH4 + CO2 + DMS beats empty and mismatched gases
    const k2Matched = retrievalMod.computeTransmissionRetrieval('k2_18b', ['H2O', 'CH4', 'CO2', 'DMS']);
    const k2NoDms = retrievalMod.computeTransmissionRetrieval('k2_18b', ['H2O', 'CH4', 'CO2']);
    const k2Empty = retrievalMod.computeTransmissionRetrieval('k2_18b', []);
    const k2Mismatched = retrievalMod.computeTransmissionRetrieval('k2_18b', ['SO2', 'O3']);

    expect(k2Matched.bins.length).toBeGreaterThanOrEqual(80);
    expect(k2Matched.bins[0].wavelengthUm).toBeCloseTo(0.6, 1);
    expect(k2Matched.bins[k2Matched.bins.length - 1].wavelengthUm).toBeCloseTo(12.0, 1);
    expect(k2Matched.bins.some((b: TransmissionBin) => b.instrument === 'NIRSpec PRISM')).toBe(true);
    expect(k2Matched.bins.some((b: TransmissionBin) => b.instrument === 'MIRI LRS')).toBe(true);

    // Check DMS 3.4 um and 6.9 um absorption contribution
    const dms34Bin = k2Matched.bins.reduce((best: TransmissionBin, b: TransmissionBin) =>
      Math.abs(b.wavelengthUm - 3.4) < Math.abs(best.wavelengthUm - 3.4) ? b : best
    );
    const dms69Bin = k2Matched.bins.reduce((best: TransmissionBin, b: TransmissionBin) =>
      Math.abs(b.wavelengthUm - 6.9) < Math.abs(best.wavelengthUm - 6.9) ? b : best
    );
    expect(dms34Bin.moleculeContributions.DMS).toBeGreaterThan(20);
    expect(dms69Bin.moleculeContributions.DMS).toBeGreaterThan(20);

    // Chi-squared sensitivity check
    expect(k2Matched.chiSquared).toBeLessThan(k2NoDms.chiSquared);
    expect(k2Matched.chiSquared).toBeLessThan(k2Empty.chiSquared * 0.25);
    expect(k2Matched.chiSquared).toBeLessThan(k2Mismatched.chiSquared * 0.35);
    expect(k2Matched.reducedChiSquared).toBeLessThan(2.5);

    // WASP-39b photochemical SO2 check (4.0 / 7.3 / 8.7 um) + CO2 (4.3 um)
    const waspMatched = retrievalMod.computeTransmissionRetrieval('wasp_39b', ['H2O', 'CO2', 'SO2', 'CO']);
    const waspWrong = retrievalMod.computeTransmissionRetrieval('wasp_39b', ['DMS', 'O3']);
    const so2At40 = waspMatched.bins.reduce((best: TransmissionBin, b: TransmissionBin) =>
      Math.abs(b.wavelengthUm - 4.0) < Math.abs(best.wavelengthUm - 4.0) ? b : best
    );
    expect(so2At40.moleculeContributions.SO2).toBeGreaterThan(50);
    expect(waspMatched.chiSquared).toBeLessThan(waspWrong.chiSquared * 0.3);

    // Ensure complete isolation from Wave 10's EXOPLANET_SPECTRA_CATALOG
    const retrievalSrc = readRepoFile('src/simulation/cosmic/ExoplanetSpectraPhysics.ts');
    expect(retrievalSrc).not.toContain('AdvancedAstrophysicsEngine');
    expect(retrievalSrc).not.toContain('EXOPLANET_SPECTRA_CATALOG');
  });

  it('R7/INV2/INV3 enforces zero module-level THREE allocations, zero dynamic lights, NOOP_RAYCAST, disposeObjectTree & <=15Hz throttle', () => {
    const physicsSrc = readRepoFile('src/simulation/cosmic/SubsurfaceOceanPhysics.ts');
    const retrievalSrc = readRepoFile('src/simulation/cosmic/ExoplanetSpectraPhysics.ts');
    const sceneSrc = readRepoFile('src/scenes/CosmicLabs/SolarAndPlanetary/SubsurfaceCryoOceanScene.tsx');

    for (const [label, src] of [
      ['SubsurfaceOceanPhysics', physicsSrc],
      ['ExoplanetSpectraRetrieval', retrievalSrc],
    ] as const) {
      expect(src, `${label} must not allocate THREE.Vector3/Matrix4/Color`).not.toMatch(
        /new\s+THREE\.(Vector3|Matrix4|Color)/
      );
    }

    expect(sceneSrc).not.toContain('<pointLight');
    expect(sceneSrc).not.toContain('<spotLight');
    expect(sceneSrc).toContain('NOOP_RAYCAST');
    expect(sceneSrc).toContain('disposeObjectTree');
    expect(sceneSrc).toContain('createHudThrottle');
    const instancedBlocks = sceneSrc.match(/<instancedMesh[\s\S]*?\/>/g) ?? [];
    for (const block of instancedBlocks) {
      expect(block).toContain('frustumCulled={false}');
    }
  });

  describe('SubsurfaceCryoOceanHUD interactive controls', () => {
    beforeEach(async () => {
      const storePath = '@/stores/labs/useCryoBioStore';
      const { useCryoBioStore } = await import(/* @vite-ignore */ storePath);
      useCryoBioStore.getState().resetDive('europa');
      useCryoBioStore.getState().setSubMode('cryo_ocean_dive');
    });

    it('renders cryo ocean dive & JWST transmission retrieval sub-modes with world, mass spec & molecule toggles', async () => {
      const hudPath = '@/ui/CosmicLabs/SubsurfaceCryoOceanHUD';
      const { SubsurfaceCryoOceanHUD } = await import(/* @vite-ignore */ hudPath);
      render(React.createElement(SubsurfaceCryoOceanHUD, { forceOpen: true }));

      expect(screen.getByTestId('subsurface-cryo-ocean-hud')).toBeTruthy();
      expect(screen.getByTestId('mass-spec-chart')).toBeTruthy();

      // Switch world to Enceladus and enable biotic preset + dive to vent
      fireEvent.click(screen.getByTestId('cryo-world-enceladus'));
      fireEvent.click(screen.getByTestId('cryo-preset-biotic'));
      fireEvent.click(screen.getByTestId('cryo-dive-vent-btn'));
      expect(screen.getByTestId('cryo-vent-temp').textContent).toContain('350');

      // Switch to JWST transmission retrieval sub-mode
      fireEvent.click(screen.getByTestId('cryo-submode-retrieval'));
      expect(screen.getByTestId('jwst-spectrum-chart')).toBeTruthy();
      expect(screen.getByTestId('retrieval-chisquared')).toBeTruthy();

      // Toggle K2-18b and DMS molecule chip and verify chiSquared updates
      fireEvent.click(screen.getByTestId('exo-target-k2_18b'));
      const beforeChi = screen.getByTestId('retrieval-chisquared').textContent;
      fireEvent.click(screen.getByTestId('mol-toggle-DMS'));
      const afterChi = screen.getByTestId('retrieval-chisquared').textContent;
      expect(beforeChi).not.toEqual(afterChi);
    });
  });
});
