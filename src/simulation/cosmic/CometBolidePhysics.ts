/**
 * Pure deterministic physics, sculpted bi-lobate 67P heightfield geometry,
 * heliocentric meteoroid streams, and 120 -> 0 km bolide atmospheric ablation/fragmentation ODE.
 *
 * ZERO module-level Three.js allocations (no THREE.Vector3 / Matrix4 / Color).
 * 100% offline, deterministic, NaN/Inf guarded.
 */

export type CometBolideSubMode = 'comet_nucleus' | 'meteoroid_stream' | 'bolide_entry';

export const COMET_BOLIDE_SUB_MODES: ReadonlyArray<CometBolideSubMode> = [
  'comet_nucleus',
  'meteoroid_stream',
  'bolide_entry',
];

export function normalizeCometBolideSubMode(raw: string | undefined): CometBolideSubMode {
  if (raw === 'meteoroid_stream' || raw === 'bolide_entry' || raw === 'comet_nucleus') {
    return raw;
  }
  if (raw === 'nucleus_rosetta') {
    return 'comet_nucleus';
  }
  return 'comet_nucleus';
}

// ============================================================================
// 1. Comet Nucleus Presets, Sculpted Bi-Lobate 67P Heightfield, Outgassing & Philae
// ============================================================================

export type CometTargetId = '67p' | '1p_halley' | '109p_swift_tuttle' | '3200_phaethon';

export const COMET_TARGET_IDS: ReadonlyArray<CometTargetId> = [
  '67p',
  '1p_halley',
  '109p_swift_tuttle',
  '3200_phaethon',
];

export interface CometJetSite {
  id: string;
  regionName: string;
  nx: number;
  ny: number;
  nz: number;
  species: 'H2O' | 'CO2' | 'Na';
  strength: number;
}

export interface CometPresetSpec {
  id: CometTargetId;
  designation: string;
  name: { vi: string; en: string };
  summary: { vi: string; en: string };
  biLobate: boolean;
  dimensionsKm: [number, number, number];
  rotationPeriodHours: number;
  perihelionAu: number;
  aphelionAu: number;
  albedo: number;
  activityFactor: number;
  /** Marsden non-gravitational coefficients (10^-8 AU/day^2 scale) */
  marsdenA1: number;
  marsdenA2: number;
  marsdenA3: number;
  baseColorHex: string;
  comaColorHex: string;
  jets: ReadonlyArray<CometJetSite>;
}

