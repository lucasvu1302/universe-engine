import { createGameChannel } from '@/scenes/SpaceGames/shared/gameRuntimeBus';
import type { CosmicTalentBonuses } from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';

export type ShieldArcId = 'fore' | 'starboard' | 'aft' | 'port';

export interface FleetFighter {
  id: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  fireCooldown: number;
}

export interface FleetEnemyShip {
  id: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  isDreadnought: boolean;
  fireCooldown: number;
  hitFlash: number;
}

export interface FleetBolt {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  fromPlayer: boolean;
  isTorpedo: boolean;
  life: number;
}

export interface FleetStepEvents {
  torpedoFired: boolean;
  broadsideFired: boolean;
  squadronDeployed: boolean;
  shieldRotated: boolean;
  enemyKilled: boolean;
  carrierHit: boolean;
  gameOver: boolean;
  hitPoints: Array<{ x: number; z: number; heavy?: boolean }>;
  killPoints: Array<{ x: number; z: number; isBoss: boolean }>;
}

export interface StarshipFleetState {
  phase: 'playing' | 'game_over';
  wave: number;
  score: number;
  kills: number;
  elapsedSec: number;
  carrier: { x: number; z: number; yaw: number; speedNorm: number };
  hull: number;
  maxHull: number;
  shield: number;
  maxShield: number;
  shieldArc: ShieldArcId;
  torpedoCooldown: number;
  broadsideCooldown: number;
  squadronCooldown: number;
  nextEntityId: number;
  fighters: FleetFighter[];
  enemies: FleetEnemyShip[];
  bolts: FleetBolt[];
}

export interface StarshipFleetHudSnapshot {
  phase: 'playing' | 'game_over';
  wave: number;
  score: number;
  kills: number;
  hull: number;
  maxHull: number;
  shield: number;
  maxShield: number;
  shieldArc: ShieldArcId;
  fightersActive: number;
  maxFighters: number;
  torpedoReadyRatio: number;
  squadronReadyRatio: number;
  bossHpRatio: number | null;
}

export type StarshipFleetCommand =
  | { type: 'restart' }
  | { type: 'rotate_shield'; dir?: 1 | -1 }
  | { type: 'deploy_squadron' }
  | { type: 'fire_torpedo' };

export const FLEET_ARENA_RADIUS = 38;
export const SHIELD_ARC_ORDER: ShieldArcId[] = ['fore', 'starboard', 'aft', 'port'];
const MAX_FIGHTERS = 4;

function spawnFleetWave(state: StarshipFleetState): void {
  const isBossWave = state.wave % 3 === 0;
  const count = isBossWave ? 3 : Math.min(9, 3 + state.wave);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + state.wave * 0.4;
    const dist = 25 + (i % 3) * 4;
    const isDread = isBossWave && i === 0;
    const hp = isDread ? 420 + state.wave * 85 : 55 + state.wave * 18;
    state.enemies.push({
      id: state.nextEntityId++,
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      yaw: angle + Math.PI,
      hp,
      maxHp: hp,
      speed: isDread ? 3.1 : 5.4 + Math.min(2.8, state.wave * 0.25),
      radius: isDread ? 2.8 : 1.35,
      isDreadnought: isDread,
      fireCooldown: 1.0 + i * 0.3,
      hitFlash: 0,
    });
  }
}

export function createStarshipFleetState(bonuses?: CosmicTalentBonuses): StarshipFleetState {
  const hullMult = bonuses?.hullMult ?? 1;
  const maxHull = Math.round(240 * hullMult);
  const maxShield = Math.round(160 * hullMult);
  const st: StarshipFleetState = {
    phase: 'playing',
    wave: 1,
    score: 0,
    kills: 0,
    elapsedSec: 0,
    carrier: { x: 0, z: 8, yaw: Math.PI, speedNorm: 0 },
    hull: maxHull,
    maxHull,
    shield: maxShield,
    maxShield,
    shieldArc: 'fore',
    torpedoCooldown: 0,
    broadsideCooldown: 0,
    squadronCooldown: 0,
    nextEntityId: 1,
    fighters: [],
    enemies: [],
    bolts: [],
  };
  spawnFleetWave(st);
  return st;
}

