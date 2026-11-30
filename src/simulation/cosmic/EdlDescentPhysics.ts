import { createRuntimeChannel } from '@/engine/runtime/runtimeChannel';

export type EdlScenarioId = 'apollo_artemis_lunar' | 'mars_skycrane_edl' | 'titan_huygens_chute';
export type EdlControlMode = 'autopilot' | 'manual';
export type EdlOutcome = 'descending' | 'landed_safe' | 'crash_failed';
export type EdlSurfaceTarget = 'moon' | 'mars' | 'titan';

export type EdlPhaseId =
  | 'entry_interface'
  | 'powered_descent'
  | 'supersonic_chute'
  | 'trn_divert'
  | 'skycrane_bridle'
  | 'flyaway'
  | 'drogue_chute'
  | 'main_chute'
  | 'touchdown'
  | 'crashed';

export interface EdlHazard {
  id: string;
  xM: number;
  zM: number;
  radiusM: number;
  kind: 'crater' | 'boulder' | 'shoreline_rock';
}

export interface EdlScenarioMeta {
  id: EdlScenarioId;
  titleEn: string;
  titleVi: string;
  bodyNameEn: string;
  bodyNameVi: string;
  gravityMs2: number;
  initialAltM: number;
  initialVyMs: number;
  initialVxMs: number;
  initialVzMs: number;
  initialPosXM: number;
  initialPosZM: number;
  initialFuelKg: number;
  dryMassKg: number;
  maxThrustN: number;
  ispS: number;
  safeVyMaxMs: number;
  safeVxMaxMs: number;
  safeLzRadiusM: number;
  hasEngine: boolean;
  targetSurface: EdlSurfaceTarget;
  hazards: EdlHazard[];
  accentHex: string;
  summaryEn: string;
  summaryVi: string;
}

export const EDL_SCENARIO_IDS: readonly EdlScenarioId[] = [
  'apollo_artemis_lunar',
  'mars_skycrane_edl',
  'titan_huygens_chute',
] as const;

