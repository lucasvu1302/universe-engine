import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as THREE from 'three';
import { REPO_ROOT as ROOT, readRepoFile } from '@/tests/helpers/repoPaths';

describe('Wave 5: Realistic 3D Humanoid Avatar & Starlight Sanctuary 3D Game (SPEC-UNIV-2026-11-27-003)', () => {
  it('R1.a/R1.b: builds multi-jointed realistic 3D human & companion pet rigs with zero dynamic lights and clean disposal', async () => {
    const mod = await import('@/scenes/SpaceGames/shared/CharacterModels');
    expect(typeof (mod as Record<string, unknown>).buildRealisticHumanRig).toBe('function');
    expect(typeof (mod as Record<string, unknown>).animateSanctuaryHumanPose).toBe('function');
    expect(typeof (mod as Record<string, unknown>).buildCompanionPetRig).toBe('function');

    const buildHuman = (mod as Record<string, (...args: unknown[]) => unknown>).buildRealisticHumanRig;
    const animatePose = (mod as Record<string, (...args: unknown[]) => void>).animateSanctuaryHumanPose;
    const buildPet = (mod as Record<string, (...args: unknown[]) => unknown>).buildCompanionPetRig;

    const rig = buildHuman({
      outfit: 'lotus_tunic',
      hair: 'topknot_zen',
      hasIncense: true,
    }) as {
      root: THREE.Group;
      torso?: THREE.Object3D;
      leftArm?: THREE.Object3D;
      leftForearm?: THREE.Object3D;
      leftLeg?: THREE.Object3D;
      leftShin?: THREE.Object3D;
    };

    expect(rig.root).toBeInstanceOf(THREE.Group);
    expect(rig.torso).toBeInstanceOf(THREE.Object3D);
    expect(rig.leftForearm).toBeInstanceOf(THREE.Object3D);
    expect(rig.leftShin).toBeInstanceOf(THREE.Object3D);

    // Zero dynamic PointLight or SpotLight allowed
    let hasDynamicLight = false;
    rig.root.traverse((obj) => {
      if (obj instanceof THREE.PointLight || obj instanceof THREE.SpotLight) {
        hasDynamicLight = true;
      }
    });
    expect(hasDynamicLight).toBe(false);

    // R1.b (neg) invalid hair & outfit fallback safely
    const fallbackRig = buildHuman({ outfit: 'unknown_outfit', hair: 'invalid_hair' }) as {
      root: THREE.Group;
    };
    expect(fallbackRig.root).toBeInstanceOf(THREE.Group);

    animatePose(rig, 1.25, 0.8, 'bow');
    expect(rig.torso!.rotation.x).toBeGreaterThan(0.2);

    const pet = buildPet('lotus_spirit') as { root: THREE.Group };
    expect(pet.root).toBeInstanceOf(THREE.Group);

    mod.disposeObjectTree(rig.root);
    mod.disposeObjectTree(fallbackRig.root);
    mod.disposeObjectTree(pet.root);
  });

  it('R2.a/R2.b: starlightSanctuaryEngine runs 6 zones, 6 NPC visitors, ritual rewards, oracle slips, and safe out-of-range guard', async () => {
    const engineRel = 'src/scenes/SpaceGames/engines/starlightSanctuaryEngine.ts';
    expect(fs.existsSync(path.join(ROOT, engineRel))).toBe(true);

    const modId = '@/scenes/SpaceGames/engines/starlightSanctuaryEngine';
    const eng = await import(/* @vite-ignore */ modId);

    expect(eng.SANCTUARY_ZONES).toHaveLength(6);
    expect(eng.ORACLE_SLIPS.length).toBeGreaterThanOrEqual(8);
    expect(eng.DAILY_PRACTICE_QUESTS.length).toBeGreaterThanOrEqual(4);

    const state = eng.createStarlightSanctuaryState();
    expect(state.npcVisitors).toHaveLength(6);

    // Move player next to grand_altar (z = -18) and offer incense
    state.playerX = 0;
    state.playerZ = -17.5;
    eng.stepStarlightSanctuary(state, { moveX: 0, moveY: 0, interactPressed: false }, 0.1, 0);
    expect(state.nearestZoneId).toBe('grand_altar');

    const meritBefore = state.merit;
    const resOk = eng.triggerSanctuaryStationAction(state, 'offer_incense');
    expect(resOk.ok).toBe(true);
    expect(state.merit).toBeGreaterThan(meritBefore);
    expect(state.questProgress.incense).toBe(true);

    const resOracle = eng.triggerSanctuaryStationAction(state, 'draw_oracle');
    expect(resOracle.ok).toBe(true);
    expect(state.lastOracle).not.toBeNull();

    // R2.b (neg) standing far away without valid station guard returns ok=false safely
    state.playerX = 28;
    state.playerZ = 28;
    eng.stepStarlightSanctuary(state, { moveX: 0, moveY: 0, interactPressed: false }, 0.1, 0);
    const resFar = eng.triggerSanctuaryStationAction(state, 'unknown_action');
    expect(resFar.ok).toBe(false);
  });

  it('R3.a/R4.a/R5.a: persists Sanctuary profile in store, safely plays offline temple bell, mounts scene & HUD, and keeps EN clean', async () => {
    const { useAppStore, SPACE_GAMES_STORAGE_KEY } = await import('@/stores/useAppStore');
    const { ModeOrchestrator } = await import('@/engine/navigation/ModeOrchestrator');
    const { AudioManager } = await import('@/engine/audio/AudioManager');

    localStorage.setItem(SPACE_GAMES_STORAGE_KEY, '{corrupted_json');
    const prog = useAppStore.getState().loadSpaceGamesProgress() as unknown as Record<string, unknown>;
    expect(typeof prog.sanctuaryMerit).toBe('number');
    expect(prog.sanctuaryOutfit).toBe('astral_robe');

    // Exact lotus persistence on starlight_sanctuary recordGameResult (no heuristic division drift)
    useAppStore.getState().recordGameResult('starlight_sanctuary', {
      creditsEarned: 14,
      lotusEarned: 1,
      score: 14,
    });
    expect(useAppStore.getState().gameProgress.sanctuaryMerit).toBe(14);
    expect(useAppStore.getState().gameProgress.sanctuaryLotus).toBe(4);

    const orch = ModeOrchestrator.getInstance();
    orch.enterSpaceGame('starlight_sanctuary' as never);
    expect(useAppStore.getState().activeSpaceGame).toBe('starlight_sanctuary');
    orch.exitSpaceGame();

    useAppStore.setState({ soundEnabled: false });
    const audio = AudioManager.getInstance() as unknown as Record<string, () => void>;
    expect(typeof audio.playSanctuaryBell).toBe('function');
    expect(() => audio.playSanctuaryBell()).not.toThrow();

    expect(fs.existsSync(path.join(ROOT, 'src/scenes/SpaceGames/StarlightSanctuaryScene.tsx'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'src/ui/SpaceGames/StarlightSanctuaryHUD.tsx'))).toBe(true);

    const enSrc = readRepoFile('src/i18n/locales/en.ts');
    const viSrc = readRepoFile('src/i18n/locales/vi.ts');
    expect(enSrc).toContain('sanctuaryTitle');
    expect(viSrc).toContain('sanctuaryTitle');
    expect(enSrc).not.toMatch(/Chùa|Công đức|Thiền định/);

    const e2eSrc = readRepoFile('e2e/universe.spec.ts');
    expect(e2eSrc).toContain('launch-game-starlight_sanctuary');
  });
});
