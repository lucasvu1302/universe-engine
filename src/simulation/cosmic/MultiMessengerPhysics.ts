/* ============================================================================
 * Waves 58-59: Multi-Messenger Astrophysics Engine
 *   1. EHT VLBI 9-Station Array & 64x64 CLEAN Aperture Synthesis
 *   2. Gravitational-Wave Sky Triangulation (LIGO/Virgo/KAGRA/LISA)
 *   3. IceCube South Pole Neutrino Observatory (5,160 DOMs / 86 Strings)
 *
 * INV3: Zero module-level Three.js Vector3/Matrix4/Color allocations.
 * U1:   Keeps EHT_STATIONS & evaluateEhtVlbi in AdvancedAstrophysicsEngine untouched.
 * ========================================================================== */

export type MultiMessengerSubMode =
  | 'eht_vlbi'
  | 'gw_sky_triangulation'
  | 'icecube_neutrino';

export type MultiMessengerModeInput = MultiMessengerSubMode | 'eht_vlbi_synthesis';

export function normalizeMultiMessengerSubMode(
  mode: string | null | undefined
): MultiMessengerSubMode {
  if (mode === 'gw_sky_triangulation') return 'gw_sky_triangulation';
  if (mode === 'icecube_neutrino') return 'icecube_neutrino';
  return 'eht_vlbi';
}

/* ----------------------------------------------------------------------------
 * 1. EHT VLBI 9-Station Array (with Kitt Peak 12m 'KP')
 * -------------------------------------------------------------------------- */

export type MultiMessengerEhtStationId =
  | 'ALMA'
  | 'SPT'
  | 'LMT'
  | 'SMT'
  | 'JCMT'
  | 'IRAM'
  | 'NOEMA'
  | 'GLT'
  | 'KP';

export type MultiMessengerEhtTargetId = 'M87*' | 'Sgr A*';

export interface MultiMessengerEhtStation {
  id: MultiMessengerEhtStationId;
  name: string;
  location: string;
  latDeg: number;
  lonDeg: number;
  diameterM: number;
  sefdJy: number;
}

export const MULTI_MESSENGER_EHT_STATIONS: ReadonlyArray<MultiMessengerEhtStation> = [
  {
    id: 'ALMA',
    name: 'ALMA',
    location: 'Atacama, Chile',
    latDeg: -23.029,
    lonDeg: -67.755,
    diameterM: 73,
    sefdJy: 74,
  },
  {
    id: 'SPT',
    name: 'South Pole Telescope',
    location: 'Antarctica',
    latDeg: -89.99,
    lonDeg: 0.0,
    diameterM: 10,
    sefdJy: 9000,
  },
  {
    id: 'LMT',
    name: 'Large Millimeter Telescope',
    location: 'Puebla, Mexico',
    latDeg: 18.985,
    lonDeg: -97.315,
    diameterM: 50,
    sefdJy: 450,
  },
  {
    id: 'SMT',
    name: 'Submillimeter Telescope',
    location: 'Mt. Graham, Arizona',
    latDeg: 32.702,
    lonDeg: -109.891,
    diameterM: 10,
    sefdJy: 11900,
  },
  {
    id: 'JCMT',
    name: 'JCMT / SMA',
    location: 'Maunakea, Hawaii',
    latDeg: 19.823,
    lonDeg: -155.477,
    diameterM: 15,
    sefdJy: 4700,
  },
  {
    id: 'IRAM',
    name: 'IRAM 30m',
    location: 'Pico Veleta, Spain',
    latDeg: 37.066,
    lonDeg: -3.393,
    diameterM: 30,
    sefdJy: 1900,
  },
  {
    id: 'NOEMA',
    name: 'NOEMA',
    location: 'Plateau de Bure, France',
    latDeg: 44.634,
    lonDeg: 5.908,
    diameterM: 52,
    sefdJy: 700,
  },
  {
    id: 'GLT',
    name: 'Greenland Telescope',
    location: 'Pituffik, Greenland',
    latDeg: 76.535,
    lonDeg: -68.686,
    diameterM: 12,
    sefdJy: 5000,
  },
  {
    id: 'KP',
    name: 'Kitt Peak 12m',
    location: 'Kitt Peak, Arizona',
    latDeg: 31.953,
    lonDeg: -111.615,
    diameterM: 12,
    sefdJy: 10500,
  },
];

const STATION_BY_ID = new Map<MultiMessengerEhtStationId, MultiMessengerEhtStation>(
  MULTI_MESSENGER_EHT_STATIONS.map((s) => [s.id, s])
);

export interface EhtUvSample {
  uGlam: number;
  vGlam: number;
  weight: number;
  stationA: MultiMessengerEhtStationId;
  stationB: MultiMessengerEhtStationId;
}

export interface EhtEvpaTick {
  col: number;
  row: number;
  angleRad: number;
  polFrac: number;
  intensity: number;
}

export interface EhtBaselinePair {
  a: MultiMessengerEhtStationId;
  b: MultiMessengerEhtStationId;
  lengthKm: number;
}

export interface EhtVlbiSynthesisInput {
  targetId: MultiMessengerEhtTargetId;
  activeStations: ReadonlyArray<MultiMessengerEhtStationId | string>;
  trackHours?: number;
  freqGhz?: number;
  useClean?: boolean;
}

export interface EhtVlbiSynthesisResult {
  targetId: MultiMessengerEhtTargetId;
  activeStations: MultiMessengerEhtStationId[];
  activeStationCount: number;
  baselineCount: number;
  hasValidInterferometry: boolean;
  insufficientBaselineReason: string | null;
  trackHours: number;
  freqGhz: number;
  useClean: boolean;
  maxBaselineKm: number;
  angularResolutionUas: number;
  northSouthResolutionUas: number;
  eastWestResolutionUas: number;
  uvCoverageScore: number;
  gridSize: 64;
  dirtyImage: Float32Array;
  cleanImage: Float32Array;
  peakBrightness: number;
  ringContrastRatio: number;
  uvSamples: EhtUvSample[];
  evpaTicks: EhtEvpaTick[];
  baselinePairs: EhtBaselinePair[];
}

