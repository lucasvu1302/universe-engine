export type LaunchVehicleId = 'falcon_9' | 'saturn_v' | 'space_shuttle' | 'starship';
export type LaunchFlightMode = 'ascent' | 'docking' | 'eva';
export type BoosterLandingPhase = 'ATTACHED' | 'BOOSTBACK' | 'ENTRY_BURN' | 'LANDING_BURN' | 'LANDED';
export type AerocaptureHeatStatus = 'NOMINAL' | 'ELEVATED' | 'CRITICAL';

export interface LaunchVehicleSpec {
  id: LaunchVehicleId;
  name: string;
  nameVi: string;
  agency: string;
  thrustMN: number;
  stages: number;
  stageSepTimeSec: number;
  boosterReusable: boolean;
  maxQFactor: number;
  peakAccelG: number;
  heatLimitC: number;
  summary: string;
  summaryVi: string;
}

export const LAUNCH_VEHICLE_IDS: readonly LaunchVehicleId[] = [
  'falcon_9',
  'saturn_v',
  'space_shuttle',
  'starship',
] as const;

export const LAUNCH_VEHICLE_SPECS: Record<LaunchVehicleId, LaunchVehicleSpec> = {
  falcon_9: {
    id: 'falcon_9',
    name: 'Falcon 9 + Dragon',
    nameVi: 'Falcon 9 + Crew Dragon',
    agency: 'SpaceX',
    thrustMN: 7.6,
    stages: 2,
    stageSepTimeSec: 100,
    boosterReusable: true,
    maxQFactor: 1.0,
    peakAccelG: 3.8,
    heatLimitC: 1650,
    summary: '9 Merlin 1D reusable booster + MVac second stage & Crew Dragon capsule.',
    summaryVi: 'Tầng đẩy tái sử dụng 9 động cơ Merlin 1D + tầng 2 MVac & tàu Crew Dragon.',
  },
  saturn_v: {
    id: 'saturn_v',
    name: 'Saturn V Apollo',
    nameVi: 'Tên Lửa Saturn V Apollo',
    agency: 'NASA',
    thrustMN: 34.5,
    stages: 3,
    stageSepTimeSec: 105,
    boosterReusable: false,
    maxQFactor: 1.12,
    peakAccelG: 4.1,
    heatLimitC: 2760,
    summary: '5 F-1 kerosene engines generating 34.5 MN liftoff thrust for lunar missions.',
    summaryVi: '5 động cơ F-1 khổng lồ tạo lực đẩy 34,5 MN đưa tàu Apollo lên Mặt Trăng.',
  },
  space_shuttle: {
    id: 'space_shuttle',
    name: 'Space Shuttle STS',
    nameVi: 'Tàu Con Thoi STS',
    agency: 'NASA',
    thrustMN: 30.1,
    stages: 2,
    stageSepTimeSec: 120,
    boosterReusable: true,
    maxQFactor: 1.08,
    peakAccelG: 3.0,
    heatLimitC: 1510,
    summary: 'Delta-wing reusable orbiter with twin solid rocket boosters and external tank.',
    summaryVi: 'Tàu quỹ đạo cánh tam giác tái sử dụng với cặp tên lửa đẩy rắn và bình nhiên liệu ngoài.',
  },
  starship: {
    id: 'starship',
    name: 'Starship Super Heavy',
    nameVi: 'Starship Super Heavy',
    agency: 'SpaceX',
    thrustMN: 74.4,
    stages: 2,
    stageSepTimeSec: 108,
    boosterReusable: true,
    maxQFactor: 1.18,
    peakAccelG: 3.6,
    heatLimitC: 1450,
    summary: 'Full-flow staged combustion Raptor fleet (33 booster + 6 ship) stainless steel stack.',
    summaryVi: 'Tổ hợp thép không gỉ 33 động cơ Raptor tái sử dụng toàn phần lên quỹ đạo.',
  },
};

export interface DockingRcsInput {
  tx: number; // +right / -left
  ty: number; // +up / -down
  tz: number; // +forward toward port / -back
  pitch: number;
  yaw: number;
  roll: number;
}

