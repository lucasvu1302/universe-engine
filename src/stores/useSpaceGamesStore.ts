import { create } from 'zustand';
import type {
  SanctuaryHairId,
  SanctuaryOutfitId,
  SanctuaryPetId,
  CosmicTalentKey,
  CosmicTalents,
  WorkshopGameKey,
} from '@/engine/progression/cosmicPrestigeMath';
import {
  calculateClaimableShards,
  calculateMilestoneShards,
  DEFAULT_COSMIC_TALENTS,
  getCosmicTalentCost,
  getWorkshopUpgradeCost,
} from '@/engine/progression/cosmicPrestigeMath';

export type ActiveSpaceGame =
  | 'none'
  | 'astro_survivor'
  | 'jetpack_odyssey'
  | 'mech_arena'
  | 'exo_miner'
  | 'zero_g_rescue'
  | 'starlight_sanctuary'
  | 'cosmic_bastion'
  | 'starship_fleet'
  | 'orbital_racing'
  | 'mars_colony';

export type GameRank = 'S' | 'A' | 'B' | 'C';
export type OdysseyWorldId = 'enceladus' | 'mars' | 'venus' | 'moon' | 'titan' | 'io';
export type RacingTrackId = 'mars_valles' | 'saturn_rings';
export type MechPaintId = 'cobalt' | 'crimson' | 'gold' | 'obsidian';
export type MechUpgradeKey = 'armor' | 'weapon' | 'booster';
export type MinerUpgradeKey = 'o2' | 'laser' | 'jetpack' | 'turrets';

export interface SpaceGamesProgress {
  survivorBestScore: number;
  survivorBestWave: number;
  survivorCredits: number;
  survivorUpgrades: { hull: number; plasma: number; magnet: number };
  odysseyBestTime: Record<OdysseyWorldId, number | null>;
  odysseyBestRank: Record<OdysseyWorldId, GameRank | null>;
  odysseyCredits: number;
  odysseyUpgrades: { thruster: number; tank: number; stabilizer: number };
  mechCredits: number;
  mechBestWave: number;
  mechUpgrades: Record<MechUpgradeKey, number>;
  mechPaint: MechPaintId;
  minerCredits: number;
  minerBestScore: number;
  minerUpgrades: Record<MinerUpgradeKey, number>;
  rescueBestScore: number;
  rescueBestRank: GameRank | null;
  rescueBestSector: number;
  rescueCredits: number;
  rescueUpgrades: { suit: number; rifle: number; repairTool: number };
  sanctuaryMerit: number;
  sanctuaryLotus: number;
  sanctuaryUnlockedItems: string[];
  sanctuaryOutfit: SanctuaryOutfitId;
  sanctuaryHair: SanctuaryHairId;
  sanctuaryPet: SanctuaryPetId;
  sanctuaryTitleIdx: number;
  bastionBestWave: number;
  bastionBestScore: number;
  bastionTotalKills: number;
  bastionCredits: number;
  bastionUpgrades: { core: number; firepower: number; treasury: number };
  fleetBestWave: number;
  fleetBestScore: number;
  racingBestLap: Record<RacingTrackId, number | null>;
  racingBestRank: Record<RacingTrackId, GameRank | null>;
  colonyBestSol: number;
  colonyBestPopulation: number;
  cosmicShards: number;
  prestigeCount: number;
  claimedLifetimeShards: number;
  cosmicTalents: CosmicTalents;
}

export interface GameResultPayload {
  score?: number;
  wave?: number;
  world?: OdysseyWorldId;
  timeSec?: number;
  rank?: GameRank;
  creditsEarned?: number;
  lotusEarned?: number;
  kills?: number;
  sector?: number;
  shardsEarned?: number;
  track?: RacingTrackId;
  lapTimeSec?: number;
  sol?: number;
  population?: number;
}

export const SPACE_GAMES_STORAGE_KEY = 'universe_space_games_v1';

