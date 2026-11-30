/**
 * Pure deterministic physics, geometry, and telemetry solvers for
 * Waves 52-53: Spacecraft Interiors (ISS 7-Window Cupola & JWST TMA Optical Bench).
 *
 * Strictly zero THREE.Vector3/Matrix4/Color imports or module-level allocations.
 */
import {
  JWST_HEX_SEGMENTS,
  type JwstHexSegment,
} from '@/simulation/cosmic/AdvancedAstrophysicsEngine';

export type SpacecraftInteriorSubMode = 'iss_cupola' | 'jwst_tma';
export type SpacecraftSubModeInput = SpacecraftInteriorSubMode | 'jwst_optical_bench';

export function normalizeSpacecraftSubMode(raw?: string | null): SpacecraftInteriorSubMode {
  if (raw === 'jwst_tma' || raw === 'jwst_optical_bench') {
    return 'jwst_tma';
  }
  return 'iss_cupola';
}

function clampFinite(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/* ============================================================================
 * M1: ISS 7-Window Cupola Dome, LEO 51.6 deg / 92.9 min, Shutters & Telephoto
 * ========================================================================== */

export const ISS_INCLINATION_DEG = 51.6;
export const ISS_ORBIT_PERIOD_MIN = 92.9;
export const ISS_ALTITUDE_KM = 408;
export const ISS_ORBITAL_SPEED_KMS = 7.66;
export const MIN_CUPOLA_FOCAL_MM = 24;
export const MAX_CUPOLA_FOCAL_MM = 400;
export const CUPOLA_WINDOW_COUNT = 7;

export type CupolaShutters = [boolean, boolean, boolean, boolean, boolean, boolean, boolean];

export interface CupolaWindowSpec {
  index: number;
  id: string;
  kind: 'radial' | 'nadir';
  azimuthDeg: number;
  elevationDeg: number;
  labelEn: string;
  labelVi: string;
  center: [number, number, number];
  normal: [number, number, number];
  topWidthM: number;
  bottomWidthM: number;
  heightM: number;
}

function buildCupolaWindows(): ReadonlyArray<CupolaWindowSpec> {
  const domeRadius = 1.48;
  const windows: CupolaWindowSpec[] = [];
  for (let i = 0; i < 6; i++) {
    const azimuthDeg = i * 60;
    const azRad = (azimuthDeg * Math.PI) / 180;
    const elevDeg = -34;
    const elevRad = (elevDeg * Math.PI) / 180;
    const nx = Math.cos(elevRad) * Math.cos(azRad);
    const ny = Math.sin(elevRad);
    const nz = Math.cos(elevRad) * Math.sin(azRad);
    windows.push({
      index: i,
      id: `cupola_radial_${i + 1}`,
      kind: 'radial',
      azimuthDeg,
      elevationDeg: elevDeg,
      labelEn: `Radial ${i + 1}`,
      labelVi: `Cửa bên ${i + 1}`,
      center: [
        Number((nx * domeRadius).toFixed(3)),
        Number((ny * domeRadius).toFixed(3)),
        Number((nz * domeRadius).toFixed(3)),
      ],
      normal: [Number(nx.toFixed(4)), Number(ny.toFixed(4)), Number(nz.toFixed(4))],
      topWidthM: 0.42,
      bottomWidthM: 0.72,
      heightM: 0.62,
    });
  }
  windows.push({
    index: 6,
    id: 'cupola_nadir_7',
    kind: 'nadir',
    azimuthDeg: 0,
    elevationDeg: -90,
    labelEn: 'Nadir (7)',
    labelVi: 'Thiên để (7)',
    center: [0, -domeRadius, 0],
    normal: [0, -1, 0],
    topWidthM: 0.8,
    bottomWidthM: 0.8,
    heightM: 0.8,
  });
  return windows;
}

export const CUPOLA_WINDOWS: ReadonlyArray<CupolaWindowSpec> = buildCupolaWindows();

export type CupolaGroundTargetId =
  | 'richat_mauritania'
  | 'himalayas_everest'
  | 'aurora_borealis'
  | 'amazon_delta'
  | 'mekong_vietnam';

export interface CupolaGroundTarget {
  id: CupolaGroundTargetId;
  nameEn: string;
  nameVi: string;
  latDeg: number;
  lonDeg: number;
  orbitPhase: number;
  recommendedFocalMm: number;
}

export const CUPOLA_GROUND_TARGETS: ReadonlyArray<CupolaGroundTarget> = [
  {
    id: 'richat_mauritania',
    nameEn: 'Eye of the Sahara (Richat)',
    nameVi: 'Mắt Sahara (Richat)',
    latDeg: 21.12,
    lonDeg: -11.4,
    orbitPhase: 0.07,
    recommendedFocalMm: 200,
  },
  {
    id: 'himalayas_everest',
    nameEn: 'Himalayas & Everest',
    nameVi: 'Dãy Himalaya & Everest',
    latDeg: 27.99,
    lonDeg: 86.93,
    orbitPhase: 0.19,
    recommendedFocalMm: 300,
  },
  {
    id: 'aurora_borealis',
    nameEn: 'Aurora Borealis Oval',
    nameVi: 'Vành Cực Quang Bắc',
    latDeg: 51.4,
    lonDeg: -21.94,
    orbitPhase: 0.25,
    recommendedFocalMm: 28,
  },
  {
    id: 'amazon_delta',
    nameEn: 'Amazon River Basin',
    nameVi: 'Lưu vực Sông Amazon',
    latDeg: -1.5,
    lonDeg: -52.5,
    orbitPhase: 0.5,
    recommendedFocalMm: 85,
  },
  {
    id: 'mekong_vietnam',
    nameEn: 'Mekong Delta & East Sea',
    nameVi: 'Đồng bằng Sông Cửu Long',
    latDeg: 10.04,
    lonDeg: 105.78,
    orbitPhase: 0.94,
    recommendedFocalMm: 135,
  },
];

export function normalizeShutters(shutters?: ReadonlyArray<boolean>): CupolaShutters {
  const out: CupolaShutters = [false, false, false, false, false, false, false];
  if (!shutters) return out;
  for (let i = 0; i < CUPOLA_WINDOW_COUNT; i++) {
    out[i] = Boolean(shutters[i]);
  }
  return out;
}

export function toggleAllShutters(current: ReadonlyArray<boolean>): CupolaShutters {
  const norm = normalizeShutters(current);
  const allClosed = norm.every(Boolean);
  const nextVal = !allClosed;
  return [nextVal, nextVal, nextVal, nextVal, nextVal, nextVal, nextVal];
}

export function toggleSingleShutter(current: ReadonlyArray<boolean>, index: number): CupolaShutters {
  const norm = normalizeShutters(current);
  if (Number.isInteger(index) && index >= 0 && index < CUPOLA_WINDOW_COUNT) {
    norm[index] = !norm[index];
  }
  return norm;
}

export interface TelephotoFovResult {
  focalMm: number;
  horizontalFovDeg: number;
  verticalFovDeg: number;
  diagonalFovDeg: number;
  magnification: number;
  groundSwathKm: number;
}

export function computeTelephotoFovDeg(
  focalMm: number,
  sensorWidthMm = 36
): TelephotoFovResult {
  const f = clampFinite(focalMm, MIN_CUPOLA_FOCAL_MM, MAX_CUPOLA_FOCAL_MM, 50);
  const w = clampFinite(sensorWidthMm, 12, 70, 36);
  const h = w * (24 / 36);
  const diag = Math.hypot(w, h);
  const radToDeg = 180 / Math.PI;
  const horizontalFovDeg = 2 * Math.atan(w / (2 * f)) * radToDeg;
  const verticalFovDeg = 2 * Math.atan(h / (2 * f)) * radToDeg;
  const diagonalFovDeg = 2 * Math.atan(diag / (2 * f)) * radToDeg;
  const magnification = f / 50;
  const groundSwathKm = 2 * ISS_ALTITUDE_KM * Math.tan((horizontalFovDeg * Math.PI) / 360);

  return {
    focalMm: Number(f.toFixed(1)),
    horizontalFovDeg: Number(horizontalFovDeg.toFixed(2)),
    verticalFovDeg: Number(verticalFovDeg.toFixed(2)),
    diagonalFovDeg: Number(diagonalFovDeg.toFixed(2)),
    magnification: Number(magnification.toFixed(2)),
    groundSwathKm: Number(groundSwathKm.toFixed(1)),
  };
}

export interface GroundTrackPoint {
  phase: number;
  latDeg: number;
  lonDeg: number;
  daylight: boolean;
}

export interface Canadarm2Telemetry {
  jointsDeg: [number, number, number, number];
  endEffectorPos: [number, number, number];
  grappleStatus: 'stowed' | 'tracking' | 'latched';
  payloadMassKg: number;
  reachMeters: number;
}

export interface IssCupolaEvalInput {
  orbitPhase: number;
  focalMm: number;
  shuttersClosed: ReadonlyArray<boolean>;
  targetId: CupolaGroundTargetId;
  canadarmJointsDeg: ReadonlyArray<number>;
  grappleStatus: 'stowed' | 'tracking' | 'latched';
}

export interface IssCupolaState {
  inclinationDeg: number;
  periodMin: number;
  altitudeKm: number;
  orbitalSpeedKms: number;
  orbitPhase: number;
  latitudeDeg: number;
  longitudeDeg: number;
  inDaylight: boolean;
  terminatorProximity: number;
  auroraOvalActive: boolean;
  auroraIntensity: number;
  groundTrackPoints: GroundTrackPoint[];
  shuttersClosed: CupolaShutters;
  openWindowIndices: number[];
  openWindowCount: number;
  allShuttersClosed: boolean;
  earthViewObstructed: boolean;
  captureAllowed: boolean;
  captureLockReason: 'all_shutters_closed' | null;
  fov: TelephotoFovResult;
  target: CupolaGroundTarget;
  canadarm2: Canadarm2Telemetry;
}

function wrapLon(deg: number): number {
  let x = ((deg + 180) % 360 + 360) % 360 - 180;
  if (x === -180) x = 180;
  return x;
}

function computeLatLonAtPhase(phase: number): { latDeg: number; lonDeg: number; daylight: boolean } {
  const p = ((phase % 1) + 1) % 1;
  const theta = p * 2 * Math.PI;
  const latDeg = ISS_INCLINATION_DEG * Math.sin(theta);
  const incRad = (ISS_INCLINATION_DEG * Math.PI) / 180;
  const projLon = Math.atan2(Math.cos(incRad) * Math.sin(theta), Math.cos(theta)) * (180 / Math.PI);
  const earthRotationShiftDeg = p * (ISS_ORBIT_PERIOD_MIN * 0.25068);
  const lonDeg = wrapLon(projLon - earthRotationShiftDeg);
  const daylight = Math.cos(theta) > -0.18;
  return {
    latDeg: Number(latDeg.toFixed(2)),
    lonDeg: Number(lonDeg.toFixed(2)),
    daylight,
  };
}

function solveCanadarm2Kinematics(
  joints: ReadonlyArray<number>,
  grappleStatus: 'stowed' | 'tracking' | 'latched'
): Canadarm2Telemetry {
  const j0 = clampFinite(joints[0] ?? 24, -180, 180, 24);
  const j1 = clampFinite(joints[1] ?? -38, -145, 145, -38);
  const j2 = clampFinite(joints[2] ?? 62, -160, 160, 62);
  const j3 = clampFinite(joints[3] ?? -18, -180, 180, -18);

  const deg2rad = Math.PI / 180;
  const l1 = 7.1;
  const l2 = 7.1;
  const l3 = 2.8;
  const a1 = j1 * deg2rad;
  const a2 = (j1 + j2) * deg2rad;
  const a3 = (j1 + j2 + j3) * deg2rad;
  const r = l1 * Math.cos(a1) + l2 * Math.cos(a2) + l3 * Math.cos(a3);
  const y = l1 * Math.sin(a1) + l2 * Math.sin(a2) + l3 * Math.sin(a3);
  const yaw = j0 * deg2rad;
  const x = r * Math.cos(yaw);
  const z = r * Math.sin(yaw);

  return {
    jointsDeg: [
      Number(j0.toFixed(1)),
      Number(j1.toFixed(1)),
      Number(j2.toFixed(1)),
      Number(j3.toFixed(1)),
    ],
    endEffectorPos: [Number(x.toFixed(2)), Number(y.toFixed(2)), Number(z.toFixed(2))],
    grappleStatus,
    payloadMassKg: grappleStatus === 'latched' ? 4200 : 0,
    reachMeters: Number(Math.hypot(x, y, z).toFixed(2)),
  };
}

export function evaluateIssCupola(input: Partial<IssCupolaEvalInput> = {}): IssCupolaState {
  const rawPhase = Number.isFinite(input.orbitPhase) ? (input.orbitPhase as number) : 0.18;
  const orbitPhase = ((rawPhase % 1) + 1) % 1;
  const shuttersClosed = normalizeShutters(input.shuttersClosed);

  const openWindowIndices: number[] = [];
  for (let i = 0; i < CUPOLA_WINDOW_COUNT; i++) {
    if (!shuttersClosed[i]) openWindowIndices.push(i);
  }
  const openWindowCount = openWindowIndices.length;
  const allShuttersClosed = openWindowCount === 0;

  const { latDeg, lonDeg, daylight } = computeLatLonAtPhase(orbitPhase);
  const terminatorProximity = Number(
    Math.max(0, 1 - Math.abs(Math.cos(orbitPhase * 2 * Math.PI) + 0.18) * 3.2).toFixed(2)
  );
  const auroraOvalActive = Math.abs(latDeg) >= 44 || input.targetId === 'aurora_borealis';
  const auroraIntensity = auroraOvalActive
    ? Number(clampFinite((Math.abs(latDeg) - 35) / 18, 0.25, 1, 0.72).toFixed(2))
    : 0.12;

  const groundTrackPoints: GroundTrackPoint[] = [];
  const stepCount = 64;
  for (let i = 0; i < stepCount; i++) {
    const p = i / stepCount;
    const pt = computeLatLonAtPhase(p);
    groundTrackPoints.push({
      phase: Number(p.toFixed(4)),
      latDeg: pt.latDeg,
      lonDeg: pt.lonDeg,
      daylight: pt.daylight,
    });
  }

  const target =
    CUPOLA_GROUND_TARGETS.find((t) => t.id === input.targetId) ?? CUPOLA_GROUND_TARGETS[0];

  return {
    inclinationDeg: ISS_INCLINATION_DEG,
    periodMin: ISS_ORBIT_PERIOD_MIN,
    altitudeKm: ISS_ALTITUDE_KM,
    orbitalSpeedKms: ISS_ORBITAL_SPEED_KMS,
    orbitPhase: Number(orbitPhase.toFixed(4)),
    latitudeDeg: latDeg,
    longitudeDeg: lonDeg,
    inDaylight: daylight,
    terminatorProximity,
    auroraOvalActive,
    auroraIntensity,
    groundTrackPoints,
    shuttersClosed,
    openWindowIndices,
    openWindowCount,
    allShuttersClosed,
    earthViewObstructed: allShuttersClosed,
    captureAllowed: !allShuttersClosed,
    captureLockReason: allShuttersClosed ? 'all_shutters_closed' : null,
    fov: computeTelephotoFovDeg(input.focalMm ?? 50),
    target,
    canadarm2: solveCanadarm2Kinematics(
      input.canadarmJointsDeg ?? [24, -38, 62, -18],
      input.grappleStatus ?? 'tracking'
    ),
  };
}

export interface CupolaSnapshotMetadata {
  id: string;
  timestampIso: string;
  timestampMs: number;
  latitudeDeg: number;
  longitudeDeg: number;
  focalMm: number;
  fovDeg: number;
  openWindowIndices: number[];
  openWindowCount: number;
  inDaylight: boolean;
  targetId: CupolaGroundTargetId;
}

export interface CupolaSnapshotResult {
  captured: boolean;
  reason: 'all_shutters_closed' | null;
  metadata: CupolaSnapshotMetadata | null;
}

export function captureCupolaNadirSnapshot(
  state: IssCupolaState,
  timestampMs = Date.now()
): CupolaSnapshotResult {
  if (state.allShuttersClosed || !state.captureAllowed) {
    return {
      captured: false,
      reason: 'all_shutters_closed',
      metadata: null,
    };
  }
  const safeMs = Number.isFinite(timestampMs) ? timestampMs : 1735689600000;
  return {
    captured: true,
    reason: null,
    metadata: {
      id: `cupola-${safeMs}-${state.fov.focalMm}`,
      timestampIso: new Date(safeMs).toISOString(),
      timestampMs: safeMs,
      latitudeDeg: state.latitudeDeg,
      longitudeDeg: state.longitudeDeg,
      focalMm: state.fov.focalMm,
      fovDeg: state.fov.horizontalFovDeg,
      openWindowIndices: [...state.openWindowIndices],
      openWindowCount: state.openWindowCount,
      inDaylight: state.inDaylight,
      targetId: state.target.id,
    },
  };
}

/* ============================================================================
 * M2: JWST Three-Mirror Anastigmat (TMA) 18-Hex Bench, Strehl & Kapton Thermal
 * ========================================================================== */

export type JwstInstrumentId = 'nircam' | 'nirspec_msa' | 'miri' | 'niriss';

export const JWST_INSTRUMENT_IDS: ReadonlyArray<JwstInstrumentId> = [
  'nircam',
  'nirspec_msa',
  'miri',
  'niriss',
];

export interface JwstInstrumentSpec {
  id: JwstInstrumentId;
  name: string;
  bandUm: [number, number];
  operatingTempK: number;
  roleEn: string;
  roleVi: string;
  accentHex: string;
  isimOffset: [number, number, number];
}

export const JWST_INSTRUMENTS: Readonly<Record<JwstInstrumentId, JwstInstrumentSpec>> = {
  nircam: {
    id: 'nircam',
    name: 'NIRCam',
    bandUm: [0.6, 5.0],
    operatingTempK: 39.0,
    roleEn: 'Primary Near-IR Imager & Wavefront Sensor',
    roleVi: 'Máy ảnh Hồng ngoại Gần & Cảm biến Mặt sóng',
    accentHex: '#38bdf8',
    isimOffset: [-0.55, 0.35, -1.65],
  },
  nirspec_msa: {
    id: 'nirspec_msa',
    name: 'NIRSpec MSA',
    bandUm: [0.6, 5.3],
    operatingTempK: 39.0,
    roleEn: '248k Microshutter Multi-Object Spectrograph',
    roleVi: 'Quang phổ kế Đa mục tiêu 248.000 vi cửa chớp',
    accentHex: '#a78bfa',
    isimOffset: [0.55, 0.35, -1.65],
  },
  miri: {
    id: 'miri',
    name: 'MIRI',
    bandUm: [4.9, 28.8],
    operatingTempK: 6.7,
    roleEn: 'Mid-IR Instrument (Active 6.7 K Cryocooler)',
    roleVi: 'Thiết bị Hồng ngoại Trung (Làm lạnh chủ động 6,7 K)',
    accentHex: '#f59e0b',
    isimOffset: [0.0, -0.45, -1.75],
  },
  niriss: {
    id: 'niriss',
    name: 'NIRISS',
    bandUm: [0.8, 5.0],
    operatingTempK: 39.0,
    roleEn: 'Wide-Field Slitless Spectrograph & FGS',
    roleVi: 'Quang phổ Không khe Trường rộng & Dẫn đường',
    accentHex: '#34d399',
    isimOffset: [0.0, 0.55, -1.65],
  },
};

export interface KaptonSunshieldLayer {
  layer: 1 | 2 | 3 | 4 | 5;
  labelEn: string;
  labelVi: string;
  tempK: number;
  coating: string;
}

export const KAPTON_SUNSHIELD_LAYERS: ReadonlyArray<KaptonSunshieldLayer> = [
  { layer: 1, labelEn: 'L1 Sun-Facing', labelVi: 'Lớp 1 Hướng Mặt Trời', tempK: 383, coating: 'Silicon-doped Kapton' },
  { layer: 2, labelEn: 'L2 Outer Thermal', labelVi: 'Lớp 2 Chắn nhiệt Ngoài', tempK: 285, coating: 'Silicon-doped Kapton' },
  { layer: 3, labelEn: 'L3 Mid Barrier', labelVi: 'Lớp 3 Ngăn nhiệt Giữa', tempK: 175, coating: 'Aluminized Kapton' },
  { layer: 4, labelEn: 'L4 Inner Cold', labelVi: 'Lớp 4 Lạnh Trong', tempK: 95, coating: 'Aluminized Kapton' },
  { layer: 5, labelEn: 'L5 Telescope Coldside', labelVi: 'Lớp 5 Phía Gương Lạnh', tempK: 40, coating: 'VDA Aluminized Kapton' },
];

export interface JwstSegment6Dof extends JwstHexSegment {
  pistonNm: number;
  tipUrad: number;
  tiltUrad: number;
  clockDeg: number;
  radialMm: number;
  rocMm: number;
}

export function createAlignedJwstSegments(): JwstSegment6Dof[] {
  return JWST_HEX_SEGMENTS.map((seg) => ({
    ...seg,
    pistonNm: 0,
    tipUrad: 0,
    tiltUrad: 0,
    clockDeg: 0,
    radialMm: 0,
    rocMm: 0,
  }));
}

// Deterministic alternating phasing sign pattern with exact RMS = 1.0 over 18 segments
const COLLECTIVE_WAVE_PATTERN: ReadonlyArray<number> = [
  1, -1, 1, -1, 1, -1,
  -1, 1, -1, 1, -1, 1,
  1, -1, 1, -1, 1, -1,
];

export interface JwstThermalGradient {
  sunsideTempK: number;
  coldsideMidTempK: number;
  miriCryocoolerTempK: number;
  activeInstrumentTempK: number;
  layers: ReadonlyArray<KaptonSunshieldLayer>;
}

export interface JwstTmaEvalInput {
  instrumentId: JwstInstrumentId;
  segments: ReadonlyArray<Partial<JwstSegment6Dof>>;
  collectivePistonNm: number;
  collectiveTipTiltUrad: number;
  collectiveClockDeg: number;
  collectiveRadialMm: number;
}

export interface JwstTmaState {
  instrument: JwstInstrumentSpec;
  segments: JwstSegment6Dof[];
  collectivePistonNm: number;
  collectiveTipTiltUrad: number;
  collectiveClockDeg: number;
  collectiveRadialMm: number;
  rmsWavefrontErrorNm: number;
  maxSegmentOpdNm: number;
  strehlRatio: number;
  diffractionLimitArcsec: number;
  coPhased: boolean;
  tmaFocalPath: {
    primaryCenter: [number, number, number];
    secondaryPos: [number, number, number];
    tertiaryPos: [number, number, number];
    fsmPos: [number, number, number];
    instrumentPos: [number, number, number];
  };
  thermal: JwstThermalGradient;
}

export function evaluateJwstTma(input: Partial<JwstTmaEvalInput> = {}): JwstTmaState {
  const instrumentId: JwstInstrumentId =
    input.instrumentId && input.instrumentId in JWST_INSTRUMENTS
      ? input.instrumentId
      : 'nircam';
  const instrument = JWST_INSTRUMENTS[instrumentId];

  const collectivePistonNm = clampFinite(input.collectivePistonNm ?? 0, -2000, 2000, 0);
  const collectiveTipTiltUrad = clampFinite(input.collectiveTipTiltUrad ?? 0, -50, 50, 0);
  const collectiveClockDeg = clampFinite(input.collectiveClockDeg ?? 0, -15, 15, 0);
  const collectiveRadialMm = clampFinite(input.collectiveRadialMm ?? 0, -10, 10, 0);

  const resolvedSegments: JwstSegment6Dof[] = JWST_HEX_SEGMENTS.map((base, idx) => {
    const custom = input.segments?.[idx];
    const sign = COLLECTIVE_WAVE_PATTERN[idx] ?? 1;
    const pistonNm = clampFinite(
      (custom?.pistonNm ?? 0) + collectivePistonNm * sign,
      -3000,
      3000,
      0
    );
    const tipUrad = clampFinite(
      (custom?.tipUrad ?? 0) + collectiveTipTiltUrad * sign,
      -80,
      80,
      0
    );
    const tiltUrad = clampFinite(
      (custom?.tiltUrad ?? 0) + collectiveTipTiltUrad * 0.5 * -sign,
      -80,
      80,
      0
    );
    const clockDeg = clampFinite(
      (custom?.clockDeg ?? 0) + collectiveClockDeg * sign,
      -20,
      20,
      0
    );
    const radialMm = clampFinite(
      (custom?.radialMm ?? 0) + collectiveRadialMm * sign,
      -12,
      12,
      0
    );
    const rocMm = clampFinite(custom?.rocMm ?? 0, -10, 10, 0);

    return {
      ...base,
      pistonNm: Number(pistonNm.toFixed(1)),
      tipUrad: Number(tipUrad.toFixed(2)),
      tiltUrad: Number(tiltUrad.toFixed(2)),
      clockDeg: Number(clockDeg.toFixed(2)),
      radialMm: Number(radialMm.toFixed(2)),
      rocMm: Number(rocMm.toFixed(2)),
    };
  });

  let sumSqOpd = 0;
  let maxSegOpdNm = 0;
  for (let i = 0; i < resolvedSegments.length; i++) {
    const s = resolvedSegments[i];
    const tipTiltOpdNm = Math.hypot(s.tipUrad, s.tiltUrad) * 45;
    const clockRadialOpdNm = Math.hypot(s.clockDeg * 18, s.radialMm * 65, s.rocMm * 40);
    const segOpd = Math.hypot(s.pistonNm, tipTiltOpdNm, clockRadialOpdNm);
    sumSqOpd += segOpd * segOpd;
    if (segOpd > maxSegOpdNm) maxSegOpdNm = segOpd;
  }

  const rmsWavefrontErrorNm = Math.sqrt(sumSqOpd / resolvedSegments.length);
  // Combine RMS aperture error with single-segment phasing loss + 42 nm baseline polishing residual
  const effectiveOpdNm = Math.hypot(rmsWavefrontErrorNm, Math.sqrt(0.42) * maxSegOpdNm, 42);
  const wfsRefNm = instrumentId === 'miri' ? 2250 : 2000;
  const phaseRad = (2 * Math.PI * effectiveOpdNm) / wfsRefNm;
  const strehlRatio = clampFinite(Math.exp(-phaseRad * phaseRad), 0.01, 0.995, 0.95);

  const centerLambdaUm = (instrument.bandUm[0] + instrument.bandUm[1]) * 0.5;
  const diffractionLimitArcsec = ((1.22 * centerLambdaUm * 1e-6) / 6.5) * 206264.806;

  return {
    instrument,
    segments: resolvedSegments,
    collectivePistonNm: Number(collectivePistonNm.toFixed(1)),
    collectiveTipTiltUrad: Number(collectiveTipTiltUrad.toFixed(2)),
    collectiveClockDeg: Number(collectiveClockDeg.toFixed(2)),
    collectiveRadialMm: Number(collectiveRadialMm.toFixed(2)),
    rmsWavefrontErrorNm: Number(rmsWavefrontErrorNm.toFixed(1)),
    maxSegmentOpdNm: Number(maxSegOpdNm.toFixed(1)),
    strehlRatio: Number(strehlRatio.toFixed(3)),
    diffractionLimitArcsec: Number(diffractionLimitArcsec.toFixed(4)),
    coPhased: strehlRatio >= 0.8,
    tmaFocalPath: {
      primaryCenter: [0, 1.55, 0],
      secondaryPos: [0, 1.55, 4.2],
      tertiaryPos: [0, 1.55, -0.9],
      fsmPos: [0, 1.35, -1.28],
      instrumentPos: instrument.isimOffset,
    },
    thermal: {
      sunsideTempK: 383,
      coldsideMidTempK: 40,
      miriCryocoolerTempK: 6.7,
      activeInstrumentTempK: instrument.operatingTempK,
      layers: KAPTON_SUNSHIELD_LAYERS,
    },
  };
}
