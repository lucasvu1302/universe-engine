import { solveKeplerElliptical } from '@/simulation/ephemeris/EphemerisJ2000Physics';

export const MERCURY_ORBITAL_PERIOD_DAYS = 87.9691;
export const MERCURY_SPIN_ORBIT_RATIO = 1.5; // Exact 3:2 spin-orbit resonance
export const MOON_LIBRATION_PERIOD_DAYS = 27.3;
export const MOON_LIBRATION_LON_MAX_DEG = 7.9;
export const MOON_LIBRATION_LAT_MAX_DEG = 6.7;
export const JANUS_EPIMETHEUS_SWAP_PERIOD_DAYS = 2922.0; // ~8 yr full horseshoe cycle (4 yr per track)

export interface MercurySpinState {
  daysSinceJ2000: number;
  meanAnomalyRad: number;
  eccentricAnomalyRad: number;
  trueAnomalyRad: number;
  siderealRotationRad: number;
  rotationsCompleted: number;
  solarHourAngleRad: number;
  /** Relative rate d(solarHourAngle)/dM; negative near perihelion means apparent retrograde Sun motion */
  solarApparentAngularVelocityRel: number;
  isSolarRetrogradeWobble: boolean;
}

export interface MoonLibrationState {
  daysSinceJ2000: number;
  longitudeDeg: number;
  latitudeDeg: number;
  longitudeRad: number;
  latitudeRad: number;
  /** ~0.59 of lunar surface becomes cumulatively visible due to optical libration */
  visibleSurfaceFraction: number;
}

export interface HyperionTumbleState {
  daysSinceJ2000: number;
  pitchRad: number;
  yawRad: number;
  rollRad: number;
  angularVelocityRadPerDay: number;
}

export interface JanusEpimetheusExchangeState {
  daysSinceJ2000: number;
  /** Normalized factor in [-1, 1]: -1 = Janus inner / Epimetheus outer, +1 = swapped */
  swapPhase: number;
  janusRadiusScale: number;
  epimetheusRadiusScale: number;
  janusPhaseOffsetRad: number;
  epimetheusPhaseOffsetRad: number;
  phase: 'janus_inner' | 'horseshoe_swap' | 'epimetheus_inner';
}

const DEG_TO_RAD = Math.PI / 180;
const TWO_PI = Math.PI * 2;

const J2_FLATTENING_TABLE: Record<string, number> = {
  saturn: 0.09796,
  jupiter: 0.06487,
  uranus: 0.02293,
  neptune: 0.01708,
  mars: 0.00589,
  earth: 0.00335,
  dwarf_ceres: 0.062,
  dwarf_quaoar: 0.09,
};

/**
 * Evaluates Mercury's 3:2 spin-orbit resonance (3 sidereal rotations per 2 orbits)
 * and detects apparent retrograde Sun motion near perihelion.
 */
export function computeMercurySpinState(
  daysSinceJ2000: number,
  eccentricity = 0.20563069
): MercurySpinState {
  const safeDays = Number.isFinite(daysSinceJ2000) ? daysSinceJ2000 : 0;
  const safeE = Number.isFinite(eccentricity)
    ? Math.min(0.999, Math.max(0, eccentricity))
    : 0.20563069;

  const meanAnomalyRad = (safeDays / MERCURY_ORBITAL_PERIOD_DAYS) * TWO_PI;
  const E = solveKeplerElliptical(meanAnomalyRad, safeE);
  const trueAnomalyRad = 2 * Math.atan2(
    Math.sqrt(1 + safeE) * Math.sin(E * 0.5),
    Math.sqrt(Math.max(1e-6, 1 - safeE)) * Math.cos(E * 0.5)
  );

  const siderealRotationRad = MERCURY_SPIN_ORBIT_RATIO * meanAnomalyRad;
  const rotationsCompleted = siderealRotationRad / TWO_PI;
  const solarHourAngleRad = siderealRotationRad - trueAnomalyRad;

  // Kepler's 2nd law: d(trueAnomaly)/dM = sqrt(1 - e^2) / (1 - e*cos(E))^2
  const denom = Math.max(1e-4, 1 - safeE * Math.cos(E));
  const dNuOverDM = Math.sqrt(Math.max(1e-6, 1 - safeE * safeE)) / (denom * denom);
  const solarApparentAngularVelocityRel = MERCURY_SPIN_ORBIT_RATIO - dNuOverDM;

  return {
    daysSinceJ2000: safeDays,
    meanAnomalyRad,
    eccentricAnomalyRad: E,
    trueAnomalyRad,
    siderealRotationRad,
    rotationsCompleted,
    solarHourAngleRad,
    solarApparentAngularVelocityRel,
    isSolarRetrogradeWobble: solarApparentAngularVelocityRel < 0,
  };
}