const RANK_ORDER: Record<GameRank, number> = { C: 1, B: 2, A: 3, S: 4 };
const VALID_PAINTS = new Set<MechPaintId>(['cobalt', 'crimson', 'gold', 'obsidian']);
const VALID_RANKS = new Set<GameRank>(['S', 'A', 'B', 'C']);
const VALID_SANCTUARY_OUTFITS = new Set<SanctuaryOutfitId>([
  'astral_robe',
  'lotus_tunic',
  'commander_coat',
  'eva_suit',
]);
const VALID_SANCTUARY_HAIRS = new Set<SanctuaryHairId>(['short_sleek', 'topknot_zen', 'long_flowing']);
const VALID_SANCTUARY_PETS = new Set<SanctuaryPetId>(['none', 'lotus_spirit', 'nebula_crane', 'mini_tars']);

export function createDefaultSpaceGamesProgress(): SpaceGamesProgress {
  return {
    survivorBestScore: 0,
    survivorBestWave: 0,
    survivorCredits: 0,
    survivorUpgrades: { hull: 1, plasma: 1, magnet: 1 },
    odysseyBestTime: { enceladus: null, mars: null, venus: null, moon: null, titan: null, io: null },
    odysseyBestRank: { enceladus: null, mars: null, venus: null, moon: null, titan: null, io: null },
    odysseyCredits: 0,
    odysseyUpgrades: { thruster: 1, tank: 1, stabilizer: 1 },
    mechCredits: 0,
    mechBestWave: 0,
    mechUpgrades: { armor: 1, weapon: 1, booster: 1 },
    mechPaint: 'cobalt',
    minerCredits: 0,
    minerBestScore: 0,
    minerUpgrades: { o2: 1, laser: 1, jetpack: 1, turrets: 0 },
    rescueBestScore: 0,
    rescueBestRank: null,
    rescueBestSector: 1,
    rescueCredits: 0,
    rescueUpgrades: { suit: 1, rifle: 1, repairTool: 1 },
    sanctuaryMerit: 0,
    sanctuaryLotus: 3,
    sanctuaryUnlockedItems: [],
    sanctuaryOutfit: 'astral_robe',
    sanctuaryHair: 'short_sleek',
    sanctuaryPet: 'lotus_spirit',
    sanctuaryTitleIdx: 0,
    bastionBestWave: 0,
    bastionBestScore: 0,
    bastionTotalKills: 0,
    bastionCredits: 0,
    bastionUpgrades: { core: 1, firepower: 1, treasury: 1 },
    fleetBestWave: 0,
    fleetBestScore: 0,
    racingBestLap: { mars_valles: null, saturn_rings: null },
    racingBestRank: { mars_valles: null, saturn_rings: null },
    colonyBestSol: 0,
    colonyBestPopulation: 0,
    cosmicShards: 0,
    prestigeCount: 0,
    claimedLifetimeShards: 0,
    cosmicTalents: { ...DEFAULT_COSMIC_TALENTS },
  };
}

export function getMechUpgradeCost(currentLevel: number): number {
  const costs = [0, 100, 180, 280, 420];
  if (currentLevel < costs.length) return costs[currentLevel];
  return Math.round(420 * Math.pow(1.28, currentLevel - 4));
}

export function getMinerUpgradeCost(key: MinerUpgradeKey, currentLevel: number): number {
  if (key === 'turrets') {
    const turretCosts = [120, 220, 340];
    if (currentLevel < turretCosts.length) return turretCosts[currentLevel];
    return Math.round(340 * Math.pow(1.26, currentLevel - 2));
  }
  const suitCosts = [0, 80, 150, 240, 360];
  if (currentLevel < suitCosts.length) return suitCosts[currentLevel];
  return Math.round(360 * Math.pow(1.26, currentLevel - 4));
}

function safeNonNegInt(val: unknown, fallback = 0, max = 9999999): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(max, Math.floor(val)));
}

function safeClampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

function safeNullableTime(val: unknown): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return null;
  return Math.round(val * 100) / 100;
}

function safeNullableRank(val: unknown): GameRank | null {
  return typeof val === 'string' && VALID_RANKS.has(val as GameRank) ? (val as GameRank) : null;
}