export const EDL_SCENARIOS: Record<EdlScenarioId, EdlScenarioMeta> = {
  apollo_artemis_lunar: {
    id: 'apollo_artemis_lunar',
    titleEn: 'Apollo / Artemis Lunar PDI',
    titleVi: 'Hạ Cánh Mặt Trăng (Apollo / Artemis)',
    bodyNameEn: 'Moon',
    bodyNameVi: 'Mặt Trăng',
    gravityMs2: 1.62,
    initialAltM: 180,
    initialVyMs: -11.5,
    initialVxMs: 5.4,
    initialVzMs: -2.8,
    initialPosXM: -34,
    initialPosZM: 16,
    initialFuelKg: 420,
    dryMassKg: 4800,
    maxThrustN: 27000,
    ispS: 311,
    safeVyMaxMs: 2.0,
    safeVxMaxMs: 1.0,
    safeLzRadiusM: 15,
    hasEngine: true,
    targetSurface: 'moon',
    accentHex: '#f59e0b',
    hazards: [
      { id: 'lunar_crater_nw', xM: -24, zM: 12, radiusM: 8.5, kind: 'crater' },
      { id: 'lunar_boulder_se', xM: 20, zM: -14, radiusM: 6.5, kind: 'boulder' },
      { id: 'lunar_crater_sw', xM: -16, zM: -22, radiusM: 8.0, kind: 'crater' },
      { id: 'lunar_boulder_ne', xM: 22, zM: 18, radiusM: 7.0, kind: 'boulder' },
    ],
    summaryEn: 'Vacuum DPS engine throttle (10-100%) + hazard crater/boulder redesignation.',
    summaryVi: 'Động cơ chân không DPS (10-100%) & né hố va chạm / tảng đá bãi đáp.',
  },
  mars_skycrane_edl: {
    id: 'mars_skycrane_edl',
    titleEn: 'Mars Skycrane EDL & TRN',
    titleVi: 'Đổ Bộ Sao Hỏa (Dù Siêu Thanh & Skycrane)',
    bodyNameEn: 'Mars',
    bodyNameVi: 'Sao Hỏa',
    gravityMs2: 3.71,
    initialAltM: 125000,
    initialVyMs: -2200,
    initialVxMs: 5400,
    initialVzMs: 0,
    initialPosXM: -32000,
    initialPosZM: 10,
    initialFuelKg: 380,
    dryMassKg: 2400,
    maxThrustN: 26000,
    ispS: 225,
    safeVyMaxMs: 1.2,
    safeVxMaxMs: 1.0,
    safeLzRadiusM: 16,
    hasEngine: true,
    targetSurface: 'mars',
    accentHex: '#fb7185',
    hazards: [
      { id: 'mars_crater_nw', xM: -22, zM: 14, radiusM: 7.5, kind: 'crater' },
      { id: 'mars_boulder_se', xM: 19, zM: -12, radiusM: 6.5, kind: 'boulder' },
      { id: 'mars_boulder_sw', xM: -17, zM: -20, radiusM: 7.0, kind: 'boulder' },
      { id: 'mars_crater_ne', xM: 24, zM: 16, radiusM: 8.5, kind: 'crater' },
    ],
    summaryEn: '125 km Mach 25 entry -> supersonic chute -> TRN divert -> 20 m Skycrane bridle.',
    summaryVi: 'Xuyên khí quyển 125 km Mach 25 -> dù siêu thanh -> radar TRN -> cẩu dây 20 m.',
  },
  titan_huygens_chute: {
    id: 'titan_huygens_chute',
    titleEn: 'Titan Huygens Chute Descent',
    titleVi: 'Thả Dù Huygens Xuống Titan',
    bodyNameEn: 'Titan',
    bodyNameVi: 'Titan',
    gravityMs2: 1.352,
    initialAltM: 45000,
    initialVyMs: -420,
    initialVxMs: 520,
    initialVzMs: 0,
    initialPosXM: -1200,
    initialPosZM: 8,
    initialFuelKg: 0,
    dryMassKg: 320,
    maxThrustN: 0,
    ispS: 1,
    safeVyMaxMs: 5.5,
    safeVxMaxMs: 3.0,
    safeLzRadiusM: 20,
    hasEngine: false,
    targetSurface: 'titan',
    accentHex: '#fbbf24',
    hazards: [
      { id: 'titan_rock_w', xM: -25, zM: 10, radiusM: 8.0, kind: 'shoreline_rock' },
      { id: 'titan_rock_e', xM: 24, zM: -14, radiusM: 7.5, kind: 'shoreline_rock' },
      { id: 'titan_dune_s', xM: -12, zM: -26, radiusM: 8.5, kind: 'shoreline_rock' },
    ],
    summaryEn: 'Dense N2/CH4 haze multi-stage chute descent onto hydrocarbon shoreline.',
    summaryVi: 'Khí quyển đặc N2/CH4 sương cam, dù 3 tầng đáp bùn hydrocarbon không cần động cơ.',
  },
};

export function getEdlTargetSurface(scenarioId: EdlScenarioId): EdlSurfaceTarget {
  return EDL_SCENARIOS[scenarioId]?.targetSurface ?? 'moon';
}

export interface EdlControlInput {
  throttlePct?: number;
  lateralX?: number; // -1..+1
  lateralZ?: number; // -1..+1
  rcsBurst?: boolean;
  targetLzDeltaX?: number;
  targetLzDeltaZ?: number;
}

