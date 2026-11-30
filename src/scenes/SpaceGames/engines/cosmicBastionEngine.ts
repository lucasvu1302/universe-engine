import type { DefenseTowerType } from '@/scenes/SpaceGames/shared/CharacterModels';
import { createGameChannel } from '@/scenes/SpaceGames/shared/gameRuntimeBus';

export type BastionTowerType = DefenseTowerType;
export type BastionStatKey = 'heroWeapon' | 'citadelArmor' | 'orbitalPower' | 'goldBoost';
export type BastionEvolutionId =
  | 'gatling'
  | 'prism'
  | 'singularity'
  | 'napalm'
  | 'stormlord'
  | 'arc_overload'
  | 'hypervelocity'
  | 'orbital_lance';
export type BastionFortificationKind = 'barrier' | 'minefield';
export type BastionDroneRole = 'striker' | 'medic';
export type BastionBiomeId = 'star_citadel' | 'mars_iron' | 'europa_cryo' | 'io_volcanic';
export type BastionMutatorId = 'meteor_shower' | 'ion_tempest' | 'armored_legion' | 'frenzy_swarm';

export interface BastionTalentInput {
  damageMult?: number;
  hullMult?: number;
  econMult?: number;
  chronoMult?: number;
  startingGoldBonus?: number;
}

export interface BastionTowerMeta {
  type: BastionTowerType;
  cost: number;
  range: number;
  damage: number;
  fireInterval: number;
  splashRadius: number;
  chainCount: number;
  slowRatio: number;
  piercing: boolean;
  nameVi: string;
  nameEn: string;
  roleVi: string;
  roleEn: string;
  accent: string;
}

export const BASTION_TOWER_SPECS: Record<BastionTowerType, BastionTowerMeta> = {
  pulse: {
    type: 'pulse',
    cost: 60,
    range: 11.5,
    damage: 22,
    fireInterval: 0.34,
    splashRadius: 0,
    chainCount: 1,
    slowRatio: 0,
    piercing: false,
    nameVi: 'Tháp Laser Xung',
    nameEn: 'Pulse Laser Turret',
    roleVi: 'Bắn nhanh đơn mục tiêu',
    roleEn: 'Rapid-fire defense',
    accent: '#22d3ee',
  },
  mortar: {
    type: 'mortar',
    cost: 100,
    range: 14.5,
    damage: 48,
    fireInterval: 1.25,
    splashRadius: 3.6,
    chainCount: 1,
    slowRatio: 0,
    piercing: false,
    nameVi: 'Pháo Plasma Lan',
    nameEn: 'Plasma Mortar',
    roleVi: 'Nổ lan quét bầy quái',
    roleEn: 'Heavy AoE splash',
    accent: '#fb923c',
  },
  tesla: {
    type: 'tesla',
    cost: 90,
    range: 10.5,
    damage: 26,
    fireInterval: 0.72,
    splashRadius: 0,
    chainCount: 3,
    slowRatio: 0.45,
    piercing: false,
    nameVi: 'Tháp Sét Tesla',
    nameEn: 'Tesla Arc Coil',
    roleVi: 'Sét truyền 3 mục tiêu & làm chậm',
    roleEn: '3-target chain + 45% slow',
    accent: '#a855f7',
  },
  railgun: {
    type: 'railgun',
    cost: 130,
    range: 19.5,
    damage: 115,
    fireInterval: 1.45,
    splashRadius: 0,
    chainCount: 1,
    slowRatio: 0,
    piercing: true,
    nameVi: 'Pháo Railgun Xuyên',
    nameEn: 'Piercing Railgun',
    roleVi: 'Tầm xa xuyên giáp diệt Boss',
    roleEn: 'Long-range Boss sniper',
    accent: '#f43f5e',
  },
};

export const BASTION_TOWER_TYPES: BastionTowerType[] = ['pulse', 'mortar', 'tesla', 'railgun'];

export const BASTION_EVOLUTION_COST = 120;

export const BASTION_EVOLUTION_BRANCHES: Record<BastionTowerType, [BastionEvolutionId, BastionEvolutionId]> = {
  pulse: ['gatling', 'prism'],
  mortar: ['singularity', 'napalm'],
  tesla: ['stormlord', 'arc_overload'],
  railgun: ['hypervelocity', 'orbital_lance'],
};

export const BASTION_BIOMES: BastionBiomeId[] = [
  'star_citadel',
  'mars_iron',
  'europa_cryo',
  'io_volcanic',
];

export const BASTION_FORTIFICATION_SLOTS: ReadonlyArray<{ id: number; label: string; x: number; z: number }> = [
  { id: 0, label: 'G1', x: 0, z: -17.5 },
  { id: 1, label: 'G2', x: 17.5, z: 0 },
  { id: 2, label: 'G3', x: 0, z: 17.5 },
  { id: 3, label: 'G4', x: -17.5, z: 0 },
];

export const BASTION_BARRIER_BUILD_COST = 75;
export const BASTION_MINEFIELD_BUILD_COST = 65;
export const BASTION_FORTIFICATION_UPGRADE_COST = 50;
export const BASTION_DRONE_STRIKER_COST = 110;
export const BASTION_DRONE_MEDIC_COST = 120;

const MUTATOR_CYCLE: readonly BastionMutatorId[] = [
  'meteor_shower',
  'ion_tempest',
  'armored_legion',
  'frenzy_swarm',
];

export interface BastionTowerInstance {
  type: BastionTowerType;
  level: number;
  investedGold: number;
  cooldown: number;
  yaw: number;
  evolution: BastionEvolutionId | null;
}

export interface BastionTowerPad {
  id: number;
  label: string;
  x: number;
  z: number;
  tower: BastionTowerInstance | null;
}

export interface BastionFortificationSlot {
  id: number;
  label: string;
  x: number;
  z: number;
  kind: BastionFortificationKind | null;
  level: number;
  hp: number;
  maxHp: number;
  charges: number;
  investedGold: number;
  cooldown?: number;
}

export interface BastionDrone {
  id: number;
  role: BastionDroneRole;
  x: number;
  z: number;
  cooldown: number;
}

export interface BastionEnemy {
  id: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  goldValue: number;
  isBoss: boolean;
  variant: 'stalker' | 'ravager' | 'beetle' | 'boss';
  attackTimer: number;
  slowTimer: number;
  slowRatio?: number;
  hitFlash?: number;
}

export interface BastionBullet {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  life: number;
}

export interface BastionTowerShot {
  id: number;
  towerType: BastionTowerType;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  life: number;
}

export interface BastionOrbitalBlast {
  id: number;
  x: number;
  z: number;
  radius: number;
  life: number;
}