export const COMET_PRESETS: Record<CometTargetId, CometPresetSpec> = {
  '67p': {
    id: '67p',
    designation: '67P/Churyumov-Gerasimenko',
    name: {
      vi: '67P/Churyumov-Gerasimenko (Nhân hai thùy)',
      en: '67P/Churyumov-Gerasimenko (Bi-Lobate)',
    },
    summary: {
      vi: 'Nhân sao chổi hai thùy với cổ Hapi thắt hẹp, vách đá Imhotep thăng hoa CO2/H2O và mô-men Marsden làm lệch chu kỳ quay.',
      en: 'Bi-lobate nucleus with pinched Hapi neck, sublimating Imhotep cliffs, and Marsden non-gravitational spin torque.',
    },
    biLobate: true,
    dimensionsKm: [4.3, 2.6, 2.1],
    rotationPeriodHours: 12.404,
    perihelionAu: 1.243,
    aphelionAu: 5.683,
    albedo: 0.06,
    activityFactor: 1.0,
    marsdenA1: 1.42e-8,
    marsdenA2: -0.26e-9,
    marsdenA3: 0.08e-9,
    baseColorHex: '#524d47',
    comaColorHex: '#38bdf8',
    jets: [
      { id: 'hapi_neck', regionName: 'Hapi Neck', nx: 0.22, ny: 0.94, nz: 0.25, species: 'H2O', strength: 1.0 },
      { id: 'imhotep_cliff', regionName: 'Imhotep Cliff', nx: 0.88, ny: 0.24, nz: 0.41, species: 'CO2', strength: 0.86 },
      { id: 'seth_terrace', regionName: 'Seth Terraces', nx: 0.54, ny: -0.36, nz: 0.76, species: 'H2O', strength: 0.78 },
      { id: 'anubis_ridge', regionName: 'Anubis Ridge', nx: -0.62, ny: 0.56, nz: -0.55, species: 'CO2', strength: 0.65 },
      { id: 'maat_fissure', regionName: 'Maat Fissure', nx: -0.84, ny: -0.45, nz: -0.30, species: 'H2O', strength: 0.72 },
    ],
  },
  '1p_halley': {
    id: '1p_halley',
    designation: '1P/Halley',
    name: {
      vi: '1P/Halley (Chu kỳ 75,3 năm)',
      en: '1P/Halley (75.3-yr Periodic)',
    },
    summary: {
      vi: 'Nhân sao chổi hình hạt lạc dài 15 km, nguồn gốc mưa sao băng Eta Aquariids và Orionids với tốc độ phun khí cực mạnh.',
      en: 'Elongated 15 km peanut nucleus, parent of Eta Aquariids and Orionids with intense sunlit water-ice jets.',
    },
    biLobate: true,
    dimensionsKm: [15.0, 8.2, 7.8],
    rotationPeriodHours: 52.8,
    perihelionAu: 0.586,
    aphelionAu: 35.08,
    albedo: 0.04,
    activityFactor: 3.6,
    marsdenA1: 2.85e-8,
    marsdenA2: 1.56e-9,
    marsdenA3: 0.12e-9,
    baseColorHex: '#3f3d40',
    comaColorHex: '#60a5fa',
    jets: [
      { id: 'halley_sunlit_a', regionName: 'Sunlit Vent Alpha', nx: 0.91, ny: 0.28, nz: 0.30, species: 'H2O', strength: 1.15 },
      { id: 'halley_sunlit_b', regionName: 'Equatorial Jet', nx: 0.66, ny: -0.45, nz: 0.60, species: 'CO2', strength: 0.92 },
      { id: 'halley_crater', regionName: 'North Crater Vent', nx: 0.30, ny: 0.91, nz: -0.28, species: 'H2O', strength: 0.80 },
      { id: 'halley_night', regionName: 'Nightside Fissure', nx: -0.89, ny: -0.24, nz: -0.39, species: 'CO2', strength: 0.55 },
    ],
  },
  '109p_swift_tuttle': {
    id: '109p_swift_tuttle',
    designation: '109P/Swift-Tuttle',
    name: {
      vi: '109P/Swift-Tuttle (Mẹ mưa sao băng Perseids)',
      en: '109P/Swift-Tuttle (Perseids Parent)',
    },
    summary: {
      vi: 'Nhân băng-đá khổng lồ đường kính ~26 km gieo dải bụi Perseids cắt qua quỹ đạo Trái Đất mỗi tháng 8.',
      en: 'Massive ~26 km icy nucleus feeding the Perseids meteoroid stream encountered by Earth every August.',
    },
    biLobate: false,
    dimensionsKm: [26.0, 21.0, 19.5],
    rotationPeriodHours: 66.5,
    perihelionAu: 0.96,
    aphelionAu: 51.2,
    albedo: 0.045,
    activityFactor: 2.4,
    marsdenA1: 0.95e-8,
    marsdenA2: -0.14e-9,
    marsdenA3: 0.04e-9,
    baseColorHex: '#4b5059',
    comaColorHex: '#34d399',
    jets: [
      { id: 'swift_lobe_a', regionName: 'Perseid Ridge Vent', nx: 0.86, ny: 0.42, nz: 0.29, species: 'H2O', strength: 1.0 },
      { id: 'swift_lobe_b', regionName: 'Southern Escarpment', nx: 0.44, ny: -0.78, nz: 0.45, species: 'CO2', strength: 0.82 },
      { id: 'swift_limb', regionName: 'Limb Outgassing', nx: -0.75, ny: 0.30, nz: 0.59, species: 'H2O', strength: 0.65 },
    ],
  },
  '3200_phaethon': {
    id: '3200_phaethon',
    designation: '3200 Phaethon',
    name: {
      vi: '3200 Phaethon (Sao chổi đá Geminids)',
      en: '3200 Phaethon (Geminids Rock Comet)',
    },
    summary: {
      vi: 'Tiểu hành tinh hoạt động tiến sát Mặt Trời tới 0,14 AU, nứt vỡ nhiệt tạo đuôi natri và dải đá Geminids.',
      en: 'Active rock comet diving to 0.14 AU perihelion, shedding Geminids debris via thermal fracture and sodium vapor.',
    },
    biLobate: false,
    dimensionsKm: [5.8, 5.5, 4.9],
    rotationPeriodHours: 3.604,
    perihelionAu: 0.14,
    aphelionAu: 2.4,
    albedo: 0.11,
    activityFactor: 0.42,
    marsdenA1: 0.18e-8,
    marsdenA2: -0.05e-9,
    marsdenA3: 0.01e-9,
    baseColorHex: '#635c56',
    comaColorHex: '#f59e0b',
    jets: [
      { id: 'phaethon_eq', regionName: 'Equatorial Sodium Plume', nx: 0.94, ny: 0.14, nz: 0.31, species: 'Na', strength: 0.95 },
      { id: 'phaethon_north', regionName: 'Thermal Crack', nx: 0.58, ny: 0.72, nz: -0.38, species: 'Na', strength: 0.7 },
      { id: 'phaethon_anti', regionName: 'Shadowed Regolith', nx: -0.90, ny: -0.25, nz: -0.35, species: 'Na', strength: 0.3 },
    ],
  },
};

function clampNumber(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

/**
 * Deterministic sculpted heightfield radius at unit direction (dx, dy, dz).
 * For 67P, produces a clear bi-lobate duck shape: large body lobe (x < 0), pinched Hapi neck (x ~ 0.14),
 * smaller head lobe (x > 0.25), and stepped Imhotep cliffs.
 */
export function evaluateCometNucleusRadius(
  targetId: CometTargetId,
  dx: number,
  dy: number,
  dz: number
): number {
  const len = Math.hypot(dx, dy, dz) || 1;
  const x = dx / len;
  const y = dy / len;
  const z = dz / len;

  if (targetId === '67p') {
    // Major lobe (-X) vs minor lobe (+X) separated by pinched Hapi neck around x = 0.12
    const neckGauss = Math.exp(-Math.pow((x - 0.12) / 0.23, 2));
    const neckPinch = 1.0 - 0.52 * neckGauss;
    const lobeAsymmetry = x < 0.12 ? 1.38 - 0.18 * x : 1.06 + 0.08 * (x - 0.12);
    const axisFlatten = 1.0 - 0.16 * y * y - 0.12 * z * z;

    // Imhotep stepped terrace cliffs & Wosret/Seth craters
    const cliffHarmonic = 0.055 * Math.tanh(Math.sin(x * 7.2 + y * 4.5 + z * 3.1) * 3.2);
    const craterHarmonic =
      0.042 * Math.sin(x * 11.3 - z * 8.7) * Math.cos(y * 9.4 + x * 5.2) +
      0.024 * Math.cos(z * 16.0 + y * 13.0);

    // Extra neck depression on +Y (Hapi)
    const hapiDepression = y > 0 ? 0.09 * neckGauss * y : 0;

    return Math.max(0.32, lobeAsymmetry * neckPinch * axisFlatten + cliffHarmonic + craterHarmonic - hapiDepression);
  }

  if (targetId === '1p_halley') {
    const peanutPinch = 1.0 - 0.28 * Math.exp(-Math.pow(x / 0.25, 2));
    const stretch = 1.44 * x * x + 0.78 * (y * y + z * z);
    const ridges = 0.045 * Math.sin(x * 8.0 + y * 6.0) * Math.cos(z * 7.0);
    return Math.max(0.45, Math.sqrt(stretch) * peanutPinch + ridges);
  }

  if (targetId === '109p_swift_tuttle') {
    const triAxial = 1.24 * x * x + 0.96 * y * y + 0.88 * z * z;
    const craters = 0.05 * Math.sin(x * 9.5 + z * 7.2) * Math.sin(y * 8.1);
    return Math.max(0.55, Math.sqrt(triAxial) + craters);
  }

  // 3200 Phaethon: top-shaped diamond with equatorial ridge
  const eqBulge = 1.0 + 0.18 * Math.exp(-Math.pow(y / 0.28, 2));
  const polarFlat = 1.0 - 0.18 * y * y;
  const facets = 0.04 * Math.cos(Math.atan2(z, x) * 7.0) * (1.0 - y * y);
  return Math.max(0.5, eqBulge * polarFlat + facets);
}

export interface CometNucleusGeometryData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
  neckPinchRatio: number;
  lobeSpanRatio: number;
}