export function readSpaceGamesStorage(): SpaceGamesProgress {
  const fallback = createDefaultSpaceGamesProgress();
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return fallback;
  }
  try {
    const raw = localStorage.getItem(SPACE_GAMES_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const rec = parsed as Record<string, unknown>;
    const odTime = (rec.odysseyBestTime ?? {}) as Record<string, unknown>;
    const odRank = (rec.odysseyBestRank ?? {}) as Record<string, unknown>;
    const mechUp = (rec.mechUpgrades ?? {}) as Record<string, unknown>;
    const minerUp = (rec.minerUpgrades ?? {}) as Record<string, unknown>;
    const survUp = (rec.survivorUpgrades ?? {}) as Record<string, unknown>;
    const bastUp = (rec.bastionUpgrades ?? {}) as Record<string, unknown>;
    const odUp = (rec.odysseyUpgrades ?? {}) as Record<string, unknown>;
    const resUp = (rec.rescueUpgrades ?? {}) as Record<string, unknown>;
    const racLap = (rec.racingBestLap ?? {}) as Record<string, unknown>;
    const racRank = (rec.racingBestRank ?? {}) as Record<string, unknown>;
    const talentsRaw = (rec.cosmicTalents ?? {}) as Record<string, unknown>;

    return {
      survivorBestScore: safeNonNegInt(rec.survivorBestScore, 0),
      survivorBestWave: safeNonNegInt(rec.survivorBestWave, 0, 999),
      survivorCredits: safeNonNegInt(rec.survivorCredits, 0),
      survivorUpgrades: {
        hull: safeClampInt(survUp.hull, 1, 9999, 1),
        plasma: safeClampInt(survUp.plasma, 1, 9999, 1),
        magnet: safeClampInt(survUp.magnet, 1, 9999, 1),
      },
      odysseyBestTime: {
        enceladus: safeNullableTime(odTime.enceladus),
        mars: safeNullableTime(odTime.mars),
        venus: safeNullableTime(odTime.venus),
        moon: safeNullableTime(odTime.moon),
        titan: safeNullableTime(odTime.titan),
        io: safeNullableTime(odTime.io),
      },
      odysseyBestRank: {
        enceladus: safeNullableRank(odRank.enceladus),
        mars: safeNullableRank(odRank.mars),
        venus: safeNullableRank(odRank.venus),
        moon: safeNullableRank(odRank.moon),
        titan: safeNullableRank(odRank.titan),
        io: safeNullableRank(odRank.io),
      },
      odysseyCredits: safeNonNegInt(rec.odysseyCredits, 0),
      odysseyUpgrades: {
        thruster: safeClampInt(odUp.thruster, 1, 9999, 1),
        tank: safeClampInt(odUp.tank, 1, 9999, 1),
        stabilizer: safeClampInt(odUp.stabilizer, 1, 9999, 1),
      },
      mechCredits: safeNonNegInt(rec.mechCredits, 0),
      mechBestWave: safeNonNegInt(rec.mechBestWave, 0, 9999),
      mechUpgrades: {
        armor: safeClampInt(mechUp.armor, 1, 9999, 1),
        weapon: safeClampInt(mechUp.weapon, 1, 9999, 1),
        booster: safeClampInt(mechUp.booster, 1, 9999, 1),
      },
      mechPaint:
        typeof rec.mechPaint === 'string' && VALID_PAINTS.has(rec.mechPaint as MechPaintId)
          ? (rec.mechPaint as MechPaintId)
          : 'cobalt',
      minerCredits: safeNonNegInt(rec.minerCredits, 0),
      minerBestScore: safeNonNegInt(rec.minerBestScore, 0),
      minerUpgrades: {
        o2: safeClampInt(minerUp.o2, 1, 9999, 1),
        laser: safeClampInt(minerUp.laser, 1, 9999, 1),
        jetpack: safeClampInt(minerUp.jetpack, 1, 9999, 1),
        turrets: safeClampInt(minerUp.turrets, 0, 9999, 0),
      },
      rescueBestScore: safeNonNegInt(rec.rescueBestScore, 0),
      rescueBestRank: safeNullableRank(rec.rescueBestRank),
      rescueBestSector: safeClampInt(rec.rescueBestSector, 1, 9999, 1),
      rescueCredits: safeNonNegInt(rec.rescueCredits, 0),
      rescueUpgrades: {
        suit: safeClampInt(resUp.suit, 1, 9999, 1),
        rifle: safeClampInt(resUp.rifle, 1, 9999, 1),
        repairTool: safeClampInt(resUp.repairTool, 1, 9999, 1),
      },
      sanctuaryMerit: safeNonNegInt(rec.sanctuaryMerit, 0),
      sanctuaryLotus: safeClampInt(rec.sanctuaryLotus, 0, 99999, 3),
      sanctuaryUnlockedItems: Array.isArray(rec.sanctuaryUnlockedItems)
        ? Array.from(
            new Set(
              rec.sanctuaryUnlockedItems.filter((x): x is string => typeof x === 'string' && x.length > 0)
            )
          ).slice(0, 64)
        : [],
      sanctuaryOutfit:
        typeof rec.sanctuaryOutfit === 'string' && VALID_SANCTUARY_OUTFITS.has(rec.sanctuaryOutfit as SanctuaryOutfitId)
          ? (rec.sanctuaryOutfit as SanctuaryOutfitId)
          : 'astral_robe',
      sanctuaryHair:
        typeof rec.sanctuaryHair === 'string' && VALID_SANCTUARY_HAIRS.has(rec.sanctuaryHair as SanctuaryHairId)
          ? (rec.sanctuaryHair as SanctuaryHairId)
          : 'short_sleek',
      sanctuaryPet:
        typeof rec.sanctuaryPet === 'string' && VALID_SANCTUARY_PETS.has(rec.sanctuaryPet as SanctuaryPetId)
          ? (rec.sanctuaryPet as SanctuaryPetId)
          : 'lotus_spirit',
      sanctuaryTitleIdx: safeClampInt(rec.sanctuaryTitleIdx, 0, 9999, 0),
      bastionBestWave: safeNonNegInt(rec.bastionBestWave, 0, 9999),
      bastionBestScore: safeNonNegInt(rec.bastionBestScore, 0),
      bastionTotalKills: safeNonNegInt(rec.bastionTotalKills, 0),
      bastionCredits: safeNonNegInt(rec.bastionCredits, 0),
      bastionUpgrades: {
        core: safeClampInt(bastUp.core, 1, 9999, 1),
        firepower: safeClampInt(bastUp.firepower, 1, 9999, 1),
        treasury: safeClampInt(bastUp.treasury, 1, 9999, 1),
      },
      fleetBestWave: safeNonNegInt(rec.fleetBestWave, 0, 9999),
      fleetBestScore: safeNonNegInt(rec.fleetBestScore, 0),
      racingBestLap: {
        mars_valles: safeNullableTime(racLap.mars_valles),
        saturn_rings: safeNullableTime(racLap.saturn_rings),
      },
      racingBestRank: {
        mars_valles: safeNullableRank(racRank.mars_valles),
        saturn_rings: safeNullableRank(racRank.saturn_rings),
      },
      colonyBestSol: safeNonNegInt(rec.colonyBestSol, 0, 99999),
      colonyBestPopulation: safeNonNegInt(rec.colonyBestPopulation, 0, 999999),
      cosmicShards: safeNonNegInt(rec.cosmicShards, 0),
      prestigeCount: safeNonNegInt(rec.prestigeCount, 0, 999999),
      claimedLifetimeShards: safeNonNegInt(rec.claimedLifetimeShards, 0),
      cosmicTalents: {
        starfirePower: safeNonNegInt(talentsRaw.starfirePower, 0, 9999),
        aegisHull: safeNonNegInt(talentsRaw.aegisHull, 0, 9999),
        quantumEconomy: safeNonNegInt(talentsRaw.quantumEconomy, 0, 9999),
        chronoDrive: safeNonNegInt(talentsRaw.chronoDrive, 0, 9999),
      },
    };
  } catch {
    return fallback;
  }
}