export interface BastionStepEvents {
  shot: boolean;
  towerFired: boolean;
  empTriggered: boolean;
  orbitalTriggered: boolean;
  hitPoints: Array<{ x: number; z: number; color?: string }>;
  killPoints: Array<{ x: number; z: number; isBoss: boolean }>;
  towerShots: Array<{ towerType: BastionTowerType; x1: number; z1: number; x2: number; z2: number }>;
  orbitalStrikes: Array<{ x: number; z: number; radius: number }>;
  droneShots: Array<{ role: BastionDroneRole; x1: number; z1: number; x2: number; z2: number }>;
  mineBlasts: Array<{ x: number; z: number; radius: number }>;
  hazardStrikes: Array<{ kind: 'lava' | 'meteor'; x: number; z: number; radius: number }>;
  gameOver: boolean;
}

export interface CosmicBastionState {
  phase: 'playing' | 'game_over';
  biome: BastionBiomeId;
  bonuses: Required<BastionTalentInput>;
  wave: number;
  wavePrepTimer: number;
  spawnQueue: number;
  spawnTimer: number;
  elapsedSec: number;
  gold: number;
  score: number;
  kills: number;
  citadelHp: number;
  citadelMaxHp: number;
  player: { x: number; z: number; yaw: number; speedNorm: number };
  fireCooldown: number;
  empCooldown: number;
  orbitalCooldown: number;
  lavaTimer: number;
  meteorTimer: number;
  selectedPadId: number;
  upgrades: Record<BastionStatKey, number>;
  pads: BastionTowerPad[];
  fortifications: BastionFortificationSlot[];
  drones: BastionDrone[];
  droneLevel: number;
  enemies: BastionEnemy[];
  bullets: BastionBullet[];
  towerShots: BastionTowerShot[];
  orbitalBlasts: BastionOrbitalBlast[];
  nextEntityId: number;
}

export interface CosmicBastionHudSnapshot {
  phase: 'playing' | 'game_over';
  biome: BastionBiomeId;
  activeMutator: BastionMutatorId | null;
  wave: number;
  gold: number;
  score: number;
  kills: number;
  citadelHp: number;
  citadelMaxHp: number;
  empReadyRatio: number;
  orbitalReadyRatio: number;
  selectedPadId: number;
  nearestPadId: number;
  waveInProgress: boolean;
  nextWaveInSec: number;
  bossHpRatio: number | null;
  droneLevel: number;
  droneUpgradeCost: number;
  drones: Array<{ id: number; role: BastionDroneRole }>;
  upgrades: Record<BastionStatKey, number>;
  pads: Array<{
    id: number;
    label: string;
    towerType: BastionTowerType | null;
    level: number;
    evolution: BastionEvolutionId | null;
    upgradeCost: number;
    sellRefund: number;
  }>;
  fortifications: Array<{
    id: number;
    label: string;
    kind: BastionFortificationKind | null;
    level: number;
    hp: number;
    maxHp: number;
    charges: number;
    upgradeCost: number;
    clearRefund: number;
  }>;
}

export type CosmicBastionCommand =
  | { type: 'build_tower'; padId: number; towerType: BastionTowerType }
  | { type: 'upgrade_tower'; padId: number }
  | { type: 'sell_tower'; padId: number }
  | { type: 'evolve_tower'; padId: number; branch: BastionEvolutionId }
  | { type: 'build_fort'; slotId: number; kind: BastionFortificationKind }
  | { type: 'clear_fort'; slotId: number }
  | { type: 'recruit_drone'; role: BastionDroneRole }
  | { type: 'upgrade_drones' }
  | { type: 'switch_biome'; biome: BastionBiomeId }
  | { type: 'upgrade_stat'; stat: BastionStatKey }
  | { type: 'select_pad'; padId: number }
  | { type: 'call_wave' }
  | { type: 'set_paused'; paused: boolean }
  | { type: 'restart' };

export const BASTION_ARENA_RADIUS = 26;
export const BASTION_CITADEL_RADIUS = 2.8;

export const BASTION_SPAWN_GATES: ReadonlyArray<{ x: number; z: number }> = [
  { x: 0, z: -24 },
  { x: 24, z: 0 },
  { x: 0, z: 24 },
  { x: -24, z: 0 },
];

const PAD_COORDS: ReadonlyArray<{ id: number; label: string; x: number; z: number }> = [
  { id: 0, label: 'P1', x: -5.8, z: -5.8 },
  { id: 1, label: 'P2', x: 5.8, z: -5.8 },
  { id: 2, label: 'P3', x: 5.8, z: 5.8 },
  { id: 3, label: 'P4', x: -5.8, z: 5.8 },
  { id: 4, label: 'P5', x: 0, z: -12.5 },
  { id: 5, label: 'P6', x: 12.5, z: 0 },
  { id: 6, label: 'P7', x: 0, z: 12.5 },
  { id: 7, label: 'P8', x: -12.5, z: 0 },
];

function normalizeTalentBonuses(bonuses?: BastionTalentInput): Required<BastionTalentInput> {
  return {
    damageMult: bonuses?.damageMult ?? 1,
    hullMult: bonuses?.hullMult ?? 1,
    econMult: bonuses?.econMult ?? 1,
    chronoMult: bonuses?.chronoMult ?? 1,
    startingGoldBonus: bonuses?.startingGoldBonus ?? 0,
  };
}

function getBiomeGoldMult(biome: BastionBiomeId): number {
  if (biome === 'io_volcanic') return 1.25;
  if (biome === 'mars_iron' || biome === 'europa_cryo') return 1.15;
  return 1.0;
}

function applyEnemySlow(e: BastionEnemy, ratio: number, duration: number): void {
  e.slowRatio = e.slowTimer > 0 ? Math.max(e.slowRatio ?? 0.45, ratio) : ratio;
  e.slowTimer = Math.max(e.slowTimer, duration);
}

function resetFortificationSlot(slot: BastionFortificationSlot): void {
  slot.kind = null;
  slot.level = 0;
  slot.hp = 0;
  slot.maxHp = 0;
  slot.charges = 0;
  slot.investedGold = 0;
  slot.cooldown = 0;
}

function findNearestEnemyToCore(enemies: BastionEnemy[]): BastionEnemy | null {
  let nearest: BastionEnemy | null = null;
  let bestDist = Infinity;
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x, e.z);
    if (d < bestDist) {
      bestDist = d;
      nearest = e;
    }
  }
  return nearest;
}

