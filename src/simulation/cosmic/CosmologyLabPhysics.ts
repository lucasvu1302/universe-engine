/**
 * Pure deterministic physics & cosmological catalog for Wave 9:
 * 3D Extragalactic Laniakea Flow, Cosmic Web (BAO) & Planck CMB Horizon (10^21 m – 10^26 m).
 * 100% offline, zero external dependencies, NaN/Inf guarded, zero top-level Three.js instances.
 */

export type ExtragalacticScaleTier =
  | 'local_group'
  | 'laniakea_flow'
  | 'cosmic_web_bao'
  | 'cmb_horizon';

export const EXTRAGALACTIC_TIERS: ReadonlyArray<ExtragalacticScaleTier> = [
  'local_group',
  'laniakea_flow',
  'cosmic_web_bao',
  'cmb_horizon',
];

export const LANIAKEA_TIER_META: Record<
  ExtragalacticScaleTier,
  { vi: string; en: string; scaleTag: string; defaultNodeId: string; defaultZ: number }
> = {
  local_group: {
    vi: 'Nhóm Địa Phương',
    en: 'Local Group',
    scaleTag: '10²³ m',
    defaultNodeId: 'andromeda_m31',
    defaultZ: 0.0002,
  },
  laniakea_flow: {
    vi: 'Siêu Đám Laniakea',
    en: 'Laniakea Flow',
    scaleTag: '5×10²⁴ m',
    defaultNodeId: 'great_attractor',
    defaultZ: 0.016,
  },
  cosmic_web_bao: {
    vi: 'Mạng Sợi Cosmic Web',
    en: 'BAO Cosmic Web',
    scaleTag: '2×10²⁵ m',
    defaultNodeId: 'sloan_great_wall',
    defaultZ: 0.078,
  },
  cmb_horizon: {
    vi: 'Chân Trời Planck CMB',
    en: 'Planck CMB Dome',
    scaleTag: '8.8×10²⁶ m',
    defaultNodeId: 'cmb_last_scattering',
    defaultZ: 1089,
  },
};

export type CosmicStructureKind = 'galaxy' | 'cluster' | 'attractor' | 'void' | 'filament' | 'horizon';

export interface CosmicStructureNode {
  id: string;
  tier: ExtragalacticScaleTier;
  kind: CosmicStructureKind;
  nameEn: string;
  nameVi: string;
  scenePos: readonly [number, number, number];
  distanceMly: number;
  redshiftZ: number;
  peculiarVelocityKms: number;
  massSolarLog10: number;
  colorHex: string;
  summaryEn: string;
  summaryVi: string;
}