const EHT_GRID_SIZE = 64;
const EHT_PIXEL_COUNT = EHT_GRID_SIZE * EHT_GRID_SIZE;
const EARTH_RADIUS_KM = 6371;
const EHT_FOV_UAS = 160; // 160 uas across 64 pixels -> 2.5 uas/pixel
const EHT_PIXEL_UAS = EHT_FOV_UAS / EHT_GRID_SIZE;
const EHT_DU_GLAM = 206264.806 / (EHT_FOV_UAS * 1e-6) / 1e9; // ~1.289 Glambda per Fourier bin

function clampNum(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

/** In-place radix-2 Cooley-Tukey 1D FFT for N = 64. */
function fft1d(re: Float32Array, im: Float32Array, n: number, inverse: boolean): void {
  // Bit-reversal permutation
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      const tr = re[i];
      const ti = im[i];
      re[i] = re[j];
      im[i] = im[j];
      re[j] = tr;
      im[j] = ti;
    }
    let m = n >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  const sign = inverse ? 1 : -1;
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const step = (sign * 2 * Math.PI) / size;
    const wStepRe = Math.cos(step);
    const wStepIm = Math.sin(step);

    for (let start = 0; start < n; start += size) {
      let wRe = 1;
      let wIm = 0;
      for (let k = 0; k < half; k++) {
        const evenIdx = start + k;
        const oddIdx = evenIdx + half;
        const tRe = wRe * re[oddIdx] - wIm * im[oddIdx];
        const tIm = wRe * im[oddIdx] + wIm * re[oddIdx];

        re[oddIdx] = re[evenIdx] - tRe;
        im[oddIdx] = im[evenIdx] - tIm;
        re[evenIdx] += tRe;
        im[evenIdx] += tIm;

        const nextWRe = wRe * wStepRe - wIm * wStepIm;
        wIm = wRe * wStepIm + wIm * wStepRe;
        wRe = nextWRe;
      }
    }
  }

  if (inverse) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      re[i] *= invN;
      im[i] *= invN;
    }
  }
}

/** Swaps quadrants so (0,0) shifts between array corner and (N/2, N/2). */
function fftShift2d(buf: Float32Array, size: number): void {
  const half = size >> 1;
  for (let y = 0; y < half; y++) {
    for (let x = 0; x < half; x++) {
      const i1 = y * size + x;
      const i2 = (y + half) * size + (x + half);
      const tmp1 = buf[i1];
      buf[i1] = buf[i2];
      buf[i2] = tmp1;

      const i3 = y * size + (x + half);
      const i4 = (y + half) * size + x;
      const tmp2 = buf[i3];
      buf[i3] = buf[i4];
      buf[i4] = tmp2;
    }
  }
}

/** Centered 2D FFT (DC at center (N/2, N/2)). */
function fft2dCentered(
  re: Float32Array,
  im: Float32Array,
  size: number,
  inverse: boolean
): void {
  const rowRe = new Float32Array(size);
  const rowIm = new Float32Array(size);

  fftShift2d(re, size);
  fftShift2d(im, size);

  for (let y = 0; y < size; y++) {
    const offset = y * size;
    for (let x = 0; x < size; x++) {
      rowRe[x] = re[offset + x];
      rowIm[x] = im[offset + x];
    }
    fft1d(rowRe, rowIm, size, inverse);
    for (let x = 0; x < size; x++) {
      re[offset + x] = rowRe[x];
      im[offset + x] = rowIm[x];
    }
  }

  for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
      const idx = y * size + x;
      rowRe[y] = re[idx];
      rowIm[y] = im[idx];
    }
    fft1d(rowRe, rowIm, size, inverse);
    for (let y = 0; y < size; y++) {
      const idx = y * size + x;
      re[idx] = rowRe[y];
      im[idx] = rowIm[y];
    }
  }

  fftShift2d(re, size);
  fftShift2d(im, size);
}

function buildTrueSkyModel(targetId: MultiMessengerEhtTargetId): Float32Array {
  const sky = new Float32Array(EHT_PIXEL_COUNT);
  const half = EHT_GRID_SIZE * 0.5;
  const ringRadiusPx = (targetId === 'M87*' ? 21.0 : 25.9) / EHT_PIXEL_UAS;
  const ringSigmaPx = 1.35;

  for (let row = 0; row < EHT_GRID_SIZE; row++) {
    const dy = row - half;
    for (let col = 0; col < EHT_GRID_SIZE; col++) {
      const dx = col - half;
      const r = Math.hypot(dx, dy);
      const theta = Math.atan2(dy, dx);

      const radial = Math.exp(-0.5 * ((r - ringRadiusPx) / ringSigmaPx) ** 2);
      const doppler =
        targetId === 'M87*'
          ? 0.62 + 0.58 * Math.max(0, Math.sin(theta + 0.35)) + 0.14 * Math.cos(2 * theta)
          : 0.68 + 0.36 * Math.cos(3 * theta - 0.7) + 0.24 * Math.sin(theta + 0.45);
      const shadowMask = r < ringRadiusPx * 0.66 ? 0.02 : 1.0;

      sky[row * EHT_GRID_SIZE + col] = radial * doppler * shadowMask;
    }
  }
  return sky;
}

/**
 * Computes live 2D Fourier (u,v)-coverage, dirty image, simplified Högbom CLEAN
 * deconvolution, and EVPA linear-polarization vectors for the 9-station EHT array.
 * Strictly refuses to synthesize a black-hole ring when < 2 stations are active.
 */