export function getActiveBastionMutator(wave: number): BastionMutatorId | null {
  if (wave < 5) return null;
  return MUTATOR_CYCLE[Math.floor((wave - 5) / 5) % MUTATOR_CYCLE.length];
}

export function getBastionTowerUpgradeCost(type: BastionTowerType, currentLevel: number): number {
  const base = BASTION_TOWER_SPECS[type].cost;
  return Math.round(base * (0.7 + currentLevel * 0.55));
}

export function getBastionStatUpgradeCost(stat: BastionStatKey, currentLevel: number): number {
  const base =
    stat === 'heroWeapon' ? 75 : stat === 'citadelArmor' ? 85 : stat === 'orbitalPower' ? 95 : 110;
  return Math.round(base * Math.pow(1.26, Math.max(0, currentLevel - 1)));
}

export function getBastionDroneUpgradeCost(droneLevel: number): number {
  return Math.round(95 * Math.pow(1.28, Math.max(0, droneLevel - 1)));
}

function enqueueWave(state: CosmicBastionState): void {
  const baseQueue = 6 + state.wave * 3;
  const mutator = getActiveBastionMutator(state.wave);
  state.spawnQueue = mutator === 'frenzy_swarm' ? Math.floor(baseQueue * 1.3) : baseQueue;
  state.spawnTimer = 0.25;
  state.wavePrepTimer = 0;
  if (state.wave % 5 === 0 && !state.enemies.some((e) => e.isBoss)) {
    spawnBastionEnemy(state, true);
  }
}

function spawnBastionEnemy(state: CosmicBastionState, isBoss: boolean): void {
  const gate = BASTION_SPAWN_GATES[state.nextEntityId % BASTION_SPAWN_GATES.length];
  const jitter = ((state.nextEntityId % 5) - 2) * 0.9;
  const x = gate.x === 0 ? jitter : gate.x;
  const z = gate.z === 0 ? jitter : gate.z;

  const waveScale = 1 + (state.wave - 1) * 0.28;
  const roll = state.nextEntityId % 3;
  const variant: BastionEnemy['variant'] = isBoss
    ? 'boss'
    : roll === 0
    ? 'stalker'
    : roll === 1
    ? 'ravager'
    : 'beetle';

  const mutator = getActiveBastionMutator(state.wave);
  let baseHp = isBoss ? 480 * waveScale : variant === 'ravager' ? 68 * waveScale : 44 * waveScale;
  if (state.biome === 'io_volcanic') baseHp *= 1.15;
  if (mutator === 'armored_legion') baseHp *= 1.35;
  if (mutator === 'frenzy_swarm' && !isBoss) baseHp *= 0.85;

  const baseSpeed = isBoss ? 2.15 : variant === 'stalker' ? 3.85 : variant === 'beetle' ? 3.2 : 2.75;
  let speed = Math.min(6.4, baseSpeed + Math.min(1.6, state.wave * 0.08));
  if (mutator === 'ion_tempest') speed *= 1.18;

  state.enemies.push({
    id: state.nextEntityId++,
    x,
    z,
    yaw: Math.atan2(-x, -z),
    hp: Math.round(baseHp),
    maxHp: Math.round(baseHp),
    speed,
    radius: isBoss ? 2.15 : variant === 'ravager' ? 1.1 : 0.9,
    goldValue: isBoss ? 140 + state.wave * 15 : 14 + Math.floor(state.wave * 1.5),
    isBoss,
    variant,
    attackTimer: 0.9,
    slowTimer: 0,
  });
}

export function createCosmicBastionState(
  biome: BastionBiomeId = 'star_citadel',
  bonuses?: BastionTalentInput
): CosmicBastionState {
  const normBonuses = normalizeTalentBonuses(bonuses);
  const citadelMaxHp = Math.round(500 * normBonuses.hullMult);
  const st: CosmicBastionState = {
    phase: 'playing',
    biome,
    bonuses: normBonuses,
    wave: 1,
    wavePrepTimer: 0,
    spawnQueue: 0,
    spawnTimer: 0.4,
    elapsedSec: 0,
    gold: 180 + Math.round(normBonuses.startingGoldBonus),
    score: 0,
    kills: 0,
    citadelHp: citadelMaxHp,
    citadelMaxHp,
    player: { x: 0, z: 6.2, yaw: Math.PI, speedNorm: 0 },
    fireCooldown: 0,
    empCooldown: 0,
    orbitalCooldown: 0,
    lavaTimer: 0,
    meteorTimer: 0,
    selectedPadId: 0,
    upgrades: {
      heroWeapon: 1,
      citadelArmor: 1,
      orbitalPower: 1,
      goldBoost: 1,
    },
    pads: PAD_COORDS.map((p) => ({ id: p.id, label: p.label, x: p.x, z: p.z, tower: null })),
    fortifications: BASTION_FORTIFICATION_SLOTS.map((s) => ({
      id: s.id,
      label: s.label,
      x: s.x,
      z: s.z,
      kind: null,
      level: 0,
      hp: 0,
      maxHp: 0,
      charges: 0,
      investedGold: 0,
      cooldown: 0,
    })),
    drones: [],
    droneLevel: 1,
    enemies: [],
    bullets: [],
    towerShots: [],
    orbitalBlasts: [],
    nextEntityId: 1,
  };
  enqueueWave(st);
  // Pre-spawn 2 scouts so arena reads immediately active on launch
  spawnBastionEnemy(st, false);
  spawnBastionEnemy(st, false);
  st.spawnQueue = Math.max(0, st.spawnQueue - 2);
  return st;
}

export function switchBastionBiome(
  state: CosmicBastionState,
  biome: BastionBiomeId,
  bonuses?: BastionTalentInput
): CosmicBastionState {
  const next = createCosmicBastionState(biome, bonuses ?? state.bonuses);
  Object.assign(state, next);
  return state;
}

export function buildBastionTower(
  state: CosmicBastionState,
  padId: number,
  towerType: BastionTowerType
): boolean {
  if (state.phase !== 'playing') return false;
  const pad = state.pads[padId];
  if (!pad || pad.tower !== null) return false;
  const spec = BASTION_TOWER_SPECS[towerType];
  if (!spec || state.gold < spec.cost) return false;

  state.gold -= spec.cost;
  state.selectedPadId = pad.id;
  pad.tower = {
    type: towerType,
    level: 1,
    investedGold: spec.cost,
    cooldown: 0.15,
    yaw: Math.atan2(pad.x, pad.z),
    evolution: null,
  };
  return true;
}

