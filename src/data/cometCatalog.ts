import type { Vector3 } from 'three';
import {
  computeEllipticalOrbitPosition,
  createPureVec3,
  degToRad,
  setVec3,
} from '@/data/orbitMath';

export type CometId = 'comet_halley' | 'comet_halebopp' | 'comet_neowise';

export interface CometSpec {
  id: CometId;
  visualDistance: number;
  eccentricity: number;
  inclinationDeg: number;
  perihelionLongitudeDeg: number;
  orbitalSpeed: number;
  initialPhase: number;
  realPerihelionAU: number;
  realAphelionAU: number;
  realEccentricity: number;
  periodYears: number;
  comaColor: string;
  ionTailColor: string;
  dustTailColor: string;
}

export interface CometActivityState {
  activity: number;
  comaScale: number;
  ionTailLength: number;
  dustTailLength: number;
  massLossKgPerSec: number;
}

export const COMET_CATALOG: Record<CometId, CometSpec> = {
  comet_halley: {
    id: 'comet_halley',
    visualDistance: 122,
    eccentricity: 0.68,
    inclinationDeg: 18.5,
    perihelionLongitudeDeg: 28,
    orbitalSpeed: -0.34,
    initialPhase: 0.42,
    realPerihelionAU: 0.586,
    realAphelionAU: 35.1,
    realEccentricity: 0.967,
    periodYears: 75.3,
    comaColor: '#67e8f9',
    ionTailColor: '#38bdf8',
    dustTailColor: '#fde68a',
  },
  comet_halebopp: {
    id: 'comet_halebopp',
    visualDistance: 165,
    eccentricity: 0.66,
    inclinationDeg: 31.0,
    perihelionLongitudeDeg: 152,
    orbitalSpeed: 0.21,
    initialPhase: -0.55,
    realPerihelionAU: 0.914,
    realAphelionAU: 370.8,
    realEccentricity: 0.995,
    periodYears: 2533,
    comaColor: '#bae6fd',
    ionTailColor: '#60a5fa',
    dustTailColor: '#fcd34d',
  },
  comet_neowise: {
    id: 'comet_neowise',
    visualDistance: 142,
    eccentricity: 0.70,
    inclinationDeg: 25.5,
    perihelionLongitudeDeg: 268,
    orbitalSpeed: 0.27,
    initialPhase: 0.85,
    realPerihelionAU: 0.295,
    realAphelionAU: 715.0,
    realEccentricity: 0.999,
    periodYears: 6766,
    comaColor: '#fef08a',
    ionTailColor: '#22d3ee',
    dustTailColor: '#fbbf24',
  },
};

export const COMET_CATALOG_LIST: CometSpec[] = [
  COMET_CATALOG.comet_halley,
  COMET_CATALOG.comet_halebopp,
  COMET_CATALOG.comet_neowise,
];

let _velScratchA: Vector3 | null = null;
let _velScratchB: Vector3 | null = null;

/**
 * Computes exact heliocentric world position for a comet at `simTime`
 * directly into `out` with zero heap allocations.
 */
export function computeCometWorldPosition(
  cometId: string,
  simTime: number,
  out: Vector3
): Vector3 {
  const spec = COMET_CATALOG[cometId as CometId];
  if (!spec) {
    return setVec3(out, 0, 0, 0);
  }
  const safeTime = Number.isFinite(simTime) ? simTime : 0;

  computeEllipticalOrbitPosition(
    {
      distance: spec.visualDistance,
      speed: spec.orbitalSpeed,
      eccentricity: spec.eccentricity,
      inclinationDeg: spec.inclinationDeg,
      initialPhase: spec.initialPhase,
    },
    safeTime,
    out
  );

  // Rotate around +Y by perihelion longitude so orbit line and live body match 1-to-1
  const omegaRad = degToRad(spec.perihelionLongitudeDeg);
  const cosO = Math.cos(omegaRad);
  const sinO = Math.sin(omegaRad);
  const rx = out.x * cosO + out.z * sinO;
  const rz = -out.x * sinO + out.z * cosO;
  out.x = rx;
  out.z = rz;
  return out;
}

/**
 * Computes normalized orbital tangent velocity vector into `out` with zero allocations.
 */
export function computeCometVelocityDir(
  cometId: string,
  simTime: number,
  out: Vector3
): Vector3 {
  const safeTime = Number.isFinite(simTime) ? simTime : 0;
  if (!_velScratchA) _velScratchA = createPureVec3();
  if (!_velScratchB) _velScratchB = createPureVec3();
  computeCometWorldPosition(cometId, safeTime - 0.05, _velScratchA);
  computeCometWorldPosition(cometId, safeTime + 0.05, _velScratchB);
  const dx = _velScratchB.x - _velScratchA.x;
  const dy = _velScratchB.y - _velScratchA.y;
  const dz = _velScratchB.z - _velScratchA.z;
  const lenSq = dx * dx + dy * dy + dz * dz;
  if (lenSq < 1e-10) {
    return setVec3(out, 0, 0, 1);
  }
  const inv = 1 / Math.sqrt(lenSq);
  return setVec3(out, dx * inv, dy * inv, dz * inv);
}

/**
 * Evaluates sublimation outgassing, coma brightness, and twin tail lengths
 * as a monotonic inverse-power response to heliocentric distance.
 */
export function evaluateCometActivity(
  heliocentricDistVisual: number,
  cometId: string = 'comet_halley'
): CometActivityState {
  if (!Number.isFinite(heliocentricDistVisual) || heliocentricDistVisual <= 0) {
    return {
      activity: 0.08,
      comaScale: 1.0,
      ionTailLength: 3.5,
      dustTailLength: 2.8,
      massLossKgPerSec: 120,
    };
  }

  const spec = COMET_CATALOG[cometId as CometId] ?? COMET_CATALOG.comet_halley;
  const d = Math.max(24, Math.min(400, heliocentricDistVisual));
  const raw = Math.pow(38.0 / d, 1.45);
  const activity = Math.max(0.06, Math.min(1.0, raw));
  const scaleBias = spec.id === 'comet_halebopp' ? 1.22 : spec.id === 'comet_neowise' ? 1.12 : 1.0;

  return {
    activity,
    comaScale: +(1.0 + activity * 2.4 * scaleBias).toFixed(3),
    ionTailLength: +(3.2 + activity * 26.0 * scaleBias).toFixed(2),
    dustTailLength: +(2.4 + activity * 19.5 * scaleBias).toFixed(2),
    massLossKgPerSec: Math.round((150 + activity * 42000) * scaleBias),
  };
}
