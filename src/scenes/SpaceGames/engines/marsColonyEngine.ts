import { createGameChannel } from '@/scenes/SpaceGames/shared/gameRuntimeBus';
import type { CosmicTalentBonuses } from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';

export type ColonyStructureType = 'bio_dome' | 'solar_array' | 'ice_drill' | 'fusion_reactor';

export interface ColonyStructureSpec {
  type: ColonyStructureType;
  costAlloy: number;
  powerDelta: number;
  nameVi: string;
  nameEn: string;
  accent: string;
}

export const COLONY_STRUCTURES: Record<ColonyStructureType, ColonyStructureSpec> = {
  bio_dome: {
    type: 'bio_dome',
    costAlloy: 60,
    powerDelta: -8,
    nameVi: 'Vòm Sinh Quyển',
    nameEn: 'Bio-Dome',
    accent: '#34d399',
  },
  solar_array: {
    type: 'solar_array',
    costAlloy: 40,
    powerDelta: 16,
    nameVi: 'Pin Mặt Trời',
    nameEn: 'Solar Array',
    accent: '#38bdf8',
  },
  ice_drill: {
    type: 'ice_drill',
    costAlloy: 50,
    powerDelta: -6,
    nameVi: 'Khoan Băng & Quặng',
    nameEn: 'Ice & Ore Drill',
    accent: '#fbbf24',
  },
  fusion_reactor: {
    type: 'fusion_reactor',
    costAlloy: 110,
    powerDelta: 38,
    nameVi: 'Lò Nhiệt Hạch',
    nameEn: 'Fusion Reactor',
    accent: '#c084fc',
  },
};

export interface ColonyPad {
  id: number;
  x: number;
  z: number;
  structure: ColonyStructureType | null;
  level: number;
  integrity: number;
}

export interface ColonyRover {
  id: number;
  x: number;
  z: number;
  yaw: number;
  fromPadId: number;
  toPadId: number;
  t: number;
}

export interface ColonyStepEvents {
  stormStarted: boolean;
  stormEnded: boolean;
  solAdvanced: boolean;
  gameOver: boolean;
}

export interface MarsColonyState {
  phase: 'playing' | 'game_over';
  sol: number;
  solProgress: number;
  stormActive: boolean;
  stormTimer: number;
  stormCountdown: number;
  selectedPadId: number;
  cursor: { x: number; z: number };
  alloy: number;
  ice: number;
  oxygen: number;
  powerBalance: number;
  population: number;
  pads: ColonyPad[];
  rovers: ColonyRover[];
}

export interface MarsColonyHudSnapshot {
  phase: 'playing' | 'game_over';
  sol: number;
  solProgressPct: number;
  stormActive: boolean;
  stormCountdown: number;
  selectedPadId: number;
  selectedStructure: ColonyStructureType | null;
  selectedLevel: number;
  alloy: number;
  ice: number;
  oxygen: number;
  powerBalance: number;
  population: number;
  roverCount: number;
}

export type MarsColonyCommand =
  | { type: 'restart' }
  | { type: 'select_pad'; padId: number }
  | { type: 'build'; padId: number; structure: ColonyStructureType }
  | { type: 'repair_all' }
  | { type: 'dispatch_rover' };

const PAD_COORDS: ReadonlyArray<[number, number]> = [
  [0, 0],
  [-8.5, -5.5],
  [8.5, -5.5],
  [-9.5, 5.5],
  [9.5, 5.5],
  [0, -11.5],
  [0, 11.5],
  [-15.5, 0],
  [15.5, 0],
  [0, -18.5],
];

const SOL_DURATION_SEC = 18;