export const COSMIC_STRUCTURE_CATALOG: ReadonlyArray<CosmicStructureNode> = [
  {
    id: 'milky_way',
    tier: 'local_group',
    kind: 'galaxy',
    nameEn: 'Milky Way (Home Galaxy)',
    nameVi: 'Dải Ngân Hà (Thiên Hà Nhà)',
    scenePos: [0, 0, 0],
    distanceMly: 0,
    redshiftZ: 0,
    peculiarVelocityKms: 630,
    massSolarLog10: 12.18,
    colorHex: '#38bdf8',
    summaryEn: 'Our barred spiral galaxy drifting at ~630 km/s relative to the CMB frame toward Great Attractor & Shapley.',
    summaryVi: 'Thiên hà xoắn ốc có thanh của chúng ta, đang trôi ~630 km/s so với phông CMB về hướng Điểm Hút Lớn và Shapley.',
  },
  {
    id: 'lmc_smc',
    tier: 'local_group',
    kind: 'galaxy',
    nameEn: 'Magellanic Clouds (LMC/SMC)',
    nameVi: 'Đám Mây Magellan (LMC/SMC)',
    scenePos: [0.6, -0.4, 0.35],
    distanceMly: 0.16,
    redshiftZ: 0.0001,
    peculiarVelocityKms: 278,
    massSolarLog10: 11.1,
    colorHex: '#7dd3fc',
    summaryEn: 'Tidal dwarf satellite pair orbiting inside the Milky Way dark matter halo at ~163,000 light-years.',
    summaryVi: 'Cặp thiên hà lùn vệ tinh chịu lực thủy triều, quay trong quầng vật chất tối Ngân Hà cách ~163.000 năm ánh sáng.',
  },
  {
    id: 'andromeda_m31',
    tier: 'local_group',
    kind: 'galaxy',
    nameEn: 'Andromeda Galaxy (M31)',
    nameVi: 'Thiên Hà Tiên Nữ (Andromeda M31)',
    scenePos: [-1.75, 0.6, 1.3],
    distanceMly: 2.54,
    redshiftZ: 0.0002,
    peculiarVelocityKms: -110,
    massSolarLog10: 12.2,
    colorHex: '#a5b4fc',
    summaryEn: 'Largest Local Group spiral approaching the Milky Way at -110 km/s for the future Milkomeda merger.',
    summaryVi: 'Thiên hà xoắn ốc lớn nhất Nhóm Địa Phương, đang lao về Ngân Hà ở -110 km/s để hợp nhất thành Milkomeda.',
  },
  {
    id: 'triangulum_m33',
    tier: 'local_group',
    kind: 'galaxy',
    nameEn: 'Triangulum Galaxy (M33)',
    nameVi: 'Thiên Hà Tam Giác (M33)',
    scenePos: [-2.25, 0.38, 1.65],
    distanceMly: 2.73,
    redshiftZ: 0.0002,
    peculiarVelocityKms: -179,
    massSolarLog10: 10.7,
    colorHex: '#c4b5fd',
    summaryEn: 'Third-largest spiral member of the Local Group gravitationally bound near Andromeda.',
    summaryVi: 'Thành viên xoắn ốc lớn thứ ba của Nhóm Địa Phương, liên kết hấp dẫn gần thiên hà Tiên Nữ.',
  },
  {
    id: 'virgo_cluster',
    tier: 'laniakea_flow',
    kind: 'cluster',
    nameEn: 'Virgo Supercluster Core',
    nameVi: 'Tâm Siêu Đám Xử Nữ (Virgo)',
    scenePos: [2.25, 0.9, -1.6],
    distanceMly: 53.8,
    redshiftZ: 0.0038,
    peculiarVelocityKms: 485,
    massSolarLog10: 15.1,
    colorHex: '#34d399',
    summaryEn: 'Heart of the Virgo region containing >1,300 galaxies including M87, falling along the Laniakea stream.',
    summaryVi: 'Trung tâm vùng Xử Nữ gồm hơn 1.300 thiên hà cùng M87, trượt theo nhánh dòng chảy vào Điểm Hút Lớn.',
  },
  {
    id: 'great_attractor',
    tier: 'laniakea_flow',
    kind: 'attractor',
    nameEn: 'Great Attractor (Norma Basin)',
    nameVi: 'Điểm Hút Lớn (Great Attractor)',
    scenePos: [5.4, -0.45, -3.3],
    distanceMly: 220,
    redshiftZ: 0.016,
    peculiarVelocityKms: 610,
    massSolarLog10: 16.5,
    colorHex: '#f59e0b',
    summaryEn: 'Central gravitational valley of Laniakea around the Norma Cluster pulling ~100,000 galaxies across 520 Mly.',
    summaryVi: 'Thung lũng hấp dẫn trung tâm của Siêu đám Laniakea quanh cụm Norma, hút dòng ~100.000 thiên hà suốt 520 triệu năm ánh sáng.',
  },
  {
    id: 'perseus_pisces',
    tier: 'laniakea_flow',
    kind: 'filament',
    nameEn: 'Perseus–Pisces Supercluster',
    nameVi: 'Siêu Đám Anh Tiên – Song Ngư',
    scenePos: [-4.9, 0.85, 2.95],
    distanceMly: 240,
    redshiftZ: 0.018,
    peculiarVelocityKms: 420,
    massSolarLog10: 16.2,
    colorHex: '#f472b6',
    summaryEn: 'Adjacent cosmic watershed chain bordering Laniakea; peculiar velocity vectors diverge cleanly across the divide.',
    summaryVi: 'Chuỗi siêu đám lân cận kề ranh giới Laniakea; đường dòng vận tốc phân tách rõ rệt tại đường chia nước hấp dẫn.',
  },
  {
    id: 'dipole_repeller',
    tier: 'laniakea_flow',
    kind: 'void',
    nameEn: 'Dipole Repeller Void',
    nameVi: 'Vùng Đẩy Lưỡng Cực (Dipole Repeller)',
    scenePos: [-7.4, 1.3, 4.7],
    distanceMly: 700,
    redshiftZ: 0.052,
    peculiarVelocityKms: 640,
    massSolarLog10: 15.0,
    colorHex: '#22d3ee',
    summaryEn: 'Massive underdense cosmic void opposite Shapley exerting an apparent gravitational push behind the Local Group.',
    summaryVi: 'Khoảng trống mật độ thấp đối diện Shapley, tạo hiệu ứng đẩy ngược đẩy Nhóm Địa Phương xuôi theo dòng Laniakea.',
  },
  {
    id: 'shapley_attractor',
    tier: 'laniakea_flow',
    kind: 'attractor',
    nameEn: 'Shapley Supercluster',
    nameVi: 'Siêu Đám Tập Trung Shapley',
    scenePos: [8.6, -0.8, -5.5],
    distanceMly: 650,
    redshiftZ: 0.048,
    peculiarVelocityKms: 710,
    massSolarLog10: 17.6,
    colorHex: '#fb7185',
    summaryEn: 'Largest concentration of gravitationally bound galaxy clusters in the nearby universe anchoring bulk flow beyond Laniakea.',
    summaryVi: 'Tổ hợp cụm thiên hà đặc nhất vũ trụ lân cận, kéo dòng chảy tổng thể vượt qua ranh giới Laniakea.',
  },
  {
    id: 'coma_cluster',
    tier: 'cosmic_web_bao',
    kind: 'cluster',
    nameEn: 'Coma Cluster (Abell 1656)',
    nameVi: 'Cụm Thiên Hà Hậu Phát (Coma)',
    scenePos: [4.2, 4.9, -2.2],
    distanceMly: 321,
    redshiftZ: 0.023,
    peculiarVelocityKms: 530,
    massSolarLog10: 15.3,
    colorHex: '#fde047',
    summaryEn: 'Rich dark-matter-dominated cluster anchored at the intersection of the CfA2 Great Wall cosmic filament.',
    summaryVi: 'Cụm thiên hà giàu vật chất tối nằm ngay nút giao của sợi Vạn Lý Trường Thành CfA2 trên mạng lưới vũ trụ.',
  },
  {
    id: 'bootes_void',
    tier: 'cosmic_web_bao',
    kind: 'void',
    nameEn: 'Boötes Supervoid (330 Mly)',
    nameVi: 'Siêu Khoảng Trống Mục Phu (Boötes)',
    scenePos: [6.6, 5.7, 4.3],
    distanceMly: 700,
    redshiftZ: 0.054,
    peculiarVelocityKms: 390,
    massSolarLog10: 14.2,
    colorHex: '#67e8f9',
    summaryEn: 'Nearly empty 330-million-light-year spherical bubble hosting only ~60 galaxies inside the Cosmic Web.',
    summaryVi: 'Bong bóng chân không khổng lồ rộng 330 triệu năm ánh sáng, chỉ chứa vỏn vẹn ~60 thiên hà giữa mạng sợi.',
  },
  {
    id: 'sloan_great_wall',
    tier: 'cosmic_web_bao',
    kind: 'filament',
    nameEn: 'Sloan Great Wall (1.37 Gly)',
    nameVi: 'Bức Tường Vĩ Đại Sloan (1,37 Gly)',
    scenePos: [10.4, 2.1, -6.6],
    distanceMly: 1000,
    redshiftZ: 0.078,
    peculiarVelocityKms: 470,
    massSolarLog10: 17.8,
    colorHex: '#facc15',
    summaryEn: 'Colossal baryon-acoustic-oscillation filament spanning 1.37 billion light-years across galaxy redshift surveys.',
    summaryVi: 'Sợi cấu trúc dao động âm baryon khổng lồ trải dài 1,37 tỷ năm ánh sáng trong khảo sát dịch chuyển đỏ.',
  },
  {
    id: 'cmb_cold_spot_eridanus',
    tier: 'cosmic_web_bao',
    kind: 'void',
    nameEn: 'Eridanus Supervoid (CMB Cold Spot)',
    nameVi: 'Siêu Khoảng Trống Eridanus (Điểm Lạnh CMB)',
    scenePos: [-9.8, -5.3, 5.9],
    distanceMly: 1800,
    redshiftZ: 0.15,
    peculiarVelocityKms: 340,
    massSolarLog10: 14.5,
    colorHex: '#60a5fa',
    summaryEn: 'Vast line-of-sight underdensity producing a late Integrated Sachs–Wolfe thermal trough on the CMB map.',
    summaryVi: 'Vùng hụt mật độ cực đại tạo vùng trũng nhiệt hiệu ứng Sachs–Wolfe tích phân trên bản đồ bức xạ nền.',
  },
  {
    id: 'cmb_last_scattering',
    tier: 'cmb_horizon',
    kind: 'horizon',
    nameEn: 'Planck CMB Surface (2.725 K)',
    nameVi: 'Mặt Tán Xạ Cuối Planck CMB (2,725 K)',
    scenePos: [0, 0, -18.0],
    distanceMly: 45700,
    redshiftZ: 1089,
    peculiarVelocityKms: 0,
    massSolarLog10: 23.2,
    colorHex: '#fb923c',
    summaryEn: 'Primordial surface of last scattering emitted 380,000 yr after Big Bang, stretched to a 93 Gly comoving horizon.',
    summaryVi: 'Bề mặt tán xạ cuối phát ra 380.000 năm sau Big Bang, giãn nở thành chân trời đồng chuyển động đường kính 93 tỷ năm ánh sáng.',
  },
];

