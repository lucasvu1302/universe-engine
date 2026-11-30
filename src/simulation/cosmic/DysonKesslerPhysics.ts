function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export interface DysonSwarmState {
  completion: number;
  activeCollectors: number;
  capturedPowerWatts: number;
  kardashevScale: number;
  visibleTransmission: number;
  irWasteTempK: number;
}

const SOLAR_LUMINOSITY_WATTS = 3.828e26;
const EARTH_BASELINE_WATTS = 2.0e13; // ~K0.73 modern humanity

export function evaluateDysonSwarm(completionInput: number): DysonSwarmState {
  const completion = clamp(completionInput, 0, 1, 0);
  const activeCollectors = Math.round(completion * 720);

  // Smooth log-power interpolation from Type 0.73 (~2e13 W) to Type 2.00 (~3.828e26 W)
  const logBase = Math.log10(EARTH_BASELINE_WATTS);
  const logFull = Math.log10(SOLAR_LUMINOSITY_WATTS);
  const logPower = logBase + (logFull - logBase) * Math.pow(completion, 0.78);
  const capturedPowerWatts = completion <= 0 ? EARTH_BASELINE_WATTS : Math.pow(10, logPower);

  // Carl Sagan Kardashev formula: K = (log10(P) - 6) / 10 (clamped so full solar output -> ~2.00)
  const rawK = (Math.log10(capturedPowerWatts) - 6) / 10;
  const kardashevScale = Number(Math.min(2.0, Math.max(0.73, rawK)).toFixed(2));
  const visibleTransmission = Number(Math.max(0.06, 1.0 - completion * 0.88).toFixed(3));
  const irWasteTempK = Math.round(120 + completion * 210);

  return {
    completion,
    activeCollectors,
    capturedPowerWatts,
    kardashevScale,
    visibleTransmission,
    irWasteTempK,
  };
}

export interface KesslerState {
  cascadeLevel: number;
  activeSatellites: number;
  debrisCount: number;
  launchLockoutPct: number;
  issRiskLevel: 'LOW' | 'ELEVATED' | 'CRITICAL';
}

export function evaluateKesslerCascade(
  cascadeLevelInput: number,
  triggered: boolean
): KesslerState {
  const cascadeLevel = clamp(cascadeLevelInput, 0, 1, 0.25);
  const effective = triggered ? Math.min(1, 0.22 + cascadeLevel * 0.78) : cascadeLevel * 0.35;

  const activeSatellites = Math.max(1200, Math.round(10800 - effective * 6400));
  const debrisCount = Math.round(36000 + Math.pow(effective, 1.65) * 480000);
  const launchLockoutPct = Math.round(Math.min(100, Math.max(1, effective * effective * 98 + 2)));
  const issRiskLevel: 'LOW' | 'ELEVATED' | 'CRITICAL' =
    launchLockoutPct >= 60 ? 'CRITICAL' : launchLockoutPct >= 22 ? 'ELEVATED' : 'LOW';

  return {
    cascadeLevel,
    activeSatellites,
    debrisCount,
    launchLockoutPct,
    issRiskLevel,
  };
}