export function evaluateMultiMessengerEht(
  input: EhtVlbiSynthesisInput
): EhtVlbiSynthesisResult {
  const targetId: MultiMessengerEhtTargetId = input.targetId === 'Sgr A*' ? 'Sgr A*' : 'M87*';
  const trackHours = clampNum(input.trackHours ?? 8, 0, 12, 8);
  const freqGhz = clampNum(input.freqGhz ?? 230, 86, 345, 230);
  const useClean = input.useClean ?? true;

  // Deduplicate and preserve canonical station order
  const activeSet = new Set<MultiMessengerEhtStationId>();
  for (const rawId of input.activeStations) {
    const candidate = rawId as MultiMessengerEhtStationId;
    if (STATION_BY_ID.has(candidate)) {
      activeSet.add(candidate);
    }
  }
  const activeStations = MULTI_MESSENGER_EHT_STATIONS.filter((s) => activeSet.has(s.id)).map(
    (s) => s.id
  );

  // Critical R4.b guard: fewer than 2 dishes yields 0 baselines and NO synthetic image
  if (activeStations.length < 2) {
    return {
      targetId,
      activeStations,
      activeStationCount: activeStations.length,
      baselineCount: 0,
      hasValidInterferometry: false,
      insufficientBaselineReason:
        activeStations.length === 0
          ? 'Insufficient baselines: 0 VLBI dishes active. Enable at least 2 stations to form an interferometric baseline.'
          : `Insufficient baselines: only ${activeStations[0]} active. At least 2 VLBI dishes are required for fringe correlation.`,
      trackHours,
      freqGhz,
      useClean,
      maxBaselineKm: 0,
      angularResolutionUas: 0,
      northSouthResolutionUas: 0,
      eastWestResolutionUas: 0,
      uvCoverageScore: 0,
      gridSize: EHT_GRID_SIZE,
      dirtyImage: new Float32Array(EHT_PIXEL_COUNT),
      cleanImage: new Float32Array(EHT_PIXEL_COUNT),
      peakBrightness: 0,
      ringContrastRatio: 0,
      uvSamples: [],
      evpaTicks: [],
      baselinePairs: [],
    };
  }

  const decDeg = targetId === 'M87*' ? 12.39 : -29.01;
  const decRad = (decDeg * Math.PI) / 180;
  const wavelengthM = 0.299792458 / freqGhz;

  const ecef = activeStations.map((id) => {
    const st = STATION_BY_ID.get(id)!;
    const lat = (st.latDeg * Math.PI) / 180;
    const lon = (st.lonDeg * Math.PI) / 180;
    return {
      station: st,
      x: EARTH_RADIUS_KM * Math.cos(lat) * Math.cos(lon),
      y: EARTH_RADIUS_KM * Math.cos(lat) * Math.sin(lon),
      z: EARTH_RADIUS_KM * Math.sin(lat),
    };
  });

  const uvSamples: EhtUvSample[] = [];
  const baselinePairs: EhtBaselinePair[] = [];
  let maxBaselineKm = 0;
  let maxAbsUGlam = 0.2;
  let maxAbsVGlam = 0.2;

  const haSteps = trackHours === 0 ? 1 : Math.max(3, Math.round(trackHours * 2) + 1);

  for (let i = 0; i < ecef.length; i++) {
    for (let j = i + 1; j < ecef.length; j++) {
      const a = ecef[i];
      const b = ecef[j];
      const bx = b.x - a.x;
      const by = b.y - a.y;
      const bz = b.z - a.z;
      const lengthKm = Math.hypot(bx, by, bz);
      if (lengthKm > maxBaselineKm) maxBaselineKm = lengthKm;
      baselinePairs.push({
        a: a.station.id,
        b: b.station.id,
        lengthKm: Math.round(lengthKm),
      });

      // Weight inversely by geometric mean SEFD (normalized to ALMA-LMT reference)
      const pairWeight = clampNum(
        600 / Math.sqrt(a.station.sefdJy * b.station.sefdJy),
        0.08,
        1.5,
        0.35
      );

      for (let s = 0; s < haSteps; s++) {
        const frac = haSteps === 1 ? 0 : s / (haSteps - 1) - 0.5;
        const haRad = (frac * trackHours * Math.PI) / 12;
        const uKm = Math.sin(haRad) * bx + Math.cos(haRad) * by;
        const vKm =
          -Math.sin(decRad) * Math.cos(haRad) * bx +
          Math.sin(decRad) * Math.sin(haRad) * by +
          Math.cos(decRad) * bz;

        const uGlam = (uKm * 1000) / wavelengthM / 1e9;
        const vGlam = (vKm * 1000) / wavelengthM / 1e9;

        const absU = Math.abs(uGlam);
        const absV = Math.abs(vGlam);
        if (absU > maxAbsUGlam) maxAbsUGlam = absU;
        if (absV > maxAbsVGlam) maxAbsVGlam = absV;

        uvSamples.push({
          uGlam,
          vGlam,
          weight: pairWeight,
          stationA: a.station.id,
          stationB: b.station.id,
        });
        uvSamples.push({
          uGlam: -uGlam,
          vGlam: -vGlam,
          weight: pairWeight,
          stationA: b.station.id,
          stationB: a.station.id,
        });
      }
    }
  }

  const baselineCount = baselinePairs.length;
  const uasPerRad = 206264.806 * 1e6;
  const angularResolutionUas =
    (wavelengthM / Math.max(500, maxBaselineKm * 1000)) * uasPerRad;
  const eastWestResolutionUas = (1 / (maxAbsUGlam * 1e9)) * uasPerRad;
  const northSouthResolutionUas = (1 / (maxAbsVGlam * 1e9)) * uasPerRad;

  // Build 64x64 gridded (u,v) transfer weights W[ky, kx]
  const uvWeights = new Float32Array(EHT_PIXEL_COUNT);
  const center = EHT_GRID_SIZE >> 1;
  let filledUvCells = 0;

  for (let s = 0; s < uvSamples.length; s++) {
    const sample = uvSamples[s];
    const gx = center + sample.uGlam / EHT_DU_GLAM;
    const gy = center + sample.vGlam / EHT_DU_GLAM;
    const ix = Math.round(gx);
    const iy = Math.round(gy);
    for (let oy = -1; oy <= 1; oy++) {
      const py = iy + oy;
      if (py < 0 || py >= EHT_GRID_SIZE) continue;
      for (let ox = -1; ox <= 1; ox++) {
        const px = ix + ox;
        if (px < 0 || px >= EHT_GRID_SIZE) continue;
        const dist2 = (px - gx) ** 2 + (py - gy) ** 2;
        const kernel = Math.exp(-dist2 / 1.15);
        const idx = py * EHT_GRID_SIZE + px;
        if (uvWeights[idx] === 0) filledUvCells++;
        uvWeights[idx] += sample.weight * kernel;
      }
    }
  }

  let maxUvWeight = 1e-6;
  for (let i = 0; i < EHT_PIXEL_COUNT; i++) {
    if (uvWeights[i] > maxUvWeight) maxUvWeight = uvWeights[i];
  }
  for (let i = 0; i < EHT_PIXEL_COUNT; i++) {
    uvWeights[i] /= maxUvWeight;
  }
  // Zero-spacing total-flux anchor so dirty image preserves positive ring contrast without DC hole
  uvWeights[center * EHT_GRID_SIZE + center] = 0.85;

  // Coverage metric in [0, 1] combining filled UV cells + directional N-S / E-W span
  const spanScore = clampNum(
    (Math.min(maxAbsUGlam, 9.5) / 9.5) * 0.5 + (Math.min(maxAbsVGlam, 9.5) / 9.5) * 0.5,
    0,
    1,
    0.2
  );
  const densityScore = clampNum(filledUvCells / 360, 0, 1, 0.2);
  const uvCoverageScore = Number((0.55 * spanScore + 0.45 * densityScore).toFixed(3));

  // Forward FFT of sky model -> multiply by UV weights -> IFFT -> dirty image
  const sky = buildTrueSkyModel(targetId);
  const visRe = new Float32Array(sky);
  const visIm = new Float32Array(EHT_PIXEL_COUNT);
  fft2dCentered(visRe, visIm, EHT_GRID_SIZE, false);

  for (let i = 0; i < EHT_PIXEL_COUNT; i++) {
    const w = uvWeights[i];
    visRe[i] *= w;
    visIm[i] *= w;
  }
  fft2dCentered(visRe, visIm, EHT_GRID_SIZE, true);

  const dirtyImage = new Float32Array(EHT_PIXEL_COUNT);
  let dirtyMax = 1e-6;
  for (let i = 0; i < EHT_PIXEL_COUNT; i++) {
    const val = Math.max(0, visRe[i]);
    dirtyImage[i] = val;
    if (val > dirtyMax) dirtyMax = val;
  }
  for (let i = 0; i < EHT_PIXEL_COUNT; i++) {
    dirtyImage[i] /= dirtyMax;
  }

  // Dirty beam = IFFT(uvWeights)
  const beamRe = new Float32Array(uvWeights);
  const beamIm = new Float32Array(EHT_PIXEL_COUNT);
  fft2dCentered(beamRe, beamIm, EHT_GRID_SIZE, true);
  const beamCenterVal = Math.max(1e-6, beamRe[center * EHT_GRID_SIZE + center]);
  const dirtyBeam = new Float32Array(EHT_PIXEL_COUNT);
  for (let i = 0; i < EHT_PIXEL_COUNT; i++) {
    dirtyBeam[i] = beamRe[i] / beamCenterVal;
  }

  // Simplified Högbom CLEAN deconvolution + elliptical restoring beam
  let cleanImage: Float32Array;
  if (!useClean) {
    cleanImage = new Float32Array(dirtyImage);
  } else {
    const residual = new Float32Array(dirtyImage);
    const components = new Float32Array(EHT_PIXEL_COUNT);
    const gain = 0.22;
    const maxIter = 240;
    const stopThreshold = 0.05;

    for (let iter = 0; iter < maxIter; iter++) {
      let bestIdx = -1;
      let bestVal = stopThreshold;
      for (let row = 8; row < EHT_GRID_SIZE - 8; row++) {
        const rowOff = row * EHT_GRID_SIZE;
        for (let col = 8; col < EHT_GRID_SIZE - 8; col++) {
          const val = residual[rowOff + col];
          if (val > bestVal) {
            bestVal = val;
            bestIdx = rowOff + col;
          }
        }
      }
      if (bestIdx < 0) break;

      const py = Math.floor(bestIdx / EHT_GRID_SIZE);
      const px = bestIdx % EHT_GRID_SIZE;
      const step = gain * bestVal;
      components[bestIdx] += step;

      for (let ry = 0; ry < EHT_GRID_SIZE; ry++) {
        const by = ry - py + center;
        if (by < 0 || by >= EHT_GRID_SIZE) continue;
        const rOff = ry * EHT_GRID_SIZE;
        const bOff = by * EHT_GRID_SIZE;
        for (let rx = 0; rx < EHT_GRID_SIZE; rx++) {
          const bx = rx - px + center;
          if (bx < 0 || bx >= EHT_GRID_SIZE) continue;
          residual[rOff + rx] -= step * dirtyBeam[bOff + bx];
        }
      }
    }

    // Elliptical Gaussian restoring beam matched to (eastWestResolutionUas, northSouthResolutionUas)
    const sigmaX = clampNum((eastWestResolutionUas * 0.65) / EHT_PIXEL_UAS / 2.355, 1.1, 5.0, 1.8);
    const sigmaY = clampNum((northSouthResolutionUas * 0.65) / EHT_PIXEL_UAS / 2.355, 1.1, 7.0, 1.8);
    const radX = Math.ceil(sigmaX * 3);
    const radY = Math.ceil(sigmaY * 3);

    cleanImage = new Float32Array(EHT_PIXEL_COUNT);
    for (let py = 0; py < EHT_GRID_SIZE; py++) {
      for (let px = 0; px < EHT_GRID_SIZE; px++) {
        const cVal = components[py * EHT_GRID_SIZE + px];
        if (cVal <= 0) continue;
        for (let oy = -radY; oy <= radY; oy++) {
          const ry = py + oy;
          if (ry < 0 || ry >= EHT_GRID_SIZE) continue;
          for (let ox = -radX; ox <= radX; ox++) {
            const rx = px + ox;
            if (rx < 0 || rx >= EHT_GRID_SIZE) continue;
            const g = Math.exp(-0.5 * ((ox / sigmaX) ** 2 + (oy / sigmaY) ** 2));
            cleanImage[ry * EHT_GRID_SIZE + rx] += cVal * g;
          }
        }
      }
    }

    let cleanMax = 1e-6;
    for (let i = 0; i < EHT_PIXEL_COUNT; i++) {
      cleanImage[i] = Math.max(0, cleanImage[i] + Math.max(0, residual[i]) * 0.28);
      if (cleanImage[i] > cleanMax) cleanMax = cleanImage[i];
    }
    for (let i = 0; i < EHT_PIXEL_COUNT; i++) {
      cleanImage[i] /= cleanMax;
    }
  }

  let peakBrightness = 0;
  let ringSum = 0;
  let ringCount = 0;
  let shadowSum = 0;
  let shadowCount = 0;
  const ringRadiusPx = (targetId === 'M87*' ? 21.0 : 25.9) / EHT_PIXEL_UAS;

  for (let row = 0; row < EHT_GRID_SIZE; row++) {
    const dy = row - center;
    for (let col = 0; col < EHT_GRID_SIZE; col++) {
      const dx = col - center;
      const val = cleanImage[row * EHT_GRID_SIZE + col];
      if (val > peakBrightness) peakBrightness = val;
      const r = Math.hypot(dx, dy);
      if (Math.abs(r - ringRadiusPx) <= 1.6) {
        ringSum += val;
        ringCount++;
      } else if (r <= ringRadiusPx * 0.52) {
        shadowSum += val;
        shadowCount++;
      }
    }
  }

  const meanRing = ringCount > 0 ? ringSum / ringCount : 0;
  const meanShadow = shadowCount > 0 ? Math.max(0.03, shadowSum / shadowCount) : 0.03;
  const ringContrastRatio = Number((meanRing / meanShadow).toFixed(2));

  // EVPA linear polarization ticks around the photon ring
  const evpaTicks: EhtEvpaTick[] = [];
  const tickCount = 20;
  for (let k = 0; k < tickCount; k++) {
    const theta = (k / tickCount) * Math.PI * 2;
    const col = Math.round(center + Math.cos(theta) * ringRadiusPx);
    const row = Math.round(center + Math.sin(theta) * ringRadiusPx);
    if (col < 1 || col >= EHT_GRID_SIZE - 1 || row < 1 || row >= EHT_GRID_SIZE - 1) continue;
    const intensity = cleanImage[row * EHT_GRID_SIZE + col];
    if (intensity < peakBrightness * 0.18) continue;
    const pitchAngle = targetId === 'M87*' ? 0.44 : -0.38;
    evpaTicks.push({
      col,
      row,
      angleRad: theta + Math.PI * 0.5 + pitchAngle,
      polFrac: Number((0.09 + 0.14 * intensity).toFixed(3)),
      intensity: Number(intensity.toFixed(3)),
    });
  }

  return {
    targetId,
    activeStations,
    activeStationCount: activeStations.length,
    baselineCount,
    hasValidInterferometry: true,
    insufficientBaselineReason: null,
    trackHours,
    freqGhz,
    useClean,
    maxBaselineKm: Math.round(maxBaselineKm),
    angularResolutionUas: Number(angularResolutionUas.toFixed(1)),
    northSouthResolutionUas: Number(northSouthResolutionUas.toFixed(1)),
    eastWestResolutionUas: Number(eastWestResolutionUas.toFixed(1)),
    uvCoverageScore,
    gridSize: EHT_GRID_SIZE,
    dirtyImage,
    cleanImage,
    peakBrightness: Number(peakBrightness.toFixed(3)),
    ringContrastRatio,
    uvSamples,
    evpaTicks,
    baselinePairs,
  };
}