export function upgradeBastionTower(state: CosmicBastionState, padId: number): boolean {
  if (state.phase !== 'playing') return false;
  const pad = state.pads[padId];
  if (!pad || !pad.tower) return false;
  const cost = getBastionTowerUpgradeCost(pad.tower.type, pad.tower.level);
  if (state.gold < cost) return false;

  state.gold -= cost;
  pad.tower.level += 1;
  pad.tower.investedGold += cost;
  return true;
}

export function evolveBastionTower(
  state: CosmicBastionState,
  padId: number,
  branch: BastionEvolutionId
): boolean {
  if (state.phase !== 'playing') return false;
  const pad = state.pads[padId];
  if (!pad || !pad.tower) return false;
  if (pad.tower.level < 5 || pad.tower.evolution !== null) return false;
  const allowed = BASTION_EVOLUTION_BRANCHES[pad.tower.type];
  if (!allowed.includes(branch)) return false;
  if (state.gold < BASTION_EVOLUTION_COST) return false;

  state.gold -= BASTION_EVOLUTION_COST;
  pad.tower.investedGold += BASTION_EVOLUTION_COST;
  pad.tower.evolution = branch;
  return true;
}

export function sellBastionTower(state: CosmicBastionState, padId: number): number {
  if (state.phase !== 'playing') return 0;
  const pad = state.pads[padId];
  if (!pad || !pad.tower) return 0;
  const refund = Math.round(pad.tower.investedGold * 0.7);
  state.gold += refund;
  pad.tower = null;
  return refund;
}

export function buildOrUpgradeFortification(
  state: CosmicBastionState,
  slotId: number,
  kind: BastionFortificationKind
): boolean {
  if (state.phase !== 'playing') return false;
  const slot = state.fortifications[slotId];
  if (!slot) return false;

  if (slot.kind === null) {
    const cost = kind === 'barrier' ? BASTION_BARRIER_BUILD_COST : BASTION_MINEFIELD_BUILD_COST;
    if (state.gold < cost) return false;
    state.gold -= cost;
    slot.kind = kind;
    slot.level = 1;
    slot.investedGold = cost;
    slot.cooldown = 0;
    if (kind === 'barrier') {
      slot.maxHp = 260;
      slot.hp = 260;
      slot.charges = 0;
    } else {
      slot.charges = 3;
      slot.hp = 0;
      slot.maxHp = 0;
    }
    return true;
  }

  if (slot.kind !== kind) return false;

  if (state.gold < BASTION_FORTIFICATION_UPGRADE_COST) return false;
  state.gold -= BASTION_FORTIFICATION_UPGRADE_COST;
  slot.level += 1;
  slot.investedGold += BASTION_FORTIFICATION_UPGRADE_COST;
  if (kind === 'barrier') {
    slot.maxHp += 110;
    slot.hp = slot.maxHp;
  } else {
    slot.charges += 2;
  }
  return true;
}

export function clearFortification(state: CosmicBastionState, slotId: number): number {
  if (state.phase !== 'playing') return 0;
  const slot = state.fortifications[slotId];
  if (!slot || slot.kind === null) return 0;
  const refund = Math.round(slot.investedGold * 0.5);
  state.gold += refund;
  resetFortificationSlot(slot);
  return refund;
}

export function recruitBastionDrone(state: CosmicBastionState, role: BastionDroneRole): boolean {
  if (state.phase !== 'playing') return false;
  if (state.drones.length >= 3) return false;
  const cost = role === 'striker' ? BASTION_DRONE_STRIKER_COST : BASTION_DRONE_MEDIC_COST;
  if (state.gold < cost) return false;

  state.gold -= cost;
  const angle = (state.drones.length * Math.PI * 2) / 3;
  state.drones.push({
    id: state.nextEntityId++,
    role,
    x: state.player.x + Math.cos(angle) * 2.2,
    z: state.player.z + Math.sin(angle) * 2.2,
    cooldown: 0,
  });
  return true;
}

export function upgradeBastionDroneSquad(state: CosmicBastionState): boolean {
  if (state.phase !== 'playing') return false;
  const cost = getBastionDroneUpgradeCost(state.droneLevel);
  if (state.gold < cost) return false;

  state.gold -= cost;
  state.droneLevel += 1;
  return true;
}

export function upgradeBastionStat(state: CosmicBastionState, stat: BastionStatKey): boolean {
  if (state.phase !== 'playing') return false;
  const cur = state.upgrades[stat] ?? 1;
  const cost = getBastionStatUpgradeCost(stat, cur);
  if (state.gold < cost) return false;

  state.gold -= cost;
  state.upgrades[stat] = cur + 1;
  if (stat === 'citadelArmor') {
    state.citadelMaxHp += 150;
    state.citadelHp = Math.min(state.citadelMaxHp, state.citadelHp + Math.round(state.citadelMaxHp * 0.25));
  }
  return true;
}

export function callNextBastionWave(state: CosmicBastionState): boolean {
  if (state.phase !== 'playing') return false;
  if (state.spawnQueue > 0 && state.enemies.length > 0 && state.wavePrepTimer <= 0) {
    return false;
  }
  const upgradeGoldMult = 1 + (state.upgrades.goldBoost - 1) * 0.18;
  const totalGoldMult = upgradeGoldMult * state.bonuses.econMult * getBiomeGoldMult(state.biome);
  state.gold += Math.round((25 + state.wave * 5) * totalGoldMult);
  state.wave += 1;
  enqueueWave(state);
  return true;
}

export function findNearestBastionPadId(state: CosmicBastionState): number {
  let bestId = state.selectedPadId;
  let bestDist = Infinity;
  for (const pad of state.pads) {
    const d = Math.hypot(pad.x - state.player.x, pad.z - state.player.z);
    if (d < bestDist) {
      bestDist = d;
      bestId = pad.id;
    }
  }
  return bestId;
}

