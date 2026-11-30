import React from 'react';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as THREE from 'three';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { DWARF_PLANET_CATALOG } from '@/data/dwarfPlanetCatalog';
import { useAppStore } from '@/stores/useAppStore';
import { useI18nStore } from '@/i18n';
import {
  usePlanetSandboxStore,
  isKnownSandboxBodyId,
} from '@/stores/usePlanetSandboxStore';
import { computeEquilibriumTempK, PlanetWhatIfPanel } from '@/ui/SolarSystem/PlanetWhatIfPanel';
import {
  computePiGroupImpact,
  latLonToLocalVector,
} from '@/entities/Planet/PlanetaryImpactLayer';
import { evaluateRocheBreakup } from '@/entities/Planet/RocheDisintegrationEffect';
import {
  computeAtmosphericSoundSpeedMs,
  PlanetaryAcousticSynth,
} from '@/engine/audio/PlanetaryAcousticSynth';
import {
  getCompareCatalogBodies,
  COMPARE_GROUP_PRESETS,
} from '@/scenes/Compare/CompareScene';
import { simulateGravityDrop100m } from '@/scenes/Compare/GravityDropArena';
import { computeBodyDensityBuoyancy } from '@/scenes/Compare/DensityTankView';
import { computeSpinTiltMetrics } from '@/scenes/Compare/SpinTiltTurntable';
import { getInteriorLayerSummary } from '@/scenes/Compare/SplitSphereComparator';
import {
  computeBiomechanicsAndSurvival,
  PlanetarySurvivalMatrix,
} from '@/ui/SolarSystem/PlanetarySurvivalMatrix';
import { CompareHUD } from '@/ui/SolarSystem/CompareHUD';
import {
  GRAND_TOUR_STEPS,
  PlanetaryGrandTourDirector,
} from '@/engine/camera/PlanetaryGrandTourDirector';
import { readRepoFile } from '@/tests/helpers/repoPaths';