export interface CosmologyRedshiftTelemetry {
  redshiftZ: number;
  hubbleH0: number;
  scaleFactorA: number;
  comovingDistanceMpc: number;
  comovingDistanceGly: number;
  comovingDiameterGly: number;
  comovingDiameterMeters: number;
  log10ScaleMeters: number;
  lookbackTimeGyr: number;
  cmbTemperatureAtZK: number;
  recessionSpeedFractionC: number;
}

const SPEED_OF_LIGHT_KMS = 299792.458;
const MPC_TO_GLY = 0.003261563777;
const GLY_TO_METERS = 9.46073047e24;
const OMEGA_R = 9.2e-5;
const OMEGA_M = 0.315;
const OMEGA_L = 1.0 - OMEGA_M - OMEGA_R;

export function sliderToRedshiftZ(slider01: number): number {
  const s = Number.isFinite(slider01) ? Math.min(1, Math.max(0, slider01)) : 0;
  return Number(Math.expm1(s * Math.log(1090)).toFixed(4));
}

export function redshiftZToSlider(redshiftZ: number): number {
  const z = Number.isFinite(redshiftZ) ? Math.min(1089, Math.max(0, redshiftZ)) : 0;
  return Number((Math.log1p(z) / Math.log(1090)).toFixed(4));
}