export function createMarsColonyState(bonuses?: CosmicTalentBonuses): MarsColonyState {
  const startBonus = bonuses?.startingGoldBonus ?? 0;
  const pads: ColonyPad[] = PAD_COORDS.map(([x, z], id) => ({
    id,
    x,
    z,
    structure: id === 0 ? 'bio_dome' : id === 1 ? 'solar_array' : null,
    level: id <= 1 ? 1 : 0,
    integrity: 100,
  }));

  return {
    phase: 'playing',
    sol: 1,
    solProgress: 0,
    stormActive: false,
    stormTimer: 0,
    stormCountdown: 36,
    selectedPadId: 2,
    cursor: { x: PAD_COORDS[2][0], z: PAD_COORDS[2][1] },
    alloy: 150 + startBonus,
    ice: 80,
    oxygen: 100,
    powerBalance: 8,
    population: 10,
    pads,
    rovers: [
      { id: 1, x: -4, z: -2.5, yaw: 0, fromPadId: 1, toPadId: 0, t: 0.3 },
    ],
  };
}

export function buildOrUpgradeColonyPad(
  state: MarsColonyState,
  padId: number,
  structure: ColonyStructureType
): boolean {
  if (state.phase !== 'playing') return false;
  const pad = state.pads[padId];
  if (!pad) return false;
  if (pad.structure !== null && pad.structure !== structure) return false;
  const spec = COLONY_STRUCTURES[structure];
  const cost = pad.structure === null ? spec.costAlloy : Math.round(spec.costAlloy * (0.75 + pad.level * 0.45));
  if (state.alloy < cost) return false;
  state.alloy -= cost;
  pad.structure = structure;
  pad.level += 1;
  pad.integrity = 100;
  return true;
}

export function dispatchColonyRover(state: MarsColonyState): boolean {
  if (state.phase !== 'playing' || state.rovers.length >= 3 || state.alloy < 55) return false;
  state.alloy -= 55;
  const id = state.rovers.length + 1;
  state.rovers.push({
    id,
    x: 0,
    z: 0,
    yaw: 0,
    fromPadId: 0,
    toPadId: Math.min(state.pads.length - 1, id),
    t: 0,
  });
  return true;
}

export function repairAllColonyStructures(state: MarsColonyState): boolean {
  if (state.phase !== 'playing' || state.alloy < 25) return false;
  let repaired = false;
  for (const p of state.pads) {
    if (p.structure && p.integrity < 100) {
      p.integrity = 100;
      repaired = true;
    }
  }
  if (repaired) state.alloy -= 25;
  return repaired;
}