/**
 * Generates deterministic indexed BufferGeometry attributes for any comet preset
 * using pure Float32Array/Uint32Array math (zero Three.js allocations).
 */
export function buildCometNucleusGeometryData(
  targetId: CometTargetId,
  latSegments = 36,
  lonSegments = 52
): CometNucleusGeometryData {
  const latN = Math.max(8, Math.round(latSegments));
  const lonN = Math.max(12, Math.round(lonSegments));
  const vertCount = (latN + 1) * (lonN + 1);

  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);

  const spec = COMET_PRESETS[targetId] ?? COMET_PRESETS['67p'];
  const hex = spec.baseColorHex.replace('#', '');
  const baseR = parseInt(hex.slice(0, 2), 16) / 255;
  const baseG = parseInt(hex.slice(2, 4), 16) / 255;
  const baseB = parseInt(hex.slice(4, 6), 16) / 255;

  let ptr3 = 0;
  let ptr2 = 0;
  for (let i = 0; i <= latN; i++) {
    const v = i / latN;
    const phi = v * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let j = 0; j <= lonN; j++) {
      const u = j / lonN;
      const theta = u * Math.PI * 2;
      const dx = Math.cos(theta) * sinPhi;
      const dy = cosPhi;
      const dz = Math.sin(theta) * sinPhi;

      const r = evaluateCometNucleusRadius(targetId, dx, dy, dz);
      positions[ptr3] = dx * r;
      positions[ptr3 + 1] = dy * r;
      positions[ptr3 + 2] = dz * r;

      // Subtly brighten frosted Hapi neck / cliffs while keeping overall luminance well under 0.78
      const cliffShade = clampNumber(0.74 + (r - 1.0) * 0.24, 0.45, 1.08, 0.85);
      const hapiFrost = targetId === '67p' && Math.abs(dx - 0.12) < 0.22 && dy > 0 ? 0.1 : 0;
      colors[ptr3] = Math.min(0.68, baseR * cliffShade + hapiFrost * 0.6);
      colors[ptr3 + 1] = Math.min(0.68, baseG * cliffShade + hapiFrost * 0.75);
      colors[ptr3 + 2] = Math.min(0.7, baseB * cliffShade + hapiFrost * 0.9);

      uvs[ptr2] = u;
      uvs[ptr2 + 1] = v;

      ptr3 += 3;
      ptr2 += 2;
    }
  }

  const triCount = latN * lonN * 2;
  const indices = new Uint32Array(triCount * 3);
  let idxPtr = 0;
  const stride = lonN + 1;

  for (let i = 0; i < latN; i++) {
    for (let j = 0; j < lonN; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);

      indices[idxPtr++] = a;
      indices[idxPtr++] = b;
      indices[idxPtr++] = d;

      indices[idxPtr++] = b;
      indices[idxPtr++] = c;
      indices[idxPtr++] = d;
    }
  }

  // Accumulate area-weighted vertex normals
  for (let k = 0; k < indices.length; k += 3) {
    const i0 = indices[k] * 3;
    const i1 = indices[k + 1] * 3;
    const i2 = indices[k + 2] * 3;

    const e1x = positions[i1] - positions[i0];
    const e1y = positions[i1 + 1] - positions[i0 + 1];
    const e1z = positions[i1 + 2] - positions[i0 + 2];

    const e2x = positions[i2] - positions[i0];
    const e2y = positions[i2 + 1] - positions[i0 + 1];
    const e2z = positions[i2 + 2] - positions[i0 + 2];

    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;

    normals[i0] += nx;
    normals[i0 + 1] += ny;
    normals[i0 + 2] += nz;
    normals[i1] += nx;
    normals[i1 + 1] += ny;
    normals[i1 + 2] += nz;
    normals[i2] += nx;
    normals[i2 + 1] += ny;
    normals[i2 + 2] += nz;
  }

  for (let p = 0; p < normals.length; p += 3) {
    const nLen = Math.hypot(normals[p], normals[p + 1], normals[p + 2]) || 1;
    normals[p] /= nLen;
    normals[p + 1] /= nLen;
    normals[p + 2] /= nLen;
  }

  const rNegX = evaluateCometNucleusRadius(targetId, -1, 0, 0);
  const rPosX = evaluateCometNucleusRadius(targetId, 1, 0, 0);
  const rNeckY = evaluateCometNucleusRadius(targetId, 0.12, 1, 0);
  const rNeckZ = evaluateCometNucleusRadius(targetId, 0.12, 0, 1);
  const meanLobeR = 0.5 * (rNegX + rPosX);
  const neckPinchRatio = Number((0.5 * (rNeckY + rNeckZ) / Math.max(0.1, meanLobeR)).toFixed(3));
  const lobeSpanRatio = Number(((rNegX + rPosX) / Math.max(0.1, rNeckY + rNeckZ)).toFixed(3));

  return {
    positions,
    normals,
    uvs,
    colors,
    indices,
    neckPinchRatio,
    lobeSpanRatio,
  };
}