export interface EdlSimulationState {
  scenarioId: EdlScenarioId;
  controlMode: EdlControlMode;
  phase: EdlPhaseId;
  outcome: EdlOutcome;
  elapsedS: number;
  altM: number;
  vyMs: number;
  vxMs: number;
  vzMs: number;
  posXM: number;
  posZM: number;
  targetLzXM: number;
  targetLzZM: number;
  fuelKg: number;
  throttlePct: number;
  mach: number;
  gLoad: number;
  dynamicPressureKpa: number;
  chuteDeployed: boolean;
  bridleDeployed: boolean;
  bridleLengthM: number;
  bridleReleased: boolean;
  flyawayOffsetM: number;
  touchdownVyMs: number;
  touchdownLateralMs: number;
  touchdownReleaseAltM: number;
  nearestHazardDistM: number;
}

export interface EdlHudSnapshot {
  scenarioId: EdlScenarioId;
  controlMode: EdlControlMode;
  phase: EdlPhaseId;
  outcome: EdlOutcome;
  elapsedS: number;
  altM: number;
  vyMs: number;
  vxMs: number;
  vzMs: number;
  lateralSpeedMs: number;
  posXM: number;
  posZM: number;
  targetLzXM: number;
  targetLzZM: number;
  fuelKg: number;
  maxFuelKg: number;
  throttlePct: number;
  mach: number;
  gLoad: number;
  dynamicPressureKpa: number;
  chuteDeployed: boolean;
  bridleDeployed: boolean;
  bridleLengthM: number;
  flyawayOffsetM: number;
  nearestHazardDistM: number;
  targetSurface: EdlSurfaceTarget;
}

export type EdlCommand =
  | { type: 'set_scenario'; scenarioId: EdlScenarioId }
  | { type: 'set_mode'; mode: EdlControlMode }
  | { type: 'set_throttle'; throttlePct: number }
  | { type: 'nudge_lz'; dx: number; dz: number }
  | { type: 'rcs_burst' }
  | { type: 'reset' };

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

function computeNearestHazardDist(
  hazards: readonly EdlHazard[],
  xM: number,
  zM: number
): number {
  let minDist = 999;
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    const d = Math.hypot(xM - h.xM, zM - h.zM) - h.radiusM;
    if (d < minDist) minDist = d;
  }
  return minDist;
}

function isOnHazard(hazards: readonly EdlHazard[], xM: number, zM: number): boolean {
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    if (Math.hypot(xM - h.xM, zM - h.zM) < h.radiusM) {
      return true;
    }
  }
  return false;
}

export function createEdlState(
  scenarioId: EdlScenarioId = 'apollo_artemis_lunar',
  controlMode: EdlControlMode = 'autopilot'
): EdlSimulationState {
  const meta = EDL_SCENARIOS[scenarioId] ?? EDL_SCENARIOS.apollo_artemis_lunar;
  const initialPhase: EdlPhaseId =
    scenarioId === 'apollo_artemis_lunar' ? 'powered_descent' : 'entry_interface';
  const speed = Math.hypot(meta.initialVxMs, meta.initialVyMs, meta.initialVzMs);
  const soundSpeed = scenarioId === 'mars_skycrane_edl' ? 240 : scenarioId === 'titan_huygens_chute' ? 195 : 1;

  return {
    scenarioId,
    controlMode,
    phase: initialPhase,
    outcome: 'descending',
    elapsedS: 0,
    altM: meta.initialAltM,
    vyMs: meta.initialVyMs,
    vxMs: meta.initialVxMs,
    vzMs: meta.initialVzMs,
    posXM: meta.initialPosXM,
    posZM: meta.initialPosZM,
    targetLzXM: 0,
    targetLzZM: 0,
    fuelKg: meta.initialFuelKg,
    throttlePct: meta.hasEngine ? 30 : 10,
    mach: meta.id === 'apollo_artemis_lunar' ? 0 : speed / soundSpeed,
    gLoad: meta.gravityMs2 / 9.80665,
    dynamicPressureKpa: 0,
    chuteDeployed: false,
    bridleDeployed: false,
    bridleLengthM: 0,
    bridleReleased: false,
    flyawayOffsetM: 0,
    touchdownVyMs: 0,
    touchdownLateralMs: 0,
    touchdownReleaseAltM: 0,
    nearestHazardDistM: computeNearestHazardDist(meta.hazards, meta.initialPosXM, meta.initialPosZM),
  };
}

