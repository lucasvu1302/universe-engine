import type { KirkwoodResonanceId } from '@/stores/useAppStore';

function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

// ============================================================================
// Lagrange Points L1-L5 & Trojan Routh Stability Solver
// ============================================================================
export const ROUTH_CRITICAL_MU = 0.0385208965;

export interface LagrangePoint2D {
  x: number;
  z: number;
}

export interface LagrangeSystemState {
  mu: number;
  trojanStable: boolean;
  primary: LagrangePoint2D;
  secondary: LagrangePoint2D;
  l1: LagrangePoint2D;
  l2: LagrangePoint2D;
  l3: LagrangePoint2D;
  l4: LagrangePoint2D;
  l5: LagrangePoint2D;
}

function solveCollinearRoot(
  mu: number,
  xMin: number,
  xMax: number,
  evalFn: (x: number, mu: number) => number
): number {
  let lo = xMin;
  let hi = xMax;
  let fLo = evalFn(lo, mu);
  for (let i = 0; i < 42; i++) {
    const mid = 0.5 * (lo + hi);
    const fMid = evalFn(mid, mu);
    if (fLo * fMid <= 0) {
      hi = mid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }
  return 0.5 * (lo + hi);
}

// dOmega/dx along y=0 in normalized synodic coordinates (primary at -mu, secondary at 1-mu)
function dOmegaDx(x: number, mu: number): number {
  const dx1 = x + mu;
  const dx2 = x - (1 - mu);
  const sign1 = dx1 >= 0 ? 1 : -1;
  const sign2 = dx2 >= 0 ? 1 : -1;
  return x - ((1 - mu) * sign1) / (dx1 * dx1) - (mu * sign2) / (dx2 * dx2);
}

export function evaluateLagrangeSystem(muInput: number): LagrangeSystemState {
  const mu = clamp(muInput, 0.00001, 0.25, 0.001);
  const xPrimary = -mu;
  const xSecondary = 1 - mu;

  const l1x = solveCollinearRoot(mu, xPrimary + 0.02, xSecondary - 0.004, dOmegaDx);
  const l2x = solveCollinearRoot(mu, xSecondary + 0.004, 1.85, dOmegaDx);
  const l3x = solveCollinearRoot(mu, -1.65, xPrimary - 0.02, dOmegaDx);
  const l4x = 0.5 - mu;
  const l4z = Math.sqrt(3) * 0.5;

  return {
    mu,
    trojanStable: mu < ROUTH_CRITICAL_MU,
    primary: { x: xPrimary, z: 0 },
    secondary: { x: xSecondary, z: 0 },
    l1: { x: l1x, z: 0 },
    l2: { x: l2x, z: 0 },
    l3: { x: l3x, z: 0 },
    l4: { x: l4x, z: l4z },
    l5: { x: l4x, z: -l4z },
  };
}

export function evaluateRochePotential(x: number, z: number, muInput: number): number {
  const mu = clamp(muInput, 0.00001, 0.25, 0.001);
  const r1 = Math.max(0.085, Math.hypot(x + mu, z));
  const r2 = Math.max(0.055, Math.hypot(x - (1 - mu), z));
  const omega = 0.5 * (x * x + z * z) + (1 - mu) / r1 + mu / r2;
  return clamp(omega, 0, 12, 1.5);
}

// ============================================================================
// Yarkovsky Drift, YORP Spin-Up & Kirkwood Resonances
// ============================================================================
export const KIRKWOOD_GAPS: Array<{
  id: Exclude<KirkwoodResonanceId, 'none'>;
  ratioLabel: string;
  semiMajorAU: number;
  halfWidthAU: number;
}> = [
  { id: '3:1', ratioLabel: '3:1', semiMajorAU: 2.502, halfWidthAU: 0.058 },
  { id: '5:2', ratioLabel: '5:2', semiMajorAU: 2.824, halfWidthAU: 0.045 },
  { id: '7:3', ratioLabel: '7:3', semiMajorAU: 2.958, halfWidthAU: 0.036 },
  { id: '2:1', ratioLabel: '2:1', semiMajorAU: 3.279, halfWidthAU: 0.068 },
];

export interface KirkwoodYarkovskyState {
  resonance: KirkwoodResonanceId;
  obliquityDeg: number;
  diameterKm: number;
  yorpTorque: number;
  yarkovskyDriftAUPerMyr: number;
  spinPeriodHours: number;
  isSpinBarrierFission: boolean;
  eccentricityPump: number;
  targetSemiMajorAU: number;
}

export function computeKirkwoodBeltDensity(aAU: number): number {
  const a = clamp(aAU, 2.0, 3.6, 2.7);
  // Smooth bell envelope across main asteroid belt (2.1 - 3.35 AU)
  const env = Math.exp(-Math.pow((a - 2.72) / 0.52, 2));
  let gapFactor = 1.0;
  for (const gap of KIRKWOOD_GAPS) {
    const dist = Math.abs(a - gap.semiMajorAU);
    const notch = Math.exp(-Math.pow(dist / (gap.halfWidthAU * 0.72), 2));
    gapFactor *= 1.0 - 0.92 * notch;
  }
  return Math.max(0.02, env * gapFactor);
}

export function evaluateKirkwoodYarkovsky(
  resonance: KirkwoodResonanceId,
  obliquityDegInput: number,
  diameterKmInput: number,
  yorpTorqueInput: number
): KirkwoodYarkovskyState {
  const obliquityDeg = clamp(obliquityDegInput, 0, 180, 35);
  const diameterKm = clamp(diameterKmInput, 0.2, 12.0, 2.0);
  const yorpTorque = clamp(yorpTorqueInput, 0, 1, 0.45);

  const cosObl = Math.cos((obliquityDeg * Math.PI) / 180);
  const yarkovskyDriftAUPerMyr = (0.00042 / diameterKm) * cosObl;

  // Smaller bodies with strong YORP spin up below the 2.2-hour rubble-pile spin barrier
  const sizeBoost = Math.pow(2.0 / Math.max(0.4, diameterKm), 0.32);
  const rawSpinHours = 11.5 - yorpTorque * 9.8 * sizeBoost;
  const spinPeriodHours = clamp(rawSpinHours, 1.35, 18.0, 6.0);
  const isSpinBarrierFission = spinPeriodHours <= 2.2;

  const gap = KIRKWOOD_GAPS.find((g) => g.id === resonance);
  const targetSemiMajorAU = gap ? gap.semiMajorAU : 2.7;
  const resonancePump =
    resonance === '3:1'
      ? 0.58
      : resonance === '2:1'
      ? 0.52
      : resonance === '5:2'
      ? 0.45
      : resonance === '7:3'
      ? 0.39
      : 0.08;

  return {
    resonance,
    obliquityDeg,
    diameterKm,
    yorpTorque,
    yarkovskyDriftAUPerMyr,
    spinPeriodHours,
    isSpinBarrierFission,
    eccentricityPump: resonancePump,
    targetSemiMajorAU,
  };
}