export interface EvaluatedCometJet {
  id: string;
  regionName: string;
  species: 'H2O' | 'CO2' | 'Na';
  nx: number;
  ny: number;
  nz: number;
  sunlitFactor: number;
  intensity: number;
}

export interface CometNucleusSimulation {
  targetId: CometTargetId;
  solarDistanceAu: number;
  sunAngleDeg: number;
  totalFluxNormalized: number;
  surfaceTempK: number;
  gasProductionKgPerSec: number;
  dustProductionKgPerSec: number;
  comaRadiusKm: number;
  marsdenTorqueNm: number;
  periodShiftSecPerOrbit: number;
  jets: EvaluatedCometJet[];
}

export function simulateCometNucleus(
  targetId: CometTargetId,
  solarDistanceAu: number,
  sunAngleDeg = 0
): CometNucleusSimulation {
  const spec = COMET_PRESETS[targetId] ?? COMET_PRESETS['67p'];
  const r = clampNumber(solarDistanceAu, 0.6, 4.0, 1.25);
  const angleRad = (clampNumber(sunAngleDeg, -3600, 3600, 0) * Math.PI) / 180;

  // Sun direction in comet body frame
  const rawSx = Math.cos(angleRad);
  const rawSy = 0.18;
  const rawSz = Math.sin(angleRad);
  const sLen = Math.hypot(rawSx, rawSy, rawSz) || 1;
  const sx = rawSx / sLen;
  const sy = rawSy / sLen;
  const sz = rawSz / sLen;

  const invR2 = 1 / (r * r);
  const volatileBoost = 0.25 + 0.75 * Math.exp(-Math.max(0, r - 1.1) * 0.22);
  const totalFluxNormalized = Number((invR2 * volatileBoost).toFixed(4));

  const jets: EvaluatedCometJet[] = spec.jets.map((jet) => {
    const jLen = Math.hypot(jet.nx, jet.ny, jet.nz) || 1;
    const jx = jet.nx / jLen;
    const jy = jet.ny / jLen;
    const jz = jet.nz / jLen;

    const dot = jx * sx + jy * sy + jz * sz;
    const sunlitFactor = Math.max(0, dot);
    const speciesMultiplier = jet.species === 'CO2' ? 0.85 : jet.species === 'Na' ? 0.55 : volatileBoost;
    const intensity =
      sunlitFactor > 0.02
        ? sunlitFactor * jet.strength * invR2 * speciesMultiplier
        : 0.008 * jet.strength * invR2;

    return {
      id: jet.id,
      regionName: jet.regionName,
      species: jet.species,
      nx: jx,
      ny: jy,
      nz: jz,
      sunlitFactor: Number(sunlitFactor.toFixed(4)),
      intensity: Number(intensity.toFixed(4)),
    };
  });

  const surfaceTempK = Number((278 / Math.sqrt(r) * Math.pow(1 - spec.albedo, 0.25)).toFixed(1));
  const gasProductionKgPerSec = Number((420 * spec.activityFactor * totalFluxNormalized).toFixed(1));
  const dustProductionKgPerSec = Number((gasProductionKgPerSec * 0.68).toFixed(1));
  const comaRadiusKm = Number((1800 * Math.sqrt(spec.activityFactor * totalFluxNormalized)).toFixed(1));

  // Marsden non-gravitational torque & orbital period drift per perihelion passage
  const torqueSign = spec.marsdenA2 >= 0 ? 1 : -1;
  const marsdenTorqueNm = Number(
    (torqueSign * (spec.marsdenA1 * 1e8) * 1.65e5 * totalFluxNormalized).toFixed(1)
  );
  const periodShiftSecPerOrbit = Number(
    (spec.marsdenA2 * 1e9 * 18.4 * totalFluxNormalized).toFixed(2)
  );

  return {
    targetId: spec.id,
    solarDistanceAu: r,
    sunAngleDeg,
    totalFluxNormalized,
    surfaceTempK,
    gasProductionKgPerSec,
    dustProductionKgPerSec,
    comaRadiusKm,
    marsdenTorqueNm,
    periodShiftSecPerOrbit,
    jets,
  };
}

// ============================================================================
// Philae 3-Point Lander Release + Bounce Dynamics
// ============================================================================

export type PhilaeOutcome = 'ready' | 'bouncing' | 'anchored';

export interface PhilaeBounceEvent {
  index: number;
  siteName: string;
  contactTimeS: number;
  apexAltitudeM: number;
  horizontalDriftM: number;
  verticalSpeedMs: number;
}

export interface PhilaeSimulationResult {
  harpoonsFired: boolean;
  outcome: PhilaeOutcome;
  finalSiteName: string;
  totalDurationS: number;
  bounces: PhilaeBounceEvent[];
}

