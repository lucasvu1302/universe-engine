/**
 * Pure deterministic astrodynamics for Wave 10 (#4):
 * 2D Porkchop Launch-Window Contour Plotter & Generalized Elliptic/Hyperbolic Kepler Solver
 * with 1I/'Oumuamua & 2I/Borisov presets. Zero top-level Three.js instances, NaN/Inf guarded.
 */

export type PorkchopDestination = 'mars' | 'jupiter' | 'saturn';

export interface PorkchopCell {
  depOffsetDays: number;
  tofDays: number;
  deltaVKms: number;
  c3Km2S2: number;
}

export interface PorkchopGridResult {
  destination: PorkchopDestination;
  gridSize: number;
  minDepDays: number;
  maxDepDays: number;
  minTofDays: number;
  maxTofDays: number;
  minDeltaVKms: number;
  maxDeltaVKms: number;
  optimalDepOffsetDays: number;
  optimalTofDays: number;
  optimalSimTime: number;
  c3EnergyKm2S2: number;
  cells: PorkchopCell[];
}

export interface InterstellarOrbitParams {
  id: string;
  nameVi: string;
  nameEn: string;
  perihelionAU: number;
  eccentricity: number;
  inclinationDeg: number;
  ascendingNodeDeg: number;
  argPerihelionDeg: number;
  vInfKms: number;
  colorHex: string;
}

export interface InjectedOrbitInstance extends InterstellarOrbitParams {
  instanceId: string;
  injectedAtSimTime: number;
}

export const INTERSTELLAR_PRESETS: ReadonlyArray<InterstellarOrbitParams> = [
  {
    id: 'oumuamua_1i',
    nameVi: "1I/'Oumuamua (2017)",
    nameEn: "1I/'Oumuamua (2017)",
    perihelionAU: 0.256,
    eccentricity: 1.201,
    inclinationDeg: 122.7,
    ascendingNodeDeg: 24.6,
    argPerihelionDeg: 241.8,
    vInfKms: 26.3,
    colorHex: '#fb7185',
  },
  {
    id: 'borisov_2i',
    nameVi: '2I/Borisov (2019)',
    nameEn: '2I/Borisov (2019)',
    perihelionAU: 2.007,
    eccentricity: 3.357,
    inclinationDeg: 44.1,
    ascendingNodeDeg: 308.1,
    argPerihelionDeg: 209.1,
    vInfKms: 32.2,
    colorHex: '#22d3ee',
  },
  {
    id: 'custom_object',
    nameVi: 'Vật Thể Tùy Chỉnh',
    nameEn: 'Custom Keplerian Body',
    perihelionAU: 0.85,
    eccentricity: 1.45,
    inclinationDeg: 62.0,
    ascendingNodeDeg: 80.0,
    argPerihelionDeg: 120.0,
    vInfKms: 18.5,
    colorHex: '#fbbf24',
  },
];

// 1 simTime unit ≈ 0.1 Earth year = 36.525 days (see TimeControls.tsx line 27: (time/10)*365)
const SIM_TIME_TO_DAYS = 36.5;

const TARGET_ORBIT_META: Record<
  PorkchopDestination,
  { radiusAU: number; periodDays: number; initialPhaseRad: number; minTof: number; maxTof: number; hohmannDv: number; hohmannTof: number }
> = {
  mars: {
    radiusAU: 1.524,
    periodDays: 686.98,
    initialPhaseRad: 1.15,
    minTof: 120,
    maxTof: 460,
    hohmannDv: 5.59,
    hohmannTof: 259,
  },
  jupiter: {
    radiusAU: 5.204,
    periodDays: 4332.6,
    initialPhaseRad: 2.35,
    minTof: 480,
    maxTof: 1450,
    hohmannDv: 14.43,
    hohmannTof: 997,
  },
  saturn: {
    radiusAU: 9.582,
    periodDays: 10759,
    initialPhaseRad: 4.1,
    minTof: 1100,
    maxTof: 2800,
    hohmannDv: 15.73,
    hohmannTof: 2208,
  },
};