function stepDefenseTowers(
  state: CosmicBastionState,
  dt: number,
  activeMutator: BastionMutatorId | null,
  slowDurMult: number,
  events: BastionStepEvents
): void {
  const damageMult = state.bonuses.damageMult;
  for (const pad of state.pads) {
    const tower = pad.tower;
    if (!tower) continue;
    tower.cooldown = Math.max(0, tower.cooldown - dt);
    if (tower.cooldown > 0 || state.enemies.length === 0) continue;

    const spec = BASTION_TOWER_SPECS[tower.type];
    let effRange = spec.range + (tower.level - 1) * 0.65;
    if (state.biome === 'europa_cryo' && (tower.type === 'tesla' || tower.type === 'railgun')) {
      effRange *= 1.1;
    }

    let effDmg = spec.damage * (1 + (tower.level - 1) * 0.48) * damageMult;
    if (state.biome === 'mars_iron' && tower.type === 'railgun') effDmg *= 1.15;
    if (state.biome === 'io_volcanic' && tower.type === 'mortar') effDmg *= 1.2;

    let effCd = Math.max(0.14, spec.fireInterval * Math.pow(0.94, tower.level - 1));
    if (tower.evolution === 'gatling') effCd *= 0.55;
    if (tower.evolution === 'hypervelocity') effCd *= 0.65;
    if (activeMutator === 'ion_tempest') effCd *= 0.8;
    effCd = Math.max(0.06, effCd);

    // Target enemy closest to the Citadel inside tower range
    let target: BastionEnemy | null = null;
    let bestCoreDist = Infinity;
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - pad.x, e.z - pad.z) <= effRange) {
        const coreD = Math.hypot(e.x, e.z);
        if (coreD < bestCoreDist) {
          bestCoreDist = coreD;
          target = e;
        }
      }
    }
    if (!target) continue;

    tower.cooldown = effCd;
    tower.yaw = Math.atan2(target.x - pad.x, target.z - pad.z);
    events.towerFired = true;

    const shotEv = {
      towerType: tower.type,
      x1: pad.x,
      z1: pad.z,
      x2: target.x,
      z2: target.z,
    };
    state.towerShots.push({ id: state.nextEntityId++, ...shotEv, life: 0.22 });
    events.towerShots.push(shotEv);

    if (tower.type === 'mortar') {
      const targetX = target.x;
      const targetZ = target.z;
      const splashR =
        spec.splashRadius +
        Math.min(2.5, (tower.level - 1) * 0.25) +
        (tower.evolution === 'napalm' ? 1.8 : 0);
      const mortarDmg = tower.evolution === 'napalm' ? effDmg * 1.4 : effDmg;
      for (const e of state.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - targetX, e.z - targetZ) <= splashR + e.radius) {
          const resonanceMult = e.slowTimer > 0 ? 1.25 : 1.0;
          e.hp -= mortarDmg * resonanceMult;
          e.hitFlash = 1.0;
          events.hitPoints.push({ x: e.x, z: e.z, color: spec.accent });
          if (tower.evolution === 'singularity') {
            applyEnemySlow(e, 0.35, 1.5 * slowDurMult);
            const dx = targetX - e.x;
            const dz = targetZ - e.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.15) {
              const pull = Math.min(1.2, d - 0.1);
              e.x += (dx / d) * pull;
              e.z += (dz / d) * pull;
            }
          }
        }
      }
    } else if (tower.type === 'tesla') {
      const chainLimit =
        spec.chainCount +
        Math.min(3, Math.floor((tower.level - 1) / 2)) +
        (tower.evolution === 'stormlord' ? 3 : 0);
      const slowRatio = tower.evolution === 'stormlord' ? 0.65 : spec.slowRatio;
      const slowDur = (tower.evolution === 'stormlord' ? 2.2 : 1.8) * slowDurMult;
      const candidates = state.enemies
        .filter((e) => e.hp > 0 && Math.hypot(e.x - pad.x, e.z - pad.z) <= effRange + 2.5)
        .sort(
          (a, b) =>
            Math.hypot(a.x - target!.x, a.z - target!.z) -
            Math.hypot(b.x - target!.x, b.z - target!.z)
        )
        .slice(0, chainLimit);
      for (const c of candidates) {
        const arcBonus = tower.evolution === 'arc_overload' ? Math.min(90, 0.03 * c.maxHp) : 0;
        c.hp -= effDmg + arcBonus;
        applyEnemySlow(c, slowRatio, slowDur);
        c.hitFlash = 1.0;
        events.hitPoints.push({ x: c.x, z: c.z, color: spec.accent });
      }
    } else if (tower.type === 'railgun') {
      const dirX = Math.sin(tower.yaw);
      const dirZ = Math.cos(tower.yaw);
      const hitIds = new Set<number>();
      for (const e of state.enemies) {
        if (e.hp <= 0) continue;
        const rx = e.x - pad.x;
        const rz = e.z - pad.z;
        const proj = rx * dirX + rz * dirZ;
        if (proj > 0 && proj <= effRange + 3) {
          const perp = Math.abs(rx * -dirZ + rz * dirX);
          if (perp <= e.radius + 1.0) {
            const bossMult = tower.evolution === 'hypervelocity' && e.isBoss ? 1.35 : 1.0;
            const resonanceMult = e.slowTimer > 0 ? 1.25 : 1.0;
            e.hp -= effDmg * bossMult * resonanceMult;
            e.hitFlash = 1.0;
            hitIds.add(e.id);
            events.hitPoints.push({ x: e.x, z: e.z, color: spec.accent });
          }
        }
      }
      if (tower.evolution === 'orbital_lance') {
        for (const e of state.enemies) {
          if (e.hp <= 0 || hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - target.x, e.z - target.z) <= 2.8 + e.radius) {
            const resonanceMult = e.slowTimer > 0 ? 1.25 : 1.0;
            e.hp -= effDmg * 0.5 * resonanceMult;
            e.hitFlash = 1.0;
            events.hitPoints.push({ x: e.x, z: e.z, color: '#fb7185' });
          }
        }
      }
    } else {
      const pulseDmg = tower.evolution === 'prism' ? effDmg * 1.45 : effDmg;
      target.hp -= pulseDmg;
      target.hitFlash = 1.0;
      events.hitPoints.push({ x: target.x, z: target.z, color: spec.accent });

      if (tower.evolution === 'gatling') {
        let secondary: BastionEnemy | null = null;
        let bestSecDist = Infinity;
        for (const e of state.enemies) {
          if (e === target || e.hp <= 0) continue;
          const d = Math.hypot(e.x - target.x, e.z - target.z);
          if (d <= 4.0 && d < bestSecDist) {
            bestSecDist = d;
            secondary = e;
          }
        }
        if (secondary) {
          secondary.hp -= pulseDmg * 0.5;
          secondary.hitFlash = 1.0;
          events.hitPoints.push({ x: secondary.x, z: secondary.z, color: spec.accent });
        }
      }
    }
  }
}

