export type SkyCoordGridMode = 'off' | 'equatorial' | 'ecliptic' | 'galactic';

export const PRECESSION_PERIOD_YEARS = 25772;
export const PRECESSION_MIN_YEAR = -13000;
export const PRECESSION_MAX_YEAR = 15000;
export const OBLIQUITY_J2000_DEG = 23.4392911;

export interface PoleStarMilestone {
  id: 'thuban' | 'polaris' | 'deneb' | 'vega';
  year: number;
  raHours: number;
  decDeg: number;
  nameVi: string;
  nameEn: string;
  color: string;
}

export const POLE_STAR_MILESTONES: ReadonlyArray<PoleStarMilestone> = [
  {
    id: 'thuban',
    year: -2800,
    raHours: 14.073,
    decDeg: 64.376,
    nameVi: 'Thuban (~2800 TCN)',
    nameEn: 'Thuban (~2800 BCE)',
    color: '#bae6fd',
  },
  {
    id: 'polaris',
    year: 2100,
    raHours: 2.5303,
    decDeg: 89.2641,
    nameVi: 'Polaris (~2100 SCN)',
    nameEn: 'Polaris (~2100 CE)',
    color: '#fef08a',
  },
  {
    id: 'deneb',
    year: 9800,
    raHours: 20.6905,
    decDeg: 45.2803,
    nameVi: 'Deneb (~9800 SCN)',
    nameEn: 'Deneb (~9800 CE)',
    color: '#7dd3fc',
  },
  {
    id: 'vega',
    year: 14000,
    raHours: 18.6156,
    decDeg: 38.7837,
    nameVi: 'Vega (~14000 SCN)',
    nameEn: 'Vega (~14000 CE)',
    color: '#60a5fa',
  },
];

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const OBLIQUITY_RAD = OBLIQUITY_J2000_DEG * DEG_TO_RAD;
const COS_OBL = Math.cos(OBLIQUITY_RAD);
const SIN_OBL = Math.sin(OBLIQUITY_RAD);

// North Ecliptic Pole in J2000 Equatorial Cartesian frame (RA=18h=270deg, Dec=90-eps):
// x = cos(dec)*cos(270) = 0, y = sin(dec) = cos(eps), z = cos(dec)*sin(270) = -sin(eps)
export const NEP_AXIS_J2000: readonly [number, number, number] = [0, COS_OBL, -SIN_OBL];

// IAU 1958 / J2000 Galactic Pole constants
const GAL_RA_NGP_RAD = 192.85948 * DEG_TO_RAD;
const GAL_DEC_NGP_RAD = 27.12825 * DEG_TO_RAD;
const GAL_L_NCP_RAD = 122.93192 * DEG_TO_RAD;
const SIN_GAL_DEC_NGP = Math.sin(GAL_DEC_NGP_RAD);
const COS_GAL_DEC_NGP = Math.cos(GAL_DEC_NGP_RAD);

export function clampPrecessionYear(year: number): number {
  if (!Number.isFinite(year)) return 2000;
  return Math.max(PRECESSION_MIN_YEAR, Math.min(PRECESSION_MAX_YEAR, year));
}

export function equatorialToUnitVec(
  raHours: number,
  decDeg: number,
  out: [number, number, number] = [0, 0, 0]
): [number, number, number] {
  const raRad = raHours * 15 * DEG_TO_RAD;
  const decRad = decDeg * DEG_TO_RAD;
  const cosDec = Math.cos(decRad);
  out[0] = cosDec * Math.cos(raRad);
  out[1] = Math.sin(decRad);
  out[2] = cosDec * Math.sin(raRad);
  return out;
}

function unitVecToEquatorial(x: number, y: number, z: number): { raHours: number; decDeg: number } {
  const clampedY = Math.max(-1, Math.min(1, y));
  const decDeg = Math.asin(clampedY) * RAD_TO_DEG;
  let raDeg = Math.atan2(z, x) * RAD_TO_DEG;
  if (raDeg < 0) raDeg += 360;
  return { raHours: raDeg / 15, decDeg };
}

/**
 * Rodrigues' rotation around unit axis k = (0, cos(eps), -sin(eps)) by angleRad.
 */
function rotateAroundNepAxis(
  vx: number,
  vy: number,
  vz: number,
  angleRad: number,
  out: [number, number, number]
): [number, number, number] {
  const kx = 0;
  const ky = COS_OBL;
  const kz = -SIN_OBL;

  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);
  const oneMinusCos = 1 - cosA;

  // k x v
  const cx = ky * vz - kz * vy;
  const cy = kz * vx - kx * vz;
  const cz = kx * vy - ky * vx;

  // k . v
  const dot = kx * vx + ky * vy + kz * vz;

  out[0] = vx * cosA + cx * sinA + kx * dot * oneMinusCos;
  out[1] = vy * cosA + cy * sinA + ky * dot * oneMinusCos;
  out[2] = vz * cosA + cz * sinA + kz * dot * oneMinusCos;
  return out;
}

/**
 * Computes the precession rotation angle (radians) around the J2000 North Ecliptic Pole
 * that carries the J2000 North Celestial Pole along the 25,772-year westward equinox precession circle.
 * Positive rotation around NEP=(0, cos eps, -sin eps) moves NCP westward in RA (Thuban -> Polaris -> Deneb -> Vega).
 */
export function computePrecessionAngleRad(year: number): number {
  const clamped = clampPrecessionYear(year);
  return (2 * Math.PI * (clamped - 2000)) / PRECESSION_PERIOD_YEARS;
}

/**
 * Returns the J2000 equatorial coordinates (RA in hours, Dec in degrees) of the
 * Earth's North Celestial Pole at the given epoch year.
 */