describe('Waves 27–38 Slice T6: What-If Sandbox, Acoustics, Compare 3.0 & Grand Tour', () => {
  beforeEach(() => {
    useAppStore.setState({ soundEnabled: false, compareMode: false });
    useI18nStore.getState().setLanguage('en');
  });

  afterEach(() => {
    cleanup();
    usePlanetSandboxStore.getState().resetAllSandboxes();
  });

  it('R7/R7.b/INV2: usePlanetSandboxStore enforces schema, clamping bounds, unknown-body safety, idempotent resets, and never mutates CELESTIAL_BODIES', () => {
    const earthDiaBefore = CELESTIAL_BODIES.earth.diameterKm;
    const plutoDiaBefore = DWARF_PLANET_CATALOG.dwarf_pluto.diameterKm;

    const store = usePlanetSandboxStore.getState();
    store.resetAllSandboxes();

    expect(isKnownSandboxBodyId('earth')).toBe(true);
    expect(isKnownSandboxBodyId('dwarf_quaoar')).toBe(true);
    expect(isKnownSandboxBodyId('unknown')).toBe(false);
    expect(isKnownSandboxBodyId('')).toBe(false);
    expect(isKnownSandboxBodyId('__proto__')).toBe(false);

    // Out-of-bounds values clamp cleanly
    store.setBodyOverride('earth', {
      albedo: 5.0,
      greenhouseFactor: -2.0,
      seaLevelKm: -999,
      rotationRateScale: 99,
      axialTiltDeg: 360,
      cloudPeel: 3,
      dustStormLevel: -1,
      rocheMoonScale: 0.1,
    });

    const earthOvr = usePlanetSandboxStore.getState().bodies.earth;
    expect(earthOvr).toBeDefined();
    expect(earthOvr.albedo).toBe(0.98);
    expect(earthOvr.greenhouseFactor).toBe(0.0);
    expect(earthOvr.seaLevelKm).toBe(-11.0);
    expect(earthOvr.rotationRateScale).toBe(4.0);
    expect(earthOvr.axialTiltDeg).toBe(180.0);
    expect(earthOvr.cloudPeel).toBe(1.0);
    expect(earthOvr.dustStormLevel).toBe(0.0);
    expect(earthOvr.rocheMoonScale).toBe(0.4);
    expect(earthOvr.rocheDisintegrated).toBe(true);
    expect(earthOvr.rocheRingDensity).toBeGreaterThan(0);

    // Lower/upper bound clamps
    store.setBodyOverride('mars', {
      albedo: -1,
      greenhouseFactor: 99,
      seaLevelKm: 99,
      rotationRateScale: -99,
      axialTiltDeg: -10,
      rocheMoonScale: 9.0,
    });
    const marsOvr = usePlanetSandboxStore.getState().bodies.mars;
    expect(marsOvr.albedo).toBe(0.02);
    expect(marsOvr.greenhouseFactor).toBe(5.0);
    expect(marsOvr.seaLevelKm).toBe(10.0);
    expect(marsOvr.rotationRateScale).toBe(-4.0);
    expect(marsOvr.axialTiltDeg).toBe(0.0);
    expect(marsOvr.rocheMoonScale).toBe(2.0);
    expect(marsOvr.rocheDisintegrated).toBe(false);
    expect(marsOvr.rocheRingDensity).toBe(0);

    // Unknown bodyId ignored safely without polluting bodies
    store.setBodyOverride('unknown', { albedo: 0.5 });
    store.setBodyOverride('', { albedo: 0.5 });
    expect(usePlanetSandboxStore.getState().bodies.unknown).toBeUndefined();
    expect(Object.keys(usePlanetSandboxStore.getState().bodies)).not.toContain('unknown');

    // Epoch state clamp & idempotency
    store.setEpochState(true, 1800);
    expect(usePlanetSandboxStore.getState().j2000EpochEnabled).toBe(true);
    expect(usePlanetSandboxStore.getState().epochYear).toBe(1900);
    store.setEpochState(true, 2250);
    expect(usePlanetSandboxStore.getState().epochYear).toBe(2100);
    store.setEpochState(true, 2026);
    const snap1 = usePlanetSandboxStore.getState().epochYear;
    store.setEpochState(true, 2026);
    expect(usePlanetSandboxStore.getState().epochYear).toBe(snap1);

    // Month, day, dayOfYear clamping
    store.setEpochState(true, 2024, undefined, 99, 99);
    expect(usePlanetSandboxStore.getState().epochMonth).toBe(12);
    expect(usePlanetSandboxStore.getState().epochDay).toBe(31);
    expect(usePlanetSandboxStore.getState().epochDayOfYear).toBe(366);
    store.setEpochState(true, 2025, 500);
    expect(usePlanetSandboxStore.getState().epochDayOfYear).toBe(365);
    store.setEpochState(true, 2025, -5);
    expect(usePlanetSandboxStore.getState().epochDayOfYear).toBe(1);
    store.setImpactClickArmed(true);
    expect(usePlanetSandboxStore.getState().impactClickArmed).toBe(true);

    // Enums & UI layer flags
    store.setCameraFilter('radar_sar');
    store.setThematicMapMode('bouguer_gravity');
    store.setMarsEpoch('noachian');
    store.setCutawayAngleDeg(90);
    store.setShowGraticule(true);
    store.setShowAtlasPins(true);
    store.setShowGeodesicRuler(true);
    store.setShowMechanicsOverlay(true);
    store.setShowTectonics(true);
    store.setShowSeismicWaves(true);
    store.setPhotometryTrueInverseSquare(true);
    store.setEarthTelescopeOpen(true);
    store.setSelectedAtmosphereAltitudeKm(999);
    store.setGrandTourActive(true);
    store.setSolarEvolutionEra('red_giant');

    const st = usePlanetSandboxStore.getState();
    expect(st.cameraFilter).toBe('radar_sar');
    expect(st.thematicMapMode).toBe('bouguer_gravity');
    expect(st.marsEpoch).toBe('noachian');
    expect(st.cutawayAngleDeg).toBe(90);
    expect(st.selectedAtmosphereAltitudeKm).toBe(600);
    expect(st.solarEvolutionEra).toBe('red_giant');

    // Reset idempotency
    store.resetBodySandbox('earth');
    store.resetBodySandbox('earth');
    expect(usePlanetSandboxStore.getState().bodies.earth).toBeUndefined();

    store.resetAllSandboxes();
    expect(Object.keys(usePlanetSandboxStore.getState().bodies)).toHaveLength(0);
    expect(usePlanetSandboxStore.getState().cameraFilter).toBe('true_rgb');
    expect(usePlanetSandboxStore.getState().epochMonth).toBe(1);
    expect(usePlanetSandboxStore.getState().epochDay).toBe(1);
    expect(usePlanetSandboxStore.getState().epochDayOfYear).toBe(1);
    expect(usePlanetSandboxStore.getState().impactClickArmed).toBe(false);

    // INV2: original catalogs never mutated
    expect(CELESTIAL_BODIES.earth.diameterKm).toBe(earthDiaBefore);
    expect(DWARF_PLANET_CATALOG.dwarf_pluto.diameterKm).toBe(plutoDiaBefore);
  });

  it('R7/R7.a: What-If equilibrium temp, Pi-group crater scaling, and Roche disintegration evaluate accurately', () => {
    const baselineEarth = computeEquilibriumTempK({
      orbitalDistanceAU: 1.0,
      albedo: 0.3,
      greenhouseFactor: 1.0,
    });
    const snowballEarth = computeEquilibriumTempK({
      orbitalDistanceAU: 1.0,
      albedo: 0.65,
      greenhouseFactor: 0.4,
    });
    const runawayEarth = computeEquilibriumTempK({
      orbitalDistanceAU: 1.0,
      albedo: 0.25,
      greenhouseFactor: 4.5,
    });
    expect(baselineEarth.equilibriumTempK).toBeGreaterThan(245);
    expect(baselineEarth.equilibriumTempK).toBeLessThan(265);
    expect(snowballEarth.surfaceTempK).toBeLessThan(baselineEarth.surfaceTempK);
    expect(runawayEarth.surfaceTempK).toBeGreaterThan(baselineEarth.surfaceTempK);

    // Pi-Group impact scaling on Mars (10 km rock) vs Earth (higher gravity -> smaller crater)
    const marsImpact = computePiGroupImpact({
      bodyId: 'mars',
      material: 'rock',
      diameterKm: 10,
      velocityKms: 20,
    });
    const earthImpact = computePiGroupImpact({
      bodyId: 'earth',
      material: 'rock',
      diameterKm: 10,
      velocityKms: 20,
    });
    expect(marsImpact.craterDiameterKm).toBeGreaterThan(0);
    expect(marsImpact.energyMt).toBeGreaterThan(0);
    expect(marsImpact.craterDiameterKm).toBeGreaterThan(earthImpact.craterDiameterKm);

    usePlanetSandboxStore.getState().recordImpact('mars', {
      id: 'imp-1',
      latDeg: 18.65,
      lonDeg: -133.8,
      material: 'rock',
      diameterKm: 10,
      velocityKms: 20,
      craterDiameterKm: marsImpact.craterDiameterKm,
      energyMt: marsImpact.energyMt,
      timestampMs: Date.now(),
    });
    expect(usePlanetSandboxStore.getState().bodies.mars.impacts).toHaveLength(1);

    // Crater spherical coordinate alignment: (0°, +90°E) -> (0, 0, -R) matching latLonToLocalNormal
    const eastEq = latLonToLocalVector(0, 90, 2.5, new THREE.Vector3());
    expect(eastEq.x).toBeCloseTo(0, 5);
    expect(eastEq.y).toBeCloseTo(0, 5);
    expect(eastEq.z).toBeCloseTo(-2.5, 5);

    // Roche limit breakup
    const intact = evaluateRocheBreakup('saturn', 'mimas', 1.25);
    const broken = evaluateRocheBreakup('saturn', 'mimas', 0.48);
    expect(intact.rocheDisintegrated).toBe(false);
    expect(intact.rocheRingDensity).toBe(0);
    expect(broken.rocheDisintegrated).toBe(true);
    expect(broken.rocheRingDensity).toBeGreaterThan(0);
  });

  it('R7.a/R7.b: PlanetaryAcousticSynth computes speed of sound c = sqrt(gamma*R*T/M) and safely handles muted or missing AudioContext', () => {
    const venusC = computeAtmosphericSoundSpeedMs('venus');
    const marsC = computeAtmosphericSoundSpeedMs('mars');
    const earthC = computeAtmosphericSoundSpeedMs('earth');
    const moonC = computeAtmosphericSoundSpeedMs('moon');
    const mercuryC = computeAtmosphericSoundSpeedMs('mercury');

    expect(venusC).toBeGreaterThanOrEqual(390);
    expect(venusC).toBeLessThanOrEqual(430);
    expect(marsC).toBeGreaterThan(220);
    expect(marsC).toBeLessThan(260);
    expect(earthC).toBeGreaterThan(330);
    expect(earthC).toBeLessThan(350);
    expect(moonC).toBe(0);
    expect(mercuryC).toBe(0);

    const synth = PlanetaryAcousticSynth.getInstance();

    // Muted: soundEnabled = false -> no throw, does not play
    useAppStore.setState({ soundEnabled: false });
    const mutedRes = synth.playPlanetAtmosphere('venus');
    expect(mutedRes.played).toBe(false);

    const prevCtx = window.AudioContext;
    const prevWebkit = (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext;
    try {
      class MockAudioContext {
        currentTime = 0;
        state = 'running';
        destination = {};
        createGain = vi.fn(() => ({
          gain: { value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
          connect: vi.fn(),
          disconnect: vi.fn(),
        }));
        createOscillator = vi.fn(() => ({
          frequency: { value: 440, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
          type: 'sine',
          connect: vi.fn(),
          disconnect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        }));
        createBiquadFilter = vi.fn(() => ({
          type: 'bandpass',
          frequency: { value: 420, setValueAtTime: vi.fn() },
          Q: { value: 1, setValueAtTime: vi.fn() },
          connect: vi.fn(),
          disconnect: vi.fn(),
        }));
        resume = vi.fn().mockResolvedValue(undefined);
        close = vi.fn().mockResolvedValue(undefined);
      }

      (window as unknown as { AudioContext?: unknown }).AudioContext = MockAudioContext;
      (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext = MockAudioContext;
      synth.dispose();

      useAppStore.setState({ soundEnabled: true });
      const activeRes = synth.playPlanetAtmosphere('venus', 0.5);
      expect(activeRes.played).toBe(true);
      expect(activeRes.soundSpeedMs).toBeCloseTo(venusC, 2);
      synth.stop();

      // Missing AudioContext -> never throws
      (window as unknown as { AudioContext?: unknown }).AudioContext = undefined;
      (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext = undefined;
      synth.dispose();
      const noCtxRes = synth.playPlanetAtmosphere('earth');
      expect(noCtxRes.played).toBe(false);
    } finally {
      synth.dispose();
      window.AudioContext = prevCtx;
      (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext = prevWebkit;
      vi.restoreAllMocks();
    }
  });

  it('R8/R8.a: Compare 3.0 supports 35+ bodies, GravityDropArena, DensityTankView, SpinTiltTurntable, SplitSphereComparator & PlanetarySurvivalMatrix', () => {
    const allBodies = getCompareCatalogBodies();
    expect(allBodies.length).toBeGreaterThanOrEqual(35);
    expect(allBodies.some((b) => b.id === 'dwarf_quaoar')).toBe(true);
    expect(allBodies.some((b) => b.id === 'sun')).toBe(true);
    expect(allBodies.some((b) => b.id === 'vesta')).toBe(true);
    expect(COMPARE_GROUP_PRESETS.eight_planets).toHaveLength(8);
    expect(COMPARE_GROUP_PRESETS.ocean_worlds.length).toBeGreaterThanOrEqual(5);
    expect(COMPARE_GROUP_PRESETS.solid_worlds.length).toBeGreaterThanOrEqual(10);

    // Gravity Drop Arena (100 m)
    const moonDrop = simulateGravityDrop100m('moon', 100);
    const venusDrop = simulateGravityDrop100m('venus', 100);
    const jupiterDrop = simulateGravityDrop100m('jupiter', 100);
    expect(moonDrop.ballTimeS).toBeCloseTo(11.11, 1);
    expect(moonDrop.featherTimeS).toBeCloseTo(11.11, 1);
    expect(Math.abs(moonDrop.ballTimeS - moonDrop.featherTimeS)).toBeLessThan(0.05);
    expect(venusDrop.featherTimeS).toBeGreaterThan(venusDrop.ballTimeS * 5);
    expect(jupiterDrop.ballTimeS).toBeCloseTo(2.84, 1);

    // Density Tank (1.0 g/cm³ water)
    const saturnTank = computeBodyDensityBuoyancy('saturn');
    const earthTank = computeBodyDensityBuoyancy('earth');
    expect(saturnTank.densityGcm3).toBeCloseTo(0.687, 2);
    expect(saturnTank.floats).toBe(true);
    expect(saturnTank.equilibriumOffsetY).toBeGreaterThan(0);
    expect(earthTank.densityGcm3).toBeGreaterThan(5.0);
    expect(earthTank.floats).toBe(false);
    expect(earthTank.equilibriumOffsetY).toBeLessThan(0);

    // Spin & Tilt Turntable
    const venusSpin = computeSpinTiltMetrics('venus');
    const uranusSpin = computeSpinTiltMetrics('uranus');
    const haumeaSpin = computeSpinTiltMetrics('dwarf_haumea');
    expect(venusSpin.retrograde).toBe(true);
    expect(uranusSpin.axialTiltDeg).toBeCloseTo(97.77, 1);
    expect(haumeaSpin.dayLengthHours).toBeLessThan(5);

    // Split Sphere Comparator
    const earthCore = getInteriorLayerSummary('earth');
    const saturnCore = getInteriorLayerSummary('saturn');
    expect(earthCore.layers.length).toBeGreaterThanOrEqual(3);
    expect(saturnCore.layers.length).toBeGreaterThanOrEqual(3);

    // Biomechanics & Survival Matrix
    const phobosBio = computeBiomechanicsAndSurvival('phobos');
    const earthBio = computeBiomechanicsAndSurvival('earth');
    expect(phobosBio.exceedsEscapeVelocity).toBe(true);
    expect(phobosBio.jumpHeightM).toBeGreaterThan(500);
    expect(phobosBio.throwRangeM).toBeGreaterThan(phobosBio.jumpHeightM);
    expect(phobosBio.escapeVelKmS).toBeLessThan(0.02);
    expect(earthBio.exceedsEscapeVelocity).toBe(false);
    expect(earthBio.escapeVelKmS).toBeCloseTo(11.18, 1);
    expect(earthBio.survivalSec).toBeGreaterThan(10000);
  });

  it('R8: PlanetaryGrandTourDirector covers all 8 planets + dwarf_pluto with vi/en narration and zero top-level Vector3 allocations', () => {
    const visitedIds = new Set(GRAND_TOUR_STEPS.map((s) => s.bodyId));
    for (const id of [
      'mercury',
      'venus',
      'earth',
      'mars',
      'jupiter',
      'saturn',
      'uranus',
      'neptune',
      'dwarf_pluto',
    ]) {
      expect(visitedIds.has(id)).toBe(true);
    }
    for (const step of GRAND_TOUR_STEPS) {
      expect(step.titleEn.length).toBeGreaterThan(2);
      expect(step.titleVi.length).toBeGreaterThan(2);
      expect(step.narrationEn.length).toBeGreaterThan(10);
      expect(step.narrationVi.length).toBeGreaterThan(10);
    }

    const director = PlanetaryGrandTourDirector.getInstance();
    director.goToStop(0);
    expect(director.getCurrentStep().bodyId).toBe(GRAND_TOUR_STEPS[0].bodyId);
    director.nextStop();
    expect(director.getCurrentStep().bodyId).toBe(GRAND_TOUR_STEPS[1].bodyId);
    director.stopTour();

    const directorSrc = readRepoFile('src/engine/camera/PlanetaryGrandTourDirector.ts');
    expect(
      directorSrc.split('\n').filter((l) => /^const\s+\w+\s*=\s*new THREE\.Vector3/.test(l.trim()))
    ).toHaveLength(0);
  });

  it('R8/INV1: UI components render cleanly in vi/en and satisfy zero dynamic lights, .dispose() cleanup, and React.lazy Suspense', () => {
    useAppStore.setState({ compareMode: true, comparePlanetA: 'earth', comparePlanetB: 'saturn' });
    useI18nStore.getState().setLanguage('vi');
    render(React.createElement(CompareHUD));
    expect(screen.getByText(/CÔNG CỤ SO SÁNH 3\.0/i)).toBeInTheDocument();
    cleanup();

    useI18nStore.getState().setLanguage('en');
    render(React.createElement(PlanetWhatIfPanel, { bodyId: 'mars' }));
    expect(screen.getByTestId('planet-what-if-panel')).toBeInTheDocument();
    const armBtn = screen.getByTestId('whatif-arm-click-impact');
    expect(usePlanetSandboxStore.getState().impactClickArmed).toBe(false);
    fireEvent.click(armBtn);
    expect(usePlanetSandboxStore.getState().impactClickArmed).toBe(true);
    cleanup();

    render(React.createElement(PlanetarySurvivalMatrix, { bodyIds: ['earth', 'phobos'] }));
    expect(screen.getByTestId('planetary-survival-matrix')).toBeInTheDocument();
    expect(screen.getByText(/exceeds escape velocity/i)).toBeInTheDocument();
    cleanup();

    const threeFiles = [
      'src/entities/Planet/PlanetaryImpactLayer.tsx',
      'src/entities/Planet/RocheDisintegrationEffect.tsx',
      'src/scenes/Compare/CompareScene.tsx',
      'src/scenes/Compare/GravityDropArena.tsx',
      'src/scenes/Compare/SpinTiltTurntable.tsx',
      'src/scenes/Compare/DensityTankView.tsx',
      'src/scenes/Compare/SplitSphereComparator.tsx',
    ];

    for (const rel of threeFiles) {
      const src = readRepoFile(rel);
      expect(src, `${rel} must not use dynamic pointLight`).not.toMatch(/<pointLight|new THREE\.PointLight/);
      expect(src, `${rel} must not use dynamic spotLight`).not.toMatch(/<spotLight|new THREE\.SpotLight/);
      expect(src, `${rel} must not allocate [] inside Zustand selector`).not.toMatch(/usePlanetSandboxStore\([^)]*\?\?\s*\[\s*\]/);
      if (src.includes('Geometry(') || src.includes('Material(')) {
        expect(src, `${rel} must call .dispose()`).toContain('.dispose()');
      }
    }

    const compareSceneSrc = readRepoFile('src/scenes/Compare/CompareScene.tsx');
    expect(compareSceneSrc).toContain('React.lazy');
    expect(compareSceneSrc).toContain('Suspense');
    expect(compareSceneSrc).toMatch(/<Sun[^>]*hideEvents/);
    expect(compareSceneSrc).toMatch(/<Planet[^>]*hideEvents/);

    const compareHudSrc = readRepoFile('src/ui/SolarSystem/CompareHUD.tsx');
    expect(compareHudSrc).toContain('flex-wrap');
    expect(compareHudSrc).toContain('overflow-y-auto');
  });
});
