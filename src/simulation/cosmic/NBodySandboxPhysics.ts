import type { NBodyPresetId } from '@/stores/useAppStore';

export const MAX_NBODY_BODIES = 8;
export const MAX_SPAWNED_PLANETS = 5;

export interface NBodyBody {
  id: string;
  mass: number;
  radius: number;
  isStar: boolean;
  color: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  ax: number;
  ay: number;
  az: number;
}

export interface NBodyStepMetrics {
  kineticEnergy: number;
  potentialEnergy: number;
  totalEnergy: number;
  rocheDisrupted: boolean;
  minStarDist: number;
}

/**
 * Lightweight non-React module telemetry ref updated by NBodySandboxScene and polled by HUD (INV1).
 */
export const nbodyLiveTelemetry = {
  bodyCount: 3,
  rocheDisrupted: false,
  totalEnergy: 0,
  minStarDist: 99,
};

export function createNBodyPreset(preset: NBodyPresetId): NBodyBody[] {
  if (preset === 'figure8') {
    // Classic Chenciner-Montgomery 3-body Figure-8 choreography (G = 1, m = 1)
    return [
      {
        id: 'star_a',
        mass: 1.0,
        radius: 0.42,
        isStar: true,
        color: '#fbbf24',
        x: -0.97000436,
        y: 0.0,
        z: 0.24308753,
        vx: 0.466203685,
        vy: 0.0,
        vz: 0.43236573,
        ax: 0,
        ay: 0,
        az: 0,
      },
      {
        id: 'star_b',
        mass: 1.0,
        radius: 0.42,
        isStar: true,
        color: '#38bdf8',
        x: 0.97000436,
        y: 0.0,
        z: -0.24308753,
        vx: 0.466203685,
        vy: 0.0,
        vz: 0.43236573,
        ax: 0,
        ay: 0,
        az: 0,
      },
      {
        id: 'star_c',
        mass: 1.0,
        radius: 0.42,
        isStar: true,
        color: '#f97316',
        x: 0.0,
        y: 0.0,
        z: 0.0,
        vx: -0.93240737,
        vy: 0.0,
        vz: -0.86473146,
        ax: 0,
        ay: 0,
        az: 0,
      },
    ];
  }

  if (preset === 'binary_tatooine') {
    return [
      {
        id: 'star_primary',
        mass: 2.2,
        radius: 0.65,
        isStar: true,
        color: '#fde047',
        x: -0.75,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: -0.68,
        ax: 0,
        ay: 0,
        az: 0,
      },
      {
        id: 'star_secondary',
        mass: 1.4,
        radius: 0.5,
        isStar: true,
        color: '#fb923c',
        x: 1.18,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 1.07,
        ax: 0,
        ay: 0,
        az: 0,
      },
      {
        id: 'planet_tatooine',
        mass: 0.02,
        radius: 0.24,
        isStar: false,
        color: '#38bdf8',
        x: 0,
        y: 0.12,
        z: 4.35,
        vx: -0.91,
        vy: 0,
        vz: 0,
        ax: 0,
        ay: 0,
        az: 0,
      },
    ];
  }

  if (preset === 'custom_solar') {
    return [
      {
        id: 'sun_core',
        mass: 3.5,
        radius: 0.78,
        isStar: true,
        color: '#fcd34d',
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        ax: 0,
        ay: 0,
        az: 0,
      },
      {
        id: 'planet_inner',
        mass: 0.015,
        radius: 0.24,
        isStar: false,
        color: '#38bdf8',
        x: 2.9,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 1.09,
        ax: 0,
        ay: 0,
        az: 0,
      },
      {
        id: 'planet_outer',
        mass: 0.03,
        radius: 0.3,
        isStar: false,
        color: '#fb923c',
        x: -4.4,
        y: 0.15,
        z: 0,
        vx: 0,
        vy: 0,
        vz: -0.88,
        ax: 0,
        ay: 0,
        az: 0,
      },
    ];
  }

  // Default: 'trisolaris' — Chaotic 3-Star system with an Earth-like survivor planet
  return [
    {
      id: 'alpha_a',
      mass: 1.35,
      radius: 0.56,
      isStar: true,
      color: '#fef08a',
      x: -1.85,
      y: 0.18,
      z: -0.45,
      vx: 0.18,
      vy: 0.04,
      vz: 0.58,
      ax: 0,
      ay: 0,
      az: 0,
    },
    {
      id: 'alpha_b',
      mass: 1.15,
      radius: 0.48,
      isStar: true,
      color: '#fb923c',
      x: 1.75,
      y: -0.22,
      z: 0.52,
      vx: -0.22,
      vy: -0.05,
      vz: -0.62,
      ax: 0,
      ay: 0,
      az: 0,
    },
    {
      id: 'proxima',
      mass: 0.82,
      radius: 0.4,
      isStar: true,
      color: '#60a5fa',
      x: 0.12,
      y: 0.55,
      z: 2.35,
      vx: -0.58,
      vy: 0.06,
      vz: -0.14,
      ax: 0,
      ay: 0,
      az: 0,
    },
    {
      id: 'trisolaris_world',
      mass: 0.01,
      radius: 0.22,
      isStar: false,
      color: '#34d399',
      x: -3.6,
      y: 0,
      z: 1.8,
      vx: 0.45,
      vy: 0.02,
      vz: 0.72,
      ax: 0,
      ay: 0,
      az: 0,
    },
  ];
}