export function snapshotEdlState(state: EdlSimulationState): EdlHudSnapshot {
  const meta = EDL_SCENARIOS[state.scenarioId];
  return {
    scenarioId: state.scenarioId,
    controlMode: state.controlMode,
    phase: state.phase,
    outcome: state.outcome,
    elapsedS: state.elapsedS,
    altM: state.altM,
    vyMs: state.vyMs,
    vxMs: state.vxMs,
    vzMs: state.vzMs,
    lateralSpeedMs: Math.hypot(state.vxMs, state.vzMs),
    posXM: state.posXM,
    posZM: state.posZM,
    targetLzXM: state.targetLzXM,
    targetLzZM: state.targetLzZM,
    fuelKg: state.fuelKg,
    maxFuelKg: meta.initialFuelKg,
    throttlePct: state.throttlePct,
    mach: state.mach,
    gLoad: state.gLoad,
    dynamicPressureKpa: state.dynamicPressureKpa,
    chuteDeployed: state.chuteDeployed,
    bridleDeployed: state.bridleDeployed,
    bridleLengthM: state.bridleLengthM,
    flyawayOffsetM: state.flyawayOffsetM,
    nearestHazardDistM: state.nearestHazardDistM,
    targetSurface: meta.targetSurface,
  };
}

/**
 * Advances an EDL simulation state in-place with zero heap allocations for 60 FPS useFrame loops.
 */
export function stepEdlInPlace(
  state: EdlSimulationState,
  dtS: number,
  input?: EdlControlInput
): void {
  const safeDt = clamp(dtS, 0.001, 0.25);
  const meta = EDL_SCENARIOS[state.scenarioId];

  if (input?.targetLzDeltaX) {
    state.targetLzXM = clamp(state.targetLzXM + input.targetLzDeltaX, -32, 32);
  }
  if (input?.targetLzDeltaZ) {
    state.targetLzZM = clamp(state.targetLzZM + input.targetLzDeltaZ, -32, 32);
  }

  // Post-landing Mars Skycrane flyaway animation continues deterministically
  if (state.outcome !== 'descending') {
    if (state.scenarioId === 'mars_skycrane_edl' && state.outcome === 'landed_safe') {
      state.phase = 'flyaway';
      state.flyawayOffsetM = Math.min(80, state.flyawayOffsetM + 14.0 * safeDt);
      state.elapsedS += safeDt;
    }
    return;
  }

  state.elapsedS += safeDt;
  const g = meta.gravityMs2;
  const totalMass = meta.dryMassKg + Math.max(0, state.fuelKg);

  // Determine effective phase timestep (high-altitude aerodynamic phases compress cleanly
  // while terminal powered descent / < 220 m runs at 1x real time).
  let effDt = safeDt;
  if (state.scenarioId === 'mars_skycrane_edl') {
    if (state.phase === 'entry_interface') effDt = safeDt * 12;
    else if (state.phase === 'supersonic_chute') effDt = safeDt * 10;
    else if (state.phase === 'trn_divert' && state.altM > 220) effDt = safeDt * 4;
  } else if (state.scenarioId === 'titan_huygens_chute') {
    if (state.phase === 'entry_interface') effDt = safeDt * 18;
    else if (state.phase === 'drogue_chute') effDt = safeDt * 24;
    else if (state.phase === 'main_chute' && state.altM > 45) effDt = safeDt * 24;
  }

  // Sub-step integration for numerical stability across compressed high-altitude phases
  const subSteps = effDt > safeDt * 1.5 ? 6 : 1;
  const h = effDt / subSteps;

  for (let s = 0; s < subSteps; s++) {
    if (state.outcome !== 'descending') break;

    if (state.scenarioId === 'apollo_artemis_lunar') {
      stepLunarSubstep(state, meta, h, g, totalMass, input);
    } else if (state.scenarioId === 'mars_skycrane_edl') {
      stepMarsSubstep(state, meta, h, g, totalMass, input);
    } else {
      stepTitanSubstep(state, meta, h, g, totalMass, input);
    }
  }

  state.nearestHazardDistM = computeNearestHazardDist(meta.hazards, state.posXM, state.posZM);
}