export function rotateCarrierShield(state: StarshipFleetState, dir: 1 | -1 = 1): void {
  const idx = SHIELD_ARC_ORDER.indexOf(state.shieldArc);
  const nextIdx = (idx + dir + SHIELD_ARC_ORDER.length) % SHIELD_ARC_ORDER.length;
  state.shieldArc = SHIELD_ARC_ORDER[nextIdx];
}

export function deployFighterSquadron(
  state: StarshipFleetState,
  bonuses?: CosmicTalentBonuses
): boolean {
  if (state.phase !== 'playing' || state.squadronCooldown > 0) return false;
  const chronoMult = bonuses?.chronoMult ?? 1;
  state.squadronCooldown = 8.0 / chronoMult;
  while (state.fighters.length < MAX_FIGHTERS) {
    const idx = state.fighters.length;
    const angle = state.carrier.yaw + (idx - 1.5) * 0.55;
    state.fighters.push({
      id: state.nextEntityId++,
      x: state.carrier.x + Math.sin(angle) * 3.5,
      y: 1.4 + (idx % 2) * 0.6,
      z: state.carrier.z + Math.cos(angle) * 3.5,
      yaw: state.carrier.yaw,
      hp: 60,
      fireCooldown: 0.25 * idx,
    });
  }
  return true;
}

function isHitOnFortifiedArc(
  carrier: { x: number; z: number; yaw: number },
  hitX: number,
  hitZ: number,
  arc: ShieldArcId
): boolean {
  const dx = hitX - carrier.x;
  const dz = hitZ - carrier.z;
  const fwdX = Math.sin(carrier.yaw);
  const fwdZ = Math.cos(carrier.yaw);
  const rightX = Math.cos(carrier.yaw);
  const rightZ = -Math.sin(carrier.yaw);
  const fwdDot = dx * fwdX + dz * fwdZ;
  const rightDot = dx * rightX + dz * rightZ;
  if (arc === 'fore') return fwdDot >= Math.abs(rightDot) * 0.45;
  if (arc === 'aft') return -fwdDot >= Math.abs(rightDot) * 0.45;
  if (arc === 'starboard') return rightDot >= Math.abs(fwdDot) * 0.45;
  return -rightDot >= Math.abs(fwdDot) * 0.45;
}

