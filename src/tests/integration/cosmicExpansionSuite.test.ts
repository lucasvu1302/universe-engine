import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as THREE from 'three';

import {
  ALL_CELESTIAL_KEYS,
  ASTEROID_KEYS,
  CELESTIAL_BODIES,
  COMET_KEYS,
  DWARF_KEYS,
  MOON_KEYS,
  computeMoonEquatorialOffset,
  computePerihelionOrbitPosition,
  evaluateLaplaceResonance,
} from '@/data/celestialData';
import { CameraManager } from '@/engine/camera/CameraManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { PerformanceManager } from '@/engine/performance/PerformanceManager';
import {
  HISTORIC_PROBE_IDS,
  SpacecraftEphemeris,
} from '@/engine/ephemeris/SpacecraftEphemeris';
import {
  SPACE_GAMES_STORAGE_KEY,
  useAppStore,
} from '@/stores/useAppStore';
import {
  getPbrTextureCacheStats,
  createArmorMetalTexture,
} from '@/scenes/SpaceGames/shared/ProceduralPbrTextures';
import {
  SPACE_ACHIEVEMENTS,
  calculateRunShardReward,
  evaluateSpaceAchievements,
  getWorkshopUpgradeCost,
} from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';
import {
  ARECIBO_HEIGHT,
  ARECIBO_WIDTH,
  EXOTIC_EXOPLANETS_12,
  NEARBY_STARS_20LY,
  NEXT_GEN_LAB_MODES,
  evaluateAlcubierreWarp,
  evaluateBiosignatureSpectrum,
  evaluateDrakeEquation,
  evaluateEarthSimilarityIndex,
  evaluateEhtVlbi,
  evaluateHawkingEvaporation,
  evaluateJwstPsf,
  evaluateRelativisticStarbow,
  evaluateSolarCoreFusion,
  generateAreciboBitmap,
} from '@/simulation/cosmic/AdvancedAstrophysicsEngine';
import {
  ALMANAC_EVENTS_2020_2050,
  ASTRO_QUIZ_BANK,
  applyNightVisionTheme,
  evaluateQuizCanvasSelection,
  getAlmanacEvents,
  jumpClockToAlmanacEvent,
  recordPassportDiscovery,
} from '@/engine/ephemeris/AlmanacEngine';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { AstroCopilot } from '@/engine/ai/AstroCopilot';
import {
  MAX_AR_TABLETOP_SCALE,
  MIN_AR_TABLETOP_SCALE,
  WebXRManager,
} from '@/engine/xr/WebXRManager';
import { HarmonicesMundiSynth } from '@/engine/audio/HarmonicesMundiSynth';
import { EXTENDED_SURFACE_IDS } from '@/scenes/Surfaces/ExtendedSurfacesScene';
import { REPO_ROOT as ROOT, readRepoFile } from '@/tests/helpers/repoPaths';

