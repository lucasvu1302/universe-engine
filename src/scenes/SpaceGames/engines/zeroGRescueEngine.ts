import type { GameRank } from '@/stores/useAppStore';
import { createGameChannel } from '@/scenes/SpaceGames/shared/gameRuntimeBus';
import type { CosmicTalentBonuses } from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';

export interface ReactorCore {
  id: number;
  label: 'ALPHA' | 'BETA' | 'GAMMA' | 'DELTA';
  x: number;
  y: number;
  z: number;
  repairSec: number;
  requiredSec: number;
  repaired: boolean;
}

export interface OrbitalParasite {
  id: number;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  targetCoreIndex: number;
  hitFlash?: number;
}

export interface PulseBolt {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

export interface RescueStepEvents {
  fired: boolean;
  parasiteKilled: boolean;
  coreRepaired: boolean;
  grappleActive: boolean;
  hit: boolean;
  victory: boolean;
  failed: boolean;
  hitPoints: Array<{ x: number; y: number; z: number }>;
  killPoints: Array<{ x: number; y: number; z: number }>;
}

export type ZeroGHazardKind = 'vacuum_breach' | 'magnetic_bulkhead' | 'pulsar_sweep';

export interface ZeroGHazard {
  id: number;
  kind: ZeroGHazardKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  angle: number;
  speed: number;
}

export interface ZeroGRescueState {
  phase: 'playing' | 'victory' | 'failed';
  sector: number;
  failReason: 'timeout' | 'armor' | null;
  stabilitySec: number;
  suitArmor: number;
  maxSuitArmor: number;
  elapsedSec: number;
  score: number;
  parasitesCleared: number;
  rank: GameRank | null;
  player: { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number };
  fireCooldown: number;
  grappleTargetCoreIndex: number | null;
  repairingCoreIndex: number | null;
  spawnTimer: number;
  nextEntityId: number;
  cores: ReactorCore[];
  parasites: OrbitalParasite[];
  bolts: PulseBolt[];
  hazards: ZeroGHazard[];
}

export interface ZeroGRescueHudSnapshot {
  phase: 'playing' | 'victory' | 'failed';
  sector: number;
  failReason: 'timeout' | 'armor' | null;
  stabilitySec: number;
  suitArmor: number;
  score: number;
  parasitesCleared: number;
  rank: GameRank | null;
  grappleActive: boolean;
  repairingLabel: string | null;
  activeHazards: ZeroGHazardKind[];
  cores: Array<{ label: string; pct: number; repaired: boolean }>;
}

export type ZeroGRescueCommand = { type: 'restart' } | { type: 'next_sector' };

export function gradeRescueRank(remainingSec: number): GameRank {
  if (remainingSec >= 65) return 'S';
  if (remainingSec >= 40) return 'A';
  if (remainingSec >= 20) return 'B';
  return 'C';
}

export function generateSectorHazards(sector: number): ZeroGHazard[] {
  if (sector <= 1) return [];
  const hazards: ZeroGHazard[] = [];
  const kinds: ZeroGHazardKind[] = ['vacuum_breach', 'magnetic_bulkhead', 'pulsar_sweep'];
  const count = Math.min(3, sector - 1);
  for (let i = 0; i < count; i++) {
    const kind = kinds[(sector + i) % kinds.length];
    const angle = (sector * 1.3 + i * 2.1) % (Math.PI * 2);
    if (kind === 'vacuum_breach') {
      hazards.push({
        id: 100 + i,
        kind,
        x: Math.cos(angle) * 7.5,
        y: (i % 2 === 0 ? 1 : -1) * 1.5,
        z: Math.sin(angle) * 4.5,
        radius: 6.5,
        angle: 0,
        speed: 0.9,
      });
    } else if (kind === 'magnetic_bulkhead') {
      hazards.push({
        id: 100 + i,
        kind,
        x: Math.sin(angle) * 6.0,
        y: 0,
        z: Math.cos(angle) * 5.0,
        radius: 3.6,
        angle,
        speed: 0.6,
      });
    } else {
      hazards.push({
        id: 100 + i,
        kind,
        x: 0,
        y: 0,
        z: 0,
        radius: 20,
        angle,
        speed: 0.42 + Math.min(0.4, (sector - 2) * 0.08),
      });
    }
  }
  return hazards;
}

export function createZeroGRescueState(bonuses?: CosmicTalentBonuses, sector = 1): ZeroGRescueState {
  const hullMult = bonuses?.hullMult ?? 1;
  const maxSuitArmor = Math.round(100 * hullMult);
  // Position ALPHA/BETA clear of the upper solar arrays (x = ±12, z = 0) so all 4 cores read cleanly on frame 1
  const cores: ReactorCore[] = [
    { id: 0, label: 'ALPHA', x: -15.0, y: 2.8, z: -2.8, repairSec: 0, requiredSec: 3.0, repaired: false },
    { id: 1, label: 'BETA', x: 15.0, y: 3.4, z: -2.8, repairSec: 0, requiredSec: 3.0, repaired: false },
    { id: 2, label: 'GAMMA', x: -10.5, y: -3.2, z: 7.0, repairSec: 0, requiredSec: 3.0, repaired: false },
    { id: 3, label: 'DELTA', x: 10.5, y: -2.2, z: 7.0, repairSec: 0, requiredSec: 3.0, repaired: false },
  ];

  const parasites: OrbitalParasite[] = cores.map((c, idx) => ({
    id: idx + 1,
    x: c.x + 1.8,
    y: c.y + 0.8,
    z: c.z + 1.5,
    hp: 36,
    maxHp: 36,
    targetCoreIndex: idx,
  }));

  return {
    phase: 'playing',
    sector,
    failReason: null,
    stabilitySec: 120,
    suitArmor: maxSuitArmor,
    maxSuitArmor,
    elapsedSec: 0,
    score: 0,
    parasitesCleared: 0,
    rank: null,
    // Offset slightly below the central Z-truss cap so the marine silhouettes clearly against deep space & Earth limb
    player: { x: 0, y: -2.0, z: 12.6, vx: 0, vy: 0, vz: 0, yaw: Math.PI },
    fireCooldown: 0,
    grappleTargetCoreIndex: null,
    repairingCoreIndex: null,
    spawnTimer: 7.5,
    nextEntityId: 20,
    cores,
    parasites,
    bolts: [],
    hazards: generateSectorHazards(sector),
  };
}

export function stepZeroGRescue(
  state: ZeroGRescueState,
  rawDt: number,
  input: {
    moveX: number;
    moveY: number;
    moveZ: number;
    fire: boolean;
    grapple: boolean;
    repair: boolean;
  },
  bonuses?: CosmicTalentBonuses
): RescueStepEvents {
  const events: RescueStepEvents = {
    fired: false,
    parasiteKilled: false,
    coreRepaired: false,
    grappleActive: false,
    hit: false,
    victory: false,
    failed: false,
    hitPoints: [],
    killPoints: [],
  };

  if (state.phase !== 'playing') return events;
  const damageMult = bonuses?.damageMult ?? 1;
  const hullMult = bonuses?.hullMult ?? 1;
  const econMult = bonuses?.econMult ?? 1;
  const chronoMult = bonuses?.chronoMult ?? 1;
  const dt = Math.min(Math.max(rawDt, 0.001), 0.5);
  state.elapsedSec += dt;
  for (const p of state.parasites) {
    if (p.hitFlash && p.hitFlash > 0) {
      p.hitFlash = Math.max(0, p.hitFlash - dt * 6.5);
    }
  }
  state.stabilitySec = Math.max(0, state.stabilitySec - dt);
  state.fireCooldown = Math.max(0, state.fireCooldown - dt);

  // Zero-G 6-DOF/3D micro-thruster inertia acceleration
  const thrust = 16.5 * chronoMult;
  state.player.vx += input.moveX * thrust * dt;
  state.player.vy += input.moveY * thrust * dt;
  state.player.vz += input.moveZ * thrust * dt;

  // Magnetic Grapple pulls smoothly toward nearest unrepaired core
  state.grappleTargetCoreIndex = null;
  if (input.grapple) {
    let bestIdx: number | null = null;
    let bestDist = Infinity;
    state.cores.forEach((c, idx) => {
      if (c.repaired) return;
      const d = Math.hypot(c.x - state.player.x, c.y - state.player.y, c.z - state.player.z);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    if (bestIdx !== null && bestDist > 1.2) {
      const target = state.cores[bestIdx];
      state.grappleTargetCoreIndex = bestIdx;
      events.grappleActive = true;
      const pull = 28.0;
      state.player.vx += ((target.x - state.player.x) / bestDist) * pull * dt;
      state.player.vy += ((target.y - state.player.y) / bestDist) * pull * dt;
      state.player.vz += ((target.z - state.player.z) / bestDist) * pull * dt;
    }
  }

  // Zero-G space drag damping (gentle inertial glide)
  const damp = Math.exp(-1.75 * dt);
  state.player.vx *= damp;
  state.player.vy *= damp;
  state.player.vz *= damp;

  state.player.x = Math.max(-22, Math.min(22, state.player.x + state.player.vx * dt));
  state.player.y = Math.max(-10, Math.min(10, state.player.y + state.player.vy * dt));
  state.player.z = Math.max(-18, Math.min(20, state.player.z + state.player.vz * dt));

  if (Math.hypot(state.player.vx, state.player.vz) > 0.25) {
    state.player.yaw = Math.atan2(state.player.vx, state.player.vz);
  }

  // Auto-aim Pulse Rifle at nearest parasite
  if (input.fire && state.fireCooldown <= 0) {
    state.fireCooldown = 0.2 / chronoMult;
    let target: OrbitalParasite | null = null;
    let bestDist = 26;
    for (const p of state.parasites) {
      const d = Math.hypot(p.x - state.player.x, p.y - state.player.y, p.z - state.player.z);
      if (d < bestDist) {
        bestDist = d;
        target = p;
      }
    }
    let dx = Math.sin(state.player.yaw);
    let dy = 0;
    let dz = Math.cos(state.player.yaw);
    if (target && bestDist > 0.01) {
      dx = (target.x - state.player.x) / bestDist;
      dy = (target.y - state.player.y) / bestDist;
      dz = (target.z - state.player.z) / bestDist;
      state.player.yaw = Math.atan2(dx, dz);
    }
    state.bolts.push({
      id: state.nextEntityId++,
      x: state.player.x + dx * 0.9,
      y: state.player.y + dy * 0.9,
      z: state.player.z + dz * 0.9,
      vx: dx * 34,
      vy: dy * 34,
      vz: dz * 34,
      life: 1.0,
    });
    events.fired = true;
  }

  // Update pulse bolts
  for (let i = state.bolts.length - 1; i >= 0; i--) {
    const b = state.bolts[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.life -= dt;
    let consumed = b.life <= 0;
    if (!consumed) {
      for (const p of state.parasites) {
        if (Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z) < 1.25) {
          p.hp -= 20 * damageMult;
          p.hitFlash = 1.0;
          events.hitPoints.push({ x: b.x, y: b.y, z: b.z });
          consumed = true;
          break;
        }
      }
    }
    if (consumed) state.bolts.splice(i, 1);
  }

  // Spawn reinforcements around unrepaired cores
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0 && state.parasites.length < 7) {
    state.spawnTimer = 8.5;
    const damagedIdx = state.cores.findIndex((c) => !c.repaired);
    if (damagedIdx >= 0) {
      const c = state.cores[damagedIdx];
      state.parasites.push({
        id: state.nextEntityId++,
        x: c.x + Math.cos(state.elapsedSec) * 3.5,
        y: c.y + 1.5,
        z: c.z + Math.sin(state.elapsedSec) * 3.5,
        hp: 36,
        maxHp: 36,
        targetCoreIndex: damagedIdx,
      });
    }
  }

  // Update parasites & suit armor drain
  let takingDamage = false;
  for (let i = state.parasites.length - 1; i >= 0; i--) {
    const p = state.parasites[i];
    if (p.hp <= 0) {
      state.parasitesCleared += 1;
      state.score += Math.round(75 * econMult);
      events.parasiteKilled = true;
      events.killPoints.push({ x: p.x, y: p.y, z: p.z });
      state.parasites.splice(i, 1);
      continue;
    }

    const distToPlayer = Math.hypot(
      state.player.x - p.x,
      state.player.y - p.y,
      state.player.z - p.z
    );
    const core = state.cores[p.targetCoreIndex] ?? state.cores[0];
    const chasePlayer = distToPlayer < 8.5;
    const tx = chasePlayer ? state.player.x : core.x;
    const ty = chasePlayer ? state.player.y : core.y;
    const tz = chasePlayer ? state.player.z : core.z;
    const dx = tx - p.x;
    const dy = ty - p.y;
    const dz = tz - p.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    if (d > 1.1) {
      p.x += (dx / d) * 3.2 * dt;
      p.y += (dy / d) * 3.2 * dt;
      p.z += (dz / d) * 3.2 * dt;
    }

    if (distToPlayer < 2.2) {
      state.suitArmor = Math.max(0, state.suitArmor - 18 * dt);
      takingDamage = true;
      events.hit = true;
    }
  }

  // Procedural Multi-Sector Station Hazards (Sector 2+: vacuum breach pull, magnetic bulkhead, pulsar sweep)
  let hazardDamage = false;
  for (const h of state.hazards) {
    h.angle += h.speed * dt;
    if (h.kind === 'vacuum_breach') {
      const dx = h.x - state.player.x;
      const dy = h.y - state.player.y;
      const dz = h.z - state.player.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 0.6 && d < h.radius) {
        const pull = 10.5 * (1 - d / h.radius);
        state.player.vx += (dx / d) * pull * dt;
        state.player.vy += (dy / d) * pull * dt;
        state.player.vz += (dz / d) * pull * dt;
      }
    } else if (h.kind === 'magnetic_bulkhead') {
      const dx = state.player.x - h.x;
      const dz = state.player.z - h.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.1 && d < h.radius && Math.abs(state.player.y - h.y) < 3.2) {
        const push = 16.0;
        state.player.vx += (dx / d) * push * dt;
        state.player.vz += (dz / d) * push * dt;
      }
    } else if (h.kind === 'pulsar_sweep') {
      const bx = Math.cos(h.angle);
      const bz = Math.sin(h.angle);
      const along = state.player.x * bx + state.player.z * bz;
      const perp = Math.abs(-state.player.x * bz + state.player.z * bx);
      if (along > 0 && along < h.radius && perp < 1.25 && Math.abs(state.player.y) < 3.2) {
        state.suitArmor = Math.max(0, state.suitArmor - 14 * dt);
        hazardDamage = true;
        events.hit = true;
      }
    }
  }