/* ----------------------------------------------------------------------------
 * 2. Gravitational-Wave Sky Triangulation (LIGO / Virgo / KAGRA / LISA)
 * -------------------------------------------------------------------------- */

export type GwDetectorId = 'LIGO_H' | 'LIGO_L' | 'VIRGO' | 'KAGRA' | 'LISA';
export type GwEventPresetId = 'GW170817' | 'GW150914' | 'GW190521' | 'LISA_SMBH';

export interface GwDetectorSpec {
  id: GwDetectorId;
  name: string;
  location: string;
  latDeg: number;
  lonDeg: number;
  armLengthKm: number;
  isSpaceBased: boolean;
}

export const GW_DETECTORS: ReadonlyArray<GwDetectorSpec> = [
  {
    id: 'LIGO_H',
    name: 'LIGO Hanford',
    location: 'Washington, USA',
    latDeg: 46.455,
    lonDeg: -119.408,
    armLengthKm: 4.0,
    isSpaceBased: false,
  },
  {
    id: 'LIGO_L',
    name: 'LIGO Livingston',
    location: 'Louisiana, USA',
    latDeg: 30.563,
    lonDeg: -90.774,
    armLengthKm: 4.0,
    isSpaceBased: false,
  },
  {
    id: 'VIRGO',
    name: 'Virgo',
    location: 'Cascina, Italy',
    latDeg: 43.631,
    lonDeg: 10.504,
    armLengthKm: 3.0,
    isSpaceBased: false,
  },
  {
    id: 'KAGRA',
    name: 'KAGRA',
    location: 'Kamioka, Japan',
    latDeg: 36.412,
    lonDeg: 137.306,
    armLengthKm: 3.0,
    isSpaceBased: false,
  },
  {
    id: 'LISA',
    name: 'LISA Constellation',
    location: 'Heliocentric 1 AU Trail',
    latDeg: 0.0,
    lonDeg: 0.0,
    armLengthKm: 2_500_000,
    isSpaceBased: true,
  },
];

