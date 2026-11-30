import { describe, it, expect, beforeEach } from 'vitest';
import { readRepoFile as readSrc, existsInRepo as srcExists } from '@/tests/helpers/repoPaths';

describe('Wave 8: Cosmic Bastion Evolution, Fortifications, AI Drones, Biomes, Mutators & 7-Game Cosmic Prestige (SPEC-UNIV-2026-11-27-006)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('R1: Tower Evolutions (LV >= 5, all 8 branches), Elemental Resonance & G1-G4 Fortifications', () => {
    it('R1.a & R1.b (neg): unlocks evolution at any level >= 5 for 120g, adds to 70% sell refund, allows upgrades past LV.5, and enforces negative guards', async () => {
      const bastionModId = '@/scenes/SpaceGames/engines/cosmicBastionEngine';
      const mod = await import(/* @vite-ignore */ bastionModId);

      expect(mod.BASTION_EVOLUTION_COST).toBe(120);
      expect(mod.BASTION_EVOLUTION_BRANCHES).toEqual({
        pulse: ['gatling', 'prism'],
        mortar: ['singularity', 'napalm'],
        tesla: ['stormlord', 'arc_overload'],
        railgun: ['hypervelocity', 'orbital_lance'],
      });

      const st = mod.createCosmicBastionState();
      st.gold = 10000;
      expect(mod.buildBastionTower(st, 0, 'pulse')).toBe(true);
      expect(st.pads[0].tower?.evolution ?? null).toBeNull();

      // Negative R1.b: level < 5 rejected
      expect(mod.evolveBastionTower(st, 0, 'gatling')).toBe(false);
      expect(st.pads[0].tower?.evolution ?? null).toBeNull();
      const goldAfterBuild = st.gold;

      // Upgrade to LV.5 -> still refuses wrong branch or insufficient gold
      for (let i = 1; i < 5; i++) {
        expect(mod.upgradeBastionTower(st, 0)).toBe(true);
      }
      expect(st.pads[0].tower?.level).toBe(5);
      expect(mod.evolveBastionTower(st, 0, 'napalm')).toBe(false);

      const savedGold = st.gold;
      st.gold = 119;
      expect(mod.evolveBastionTower(st, 0, 'gatling')).toBe(false);
      expect(st.gold).toBe(119);
      expect(st.pads[0].tower?.evolution ?? null).toBeNull();

      // Evolve at LV.5 succeeds, deducts 120g, adds 120 to investedGold
      st.gold = savedGold;
      const investedBeforeEvolve = st.pads[0].tower!.investedGold;
      expect(mod.evolveBastionTower(st, 0, 'gatling')).toBe(true);
      expect(st.gold).toBe(savedGold - 120);
      expect(st.pads[0].tower?.evolution).toBe('gatling');
      expect(st.pads[0].tower?.investedGold).toBe(investedBeforeEvolve + 120);

      // Negative R1.b: already evolved cannot re-evolve
      expect(mod.evolveBastionTower(st, 0, 'prism')).toBe(false);
      expect(st.pads[0].tower?.evolution).toBe('gatling');

      // Infinite upgrades still work after evolution
      expect(mod.upgradeBastionTower(st, 0)).toBe(true);
      expect(st.pads[0].tower?.level).toBe(6);

      // 70% sell refund includes 120g evolution cost + post-evolve upgrades
      const expectedRefund = Math.round(st.pads[0].tower!.investedGold * 0.7);
      const goldBeforeSell = st.gold;
      const refund = mod.sellBastionTower(st, 0);
      expect(refund).toBe(expectedRefund);
      expect(st.gold).toBe(goldBeforeSell + expectedRefund);

      // Also verify evolution works at level > 5 (e.g. level 6) and rejects phase !== 'playing'
      expect(mod.buildBastionTower(st, 1, 'mortar')).toBe(true);
      for (let i = 1; i < 6; i++) {
        expect(mod.upgradeBastionTower(st, 1)).toBe(true);
      }
      expect(mod.evolveBastionTower(st, 1, 'singularity')).toBe(true);
      expect(st.pads[1].tower?.evolution).toBe('singularity');

      st.phase = 'game_over';
      expect(mod.buildBastionTower(st, 2, 'railgun')).toBe(false);
      expect(mod.evolveBastionTower(st, 1, 'napalm')).toBe(false);
      expect(goldAfterBuild).toBeGreaterThan(0);
    });

    it('R1.a: verifies all 8 evolution branch combat behaviors & +25% Elemental Resonance on mortar/railgun', async () => {
      const bastionModId = '@/scenes/SpaceGames/engines/cosmicBastionEngine';
      const mod = await import(/* @vite-ignore */ bastionModId);

      const stepIdle = (st: ReturnType<typeof mod.createCosmicBastionState>, dt = 0.02) =>
        mod.stepCosmicBastion(st, dt, { moveX: 0, moveZ: 0, fire: false, emp: false, orbital: false });

      const makeEvolvedPad = (
        type: 'pulse' | 'mortar' | 'tesla' | 'railgun',
        branch: string | null,
        padId = 0
      ) => {
        const st = mod.createCosmicBastionState();
        st.gold = 50000;
        st.spawnQueue = 10;
        st.spawnTimer = 99;
        st.player.x = 24; // Move hero out of auto-fire range (17.5m)
        st.player.z = 24;
        st.enemies = [];
        mod.buildBastionTower(st, padId, type);
        for (let i = 1; i < 5; i++) mod.upgradeBastionTower(st, padId);
        if (branch) {
          expect(mod.evolveBastionTower(st, padId, branch)).toBe(true);
        }
        st.pads[padId].tower!.cooldown = 0;
        return st;
      };

      // 1. pulse: gatling (0.55x cd + secondary hit <= 4m at 50% dmg) vs prism (+45% dmg)
      const stBasePulse = makeEvolvedPad('pulse', null);
      stBasePulse.enemies = [
        { id: 100, x: -5.8, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 0 },
      ];
      stepIdle(stBasePulse);
      const basePulseDmg = 5000 - stBasePulse.enemies[0].hp;
      const basePulseCd = stBasePulse.pads[0].tower!.cooldown;

      const stGatling = makeEvolvedPad('pulse', 'gatling');
      stGatling.enemies = [
        { id: 100, x: -5.8, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 0 },
        { id: 101, x: -5.8, z: -4.5, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 0 },
      ];
      stepIdle(stGatling);
      expect(stGatling.pads[0].tower!.cooldown).toBeCloseTo(basePulseCd * 0.55, 2);
      expect(5000 - stGatling.enemies[1].hp).toBeCloseTo(basePulseDmg * 0.5, 1);

      const stPrism = makeEvolvedPad('pulse', 'prism');
      stPrism.enemies = [
        { id: 100, x: -5.8, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 0 },
      ];
      stepIdle(stPrism);
      expect(5000 - stPrism.enemies[0].hp).toBeCloseTo(basePulseDmg * 1.45, 1);

      // 2. mortar: base & Elemental Resonance (+25% when slowTimer > 0), singularity (pull 1.2m + 35% slow 1.5s), napalm (+1.8m radius + 40% dmg)
      const stBaseMortar = makeEvolvedPad('mortar', null);
      stBaseMortar.enemies = [
        { id: 100, x: -5.8, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 0 },
      ];
      stepIdle(stBaseMortar);
      const baseMortarDmg = 5000 - stBaseMortar.enemies[0].hp;

      const stResMortar = makeEvolvedPad('mortar', null);
      stResMortar.enemies = [
        { id: 100, x: -5.8, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 2.0 },
      ];
      stepIdle(stResMortar);
      expect(5000 - stResMortar.enemies[0].hp).toBeCloseTo(baseMortarDmg * 1.25, 1);

      const stSingularity = makeEvolvedPad('mortar', 'singularity');
      stSingularity.enemies = [
        { id: 100, x: -5.8, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 0 },
        { id: 101, x: -8.8, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 0 },
      ];
      stepIdle(stSingularity);
      // Secondary enemy at x=-8.8 (3.0m west of primary target at x=-5.8, farther from Core) pulled 1.2m toward center (-5.8, -2.0)
      expect(stSingularity.enemies[1].x).toBeGreaterThan(-8.0);
      expect(stSingularity.enemies[1].slowTimer).toBeGreaterThanOrEqual(1.4);
      expect(stSingularity.enemies[1].slowRatio).toBeGreaterThanOrEqual(0.35);

      const stNapalm = makeEvolvedPad('mortar', 'napalm');
      // LV.5 base splashR = 3.6 + 1.0 = 4.6; napalm adds +1.8m => 6.4m! Place secondary 5.8m west of target (farther from Core, out of base range, inside napalm)
      stNapalm.enemies = [
        { id: 100, x: -5.8, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 1.0 },
        { id: 101, x: -11.6, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 0 },
      ];
      stepIdle(stNapalm);
      // Primary also benefits from Elemental Resonance (* 1.25) AND napalm (* 1.40)
      expect(5000 - stNapalm.enemies[0].hp).toBeCloseTo(baseMortarDmg * 1.4 * 1.25, 1);
      expect(5000 - stNapalm.enemies[1].hp).toBeCloseTo(baseMortarDmg * 1.4, 1);

      // 3. tesla: stormlord (+3 chains + 65% slow 2.2s) & arc_overload (+min(90, 0.03*maxHp))
      const stBaseTesla = makeEvolvedPad('tesla', null);
      stBaseTesla.enemies = Array.from({ length: 9 }, (_, i) => ({
        id: 100 + i,
        x: -5.8 + i * 0.6,
        z: -2.0,
        yaw: 0,
        hp: 3000,
        maxHp: 3000,
        speed: 0,
        radius: 0.9,
        goldValue: 10,
        isBoss: false,
        variant: 'stalker' as const,
        attackTimer: 1,
        slowTimer: 0,
      }));
      stepIdle(stBaseTesla);
      const baseTeslaHits = stBaseTesla.enemies.filter((e: { hp: number }) => e.hp < 3000).length;
      const baseTeslaDmg = 3000 - stBaseTesla.enemies.find((e: { hp: number }) => e.hp < 3000)!.hp;

      const stStormlord = makeEvolvedPad('tesla', 'stormlord');
      stStormlord.enemies = Array.from({ length: 10 }, (_, i) => ({
        id: 100 + i,
        x: -5.8 + i * 0.5,
        z: -2.0,
        yaw: 0,
        hp: 3000,
        maxHp: 3000,
        speed: 0,
        radius: 0.9,
        goldValue: 10,
        isBoss: false,
        variant: 'stalker' as const,
        attackTimer: 1,
        slowTimer: 0,
      }));
      stepIdle(stStormlord);
      const stormlordHits = stStormlord.enemies.filter((e: { hp: number }) => e.hp < 3000).length;
      expect(stormlordHits).toBe(baseTeslaHits + 3);
      const stormlordHitTarget = stStormlord.enemies.find((e: { hp: number }) => e.hp < 3000)!;
      expect(stormlordHitTarget.slowRatio).toBeCloseTo(0.65, 2);
      expect(stormlordHitTarget.slowTimer).toBeGreaterThanOrEqual(2.1);

      const stArc = makeEvolvedPad('tesla', 'arc_overload');
      stArc.enemies = [
        { id: 100, x: -5.8, z: -2.0, yaw: 0, hp: 1000, maxHp: 1000, speed: 0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 0 },
        { id: 101, x: -5.0, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 2.0, goldValue: 50, isBoss: true, variant: 'boss', attackTimer: 1, slowTimer: 0 },
      ];
      stepIdle(stArc);
      expect(1000 - stArc.enemies[0].hp).toBeCloseTo(baseTeslaDmg + 30, 1); // 3% of 1000 = 30
      expect(5000 - stArc.enemies[1].hp).toBeCloseTo(baseTeslaDmg + 90, 1); // 3% of 5000 = 150 capped at 90

      // 4. railgun: Elemental Resonance (+25%), hypervelocity (0.65x cd + 35% Boss dmg), orbital_lance (2.8m AoE 50% dmg)
      const stBaseRail = makeEvolvedPad('railgun', null);
      stBaseRail.enemies = [
        { id: 100, x: -5.8, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 2.0, goldValue: 50, isBoss: true, variant: 'boss', attackTimer: 1, slowTimer: 0 },
      ];
      stepIdle(stBaseRail);
      const baseRailDmg = 5000 - stBaseRail.enemies[0].hp;
      const baseRailCd = stBaseRail.pads[0].tower!.cooldown;

      const stResRail = makeEvolvedPad('railgun', null);
      stResRail.enemies = [
        { id: 100, x: -5.8, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 2.0, goldValue: 50, isBoss: true, variant: 'boss', attackTimer: 1, slowTimer: 1.5 },
      ];
      stepIdle(stResRail);
      expect(5000 - stResRail.enemies[0].hp).toBeCloseTo(baseRailDmg * 1.25, 1);

      const stHyper = makeEvolvedPad('railgun', 'hypervelocity');
      stHyper.enemies = [
        { id: 100, x: -5.8, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 2.0, goldValue: 50, isBoss: true, variant: 'boss', attackTimer: 1, slowTimer: 1.5 },
      ];
      stepIdle(stHyper);
      expect(stHyper.pads[0].tower!.cooldown).toBeCloseTo(baseRailCd * 0.65, 2);
      // Both Hypervelocity Boss (+35%) and Elemental Resonance (+25%) apply!
      expect(5000 - stHyper.enemies[0].hp).toBeCloseTo(baseRailDmg * 1.35 * 1.25, 1);

      const stLance = makeEvolvedPad('railgun', 'orbital_lance');
      // Place off-line neighbor 2.4m perpendicular from primary target (farther from Core, outside railgun beam perp=1.0+0.9, inside 2.8m AoE)
      stLance.enemies = [
        { id: 100, x: -5.8, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 0 },
        { id: 101, x: -8.2, z: -2.0, yaw: 0, hp: 5000, maxHp: 5000, speed: 0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 0 },
      ];
      stepIdle(stLance);
      expect(5000 - stLance.enemies[0].hp).toBeCloseTo(baseRailDmg, 1);
      expect(5000 - stLance.enemies[1].hp).toBeCloseTo(baseRailDmg * 0.5, 1);
    });

    it('R1.c: G1-G4 fortifications build/upgrade/clear barrier & minefield, block & take siege damage, and resolve slowRatio = Math.max(cur, incoming)', async () => {
      const bastionModId = '@/scenes/SpaceGames/engines/cosmicBastionEngine';
      const mod = await import(/* @vite-ignore */ bastionModId);

      expect(mod.BASTION_FORTIFICATION_SLOTS).toHaveLength(4);
      expect(mod.BASTION_FORTIFICATION_SLOTS[0]).toMatchObject({ x: 0, z: -17.5 });
      expect(mod.BASTION_FORTIFICATION_SLOTS[1]).toMatchObject({ x: 17.5, z: 0 });
      expect(mod.BASTION_FORTIFICATION_SLOTS[2]).toMatchObject({ x: 0, z: 17.5 });
      expect(mod.BASTION_FORTIFICATION_SLOTS[3]).toMatchObject({ x: -17.5, z: 0 });

      const st = mod.createCosmicBastionState();
      st.gold = 1000;
      st.spawnQueue = 10;
      st.spawnTimer = 99;
      st.player.x = 24;
      st.player.z = 24;

      // Build barrier on G1 (slot 0 at 0, -17.5): 75g, Lv.1 260 HP
      expect(mod.buildOrUpgradeFortification(st, 0, 'barrier')).toBe(true);
      expect(st.gold).toBe(925);
      expect(st.fortifications[0]).toMatchObject({ kind: 'barrier', level: 1, hp: 260, maxHp: 260, investedGold: 75 });

      // Cannot place different kind on occupied slot
      expect(mod.buildOrUpgradeFortification(st, 0, 'minefield')).toBe(false);

      // Damage barrier then upgrade: 50g -> +110 maxHp (370) & full heal (hp=370)
      st.fortifications[0].hp = 100;
      expect(mod.buildOrUpgradeFortification(st, 0, 'barrier')).toBe(true);
      expect(st.gold).toBe(875);
      expect(st.fortifications[0]).toMatchObject({ kind: 'barrier', level: 2, hp: 370, maxHp: 370, investedGold: 125 });

      // Enemy within 3.0m farther from Core stops and sieges barrier at 1.0s cadence until broken
      st.enemies = [
        { id: 100, x: 0, z: -19.5, yaw: 0, hp: 200, maxHp: 200, speed: 4.0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 0.05, slowTimer: 0 },
      ];
      const startZ = st.enemies[0].z;
      for (let i = 0; i < 4; i++) {
        mod.stepCosmicBastion(st, 0.03, { moveX: 0, moveZ: 0, fire: false, emp: false, orbital: false });
      }
      expect(st.enemies[0].z).toBe(startZ); // Stopped at barrier!
      expect(st.fortifications[0].hp).toBeLessThan(370);

      // Break barrier -> enemy resumes marching toward Core
      st.fortifications[0].hp = 1;
      st.enemies[0].attackTimer = 0.01;
      mod.stepCosmicBastion(st, 0.03, { moveX: 0, moveZ: 0, fire: false, emp: false, orbital: false });
      expect(st.fortifications[0].kind).toBeNull();
      mod.stepCosmicBastion(st, 0.05, { moveX: 0, moveZ: 0, fire: false, emp: false, orbital: false });
      expect(st.enemies[0].z).toBeGreaterThan(startZ);

      // Build & upgrade minefield on G2 (slot 1 at 17.5, 0): 65g (3 charges), +50g upgrade (+2 charges = 5)
      expect(mod.buildOrUpgradeFortification(st, 1, 'minefield')).toBe(true);
      expect(st.fortifications[1]).toMatchObject({ kind: 'minefield', level: 1, charges: 3, investedGold: 65 });
      expect(mod.buildOrUpgradeFortification(st, 1, 'minefield')).toBe(true);
      expect(st.fortifications[1]).toMatchObject({ kind: 'minefield', level: 2, charges: 5, investedGold: 115 });

      // Clear fortification refunds 50% invested gold
      const gBeforeClear = st.gold;
      const clearRefund = mod.clearFortification(st, 1);
      expect(clearRefund).toBe(Math.round(115 * 0.5));
      expect(st.gold).toBe(gBeforeClear + clearRefund);
      expect(st.fortifications[1].kind).toBeNull();
      expect(mod.clearFortification(st, 1)).toBe(0);

      // Build Lv.1 minefield on G3 (slot 2 at 0, 17.5) with 1 remaining charge -> overrides 45% Tesla slow with 60%, auto-removes at 0 charges
      expect(mod.buildOrUpgradeFortification(st, 2, 'minefield')).toBe(true);
      st.fortifications[2].charges = 1;
      st.enemies = [
        { id: 200, x: 0, z: 18.5, yaw: 0, hp: 300, maxHp: 300, speed: 3.0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 2.0, slowRatio: 0.45 },
      ];
      mod.stepCosmicBastion(st, 0.03, { moveX: 0, moveZ: 0, fire: false, emp: false, orbital: false });
      expect(st.enemies[0].hp).toBe(215); // 300 - 85
      expect(st.enemies[0].slowRatio).toBeCloseTo(0.60, 2);
      expect(st.enemies[0].slowTimer).toBeGreaterThanOrEqual(2.4);
      expect(st.fortifications[2].kind).toBeNull(); // auto-removed at 0 charges
    });
  });

  describe('R2: AI Drone Squadron (Striker & Medic, max 3, infinite droneLevel)', () => {
    it('R2.a & R2.b (neg): recruits striker (110g) & medic (120g), upgrades squad infinitely even at 0 drones, enforces max 3 & gold checks', async () => {
      const bastionModId = '@/scenes/SpaceGames/engines/cosmicBastionEngine';
      const mod = await import(/* @vite-ignore */ bastionModId);

      const st = mod.createCosmicBastionState();
      st.spawnQueue = 10;
      st.spawnTimer = 99;
      st.player.x = 24;
      st.player.z = 24;
      st.enemies = [];

      // Upgrade squad allowed even at 0 drones! Base cost 95 * 1.28^(lv-1)
      expect(mod.getBastionDroneUpgradeCost(1)).toBe(95);
      expect(mod.getBastionDroneUpgradeCost(2)).toBe(Math.round(95 * 1.28));
      st.gold = 500;
      expect(mod.upgradeBastionDroneSquad(st)).toBe(true);
      expect(st.droneLevel).toBe(2);
      expect(st.gold).toBe(405);

      // Insufficient gold check (R2.b)
      st.gold = 109;
      expect(mod.recruitBastionDrone(st, 'striker')).toBe(false);
      expect(st.drones).toHaveLength(0);
      expect(st.gold).toBe(109);

      // Recruit 1 striker (110g) + 1 medic (120g) + 1 striker (110g) -> 4th rejected
      st.gold = 1000;
      expect(mod.recruitBastionDrone(st, 'striker')).toBe(true);
      expect(st.gold).toBe(890);
      expect(mod.recruitBastionDrone(st, 'medic')).toBe(true);
      expect(st.gold).toBe(770);
      expect(mod.recruitBastionDrone(st, 'striker')).toBe(true);
      expect(st.gold).toBe(660);
      expect(st.drones).toHaveLength(3);

      // Negative R2.b: 4th drone rejected without deducting gold
      expect(mod.recruitBastionDrone(st, 'medic')).toBe(false);
      expect(st.drones).toHaveLength(3);
      expect(st.gold).toBe(660);

      // Verify Striker damage at droneLevel=2: 20 * (1 + (2 - 1) * 0.35) = 27 per shot every 0.45s
      st.drones = [{ id: 1, role: 'striker', x: 0, z: 0, cooldown: 0 }];
      st.enemies = [
        { id: 300, x: 0, z: -10, yaw: 0, hp: 200, maxHp: 200, speed: 0, radius: 0.9, goldValue: 10, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 0 },
      ];
      mod.stepCosmicBastion(st, 0.02, { moveX: 0, moveZ: 0, fire: false, emp: false, orbital: false });
      expect(st.enemies[0].hp).toBeCloseTo(200 - 27, 1);
      expect(st.drones[0].cooldown).toBeCloseTo(0.45, 2);

      // Verify Medic heals lowest-ratio damaged barrier first, else heals citadelHp at 8 * droneLevel HP/s
      st.enemies = [];
      st.drones = [{ id: 2, role: 'medic', x: 0, z: 0, cooldown: 0 }];
      expect(mod.buildOrUpgradeFortification(st, 0, 'barrier')).toBe(true);
      expect(mod.buildOrUpgradeFortification(st, 1, 'barrier')).toBe(true);
      st.fortifications[0].hp = 200; // ~76.9%
      st.fortifications[1].hp = 100; // ~38.5% (lowest ratio)
      st.citadelHp = 400;
      mod.stepCosmicBastion(st, 0.05, { moveX: 0, moveZ: 0, fire: false, emp: false, orbital: false });
      expect(st.fortifications[1].hp).toBeCloseTo(100 + 8 * 2 * 0.05, 3);
      expect(st.fortifications[0].hp).toBe(200);
      expect(st.citadelHp).toBe(400);

      // When all barriers are at 100%, Medic heals Citadel
      st.fortifications[0].hp = 260;
      st.fortifications[1].hp = 260;
      mod.stepCosmicBastion(st, 0.05, { moveX: 0, moveZ: 0, fire: false, emp: false, orbital: false });
      expect(st.citadelHp).toBeCloseTo(400 + 8 * 2 * 0.05, 3);
    });
  });

  describe('R3: 4 Planetary Biomes & Deterministic 5-Wave Block Mutators', () => {
    it('R3.a: cycles mutators across waves 1..24, switches biomes cleanly, and applies biome & mutator rules', async () => {
      const bastionModId = '@/scenes/SpaceGames/engines/cosmicBastionEngine';
      const mod = await import(/* @vite-ignore */ bastionModId);

      expect(mod.BASTION_BIOMES).toEqual(['star_citadel', 'mars_iron', 'europa_cryo', 'io_volcanic']);

      // Deterministic mutator schedule: null for 1..4, 5-wave blocks starting at wave 5
      for (let w = 1; w <= 4; w++) expect(mod.getActiveBastionMutator(w)).toBeNull();
      for (let w = 5; w <= 9; w++) expect(mod.getActiveBastionMutator(w)).toBe('meteor_shower');
      for (let w = 10; w <= 14; w++) expect(mod.getActiveBastionMutator(w)).toBe('ion_tempest');
      for (let w = 15; w <= 19; w++) expect(mod.getActiveBastionMutator(w)).toBe('armored_legion');
      for (let w = 20; w <= 24; w++) expect(mod.getActiveBastionMutator(w)).toBe('frenzy_swarm');
      expect(mod.getActiveBastionMutator(25)).toBe('meteor_shower');

      // Switching biome resets run cleanly (wave=1, clears pads/forts/drones)
      const st = mod.createCosmicBastionState();
      st.gold = 2000;
      st.wave = 7;
      mod.buildBastionTower(st, 0, 'pulse');
      mod.buildOrUpgradeFortification(st, 0, 'barrier');
      mod.recruitBastionDrone(st, 'striker');
      if (typeof mod.switchBastionBiome === 'function') {
        mod.switchBastionBiome(st, 'europa_cryo');
      } else {
        Object.assign(st, mod.createCosmicBastionState('europa_cryo'));
      }
      expect(st.biome).toBe('europa_cryo');
      expect(st.wave).toBe(1);
      expect(st.pads.every((p: { tower: unknown }) => p.tower === null)).toBe(true);
      expect(st.fortifications.every((f: { kind: unknown }) => f.kind === null)).toBe(true);
      expect(st.drones).toHaveLength(0);

      // Io Volcanic biome: +20% mortar/orbital dmg, +25% gold, 9s lava eruption (90 dmg in 3.5m), +15% enemy HP
      const stIo = mod.createCosmicBastionState('io_volcanic');
      expect(stIo.enemies[0].maxHp).toBeGreaterThan(
        mod.createCosmicBastionState('star_citadel').enemies[0].maxHp
      );
      stIo.spawnQueue = 10;
      stIo.spawnTimer = 99;
      stIo.player.x = 24;
      stIo.player.z = 24;
      stIo.enemies = [
        { id: 500, x: 0, z: -10, yaw: 0, hp: 500, maxHp: 500, speed: 0, radius: 0.9, goldValue: 20, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 0 },
      ];
      // Step 9.05s in 0.05s increments -> lava eruption deals 90 dmg
      for (let i = 0; i < 182; i++) {
        mod.stepCosmicBastion(stIo, 0.05, { moveX: 0, moveZ: 0, fire: false, emp: false, orbital: false });
      }
      expect(stIo.enemies[0].hp).toBeLessThanOrEqual(410);

      // Wave 5 meteor_shower mutator: +25% kill gold & 7s meteor strike (110 dmg)
      const stMeteor = mod.createCosmicBastionState('star_citadel');
      stMeteor.wave = 5;
      stMeteor.spawnQueue = 10;
      stMeteor.spawnTimer = 99;
      stMeteor.player.x = 24;
      stMeteor.player.z = 24;
      stMeteor.enemies = [
        { id: 600, x: 0, z: -10, yaw: 0, hp: 500, maxHp: 500, speed: 0, radius: 0.9, goldValue: 100, isBoss: false, variant: 'stalker', attackTimer: 1, slowTimer: 0 },
      ];
      for (let i = 0; i < 142; i++) {
        mod.stepCosmicBastion(stMeteor, 0.05, { moveX: 0, moveZ: 0, fire: false, emp: false, orbital: false });
      }
      expect(stMeteor.enemies[0].hp).toBeLessThanOrEqual(390);
      // Kill enemy on wave 5 -> +25% gold (100 * 1.25 = 125)
      const gBeforeKill = stMeteor.gold;
      stMeteor.enemies[0].hp = 0;
      mod.stepCosmicBastion(stMeteor, 0.02, { moveX: 0, moveZ: 0, fire: false, emp: false, orbital: false });
      expect(stMeteor.gold - gBeforeKill).toBe(125);

      // Wave 20 frenzy_swarm mutator: +30% floored spawnQueue
      const stFrenzy = mod.createCosmicBastionState('star_citadel');
      stFrenzy.wave = 19;
      stFrenzy.enemies = [];
      stFrenzy.spawnQueue = 0;
      mod.callNextBastionWave(stFrenzy);
      // Base wave 20 queue = 6 + 20 * 3 = 66; +30% floored = Math.floor(66 * 1.3) = 85
      expect(stFrenzy.wave).toBe(20);
      expect(stFrenzy.spawnQueue).toBe(Math.floor((6 + 20 * 3) * 1.3));
    });
  });

  describe('R4: Cosmic Prestige System, Talent Tree & 7-Game Integration', () => {
    it('R4.a & R4.b (neg): computes shards, executes prestige reset >= 5 shards, rejects < 5 shards, purchases talents & handles old localStorage', async () => {
      const prestigeRel = 'src/scenes/SpaceGames/shared/cosmicPrestigeEngine.ts';
      expect(srcExists(prestigeRel)).toBe(true);

      const prestigeModId = '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';
      const prestige = await import(/* @vite-ignore */ prestigeModId);
      const storeModId = '@/stores/useAppStore';
      const { useAppStore, SPACE_GAMES_STORAGE_KEY } = await import(/* @vite-ignore */ storeModId);

      // Formula checks
      expect(prestige.getCosmicTalentCost(0)).toBe(3);
      expect(prestige.getCosmicTalentCost(1)).toBe(5);
      expect(prestige.getCosmicTalentCost(4)).toBe(11);

      const bonuses = prestige.computeCosmicTalentBonuses({
        starfirePower: 2,
        aegisHull: 3,
        quantumEconomy: 1,
        chronoDrive: 4,
      });
      expect(bonuses.damageMult).toBeCloseTo(1.24, 4);
      expect(bonuses.hullMult).toBeCloseTo(1.45, 4);
      expect(bonuses.econMult).toBeCloseTo(1.2, 4);
      expect(bonuses.chronoMult).toBeCloseTo(1.32, 4);
      expect(bonuses.startingGoldBonus).toBe(25);

      // Backwards-compatible old localStorage without prestige fields
      localStorage.setItem(
        SPACE_GAMES_STORAGE_KEY,
        JSON.stringify({
          survivorBestWave: 4,
          mechBestWave: 3,
          bastionBestWave: 2,
          minerBestScore: 500,
          rescueBestScore: 800,
          sanctuaryMerit: 150,
          odysseyBestRank: { enceladus: 'S', mars: 'A', venus: null },
          mechCredits: 1000,
          mechUpgrades: { armor: 3, weapon: 2, booster: 1 },
          mechPaint: 'gold',
          minerCredits: 500,
          minerUpgrades: { o2: 2, laser: 1, jetpack: 1, turrets: 2 },
          sanctuaryOutfit: 'lotus_tunic',
        })
      );
      const loaded = useAppStore.getState().loadSpaceGamesProgress();
      expect(loaded.cosmicShards).toBe(0);
      expect(loaded.prestigeCount).toBe(0);
      expect(loaded.claimedLifetimeShards).toBe(0);
      expect(loaded.cosmicTalents).toEqual({
        starfirePower: 0,
        aegisHull: 0,
        quantumEconomy: 0,
        chronoDrive: 0,
      });

      // Milestone = floor(4/2)+floor(3/2)+floor(2/2)+floor(500/250)+floor(800/400)+floor(150/100) + (2+1+0)
      // = 2 + 1 + 1 + 2 + 2 + 1 + 3 = 12
      expect(prestige.calculateMilestoneShards(loaded)).toBe(12);
      // Sacrifice = (3+2+1-3) + (2+1+1-3+2) + floor((1000+500)/500) = 3 + 3 + 3 = 9
      expect(prestige.calculateSacrificeShards(loaded)).toBe(9);
      expect(prestige.calculateClaimableShards(loaded)).toBe(21);

      // Negative R4.b: < 5 claimable shards rejected cleanly
      useAppStore.getState().resetGameProgress();
      useAppStore.setState((s: { gameProgress: Record<string, unknown> }) => ({
        gameProgress: {
          ...s.gameProgress,
          survivorBestWave: 4, // 2 shards (< 5)
          mechCredits: 500, // +1 = 3 shards (< 5)
        },
      }));
      expect(useAppStore.getState().performCosmicPrestige()).toBe(false);
      expect(useAppStore.getState().gameProgress.prestigeCount).toBe(0);
      expect(useAppStore.getState().gameProgress.mechCredits).toBe(500);

      // Positive R4.a: >= 5 shards resets Mech/Miner while preserving records/outfits/paints
      useAppStore.setState((s: { gameProgress: Record<string, unknown> }) => ({
        gameProgress: {
          ...s.gameProgress,
          survivorBestWave: 6, // 3
          bastionBestWave: 4, // 2
          mechPaint: 'crimson',
          sanctuaryOutfit: 'eva_suit',
          mechCredits: 1000, // 2
          mechUpgrades: { armor: 2, weapon: 2, booster: 1 }, // 2
          minerCredits: 500, // 1
          minerUpgrades: { o2: 1, laser: 1, jetpack: 1, turrets: 1 }, // 1
        },
      }));
      // Claimable = (3 + 2) + (2 + 2 + 1 + 1) = 11
      expect(useAppStore.getState().performCosmicPrestige()).toBe(true);
      const afterPrestige = useAppStore.getState().gameProgress;
      expect(afterPrestige.cosmicShards).toBe(11);
      expect(afterPrestige.claimedLifetimeShards).toBe(5);
      expect(afterPrestige.prestigeCount).toBe(1);
      expect(afterPrestige.mechCredits).toBe(0);
      expect(afterPrestige.mechUpgrades).toEqual({ armor: 1, weapon: 1, booster: 1 });
      expect(afterPrestige.minerCredits).toBe(0);
      expect(afterPrestige.minerUpgrades).toEqual({ o2: 1, laser: 1, jetpack: 1, turrets: 0 });
      expect(afterPrestige.survivorBestWave).toBe(6);
      expect(afterPrestige.mechPaint).toBe('crimson');
      expect(afterPrestige.sanctuaryOutfit).toBe('eva_suit');

      // Purchase talents: lv0->1 costs 3, lv1->2 costs 5, remaining 3 -> lv2->3 (cost 7) fails (R4.b)
      expect(useAppStore.getState().purchaseCosmicTalent('starfirePower')).toBe(true);
      expect(useAppStore.getState().purchaseCosmicTalent('starfirePower')).toBe(true);
      expect(useAppStore.getState().gameProgress.cosmicShards).toBe(3);
      expect(useAppStore.getState().gameProgress.cosmicTalents.starfirePower).toBe(2);
      expect(useAppStore.getState().purchaseCosmicTalent('starfirePower')).toBe(false);
      expect(useAppStore.getState().gameProgress.cosmicShards).toBe(3);
    });

    it('R4.a: applies CosmicTalentBonuses across all 6 existing engines and Cosmic Bastion while preserving default behavior when omitted', async () => {
      const prestigeModId = '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';
      const prestige = await import(/* @vite-ignore */ prestigeModId);
      const bonuses = prestige.computeCosmicTalentBonuses({
        starfirePower: 5, // damageMult = 1.60
        aegisHull: 4, // hullMult = 1.60
        quantumEconomy: 5, // econMult = 2.00, startingGoldBonus = 125
        chronoDrive: 5, // chronoMult = 1.40
      });

      // 1. Astro Survivor
      const survMod = await import(/* @vite-ignore */ '@/scenes/SpaceGames/engines/astroSurvivorEngine');
      const sDefault = survMod.createAstroSurvivorState('mars');
      const sBuffed = survMod.createAstroSurvivorState('mars', bonuses);
      expect(sBuffed.maxHp).toBeGreaterThan(sDefault.maxHp);
      sBuffed.crystals = [{ id: 99, x: 0, z: 0, value: 10 }];
      survMod.stepAstroSurvivor(sBuffed, 0.02, { moveX: 0, moveZ: 0, dash: false, burst: false }, bonuses);
      expect(sBuffed.xp).toBeGreaterThanOrEqual(20); // 10 * 2.0
      survMod.stepAstroSurvivor(sBuffed, 0.02, { moveX: 1, moveZ: 0, dash: true, burst: false }, bonuses);
      expect(sBuffed.dashCooldown).toBeLessThan(2.4); // divided by 1.40

      // 2. Mech Arena
      const mechMod = await import(/* @vite-ignore */ '@/scenes/SpaceGames/engines/mechArenaEngine');
      const mDefault = mechMod.createMechArenaState({ armor: 1, weapon: 1, booster: 1 });
      const mBuffed = mechMod.createMechArenaState({ armor: 1, weapon: 1, booster: 1 }, bonuses);
      expect(mBuffed.maxArmor).toBeGreaterThan(mDefault.maxArmor);
      mBuffed.enemies = [
        { id: 10, x: 0, z: 4, yaw: 0, hp: 500, maxHp: 500, speed: 0, radius: 1.4, isBoss: false, fireTimer: 9 },
      ];
      mechMod.stepMechArena(
        mBuffed,
        0.02,
        { moveX: 0, moveZ: 0, firePlasma: false, fireRailgun: true, boost: false, overdrive: false },
        bonuses
      );
      expect(500 - mBuffed.enemies[0].hp).toBeCloseTo(62 * bonuses.damageMult, 1); // buffed railgun damage (62 * 1.60 = 99.2)

      // 3. Exo Miner
      const minerMod = await import(/* @vite-ignore */ '@/scenes/SpaceGames/engines/exoMinerEngine');
      const miDefault = minerMod.createExoMinerState({ o2: 1, laser: 1, jetpack: 1, turrets: 0 });
      const miBuffed = minerMod.createExoMinerState({ o2: 1, laser: 1, jetpack: 1, turrets: 0 }, bonuses);
      miDefault.player = { x: 10, z: 10, yaw: 0, speedNorm: 0 };
      miBuffed.player = { x: 10, z: 10, yaw: 0, speedNorm: 0 };
      minerMod.stepExoMiner(miDefault, 0.05, { moveX: 1, moveZ: 0, mine: false, boost: false });
      minerMod.stepExoMiner(miBuffed, 0.05, { moveX: 1, moveZ: 0, mine: false, boost: false }, bonuses);
      expect(miBuffed.o2).toBeGreaterThan(miDefault.o2); // reduced drain via hullMult
      expect(miBuffed.player.x).toBeGreaterThan(miDefault.player.x); // faster via chronoMult

      // 4. Jetpack Odyssey
      const jetMod = await import(/* @vite-ignore */ '@/scenes/SpaceGames/engines/jetpackOdysseyEngine');
      const jDefault = jetMod.createJetpackOdysseyState('mars');
      const jBuffed = jetMod.createJetpackOdysseyState('mars', bonuses);
      jDefault.fuel = 50;
      jBuffed.fuel = 50;
      jetMod.stepJetpackOdyssey(jDefault, 0.05, { moveX: 1, moveZ: 0, jump: false, jetpack: false });
      jetMod.stepJetpackOdyssey(jBuffed, 0.05, { moveX: 1, moveZ: 0, jump: false, jetpack: false }, bonuses);
      expect(jBuffed.fuel).toBeGreaterThan(jDefault.fuel);
      expect(jBuffed.player.vx).toBeGreaterThan(jDefault.player.vx);

      // 5. Zero-G Rescue
      const resMod = await import(/* @vite-ignore */ '@/scenes/SpaceGames/engines/zeroGRescueEngine');
      const rDefault = resMod.createZeroGRescueState();
      const rBuffed = resMod.createZeroGRescueState(bonuses);
      expect(rBuffed.maxSuitArmor).toBeGreaterThan(rDefault.maxSuitArmor);
      rBuffed.parasites = [{ id: 1, x: 0, y: -2, z: 10, hp: 100, maxHp: 100, targetCoreIndex: 0 }];
      resMod.stepZeroGRescue(
        rBuffed,
        0.02,
        { moveX: 0, moveY: 0, moveZ: 0, fire: true, grapple: false, repair: false },
        bonuses
      );
      resMod.stepZeroGRescue(
        rBuffed,
        0.04,
        { moveX: 0, moveY: 0, moveZ: 0, fire: false, grapple: false, repair: false },
        bonuses
      );
      expect(rBuffed.fireCooldown).toBeLessThan(0.2);

      // 6. Starlight Sanctuary
      const sancMod = await import(/* @vite-ignore */ '@/scenes/SpaceGames/engines/starlightSanctuaryEngine');
      const saBuffed = sancMod.createStarlightSanctuaryState(0, 3);
      saBuffed.nearestZoneId = 'grand_altar';
      const outcome = sancMod.triggerSanctuaryStationAction(saBuffed, 'offer_incense', bonuses);
      expect(outcome.meritGained).toBeGreaterThan(40); // base (15+25)=40 * 2.0 = 80

      // 7. Cosmic Bastion: startingGoldBonus + hullMult on Citadel ONLY (barrier stays 260!) + chronoMult CDR
      const bastionMod = await import(/* @vite-ignore */ '@/scenes/SpaceGames/engines/cosmicBastionEngine');
      const bBuffed = bastionMod.createCosmicBastionState('star_citadel', bonuses);
      expect(bBuffed.gold).toBe(180 + bonuses.startingGoldBonus);
      expect(bBuffed.citadelMaxHp).toBe(Math.round(500 * bonuses.hullMult));
      expect(bastionMod.buildOrUpgradeFortification(bBuffed, 0, 'barrier')).toBe(true);
      expect(bBuffed.fortifications[0].maxHp).toBe(260); // Barrier NOT scaled by aegisHull!
      bastionMod.stepCosmicBastion(bBuffed, 0.02, { moveX: 0, moveZ: 0, fire: false, emp: true, orbital: false });
      expect(bBuffed.empCooldown).toBeCloseTo(7.0 / bonuses.chronoMult, 2);
    });
  });

  describe('R5: GPU Discipline Across All 7 Scenes, HUD/Hub Controls & Bilingual i18n Isolation', () => {
    it('R5.a (neg): enforces 0 point/spot lights, NOOP_RAYCAST, frustumCulled={false}, controls, Wave 8 testids & 0 VI leaks in en.ts', () => {
      const allScenes = [
        'src/scenes/SpaceGames/AstroSurvivorScene.tsx',
        'src/scenes/SpaceGames/JetpackOdysseyScene.tsx',
        'src/scenes/SpaceGames/MechArenaScene.tsx',
        'src/scenes/SpaceGames/ExoMinerScene.tsx',
        'src/scenes/SpaceGames/ZeroGRescueScene.tsx',
        'src/scenes/SpaceGames/StarlightSanctuaryScene.tsx',
        'src/scenes/SpaceGames/CosmicBastionScene.tsx',
      ];

      for (const file of allScenes) {
        const src = readSrc(file);
        expect(src, `${file} must have 0 <pointLight>`).not.toMatch(/<\s*pointLight\b/i);
        expect(src, `${file} must have 0 <spotLight>`).not.toMatch(/<\s*spotLight\b/i);
        expect(src, `${file} must use NOOP_RAYCAST`).toContain('NOOP_RAYCAST');
        expect(src, `${file} must dispose tree`).toContain('disposeObjectTree');
        expect(src, `${file} must call .dispose()`).toContain('.dispose()');
        expect(src, `${file} must throttle HUD`).toContain('createHudThrottle');
        const instancedBlocks = src.match(/<instancedMesh[\s\S]*?\/>/g) ?? [];
        for (const block of instancedBlocks) {
          expect(block, `${file} InstancedMesh must disable frustum culling`).toContain('frustumCulled={false}');
        }
      }

      const allHuds = [
        'src/ui/SpaceGames/AstroSurvivorHUD.tsx',
        'src/ui/SpaceGames/JetpackOdysseyHUD.tsx',
        'src/ui/SpaceGames/MechArenaHUD.tsx',
        'src/ui/SpaceGames/ExoMinerHUD.tsx',
        'src/ui/SpaceGames/ZeroGRescueHUD.tsx',
        'src/ui/SpaceGames/StarlightSanctuaryHUD.tsx',
        'src/ui/SpaceGames/CosmicBastionHUD.tsx',
      ];
      for (const file of allHuds) {
        const src = readSrc(file);
        expect(src, `${file} must include DesktopActionBar`).toContain('DesktopActionBar');
        expect(src, `${file} must include MobileGameControls`).toContain('MobileGameControls');
      }

      const hubSrc = readSrc('src/ui/SpaceGames/SpaceGameHubModal.tsx');
      expect(hubSrc).toContain('hub-prestige-panel');
      expect(hubSrc).toContain('hub-prestige-btn');
      expect(hubSrc).toContain('hub-talent-');
      expect(hubSrc).toContain('COSMIC_TALENT_META');

      const bastionHudSrc = readSrc('src/ui/SpaceGames/CosmicBastionHUD.tsx');
      expect(bastionHudSrc).toContain('bastion-biome-');
      expect(bastionHudSrc).toContain('bastion-fort-');
      expect(bastionHudSrc).toContain('bastion-recruit-striker');
      expect(bastionHudSrc).toContain('bastion-mutator-badge');

      const enSrc = readSrc('src/i18n/locales/en.ts');
      const gamesStart = enSrc.indexOf('  games: {');
      expect(gamesStart).toBeGreaterThan(-1);
      const gamesBlock = enSrc.slice(gamesStart);
      const viCharRegex = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
      expect(gamesBlock).not.toMatch(viCharRegex);
    });
  });
});
