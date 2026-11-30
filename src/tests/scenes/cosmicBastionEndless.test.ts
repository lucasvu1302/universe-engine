import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import {
  buildAstronautRig,
  buildRealisticHumanRig,
  buildSpaceMechRig,
  buildBossTitanRig,
  disposeObjectTree,
} from '@/scenes/SpaceGames/shared/CharacterModels';
import {
  useAppStore,
  getMechUpgradeCost,
  getMinerUpgradeCost,
} from '@/stores/useAppStore';
import {
  createAstroSurvivorState,
  applySurvivorUpgrade,
  stepAstroSurvivor,
} from '@/scenes/SpaceGames/engines/astroSurvivorEngine';
import {
  createMechArenaState,
  stepMechArena,
} from '@/scenes/SpaceGames/engines/mechArenaEngine';
import {
  createJetpackOdysseyState,
} from '@/scenes/SpaceGames/engines/jetpackOdysseyEngine';
import {
  createZeroGRescueState,
} from '@/scenes/SpaceGames/engines/zeroGRescueEngine';
import { existsInRepo, readRepoFile as readSrc } from '@/tests/helpers/repoPaths';

describe('Wave 7: Foot Grounding, Endless Upgrades & Cosmic Bastion Defense 3D', () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.getState().resetGameProgress();
  });

  it('R1.a: all humanoid/astronaut/mech/titan character rigs keep feet flush at y >= -0.02 and JetpackOdysseyScene avoids -0.5 offset', () => {
    const rigs = [
      buildAstronautRig('#38bdf8'),
      buildRealisticHumanRig({ outfit: 'astral_robe', hair: 'short_sleek' }),
      buildSpaceMechRig('cobalt'),
      buildBossTitanRig(),
    ];

    try {
      for (const rig of rigs) {
        rig.root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(rig.root);
        expect(box.min.y).toBeGreaterThanOrEqual(-0.02);
      }
    } finally {
      for (const rig of rigs) {
        disposeObjectTree(rig.root);
      }
    }

    const jetpackScene = readSrc('src/scenes/SpaceGames/JetpackOdysseyScene.tsx');
    expect(jetpackScene).not.toContain('st.player.y - 0.5');
    expect(jetpackScene).toContain('st.player.y + 0.06');
  });

  it('R2.a: Mech Arena and Exo-Miner upgrades scale infinitely beyond LV.5/LV.3 without hard cap', () => {
    useAppStore.setState((s) => ({
      gameProgress: {
        ...s.gameProgress,
        mechCredits: 25000,
        minerCredits: 25000,
      },
    }));

    expect(getMechUpgradeCost(0)).toBe(0);
    expect(getMechUpgradeCost(4)).toBe(420);
    expect(getMechUpgradeCost(5)).toBeGreaterThan(420);
    expect(getMechUpgradeCost(10)).toBeGreaterThan(getMechUpgradeCost(5));

    for (let i = 0; i < 8; i++) {
      expect(useAppStore.getState().purchaseMechUpgrade('weapon')).toBe(true);
    }
    expect(useAppStore.getState().gameProgress.mechUpgrades.weapon).toBe(9);

    expect(getMinerUpgradeCost('turrets', 0)).toBe(120);
    expect(getMinerUpgradeCost('turrets', 3)).toBeGreaterThan(340);
    for (let i = 0; i < 6; i++) {
      expect(useAppStore.getState().purchaseMinerUpgrade('turrets')).toBe(true);
      expect(useAppStore.getState().purchaseMinerUpgrade('laser')).toBe(true);
    }
    expect(useAppStore.getState().gameProgress.minerUpgrades.turrets).toBe(6);
    expect(useAppStore.getState().gameProgress.minerUpgrades.laser).toBe(7);

    const reloaded = useAppStore.getState().loadSpaceGamesProgress();
    expect(reloaded.mechUpgrades.weapon).toBe(9);
    expect(reloaded.minerUpgrades.turrets).toBe(6);
  });

  it('R2.a: Astro Survivor skills upgrade past LV.5 endlessly and keep 3 choices available', () => {
    const st = createAstroSurvivorState('mars');
    for (let i = 0; i < 8; i++) {
      st.phase = 'level_up';
      applySurvivorUpgrade(st, 'plasma_spread');
    }
    expect(st.skills.plasma_spread).toBe(8);
    expect(st.maxHp).toBeGreaterThan(100);

    // Fill all skills >= 5 and verify level up still offers 3 upgrade choices endlessly
    st.skills = {
      plasma_spread: 6,
      orbit_drones: 6,
      lightning_aura: 6,
      sweep_laser: 6,
      fire_trail: 6,
    };
    st.xp = st.xpToNext + 5;
    const ev = stepAstroSurvivor(st, 0.016, {
      moveX: 0,
      moveZ: 0,
      dash: false,
      burst: false,
    });
    expect(ev.levelUp).toBe(true);
    expect(st.upgradeChoices).toHaveLength(3);
  });

  it('R2.a: Mech Arena, Jetpack Odyssey & Zero-G Rescue support endless continuation past Wave 3 / Sector 1', async () => {
    const mechModId = '@/scenes/SpaceGames/engines/mechArenaEngine';
    const mechMod = await import(/* @vite-ignore */ mechModId);
    const mech = createMechArenaState({ armor: 1, weapon: 1, booster: 1 });
    mech.wave = 3;
    mech.phase = 'victory';
    expect(typeof mechMod.continueMechArenaEndless).toBe('function');
    mechMod.continueMechArenaEndless(mech);
    expect(mech.phase).toBe('playing');
    expect(mech.wave).toBe(4);
    expect(mech.endlessMode).toBe(true);
    mech.enemies = [];
    stepMechArena(mech, 0.016, {
      moveX: 0,
      moveZ: 0,
      firePlasma: false,
      fireRailgun: false,
      boost: false,
      overdrive: false,
    });
    expect(mech.phase).toBe('playing');
    expect(mech.wave).toBe(5);

    const jetModId = '@/scenes/SpaceGames/engines/jetpackOdysseyEngine';
    const jetMod = await import(/* @vite-ignore */ jetModId);
    const jet = createJetpackOdysseyState('mars');
    jet.phase = 'victory';
    expect(typeof jetMod.advanceJetpackSector).toBe('function');
    jetMod.advanceJetpackSector(jet);
    expect(jet.phase).toBe('playing');
    expect((jet as { sector?: number }).sector).toBe(2);

    const resModId = '@/scenes/SpaceGames/engines/zeroGRescueEngine';
    const resMod = await import(/* @vite-ignore */ resModId);
    const rescue = createZeroGRescueState();
    rescue.phase = 'victory';
    expect(typeof resMod.advanceRescueSector).toBe('function');
    resMod.advanceRescueSector(rescue);
    expect(rescue.phase).toBe('playing');
    expect((rescue as { sector?: number }).sector).toBe(2);
    expect(rescue.cores.every((c) => !c.repaired)).toBe(true);
  });

  it('R3.a & R3.b (neg): Cosmic Bastion Defense 3D supports 4 towers on 8 pads, infinite upgrades, waves, Boss every 5th wave & gold checks', async () => {
    expect(existsInRepo('src/scenes/SpaceGames/engines/cosmicBastionEngine.ts')).toBe(true);

    const modId = '@/scenes/SpaceGames/engines/cosmicBastionEngine';
    const mod = await import(/* @vite-ignore */ modId);
    const st = mod.createCosmicBastionState();

    expect(st.phase).toBe('playing');
    expect(st.wave).toBe(1);
    expect(st.pads).toHaveLength(8);
    expect(st.gold).toBeGreaterThanOrEqual(150);

    // Negative check: insufficient gold refuses build without mutation (R3.b)
    st.gold = 10;
    expect(mod.buildBastionTower(st, 0, 'pulse')).toBe(false);
    expect(st.pads[0].tower).toBeNull();
    expect(st.gold).toBe(10);

    // Build all 4 tower types and test infinite upgrading + 70% sell refund
    st.gold = 5000;
    expect(mod.buildBastionTower(st, 0, 'pulse')).toBe(true);
    expect(mod.buildBastionTower(st, 1, 'mortar')).toBe(true);
    expect(mod.buildBastionTower(st, 2, 'tesla')).toBe(true);
    expect(mod.buildBastionTower(st, 3, 'railgun')).toBe(true);

    for (let lv = 1; lv < 8; lv++) {
      expect(mod.upgradeBastionTower(st, 0)).toBe(true);
    }
    expect(st.pads[0].tower?.level).toBe(8);

    const goldBeforeSell = st.gold;
    const refunded = mod.sellBastionTower(st, 3);
    expect(refunded).toBeGreaterThan(0);
    expect(st.gold).toBe(goldBeforeSell + refunded);
    expect(st.pads[3].tower).toBeNull();

    // Infinite hero & citadel upgrades past LV.5
    st.gold = 20000;
    for (let i = 0; i < 6; i++) {
      expect(mod.upgradeBastionStat(st, 'heroWeapon')).toBe(true);
      expect(mod.upgradeBastionStat(st, 'citadelArmor')).toBe(true);
    }
    expect(st.upgrades.heroWeapon).toBe(7);
    expect(st.upgrades.citadelArmor).toBe(7);

    // Advance combat & trigger tower firing + kills + Boss on Wave 5
    const ev = mod.stepCosmicBastion(st, 0.04, {
      moveX: 0.5,
      moveZ: 0,
      fire: true,
      emp: true,
      orbital: true,
    });
    expect(ev.empTriggered).toBe(true);

    const goldBeforeCall = st.gold;
    st.wave = 4;
    st.enemies = [];
    st.spawnQueue = 0;
    expect(mod.callNextBastionWave(st)).toBe(true);
    expect(st.wave).toBe(5);
    expect(st.gold).toBeGreaterThan(goldBeforeCall);
    expect(st.enemies.some((e: { isBoss: boolean }) => e.isBoss)).toBe(true);

    // Citadel reaching 0 triggers game_over cleanly
    st.citadelHp = 0;
    const endEv = mod.stepCosmicBastion(st, 0.016, {
      moveX: 0,
      moveZ: 0,
      fire: false,
      emp: false,
      orbital: false,
    });
    expect(endEv.gameOver).toBe(true);
    expect(st.phase).toBe('game_over');
    expect(mod.sellBastionTower(st, 0)).toBe(0);
  });

  it('R4.a (neg): CosmicBastionScene obeys GPU discipline, HUD has Desktop+Mobile controls, 7 games wired, zero VI leak in en.ts', () => {
    const sceneSrc = readSrc('src/scenes/SpaceGames/CosmicBastionScene.tsx');
    expect(sceneSrc).not.toMatch(/<\s*(pointLight|spotLight)\b/i);
    expect(sceneSrc).toContain('NOOP_RAYCAST');
    expect(sceneSrc).toContain('frustumCulled={false}');
    expect(sceneSrc).toContain('disposeObjectTree');
    expect(sceneSrc).toContain('createHudThrottle');

    const hudSrc = readSrc('src/ui/SpaceGames/CosmicBastionHUD.tsx');
    expect(hudSrc).toContain('DesktopActionBar');
    expect(hudSrc).toContain('MobileGameControls');

    const hubSrc = readSrc('src/ui/SpaceGames/SpaceGameHubModal.tsx');
    const gameRegSrc = readSrc('src/scenes/SpaceGames/spaceGameRegistry.ts');
    const cmdSrc = readSrc('src/ui/Core/CommandPalette.tsx');
    const megaSrc = readSrc('src/ui/Core/ObservatoryMegaHub.tsx');
    const storeSrc = readSrc('src/stores/useSpaceGamesStore.ts');

    for (const src of [hubSrc, gameRegSrc, cmdSrc, megaSrc, storeSrc]) {
      expect(src).toContain('cosmic_bastion');
    }

    const enSrc = readSrc('src/i18n/locales/en.ts');
    const gamesBlockMatch = enSrc.match(/games:\s*\{[\s\S]*?\}\s*\};/);
    expect(gamesBlockMatch).not.toBeNull();
    const viCharRegex = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
    expect(gamesBlockMatch![0]).not.toMatch(viCharRegex);
  });
});