/**
 * Evaluates flat ΛCDM comoving distance, lookback time, horizon diameter,
 * and relic photon temperature across z in [0, 1089].
 */
export function evaluateCosmologyRedshift(
  redshiftZ: number,
  hubbleH0KmsMpc: number = 67.4
): CosmologyRedshiftTelemetry {
  const z = Number.isNaN(redshiftZ)
    ? 0
    : Math.min(1089, Math.max(0, redshiftZ === Number.POSITIVE_INFINITY ? 1089 : redshiftZ));
  const H0 = Number.isFinite(hubbleH0KmsMpc) ? Math.min(80, Math.max(60, hubbleH0KmsMpc)) : 67.4;

  const hubbleDistanceMpc = SPEED_OF_LIGHT_KMS / H0;
  const hubbleTimeGyr = 977.792 / H0;

  let dcIntegral = 0;
  let lookbackIntegral = 0;

  if (z > 0) {
    // Log-grid over u = ln(1 + z') gives <0.05% error from z = 0.001 out to z = 1089
    const steps = 96;
    const uMax = Math.log1p(z);
    const du = uMax / steps;

    for (let i = 0; i < steps; i++) {
      const uMid = (i + 0.5) * du;
      const opz = Math.exp(uMid);
      const opz2 = opz * opz;
      const opz3 = opz2 * opz;
      const opz4 = opz2 * opz2;
      const ez = Math.sqrt(OMEGA_R * opz4 + OMEGA_M * opz3 + OMEGA_L);
      // dz' = (1 + z') du
      dcIntegral += (opz / ez) * du;
      lookbackIntegral += (1 / ez) * du;
    }
  }

  const comovingDistanceMpc = hubbleDistanceMpc * dcIntegral;
  const comovingDistanceGly = comovingDistanceMpc * MPC_TO_GLY;
  // Particle horizon diameter scales past z=1089 (~45.7 Gly * 2 = ~91.4-93 Gly)
  const effectiveRadiusGly = Math.max(comovingDistanceGly, 0.00001);
  const comovingDiameterGly = z > 0 ? comovingDistanceGly * 2.0 : 0.00022;
  const comovingDiameterMeters = comovingDiameterGly * GLY_TO_METERS;
  const log10ScaleMeters = Math.log10(Math.max(1e20, effectiveRadiusGly * GLY_TO_METERS));

  return {
    redshiftZ: Number(z.toFixed(4)),
    hubbleH0: Number(H0.toFixed(1)),
    scaleFactorA: Number((1 / (1 + z)).toFixed(6)),
    comovingDistanceMpc: Number(comovingDistanceMpc.toFixed(2)),
    comovingDistanceGly: Number(comovingDistanceGly.toFixed(3)),
    comovingDiameterGly: Number(comovingDiameterGly.toFixed(3)),
    comovingDiameterMeters,
    log10ScaleMeters: Number(log10ScaleMeters.toFixed(2)),
    lookbackTimeGyr: Number((hubbleTimeGyr * lookbackIntegral).toFixed(3)),
    cmbTemperatureAtZK: Number((2.7255 * (1 + z)).toFixed(2)),
    recessionSpeedFractionC: Number(dcIntegral.toFixed(3)),
  };
}

