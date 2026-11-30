import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as THREE from 'three';
import { CameraManager } from '@/engine/camera/CameraManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useAppStore } from '@/stores/useAppStore';
import { REPO_ROOT as ROOT, readRepoFile } from '@/tests/helpers/repoPaths';

describe('Wave 9: 3D Extragalactic Laniakea Flow, Cosmic Web & Planck CMB Horizon', () => {
  it('R1.a/R1.b/R3.a: evaluates flat LCDM cosmology, 14 cosmic landmarks, Laniakea flow field, CMB power spectrum, and clamps invalid inputs', async () => {
    const physicsPath = 'src/simulation/cosmic/CosmologyLabPhysics.ts';
    expect(fs.existsSync(path.join(ROOT, physicsPath))).toBe(true);

    const modId = '@/simulation/cosmic/CosmologyLabPhysics';
    const mod = await import(/* @vite-ignore */ modId);

    expect(mod.EXTRAGALACTIC_TIERS).toEqual([
      'local_group',
      'laniakea_flow',
      'cosmic_web_bao',
      'cmb_horizon',
    ]);
    expect(mod.COSMIC_STRUCTURE_CATALOG.length).toBeGreaterThanOrEqual(14);

    const ids = mod.COSMIC_STRUCTURE_CATALOG.map((n: { id: string }) => n.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'milky_way',
        'andromeda_m31',
        'great_attractor',
        'dipole_repeller',
        'bootes_void',
        'sloan_great_wall',
        'shapley_attractor',
        'cmb_last_scattering',
      ])
    );

    const andromeda = mod.COSMIC_STRUCTURE_CATALOG.find((n: { id: string }) => n.id === 'andromeda_m31');
    expect(andromeda.peculiarVelocityKms).toBe(-110);

    // R1.a: Planck CMB at z = 1089, H0 = 67.4
    const cmbState = mod.evaluateCosmologyRedshift(1089, 67.4);
    expect(cmbState.cmbTemperatureAtZK).toBeGreaterThan(2960);
    expect(cmbState.lookbackTimeGyr).toBeGreaterThanOrEqual(13.5);
    expect(cmbState.lookbackTimeGyr).toBeLessThanOrEqual(14.0);
    expect(cmbState.comovingDistanceGly).toBeGreaterThan(44);
    expect(cmbState.comovingDiameterMeters).toBeGreaterThan(8.0e26);
    expect(cmbState.recessionSpeedFractionC).toBeGreaterThan(3.0);

    // R3.a: Hubble Tension H0 = 73.0 shrinks comoving distance & lookback time relative to 67.4
    const planckZ2 = mod.evaluateCosmologyRedshift(2.0, 67.4);
    const shoesZ2 = mod.evaluateCosmologyRedshift(2.0, 73.0);
    expect(shoesZ2.comovingDistanceGly).toBeLessThan(planckZ2.comovingDistanceGly);
    expect(shoesZ2.lookbackTimeGyr).toBeLessThan(planckZ2.lookbackTimeGyr);

    // R1.b (neg): negative / NaN / Infinity inputs clamp safely without NaN/Inf
    const negRes = mod.evaluateCosmologyRedshift(-5, Number.NaN);
    const infRes = mod.evaluateCosmologyRedshift(Number.POSITIVE_INFINITY, 67.4);
    const nanCmb = mod.evaluateCmbPowerSpectrum(Number.NaN);
    const nanFlow = mod.evaluateLaniakeaVelocityField([Number.NaN, 0, 0]);
    for (const val of [
      negRes.redshiftZ,
      negRes.comovingDistanceGly,
      negRes.lookbackTimeGyr,
      negRes.cmbTemperatureAtZK,
      infRes.redshiftZ,
      infRes.comovingDiameterMeters,
      nanCmb.multipoleL,
      nanCmb.powerMicroK2,
      nanFlow.vx,
      nanFlow.vy,
      nanFlow.vz,
      nanFlow.speedKms,
    ]) {
      expect(Number.isFinite(val)).toBe(true);
    }
    expect(negRes.redshiftZ).toBe(0);
    expect(infRes.redshiftZ).toBe(1089);

    // 1st CMB acoustic peak at l = 220 dominates Sachs-Wolfe plateau and Silk damping tail
    const lowL = mod.evaluateCmbPowerSpectrum(30);
    const peak1 = mod.evaluateCmbPowerSpectrum(220);
    const tailL = mod.evaluateCmbPowerSpectrum(1400);
    expect(peak1.powerMicroK2).toBeGreaterThan(lowL.powerMicroK2);
    expect(peak1.powerMicroK2).toBeGreaterThan(tailL.powerMicroK2);

    // Laniakea flow field at origin moves toward Great Attractor (+x, -z)
    const originFlow = mod.evaluateLaniakeaVelocityField([0, 0, 0]);
    expect(originFlow.vx).toBeGreaterThan(0);
    expect(originFlow.vz).toBeLessThan(0);
    expect(originFlow.speedKms).toBeGreaterThan(400);

    // TDZ safety: zero top-level THREE.Vector3 allocations in CosmologyLabPhysics.ts
    const source = readRepoFile(physicsPath);
    const topLevelNewVec = source
      .split('\n')
      .filter((l) => /^const\s+\w+\s*=\s*new THREE\.Vector3/.test(l.trim()));
    expect(topLevelNewVec).toHaveLength(0);
  });

  it('R2.a/R4.a/U1: enters laniakea_cosmic_web, keeps camera spherical radius within [5, 95] across all 4 tiers, and cleanly exits', () => {
    const cam = CameraManager.getInstance();
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 80000);
    camera.position.set(110, 35, 95);
    cam.setCamera(camera);

    const orch = ModeOrchestrator.getInstance();
    orch.exitAllModes();
    orch.toggleScienceMode(true, 'xray');
    useAppStore.setState({ scaleExplorer: true });

    orch.enterCosmicLab('laniakea_cosmic_web' as never);
    const st = useAppStore.getState();
    expect(st.activeCosmicLab).toBe('laniakea_cosmic_web');
    expect(st.scienceMode).toBe(false);
    expect(st.scaleExplorer).toBe(false);
    expect(cam.spherical.radius).toBeGreaterThanOrEqual(5.0);
    expect(cam.spherical.radius).toBeLessThanOrEqual(95.0);

    const tiers = ['local_group', 'laniakea_flow', 'cosmic_web_bao', 'cmb_horizon'] as const;
    const radii: number[] = [];
    for (const tier of tiers) {
      cam.setCosmicLabSubView('laniakea_cosmic_web' as never, tier);
      radii.push(cam.spherical.radius);
      expect(cam.spherical.radius).toBeGreaterThanOrEqual(5.0);
      expect(cam.spherical.radius).toBeLessThanOrEqual(95.0);
    }
    expect(radii[0]).toBeLessThan(radii[1]);
    expect(radii[1]).toBeLessThan(radii[2]);
    expect(radii[2]).toBeLessThan(radii[3]);

    useAppStore.getState().setLaniakeaScaleTier('cmb_horizon');
    expect(useAppStore.getState().laniakeaSelectedNodeId).toBe('cmb_last_scattering');

    orch.exitCosmicLab();
    expect(useAppStore.getState().activeCosmicLab).toBe('none');
    expect(useAppStore.getState().laniakeaScaleTier).toBe('laniakea_flow');
    expect(useAppStore.getState().laniakeaSelectedNodeId).toBe('great_attractor');
  });

  it('R2/R4/R5.a: exposes 10 ScaleExplorer steps to 10^26 m, mounts Wave 9 scene/HUD/navigation, and keeps English cosmic labels free of Vietnamese leaks', async () => {
    const requiredFiles = [
      'src/simulation/cosmic/CosmologyLabPhysics.ts',
      'src/scenes/CosmicLabs/CosmologyAndAstrophysics/LaniakeaCosmicWebScene.tsx',
      'src/ui/CosmicLabs/LaniakeaCosmicWebHUD.tsx',
    ];
    for (const rel of requiredFiles) {
      expect(fs.existsSync(path.join(ROOT, rel))).toBe(true);
    }

    const scaleMod = await import('@/ui/Core/ScaleExplorer');
    expect((scaleMod as { SCALE_STEPS?: unknown[] }).SCALE_STEPS).toHaveLength(10);
    const step10 = (scaleMod as { SCALE_STEPS: Array<{ distanceTextEn: string; extragalacticTier?: string }> }).SCALE_STEPS[9];
    expect(step10.distanceTextEn).toMatch(/93|10²⁶/);
    expect(step10.extragalacticTier).toBe('cmb_horizon');

    const megaHubSrc = readRepoFile('src/ui/Core/ObservatoryMegaHub.tsx');
    const appSrc = readRepoFile('src/App.tsx');
    const labRegSrc = readRepoFile('src/scenes/CosmicLabs/cosmicLabRegistry.ts');
    const paletteSrc = readRepoFile('src/ui/Core/CommandPalette.tsx');
    expect(megaHubSrc).toContain('nav-laniakea-cosmic-web');
    expect(appSrc).toContain('galaxy-zoom-laniakea-btn');
    expect(appSrc).toContain('getCosmicLabEntry');
    expect(labRegSrc).toContain('LaniakeaCosmicWebScene');
    expect(paletteSrc).toContain('laniakea_cosmic_web');

    const viSrc = readRepoFile('src/i18n/locales/vi.ts');
    const enSrc = readRepoFile('src/i18n/locales/en.ts');
    expect(viSrc).toContain('laniakeaTitle');
    expect(enSrc).toContain('laniakeaTitle');

    // Scope EN Vietnamese-leak check strictly to cosmic: block (voice tips in en.ts intentionally show bilingual phrases)
    const cosmicMatch = enSrc.match(/cosmic:\s*\{([\s\S]*?)\n\s*\},\s*\n\s*games:/);
    expect(cosmicMatch).not.toBeNull();
    const cosmicEnBlock = cosmicMatch?.[1] ?? '';
    expect(cosmicEnBlock).toContain('laniakeaTitle');
    expect(cosmicEnBlock).not.toMatch(/[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i);

    const e2eSrc = readRepoFile('e2e/universe.spec.ts');
    expect(e2eSrc).toContain('Wave 9');
  });
});