const GW_DETECTOR_BY_ID = new Map<GwDetectorId, GwDetectorSpec>(
  GW_DETECTORS.map((d) => [d.id, d])
);

export interface GwEventPreset {
  id: GwEventPresetId;
  name: string;
  typeVi: string;
  typeEn: string;
  raDeg: number;
  decDeg: number;
  distanceMpc: number;
  totalMassSolar: number;
  baseThreeDetectorAreaDeg2: number;
  counterpartGalaxy: string | null;
  counterpartType: string | null;
  snrNominal: number;
}

export const GW_EVENT_PRESETS: ReadonlyArray<GwEventPreset> = [
  {
    id: 'GW170817',
    name: 'GW170817 (BNS)',
    typeVi: 'Sáp nhập sao neutron đôi',
    typeEn: 'Binary Neutron Star Merger',
    raDeg: 197.45,
    decDeg: -23.38,
    distanceMpc: 40,
    totalMassSolar: 2.74,
    baseThreeDetectorAreaDeg2: 28,
    counterpartGalaxy: 'NGC 4993',
    counterpartType: 'Kilonova AT2017gfo + GRB 170817A',
    snrNominal: 32.4,
  },
  {
    id: 'GW150914',
    name: 'GW150914 (BBH)',
    typeVi: 'Sáp nhập lỗ đen đôi đầu tiên',
    typeEn: 'First Binary Black Hole Merger',
    raDeg: 112.5,
    decDeg: -68.2,
    distanceMpc: 410,
    totalMassSolar: 65.0,
    baseThreeDetectorAreaDeg2: 185,
    counterpartGalaxy: null,
    counterpartType: null,
    snrNominal: 24.0,
  },
  {
    id: 'GW190521',
    name: 'GW190521 (IMBH)',
    typeVi: 'Lỗ đen khối lượng trung bình 142 M☉',
    typeEn: '142 M☉ Intermediate-Mass BH Merger',
    raDeg: 192.0,
    decDeg: 34.8,
    distanceMpc: 5300,
    totalMassSolar: 150.0,
    baseThreeDetectorAreaDeg2: 220,
    counterpartGalaxy: 'AGN ZTF19abanrhr (candidate)',
    counterpartType: 'Possible AGN Flare',
    snrNominal: 14.5,
  },
  {
    id: 'LISA_SMBH',
    name: 'LISA SMBH (10⁶ M☉)',
    typeVi: 'Sáp nhập lỗ đen siêu khối lượng mHz',
    typeEn: 'Supermassive Black Hole Merger (mHz)',
    raDeg: 248.2,
    decDeg: 18.4,
    distanceMpc: 12000,
    totalMassSolar: 2_400_000,
    baseThreeDetectorAreaDeg2: 12,
    counterpartGalaxy: 'z ≈ 1.6 Quasar Host',
    counterpartType: 'X-ray / Optical Precursor',
    snrNominal: 420.0,
  },
];