export function stepMarsColony(
  state: MarsColonyState,
  rawDt: number,
  input: { moveX: number; moveZ: number },
  bonuses?: CosmicTalentBonuses
): ColonyStepEvents {
  const events: ColonyStepEvents = {
    stormStarted: false,
    stormEnded: false,
    solAdvanced: false,
    gameOver: false,
  };
  if (state.phase !== 'playing') return events;

  const econMult = bonuses?.econMult ?? 1;
  const hullMult = bonuses?.hullMult ?? 1;
  const chronoMult = bonuses?.chronoMult ?? 1;
  const dt = Math.min(Math.max(Number.isFinite(rawDt) ? rawDt : 0.016, 0.001), 0.05);

  // Move cursor & auto-snap nearest pad
  const mag = Math.hypot(input.moveX, input.moveZ);
  if (mag > 0.1) {
    const nx = input.moveX / Math.max(1, mag);
    const nz = input.moveZ / Math.max(1, mag);
    state.cursor.x = Math.max(-19, Math.min(19, state.cursor.x + nx * 12 * chronoMult * dt));
    state.cursor.z = Math.max(-21, Math.min(15, state.cursor.z + nz * 12 * chronoMult * dt));
    let bestId = state.selectedPadId;
    let bestDist = Infinity;
    for (const p of state.pads) {
      const d = Math.hypot(p.x - state.cursor.x, p.z - state.cursor.z);
      if (d < bestDist) {
        bestDist = d;
        bestId = p.id;
      }
    }
    state.selectedPadId = bestId;
  }

  // Sol Cycle & Global Dust Storm
  state.solProgress += dt / SOL_DURATION_SEC;
  if (state.solProgress >= 1) {
    state.solProgress -= 1;
    state.sol += 1;
    events.solAdvanced = true;
  }

  if (state.stormActive) {
    state.stormTimer -= dt;
    if (state.stormTimer <= 0) {
      state.stormActive = false;
      state.stormCountdown = 36;
      events.stormEnded = true;
    }
  } else {
    state.stormCountdown -= dt;
    if (state.stormCountdown <= 0) {
      state.stormActive = true;
      state.stormTimer = 14;
      events.stormStarted = true;
    }
  }

  // Compute Power, Population, Alloy, Ice & Oxygen rates
  let power = 0;
  let pop = 0;
  let alloyRate = 2.5;
  let iceRate = 0;
  let o2Rate = 0;
  const roverBonus = 1 + state.rovers.length * 0.18;

  for (const p of state.pads) {
    if (!p.structure) continue;
    const eff = (p.integrity / 100) * p.level;
    if (p.structure === 'solar_array') {
      const stormFactor = state.stormActive ? 0.35 : 1.0;
      power += 16 * eff * stormFactor;
    } else if (p.structure === 'fusion_reactor') {
      power += 38 * eff;
      iceRate -= 1.0 * eff;
    } else if (p.structure === 'bio_dome') {
      power -= 8 * eff;
      pop += Math.round(10 * eff);
      o2Rate += 2.2 * eff;
      iceRate -= 0.8 * eff;
    } else if (p.structure === 'ice_drill') {
      power -= 6 * eff;
      alloyRate += 5.5 * eff * roverBonus;
      iceRate += 4.2 * eff * roverBonus;
    }
    if (state.stormActive) {
      p.integrity = Math.max(15, p.integrity - (1.8 / hullMult) * dt);
    }
  }

  state.powerBalance = Math.round(power);
  state.population = pop;
  state.alloy = Math.min(9999, state.alloy + alloyRate * econMult * dt);
  state.ice = Math.max(0, Math.min(9999, state.ice + iceRate * econMult * dt));

  const powerDeficit = state.powerBalance < 0 ? Math.abs(state.powerBalance) * 0.16 : 0;
  const o2Net = o2Rate - pop * 0.15 - powerDeficit;
  state.oxygen = Math.max(0, Math.min(100, state.oxygen + o2Net * dt));

  if (state.oxygen <= 0) {
    state.phase = 'game_over';
    events.gameOver = true;
    return events;
  }

  // Animate Logistics Rovers between built pads
  const activePads = state.pads.filter((p) => p.structure !== null);
  for (const r of state.rovers) {
    if (activePads.length >= 2) {
      r.t += 0.28 * chronoMult * dt;
      if (r.t >= 1) {
        r.t = 0;
        r.fromPadId = r.toPadId;
        const nextIdx = (activePads.findIndex((p) => p.id === r.fromPadId) + 1) % activePads.length;
        r.toPadId = activePads[nextIdx].id;
      }
      const from = state.pads[r.fromPadId] ?? activePads[0];
      const to = state.pads[r.toPadId] ?? activePads[0];
      r.x = from.x + (to.x - from.x) * r.t;
      r.z = from.z + (to.z - from.z) * r.t;
      r.yaw = Math.atan2(to.x - from.x, to.z - from.z);
    }
  }

  return events;
}

export function snapshotMarsColony(state: MarsColonyState): MarsColonyHudSnapshot {
  const sel = state.pads[state.selectedPadId];
  return {
    phase: state.phase,
    sol: state.sol,
    solProgressPct: Math.round(state.solProgress * 100),
    stormActive: state.stormActive,
    stormCountdown: Math.max(0, Math.ceil(state.stormCountdown)),
    selectedPadId: state.selectedPadId,
    selectedStructure: sel?.structure ?? null,
    selectedLevel: sel?.level ?? 0,
    alloy: Math.floor(state.alloy),
    ice: Math.floor(state.ice),
    oxygen: Math.round(state.oxygen),
    powerBalance: state.powerBalance,
    population: state.population,
    roverCount: state.rovers.length,
  };
}

export const marsColonyChannel = createGameChannel<MarsColonyHudSnapshot, MarsColonyCommand>(
  snapshotMarsColony(createMarsColonyState())
);