export function computeNorthCelestialPoleEquatorialJ2000(year: number): {
  raHours: number;
  decDeg: number;
  x: number;
  y: number;
  z: number;
} {
  const angleRad = computePrecessionAngleRad(year);
  const vec: [number, number, number] = [0, 0, 0];
  rotateAroundNepAxis(0, 1, 0, angleRad, vec);
  const eq = unitVecToEquatorial(vec[0], vec[1], vec[2]);
  return {
    raHours: eq.raHours,
    decDeg: eq.decDeg,
    x: vec[0],
    y: vec[1],
    z: vec[2],
  };
}

/**
 * Great-circle angular separation in degrees between two equatorial positions.
 */
export function angularSeparationDeg(
  ra1Hours: number,
  dec1Deg: number,
  ra2Hours: number,
  dec2Deg: number
): number {
  const ra1 = ra1Hours * 15 * DEG_TO_RAD;
  const dec1 = dec1Deg * DEG_TO_RAD;
  const ra2 = ra2Hours * 15 * DEG_TO_RAD;
  const dec2 = dec2Deg * DEG_TO_RAD;

  const x1 = Math.cos(dec1) * Math.cos(ra1);
  const y1 = Math.sin(dec1);
  const z1 = Math.cos(dec1) * Math.sin(ra1);

  const x2 = Math.cos(dec2) * Math.cos(ra2);
  const y2 = Math.sin(dec2);
  const z2 = Math.cos(dec2) * Math.sin(ra2);

  const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2));
  return Math.acos(dot) * RAD_TO_DEG;
}

/**
 * Transforms a J2000 equatorial sky position into the epoch-`year` equatorial Cartesian direction,
 * writing into `out` with zero heap allocations.
 */
export function precessEquatorialToEpochDirection(
  raHours: number,
  decDeg: number,
  year: number,
  radius = 1,
  out: [number, number, number] = [0, 0, 0]
): [number, number, number] {
  equatorialToUnitVec(raHours, decDeg, out);
  const angleRad = computePrecessionAngleRad(year);
  // Inverse rotation (-angleRad) expresses J2000 stars in the epoch `year` pole frame
  rotateAroundNepAxis(out[0], out[1], out[2], -angleRad, out);
  out[0] *= radius;
  out[1] *= radius;
  out[2] *= radius;
  return out;
}

/**
 * Builds line-segment pairs forming the full 25,772-year North Celestial Pole precession circle.
 */
export function buildPrecessionPoleTrailPoints(radius = 6430, steps = 128): Float32Array {
  const count = Math.max(16, Math.floor(steps));
  const buffer = new Float32Array(count * 6);
  const pA: [number, number, number] = [0, 0, 0];
  const pB: [number, number, number] = [0, 0, 0];

  for (let i = 0; i < count; i++) {
    const a0 = (2 * Math.PI * i) / count;
    const a1 = (2 * Math.PI * (i + 1)) / count;
    rotateAroundNepAxis(0, 1, 0, a0, pA);
    rotateAroundNepAxis(0, 1, 0, a1, pB);

    const base = i * 6;
    buffer[base] = pA[0] * radius;
    buffer[base + 1] = pA[1] * radius;
    buffer[base + 2] = pA[2] * radius;
    buffer[base + 3] = pB[0] * radius;
    buffer[base + 4] = pB[1] * radius;
    buffer[base + 5] = pB[2] * radius;
  }

  return buffer;
}

/**
 * Converts J2000 ecliptic (lonDeg, latDeg) into J2000 equatorial (raHours, decDeg).
 */
export function eclipticToEquatorialJ2000(
  lonDeg: number,
  latDeg: number
): { raHours: number; decDeg: number } {
  const lon = lonDeg * DEG_TO_RAD;
  const lat = latDeg * DEG_TO_RAD;
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const sinLon = Math.sin(lon);
  const cosLon = Math.cos(lon);

  const sinDec = Math.max(-1, Math.min(1, sinLat * COS_OBL + cosLat * SIN_OBL * sinLon));
  const decDeg = Math.asin(sinDec) * RAD_TO_DEG;

  const y = -sinLat * SIN_OBL + cosLat * COS_OBL * sinLon;
  const x = cosLat * cosLon;
  let raDeg = Math.atan2(y, x) * RAD_TO_DEG;
  if (raDeg < 0) raDeg += 360;

  return { raHours: raDeg / 15, decDeg };
}

/**
 * Converts IAU Galactic (lDeg, bDeg) into J2000 equatorial (raHours, decDeg).
 */
export function galacticToEquatorialJ2000(
  lDeg: number,
  bDeg: number
): { raHours: number; decDeg: number } {
  const l = lDeg * DEG_TO_RAD;
  const b = bDeg * DEG_TO_RAD;
  const sinB = Math.sin(b);
  const cosB = Math.cos(b);
  const dL = GAL_L_NCP_RAD - l;
  const cosDL = Math.cos(dL);
  const sinDL = Math.sin(dL);

  const sinDec = Math.max(
    -1,
    Math.min(1, sinB * SIN_GAL_DEC_NGP + cosB * COS_GAL_DEC_NGP * cosDL)
  );
  const decDeg = Math.asin(sinDec) * RAD_TO_DEG;

  const y = cosB * sinDL;
  const x = sinB * COS_GAL_DEC_NGP - cosB * SIN_GAL_DEC_NGP * cosDL;
  let raDeg = (GAL_RA_NGP_RAD + Math.atan2(y, x)) * RAD_TO_DEG;
  raDeg = ((raDeg % 360) + 360) % 360;

  return { raHours: raDeg / 15, decDeg };
}