const GW_EVENT_BY_ID = new Map<GwEventPresetId, GwEventPreset>(
  GW_EVENT_PRESETS.map((e) => [e.id, e])
);

export interface GwToaPair {
  detectorA: GwDetectorId;
  detectorB: GwDetectorId;
  baselineKm: number;
  deltaTimeMs: number;
}

export interface GwTriangulationResult {
  event: GwEventPreset;
  activeDetectors: GwDetectorId[];
  groundDetectorCount: number;
  hasLisa: boolean;
  isLocalized: boolean;
  skyAreaDeg2: number;
  angularRadiusDeg: number;
  toaPairs: GwToaPair[];
  counterpartGalaxy: string | null;
  counterpartType: string | null;
  distanceMpc: number;
  hasEmCounterpart: boolean;
  emMatchConfidence: number;
}

export function evaluateGwTriangulation(
  activeDetectorsInput: ReadonlyArray<GwDetectorId | string>,
  eventId: GwEventPresetId
): GwTriangulationResult {
  const event = GW_EVENT_BY_ID.get(eventId) ?? GW_EVENT_PRESETS[0];

  const activeSet = new Set<GwDetectorId>();
  for (const raw of activeDetectorsInput) {
    const id = raw as GwDetectorId;
    if (GW_DETECTOR_BY_ID.has(id)) {
      activeSet.add(id);
    }
  }
  const activeDetectors = GW_DETECTORS.filter((d) => activeSet.has(d.id)).map((d) => d.id);
  const groundDetectors = activeDetectors.filter((id) => id !== 'LISA');
  const groundDetectorCount = groundDetectors.length;
  const hasLisa = activeSet.has('LISA');

  // Target sky unit vector
  const raRad = (event.raDeg * Math.PI) / 180;
  const decRad = (event.decDeg * Math.PI) / 180;
  const nx = Math.cos(decRad) * Math.cos(raRad);
  const ny = Math.cos(decRad) * Math.sin(raRad);
  const nz = Math.sin(decRad);

  const groundCoords = groundDetectors.map((id) => {
    const d = GW_DETECTOR_BY_ID.get(id)!;
    const lat = (d.latDeg * Math.PI) / 180;
    const lon = (d.lonDeg * Math.PI) / 180;
    return {
      id,
      x: EARTH_RADIUS_KM * Math.cos(lat) * Math.cos(lon),
      y: EARTH_RADIUS_KM * Math.cos(lat) * Math.sin(lon),
      z: EARTH_RADIUS_KM * Math.sin(lat),
    };
  });

  const toaPairs: GwToaPair[] = [];
  const cKmPerMs = 299.792458; // km per millisecond

  for (let i = 0; i < groundCoords.length; i++) {
    for (let j = i + 1; j < groundCoords.length; j++) {
      const a = groundCoords[i];
      const b = groundCoords[j];
      const bx = b.x - a.x;
      const by = b.y - a.y;
      const bz = b.z - a.z;
      const baselineKm = Math.hypot(bx, by, bz);
      const deltaTimeMs = (bx * nx + by * ny + bz * nz) / cKmPerMs;
      toaPairs.push({
        detectorA: a.id,
        detectorB: b.id,
        baselineKm: Math.round(baselineKm),
        deltaTimeMs: Number(deltaTimeMs.toFixed(2)),
      });
    }
  }

  let isLocalized = false;
  let skyAreaDeg2 = 41253;

  if (event.id === 'LISA_SMBH' && hasLisa) {
    isLocalized = true;
    skyAreaDeg2 = Number((0.45 / (1 + groundDetectorCount * 0.15)).toFixed(2));
  } else if (groundDetectorCount >= 2) {
    isLocalized = true;
    const base3 = event.baseThreeDetectorAreaDeg2;
    if (groundDetectorCount === 2) {
      // Single timing ring around baseline axis
      skyAreaDeg2 = Math.round(base3 * 24);
    } else if (groundDetectorCount === 3) {
      // Two-ring intersection + antenna response
      skyAreaDeg2 = Math.round(base3);
    } else {
      // 4 ground detectors (LIGO H + L + Virgo + KAGRA) -> tight single patch
      skyAreaDeg2 = Number((base3 * 0.36).toFixed(1));
    }
  } else if (groundDetectorCount === 1) {
    skyAreaDeg2 = 20626;
  }

  const angularRadiusDeg = Number(Math.sqrt(skyAreaDeg2 / Math.PI).toFixed(2));
  const hasEmCounterpart = Boolean(
    event.counterpartGalaxy &&
      isLocalized &&
      (event.id === 'GW170817' ? groundDetectorCount >= 2 : true)
  );
  const emMatchConfidence = hasEmCounterpart
    ? Number(clampNum(1 - skyAreaDeg2 / 1400, 0.25, 0.99, 0.85).toFixed(2))
    : 0;

  return {
    event,
    activeDetectors,
    groundDetectorCount,
    hasLisa,
    isLocalized,
    skyAreaDeg2,
    angularRadiusDeg,
    toaPairs,
    counterpartGalaxy: event.counterpartGalaxy,
    counterpartType: event.counterpartType,
    distanceMpc: event.distanceMpc,
    hasEmCounterpart,
    emMatchConfidence,
  };
}