function stepLunarSubstep(
  state: EdlSimulationState,
  meta: EdlScenarioMeta,
  dt: number,
  g: number,
  totalMass: number,
  input?: EdlControlInput
): void {
  state.phase = 'powered_descent';
  state.chuteDeployed = false;
  state.mach = 0;
  state.dynamicPressureKpa = 0;

  let throttlePct = state.throttlePct;
  let ax = 0;
  let az = 0;

  if (state.controlMode === 'autopilot') {
    const vyRef =
      state.altM > 35
        ? -Math.max(2.0, Math.min(11.5, Math.sqrt(2 * 0.95 * (state.altM - 4))))
        : state.altM > 6
          ? -Math.max(1.1, state.altM * 0.14)
          : -0.85;
    const aUpCmd = g + 2.4 * (vyRef - state.vyMs);
    throttlePct = clamp(((aUpCmd * totalMass) / meta.maxThrustN) * 100, 10, 100);

    const vxRef = clamp((state.targetLzXM - state.posXM) * 0.42, -9.0, 9.0);
    const vzRef = clamp((state.targetLzZM - state.posZM) * 0.42, -9.0, 9.0);
    ax = clamp(1.9 * (vxRef - state.vxMs), -4.2, 4.2);
    az = clamp(1.9 * (vzRef - state.vzMs), -4.2, 4.2);
  } else {
    throttlePct = clamp(input?.throttlePct ?? state.throttlePct, 10, 100);
    const lx = clamp(input?.lateralX ?? 0, -1, 1);
    const lz = clamp(input?.lateralZ ?? 0, -1, 1);
    const rcsGain = input?.rcsBurst ? 4.8 : 2.6;
    ax = lx * rcsGain;
    az = lz * rcsGain;
  }

  state.throttlePct = throttlePct;

  let thrustN = 0;
  if (state.fuelKg > 0) {
    thrustN = (throttlePct / 100) * meta.maxThrustN;
    const fuelBurn = (thrustN / (meta.ispS * 9.80665)) * dt;
    state.fuelKg = Math.max(0, state.fuelKg - fuelBurn);
  } else {
    ax = 0;
    az = 0;
  }

  const ay = thrustN / totalMass - g;
  state.gLoad = Math.hypot(ax, ay + g, az) / 9.80665;

  state.vyMs += ay * dt;
  state.vxMs += ax * dt;
  state.vzMs += az * dt;

  state.altM += state.vyMs * dt;
  state.posXM += state.vxMs * dt;
  state.posZM += state.vzMs * dt;

  if (state.altM <= 0) {
    state.altM = 0;
    state.touchdownVyMs = state.vyMs;
    state.touchdownLateralMs = Math.hypot(state.vxMs, state.vzMs);
    const hazardHit = isOnHazard(meta.hazards, state.posXM, state.posZM);
    const safe =
      Math.abs(state.touchdownVyMs) <= meta.safeVyMaxMs &&
      state.touchdownLateralMs <= meta.safeVxMaxMs &&
      !hazardHit;
    state.outcome = safe ? 'landed_safe' : 'crash_failed';
    state.phase = safe ? 'touchdown' : 'crashed';
    state.vyMs = 0;
    state.vxMs = 0;
    state.vzMs = 0;
  }
}