export interface DockingSimulationState {
  // LVLH relative coordinates (meters): z = along-track toward ISS PMA-2, x = radial, y = cross-track
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  pitchDeg: number;
  yawDeg: number;
  rollDeg: number;
  omegaPitch: number;
  omegaYaw: number;
  omegaRoll: number;
  rangeM: number;
  relSpeedMs: number;
  propellantPct: number;
  aligned: boolean;
  docked: boolean;
  lastThrustActive: boolean;
}

export interface EvaTetherInput {
  forward: number;
  strafe: number;
  vertical: number;
  reelDelta: number; // +extend / -retract tether
}

export interface EvaTetherState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  tetherLengthMaxM: number;
  distanceM: number;
  tetherTensionN: number;
  oxygenPct: number;
  suitBatteryPct: number;
  jetpackFuelPct: number;
}

export function createInitialDockingState(): DockingSimulationState {
  const x = 1.8;
  const y = -1.2;
  const z = -26.0;
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0.12,
    pitchDeg: 3.5,
    yawDeg: -4.0,
    rollDeg: 2.0,
    omegaPitch: 0,
    omegaYaw: 0,
    omegaRoll: 0,
    rangeM: Math.hypot(x, y, z),
    relSpeedMs: 0.12,
    propellantPct: 100,
    aligned: false,
    docked: false,
    lastThrustActive: false,
  };
}

/**
 * Steps 6-DOF Clohessy-Wiltshire (Hill) relative orbital equations in ISS 400km LEO LVLH frame.
 * Mean motion n = 0.00113 rad/s.
 */
export function stepClohessyWiltshireDocking(
  state: DockingSimulationState,
  input: DockingRcsInput,
  dtSec: number
): DockingSimulationState {
  const dt = Math.min(Math.max(dtSec, 0), 0.05);
  if (state.docked || dt <= 0) return state;

  const n = 0.00113; // ISS orbital mean motion (rad/s)
  const rcsAccel = 0.65; // m/s^2 cold-gas / Draco RCS authority
  const rotAccel = 9.0; // deg/s^2
  const hasFuel = state.propellantPct > 0.1;

  const fx = hasFuel ? input.tx * rcsAccel : 0;
  const fy = hasFuel ? input.ty * rcsAccel : 0;
  const fz = hasFuel ? input.tz * rcsAccel : 0;

  // Linearized Clohessy-Wiltshire equations (radial x, along-track z, cross-track y)
  const ax = 3 * n * n * state.x + 2 * n * state.vz + fx;
  const az = -2 * n * state.vx + fz;
  const ay = -n * n * state.y + fy;

  state.vx += ax * dt;
  state.vy += ay * dt;
  state.vz += az * dt;

  // Gentle RCS attitude rate control
  if (hasFuel) {
    state.omegaPitch += input.pitch * rotAccel * dt;
    state.omegaYaw += input.yaw * rotAccel * dt;
    state.omegaRoll += input.roll * rotAccel * dt;
  }
  // Automatic rate-damper (SAS) when no rotation input pressed
  const sasDamp = Math.exp(-2.8 * dt);
  if (Math.abs(input.pitch) < 0.05) state.omegaPitch *= sasDamp;
  if (Math.abs(input.yaw) < 0.05) state.omegaYaw *= sasDamp;
  if (Math.abs(input.roll) < 0.05) state.omegaRoll *= sasDamp;

  state.pitchDeg = Math.max(-45, Math.min(45, state.pitchDeg + state.omegaPitch * dt));
  state.yawDeg = Math.max(-45, Math.min(45, state.yawDeg + state.omegaYaw * dt));
  state.rollDeg = Math.max(-45, Math.min(45, state.rollDeg + state.omegaRoll * dt));

  state.x = Math.max(-35, Math.min(35, state.x + state.vx * dt));
  state.y = Math.max(-35, Math.min(35, state.y + state.vy * dt));
  state.z = Math.max(-80, Math.min(0.4, state.z + state.vz * dt));

  const thrustMag =
    Math.abs(input.tx) +
    Math.abs(input.ty) +
    Math.abs(input.tz) +
    Math.abs(input.pitch) +
    Math.abs(input.yaw) +
    Math.abs(input.roll);
  state.lastThrustActive = hasFuel && thrustMag > 0.05;
  if (state.lastThrustActive) {
    state.propellantPct = Math.max(0, state.propellantPct - thrustMag * 0.45 * dt);
  }

  state.rangeM = Math.hypot(state.x, state.y, state.z);
  state.relSpeedMs = Math.hypot(state.vx, state.vy, state.vz);
  const attErr = Math.max(Math.abs(state.pitchDeg), Math.abs(state.yawDeg), Math.abs(state.rollDeg));
  const lateralErr = Math.hypot(state.x, state.y);

  state.aligned = lateralErr < 0.75 && attErr < 5.0;
  if (state.rangeM < 0.85 && lateralErr < 0.55 && state.relSpeedMs < 0.25 && attErr < 5.5) {
    state.docked = true;
    state.vx = 0;
    state.vy = 0;
    state.vz = 0;
    state.x = 0;
    state.y = 0;
    state.z = 0;
  }

  return state;
}