export function writeSpaceGamesStorage(progress: SpaceGamesProgress): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return;
  }
  try {
    localStorage.setItem(SPACE_GAMES_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export interface SpaceGamesStoreState {
  activeSpaceGame: ActiveSpaceGame;
  gameHubOpen: boolean;
  gameProgress: SpaceGamesProgress;

  setActiveSpaceGame: (game: ActiveSpaceGame) => void;
  setGameHubOpen: (open: boolean) => void;
  loadSpaceGamesProgress: () => SpaceGamesProgress;
  recordGameResult: (game: Exclude<ActiveSpaceGame, 'none'>, payload: GameResultPayload) => void;
  purchaseMechUpgrade: (key: MechUpgradeKey) => boolean;
  purchaseMinerUpgrade: (key: MinerUpgradeKey) => boolean;
  setMechPaint: (paint: MechPaintId) => void;
  setSanctuaryCustomization: (patch: { outfit?: SanctuaryOutfitId; hair?: SanctuaryHairId; pet?: SanctuaryPetId }) => void;
  performCosmicPrestige: () => boolean;
  purchaseCosmicTalent: (key: CosmicTalentKey) => boolean;
  purchaseWorkshopUpgrade: (game: WorkshopGameKey, key: string) => boolean;
  purchaseSanctuaryLotusItem: (itemId: string, costLotus: number) => boolean;
  resetGameProgress: () => void;
}

export const useSpaceGamesStore = create<SpaceGamesStoreState>((set) => ({
  activeSpaceGame: 'none',
  gameHubOpen: false,
  gameProgress: readSpaceGamesStorage(),

  setActiveSpaceGame: (game) => set({ activeSpaceGame: game }),
  setGameHubOpen: (open) => set({ gameHubOpen: open }),
  loadSpaceGamesProgress: () => {
    const loaded = readSpaceGamesStorage();
    set({ gameProgress: loaded });
    return loaded;
  },
  recordGameResult: (game, payload) =>
    set((state) => {
      const prev = state.gameProgress;
      const next: SpaceGamesProgress = {
        ...prev,
        odysseyBestTime: { ...prev.odysseyBestTime },
        odysseyBestRank: { ...prev.odysseyBestRank },
        odysseyUpgrades: { ...prev.odysseyUpgrades },
        survivorUpgrades: { ...prev.survivorUpgrades },
        bastionUpgrades: { ...prev.bastionUpgrades },
        rescueUpgrades: { ...prev.rescueUpgrades },
        mechUpgrades: { ...prev.mechUpgrades },
        minerUpgrades: { ...prev.minerUpgrades },
        sanctuaryUnlockedItems: [...prev.sanctuaryUnlockedItems],
        racingBestLap: { ...prev.racingBestLap },
        racingBestRank: { ...prev.racingBestRank },
        cosmicTalents: { ...prev.cosmicTalents },
      };

      if (typeof payload.shardsEarned === 'number' && Number.isFinite(payload.shardsEarned) && payload.shardsEarned > 0) {
        next.cosmicShards = prev.cosmicShards + Math.floor(payload.shardsEarned);
      }

      if (game === 'astro_survivor') {
        if (typeof payload.score === 'number' && Number.isFinite(payload.score)) {
          next.survivorBestScore = Math.max(prev.survivorBestScore, Math.floor(payload.score));
        }
        if (typeof payload.wave === 'number' && Number.isFinite(payload.wave)) {
          next.survivorBestWave = Math.max(prev.survivorBestWave, Math.floor(payload.wave));
        }
        if (typeof payload.creditsEarned === 'number' && Number.isFinite(payload.creditsEarned) && payload.creditsEarned > 0) {
          next.survivorCredits = prev.survivorCredits + Math.floor(payload.creditsEarned);
        }
      } else if (game === 'jetpack_odyssey') {
        if (typeof payload.creditsEarned === 'number' && Number.isFinite(payload.creditsEarned) && payload.creditsEarned > 0) {
          next.odysseyCredits = prev.odysseyCredits + Math.floor(payload.creditsEarned);
        }
        if (payload.world) {
          const w = payload.world;
          if (typeof payload.timeSec === 'number' && Number.isFinite(payload.timeSec) && payload.timeSec > 0) {
            const rounded = Math.round(payload.timeSec * 100) / 100;
            const oldTime = prev.odysseyBestTime[w];
            if (oldTime === null || rounded < oldTime) {
              next.odysseyBestTime[w] = rounded;
            }
          }
          if (payload.rank) {
            const oldRank = prev.odysseyBestRank[w];
            if (!oldRank || RANK_ORDER[payload.rank] > RANK_ORDER[oldRank]) {
              next.odysseyBestRank[w] = payload.rank;
            }
          }
        }
      } else if (game === 'mech_arena') {
        if (typeof payload.creditsEarned === 'number' && Number.isFinite(payload.creditsEarned) && payload.creditsEarned > 0) {
          next.mechCredits = prev.mechCredits + Math.floor(payload.creditsEarned);
        }
        if (typeof payload.wave === 'number' && Number.isFinite(payload.wave)) {
          next.mechBestWave = Math.max(prev.mechBestWave, Math.floor(payload.wave));
        }
      } else if (game === 'exo_miner') {
        if (typeof payload.creditsEarned === 'number' && Number.isFinite(payload.creditsEarned) && payload.creditsEarned > 0) {
          next.minerCredits = prev.minerCredits + Math.floor(payload.creditsEarned);
        }
        if (typeof payload.score === 'number' && Number.isFinite(payload.score)) {
          next.minerBestScore = Math.max(prev.minerBestScore, Math.floor(payload.score));
        }
      } else if (game === 'zero_g_rescue') {
        if (typeof payload.creditsEarned === 'number' && Number.isFinite(payload.creditsEarned) && payload.creditsEarned > 0) {
          next.rescueCredits = prev.rescueCredits + Math.floor(payload.creditsEarned);
        }
        if (typeof payload.score === 'number' && Number.isFinite(payload.score)) {
          next.rescueBestScore = Math.max(prev.rescueBestScore, Math.floor(payload.score));
        }
        if (typeof payload.sector === 'number' && Number.isFinite(payload.sector)) {
          next.rescueBestSector = Math.max(prev.rescueBestSector, Math.floor(payload.sector));
        }
        if (payload.rank) {
          const oldRank = prev.rescueBestRank;
          if (!oldRank || RANK_ORDER[payload.rank] > RANK_ORDER[oldRank]) {
            next.rescueBestRank = payload.rank;
          }
        }
      } else if (game === 'starlight_sanctuary') {
        if (typeof payload.creditsEarned === 'number' && Number.isFinite(payload.creditsEarned) && payload.creditsEarned > 0) {
          next.sanctuaryMerit = prev.sanctuaryMerit + Math.floor(payload.creditsEarned);
          next.sanctuaryTitleIdx =
            next.sanctuaryMerit >= 400
              ? 3 + Math.floor((next.sanctuaryMerit - 400) / 100)
              : next.sanctuaryMerit >= 180
              ? 2
              : next.sanctuaryMerit >= 60
              ? 1
              : 0;
        }
        if (typeof payload.lotusEarned === 'number' && Number.isFinite(payload.lotusEarned) && payload.lotusEarned > 0) {
          next.sanctuaryLotus = prev.sanctuaryLotus + Math.floor(payload.lotusEarned);
        }
      } else if (game === 'cosmic_bastion') {
        if (typeof payload.creditsEarned === 'number' && Number.isFinite(payload.creditsEarned) && payload.creditsEarned > 0) {
          next.bastionCredits = prev.bastionCredits + Math.floor(payload.creditsEarned);
        }
        if (typeof payload.wave === 'number' && Number.isFinite(payload.wave)) {
          next.bastionBestWave = Math.max(prev.bastionBestWave, Math.floor(payload.wave));
        }
        if (typeof payload.score === 'number' && Number.isFinite(payload.score)) {
          next.bastionBestScore = Math.max(prev.bastionBestScore, Math.floor(payload.score));
        }
        if (typeof payload.kills === 'number' && Number.isFinite(payload.kills) && payload.kills > 0) {
          next.bastionTotalKills = prev.bastionTotalKills + Math.floor(payload.kills);
        }
      } else if (game === 'starship_fleet') {
        if (typeof payload.wave === 'number' && Number.isFinite(payload.wave)) {
          next.fleetBestWave = Math.max(prev.fleetBestWave, Math.floor(payload.wave));
        }
        if (typeof payload.score === 'number' && Number.isFinite(payload.score)) {
          next.fleetBestScore = Math.max(prev.fleetBestScore, Math.floor(payload.score));
        }
      } else if (game === 'orbital_racing' && payload.track) {
        const tr = payload.track;
        if (typeof payload.lapTimeSec === 'number' && Number.isFinite(payload.lapTimeSec) && payload.lapTimeSec > 0) {
          const rounded = Math.round(payload.lapTimeSec * 100) / 100;
          const oldLap = prev.racingBestLap[tr];
          if (oldLap === null || rounded < oldLap) {
            next.racingBestLap[tr] = rounded;
          }
        }
        if (payload.rank) {
          const oldRank = prev.racingBestRank[tr];
          if (!oldRank || RANK_ORDER[payload.rank] > RANK_ORDER[oldRank]) {
            next.racingBestRank[tr] = payload.rank;
          }
        }
      } else if (game === 'mars_colony') {
        if (typeof payload.sol === 'number' && Number.isFinite(payload.sol)) {
          next.colonyBestSol = Math.max(prev.colonyBestSol, Math.floor(payload.sol));
        }
        if (typeof payload.population === 'number' && Number.isFinite(payload.population)) {
          next.colonyBestPopulation = Math.max(prev.colonyBestPopulation, Math.floor(payload.population));
        }
      }

      writeSpaceGamesStorage(next);
      return { gameProgress: next };
    }),
  purchaseMechUpgrade: (key) => {
    let success = false;
    set((state) => {
      const curLv = state.gameProgress.mechUpgrades[key];
      const cost = getMechUpgradeCost(curLv);
      if (state.gameProgress.mechCredits < cost) return state;
      success = true;
      const next: SpaceGamesProgress = {
        ...state.gameProgress,
        mechCredits: state.gameProgress.mechCredits - cost,
        mechUpgrades: {
          ...state.gameProgress.mechUpgrades,
          [key]: curLv + 1,
        },
      };
      writeSpaceGamesStorage(next);
      return { gameProgress: next };
    });
    return success;
  },
  purchaseMinerUpgrade: (key) => {
    let success = false;
    set((state) => {
      const curLv = state.gameProgress.minerUpgrades[key];
      const cost = getMinerUpgradeCost(key, curLv);
      if (state.gameProgress.minerCredits < cost) return state;
      success = true;
      const next: SpaceGamesProgress = {
        ...state.gameProgress,
        minerCredits: state.gameProgress.minerCredits - cost,
        minerUpgrades: {
          ...state.gameProgress.minerUpgrades,
          [key]: curLv + 1,
        },
      };
      writeSpaceGamesStorage(next);
      return { gameProgress: next };
    });
    return success;
  },
  setMechPaint: (paint) =>
    set((state) => {
      if (!VALID_PAINTS.has(paint)) return state;
      const next: SpaceGamesProgress = {
        ...state.gameProgress,
        mechPaint: paint,
      };
      writeSpaceGamesStorage(next);
      return { gameProgress: next };
    }),
  setSanctuaryCustomization: (patch) =>
    set((state) => {
      const next: SpaceGamesProgress = {
        ...state.gameProgress,
        sanctuaryOutfit:
          patch.outfit && VALID_SANCTUARY_OUTFITS.has(patch.outfit)
            ? patch.outfit
            : state.gameProgress.sanctuaryOutfit,
        sanctuaryHair:
          patch.hair && VALID_SANCTUARY_HAIRS.has(patch.hair)
            ? patch.hair
            : state.gameProgress.sanctuaryHair,
        sanctuaryPet:
          patch.pet && VALID_SANCTUARY_PETS.has(patch.pet)
            ? patch.pet
            : state.gameProgress.sanctuaryPet,
      };
      writeSpaceGamesStorage(next);
      return { gameProgress: next };
    }),
  performCosmicPrestige: () => {
    let success = false;
    set((state) => {
      const prev = state.gameProgress;
      const claimable = calculateClaimableShards(prev);
      if (claimable < 5) return state;
      success = true;
      const next: SpaceGamesProgress = {
        ...prev,
        odysseyBestTime: { ...prev.odysseyBestTime },
        odysseyBestRank: { ...prev.odysseyBestRank },
        cosmicTalents: { ...prev.cosmicTalents },
        cosmicShards: prev.cosmicShards + claimable,
        claimedLifetimeShards: Math.max(prev.claimedLifetimeShards, calculateMilestoneShards(prev)),
        prestigeCount: prev.prestigeCount + 1,
        mechCredits: 0,
        mechUpgrades: { armor: 1, weapon: 1, booster: 1 },
        minerCredits: 0,
        minerUpgrades: { o2: 1, laser: 1, jetpack: 1, turrets: 0 },
      };
      writeSpaceGamesStorage(next);
      return { gameProgress: next };
    });
    return success;
  },
  purchaseCosmicTalent: (key) => {
    let success = false;
    set((state) => {
      const prev = state.gameProgress;
      const curLv = prev.cosmicTalents[key] ?? 0;
      const cost = getCosmicTalentCost(curLv);
      if (prev.cosmicShards < cost) return state;
      success = true;
      const next: SpaceGamesProgress = {
        ...prev,
        cosmicShards: prev.cosmicShards - cost,
        cosmicTalents: {
          ...prev.cosmicTalents,
          [key]: curLv + 1,
        },
      };
      writeSpaceGamesStorage(next);
      return { gameProgress: next };
    });
    return success;
  },
  purchaseWorkshopUpgrade: (game, key) => {
    let success = false;
    set((state) => {
      const prev = state.gameProgress;
      const creditsFieldMap = {
        survivor: 'survivorCredits',
        bastion: 'bastionCredits',
        odyssey: 'odysseyCredits',
        rescue: 'rescueCredits',
      } as const;
      const upgradesFieldMap = {
        survivor: 'survivorUpgrades',
        bastion: 'bastionUpgrades',
        odyssey: 'odysseyUpgrades',
        rescue: 'rescueUpgrades',
      } as const;
      const creditsField = creditsFieldMap[game];
      const upgradesField = upgradesFieldMap[game];
      const upgradesObj = prev[upgradesField] as Record<string, number>;
      if (!(key in upgradesObj)) return state;
      const curLv = upgradesObj[key];
      const cost = getWorkshopUpgradeCost(curLv);
      if (prev[creditsField] < cost) return state;
      success = true;
      const next: SpaceGamesProgress = {
        ...prev,
        [creditsField]: prev[creditsField] - cost,
        [upgradesField]: {
          ...upgradesObj,
          [key]: curLv + 1,
        },
      };
      writeSpaceGamesStorage(next);
      return { gameProgress: next };
    });
    return success;
  },
  purchaseSanctuaryLotusItem: (itemId, costLotus) => {
    let success = false;
    set((state) => {
      const prev = state.gameProgress;
      const safeCost = Math.max(0, Math.floor(Number.isFinite(costLotus) ? costLotus : 0));
      if (!itemId || prev.sanctuaryUnlockedItems.includes(itemId) || prev.sanctuaryLotus < safeCost) {
        return state;
      }
      success = true;
      const next: SpaceGamesProgress = {
        ...prev,
        sanctuaryLotus: prev.sanctuaryLotus - safeCost,
        sanctuaryUnlockedItems: [...prev.sanctuaryUnlockedItems, itemId],
      };
      writeSpaceGamesStorage(next);
      return { gameProgress: next };
    });
    return success;
  },
  resetGameProgress: () => {
    const fresh = createDefaultSpaceGamesProgress();
    writeSpaceGamesStorage(fresh);
    set({ gameProgress: fresh });
  },
}));