export function simulatePhilaeBounce(harpoonsFired: boolean): PhilaeSimulationResult {
  if (harpoonsFired) {
    return {
      harpoonsFired: true,
      outcome: 'anchored',
      finalSiteName: 'Agilkia',
      totalDurationS: 420,
      bounces: [
        {
          index: 1,
          siteName: 'Agilkia',
          contactTimeS: 0,
          apexAltitudeM: 0,
          horizontalDriftM: 0,
          verticalSpeedMs: 1.0,
        },
      ],
    };
  }

  return {
    harpoonsFired: false,
    outcome: 'bouncing',
    finalSiteName: 'Abydos',
    totalDurationS: 6420,
    bounces: [
      {
        index: 1,
        siteName: 'Agilkia',
        contactTimeS: 0,
        apexAltitudeM: 1020,
        horizontalDriftM: 640,
        verticalSpeedMs: 1.02,
      },
      {
        index: 2,
        siteName: 'Hatmehit Rim',
        contactTimeS: 3840,
        apexAltitudeM: 215,
        horizontalDriftM: 310,
        verticalSpeedMs: 0.48,
      },
      {
        index: 3,
        siteName: 'Abydos',
        contactTimeS: 5620,
        apexAltitudeM: 42,
        horizontalDriftM: 95,
        verticalSpeedMs: 0.19,
      },
    ],
  };
}

export interface PhilaeStateAtTime {
  bounceIndex: number;
  siteName: string;
  altitudeM: number;
  driftM: number;
  settled: boolean;
  xNorm: number;
  yNorm: number;
  zNorm: number;
}

export function evaluatePhilaeAtTime(
  sim: PhilaeSimulationResult,
  elapsedS: number
): PhilaeStateAtTime {
  const t = Math.max(0, Number.isFinite(elapsedS) ? elapsedS : 0);

  if (sim.harpoonsFired) {
    const descentFrac = Math.min(1, t / Math.max(1, sim.totalDurationS));
    const alt = (1 - descentFrac) * 480;
    return {
      bounceIndex: 1,
      siteName: 'Agilkia',
      altitudeM: Number(alt.toFixed(1)),
      driftM: 0,
      settled: descentFrac >= 1,
      xNorm: 0.12,
      yNorm: 0.92 + (alt / 1000) * 0.55,
      zNorm: 0.18,
    };
  }

  const b = sim.bounces;
  const endTimes = [b[1].contactTimeS, b[2].contactTimeS, sim.totalDurationS];

  for (let i = 0; i < b.length; i++) {
    const t0 = b[i].contactTimeS;
    const t1 = endTimes[i];
    if (t <= t1 || i === b.length - 1) {
      const span = Math.max(1, t1 - t0);
      const u = Math.max(0, Math.min(1, (t - t0) / span));
      const parabolic = 4 * u * (1 - u);
      const alt = b[i].apexAltitudeM * parabolic;
      const baseDrift = b.slice(0, i).reduce((acc, ev) => acc + ev.horizontalDriftM, 0);
      const drift = baseDrift + b[i].horizontalDriftM * u;
      const arcAngle = -0.35 + (drift / 1045) * 1.45;
      const rSurf = 0.85 + (alt / 1020) * 0.65;
      return {
        bounceIndex: i + 1,
        siteName: b[i].siteName,
        altitudeM: Number(alt.toFixed(1)),
        driftM: Number(drift.toFixed(1)),
        settled: t >= sim.totalDurationS,
        xNorm: Math.sin(arcAngle) * rSurf,
        yNorm: Math.cos(arcAngle) * rSurf,
        zNorm: 0.22 + i * 0.14,
      };
    }
  }

  return {
    bounceIndex: 3,
    siteName: sim.finalSiteName,
    altitudeM: 0,
    driftM: 1045,
    settled: true,
    xNorm: 0.88,
    yNorm: 0.42,
    zNorm: 0.5,
  };
}

// ============================================================================
// 2. Meteoroid Stream & Radiant / ZHR Model
// ============================================================================

export type MeteorStreamId = 'perseids' | 'geminids' | 'leonids' | 'eta_aquariids';

export const METEOR_STREAM_IDS: ReadonlyArray<MeteorStreamId> = [
  'perseids',
  'geminids',
  'leonids',
  'eta_aquariids',
];

export interface MeteorStreamSpec {
  id: MeteorStreamId;
  parentBody: string;
  name: { vi: string; en: string };
  baseRadiantRaDeg: number;
  baseRadiantDecDeg: number;
  vInfKmS: number;
  nominalPeakZhr: number;
  solarLongitudeDeg: number;
  inclinationDeg: number;
  perihelionAu: number;
  eccentricity: number;
  sigmaNodeDeg: number;
  streamColorHex: string;
}