export function createInitialEvaState(): EvaTetherState {
  return {
    x: 1.5,
    y: 0.4,
    z: 6.5,
    vx: 0,
    vy: 0,
    vz: 0,
    tetherLengthMaxM: 22.0,
    distanceM: Math.hypot(1.5, 0.4, 6.5),
    tetherTensionN: 0,
    oxygenPct: 100,
    suitBatteryPct: 100,
    jetpackFuelPct: 100,
  };
}

export function stepEvaTether(
  state: EvaTetherState,
  input: EvaTetherInput,
  dtSec: number
): EvaTetherState {
  const dt = Math.min(Math.max(dtSec, 0), 0.05);
  if (dt <= 0) return state;

  state.tetherLengthMaxM = Math.max(4.0, Math.min(35.0, state.tetherLengthMaxM + input.reelDelta * 4.5 * dt));

  const thrusterAccel = 1.6;
  const hasFuel = state.jetpackFuelPct > 0.1;
  if (hasFuel) {
    state.vx += input.strafe * thrusterAccel * dt;
    state.vy += input.vertical * thrusterAccel * dt;
    state.vz += input.forward * thrusterAccel * dt;
  }

  const thrustMag = Math.abs(input.forward) + Math.abs(input.strafe) + Math.abs(input.vertical);
  if (hasFuel && thrustMag > 0.05) {
    state.jetpackFuelPct = Math.max(0, state.jetpackFuelPct - thrustMag * 0.55 * dt);
  }

  state.x += state.vx * dt;
  state.y += state.vy * dt;
  state.z += state.vz * dt;

  const dist = Math.hypot(state.x, state.y, state.z);
  state.distanceM = dist;

  // Elastic safety tether constraint when dist exceeds max tether length
  if (dist > state.tetherLengthMaxM && dist > 1e-4) {
    const stretch = dist - state.tetherLengthMaxM;
    const nx = state.x / dist;
    const ny = state.y / dist;
    const nz = state.z / dist;
    const radialVel = state.vx * nx + state.vy * ny + state.vz * nz;
    const springForce = stretch * 14.0 + Math.max(0, radialVel) * 6.0;
    state.tetherTensionN = Math.min(450, springForce * 12);

    const pull = springForce * dt;
    state.vx -= nx * pull;
    state.vy -= ny * pull;
    state.vz -= nz * pull;

    state.x = nx * (state.tetherLengthMaxM + Math.min(0.4, stretch * 0.5));
    state.y = ny * (state.tetherLengthMaxM + Math.min(0.4, stretch * 0.5));
    state.z = nz * (state.tetherLengthMaxM + Math.min(0.4, stretch * 0.5));
    state.distanceM = Math.hypot(state.x, state.y, state.z);
  } else {
    state.tetherTensionN = 0;
  }

  // Subtle SafER micro-damping
  const damp = Math.exp(-0.25 * dt);
  state.vx *= damp;
  state.vy *= damp;
  state.vz *= damp;

  state.oxygenPct = Math.max(0, state.oxygenPct - 0.06 * dt);
  state.suitBatteryPct = Math.max(0, state.suitBatteryPct - 0.04 * dt);

  return state;
}