/* ----------------------------------------------------------------------------
 * 3. IceCube South Pole Neutrino Observatory (5,160 DOMs / 86 Strings)
 * -------------------------------------------------------------------------- */

export const ICECUBE_STRING_COUNT = 86;
export const ICECUBE_DOMS_PER_STRING = 60;
export const ICECUBE_TOTAL_DOMS = ICECUBE_STRING_COUNT * ICECUBE_DOMS_PER_STRING; // 5,160

export type IceCubeTopology = 'muon_track' | 'cascade';
export type IceCubePresetId =
  | 'TXS_0506_056'
  | 'NGC_1068'
  | 'CASCADE_PEV'
  | 'ATMOSPHERIC_MUON';

export interface IceCubePreset {
  id: IceCubePresetId;
  sourceName: string;
  topology: IceCubeTopology;
  energyTev: number;
  zenithDeg: number;
  azimuthDeg: number;
  raDeg: number;
  decDeg: number;
  descVi: string;
  descEn: string;
}

export const ICECUBE_PRESETS: ReadonlyArray<IceCubePreset> = [
  {
    id: 'TXS_0506_056',
    sourceName: 'TXS 0506+056 (Blazar)',
    topology: 'muon_track',
    energyTev: 290,
    zenithDeg: 38,
    azimuthDeg: 112,
    raDeg: 77.36,
    decDeg: 5.69,
    descVi: 'Vệt muon xuyên qua băng từ chuẩn tinh TXS 0506+056 (IceCube-170922A)',
    descEn: 'Relativistic muon track from blazar TXS 0506+056 (IceCube-170922A)',
  },
  {
    id: 'NGC_1068',
    sourceName: 'NGC 1068 (Seyfert II)',
    topology: 'muon_track',
    energyTev: 35,
    zenithDeg: 54,
    azimuthDeg: 215,
    raDeg: 40.67,
    decDeg: -0.01,
    descVi: 'Nguồn neutrino thiên văn liên tục từ nhân hoạt động NGC 1068',
    descEn: 'Steady astrophysical neutrino point source in active galaxy NGC 1068',
  },
  {
    id: 'CASCADE_PEV',
    sourceName: 'Ernie / Bert Cascade (PeV)',
    topology: 'cascade',
    energyTev: 1200,
    zenithDeg: 62,
    azimuthDeg: 48,
    raDeg: 281.0,
    decDeg: -14.2,
    descVi: 'Mưa hạt cầu năng lượng > 1 PeV giải phóng ánh sáng Cherenkov đẳng hướng',
    descEn: 'Spherical > 1 PeV particle shower depositing Cherenkov light inside detector',
  },
  {
    id: 'ATMOSPHERIC_MUON',
    sourceName: 'Atmospheric Muon Background',
    topology: 'muon_track',
    energyTev: 8,
    zenithDeg: 19,
    azimuthDeg: 300,
    raDeg: 15.0,
    decDeg: -71.0,
    descVi: 'Muon khí quyển đi xuống từ va chạm tia vũ trụ trên tầng bình lưu Nam Cực',
    descEn: 'Down-going atmospheric muon from cosmic-ray air shower over South Pole',
  },
];

const ICECUBE_PRESET_BY_ID = new Map<IceCubePresetId, IceCubePreset>(
  ICECUBE_PRESETS.map((p) => [p.id, p])
);

let cachedIceCubeLattice: Float32Array | null = null;

/**
 * Generates exact 5,160 DOM 3D coordinates (86 strings x 60 DOMs) in scene space
 * (centered at origin, radius ~4.2 units, depth span [-3.5, +3.5]).
 */
export function generateIceCubeDomLattice(): Float32Array {
  if (cachedIceCubeLattice) return cachedIceCubeLattice;

  const stringCoords: Array<[number, number]> = [];
  const spacing = 0.85; // ~125m scaled to scene units

  // 78 main hexagonal IceCube strings inside radius ~4.35
  const outerCandidates: Array<{ x: number; z: number; r2: number }> = [];
  for (let row = -5; row <= 5; row++) {
    for (let col = -5; col <= 5; col++) {
      const x = (col + (row % 2 !== 0 ? 0.5 : 0)) * spacing;
      const z = row * spacing * 0.8660254;
      const r2 = x * x + z * z;
      if (r2 <= 4.35 * 4.35) {
        outerCandidates.push({ x, z, r2 });
      }
    }
  }
  outerCandidates.sort((a, b) => a.r2 - b.r2);
  for (let i = 0; i < 78 && i < outerCandidates.length; i++) {
    stringCoords.push([outerCandidates[i].x, outerCandidates[i].z]);
  }

  // 8 DeepCore central infill strings
  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * Math.PI * 2 + 0.2;
    const rad = k < 4 ? 0.42 : 0.92;
    stringCoords.push([Math.cos(ang) * rad, Math.sin(ang) * rad]);
  }

  const out = new Float32Array(ICECUBE_TOTAL_DOMS * 3);
  let ptr = 0;
  for (let s = 0; s < ICECUBE_STRING_COUNT; s++) {
    const [sx, sz] = stringCoords[s];
    for (let d = 0; d < ICECUBE_DOMS_PER_STRING; d++) {
      const y = 3.5 - (d / (ICECUBE_DOMS_PER_STRING - 1)) * 7.0;
      out[ptr++] = sx;
      out[ptr++] = y;
      out[ptr++] = sz;
    }
  }

  cachedIceCubeLattice = out;
  return out;
}