export function stepStarshipFleet(
  state: StarshipFleetState,
  rawDt: number,
  input: {
    moveX: number;
    moveZ: number;
    fireTorpedo: boolean;
    deploySquadron: boolean;
    rotateShield: boolean;
  },
  bonuses?: CosmicTalentBonuses
): FleetStepEvents {
  const events: FleetStepEvents = {
    torpedoFired: false,
    broadsideFired: false,
    squadronDeployed: false,
    shieldRotated: false,
    enemyKilled: false,
    carrierHit: false,
    gameOver: false,
    hitPoints: [],
    killPoints: [],
  };
  if (state.phase !== 'playing') return events;

  const damageMult = bonuses?.damageMult ?? 1;
  const hullMult = bonuses?.hullMult ?? 1;
  const econMult = bonuses?.econMult ?? 1;
  const chronoMult = bonuses?.chronoMult ?? 1;
  const dt = Math.min(Math.max(Number.isFinite(rawDt) ? rawDt : 0.016, 0.001), 0.05);
  state.elapsedSec += dt;

  state.torpedoCooldown = Math.max(0, state.torpedoCooldown - dt);
  state.broadsideCooldown = Math.max(0, state.broadsideCooldown - dt);
  state.squadronCooldown = Math.max(0, state.squadronCooldown - dt);
  state.shield = Math.min(state.maxShield, state.shield + 4.5 * hullMult * dt);

  if (input.rotateShield) {
    rotateCarrierShield(state, 1);
    events.shieldRotated = true;
  }
  if (input.deploySquadron && deployFighterSquadron(state, bonuses)) {
    events.squadronDeployed = true;
  }

  // Carrier Helm Navigation
  let mx = input.moveX;
  let mz = input.moveZ;
  const mag = Math.hypot(mx, mz);
  if (mag > 1) {
    mx /= mag;
    mz /= mag;
  }
  const carrierSpeed = 10.5 * chronoMult;
  state.carrier.x += mx * carrierSpeed * dt;
  state.carrier.z += mz * carrierSpeed * dt;
  const r = Math.hypot(state.carrier.x, state.carrier.z);
  if (r > FLEET_ARENA_RADIUS) {
    state.carrier.x = (state.carrier.x / r) * FLEET_ARENA_RADIUS;
    state.carrier.z = (state.carrier.z / r) * FLEET_ARENA_RADIUS;
  }
  state.carrier.speedNorm = Math.min(1, mag);
  if (mag > 0.1) {
    state.carrier.yaw = Math.atan2(mx, mz);
  }

  // Nearest enemy targeting
  let nearest: FleetEnemyShip | null = null;
  let nearestDist = Infinity;
  for (const e of state.enemies) {
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
    const d = Math.hypot(e.x - state.carrier.x, e.z - state.carrier.z);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = e;
    }
  }

  // Carrier Auto-Broadside Turrets
  if (nearest && nearestDist < 26 && state.broadsideCooldown <= 0) {
    state.broadsideCooldown = 0.45 / chronoMult;
    const dx = (nearest.x - state.carrier.x) / Math.max(0.01, nearestDist);
    const dz = (nearest.z - state.carrier.z) / Math.max(0.01, nearestDist);
    state.bolts.push({
      id: state.nextEntityId++,
      x: state.carrier.x + dx * 2.2,
      z: state.carrier.z + dz * 2.2,
      vx: dx * 34,
      vz: dz * 34,
      damage: 18 * damageMult,
      fromPlayer: true,
      isTorpedo: false,
      life: 1.1,
    });
    events.broadsideFired = true;
  }

  // Heavy Photon Torpedoes
  if (input.fireTorpedo && state.torpedoCooldown <= 0) {
    state.torpedoCooldown = 2.2 / chronoMult;
    const aimYaw = nearest
      ? Math.atan2(nearest.x - state.carrier.x, nearest.z - state.carrier.z)
      : state.carrier.yaw;
    for (const spread of [-0.12, 0.12]) {
      const a = aimYaw + spread;
      state.bolts.push({
        id: state.nextEntityId++,
        x: state.carrier.x + Math.sin(a) * 2.5,
        z: state.carrier.z + Math.cos(a) * 2.5,
        vx: Math.sin(a) * 28,
        vz: Math.cos(a) * 28,
        damage: 58 * damageMult,
        fromPlayer: true,
        isTorpedo: true,
        life: 1.7,
      });
    }
    events.torpedoFired = true;
  }

  // AI Fighter Squadron Swarm Logic
  for (let i = 0; i < state.fighters.length; i++) {
    const f = state.fighters[i];
    f.fireCooldown = Math.max(0, f.fireCooldown - dt);
    const target = state.enemies[i % Math.max(1, state.enemies.length)] ?? null;
    if (target) {
      const orbitA = state.elapsedSec * 1.4 + i * 1.57;
      const tx = target.x + Math.cos(orbitA) * 6.5;
      const tz = target.z + Math.sin(orbitA) * 6.5;
      const dx = tx - f.x;
      const dz = tz - f.z;
      const d = Math.hypot(dx, dz) || 1;
      f.x += (dx / d) * 14.5 * chronoMult * dt;
      f.z += (dz / d) * 14.5 * chronoMult * dt;
      f.yaw = Math.atan2(target.x - f.x, target.z - f.z);
      if (f.fireCooldown <= 0 && Math.hypot(target.x - f.x, target.z - f.z) < 16) {
        f.fireCooldown = 0.55 / chronoMult;
        const td = Math.hypot(target.x - f.x, target.z - f.z) || 1;
        state.bolts.push({
          id: state.nextEntityId++,
          x: f.x,
          z: f.z,
          vx: ((target.x - f.x) / td) * 32,
          vz: ((target.z - f.z) / td) * 32,
          damage: 14 * damageMult,
          fromPlayer: true,
          isTorpedo: false,
          life: 0.9,
        });
      }
    } else {
      const escortA = state.carrier.yaw + (i - 1.5) * 0.7;
      const ex = state.carrier.x + Math.sin(escortA) * 5.0;
      const ez = state.carrier.z + Math.cos(escortA) * 5.0;
      f.x += (ex - f.x) * Math.min(1, 5 * dt);
      f.z += (ez - f.z) * Math.min(1, 5 * dt);
      f.yaw = state.carrier.yaw;
    }
  }

  // Update Bolts & Hits
  for (let i = state.bolts.length - 1; i >= 0; i--) {
    const b = state.bolts[i];
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.life -= dt;
    let consumed = b.life <= 0;
    if (!consumed && b.fromPlayer) {
      for (const e of state.enemies) {
        if (Math.hypot(e.x - b.x, e.z - b.z) < e.radius + (b.isTorpedo ? 1.1 : 0.7)) {
          e.hp -= b.damage;
          e.hitFlash = 1.0;
          events.hitPoints.push({ x: b.x, z: b.z, heavy: b.isTorpedo });
          consumed = true;
          break;
        }
      }
    } else if (!consumed && !b.fromPlayer) {
      if (Math.hypot(b.x - state.carrier.x, b.z - state.carrier.z) < 2.6) {
        const fortified =
          state.shield > 0 && isHitOnFortifiedArc(state.carrier, b.x, b.z, state.shieldArc);
        const dmg = fortified ? b.damage * 0.3 : b.damage;
        if (state.shield >= dmg) {
          state.shield -= dmg;
        } else {
          const rem = dmg - state.shield;
          state.shield = 0;
          state.hull = Math.max(0, state.hull - rem);
        }
        events.carrierHit = true;
        consumed = true;
      }
    }
    if (consumed) state.bolts.splice(i, 1);
  }

  // Enemy Ships AI & Deaths
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    if (e.hp <= 0) {
      state.kills += 1;
      state.score += Math.round((e.isDreadnought ? 360 : 85) * econMult);
      events.enemyKilled = true;
      events.killPoints.push({ x: e.x, z: e.z, isBoss: e.isDreadnought });
      state.enemies.splice(i, 1);
      continue;
    }
    const dx = state.carrier.x - e.x;
    const dz = state.carrier.z - e.z;
    const d = Math.hypot(dx, dz) || 1;
    e.yaw = Math.atan2(dx, dz);
    if (d > 11.5) {
      e.x += (dx / d) * e.speed * dt;
      e.z += (dz / d) * e.speed * dt;
    } else {
      // Strafe orbit
      e.x += (-dz / d) * e.speed * 0.65 * dt;
      e.z += (dx / d) * e.speed * 0.65 * dt;
    }
    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0 && d < 28) {
      e.fireCooldown = e.isDreadnought ? 1.5 : 2.3;
      state.bolts.push({
        id: state.nextEntityId++,
        x: e.x + (dx / d) * 1.8,
        z: e.z + (dz / d) * 1.8,
        vx: (dx / d) * 20,
        vz: (dz / d) * 20,
        damage: e.isDreadnought ? 20 : 11,
        fromPlayer: false,
        isTorpedo: false,
        life: 2.0,
      });
    }
  }

  if (state.hull <= 0) {
    state.hull = 0;
    state.phase = 'game_over';
    events.gameOver = true;
    return events;
  }

  if (state.enemies.length === 0) {
    state.wave += 1;
    state.shield = Math.min(state.maxShield, state.shield + Math.round(state.maxShield * 0.35));
    spawnFleetWave(state);
  }

  return events;
}

export function snapshotStarshipFleet(
  state: StarshipFleetState,
  bonuses?: CosmicTalentBonuses
): StarshipFleetHudSnapshot {
  const chronoMult = bonuses?.chronoMult ?? 1;
  const boss = state.enemies.find((e) => e.isDreadnought);
  return {
    phase: state.phase,
    wave: state.wave,
    score: state.score,
    kills: state.kills,
    hull: Math.ceil(state.hull),
    maxHull: state.maxHull,
    shield: Math.ceil(state.shield),
    maxShield: state.maxShield,
    shieldArc: state.shieldArc,
    fightersActive: state.fighters.length,
    maxFighters: MAX_FIGHTERS,
    torpedoReadyRatio: Math.max(0, Math.min(1, 1 - state.torpedoCooldown / (2.2 / chronoMult))),
    squadronReadyRatio: Math.max(0, Math.min(1, 1 - state.squadronCooldown / (8.0 / chronoMult))),
    bossHpRatio: boss ? Math.max(0, boss.hp / boss.maxHp) : null,
  };
}

export const starshipFleetChannel = createGameChannel<StarshipFleetHudSnapshot, StarshipFleetCommand>(
  snapshotStarshipFleet(createStarshipFleetState())
);