  if (!takingDamage && !hazardDamage) {
    state.suitArmor = Math.min(state.maxSuitArmor, state.suitArmor + 6 * hullMult * dt);
  }

  // Hold-to-Repair damaged Reactor Core within 4.5 units (parasites within 4.5 slow rate by 50%)
  state.repairingCoreIndex = null;
  if (input.repair) {
    for (let i = 0; i < state.cores.length; i++) {
      const c = state.cores[i];
      if (c.repaired) continue;
      const d = Math.hypot(c.x - state.player.x, c.y - state.player.y, c.z - state.player.z);
      if (d <= 4.5) {
        state.repairingCoreIndex = i;
        // Magnetic stabilization clamps Zero-G drift while actively repairing a Reactor Core
        const repairClamp = Math.exp(-6.5 * dt);
        state.player.vx *= repairClamp;
        state.player.vy *= repairClamp;
        state.player.vz *= repairClamp;
        const parasiteNear = state.parasites.some(
          (p) => Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) <= 4.5
        );
        const rate = parasiteNear ? 0.5 : 1.0;
        c.repairSec = Math.min(c.requiredSec, c.repairSec + dt * rate);
        if (c.repairSec >= c.requiredSec) {
          c.repaired = true;
          state.score += Math.round(250 * econMult);
          events.coreRepaired = true;
        }
        break;
      }
    }
  }

  // Victory check: all 4 cores stabilized
  if (state.cores.every((c) => c.repaired)) {
    state.phase = 'victory';
    state.rank = gradeRescueRank(state.stabilitySec);
    state.score += Math.round((state.stabilitySec * 12 + state.suitArmor * 3) * econMult);
    events.victory = true;
    return events;
  }

  // Fail checks: timeout or suit armor destroyed
  if (state.suitArmor <= 0) {
    state.suitArmor = 0;
    state.phase = 'failed';
    state.failReason = 'armor';
    events.failed = true;
  } else if (state.stabilitySec <= 0) {
    state.stabilitySec = 0;
    state.phase = 'failed';
    state.failReason = 'timeout';
    events.failed = true;
  }

  return events;
}