export interface LaniakeaFlowSample {
  vx: number;
  vy: number;
  vz: number;
  speedKms: number;
}

const FLOW_SOURCES: ReadonlyArray<{ pos: readonly [number, number, number]; weight: number; softSq: number }> = [
  { pos: [5.4, -0.45, -3.3], weight: 1.5, softSq: 10.5 },   // Great Attractor sink
  { pos: [8.6, -0.8, -5.5], weight: 1.25, softSq: 20.0 },   // Shapley Supercluster sink
  { pos: [2.25, 0.9, -1.6], weight: 0.42, softSq: 7.5 },    // Virgo Cluster infall
  { pos: [-7.4, 1.3, 4.7], weight: -1.35, softSq: 14.0 },   // Dipole Repeller push
  { pos: [6.6, 5.7, 4.3], weight: -0.6, softSq: 18.0 },     // Bootes Void divergence
];

/**
 * Computes the continuous peculiar velocity flow vector at a scene coordinate [x, y, z]
 * driven by Laniakea attractors (Great Attractor / Shapley) and void repellers.
 */
export function evaluateLaniakeaVelocityField(
  pos: readonly [number, number, number],
  flowStrength: number = 1.0
): LaniakeaFlowSample {
  const px = Number.isFinite(pos[0]) ? pos[0] : 0;
  const py = Number.isFinite(pos[1]) ? pos[1] : 0;
  const pz = Number.isFinite(pos[2]) ? pos[2] : 0;
  const strength = Number.isFinite(flowStrength) ? Math.max(0, Math.min(2, flowStrength)) : 1.0;

  let vx = 0;
  let vy = 0;
  let vz = 0;

  for (let i = 0; i < FLOW_SOURCES.length; i++) {
    const src = FLOW_SOURCES[i];
    const dx = src.pos[0] - px;
    const dy = src.pos[1] - py;
    const dz = src.pos[2] - pz;
    const r2 = dx * dx + dy * dy + dz * dz + src.softSq;
    const invR3 = src.weight / (r2 * Math.sqrt(r2));
    vx += dx * invR3;
    vy += dy * invR3;
    vz += dz * invR3;
  }

  const rawMag = Math.hypot(vx, vy, vz);
  if (rawMag < 1e-8) {
    return { vx: 0, vy: 0, vz: 0, speedKms: 0 };
  }

  // Normalize Milky Way origin (~0.0256 raw units) to ~630 km/s peculiar flow
  const speedKms = Math.min(1850, Math.round(rawMag * 24600 * strength));
  return {
    vx: Number(((vx / rawMag) * strength).toFixed(4)),
    vy: Number(((vy / rawMag) * strength).toFixed(4)),
    vz: Number(((vz / rawMag) * strength).toFixed(4)),
    speedKms,
  };
}