function stepBastionDrones(state: CosmicBastionState, dt: number, events: BastionStepEvents): void {
  const chronoMult = state.bonuses.chronoMult;
  const damageMult = state.bonuses.damageMult;
  const count = Math.max(1, state.drones.length);

  for (let i = 0; i < state.drones.length; i++) {
    const drone = state.drones[i];
    drone.cooldown = Math.max(0, drone.cooldown - dt);

    if (drone.role === 'striker') {
      if (drone.cooldown <= 0 && state.enemies.length > 0) {
        let target: BastionEnemy | null = null;
        let bestCoreDist = Infinity;
        for (const e of state.enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - drone.x, e.z - drone.z) <= 22.0) {
            const coreD = Math.hypot(e.x, e.z);
            if (coreD < bestCoreDist) {
              bestCoreDist = coreD;
              target = e;
            }
          }
        }
        if (target) {
          drone.cooldown = 0.45 / chronoMult;
          const dmg = 20 * (1 + (state.droneLevel - 1) * 0.35) * damageMult;
          target.hp -= dmg;
          target.hitFlash = 1.0;
          events.hitPoints.push({ x: target.x, z: target.z, color: '#22d3ee' });
          events.droneShots.push({
            role: 'striker',
            x1: drone.x,
            z1: drone.z,
            x2: target.x,
            z2: target.z,
          });
        }
      }
    } else {
      const healAmt = 8 * state.droneLevel * dt;
      let targetBarrier: BastionFortificationSlot | null = null;
      let lowestRatio = 1.0;
      for (const f of state.fortifications) {
        if (f.kind === 'barrier' && f.hp > 0 && f.maxHp > 0 && f.hp < f.maxHp) {
          const ratio = f.hp / f.maxHp;
          if (ratio < lowestRatio) {
            lowestRatio = ratio;
            targetBarrier = f;
          }
        }
      }

      if (targetBarrier) {
        targetBarrier.hp = Math.min(targetBarrier.maxHp, targetBarrier.hp + healAmt);
        if (drone.cooldown <= 0) {
          drone.cooldown = 0.35;
          events.droneShots.push({
            role: 'medic',
            x1: drone.x,
            z1: drone.z,
            x2: targetBarrier.x,
            z2: targetBarrier.z,
          });
        }
      } else if (state.citadelHp < state.citadelMaxHp) {
        state.citadelHp = Math.min(state.citadelMaxHp, state.citadelHp + healAmt);
        if (drone.cooldown <= 0) {
          drone.cooldown = 0.35;
          events.droneShots.push({
            role: 'medic',
            x1: drone.x,
            z1: drone.z,
            x2: 0,
            z2: 0,
          });
        }
      }
    }

    // Orbit gently around the Commander
    const orbitAngle = state.elapsedSec * 1.4 + (i * Math.PI * 2) / count;
    const goalX = state.player.x + Math.cos(orbitAngle) * 2.2;
    const goalZ = state.player.z + Math.sin(orbitAngle) * 2.2;
    const damp = 1 - Math.exp(-4.5 * dt);
    drone.x += (goalX - drone.x) * damp;
    drone.z += (goalZ - drone.z) * damp;
  }
}

function stepEnvironmentalHazards(
  state: CosmicBastionState,
  dt: number,
  activeMutator: BastionMutatorId | null,
  events: BastionStepEvents
): void {
  if (state.biome === 'io_volcanic') {
    state.lavaTimer += dt;
    if (state.lavaTimer >= 9.0) {
      state.lavaTimer -= 9.0;
      const target = findNearestEnemyToCore(state.enemies);
      if (target) {
        for (const e of state.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - target.x, e.z - target.z) <= 3.5 + e.radius) {
            e.hp -= 90;
            e.hitFlash = 1.0;
            events.hitPoints.push({ x: e.x, z: e.z, color: '#f97316' });
          }
        }
        events.hazardStrikes.push({ kind: 'lava', x: target.x, z: target.z, radius: 3.5 });
      }
    }
  }

  if (activeMutator === 'meteor_shower') {
    state.meteorTimer += dt;
    if (state.meteorTimer >= 7.0) {
      state.meteorTimer -= 7.0;
      const target = findNearestEnemyToCore(state.enemies);
      if (target) {
        for (const e of state.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - target.x, e.z - target.z) <= 3.8 + e.radius) {
            e.hp -= 110;
            e.hitFlash = 1.0;
            events.hitPoints.push({ x: e.x, z: e.z, color: '#fb7185' });
          }
        }
        events.hazardStrikes.push({ kind: 'meteor', x: target.x, z: target.z, radius: 3.8 });
      }
    }
  }
}

function stepMinefields(
  state: CosmicBastionState,
  dt: number,
  slowDurMult: number,
  events: BastionStepEvents
): void {
  for (const f of state.fortifications) {
    if (f.kind !== 'minefield' || f.charges <= 0) continue;
    if (f.cooldown && f.cooldown > 0) {
      f.cooldown = Math.max(0, f.cooldown - dt);
      if (f.cooldown > 0) continue;
    }

    const triggered = state.enemies.some(
      (e) => e.hp > 0 && Math.hypot(e.x - f.x, e.z - f.z) <= 3.2
    );
    if (!triggered) continue;

    f.charges -= 1;
    f.cooldown = 0.5;
    const dmg = 85 + (f.level - 1) * 30;
    const slowDur = 2.5 * slowDurMult;

    for (const e of state.enemies) {
      if (e.hp > 0 && Math.hypot(e.x - f.x, e.z - f.z) <= 3.2) {
        e.hp -= dmg;
        e.hitFlash = 1.0;
        applyEnemySlow(e, 0.6, slowDur);
        events.hitPoints.push({ x: e.x, z: e.z, color: '#fbbf24' });
      }
    }
    events.mineBlasts.push({ x: f.x, z: f.z, radius: 3.2 });

    if (f.charges <= 0) {
      resetFortificationSlot(f);
    }
  }
}