/**
 * Advances Zero-G Space Rescue endlessly into the next orbital sector while keeping cumulative score & upgrades pressure.
 */
export function advanceRescueSector(
  state: ZeroGRescueState,
  bonuses?: CosmicTalentBonuses
): void {
  const nextSector = state.sector + 1;
  const carryScore = state.score;
  const carryKills = state.parasitesCleared;
  const fresh = createZeroGRescueState(bonuses, nextSector);
  const extraHp = (nextSector - 1) * 14;
  for (const p of fresh.parasites) {
    p.hp += extraHp;
    p.maxHp += extraHp;
  }
  for (const c of fresh.cores) {
    c.requiredSec = Math.min(6.0, 3.0 + (nextSector - 1) * 0.4);
  }
  Object.assign(state, fresh, {
    sector: nextSector,
    score: carryScore,
    parasitesCleared: carryKills,
  });
}

export function snapshotZeroGRescue(state: ZeroGRescueState): ZeroGRescueHudSnapshot {
  return {
    phase: state.phase,
    sector: state.sector,
    failReason: state.failReason,
    stabilitySec: Math.round(state.stabilitySec * 10) / 10,
    suitArmor: Math.round(state.suitArmor),
    score: state.score,
    parasitesCleared: state.parasitesCleared,
    rank: state.rank,
    grappleActive: state.grappleTargetCoreIndex !== null,
    repairingLabel:
      state.repairingCoreIndex !== null ? state.cores[state.repairingCoreIndex].label : null,
    activeHazards: state.hazards.map((h) => h.kind),
    cores: state.cores.map((c) => ({
      label: c.label,
      pct: Math.round((c.repairSec / c.requiredSec) * 100),
      repaired: c.repaired,
    })),
  };
}

export const zeroGRescueChannel = createGameChannel<ZeroGRescueHudSnapshot, ZeroGRescueCommand>(
  snapshotZeroGRescue(createZeroGRescueState())
);
