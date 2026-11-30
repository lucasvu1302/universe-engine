import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as THREE from 'three';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { CONSTELLATION_SPECS } from '@/data/starCatalog';
import { CameraManager } from '@/engine/camera/CameraManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useAppStore } from '@/stores/useAppStore';
import { REPO_ROOT as ROOT, readRepoFile } from '@/tests/helpers/repoPaths';

describe('Wave 10: Complete Cosmic & UI Observation Suite (#2–#7)', () => {
  it('R1: computes monotonic 1c AU-to-visual mapping, photon pulse tracking, and 3-station 70m DSN X-band link budget', async () => {
    const filePath = 'src/simulation/cosmic/LightSpeedDsnPhysics.ts';
    expect(fs.existsSync(path.join(ROOT, filePath))).toBe(true);

    const modId = '@/simulation/cosmic/LightSpeedDsnPhysics';
    const mod = await import(/* @vite-ignore */ modId);

    expect(mod.DSN_COMPLEXES.map((s: { id: string }) => s.id)).toEqual([
      'goldstone',
      'madrid',
      'canberra',
    ]);

    const rZero = mod.auToVisualRadius(0);
    const rEarth = mod.auToVisualRadius(1.0);
    const rMars = mod.auToVisualRadius(1.524);
    const rNeptune = mod.auToVisualRadius(30.07);
    expect(rZero).toBe(0);
    expect(rEarth).toBeCloseTo(CELESTIAL_BODIES.earth.visualDistance, 3);
    expect(rMars).toBeGreaterThan(rEarth);
    expect(rNeptune).toBeGreaterThan(rMars);

    const pulse1AU = mod.evaluateLightPulse(499.00478, 1.0);
    expect(pulse1AU.waveAU).toBeCloseTo(1.0, 2);
    expect(pulse1AU.visualRadius).toBeCloseTo(CELESTIAL_BODIES.earth.visualDistance, 1);

    const linkMars = mod.evaluateDsnLinkBudget(1.52, 0.4, 0.2);
    const linkNeptune = mod.evaluateDsnLinkBudget(30.0, 0.4, 0.2);
    expect(linkMars.stations.some((s: { elevationDeg: number }) => s.elevationDeg > 0)).toBe(true);
    expect(linkMars.rtltSec).toBeCloseTo(linkMars.owltSec * 2, 3);
    expect(Number.isFinite(linkMars.rxPowerDbm)).toBe(true);
    expect(linkNeptune.rxPowerDbm).toBeLessThan(linkMars.rxPowerDbm);
    expect(linkNeptune.downlinkKbps).toBeLessThan(linkMars.downlinkKbps);

    // Zero top-level THREE.Vector3 allocations
    const src = readRepoFile(filePath);
    expect(src.split('\n').filter((l) => /^const\s+\w+\s*=\s*new THREE\.Vector3/.test(l.trim()))).toHaveLength(0);
  });

  it('R2: supports Multi-Spectral single/split/loupe state clamping, single-pass gl_FragCoord comparator, and mini target card inside MultiSpectralHUD', () => {
    const comparatorPath = 'src/ui/SolarSystem/MultiSpectralComparatorLayer.tsx';
    expect(fs.existsSync(path.join(ROOT, comparatorPath))).toBe(true);

    const orch = ModeOrchestrator.getInstance();
    orch.exitAllModes();
    orch.toggleScienceMode(true, 'xray');

    const st = useAppStore.getState() as unknown as Record<string, unknown>;
    expect(st.spectralCompareMode).toBe('single');
    expect(st.secondarySpectralBand).toBeDefined();

    (st.setSpectralCompareMode as (m: string) => void)('split');
    (st.setSecondarySpectralBand as (b: string) => void)('infrared');
    (st.setSpectralSplitRatio as (r: number) => void)(0.7);
    expect((useAppStore.getState() as unknown as { spectralSplitRatio: number }).spectralSplitRatio).toBeCloseTo(0.7, 3);

    // Clamp bounds [0.1, 0.9]
    (st.setSpectralSplitRatio as (r: number) => void)(1.5);
    expect((useAppStore.getState() as unknown as { spectralSplitRatio: number }).spectralSplitRatio).toBe(0.9);
    (st.setSpectralSplitRatio as (r: number) => void)(-0.4);
    expect((useAppStore.getState() as unknown as { spectralSplitRatio: number }).spectralSplitRatio).toBe(0.1);

    const hudSrc = readRepoFile('src/ui/CosmicLabs/MultiSpectralHUD.tsx');
    const overlaySrc = readRepoFile('src/entities/Phenomena/MultiSpectralOverlay.tsx');
    expect(hudSrc).toContain('spectral-target-mini-card');
    expect(overlaySrc).toContain('gl_FragCoord');
    orch.exitAllModes();
  });

  it('R3: computes Porkchop delta-v grids, solves elliptic/hyperbolic Oumuamua & Borisov orbits, and caps injected bodies at 5', async () => {
    const physicsPath = 'src/engine/ephemeris/PorkchopKeplerPhysics.ts';
    expect(fs.existsSync(path.join(ROOT, physicsPath))).toBe(true);

    const modId = '@/engine/ephemeris/PorkchopKeplerPhysics';
    const mod = await import(/* @vite-ignore */ modId);

    const grid = mod.computePorkchopGrid('mars', 0, 24);
    expect(grid.cells.length).toBe(24 * 24);
    expect(grid.minDeltaVKms).toBeGreaterThan(2.0);
    expect(grid.minDeltaVKms).toBeLessThan(15.0);
    expect(grid.optimalDepOffsetDays).toBeGreaterThanOrEqual(0);
    expect(grid.optimalDepOffsetDays).toBeLessThanOrEqual(780);

    const oumuamua = mod.INTERSTELLAR_PRESETS.find((p: { id: string }) => p.id === 'oumuamua_1i');
    const borisov = mod.INTERSTELLAR_PRESETS.find((p: { id: string }) => p.id === 'borisov_2i');
    expect(oumuamua?.perihelionAU).toBeCloseTo(0.256, 3);
    expect(oumuamua?.eccentricity).toBeCloseTo(1.201, 3);
    expect(borisov?.perihelionAU).toBeCloseTo(2.007, 3);
    expect(borisov?.eccentricity).toBeCloseTo(3.357, 3);

    // Perihelion M = 0 cuts exact perihelion radius q
    const oumPeri = mod.solveGeneralKeplerPosition(oumuamua, 0);
    const oumWing = mod.solveGeneralKeplerPosition(oumuamua, 2.2);
    const ellipPos = mod.solveGeneralKeplerPosition(
      { perihelionAU: 0.8, eccentricity: 0.25, inclinationDeg: 10, ascendingNodeDeg: 20, argPerihelionDeg: 30 },
      1.1
    );
    expect(oumPeri.rAU).toBeCloseTo(0.256, 2);
    expect(oumWing.rAU).toBeGreaterThan(1.0);
    expect(Number.isFinite(ellipPos.xAU) && Number.isFinite(oumWing.zAU)).toBe(true);

    // Store enforces 5-body cap (6th ignored)
    const st = useAppStore.getState() as unknown as {
      injectedOrbits: unknown[];
      clearInjectedOrbits: () => void;
      injectCustomOrbit: (item: unknown) => boolean;
    };
    st.clearInjectedOrbits();
    for (let i = 0; i < 6; i++) {
      const ok = st.injectCustomOrbit({
        ...oumuamua,
        instanceId: `obj-${i}`,
      });
      expect(ok).toBe(i < 5);
    }
    expect((useAppStore.getState() as unknown as { injectedOrbits: unknown[] }).injectedOrbits).toHaveLength(5);
    st.clearInjectedOrbits();
  });

  it('R4: adds distancePc to all 24 constellations, shifts 3D star positions across 0..250 pc, and computes annual parallax mas', async () => {
    expect(CONSTELLATION_SPECS).toHaveLength(24);
    for (const spec of CONSTELLATION_SPECS) {
      for (const s of spec.featuredStars) {
        expect(typeof s.distancePc).toBe('number');
        expect((s.distancePc ?? 0)).toBeGreaterThan(0);
      }
    }

    const physicsPath = 'src/simulation/cosmic/StellarParallaxPhysics.ts';
    expect(fs.existsSync(path.join(ROOT, physicsPath))).toBe(true);

    const modId = '@/simulation/cosmic/StellarParallaxPhysics';
    const mod = await import(/* @vite-ignore */ modId);

    const earthView = mod.computeConstellation3DPositions('constellation_orion', 0, 0, 'sqrt');
    const shiftedView = mod.computeConstellation3DPositions('constellation_orion', 120, 0, 'sqrt');
    expect(earthView.stars.length).toBeGreaterThanOrEqual(7);
    expect(earthView.segments.length).toBeGreaterThanOrEqual(8);

    // Annual parallax check p = 1000 / d_pc
    for (const star of earthView.stars) {
      expect(star.parallaxMas).toBeCloseTo(1000 / star.distancePc, 1);
    }

    // Moving observer laterally to 120 pc shifts apparent angular direction
    const dot =
      earthView.stars[0].dirX * shiftedView.stars[0].dirX +
      earthView.stars[0].dirY * shiftedView.stars[0].dirY +
      earthView.stars[0].dirZ * shiftedView.stars[0].dirZ;
    expect(dot).toBeLessThan(0.999);

    const cam = CameraManager.getInstance();
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 80000);
    cam.setCamera(camera);
    ModeOrchestrator.getInstance().enterCosmicLab('stellar_parallax_3d' as never);
    expect(cam.spherical.radius).toBeGreaterThanOrEqual(5);
    expect(cam.spherical.radius).toBeLessThanOrEqual(95);
    ModeOrchestrator.getInstance().exitCosmicLab();
  });

  it('R5 & INV1: round-trips CosmosSharePayloadV1 #cosmos=v1. hashes and rejects malformed/oversized/XSS strings safely', async () => {
    const codecPath = 'src/engine/share/CosmosUrlCodec.ts';
    expect(fs.existsSync(path.join(ROOT, codecPath))).toBe(true);

    const modId = '@/engine/share/CosmosUrlCodec';
    const mod = await import(/* @vite-ignore */ modId);

    const samplePayload = {
      v: 1 as const,
      lab: 'laniakea_cosmic_web' as const,
      targetId: 'mars',
      simTime: 42.5,
      timeScale: 10,
      band: 'xray' as const,
      camPos: [10, 20, 30] as [number, number, number],
      camTgt: [0, 0, 0] as [number, number, number],
      stops: [
        { targetId: 'earth', lab: 'none' as const, simTime: 0, dwellSec: 5, captionVi: 'Trái Đất', captionEn: 'Earth' },
        { targetId: 'mars', lab: 'none' as const, simTime: 10, dwellSec: 6, captionVi: 'Sao Hỏa', captionEn: 'Mars' },
        { targetId: null, lab: 'stellar_parallax_3d' as const, simTime: 10, dwellSec: 8, captionVi: 'Lạp Hộ <script>alert(1)</script>', captionEn: 'Orion' },
      ],
    };

    const hash = mod.encodeCosmosHash(samplePayload);
    expect(hash.startsWith('#cosmos=v1.')).toBe(true);
    expect(hash.length).toBeLessThanOrEqual(4096);

    const decoded = mod.decodeCosmosHash(hash);
    expect(decoded).not.toBeNull();
    expect(decoded.lab).toBe('laniakea_cosmic_web');
    expect(decoded.targetId).toBe('mars');
    expect(decoded.simTime).toBeCloseTo(42.5, 2);
    expect(decoded.stops).toHaveLength(3);
    expect(decoded.stops[2].captionVi).not.toContain('<');
    expect(decoded.stops[2].captionVi).not.toContain('>');

    // R5.b (neg) rejections
    expect(mod.decodeCosmosHash('')).toBeNull();
    expect(mod.decodeCosmosHash('#foo=bar')).toBeNull();
    expect(mod.decodeCosmosHash('#cosmos=v99.eyJ2Ijo5OX0')).toBeNull();
    expect(mod.decodeCosmosHash('#cosmos=v1.%%%not-base64%%%')).toBeNull();
    expect(mod.decodeCosmosHash(`#cosmos=v1.${'A'.repeat(4100)}`)).toBeNull();
  });

  it('R6: evaluates all 5 sonification sources and 32 spectral bins even when muted, with clean EN cosmic locale and UI mounting', async () => {
    const enginePath = 'src/simulation/cosmic/DataSonificationEngine.ts';
    expect(fs.existsSync(path.join(ROOT, enginePath))).toBe(true);

    const modId = '@/simulation/cosmic/DataSonificationEngine';
    const mod = await import(/* @vite-ignore */ modId);

    const sources = [
      'saturn_rings',
      'trappist_transit',
      'crab_pulsar_30hz',
      'gw170817_chirp',
      'frb_dispersion',
    ] as const;

    useAppStore.setState({ soundEnabled: false });
    for (const srcId of sources) {
      const step = mod.evaluateSonificationStep(srcId, 0.5);
      expect(Number.isFinite(step.primaryFreqHz) && step.primaryFreqHz > 0).toBe(true);
      expect(step.stereoPan).toBeGreaterThanOrEqual(-1);
      expect(step.stereoPan).toBeLessThanOrEqual(1);
      expect(step.spectralBins32).toHaveLength(32);
      for (const b of step.spectralBins32) {
        expect(Number.isFinite(b) && b >= 0).toBe(true);
      }
    }

    // Muted AudioContext synth trigger must not throw
    expect(() => mod.DataSonificationSynth.getInstance().playStep('gw170817_chirp', 0.8)).not.toThrow();

    const requiredFiles = [
      'src/entities/Phenomena/LightSpeedWavefrontOverlay.tsx',
      'src/ui/SolarSystem/LightSpeedDsnHUD.tsx',
      'src/ui/SolarSystem/MultiSpectralComparatorLayer.tsx',
      'src/entities/Orbits/InterstellarInjectorOverlay.tsx',
      'src/scenes/CosmicLabs/CosmologyAndAstrophysics/StellarParallaxScene.tsx',
      'src/ui/CosmicLabs/StellarParallaxHUD.tsx',
      'src/ui/Modals/AstroStoryStudioModal.tsx',
      'src/ui/SolarSystem/DataSonificationHUD.tsx',
    ];
    for (const rel of requiredFiles) {
      expect(fs.existsSync(path.join(ROOT, rel))).toBe(true);
    }

    // Scope EN Vietnamese-leak check strictly to cosmic: block
    const enSrc = readRepoFile('src/i18n/locales/en.ts');
    const cosmicMatch = enSrc.match(/cosmic:\s*\{([\s\S]*?)\n\s*\},\s*\n\s*games:/);
    expect(cosmicMatch).not.toBeNull();
    const cosmicEnBlock = cosmicMatch?.[1] ?? '';
    expect(cosmicEnBlock).toContain('lightSpeedDsnTitle');
    expect(cosmicEnBlock).toContain('stellarParallaxTitle');
    expect(cosmicEnBlock).toContain('storyStudioTitle');
    expect(cosmicEnBlock).toContain('sonificationTitle');
    expect(cosmicEnBlock).not.toMatch(/[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i);

    // Regression checks for review findings F1–F5:
    // F1: custom story tour preserves activeTour & customTourActive across Cosmic Lab stops
    const orch = ModeOrchestrator.getInstance();
    orch.exitAllModes();
    useAppStore.getState().setCustomTourStops([
      { targetId: null, lab: 'stellar_parallax_3d', simTime: 0, dwellSec: 4, captionVi: 'Orion 3D', captionEn: 'Orion 3D' },
    ]);
    useAppStore.getState().startCustomTour();
    orch.enterCosmicLab('stellar_parallax_3d', { preserveTour: true });
    expect(useAppStore.getState().activeTour).toBe(true);
    expect(useAppStore.getState().customTourActive).toBe(true);
    orch.exitAllModes();

    // F3: TargetHUD preserves full constellation_ prefix when launching parallax
    const targetHudSrc = readRepoFile('src/ui/SolarSystem/TargetHUD.tsx');
    expect(targetHudSrc).toContain("activeId.startsWith('constellation_')");

    // F4: AstroStoryStudioModal updates URL via replaceState to avoid closing modal via hashchange
    const modalSrc = readRepoFile('src/ui/Modals/AstroStoryStudioModal.tsx');
    expect(modalSrc).toContain('history?.replaceState');

    // F2 & F5: zero per-frame new THREE.Vector3 inside LightSpeedWavefrontOverlay & InterstellarInjectorOverlay
    const wavefrontSrc = readRepoFile('src/entities/Phenomena/LightSpeedWavefrontOverlay.tsx');
    const injectorSrc = readRepoFile('src/entities/Orbits/InterstellarInjectorOverlay.tsx');
    const wfFrame = wavefrontSrc.slice(wavefrontSrc.indexOf('useFrame('));
    const injFrame = injectorSrc.slice(injectorSrc.indexOf('useFrame('));
    expect(wfFrame).not.toContain('new THREE.Vector3');
    expect(injFrame).not.toContain('new THREE.Vector3');
  });
});