function computeAccelerationsInPlace(bodies: NBodyBody[], softSq: number): number {
  const n = bodies.length;
  for (let i = 0; i < n; i++) {
    bodies[i].ax = 0;
    bodies[i].ay = 0;
    bodies[i].az = 0;
  }

  let potential = 0;
  for (let i = 0; i < n; i++) {
    const bi = bodies[i];
    for (let j = i + 1; j < n; j++) {
      const bj = bodies[j];
      const dx = bj.x - bi.x;
      const dy = bj.y - bi.y;
      const dz = bj.z - bi.z;
      const rSq = dx * dx + dy * dy + dz * dz + softSq;
      const invR = 1 / Math.sqrt(rSq);
      const invR3 = invR * invR * invR;

      bi.ax += bj.mass * dx * invR3;
      bi.ay += bj.mass * dy * invR3;
      bi.az += bj.mass * dz * invR3;

      bj.ax -= bi.mass * dx * invR3;
      bj.ay -= bi.mass * dy * invR3;
      bj.az -= bi.mass * dz * invR3;

      potential -= bi.mass * bj.mass * invR;
    }
  }
  return potential;
}

/**
 * In-place zero-allocation symplectic Velocity Verlet integrator (INV1).
 * Pass a reusable `out` scratch object inside useFrame for strict 0-alloc stepping.
 */
export function stepNBodyVerlet(
  bodies: NBodyBody[],
  dtInput: number,
  softening = 0.04,
  out?: NBodyStepMetrics
): NBodyStepMetrics {
  const n = bodies.length;
  const soft = Math.max(0.005, Number.isFinite(softening) ? softening : 0.04);
  const softSq = soft * soft;
  const dt = Number.isFinite(dtInput) && dtInput > 0 ? Math.min(dtInput, 0.04) : 0;

  // Ensure initial accelerations are populated before half-kick
  let potentialEnergy = computeAccelerationsInPlace(bodies, softSq);

  if (dt > 0 && n > 1) {
    const halfDt = 0.5 * dt;
    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      b.vx += b.ax * halfDt;
      b.vy += b.ay * halfDt;
      b.vz += b.az * halfDt;

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
    }

    potentialEnergy = computeAccelerationsInPlace(bodies, softSq);

    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      b.vx += b.ax * halfDt;
      b.vy += b.ay * halfDt;
      b.vz += b.az * halfDt;
    }
  }

  let kineticEnergy = 0;
  let rocheDisrupted = false;
  let minStarDist = Number.POSITIVE_INFINITY;

  for (let i = 0; i < n; i++) {
    const b = bodies[i];
    kineticEnergy += 0.5 * b.mass * (b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);

    if (!b.isStar) {
      for (let s = 0; s < n; s++) {
        const star = bodies[s];
        if (!star.isStar) continue;
        const dist = Math.hypot(b.x - star.x, b.y - star.y, b.z - star.z);
        if (dist < minStarDist) minStarDist = dist;
        // Classical Roche radius visual scale (~1.65x stellar radius)
        const rocheLimit = star.radius * 1.65;
        if (dist < rocheLimit) {
          rocheDisrupted = true;
        }
      }
    }
  }

  const totalEnergy = kineticEnergy + potentialEnergy;
  const safeMinDist = Number.isFinite(minStarDist) ? minStarDist : 0;

  if (out) {
    out.kineticEnergy = kineticEnergy;
    out.potentialEnergy = potentialEnergy;
    out.totalEnergy = totalEnergy;
    out.rocheDisrupted = rocheDisrupted;
    out.minStarDist = safeMinDist;
    return out;
  }

  return {
    kineticEnergy,
    potentialEnergy,
    totalEnergy,
    rocheDisrupted,
    minStarDist: safeMinDist,
  };
}