/**
 * Evaluates a 2D departure-date vs time-of-flight Δv Porkchop contour grid across departureOffsetDays in [0, 780].
 */
export function computePorkchopGrid(
  destination: PorkchopDestination,
  startSimTime: number,
  gridSize: number = 36
): PorkchopGridResult {
  const n = Math.max(12, Math.min(48, Math.floor(Number.isFinite(gridSize) ? gridSize : 36)));
  const t0 = Number.isFinite(startSimTime) ? startSimTime : 0;
  const meta = TARGET_ORBIT_META[destination] ?? TARGET_ORBIT_META.mars;
  const minDepDays = 0;
  const maxDepDays = 780;

  const earthPeriodDays = 365.25;
  const baseDepDays = t0 * SIM_TIME_TO_DAYS;
  const idealPhaseRad = Math.PI * (1 - Math.pow((1 + meta.radiusAU) / (2 * meta.radiusAU), 1.5));

  const cells: PorkchopCell[] = [];
  let minDeltaVKms = Number.POSITIVE_INFINITY;
  let maxDeltaVKms = 0;
  let optimalDepOffsetDays = 0;
  let optimalTofDays = meta.hohmannTof;
  let bestC3 = 12;

  for (let row = 0; row < n; row++) {
    const tofFrac = row / (n - 1);
    const tofDays = meta.minTof + tofFrac * (meta.maxTof - meta.minTof);
    const tofRatio = (tofDays - meta.hohmannTof) / meta.hohmannTof;

    for (let col = 0; col < n; col++) {
      const depFrac = col / (n - 1);
      const depOffsetDays = minDepDays + depFrac * (maxDepDays - minDepDays);
      const absDepDays = baseDepDays + depOffsetDays;

      const earthAngle = (absDepDays / earthPeriodDays) * Math.PI * 2;
      const targetAngle = meta.initialPhaseRad + (absDepDays / meta.periodDays) * Math.PI * 2;
      let phaseDiff = targetAngle - earthAngle - idealPhaseRad;
      while (phaseDiff > Math.PI) phaseDiff -= Math.PI * 2;
      while (phaseDiff < -Math.PI) phaseDiff += Math.PI * 2;

      const phasePenalty = 4.8 * (1 - Math.cos(phaseDiff));
      const tofPenalty = 4.2 * tofRatio * tofRatio + 0.9 * Math.abs(tofRatio);
      const dv = Number(Math.min(28.0, meta.hohmannDv + phasePenalty + tofPenalty).toFixed(2));
      const vInfDep = Math.max(2.6, dv * 0.62);
      const c3Km2S2 = Number((vInfDep * vInfDep).toFixed(1));

      if (dv < minDeltaVKms) {
        minDeltaVKms = dv;
        optimalDepOffsetDays = Math.round(depOffsetDays);
        optimalTofDays = Math.round(tofDays);
        bestC3 = c3Km2S2;
      }
      if (dv > maxDeltaVKms) {
        maxDeltaVKms = dv;
      }

      cells.push({
        depOffsetDays: Math.round(depOffsetDays),
        tofDays: Math.round(tofDays),
        deltaVKms: dv,
        c3Km2S2,
      });
    }
  }

  return {
    destination,
    gridSize: n,
    minDepDays,
    maxDepDays,
    minTofDays: meta.minTof,
    maxTofDays: meta.maxTof,
    minDeltaVKms: Number(minDeltaVKms.toFixed(2)),
    maxDeltaVKms: Number(maxDeltaVKms.toFixed(2)),
    optimalDepOffsetDays,
    optimalTofDays,
    optimalSimTime: Number((t0 + optimalDepOffsetDays / SIM_TIME_TO_DAYS).toFixed(4)),
    c3EnergyKm2S2: bestC3,
    cells,
  };
}

export interface Kepler3DPosition {
  xAU: number;
  yAU: number;
  zAU: number;
  rAU: number;
  trueAnomalyRad: number;
}

/**
 * Solves Kepler's equation for both closed elliptic (e < 1) and open hyperbolic (e > 1) orbits
 * and rotates orbital plane (perihelionAU q, e, i, Omega, omega) into 3D heliocentric AU coordinates.
 */