export function stepCosmicBastion(
  state: CosmicBastionState,
  rawDt: number,
  input: {
    moveX: number;
    moveZ: number;
    fire: boolean;
    emp: boolean;
    orbital: boolean;
  }
): BastionStepEvents {
  const events: BastionStepEvents = {
    shot: false,
    towerFired: false,
    empTriggered: false,
    orbitalTriggered: false,
    hitPoints: [],
    killPoints: [],
    towerShots: [],
    orbitalStrikes: [],
    droneShots: [],
    mineBlasts: [],
    hazardStrikes: [],
    gameOver: false,
  };

  if (state.phase !== 'playing') return events;
  if (state.citadelHp <= 0) {
    state.citadelHp = 0;
    state.phase = 'game_over';
    events.gameOver = true;
    return events;
  }

  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
  const chronoMult = state.bonuses.chronoMult;
  const damageMult = state.bonuses.damageMult;
  const econMult = state.bonuses.econMult;
  const slowDurMult = state.biome === 'europa_cryo' ? 1.35 : 1.0;
  const activeMutator = getActiveBastionMutator(state.wave);
  const upgradeGoldMult = 1 + (state.upgrades.goldBoost - 1) * 0.18;
  const biomeGoldMult = getBiomeGoldMult(state.biome);

  state.elapsedSec += dt;
  state.fireCooldown = Math.max(0, state.fireCooldown - dt);
  state.empCooldown = Math.max(0, state.empCooldown - dt);
  state.orbitalCooldown = Math.max(0, state.orbitalCooldown - dt);

  for (const e of state.enemies) {
    if (e.hitFlash && e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 6.5);
    if (e.slowTimer > 0) {
      e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.slowTimer === 0) e.slowRatio = undefined;
    }
  }

  for (let i = state.towerShots.length - 1; i >= 0; i--) {
    state.towerShots[i].life -= dt;
    if (state.towerShots[i].life <= 0) state.towerShots.splice(i, 1);
  }
  for (let i = state.orbitalBlasts.length - 1; i >= 0; i--) {
    state.orbitalBlasts[i].life -= dt;
    if (state.orbitalBlasts[i].life <= 0) state.orbitalBlasts.splice(i, 1);
  }

  // Hero Commander movement (keep outside central Quantum Citadel core)
  let mx = input.moveX;
  let mz = input.moveZ;
  const mag = Math.hypot(mx, mz);
  if (mag > 1) {
    mx /= mag;
    mz /= mag;
  }
  const heroSpeed = 9.2 * chronoMult;
  state.player.x += mx * heroSpeed * dt;
  state.player.z += mz * heroSpeed * dt;

  const rFromCenter = Math.hypot(state.player.x, state.player.z);
  const minR = BASTION_CITADEL_RADIUS + 0.7;
  const maxR = BASTION_ARENA_RADIUS - 1.2;
  if (rFromCenter < minR) {
    const nx = rFromCenter > 1e-4 ? state.player.x / rFromCenter : 0;
    const nz = rFromCenter > 1e-4 ? state.player.z / rFromCenter : 1;
    state.player.x = nx * minR;
    state.player.z = nz * minR;
  } else if (rFromCenter > maxR) {
    state.player.x = (state.player.x / rFromCenter) * maxR;
    state.player.z = (state.player.z / rFromCenter) * maxR;
  }
  state.player.speedNorm = Math.min(1, mag);
  if (mag > 0.1) {
    state.player.yaw = Math.atan2(mx, mz);
  }

  // Wave spawn queue + inter-wave prep countdown
  if (state.spawnQueue > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && state.enemies.length < 30) {
      spawnBastionEnemy(state, false);
      state.spawnQueue -= 1;
      state.spawnTimer = Math.max(0.28, 1.05 - state.wave * 0.05);
    }
  } else if (state.enemies.length === 0) {
    if (state.wavePrepTimer <= 0) {
      state.wavePrepTimer = 4.0;
    } else {
      state.wavePrepTimer -= dt;
      if (state.wavePrepTimer <= 0) {
        state.gold += Math.round((30 + state.wave * 6) * upgradeGoldMult * econMult * biomeGoldMult);
        state.wave += 1;
        enqueueWave(state);
      }
    }
  }

  // Hero Q Ability: EMP Shockwave around commander
  const orbitalPower = 1 + (state.upgrades.orbitalPower - 1) * 0.35;
  if (input.emp && state.empCooldown <= 0) {
    state.empCooldown = 7.0 / chronoMult;
    events.empTriggered = true;
    const empRadius = 7.2;
    const empDmg = 55 * orbitalPower * damageMult;
    for (const e of state.enemies) {
      if (Math.hypot(e.x - state.player.x, e.z - state.player.z) <= empRadius) {
        e.hp -= empDmg;
        applyEnemySlow(e, 0.45, 2.2 * slowDurMult);
        e.hitFlash = 1.0;
        events.hitPoints.push({ x: e.x, z: e.z, color: '#38bdf8' });
      }
    }
  }

  // Hero R Ability: Orbital Sky Strike targeting Boss or enemy nearest the Citadel
  if (input.orbital && state.orbitalCooldown <= 0) {
    const orbBaseCd = activeMutator === 'meteor_shower' ? 14.0 * 0.8 : 14.0;
    state.orbitalCooldown = orbBaseCd / chronoMult;
    events.orbitalTriggered = true;
    let targetX = state.player.x + Math.sin(state.player.yaw) * 6;
    let targetZ = state.player.z + Math.cos(state.player.yaw) * 6;
    if (state.enemies.length > 0) {
      let priority = state.enemies[0];
      let bestScore = Infinity;
      for (const e of state.enemies) {
        const d = Math.hypot(e.x, e.z) - (e.isBoss ? 12 : 0);
        if (d < bestScore) {
          bestScore = d;
          priority = e;
        }
      }
      targetX = priority.x;
      targetZ = priority.z;
    }
    const radius = 5.8;
    const biomeOrbMult = state.biome === 'io_volcanic' ? 1.2 : 1.0;
    const strikeDmg = 180 * orbitalPower * damageMult * biomeOrbMult;
    for (const e of state.enemies) {
      if (Math.hypot(e.x - targetX, e.z - targetZ) <= radius + e.radius) {
        e.hp -= strikeDmg;
        e.hitFlash = 1.0;
        events.hitPoints.push({ x: e.x, z: e.z, color: '#fb923c' });
      }
    }
    state.orbitalBlasts.push({ id: state.nextEntityId++, x: targetX, z: targetZ, radius, life: 0.75 });
    events.orbitalStrikes.push({ x: targetX, z: targetZ, radius });
  }

  // Hero Rifle Auto-Fire (enhanced by input.fire burst)
  let nearestToHero: BastionEnemy | null = null;
  let nearestHeroDist = 17.5;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - state.player.x, e.z - state.player.z);
    if (d < nearestHeroDist) {
      nearestHeroDist = d;
      nearestToHero = e;
    }
  }

  const heroLv = state.upgrades.heroWeapon;
  const baseHeroInterval = Math.max(0.11, (input.fire ? 0.16 : 0.3) - (heroLv - 1) * 0.015);
  const heroInterval = Math.max(0.08, baseHeroInterval / chronoMult);
  if ((nearestToHero || input.fire) && state.fireCooldown <= 0) {
    state.fireCooldown = heroInterval;
    const aimYaw = nearestToHero
      ? Math.atan2(nearestToHero.x - state.player.x, nearestToHero.z - state.player.z)
      : state.player.yaw;
    state.player.yaw = aimYaw;
    const heroDmg =
      24 *
      (1 + (heroLv - 1) * 0.32) *
      damageMult *
      (state.biome === 'mars_iron' ? 1.15 : 1.0);
    state.bullets.push({
      id: state.nextEntityId++,
      x: state.player.x + Math.sin(aimYaw) * 0.85,
      z: state.player.z + Math.cos(aimYaw) * 0.85,
      vx: Math.sin(aimYaw) * 30,
      vz: Math.cos(aimYaw) * 30,
      damage: heroDmg,
      life: 1.0,
    });
    events.shot = true;
  }

  // Update Hero Rifle Bullets
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const b = state.bullets[i];
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.life -= dt;
    let consumed = b.life <= 0;
    if (!consumed) {
      for (const e of state.enemies) {
        if (Math.hypot(e.x - b.x, e.z - b.z) < e.radius + 0.6) {
          e.hp -= b.damage;
          e.hitFlash = 1.0;
          events.hitPoints.push({ x: b.x, z: b.z, color: '#38bdf8' });
          consumed = true;
          break;
        }
      }
    }
    if (consumed) state.bullets.splice(i, 1);
  }

  stepDefenseTowers(state, dt, activeMutator, slowDurMult, events);
  stepBastionDrones(state, dt, events);
  stepEnvironmentalHazards(state, dt, activeMutator, events);
  stepMinefields(state, dt, slowDurMult, events);

  // Update Alien Swarmers -> converge on central Quantum Core Citadel (blocked by G1-G4 barriers)
  const mutatorKillGoldMult = activeMutator !== null ? 1.25 : 1.0;
  const totalKillGoldMult = upgradeGoldMult * econMult * biomeGoldMult * mutatorKillGoldMult;
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    if (e.hp <= 0) {
      state.kills += 1;
      const gain = Math.round(e.goldValue * totalKillGoldMult);
      state.gold += gain;
      state.score += gain * 10;
      events.killPoints.push({ x: e.x, z: e.z, isBoss: e.isBoss });
      state.enemies.splice(i, 1);
      continue;
    }

    const distToCore = Math.hypot(e.x, e.z) || 1;
    e.yaw = Math.atan2(-e.x, -e.z);
    const speedFactor = e.slowTimer > 0 ? Math.max(0.1, 1 - (e.slowRatio ?? 0.45)) : 1.0;

    let blockedByBarrier: BastionFortificationSlot | null = null;
    for (const f of state.fortifications) {
      if (f.kind === 'barrier' && f.hp > 0) {
        const barrierDist = Math.hypot(f.x, f.z);
        if (distToCore >= barrierDist - 0.5 && Math.hypot(e.x - f.x, e.z - f.z) <= 3.0) {
          blockedByBarrier = f;
          break;
        }
      }
    }

    if (blockedByBarrier) {
      e.attackTimer -= dt;
      if (e.attackTimer <= 0) {
        e.attackTimer = 1.0;
        const siegeDmg = e.isBoss ? 48 + state.wave * 4 : 16 + state.wave * 2;
        blockedByBarrier.hp = Math.max(0, blockedByBarrier.hp - siegeDmg);
        events.hitPoints.push({ x: blockedByBarrier.x, z: blockedByBarrier.z, color: '#38bdf8' });
        if (blockedByBarrier.hp <= 0) {
          resetFortificationSlot(blockedByBarrier);
        }
      }
    } else if (distToCore > BASTION_CITADEL_RADIUS + e.radius + 0.35) {
      e.x += (-e.x / distToCore) * e.speed * speedFactor * dt;
      e.z += (-e.z / distToCore) * e.speed * speedFactor * dt;
    } else {
      e.attackTimer -= dt;
      if (e.attackTimer <= 0) {
        e.attackTimer = 1.0;
        const siegeDmg = e.isBoss ? 48 + state.wave * 4 : 16 + state.wave * 2;
        state.citadelHp = Math.max(0, state.citadelHp - siegeDmg);
      }
    }
  }

  if (state.citadelHp <= 0) {
    state.citadelHp = 0;
    state.phase = 'game_over';
    events.gameOver = true;
  }

  return events;
}