describe('Waves 11–26 Performance Optimization & Cosmic Expansion (O01–O25, F01–F95)', () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.getState().resetGameProgress();
    ModeOrchestrator.getInstance().exitAllModes();
  });

  it('O01-O03, O08, O14-O16, O20-O21, O24-O25: enforces lazy code-splitting, manualChunks, CSS vignette, conditional shadows, focus return & WebGL recovery', () => {
    const appSrc = readRepoFile('src/App.tsx');
    const labRegSrc = readRepoFile('src/scenes/CosmicLabs/cosmicLabRegistry.ts');
    const gameRegSrc = readRepoFile('src/scenes/SpaceGames/spaceGameRegistry.ts');
    const viteSrc = readRepoFile('vite.config.ts');
    const megaSrc = readRepoFile('src/ui/Core/ObservatoryMegaHub.tsx');
    const cssSrc = readRepoFile('src/styles/globals.css');

    // O01-O03 lazy imports for surfaces, game hub, TARS, XR, passport, and registries
    for (const sym of [
      'MarsSurfaceScene',
      'MoonSurfaceScene',
      'ExtendedSurfacesScene',
      'SpaceGameHubModal',
      'TarsHologram',
      'WebXRSpatialHUD',
      'CosmicPassportModal',
      'DeepSpaceFleetHUD',
    ]) {
      expect(appSrc).toContain(sym);
      expect(appSrc).toMatch(new RegExp(`const\\s+${sym}\\s*=\\s*React\\.lazy`));
    }
    expect(labRegSrc).toContain('NextGenAstrophysicsScene');
    expect(labRegSrc).toContain('NextGenAstrophysicsHUD');
    for (const sym of ['StarshipFleetScene', 'OrbitalRacingScene', 'MarsColonyScene']) {
      expect(gameRegSrc).toContain(sym);
    }

    // O08 hover/focus prefetch on MegaHub cards
    expect(megaSrc).toContain('prefetchExperienceChunk');
    expect(megaSrc).toContain('onMouseEnter');

    // O14 conditional shadows & O15 CSS vignette (no <Vignette> inside EffectComposer)
    expect(appSrc).toContain("shadows={shadowsActive}");
    expect(appSrc).toContain("activeSurface !== 'none' || activeSpaceGame !== 'none'");
    expect(appSrc).not.toContain('<Vignette');
    expect(appSrc).toContain('radial-gradient(circle at center, transparent 52%, rgba(0, 0, 0, 0.72) 100%)');

    // O16 GalaxyScene gated cleanly while keeping SolarSystemScene co-mounted
    expect(appSrc).toContain('galaxyGroupVisible');
    expect(appSrc).toContain('<group visible={galaxyGroupVisible}>');

    // O20 mobile <430px clearance + O24 webglcontextlost/restored + O25 DevOverlay
    expect(cssSrc).toContain('@media (max-width: 429px)');
    expect(appSrc).toContain('webglcontextlost');
    expect(appSrc).toContain('webglcontextrestored');
    expect(appSrc).toContain('webgl-context-lost-banner');
    expect(appSrc).toContain('<DevOverlay />');
    expect(appSrc).toContain('markBootReady');

    // O21 focus return in App, ObservatoryMegaHub, CommandPalette & SuperNav
    expect(appSrc).toContain('lastModalFocusRef');
    expect(megaSrc).toContain('prevFocusedRef');
    expect(readRepoFile('src/ui/Core/CommandPalette.tsx')).toContain('prevFocusedRef');

    // vite.config.ts manualChunks (clean node_modules vendor chunks; no data/i18n cycle pins)
    for (const chunkName of ['three-mesh-bvh', 'three', 'r3f', 'postprocessing', 'gsap', 'lucide-react', 'vendor-react']) {
      expect(viteSrc).toContain(chunkName);
    }
  });

  it('O04, O17, O25: caches PBR textures as shared non-local assets & tracks PerformanceManager metrics', () => {
    const mockCtx = {
      fillStyle: '#000000',
      strokeStyle: '#000000',
      lineWidth: 1,
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    } as unknown as CanvasRenderingContext2D;
    const ctxSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(mockCtx as never);
    try {
      const texA = createArmorMetalTexture('#38bdf8', '#0f172a');
      const texB = createArmorMetalTexture('#38bdf8', '#0f172a');
      expect(texA).not.toBeNull();
      expect(texA).toBe(texB);
      expect(texA!.userData.localOwned).toBe(false);
      expect(texA!.userData.sharedTemplate).toBe(true);

      const stats = getPbrTextureCacheStats();
      expect(stats.size).toBeGreaterThanOrEqual(1);
      expect(stats.hits).toBeGreaterThanOrEqual(1);
    } finally {
      ctxSpy.mockRestore();
    }

    const pm = PerformanceManager.getInstance();
    pm.markBootReady();
    pm.recordFrame(100);
    pm.recordFrame(116);
    pm.recordFrame(133);
    expect(Number.isFinite(pm.getP95FrameTimeMs())).toBe(true);
    expect(pm.getHardwareGPUTier()).toBeGreaterThanOrEqual(1);
    expect(typeof pm.getAdaptiveTierOffset()).toBe('number');
  });

  it('O11, O19, F01-F16: validates expanded moons, rings, asteroids, Laplace resonance & orbital tracking', () => {
    // Rings on Uranus (13 rings, 97.77 deg tilt), Jupiter, and Neptune
    expect(CELESTIAL_BODIES.uranus.axialTiltDeg).toBeCloseTo(97.77, 1);
    expect(CELESTIAL_BODIES.uranus.rings?.preset).toBe('uranus');
    expect(CELESTIAL_BODIES.uranus.rings?.bandCount).toBe(13);
    expect(CELESTIAL_BODIES.jupiter.rings?.preset).toBe('jupiter');
    expect(CELESTIAL_BODIES.neptune.rings?.preset).toBe('neptune');

    // 12 new moons + 4 selectable asteroids + 67P + Sedna
    for (const m of [
      'amalthea',
      'mimas',
      'tethys',
      'dione',
      'rhea',
      'iapetus',
      'miranda',
      'ariel',
      'umbriel',
      'titania',
      'oberon',
      'proteus',
    ]) {
      expect(MOON_KEYS).toContain(m);
      expect(ALL_CELESTIAL_KEYS).toContain(m);
    }
    for (const a of ['vesta', 'pallas', 'psyche', 'bennu']) {
      expect(ASTEROID_KEYS).toContain(a);
      expect(CELESTIAL_BODIES[a].type).toBe('asteroid');
    }
    expect(COMET_KEYS).toContain('comet_67p');
    expect(DWARF_KEYS).toContain('dwarf_sedna');

    // 1:2:4 Laplace Resonance invariant: λ_Io - 3λ_Europa + 2λ_Ganymede = π
    const lap = evaluateLaplaceResonance(42.5);
    expect(Math.abs(Math.abs(lap.laplaceInvariantRad) - Math.PI)).toBeLessThan(0.05);

    // Moon equatorial tilt offset applies parent tilt cleanly
    const tiltedOut = computeMoonEquatorialOffset(
      CELESTIAL_BODIES.miranda,
      CELESTIAL_BODIES.uranus.axialTiltDeg,
      10,
      new THREE.Vector3()
    );
    expect(Number.isFinite(tiltedOut.x) && Number.isFinite(tiltedOut.y) && Number.isFinite(tiltedOut.z)).toBe(true);

    const periOut = computePerihelionOrbitPosition(CELESTIAL_BODIES.vesta, 12, new THREE.Vector3());
    expect(Number.isFinite(periOut.x) && Number.isFinite(periOut.z)).toBe(true);

    // CameraManager tracks new asteroids, 67P, Sedna & historic probes
    const cam = CameraManager.getInstance();
    for (const id of ['vesta', 'comet_67p', 'dwarf_sedna', 'miranda', 'parker_solar_probe']) {
      const p = cam.getLiveBodyPosition(id, new THREE.Vector3());
      expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)).toBe(true);
      expect(p.length()).toBeGreaterThan(0);
    }

    const solarSrc = readRepoFile('src/scenes/SolarSystem/SolarSystemScene.tsx');
    expect(solarSrc).toContain('<ActiveTargetReticle');
    expect(solarSrc).toContain('<TrojanKuiperLayer');
    expect(solarSrc).toContain('<PlanetaryMagnetospheresOverlay');
    expect(solarSrc).toContain('<HistoricProbesLayer');
  });

  it('F17-F32: verifies 7 historic deep-space probes & 6 extended surface worlds with ModeOrchestrator', () => {
    expect(HISTORIC_PROBE_IDS).toHaveLength(7);
    const ephem = SpacecraftEphemeris.getInstance();
    for (const id of HISTORIC_PROBE_IDS) {
      const pos = ephem.getHistoricProbePosition(id, 25, new THREE.Vector3());
      const tel = ephem.getHistoricProbeTelemetry(id, 25);
      expect(Number.isFinite(pos.x) && Number.isFinite(pos.y) && Number.isFinite(pos.z)).toBe(true);
      expect(tel.id).toBe(id);
      expect(tel.distanceAU).toBeGreaterThan(0);
    }

    expect(EXTENDED_SURFACE_IDS).toEqual(['venus', 'io', 'enceladus', 'pluto', 'mercury', 'triton']);
    const cam = CameraManager.getInstance();
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 80000);
    cam.setCamera(camera);

    ModeOrchestrator.getInstance().enterSurface('pluto');
    expect(useAppStore.getState().activeSurface).toBe('pluto');
    ModeOrchestrator.getInstance().toggleDeepSpaceFleet(true);
    expect(useAppStore.getState().deepSpaceFleetOpen).toBe(true);
    expect(useAppStore.getState().activeSurface).toBe('none');
  });

  it('F49-F70: validates 20 Next-Gen Astrophysics modes, 50 nearby stars, 12 exotic worlds, Arecibo & NaN guards', () => {
    expect(NEXT_GEN_LAB_MODES).toHaveLength(20);
    expect(NEARBY_STARS_20LY).toHaveLength(50);
    for (const star of NEARBY_STARS_20LY) {
      expect(star.distLy).toBeLessThanOrEqual(20);
    }
    expect(EXOTIC_EXOPLANETS_12).toHaveLength(12);

    const bitmap = generateAreciboBitmap();
    expect(bitmap).toHaveLength(ARECIBO_WIDTH * ARECIBO_HEIGHT);

    // Physics evaluators + NaN/Inf safety
    expect(evaluateJwstPsf(2.0, 10, 0.01).strehlRatio).toBeGreaterThan(0.5);
    expect(evaluateBiosignatureSpectrum('trappist_1e', 0.1, 6).samples.length).toBeGreaterThan(10);
    expect(evaluateSolarCoreFusion(15.7, 0.2).neutrinoEscapeSec).toBeLessThan(3);
    expect(evaluateEhtVlbi('m87_star', 230, 8).uvCoveragePercent).toBeGreaterThan(0);
    expect(evaluateRelativisticStarbow(0.95).gamma).toBeGreaterThan(3);
    expect(evaluateRelativisticStarbow(NaN).gamma).toBeGreaterThanOrEqual(1);
    expect(Number.isFinite(evaluateAlcubierreWarp(4.0, 2.0, 0.5).exoticMassEquivalentKg)).toBe(true);
    expect(evaluateHawkingEvaporation(1e12).temperatureK).toBeGreaterThan(0);
    const earthEsi = evaluateEarthSimilarityIndex(1.0, 1.0, 1.0, 288);
    expect(earthEsi.esiGlobal).toBeCloseTo(1.0, 2);
    expect(evaluateDrakeEquation({ rStar: 3, fp: 0.9, ne: 0.4, fl: 0.5, fi: 0.2, fc: 0.2, lYears: 10000 }).nCivilizations).toBeGreaterThan(0);

    const cam = CameraManager.getInstance();
    cam.setCamera(new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 80000));
    ModeOrchestrator.getInstance().enterCosmicLab('next_gen_astrophysics');
    expect(useAppStore.getState().activeCosmicLab).toBe('next_gen_astrophysics');
  });

  it('O22, F71-F82: migrates legacy localStorage, enforces Workshop/Sanctuary caps, records 10 games & F77 TargetHUD bridge', () => {
    // Backwards-compatible migration from pre-Wave-11 localStorage payload
    localStorage.setItem(
      SPACE_GAMES_STORAGE_KEY,
      JSON.stringify({
        survivorBestScore: 420,
        survivorBestWave: 5,
        sanctuaryLotus: 7,
        cosmicShards: 12,
        odysseyBestTime: { mars: 19.4 },
      })
    );
    const migrated = useAppStore.getState().loadSpaceGamesProgress();
    expect(migrated.survivorBestScore).toBe(420);
    expect(migrated.rescueBestSector).toBe(1);
    expect(migrated.sanctuaryUnlockedItems).toEqual([]);
    expect(migrated.odysseyBestTime.moon).toBeNull();
    expect(migrated.racingBestLap.mars_valles).toBeNull();
    expect(migrated.survivorUpgrades).toEqual({ hull: 1, plasma: 1, magnet: 1 });

    // Record results across new & expanded games
    useAppStore.getState().recordGameResult('starship_fleet', { wave: 4, score: 880, shardsEarned: 2 });
    useAppStore.getState().recordGameResult('orbital_racing', { track: 'mars_valles', lapTimeSec: 23.45, rank: 'S' });
    useAppStore.getState().recordGameResult('mars_colony', { sol: 6, population: 34 });
    useAppStore.getState().recordGameResult('zero_g_rescue', { score: 900, sector: 3, creditsEarned: 150 });
    useAppStore.getState().recordGameResult('astro_survivor', { score: 600, wave: 6, creditsEarned: 180 });

    const gp = useAppStore.getState().gameProgress;
    expect(gp.fleetBestWave).toBe(4);
    expect(gp.racingBestLap.mars_valles).toBeCloseTo(23.45, 2);
    expect(gp.racingBestRank.mars_valles).toBe('S');
    expect(gp.colonyBestSol).toBe(6);
    expect(gp.colonyBestPopulation).toBe(34);
    expect(gp.rescueBestSector).toBe(3);
    expect(gp.cosmicShards).toBe(14);

    // Workshop upgrade positive + negative (bad key / insufficient credits)
    const cost = getWorkshopUpgradeCost(1);
    expect(useAppStore.getState().purchaseWorkshopUpgrade('survivor', 'hull')).toBe(true);
    expect(useAppStore.getState().gameProgress.survivorCredits).toBe(180 - cost);
    expect(useAppStore.getState().purchaseWorkshopUpgrade('survivor', 'invalid_key')).toBe(false);
    expect(useAppStore.getState().purchaseWorkshopUpgrade('bastion', 'core')).toBe(false);

    // Sanctuary Lotus shop positive + negative (duplicate / insufficient lotus)
    expect(useAppStore.getState().purchaseSanctuaryLotusItem('lantern_gold', 2)).toBe(true);
    expect(useAppStore.getState().gameProgress.sanctuaryLotus).toBe(5);
    expect(useAppStore.getState().purchaseSanctuaryLotusItem('lantern_gold', 2)).toBe(false);
    expect(useAppStore.getState().purchaseSanctuaryLotusItem('bell_jade', 99)).toBe(false);

    // 50 achievements + shard rewards + F77 TargetHUD bridge
    expect(SPACE_ACHIEVEMENTS).toHaveLength(50);
    const ach = evaluateSpaceAchievements(useAppStore.getState().gameProgress);
    expect(ach.total).toBe(50);
    expect(ach.unlockedCount).toBeGreaterThanOrEqual(4);
    expect(calculateRunShardReward('starship_fleet', { wave: 4 })).toBe(2);

    const targetSrc = readRepoFile('src/ui/SolarSystem/TargetHud/TargetMissionsAndLabsTab.tsx');
    expect(targetSrc).toContain('target-bridge-mars-colony');
    expect(targetSrc).toContain('target-bridge-game-');
  });

  it('F83-F95: checks WebXR tabletop scaling, Harmonices scales, TARS NLP, Almanac/Quiz, Night-Vision, PWA & clean EN locales', () => {
    const xr = WebXRManager.getInstance();
    xr.setTabletopScale(99);
    expect(xr.getTabletopScale()).toBe(MAX_AR_TABLETOP_SCALE);
    xr.setTabletopScale(0.0001);
    expect(xr.getTabletopScale()).toBe(MIN_AR_TABLETOP_SCALE);

    useAppStore.getState().setHarmonicesScale('lydian');
    expect(HarmonicesMundiSynth.getInstance().getScale()).toBe('lydian');
    useAppStore.getState().setHarmonicesScale('pentatonic');

    const weightRes = AstroCopilot.getInstance().evaluateInput('weight on mars 70 kg', { speak: false, language: 'en' });
    expect(weightRes.intent).toBe('weight');
    expect(weightRes.reply).toContain('Mars');

    const cmpRes = AstroCopilot.getInstance().evaluateInput('compare earth and jupiter', { speak: false, language: 'en' });
    expect(cmpRes.intent).toBe('compare');
    expect(cmpRes.action?.payload).toBe('earth,jupiter');

    expect(ALMANAC_EVENTS_2020_2050.length).toBeGreaterThanOrEqual(15);
    const eclipses = getAlmanacEvents({ category: 'solar_eclipse' });
    expect(eclipses.length).toBeGreaterThanOrEqual(2);
    jumpClockToAlmanacEvent(eclipses[0]);
    expect(Number.isFinite(SimulationClock.getInstance().simulationTime)).toBe(true);

    const quizQ = ASTRO_QUIZ_BANK[0];
    expect(evaluateQuizCanvasSelection(quizQ, quizQ.targetBodyId)).toBe('correct');
    expect(evaluateQuizCanvasSelection(quizQ, quizQ.targetBodyId === 'mars' ? 'venus' : 'mars')).toBe('wrong');

    const passport = recordPassportDiscovery('body', 'saturn');
    expect(passport.discoveredBodies).toContain('saturn');

    applyNightVisionTheme(true);
    expect(document.documentElement.classList.contains('night-vision-red')).toBe(true);
    applyNightVisionTheme(false);
    expect(document.documentElement.classList.contains('night-vision-red')).toBe(false);

    // PWA files
    expect(fs.existsSync(path.join(ROOT, 'public/manifest.webmanifest'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'public/sw.js'))).toBe(true);
    const manifest = JSON.parse(readRepoFile('public/manifest.webmanifest')) as { name: string; display: string };
    expect(manifest.display).toBe('standalone');
    expect(readRepoFile('index.html')).toContain('manifest.webmanifest');

    // Zero Vietnamese diacritics inside cosmic: and games: blocks of en.ts
    const enSrc = readRepoFile('src/i18n/locales/en.ts');
    const cosmicMatch = enSrc.match(/cosmic:\s*\{([\s\S]*?)\n\s*\},\s*\n\s*games:/);
    const gamesMatch = enSrc.match(/games:\s*\{([\s\S]*?)\n\s*\}\s*\n\};/);
    expect(cosmicMatch).not.toBeNull();
    expect(gamesMatch).not.toBeNull();
    const viRegex = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
    expect(cosmicMatch![1]).not.toMatch(viRegex);
    expect(gamesMatch![1]).not.toMatch(viRegex);

    // Zero dynamic <pointLight> / <spotLight> in all new Waves 11-26 3D scenes
    for (const scenePath of [
      'src/entities/Planet/ActiveTargetReticle.tsx',
      'src/entities/Asteroids/TrojanKuiperLayer.tsx',
      'src/entities/Phenomena/PlanetaryMagnetospheresOverlay.tsx',
      'src/entities/Spacecraft/HistoricProbesLayer.tsx',
      'src/scenes/Surfaces/ExtendedSurfacesScene.tsx',
      'src/scenes/CosmicLabs/CosmologyAndAstrophysics/NextGenAstrophysicsScene.tsx',
      'src/scenes/SpaceGames/StarshipFleetScene.tsx',
      'src/scenes/SpaceGames/OrbitalRacingScene.tsx',
      'src/scenes/SpaceGames/MarsColonyScene.tsx',
    ]) {
      const src = readRepoFile(scenePath);
      expect(src, `${scenePath} must not allocate pointLight`).not.toContain('<pointLight');
      expect(src, `${scenePath} must not allocate spotLight`).not.toContain('<spotLight');
    }
  });
});