/**
 * Evaluates lunar optical libration in longitude (±7.9°) and latitude (±6.7°)
 * over the 27.3-day orbital cycle.
 */
export function computeMoonLibration(daysSinceJ2000: number): MoonLibrationState {
  const safeDays = Number.isFinite(daysSinceJ2000) ? daysSinceJ2000 : 0;
  const phase = (safeDays / MOON_LIBRATION_PERIOD_DAYS) * TWO_PI;

  const longitudeDeg = MOON_LIBRATION_LON_MAX_DEG * Math.sin(phase);
  const latitudeDeg = MOON_LIBRATION_LAT_MAX_DEG * Math.cos(phase);

  return {
    daysSinceJ2000: safeDays,
    longitudeDeg,
    latitudeDeg,
    longitudeRad: longitudeDeg * DEG_TO_RAD,
    latitudeRad: latitudeDeg * DEG_TO_RAD,
    visibleSurfaceFraction: 0.59,
  };
}

/**
 * Deterministic multi-axis chaotic tumbling model for Saturn's moon Hyperion.
 */
export function computeHyperionChaoticTumble(daysSinceJ2000: number): HyperionTumbleState {
  const t = Number.isFinite(daysSinceJ2000) ? daysSinceJ2000 : 0;
  // Incommensurate frequencies reflecting Hyperion's 4:3 Titan resonance & triaxial instability
  const w1 = 0.483;
  const w2 = 0.7819;
  const w3 = 1.2649;

  const pitchRad =
    0.95 * Math.sin(t * w1 + 0.4) +
    0.55 * Math.cos(t * w3 - 1.1) +
    0.3 * Math.sin(t * (w2 - w1));
  const yawRad =
    t * 0.42 +
    0.85 * Math.sin(t * w2 + 0.7) +
    0.45 * Math.sin(t * w3 * 1.13);
  const rollRad =
    1.1 * Math.cos(t * w2 * 0.87) +
    0.65 * Math.sin(t * w1 * 1.618);

  const angularVelocityRadPerDay =
    0.42 + 0.45 * Math.abs(Math.cos(t * w1)) + 0.35 * Math.abs(Math.sin(t * w2));

  return {
    daysSinceJ2000: t,
    pitchRad,
    yawRad,
    rollRad,
    angularVelocityRadPerDay,
  };
}

/**
 * Co-orbital horseshoe orbital exchange between Saturn's moons Janus and Epimetheus (~4 yr swap).
 */
export function computeJanusEpimetheusExchange(
  daysSinceJ2000: number
): JanusEpimetheusExchangeState {
  const safeDays = Number.isFinite(daysSinceJ2000) ? daysSinceJ2000 : 0;
  const cycleAngle = (safeDays / JANUS_EPIMETHEUS_SWAP_PERIOD_DAYS) * TWO_PI;
  // Smooth square-like transition so moons stay on distinct tracks most of the time and swap cleanly
  const rawCos = Math.cos(cycleAngle);
  const swapPhase = Math.tanh(rawCos * 2.8);

  // Real radial exchange Δa ≈ 50 km scaled gently for scene visibility (±0.8% visual separation)
  const janusRadiusScale = 1 - 0.008 * swapPhase;
  const epimetheusRadiusScale = 1 + 0.022 * swapPhase;

  const horseshoeGapRad = 0.24 + (1 - Math.abs(swapPhase)) * (Math.PI * 0.76);
  const janusPhaseOffsetRad = -0.35 * horseshoeGapRad;
  const epimetheusPhaseOffsetRad = 0.65 * horseshoeGapRad;

  const phase: JanusEpimetheusExchangeState['phase'] =
    Math.abs(swapPhase) < 0.35
      ? 'horseshoe_swap'
      : swapPhase > 0
        ? 'janus_inner'
        : 'epimetheus_inner';

  return {
    daysSinceJ2000: safeDays,
    swapPhase,
    janusRadiusScale,
    epimetheusRadiusScale,
    janusPhaseOffsetRad,
    epimetheusPhaseOffsetRad,
    phase,
  };
}

export function getOblatenessFlattening(bodyId: string): number {
  return J2_FLATTENING_TABLE[bodyId] ?? 0;
}

/**
 * Returns [sx, sy, sz] mesh scale incorporating real hydrostatic J2 equatorial flattening
 * (or Haumea's rapid-rotator triaxial ellipsoid proportions).
 */
export function getOblateBodyScale(
  bodyId: string,
  radius = 1
): [number, number, number] {
  const safeRadius = Number.isFinite(radius) && radius > 0 ? radius : 1;
  if (bodyId === 'dwarf_haumea') {
    return [safeRadius * 1.45, safeRadius * 0.72, safeRadius * 1.1];
  }
  const f = getOblatenessFlattening(bodyId);
  return [safeRadius, safeRadius * (1 - f), safeRadius];
}