export const METEOR_STREAM_SPECS: Record<MeteorStreamId, MeteorStreamSpec> = {
  perseids: {
    id: 'perseids',
    parentBody: '109P/Swift-Tuttle',
    name: { vi: 'Perseids (109P/Swift-Tuttle)', en: 'Perseids (109P/Swift-Tuttle)' },
    baseRadiantRaDeg: 48.0,
    baseRadiantDecDeg: 58.0,
    vInfKmS: 59.0,
    nominalPeakZhr: 100,
    solarLongitudeDeg: 140.0,
    inclinationDeg: 113.2,
    perihelionAu: 0.96,
    eccentricity: 0.963,
    sigmaNodeDeg: 1.45,
    streamColorHex: '#38bdf8',
  },
  geminids: {
    id: 'geminids',
    parentBody: '3200 Phaethon',
    name: { vi: 'Geminids (3200 Phaethon)', en: 'Geminids (3200 Phaethon)' },
    baseRadiantRaDeg: 112.0,
    baseRadiantDecDeg: 33.0,
    vInfKmS: 35.0,
    nominalPeakZhr: 150,
    solarLongitudeDeg: 262.2,
    inclinationDeg: 23.6,
    perihelionAu: 0.14,
    eccentricity: 0.89,
    sigmaNodeDeg: 1.35,
    streamColorHex: '#fbbf24',
  },
  leonids: {
    id: 'leonids',
    parentBody: '55P/Tempel-Tuttle',
    name: { vi: 'Leonids (55P/Tempel-Tuttle)', en: 'Leonids (55P/Tempel-Tuttle)' },
    baseRadiantRaDeg: 152.0,
    baseRadiantDecDeg: 22.0,
    vInfKmS: 71.0,
    nominalPeakZhr: 15,
    solarLongitudeDeg: 235.3,
    inclinationDeg: 162.5,
    perihelionAu: 0.98,
    eccentricity: 0.906,
    sigmaNodeDeg: 0.95,
    streamColorHex: '#a78bfa',
  },
  eta_aquariids: {
    id: 'eta_aquariids',
    parentBody: '1P/Halley',
    name: { vi: 'Eta Aquariids (1P/Halley)', en: 'Eta Aquariids (1P/Halley)' },
    baseRadiantRaDeg: 338.0,
    baseRadiantDecDeg: -1.0,
    vInfKmS: 66.0,
    nominalPeakZhr: 50,
    solarLongitudeDeg: 45.5,
    inclinationDeg: 163.5,
    perihelionAu: 0.59,
    eccentricity: 0.967,
    sigmaNodeDeg: 1.6,
    streamColorHex: '#34d399',
  },
};

export interface MeteorStreamSimulation {
  id: MeteorStreamId;
  parentBody: string;
  name: { vi: string; en: string };
  radiantRaDeg: number;
  radiantDecDeg: number;
  vInfKmS: number;
  vGeoKmS: number;
  zhrPerHour: number;
  solarLongitudeDeg: number;
  nodeOffsetDeg: number;
  filamentDensity: number;
  streamColorHex: string;
  earthEncounterPoint: { x: number; y: number; z: number };
  orbitPoints: Array<{ x: number; y: number; z: number }>;
}

export function simulateMeteoroidStream(
  streamId: MeteorStreamId,
  nodeOffsetDeg = 0,
  filamentDensity = 1.0
): MeteorStreamSimulation {
  const spec = METEOR_STREAM_SPECS[streamId] ?? METEOR_STREAM_SPECS.perseids;
  const offset = clampNumber(nodeOffsetDeg, -5, 5, 0);
  const density = clampNumber(filamentDensity, 0.2, 5.0, 1.0);

  const rawRa = (spec.baseRadiantRaDeg + offset * 0.92 + 360) % 360;
  const radiantRaDeg = Number(rawRa.toFixed(2));
  const radiantDecDeg = Number(clampNumber(spec.baseRadiantDecDeg + offset * 0.24, -89.9, 89.9, 0).toFixed(2));

  const vGeoKmS = Number(Math.sqrt(spec.vInfKmS * spec.vInfKmS + 11.186 * 11.186).toFixed(2));
  const gaussian = Math.exp(-0.5 * Math.pow(offset / spec.sigmaNodeDeg, 2));
  const zhrPerHour = Number((spec.nominalPeakZhr * density * gaussian).toFixed(1));

  // Build 72-point 3D heliocentric orbital loop intersecting Earth's 1 AU orbit
  const semiMajor = spec.perihelionAu / Math.max(0.05, 1 - spec.eccentricity);
  const incRad = (spec.inclinationDeg * Math.PI) / 180;
  const nodeRad = (spec.solarLongitudeDeg * Math.PI) / 180;

  const cosNode = Math.cos(nodeRad);
  const sinNode = Math.sin(nodeRad);
  const cosInc = Math.cos(incRad);
  const sinInc = Math.sin(incRad);

  const orbitPoints: Array<{ x: number; y: number; z: number }> = [];
  const N = 72;
  for (let i = 0; i < N; i++) {
    const nu = (i / N) * Math.PI * 2;
    const rRaw = (semiMajor * (1 - spec.eccentricity * spec.eccentricity)) / (1 + spec.eccentricity * Math.cos(nu));
    // Visual compression so outer aphelion stays cleanly visible in 3D camera frame
    const rVis = Math.min(7.2, Math.sqrt(Math.max(0.1, rRaw)) * 2.2);
    const ox = rVis * Math.cos(nu);
    const oz = rVis * Math.sin(nu);

    const xInc = ox;
    const yInc = oz * sinInc;
    const zInc = oz * cosInc;

    orbitPoints.push({
      x: Number((xInc * cosNode - zInc * sinNode).toFixed(3)),
      y: Number(yInc.toFixed(3)),
      z: Number((xInc * sinNode + zInc * cosNode).toFixed(3)),
    });
  }

  const earthAngle = nodeRad;
  const earthEncounterPoint = {
    x: Number((2.2 * Math.cos(earthAngle)).toFixed(3)),
    y: 0,
    z: Number((2.2 * Math.sin(earthAngle)).toFixed(3)),
  };

  return {
    id: spec.id,
    parentBody: spec.parentBody,
    name: spec.name,
    radiantRaDeg,
    radiantDecDeg,
    vInfKmS: spec.vInfKmS,
    vGeoKmS,
    zhrPerHour,
    solarLongitudeDeg: Number((spec.solarLongitudeDeg + offset).toFixed(2)),
    nodeOffsetDeg: offset,
    filamentDensity: density,
    streamColorHex: spec.streamColorHex,
    earthEncounterPoint,
    orbitPoints,
  };
}

// ============================================================================
// 3. Bolide Atmospheric Entry (120 -> 0 km Ablation & Pancake Fragmentation ODE)
// ============================================================================