function stepMarsSubstep(
  state: EdlSimulationState,
  meta: EdlScenarioMeta,
  dt: number,
  g: number,
  totalMass: number,
  input?: EdlControlInput
): void {
  const soundSpeed = 240;

  if (state.phase === 'entry_interface') {
    state.chuteDeployed = false;
    state.bridleDeployed = false;
    const rho = 0.022 * Math.exp(-state.altM / 11100);
    const speed = Math.hypot(state.vxMs, state.vyMs, state.vzMs);
    const qPa = 0.5 * rho * speed * speed;
    state.dynamicPressureKpa = qPa / 1000;
    state.mach = speed / soundSpeed;

    const dragAccel = (qPa * 18.0) / totalMass;
    const ux = speed > 1e-3 ? state.vxMs / speed : 0;
    const uy = speed > 1e-3 ? state.vyMs / speed : -1;
    // Aeroshell lift-to-drag arrests sink rate as atmosphere thickens
    const liftUp = dragAccel * 0.34;
    const ax = -dragAccel * ux;
    const ay = -dragAccel * uy + liftUp - g;

    state.vxMs += ax * dt;
    state.vyMs = Math.min(-180, state.vyMs + ay * dt);
    state.altM += state.vyMs * dt;
    // Keep horizontal position converging cleanly toward entry gate ahead of LZ
    state.posXM = -28 - (state.altM / meta.initialAltM) * 32000;
    state.gLoad = Math.hypot(ax, ay + g) / 9.80665;

    if (state.altM <= 11000) {
      state.phase = 'supersonic_chute';
      state.chuteDeployed = true;
    }
    return;
  }

  if (state.phase === 'supersonic_chute') {
    state.chuteDeployed = true;
    const rho = 0.022 * Math.exp(-state.altM / 11100);
    const speed = Math.hypot(state.vxMs, state.vyMs, state.vzMs);
    const qPa = 0.5 * rho * speed * speed;
    state.dynamicPressureKpa = qPa / 1000;
    state.mach = speed / soundSpeed;

    const dragAccel = (qPa * 340.0) / totalMass;
    const ux = speed > 1e-3 ? state.vxMs / speed : 0;
    const uy = speed > 1e-3 ? state.vyMs / speed : -1;
    const ax = -dragAccel * ux;
    const ay = -dragAccel * uy - g;

    state.vxMs += ax * dt;
    state.vyMs += ay * dt;
    state.altM += state.vyMs * dt;
    state.posXM = -24 - Math.max(0, (state.altM - 1800) / 9200) * 16;
    state.gLoad = Math.hypot(ax, ay + g) / 9.80665;

    if (state.altM <= 1800) {
      state.phase = 'trn_divert';
      state.chuteDeployed = false;
      state.posXM = -24;
      state.posZM = 10;
      state.vxMs = 4.5;
      state.vzMs = -2.0;
      state.vyMs = Math.max(state.vyMs, -68);
    }
    return;
  }

  // Powered phases: 'trn_divert' and 'skycrane_bridle'
  state.chuteDeployed = false;
  const speed = Math.hypot(state.vxMs, state.vyMs, state.vzMs);
  state.mach = speed / soundSpeed;
  state.dynamicPressureKpa = (0.5 * 0.02 * speed * speed) / 1000;

  let throttlePct = state.throttlePct;
  let ax = 0;
  let az = 0;

  if (state.controlMode === 'autopilot') {
    let vyRef = -2.2;
    if (state.phase === 'skycrane_bridle') {
      vyRef = state.altM > 4.0 ? -1.4 : -0.75;
    } else if (state.altM > 120) {
      vyRef = -Math.max(8.0, Math.min(68.0, Math.sqrt(2 * 3.8 * (state.altM - 22))));
    } else if (state.altM > 28) {
      vyRef = -Math.max(3.5, (state.altM - 22) * 0.45 + 3.5);
    }
    const aUpCmd = g + 3.2 * (vyRef - state.vyMs);
    throttlePct = clamp(((aUpCmd * totalMass) / meta.maxThrustN) * 100, 10, 100);

    const vxRef = clamp((state.targetLzXM - state.posXM) * 0.5, -10.0, 10.0);
    const vzRef = clamp((state.targetLzZM - state.posZM) * 0.5, -10.0, 10.0);
    ax = clamp(2.4 * (vxRef - state.vxMs), -6.0, 6.0);
    az = clamp(2.4 * (vzRef - state.vzMs), -6.0, 6.0);
  } else {
    throttlePct = clamp(input?.throttlePct ?? state.throttlePct, 10, 100);
    const lx = clamp(input?.lateralX ?? 0, -1, 1);
    const lz = clamp(input?.lateralZ ?? 0, -1, 1);
    const rcsGain = input?.rcsBurst ? 5.6 : 3.2;
    ax = lx * rcsGain;
    az = lz * rcsGain;
  }

  state.throttlePct = throttlePct;

  let thrustN = 0;
  if (state.fuelKg > 0) {
    thrustN = (throttlePct / 100) * meta.maxThrustN;
    const fuelBurn = (thrustN / (meta.ispS * 9.80665)) * dt;
    state.fuelKg = Math.max(0, state.fuelKg - fuelBurn);
  } else {
    ax = 0;
    az = 0;
  }

  const ay = thrustN / totalMass - g;
  state.gLoad = Math.hypot(ax, ay + g, az) / 9.80665;

  state.vyMs += ay * dt;
  state.vxMs += ax * dt;
  state.vzMs += az * dt;

  state.altM += state.vyMs * dt;
  state.posXM += state.vxMs * dt;
  state.posZM += state.vzMs * dt;

  if (
    state.phase === 'trn_divert' &&
    state.altM <= 22.0 &&
    state.fuelKg > 0 &&
    Math.abs(state.vyMs) <= 10.0
  ) {
    state.phase = 'skycrane_bridle';
    state.bridleDeployed = true;
  }

  if (state.phase === 'skycrane_bridle') {
    state.bridleDeployed = true;
    state.bridleLengthM = Math.min(20.0, state.bridleLengthM + 10.0 * dt);

    // Rover release when bridle is fully extended (20 m) and rover is at <= 1.0 m altitude
    if (state.altM <= 0.85 && state.bridleLengthM >= 19.5 && state.fuelKg > 0) {
      state.touchdownReleaseAltM = Math.max(0, state.altM);
      state.touchdownVyMs = state.vyMs;
      state.touchdownLateralMs = Math.hypot(state.vxMs, state.vzMs);
      const hazardHit = isOnHazard(meta.hazards, state.posXM, state.posZM);
      const safe =
        Math.abs(state.touchdownVyMs) <= meta.safeVyMaxMs &&
        state.touchdownLateralMs <= meta.safeVxMaxMs &&
        !hazardHit;
      state.altM = 0;
      state.vyMs = 0;
      state.vxMs = 0;
      state.vzMs = 0;
      state.bridleReleased = safe;
      state.outcome = safe ? 'landed_safe' : 'crash_failed';
      state.phase = safe ? 'flyaway' : 'crashed';
      return;
    }
  }

  if (state.altM <= 0) {
    state.altM = 0;
    state.touchdownReleaseAltM = 0;
    state.touchdownVyMs = state.vyMs;
    state.touchdownLateralMs = Math.hypot(state.vxMs, state.vzMs);
    state.outcome = 'crash_failed';
    state.phase = 'crashed';
    state.vyMs = 0;
    state.vxMs = 0;
    state.vzMs = 0;
  }
}

