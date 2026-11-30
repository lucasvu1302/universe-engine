import type { GameRank } from '@/stores/useAppStore';
import { createGameChannel } from '@/scenes/SpaceGames/shared/gameRuntimeBus';
import type { CosmicTalentBonuses } from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';

export type RacingTrackId = 'mars_valles' | 'saturn_rings';

export interface RacingGate {
  id: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  isBoostPad: boolean;
}

export interface RacingTrackConfig {
  id: RacingTrackId;
  nameVi: string;
  nameEn: string;
  skyColor: string;
  horizonColor: string;
  accentColor: string;
  trackColor: string;
  totalLaps: number;
}

export const RACING_TRACKS: Record<RacingTrackId, RacingTrackConfig> = {
  mars_valles: {
    id: 'mars_valles',
    nameVi: 'Hẻm Núi Valles Marineris',
    nameEn: 'Mars Valles Marineris',
    skyColor: '#1f0b07',
    horizonColor: '#9a3412',
    accentColor: '#fb923c',
    trackColor: '#7c2d12',
    totalLaps: 3,
  },
  saturn_rings: {
    id: 'saturn_rings',
    nameVi: 'Vành Đai Băng Sao Thổ',
    nameEn: 'Saturn Ring Speedgates',
    skyColor: '#040a1a',
    horizonColor: '#1e3a8a',
    accentColor: '#38bdf8',
    trackColor: '#1e293b',
    totalLaps: 3,
  },
};

export interface RacingStepEvents {
  gatePassed: boolean;
  lapCompleted: boolean;
  boosted: boolean;
  finished: boolean;
}

export interface OrbitalRacingState {
  track: RacingTrackId;
  phase: 'playing' | 'finished';
  craft: { x: number; y: number; z: number; yaw: number; speed: number; bankAngle: number };
  boostCharge: number;
  boostActiveTimer: number;
  isDrifting: boolean;
  lap: number;
  totalLaps: number;
  nextGateIndex: number;
  lapElapsedSec: number;
  totalElapsedSec: number;
  bestLapSec: number | null;
  rank: GameRank | null;
  gates: RacingGate[];
}

export interface OrbitalRacingHudSnapshot {
  track: RacingTrackId;
  phase: 'playing' | 'finished';
  speedKmh: number;
  boostCharge: number;
  isBoosting: boolean;
  isDrifting: boolean;
  lap: number;
  totalLaps: number;
  nextGateIndex: number;
  totalGates: number;
  lapElapsedSec: number;
  totalElapsedSec: number;
  bestLapSec: number | null;
  rank: GameRank | null;
}

export type OrbitalRacingCommand =
  | { type: 'switch_track'; track: RacingTrackId }
  | { type: 'restart' };

export function gradeRacingRank(totalTimeSec: number): GameRank {
  if (totalTimeSec <= 68) return 'S';
  if (totalTimeSec <= 88) return 'A';
  if (totalTimeSec <= 115) return 'B';
  return 'C';
}

function buildTrackGates(track: RacingTrackId): RacingGate[] {
  const count = 12;
  const rx = track === 'mars_valles' ? 48 : 54;
  const rz = track === 'mars_valles' ? 32 : 38;
  const gates: RacingGate[] = [];
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2;
    const nextT = ((i + 1) / count) * Math.PI * 2;
    const x = Math.cos(t) * rx + (track === 'mars_valles' ? Math.sin(t * 2) * 7 : Math.cos(t * 3) * 5);
    const z = Math.sin(t) * rz;
    const nx = Math.cos(nextT) * rx + (track === 'mars_valles' ? Math.sin(nextT * 2) * 7 : Math.cos(nextT * 3) * 5);
    const nz = Math.sin(nextT) * rz;
    const y = track === 'saturn_rings' ? Math.sin(t * 2) * 2.2 : Math.cos(t * 3) * 1.1;
    gates.push({
      id: i,
      x,
      y,
      z,
      yaw: Math.atan2(nx - x, nz - z),
      isBoostPad: i % 4 === 2,
    });
  }
  return gates;
}

export function createOrbitalRacingState(
  track: RacingTrackId = 'mars_valles',
  _bonuses?: CosmicTalentBonuses
): OrbitalRacingState {
  const gates = buildTrackGates(track);
  const startGate = gates[0];
  return {
    track,
    phase: 'playing',
    craft: {
      x: startGate.x,
      y: startGate.y,
      z: startGate.z,
      yaw: startGate.yaw,
      speed: 0,
      bankAngle: 0,
    },
    boostCharge: 100,
    boostActiveTimer: 0,
    isDrifting: false,
    lap: 1,
    totalLaps: RACING_TRACKS[track].totalLaps,
    nextGateIndex: 1,
    lapElapsedSec: 0,
    totalElapsedSec: 0,
    bestLapSec: null,
    rank: null,
    gates,
  };
}