export interface IceCubeEventResult {
  presetId: IceCubePresetId;
  sourceName: string;
  topology: IceCubeTopology;
  reconstructedEnergyTev: number;
  reconstructedEnergyPev: number;
  zenithDeg: number;
  azimuthDeg: number;
  raDeg: number;
  decDeg: number;
  cherenkovAngleDeg: number;
  angularUncertaintyDeg: number;
  triggeredDomCount: number;
  totalDomCount: number;
  maxArrivalNs: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  vertexX: number;
  vertexY: number;
  vertexZ: number;
  domHitTimesNs: Float32Array;
  domHitChargesPe: Float32Array;
}

export function evaluateIceCubeEvent(
  presetId: IceCubePresetId,
  energyTevOverride?: number,
  zenithDegOverride?: number
): IceCubeEventResult {
  const preset = ICECUBE_PRESET_BY_ID.get(presetId) ?? ICECUBE_PRESETS[0];
  const energyTev = clampNum(energyTevOverride ?? preset.energyTev, 1, 10000, preset.energyTev);
  const zenithDeg = clampNum(zenithDegOverride ?? preset.zenithDeg, 0, 180, preset.zenithDeg);
  const azimuthDeg = preset.azimuthDeg;

  const zenRad = (zenithDeg * Math.PI) / 180;
  const azRad = (azimuthDeg * Math.PI) / 180;
  // Unit track direction vector (down-going at zenith=0 -> -y; up-going at zenith>90 -> +y)
  const dirX = Math.sin(zenRad) * Math.cos(azRad);
  const dirY = -Math.cos(zenRad);
  const dirZ = Math.sin(zenRad) * Math.sin(azRad);

  const vertexX = preset.topology === 'cascade' ? 0.35 : -dirX * 3.8;
  const vertexY = preset.topology === 'cascade' ? -0.45 : -dirY * 3.8;
  const vertexZ = preset.topology === 'cascade' ? -0.25 : -dirZ * 3.8;

  const lattice = generateIceCubeDomLattice();
  const domHitTimesNs = new Float32Array(ICECUBE_TOTAL_DOMS);
  const domHitChargesPe = new Float32Array(ICECUBE_TOTAL_DOMS);

  const nIce = 1.32;
  const cherenkovRad = Math.acos(1 / nIce); // ~40.75..41.1 deg in ice
  const cherenkovAngleDeg = 41.1;
  const tanC = Math.tan(cherenkovRad);
  // 1 scene unit ~ 147 m -> c_vacuum ~ 0.3 m/ns -> ~490 ns per scene unit
  const nsPerSceneUnit = 490;
  const energyScale = Math.log10(Math.max(2, energyTev)) / 2.2;
  const hitThresholdPe = 0.25;

  let triggeredDomCount = 0;
  let maxArrivalNs = 0;

  for (let i = 0; i < ICECUBE_TOTAL_DOMS; i++) {
    const px = lattice[i * 3 + 0];
    const py = lattice[i * 3 + 1];
    const pz = lattice[i * 3 + 2];

    const dx = px - vertexX;
    const dy = py - vertexY;
    const dz = pz - vertexZ;

    if (preset.topology === 'cascade') {
      const dist = Math.hypot(dx, dy, dz);
      const tNs = dist * nIce * nsPerSceneUnit;
      const charge = (energyScale * 18 * Math.exp(-dist / 1.55)) / (0.2 + dist * dist);
      if (charge >= hitThresholdPe) {
        domHitTimesNs[i] = tNs;
        domHitChargesPe[i] = charge;
        triggeredDomCount++;
        if (tNs > maxArrivalNs) maxArrivalNs = tNs;
      } else {
        domHitTimesNs[i] = -1;
        domHitChargesPe[i] = 0;
      }
    } else {
      const proj = dx * dirX + dy * dirY + dz * dirZ;
      const rx = dx - proj * dirX;
      const ry = dy - proj * dirY;
      const rz = dz - proj * dirZ;
      const dPerp = Math.hypot(rx, ry, rz);

      const tNs = (proj + dPerp * tanC * nIce) * nsPerSceneUnit;
      const charge =
        proj >= -0.4
          ? (energyScale * 8.5 * Math.exp(-dPerp / 1.35)) / (0.25 + dPerp)
          : 0;

      if (charge >= hitThresholdPe) {
        domHitTimesNs[i] = Math.max(0, tNs);
        domHitChargesPe[i] = charge;
        triggeredDomCount++;
        if (domHitTimesNs[i] > maxArrivalNs) maxArrivalNs = domHitTimesNs[i];
      } else {
        domHitTimesNs[i] = -1;
        domHitChargesPe[i] = 0;
      }
    }
  }

  const angularUncertaintyDeg =
    preset.topology === 'cascade'
      ? Number(clampNum(14.5 / Math.sqrt(Math.max(1, energyScale)), 7.5, 18.0, 12.0).toFixed(2))
      : Number(clampNum(1.2 / Math.sqrt(Math.max(1, energyScale)), 0.35, 1.8, 0.55).toFixed(2));

  return {
    presetId: preset.id,
    sourceName: preset.sourceName,
    topology: preset.topology,
    reconstructedEnergyTev: Number(energyTev.toFixed(1)),
    reconstructedEnergyPev: Number((energyTev / 1000).toFixed(3)),
    zenithDeg: Number(zenithDeg.toFixed(1)),
    azimuthDeg,
    raDeg: preset.raDeg,
    decDeg: preset.decDeg,
    cherenkovAngleDeg,
    angularUncertaintyDeg,
    triggeredDomCount,
    totalDomCount: ICECUBE_TOTAL_DOMS,
    maxArrivalNs: Math.round(maxArrivalNs),
    dirX,
    dirY,
    dirZ,
    vertexX,
    vertexY,
    vertexZ,
    domHitTimesNs,
    domHitChargesPe,
  };
}