function stepTitanSubstep(
  state: EdlSimulationState,
  meta: EdlScenarioMeta,
  dt: number,
  g: number,
  totalMass: number,
  input?: EdlControlInput
): void {
  const soundSpeed = 195;
  const rho = 5.3 * Math.exp(-state.altM / 21000);
  const speed = Math.hypot(state.vxMs, state.vyMs, state.vzMs);
  const qPa = 0.5 * rho * speed * speed;
  state.dynamicPressureKpa = qPa / 1000;
  state.mach = speed / soundSpeed;

  if (state.altM > 18000) {
    state.phase = 'entry_interface';
    state.chuteDeployed = false;
  } else if (state.altM > 3500) {
    state.phase = 'drogue_chute';
    state.chuteDeployed = true;
  } else {
    state.phase = 'main_chute';
    state.chuteDeployed = true;
  }

  // Dense N2/CH4 drag + drogue / main+stabilizer parachutes (implicit drag avoids dt overshoot)
  const cdArea =
    state.phase === 'entry_interface'
      ? 0.04
      : state.phase === 'drogue_chute'
        ? 0.32
        : 8.6;

  const dragK = (0.5 * rho * cdArea * speed) / totalMass;
  const dragDamp = 1 / (1 + dragK * dt);

  let glideAx = 0;
  let glideAz = 0;
  if (state.chuteDeployed) {
    if (state.controlMode === 'autopilot') {
      const vxRef = clamp((state.targetLzXM - state.posXM) * 0.28, -5.5, 5.5);
      const vzRef = clamp((state.targetLzZM - state.posZM) * 0.28, -5.5, 5.5);
      glideAx = clamp(1.4 * (vxRef - state.vxMs), -2.5, 2.5);
      glideAz = clamp(1.4 * (vzRef - state.vzMs), -2.5, 2.5);
    } else {
      const lx = clamp(input?.lateralX ?? 0, -1, 1);
      const lz = clamp(input?.lateralZ ?? 0, -1, 1);
      const gain = input?.rcsBurst ? 3.2 : 1.8;
      glideAx = lx * gain;
      glideAz = lz * gain;
    }
  }

  const prevVx = state.vxMs;
  const prevVy = state.vyMs;
  const prevVz = state.vzMs;

  state.vxMs = prevVx * dragDamp + glideAx * dt;
  state.vyMs = prevVy * dragDamp - g * dt;
  state.vzMs = prevVz * dragDamp + glideAz * dt;

  const axNet = (state.vxMs - prevVx) / dt;
  const ayNet = (state.vyMs - prevVy) / dt + g;
  const azNet = (state.vzMs - prevVz) / dt;
  state.gLoad = Math.hypot(axNet, ayNet, azNet) / 9.80665;

  state.altM += state.vyMs * dt;
  if (state.phase === 'entry_interface') {
    state.posXM = -18 - ((state.altM - 18000) / 27000) * 1200;
  } else {
    state.posXM += state.vxMs * dt;
    state.posZM += state.vzMs * dt;
  }

  if (state.altM <= 0) {
    state.altM = 0;
    state.touchdownVyMs = state.vyMs;
    state.touchdownLateralMs = Math.hypot(state.vxMs, state.vzMs);
    const hazardHit = isOnHazard(meta.hazards, state.posXM, state.posZM);
    const safe = Math.abs(state.touchdownVyMs) <= meta.safeVyMaxMs && !hazardHit;
    state.outcome = safe ? 'landed_safe' : 'crash_failed';
    state.phase = safe ? 'touchdown' : 'crashed';
    state.vyMs = 0;
    state.vxMs = 0;
    state.vzMs = 0;
  }
}

export function stepEdlState(
  state: EdlSimulationState,
  dtS: number,
  input?: EdlControlInput
): EdlSimulationState {
  const next: EdlSimulationState = { ...state };
  stepEdlInPlace(next, dtS, input);
  return next;
}

export const edlChannel = createRuntimeChannel<EdlHudSnapshot, EdlCommand>(
  snapshotEdlState(createEdlState('apollo_artemis_lunar', 'autopilot'))
);