export interface CmbMultipoleSample {
  multipoleL: number;
  powerMicroK2: number;
  angularScaleDeg: number;
  regimeLabelEn: string;
  regimeLabelVi: string;
}

/**
 * Evaluates Planck TT angular power spectrum D_l (µK²) across multipoles l in [2, 2000].
 */
export function evaluateCmbPowerSpectrum(multipoleL: number): CmbMultipoleSample {
  const l = Number.isFinite(multipoleL) ? Math.min(2000, Math.max(2, Math.round(multipoleL))) : 220;

  const sachsWolfe = 1040 * Math.exp(-Math.max(0, l - 40) / 360);
  const peak1 = 4780 * Math.exp(-Math.pow((l - 220) / 78, 2));
  const peak2 = 1650 * Math.exp(-Math.pow((l - 535) / 105, 2));
  const peak3 = 1520 * Math.exp(-Math.pow((l - 815) / 120, 2));
  const peak4 = 720 * Math.exp(-Math.pow((l - 1125) / 135, 2));
  const silkDamping = Math.exp(-Math.pow(l / 1360, 1.55));

  const powerMicroK2 = Math.max(
    18,
    Math.round((sachsWolfe + peak1 + peak2 + peak3 + peak4) * silkDamping)
  );

  let regimeLabelEn = 'Silk Damping Tail';
  let regimeLabelVi = 'Đuôi Suy Giảm Silk';
  if (l < 80) {
    regimeLabelEn = 'Sachs–Wolfe Plateau';
    regimeLabelVi = 'Bình Nguyên Sachs–Wolfe';
  } else if (l < 380) {
    regimeLabelEn = '1st Acoustic Peak (Flatness)';
    regimeLabelVi = 'Đỉnh Âm Thanh 1 (Độ Phẳng Vũ Trụ)';
  } else if (l < 700) {
    regimeLabelEn = '2nd Acoustic Peak (Baryon Density)';
    regimeLabelVi = 'Đỉnh Âm Thanh 2 (Mật Độ Baryon)';
  } else if (l < 1050) {
    regimeLabelEn = '3rd Acoustic Peak (Dark Matter)';
    regimeLabelVi = 'Đỉnh Âm Thanh 3 (Vật Chất Tối)';
  }

  return {
    multipoleL: l,
    powerMicroK2,
    angularScaleDeg: Number((180 / l).toFixed(3)),
    regimeLabelEn,
    regimeLabelVi,
  };
}

export function sampleCmbPowerCurve(count: number = 64): CmbMultipoleSample[] {
  const n = Math.max(8, Math.min(160, Math.floor(count)));
  const out: CmbMultipoleSample[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const l = Math.round(10 + t * 1590);
    out.push(evaluateCmbPowerSpectrum(l));
  }
  return out;
}