export function stepOrbitalRacing(
  state: OrbitalRacingState,
  rawDt: number,
  input: {
    throttle: number;
    steer: number;
    drift: boolean;
    boost: boolean;
  },
  bonuses?: CosmicTalentBonuses
): RacingStepEvents {
  const events: RacingStepEvents = {
    gatePassed: false,
    lapCompleted: false,
    boosted: false,
    finished: false,
  };
  if (state.phase !== 'playing') return events;

  const chronoMult = bonuses?.chronoMult ?? 1;
  const dt = Math.min(Math.max(Number.isFinite(rawDt) ? rawDt : 0.016, 0.001), 0.05);
  state.lapElapsedSec += dt;
  state.totalElapsedSec += dt;
  state.boostActiveTimer = Math.max(0, state.boostActiveTimer - dt);

  const throttle = Math.max(-0.5, Math.min(1, input.throttle));
  const steer = Math.max(-1, Math.min(1, input.steer));
  state.isDrifting = input.drift && state.craft.speed > 12;

  if (input.boost && state.boostCharge >= 35 && state.boostActiveTimer <= 0) {
    state.boostCharge -= 35;
    state.boostActiveTimer = 1.35;
    events.boosted = true;
  }

  const maxSpeed = (state.boostActiveTimer > 0 ? 54 : 38) * chronoMult;
  const accel = (state.boostActiveTimer > 0 ? 48 : 26) * chronoMult;
  if (throttle > 0.05) {
    state.craft.speed = Math.min(maxSpeed, state.craft.speed + throttle * accel * dt);
  } else if (throttle < -0.05) {
    state.craft.speed = Math.max(-10, state.craft.speed + throttle * 32 * dt);
  } else {
    state.craft.speed *= Math.exp(-1.1 * dt);
  }

  const turnRate = (state.isDrifting ? 2.85 : 2.05) * (0.45 + 0.55 * Math.min(1, Math.abs(state.craft.speed) / 20));
  state.craft.yaw -= steer * turnRate * dt;
  state.craft.bankAngle += (steer * (state.isDrifting ? 0.55 : 0.32) - state.craft.bankAngle) * Math.min(1, 10 * dt);

  if (state.isDrifting && Math.abs(steer) > 0.15) {
    state.boostCharge = Math.min(100, state.boostCharge + 28 * dt);
  } else {
    state.boostCharge = Math.min(100, state.boostCharge + 7 * dt);
  }

  state.craft.x += Math.sin(state.craft.yaw) * state.craft.speed * dt;
  state.craft.z += Math.cos(state.craft.yaw) * state.craft.speed * dt;

  // Gentle height track follow toward next gate elevation
  const targetGate = state.gates[state.nextGateIndex];
  if (targetGate) {
    state.craft.y += (targetGate.y - state.craft.y) * Math.min(1, 4.5 * dt);
    const dist = Math.hypot(state.craft.x - targetGate.x, state.craft.z - targetGate.z);
    if (dist < 7.5) {
      events.gatePassed = true;
      if (targetGate.isBoostPad) {
        state.boostActiveTimer = Math.max(state.boostActiveTimer, 0.9);
        state.craft.speed = Math.max(state.craft.speed, 44 * chronoMult);
        events.boosted = true;
      }
      state.nextGateIndex = (state.nextGateIndex + 1) % state.gates.length;
      if (state.nextGateIndex === 0) {
        // Completed a full lap!
        const roundedLap = Math.round(state.lapElapsedSec * 100) / 100;
        if (state.bestLapSec === null || roundedLap < state.bestLapSec) {
          state.bestLapSec = roundedLap;
        }
        state.lapElapsedSec = 0;
        events.lapCompleted = true;
        if (state.lap >= state.totalLaps) {
          state.phase = 'finished';
          state.rank = gradeRacingRank(state.totalElapsedSec);
          events.finished = true;
        } else {
          state.lap += 1;
        }
      }
    }
  }

  return events;
}

export function snapshotOrbitalRacing(state: OrbitalRacingState): OrbitalRacingHudSnapshot {
  return {
    track: state.track,
    phase: state.phase,
    speedKmh: Math.round(Math.abs(state.craft.speed) * 12),
    boostCharge: Math.round(state.boostCharge),
    isBoosting: state.boostActiveTimer > 0,
    isDrifting: state.isDrifting,
    lap: state.lap,
    totalLaps: state.totalLaps,
    nextGateIndex: state.nextGateIndex,
    totalGates: state.gates.length,
    lapElapsedSec: Math.round(state.lapElapsedSec * 100) / 100,
    totalElapsedSec: Math.round(state.totalElapsedSec * 100) / 100,
    bestLapSec: state.bestLapSec,
    rank: state.rank,
  };
}

export const orbitalRacingChannel = createGameChannel<OrbitalRacingHudSnapshot, OrbitalRacingCommand>(
  snapshotOrbitalRacing(createOrbitalRacingState('mars_valles'))
);