export function snapshotCosmicBastion(state: CosmicBastionState): CosmicBastionHudSnapshot {
  const boss = state.enemies.find((e) => e.isBoss);
  const activeMutator = getActiveBastionMutator(state.wave);
  const empMaxCd = 7.0 / state.bonuses.chronoMult;
  const orbMaxCd = (activeMutator === 'meteor_shower' ? 14.0 * 0.8 : 14.0) / state.bonuses.chronoMult;

  return {
    phase: state.phase,
    biome: state.biome,
    activeMutator,
    wave: state.wave,
    gold: state.gold,
    score: state.score,
    kills: state.kills,
    citadelHp: Math.ceil(state.citadelHp),
    citadelMaxHp: state.citadelMaxHp,
    empReadyRatio: Math.max(0, Math.min(1, 1 - state.empCooldown / empMaxCd)),
    orbitalReadyRatio: Math.max(0, Math.min(1, 1 - state.orbitalCooldown / orbMaxCd)),
    selectedPadId: state.selectedPadId,
    nearestPadId: findNearestBastionPadId(state),
    waveInProgress: state.spawnQueue > 0 || state.enemies.length > 0,
    nextWaveInSec: Math.ceil(state.wavePrepTimer),
    bossHpRatio: boss ? Math.max(0, boss.hp / boss.maxHp) : null,
    droneLevel: state.droneLevel,
    droneUpgradeCost: getBastionDroneUpgradeCost(state.droneLevel),
    drones: state.drones.map((d) => ({ id: d.id, role: d.role })),
    upgrades: { ...state.upgrades },
    pads: state.pads.map((pad) => ({
      id: pad.id,
      label: pad.label,
      towerType: pad.tower ? pad.tower.type : null,
      level: pad.tower ? pad.tower.level : 0,
      evolution: pad.tower ? pad.tower.evolution : null,
      upgradeCost: pad.tower ? getBastionTowerUpgradeCost(pad.tower.type, pad.tower.level) : 0,
      sellRefund: pad.tower ? Math.round(pad.tower.investedGold * 0.7) : 0,
    })),
    fortifications: state.fortifications.map((f) => ({
      id: f.id,
      label: f.label,
      kind: f.kind,
      level: f.level,
      hp: Math.ceil(f.hp),
      maxHp: f.maxHp,
      charges: f.charges,
      upgradeCost:
        f.kind === null
          ? BASTION_BARRIER_BUILD_COST
          : BASTION_FORTIFICATION_UPGRADE_COST,
      clearRefund: f.kind !== null ? Math.round(f.investedGold * 0.5) : 0,
    })),
  };
}

export const cosmicBastionChannel = createGameChannel<CosmicBastionHudSnapshot, CosmicBastionCommand>(
  snapshotCosmicBastion(createCosmicBastionState())
);