export type BolideComposition = 'stony' | 'iron' | 'carbonaceous';
export type BolidePresetId = 'chelyabinsk' | 'tunguska' | 'barringer_iron' | 'custom';

export interface BolideEntryParams {
  diameterM: number;
  velocityKmS: number;
  entryAngleDeg: number;
  composition: BolideComposition;
  observerRangeKm?: number;
}

export interface BolidePresetSpec extends BolideEntryParams {
  id: Exclude<BolidePresetId, 'custom'>;
  name: { vi: string; en: string };
  year: string;
}

export const BOLIDE_PRESETS: Record<Exclude<BolidePresetId, 'custom'>, BolidePresetSpec> = {
  chelyabinsk: {
    id: 'chelyabinsk',
    name: { vi: 'Chelyabinsk 2013 (Đá LL5)', en: 'Chelyabinsk 2013 (LL5 Stony)' },
    year: '2013',
    diameterM: 20,
    velocityKmS: 19,
    entryAngleDeg: 18,
    composition: 'stony',
    observerRangeKm: 25,
  },
  tunguska: {
    id: 'tunguska',
    name: { vi: 'Tunguska 1908 (Nổ tầng bình lưu)', en: 'Tunguska 1908 (Airburst)' },
    year: '1908',
    diameterM: 58,
    velocityKmS: 15,
    entryAngleDeg: 32,
    composition: 'stony',
    observerRangeKm: 18,
  },
  barringer_iron: {
    id: 'barringer_iron',
    name: { vi: 'Barringer Meteor Crater (Sắt)', en: 'Barringer Iron Impactor' },
    year: '~50 ka',
    diameterM: 50,
    velocityKmS: 12.8,
    entryAngleDeg: 45,
    composition: 'iron',
    observerRangeKm: 15,
  },
};

interface CompositionProperties {
  densityKgM3: number;
  strengthPa: number;
  ablationCoef: number;
  pancakeCoef: number;
  luminousEff: number;
  maxSpreadFactor: number;
}

const COMPOSITION_PROPS: Record<BolideComposition, CompositionProperties> = {
  stony: {
    densityKgM3: 3300,
    strengthPa: 1.28e6, // ~1.28 MPa (1.0 - 1.5 MPa)
    ablationCoef: 1.15e-8,
    pancakeCoef: 0.28,
    luminousEff: 0.045,
    maxSpreadFactor: 6.2,
  },
  iron: {
    densityKgM3: 7800,
    strengthPa: 2.6e7, // 26 MPa
    ablationCoef: 5.5e-9,
    pancakeCoef: 0.16,
    luminousEff: 0.025,
    maxSpreadFactor: 2.3,
  },
  carbonaceous: {
    densityKgM3: 1700,
    strengthPa: 3.6e5, // 0.36 MPa
    ablationCoef: 2.4e-8,
    pancakeCoef: 0.34,
    luminousEff: 0.032,
    maxSpreadFactor: 7.5,
  },
};

export interface BolideAltitudeSample {
  timeS: number;
  altitudeKm: number;
  velocityKmS: number;
  massFraction: number;
  radiusM: number;
  energyDepositionKtPerKm: number;
  visualMagnitudeMv: number;
  ramPressureMPa: number;
}

export interface BolideEntrySimulation {
  params: Required<BolideEntryParams>;
  initialEnergyKt: number;
  totalYieldKt: number;
  airburstAltitudeKm: number;
  groundImpact: boolean;
  peakMagnitudeMv: number;
  flashTimeS: number;
  acousticArrivalTimeS: number;
  acousticDelayS: number;
  peakOverpressurePa: number;
  windowBreakRadiusKm: number;
  samples: BolideAltitudeSample[];
}

function computeOverpressurePa(yieldKt: number, slantDistanceM: number): number {
  const wKgTnt = Math.max(1e3, yieldKt * 1e6);
  const z = Math.max(0.2, slantDistanceM / Math.cbrt(wKgTnt));
  const num = 808 * (1 + (z / 4.5) * (z / 4.5));
  const den =
    Math.sqrt(1 + (z / 0.048) * (z / 0.048)) *
    Math.sqrt(1 + (z / 0.32) * (z / 0.32)) *
    Math.sqrt(1 + (z / 1.35) * (z / 1.35));
  const freeAirBar = num / den;
  // ~1.6x Mach-stem ground reflection amplification
  return freeAirBar * 100000 * 1.6;
}

/**
 * Integrates 120 -> 0 km atmospheric ablation + Chyba-Thomas-Zahnle pancake fragmentation ODE.
 */