export function solveGeneralKeplerPosition(
  params: Pick<
    InterstellarOrbitParams,
    'perihelionAU' | 'eccentricity' | 'inclinationDeg' | 'ascendingNodeDeg' | 'argPerihelionDeg'
  >,
  meanAnomalyRad: number
): Kepler3DPosition {
  const q = Number.isFinite(params.perihelionAU) ? Math.max(0.15, Math.min(10, params.perihelionAU)) : 1.0;
  let e = Number.isFinite(params.eccentricity) ? Math.max(0.0, Math.min(5.0, params.eccentricity)) : 1.2;
  // Avoid exact parabolic singularity e == 1.0
  if (Math.abs(e - 1.0) < 0.002) {
    e = e >= 1.0 ? 1.002 : 0.998;
  }
  const M = Number.isFinite(meanAnomalyRad) ? meanAnomalyRad : 0;

  let xOrb = q;
  let yOrb = 0;
  let rAU = q;
  let nu = 0;

  if (e < 1.0) {
    // Elliptic: E - e sin(E) = M
    const a = q / (1 - e);
    let E = M;
    for (let iter = 0; iter < 8; iter++) {
      const f = E - e * Math.sin(E) - M;
      const df = 1 - e * Math.cos(E);
      E -= f / Math.max(1e-5, df);
    }
    xOrb = a * (Math.cos(E) - e);
    yOrb = a * Math.sqrt(1 - e * e) * Math.sin(E);
    rAU = Math.hypot(xOrb, yOrb);
    nu = Math.atan2(yOrb, xOrb);
  } else {
    // Hyperbolic: e sinh(H) - H = Mh
    const aAbs = q / (e - 1);
    const Mh = Math.max(-6, Math.min(6, M));
    let H = Math.asinh(Mh / e);
    for (let iter = 0; iter < 10; iter++) {
      const f = e * Math.sinh(H) - H - Mh;
      const df = e * Math.cosh(H) - 1;
      const step = Math.max(-1.0, Math.min(1.0, f / Math.max(1e-4, df)));
      H -= step;
    }
    xOrb = aAbs * (e - Math.cosh(H));
    yOrb = aAbs * Math.sqrt(e * e - 1) * Math.sinh(H);
    rAU = Math.hypot(xOrb, yOrb);
    nu = Math.atan2(yOrb, xOrb);
  }

  const inc = (Number.isFinite(params.inclinationDeg) ? params.inclinationDeg : 0) * (Math.PI / 180);
  const om = (Number.isFinite(params.ascendingNodeDeg) ? params.ascendingNodeDeg : 0) * (Math.PI / 180);
  const w = (Number.isFinite(params.argPerihelionDeg) ? params.argPerihelionDeg : 0) * (Math.PI / 180);

  const cosOm = Math.cos(om);
  const sinOm = Math.sin(om);
  const cosW = Math.cos(w);
  const sinW = Math.sin(w);
  const cosI = Math.cos(inc);
  const sinI = Math.sin(inc);

  // Rotate orbital plane (xOrb, yOrb) -> ecliptic (X_ec, Y_ec, Z_ec), mapping to Y-up Three.js (xAU, yAU, zAU)
  const px = cosOm * cosW - sinOm * sinW * cosI;
  const py = sinOm * cosW + cosOm * sinW * cosI;
  const pz = sinW * sinI;

  const qx = -cosOm * sinW - sinOm * cosW * cosI;
  const qy = -sinOm * sinW + cosOm * cosW * cosI;
  const qz = cosW * sinI;

  const ecX = px * xOrb + qx * yOrb;
  const ecY = py * xOrb + qy * yOrb;
  const ecZ = pz * xOrb + qz * yOrb;

  return {
    xAU: Number(ecX.toFixed(4)),
    yAU: Number(ecZ.toFixed(4)),
    zAU: Number(ecY.toFixed(4)),
    rAU: Number(rAU.toFixed(4)),
    trueAnomalyRad: Number(nu.toFixed(4)),
  };
}