export function simulateBolideEntry(input: BolideEntryParams): BolideEntrySimulation {
  const diameterM = clampNumber(input.diameterM, 1, 200, 20);
  const velocityKmS = clampNumber(input.velocityKmS, 11, 72, 19);
  const entryAngleDeg = clampNumber(input.entryAngleDeg, 5, 90, 18);
  const composition: BolideComposition =
    input.composition === 'iron' || input.composition === 'carbonaceous' ? input.composition : 'stony';
  const observerRangeKm = clampNumber(input.observerRangeKm ?? 25, 1, 200, 25);

  const props = COMPOSITION_PROPS[composition];
  const r0 = diameterM * 0.5;
  const m0 = (4 / 3) * Math.PI * r0 * r0 * r0 * props.densityKgM3;
  const v0 = velocityKmS * 1000;
  const initialEnergyJ = 0.5 * m0 * v0 * v0;
  const initialEnergyKt = initialEnergyJ / 4.184e12;

  const sinTheta = Math.sin((entryAngleDeg * Math.PI) / 180);
  const scaleHeightM = 7200;
  const rhoSeaLevel = 1.225;
  const cd = 1.0;

  let h = 120_000;
  let v = v0;
  let m = m0;
  let r = r0;
  let drdt = 0;
  let t = 0;
  let broken = false;

  const dt = 0.025;
  let peakDepositionKtPerKm = 0;
  let airburstAltitudeKm = 0;
  let flashTimeS = 0;
  let peakOpticalPowerW = 1e6;
  let totalDepositedJ = 0;

  const samples: BolideAltitudeSample[] = [];
  let nextSampleKm = 120;

  const maxSteps = 20000;
  for (let step = 0; step < maxSteps && h > 0 && v > 150 && m > m0 * 1e-4; step++) {
    const rhoA = rhoSeaLevel * Math.exp(-h / scaleHeightM);
    const area = Math.PI * r * r;
    const ramPressure = rhoA * v * v;

    if (!broken && ramPressure >= props.strengthPa) {
      broken = true;
    }

    if (broken && r < r0 * props.maxSpreadFactor) {
      const d2r = (props.pancakeCoef * Math.max(0, ramPressure - props.strengthPa * 0.25)) / (props.densityKgM3 * r0);
      drdt += d2r * dt;
      r = Math.min(r0 * props.maxSpreadFactor, r + drdt * dt);
    }

    const dragForce = 0.5 * cd * rhoA * area * v * v;
    const dvdt = -dragForce / m;
    const dmdt = -0.5 * props.ablationCoef * rhoA * area * v * v * v;

    const eBefore = 0.5 * m * v * v;
    const dh = v * sinTheta * dt;

    v = Math.max(50, v + dvdt * dt);
    m = Math.max(0, m + dmdt * dt);
    h = Math.max(0, h - dh);
    t += dt;

    const eAfter = 0.5 * m * v * v;
    const dE = Math.max(0, eBefore - eAfter);
    totalDepositedJ += dE;

    const dhKm = Math.max(1e-5, dh / 1000);
    const depKtPerKm = dE / 4.184e12 / dhKm;
    const opticalPowerW = props.luminousEff * (dE / dt);

    if (depKtPerKm > peakDepositionKtPerKm) {
      peakDepositionKtPerKm = depKtPerKm;
      airburstAltitudeKm = h / 1000;
      flashTimeS = t;
    }
    if (opticalPowerW > peakOpticalPowerW) {
      peakOpticalPowerW = opticalPowerW;
    }

    if (h / 1000 <= nextSampleKm || h <= 0) {
      // Visual magnitude scaled to 100 km standard meteor distance (1.5e-8 W/m^2 = 0 mag)
      const fluxAt100km = Math.max(1e-12, opticalPowerW / (4 * Math.PI * 100_000 * 100_000));
      const mag = -2.5 * Math.log10(fluxAt100km / 2.5e-8);
      samples.push({
        timeS: Number(t.toFixed(2)),
        altitudeKm: Number((h / 1000).toFixed(2)),
        velocityKmS: Number((v / 1000).toFixed(2)),
        massFraction: Number((m / m0).toFixed(4)),
        radiusM: Number(r.toFixed(2)),
        energyDepositionKtPerKm: Number(depKtPerKm.toFixed(2)),
        visualMagnitudeMv: Number(clampNumber(mag, -32, 10, 0).toFixed(2)),
        ramPressureMPa: Number((ramPressure / 1e6).toFixed(3)),
      });
      nextSampleKm -= 2;
    }
  }

  const remainingEnergyKt = (0.5 * m * v * v) / 4.184e12;
  const groundImpact = h <= 10 && remainingEnergyKt > initialEnergyKt * 0.08;
  if (groundImpact && airburstAltitudeKm < 5) {
    airburstAltitudeKm = 0;
  }

  const totalYieldKt = Number(Math.max(totalDepositedJ / 4.184e12, initialEnergyKt * (groundImpact ? 1.0 : 0.7)).toFixed(1));
  const peakFlux100km = Math.max(1e-10, peakOpticalPowerW / (4 * Math.PI * 100_000 * 100_000));
  const peakMagnitudeMv = Number(clampNumber(-2.5 * Math.log10(peakFlux100km / 2.5e-8), -32, 5, -18).toFixed(2));

  // Acoustic propagation from airburst (or ground impact) to observer at observerRangeKm
  const burstAltM = airburstAltitudeKm * 1000;
  const slantM = Math.hypot(burstAltM, observerRangeKm * 1000);
  const soundSpeedMs = 315;
  const acousticDelayS = Number((slantM / soundSpeedMs).toFixed(1));
  const acousticArrivalTimeS = Number((flashTimeS + acousticDelayS).toFixed(1));

  const peakOverpressurePa = Number(computeOverpressurePa(totalYieldKt, slantM).toFixed(1));

  // Binary search ground radius where window overpressure drops to 500 Pa
  let lo = 0;
  let hi = 400;
  for (let i = 0; i < 24; i++) {
    const mid = 0.5 * (lo + hi);
    const p = computeOverpressurePa(totalYieldKt, Math.hypot(burstAltM, mid * 1000));
    if (p >= 500) lo = mid;
    else hi = mid;
  }
  const windowBreakRadiusKm = Number(lo.toFixed(1));

  return {
    params: {
      diameterM,
      velocityKmS,
      entryAngleDeg,
      composition,
      observerRangeKm,
    },
    initialEnergyKt: Number(initialEnergyKt.toFixed(1)),
    totalYieldKt,
    airburstAltitudeKm: Number(airburstAltitudeKm.toFixed(2)),
    groundImpact,
    peakMagnitudeMv,
    flashTimeS: Number(flashTimeS.toFixed(2)),
    acousticArrivalTimeS,
    acousticDelayS,
    peakOverpressurePa,
    windowBreakRadiusKm,
    samples,
  };
}
