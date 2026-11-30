export type GalaxyLandmarkId =
  | 'sgr_a_star'
  | 'sol_system'
  | 'alpha_centauri'
  | 'j1407_system'
  | 'wasp_76'
  | 'kepler_186'
  | 'psr_b1257'
  | 'orion_m42'
  | 'crab_m1'
  | 'eagle_m16'
  | 'eta_carinae'
  | 'cygnus_x1'
  | 'omega_centauri'
  | 'hercules_m13';

export type GalaxyLandmarkCategory =
  | 'core'
  | 'solar_system'
  | 'exoplanet'
  | 'nebula'
  | 'compact_star'
  | 'cluster';

export type GalaxyLandmarkActionType =
  | 'exoplanet_atlas'
  | 'relativity_lab'
  | 'stellar_lab'
  | 'solar_system'
  | 'lock_view';

export type GalaxyExoplanetTargetId =
  | 'alpha_centauri'
  | 'j1407_system'
  | 'wasp_76'
  | 'kepler_186'
  | 'psr_b1257';

export type GalaxySpiralArmId =
  | 'sagittarius_carina'
  | 'perseus'
  | 'norma_outer'
  | 'scutum_centaurus';

export interface GalaxyLandmarkSpec {
  id: GalaxyLandmarkId;
  nameVi: string;
  nameEn: string;
  category: GalaxyLandmarkCategory;
  galacticLonDeg: number;
  galacticLatDeg: number;
  distanceFromSunLy: number;
  galactocentricKpc: number;
  scenePosition: readonly [number, number, number];
  localRingMagnified?: boolean;
  actionType: GalaxyLandmarkActionType;
  targetLab?: 'exoplanet_atlas' | 'relativity_lab' | 'stellar_lab';
  exoplanetSystemId?: GalaxyExoplanetTargetId;
  spectralOrClass: string;
  massOrScale: string;
  summaryVi: string;
  summaryEn: string;
  colorHex: string;
}

export interface MilkyWaySpiralArmSpec {
  id: GalaxySpiralArmId;
  armIndex: 0 | 1 | 2 | 3;
  nameVi: string;
  nameEn: string;
  baseAngleRad: number;
  pitchB: number;
  innerRadius: number;
  outerRadius: number;
  colorHex: string;
}

export const SOL_SCENE_POSITION: readonly [number, number, number] = [115, 2, 70];
export const SOL_GALACTOCENTRIC_KPC = 8.178;
export const SOL_SCENE_RADIUS = Math.hypot(SOL_SCENE_POSITION[0], SOL_SCENE_POSITION[2]);
export const SCENE_UNITS_PER_KPC = SOL_SCENE_RADIUS / SOL_GALACTOCENTRIC_KPC;
export const LY_PER_KPC = 3261.563777;
export const SCENE_UNITS_PER_LY = SCENE_UNITS_PER_KPC / LY_PER_KPC;
export const LOCAL_NEIGHBORHOOD_RING_RADIUS = 10.5;
export const MIN_SOL_LANDMARK_SEPARATION = 6.5;

const SOL_TO_GC_AZIMUTH_RAD = Math.atan2(-SOL_SCENE_POSITION[2], -SOL_SCENE_POSITION[0]);

export const GALACTIC_HABITABLE_ZONE = {
  innerKpc: 4,
  outerKpc: 10,
  solGalactocentricKpc: SOL_GALACTOCENTRIC_KPC,
  sceneUnitsPerKpc: SCENE_UNITS_PER_KPC,
  innerSceneRadius: 4 * SCENE_UNITS_PER_KPC,
  outerSceneRadius: 10 * SCENE_UNITS_PER_KPC,
} as const;

export const MILKY_WAY_SPIRAL_ARMS: readonly MilkyWaySpiralArmSpec[] = [
  {
    id: 'sagittarius_carina',
    armIndex: 0,
    nameVi: 'Nhánh Sagittarius-Carina',
    nameEn: 'Sagittarius-Carina Arm',
    baseAngleRad: 0,
    pitchB: 0.21,
    innerRadius: 32,
    outerRadius: 335,
    colorHex: '#f472b6',
  },
  {
    id: 'perseus',
    armIndex: 1,
    nameVi: 'Nhánh Perseus',
    nameEn: 'Perseus Arm',
    baseAngleRad: Math.PI / 2,
    pitchB: 0.21,
    innerRadius: 32,
    outerRadius: 335,
    colorHex: '#38bdf8',
  },
  {
    id: 'norma_outer',
    armIndex: 2,
    nameVi: 'Nhánh Norma-Outer',
    nameEn: 'Norma-Outer Arm',
    baseAngleRad: Math.PI,
    pitchB: 0.21,
    innerRadius: 32,
    outerRadius: 335,
    colorHex: '#a78bfa',
  },
  {
    id: 'scutum_centaurus',
    armIndex: 3,
    nameVi: 'Nhánh Scutum-Centaurus',
    nameEn: 'Scutum-Centaurus Arm',
    baseAngleRad: (3 * Math.PI) / 2,
    pitchB: 0.21,
    innerRadius: 32,
    outerRadius: 335,
    colorHex: '#fbbf24',
  },
] as const;

export function computeSpiralArmCurvePoints(
  arm: MilkyWaySpiralArmSpec,
  segments = 64
): Float32Array {
  const count = Math.max(2, segments);
  const positions = new Float32Array(count * 3);
  const ratioMax = arm.outerRadius / arm.innerRadius;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const r = arm.innerRadius * Math.pow(ratioMax, t);
    const theta = arm.baseAngleRad + (1 / arm.pitchB) * Math.log(r / arm.innerRadius);
    positions[i * 3] = r * Math.cos(theta);
    positions[i * 3 + 1] = 0.35;
    positions[i * 3 + 2] = r * Math.sin(theta);
  }
  return positions;
}

export function galacticToScenePosition(
  galacticLonDeg: number,
  galacticLatDeg: number,
  distanceFromSunLy: number,
  overrideSceneRadius?: number
): readonly [number, number, number] {
  const lRad = (galacticLonDeg * Math.PI) / 180;
  const bRad = (galacticLatDeg * Math.PI) / 180;
  const rScene =
    overrideSceneRadius !== undefined
      ? overrideSceneRadius
      : distanceFromSunLy * SCENE_UNITS_PER_LY;
  const az = SOL_TO_GC_AZIMUTH_RAD + lRad;
  const cosB = Math.cos(bRad);

  return [
    Number((SOL_SCENE_POSITION[0] + rScene * cosB * Math.cos(az)).toFixed(3)),
    Number((SOL_SCENE_POSITION[1] + rScene * Math.sin(bRad)).toFixed(3)),
    Number((SOL_SCENE_POSITION[2] + rScene * cosB * Math.sin(az)).toFixed(3)),
  ] as const;
}

function computeGalactocentricKpc(
  galacticLonDeg: number,
  galacticLatDeg: number,
  distanceFromSunLy: number
): number {
  const dKpc = distanceFromSunLy / LY_PER_KPC;
  const lRad = (galacticLonDeg * Math.PI) / 180;
  const bRad = (galacticLatDeg * Math.PI) / 180;
  const dProj = dKpc * Math.cos(bRad);
  const dz = dKpc * Math.sin(bRad);
  const rSq =
    SOL_GALACTOCENTRIC_KPC * SOL_GALACTOCENTRIC_KPC +
    dProj * dProj -
    2 * SOL_GALACTOCENTRIC_KPC * dProj * Math.cos(lRad) +
    dz * dz;
  return Number(Math.sqrt(Math.max(0, rSq)).toFixed(3));
}

export const MILKY_WAY_LANDMARKS: readonly GalaxyLandmarkSpec[] = [
  {
    id: 'sgr_a_star',
    nameVi: 'Nhân Mã A* (Sagittarius A*)',
    nameEn: 'Sagittarius A* (Galactic Core)',
    category: 'core',
    galacticLonDeg: 359.94,
    galacticLatDeg: -0.05,
    distanceFromSunLy: 26673,
    galactocentricKpc: 0.0,
    scenePosition: [0, 0, 0] as const,
    actionType: 'relativity_lab',
    targetLab: 'relativity_lab',
    spectralOrClass: 'SMBH · Radio/IR',
    massOrScale: '4.297 × 10⁶ M☉',
    summaryVi:
      'Hố đen siêu khối lượng tại tâm Ngân Hà, kèm ngôi sao S2 chuyển động trên quỹ đạo tiến động Schwarzschild chu kỳ 16,05 năm.',
    summaryEn:
      'Supermassive black hole at the Milky Way center with star S2 tracing a 16.05-year relativistic Schwarzschild precessing rosette.',
    colorHex: '#fbbf24',
  },
  {
    id: 'sol_system',
    nameVi: 'Hệ Mặt Trời (Sol)',
    nameEn: 'Solar System (Sol)',
    category: 'solar_system',
    galacticLonDeg: 0.0,
    galacticLatDeg: 0.0,
    distanceFromSunLy: 0,
    galactocentricKpc: SOL_GALACTOCENTRIC_KPC,
    scenePosition: SOL_SCENE_POSITION,
    actionType: 'solar_system',
    spectralOrClass: 'G2V Main Sequence',
    massOrScale: '1.00 M☉ · 8.178 kpc',
    summaryVi:
      'Ngôi sao chủ G2V nằm trong Nhánh Cục Bộ (Orion Spur) thuộc vùng ở được Ngân Hà, quay quanh tâm với chu kỳ ~225 triệu năm.',
    summaryEn:
      'Our G2V host star inside the Orion Spur within the Galactic Habitable Zone, orbiting the core every ~225 Myr.',
    colorHex: '#38bdf8',
  },
  {
    id: 'alpha_centauri',
    nameVi: 'Alpha Centauri AB + Proxima',
    nameEn: 'Alpha Centauri AB + Proxima',
    category: 'exoplanet',
    galacticLonDeg: 315.73,
    galacticLatDeg: -0.68,
    distanceFromSunLy: 4.37,
    galactocentricKpc: computeGalactocentricKpc(315.73, -0.68, 4.37),
    scenePosition: galacticToScenePosition(315.73, -0.68, 4.37, 8.5),
    localRingMagnified: true,
    actionType: 'exoplanet_atlas',
    targetLab: 'exoplanet_atlas',
    exoplanetSystemId: 'alpha_centauri',
    spectralOrClass: 'G2V + K1V + M5.5Ve',
    massOrScale: '2.15 M☉ · Proxima b',
    summaryVi:
      'Hệ ba sao gần Mặt Trời nhất ở khoảng cách 4,37 năm ánh sáng, sở hữu ngoại hành tinh Proxima Centauri b trong vùng ở được.',
    summaryEn:
      'Closest stellar triple system at 4.37 light-years, hosting temperate rocky exoplanet Proxima Centauri b.',
    colorHex: '#34d399',
  },
  {
    id: 'j1407_system',
    nameVi: 'Hệ V1400 Centauri (J1407b)',
    nameEn: 'V1400 Centauri (J1407b)',
    category: 'exoplanet',
    galacticLonDeg: 319.9,
    galacticLatDeg: 20.8,
    distanceFromSunLy: 451,
    galactocentricKpc: computeGalactocentricKpc(319.9, 20.8, 451),
    scenePosition: galacticToScenePosition(319.9, 20.8, 451, 12.2),
    localRingMagnified: true,
    actionType: 'exoplanet_atlas',
    targetLab: 'exoplanet_atlas',
    exoplanetSystemId: 'j1407_system',
    spectralOrClass: 'K5V Pre-MS Star',
    massOrScale: '0.90 M☉ · 37 Super-Rings',
    summaryVi:
      'Sao trẻ mang đồng hành khổng lồ J1407b với hệ 37 vành đai bụi băng rộng 0,6 AU và khe trăng ngoài hành tinh rộng 0,4 AU.',
    summaryEn:
      'Young star hosting super-ringed companion J1407b with 37 concentric rings spanning 0.6 AU and a 0.4 AU exomoon gap.',
    colorHex: '#f59e0b',
  },
  {
    id: 'wasp_76',
    nameVi: 'Hệ WASP-76b (Mưa Sắt Nóng Chảy)',
    nameEn: 'WASP-76b (Molten Iron Rain)',
    category: 'exoplanet',
    galacticLonDeg: 146.5,
    galacticLatDeg: -56.9,
    distanceFromSunLy: 634,
    galactocentricKpc: computeGalactocentricKpc(146.5, -56.9, 634),
    scenePosition: galacticToScenePosition(146.5, -56.9, 634, 10.2),
    localRingMagnified: true,
    actionType: 'exoplanet_atlas',
    targetLab: 'exoplanet_atlas',
    exoplanetSystemId: 'wasp_76',
    spectralOrClass: 'F7V · Ultra-Hot Jupiter',
    massOrScale: '1.46 M☉ · 2400 K Dayside',
    summaryVi:
      'Sao Mộc siêu nóng khóa thủy triều: hơi sắt bốc hơi ở bán cầu ngày 2400 K rồi ngưng tụ thành mưa sắt lỏng bên ranh giới đêm.',
    summaryEn:
      'Tidally locked ultra-hot Jupiter where vaporized iron on the 2400 K dayside condenses into molten iron rain at the evening terminator.',
    colorHex: '#fb7185',
  },
  {
    id: 'kepler_186',
    nameVi: 'Hệ Kepler-186 (5 Hành Tinh Đá)',
    nameEn: 'Kepler-186 (5 Rocky Worlds)',
    category: 'exoplanet',
    galacticLonDeg: 77.7,
    galacticLatDeg: 11.4,
    distanceFromSunLy: 579,
    galactocentricKpc: computeGalactocentricKpc(77.7, 11.4, 579),
    scenePosition: galacticToScenePosition(77.7, 11.4, 579, 11.8),
    localRingMagnified: true,
    actionType: 'exoplanet_atlas',
    targetLab: 'exoplanet_atlas',
    exoplanetSystemId: 'kepler_186',
    spectralOrClass: 'M1V Red Dwarf',
    massOrScale: '0.54 M☉ · Kepler-186f',
    summaryVi:
      'Sao lùn đỏ M1V với 5 hành tinh đá, trong đó Kepler-186f là hành tinh cỡ Trái Đất đầu tiên được xác nhận trong vùng ở được.',
    summaryEn:
      'M1V red dwarf hosting 5 terrestrial planets including Kepler-186f, the first validated Earth-size planet in a habitable zone.',
    colorHex: '#2dd4bf',
  },
  {
    id: 'psr_b1257',
    nameVi: 'Hệ Pulsar PSR B1257+12 (Lich)',
    nameEn: 'PSR B1257+12 Pulsar System',
    category: 'exoplanet',
    galacticLonDeg: 311.3,
    galacticLatDeg: 75.4,
    distanceFromSunLy: 2300,
    galactocentricKpc: computeGalactocentricKpc(311.3, 75.4, 2300),
    scenePosition: galacticToScenePosition(311.3, 75.4, 2300),
    localRingMagnified: false,
    actionType: 'exoplanet_atlas',
    targetLab: 'exoplanet_atlas',
    exoplanetSystemId: 'psr_b1257',
    spectralOrClass: 'Millisecond Pulsar · 6.22 ms',
    massOrScale: '1.4 M☉ · 3 Pulsar Planets',
    summaryVi:
      'Sao neutron quay 161 vòng/giây cùng 3 hành tinh Draugr, Poltergeist và Phobetor được phát hiện qua độ lệch xung radio.',
    summaryEn:
      'Millisecond pulsar spinning at 161 Hz with three pulsar planets (Draugr, Poltergeist, Phobetor) discovered via pulse-timing.',
    colorHex: '#a78bfa',
  },
  {
    id: 'orion_m42',
    nameVi: 'Tinh Vân Lạp Hộ (Orion M42)',
    nameEn: 'Orion Nebula (M42)',
    category: 'nebula',
    galacticLonDeg: 209.01,
    galacticLatDeg: -19.38,
    distanceFromSunLy: 1344,
    galactocentricKpc: computeGalactocentricKpc(209.01, -19.38, 1344),
    scenePosition: galacticToScenePosition(209.01, -19.38, 1344),
    actionType: 'stellar_lab',
    targetLab: 'stellar_lab',
    spectralOrClass: 'H II Region · Trapezium OB',
    massOrScale: '2,000 M☉ · 24 ly wide',
    summaryVi:
      'Vườn ươm sao sáng nhất bầu trời đêm gần Trái Đất, nơi cụm sao Trapezium thắp sáng đám mây hydro ion hóa.',
    summaryEn:
      'Closest massive star-forming H II nursery to Earth, sculpted by intense UV winds from the young Trapezium OB cluster.',
    colorHex: '#f472b6',
  },
  {
    id: 'crab_m1',
    nameVi: 'Tinh Vân Con Cua (Crab M1)',
    nameEn: 'Crab Nebula (M1)',
    category: 'nebula',
    galacticLonDeg: 184.56,
    galacticLatDeg: -5.78,
    distanceFromSunLy: 6500,
    galactocentricKpc: computeGalactocentricKpc(184.56, -5.78, 6500),
    scenePosition: galacticToScenePosition(184.56, -5.78, 6500),
    actionType: 'stellar_lab',
    targetLab: 'stellar_lab',
    spectralOrClass: 'SN 1054 Remnant + PWN',
    massOrScale: '4.6 M☉ · 30.2 Hz Pulsar',
    summaryVi:
      'Tàn tích siêu tân tinh năm 1054 với tinh vân gió xung synchrotron được cung năng lượng bởi sao xung trung tâm 30,2 vòng/giây.',
    summaryEn:
      'Supernova 1054 remnant and synchrotron pulsar wind nebula powered by the central 30.2 Hz Crab Pulsar.',
    colorHex: '#38bdf8',
  },
  {
    id: 'eagle_m16',
    nameVi: 'Tinh Vân Đại Bàng (Eagle M16)',
    nameEn: 'Eagle Nebula (M16)',
    category: 'nebula',
    galacticLonDeg: 16.95,
    galacticLatDeg: 0.79,
    distanceFromSunLy: 5700,
    galactocentricKpc: computeGalactocentricKpc(16.95, 0.79, 5700),
    scenePosition: galacticToScenePosition(16.95, 0.79, 5700),
    actionType: 'stellar_lab',
    targetLab: 'stellar_lab',
    spectralOrClass: 'H II Region · Pillars of Creation',
    massOrScale: '12,000 M☉ · 70 × 55 ly',
    summaryVi:
      'Cụm sao mở trẻ kết hợp Các Cột Trụ Sáng Tạo dài nhiều năm ánh sáng trong nhánh Sagittarius-Carina.',
    summaryEn:
      'Active star-forming nebula in the Sagittarius-Carina Arm famed for the multi-light-year Pillars of Creation.',
    colorHex: '#fb923c',
  },
  {
    id: 'eta_carinae',
    nameVi: 'Eta Carinae (Tinh Vân Homunculus)',
    nameEn: 'Eta Carinae (Homunculus)',
    category: 'compact_star',
    galacticLonDeg: 287.6,
    galacticLatDeg: -0.63,
    distanceFromSunLy: 7500,
    galactocentricKpc: computeGalactocentricKpc(287.6, -0.63, 7500),
    scenePosition: galacticToScenePosition(287.6, -0.63, 7500),
    actionType: 'lock_view',
    spectralOrClass: 'LBV Binary · 5×10⁶ L☉',
    massOrScale: '100 + 30 M☉ · 5.54 yr',
    summaryVi:
      'Hệ sao đôi biến quang xanh sáng cực đại bên bờ bùng nổ siêu tân tinh, bao quanh bởi vỏ lưỡng cực Homunculus sau Đại Phun Trào 1843.',
    summaryEn:
      'Hyper-luminous LBV binary poised on the edge of supernova collapse, shrouded in the bipolar Homunculus lobes ejected in 1843.',
    colorHex: '#facc15',
  },
  {
    id: 'cygnus_x1',
    nameVi: 'Cygnus X-1 (Hố Đen Đôi Tia X)',
    nameEn: 'Cygnus X-1 (X-Ray Binary)',
    category: 'compact_star',
    galacticLonDeg: 71.33,
    galacticLatDeg: 3.07,
    distanceFromSunLy: 7200,
    galactocentricKpc: computeGalactocentricKpc(71.33, 3.07, 7200),
    scenePosition: galacticToScenePosition(71.33, 3.07, 7200),
    actionType: 'relativity_lab',
    targetLab: 'relativity_lab',
    spectralOrClass: 'BH + O9.7Iab Supergiant',
    massOrScale: '21.2 M☉ BH · a* > 0.998',
    summaryVi:
      'Hố đen khối lượng sao đầu tiên được xác nhận, quay cực nhanh gần giới hạn Kerr và hút vật chất từ sao siêu khổng lồ HDE 226868.',
    summaryEn:
      'First confirmed stellar-mass black hole (21.2 M☉), spinning near maximal Kerr limit while accreting wind from supergiant HDE 226868.',
    colorHex: '#f97316',
  },
  {
    id: 'omega_centauri',
    nameVi: 'Cụm Sao Cầu Omega Centauri (NGC 5139)',
    nameEn: 'Omega Centauri (NGC 5139)',
    category: 'cluster',
    galacticLonDeg: 309.1,
    galacticLatDeg: 14.97,
    distanceFromSunLy: 17090,
    galactocentricKpc: computeGalactocentricKpc(309.1, 14.97, 17090),
    scenePosition: galacticToScenePosition(309.1, 14.97, 17090),
    actionType: 'lock_view',
    spectralOrClass: 'Globular Cluster · ~10⁷ Stars',
    massOrScale: '4.0 × 10⁶ M☉ · 172 ly',
    summaryVi:
      'Cụm sao cầu lớn và sáng nhất của Ngân Hà với hơn 10 triệu sao, được cho là nhân tàn dư của một thiên hà lùn bị sáp nhập.',
    summaryEn:
      'Largest and brightest Milky Way globular cluster (~10 million stars), likely the stripped core of an accreted dwarf galaxy.',
    colorHex: '#fde047',
  },
  {
    id: 'hercules_m13',
    nameVi: 'Cụm Sao Cầu Hercules (M13)',
    nameEn: 'Hercules Globular Cluster (M13)',
    category: 'cluster',
    galacticLonDeg: 59.01,
    galacticLatDeg: 40.91,
    distanceFromSunLy: 22200,
    galactocentricKpc: computeGalactocentricKpc(59.01, 40.91, 22200),
    scenePosition: galacticToScenePosition(59.01, 40.91, 22200),
    actionType: 'lock_view',
    spectralOrClass: 'Globular Cluster · Halo',
    massOrScale: '6.0 × 10⁵ M☉ · 145 ly',
    summaryVi:
      'Cụm sao cầu ~300.000 sao nằm cao phía trên đĩa Ngân Hà, đích đến của thông điệp vô tuyến Arecibo năm 1974.',
    summaryEn:
      'Dense halo globular cluster of ~300,000 stars above the galactic plane and target of the 1974 Arecibo interstellar message.',
    colorHex: '#93c5fd',
  },
] as const;

export const S2_ORBITAL_PERIOD_YEARS = 16.05;
export const S2_ECCENTRICITY = 0.8846;
export const S2_REAL_PRECESSION_ARCMIN_PER_ORBIT = 12.1;
export const S2_VISUAL_PRECESSION_RAD_PER_ORBIT = 0.22;
const S2_SEMI_MAJOR_SCENE = 17.5;
const S2_SEMI_MINOR_SCENE = S2_SEMI_MAJOR_SCENE * Math.sqrt(1 - S2_ECCENTRICITY * S2_ECCENTRICITY);
const S2_INCLINATION_RAD = (32 * Math.PI) / 180;
const S2_NODE_RAD = (22 * Math.PI) / 180;
const S2_COS_INC = Math.cos(S2_INCLINATION_RAD);
const S2_SIN_INC = Math.sin(S2_INCLINATION_RAD);
const S2_COS_NODE = Math.cos(S2_NODE_RAD);
const S2_SIN_NODE = Math.sin(S2_NODE_RAD);

export function computeS2PrecessionAngleRad(tYears: number): number {
  const safeT = Number.isFinite(tYears) ? tYears : 0;
  return (safeT / S2_ORBITAL_PERIOD_YEARS) * S2_VISUAL_PRECESSION_RAD_PER_ORBIT;
}

export function computeS2OrbitPoint(
  tYears: number,
  out: [number, number, number] = [0, 0, 0]
): [number, number, number] {
  const safeT = Number.isFinite(tYears) ? tYears : 0;
  const meanAnomaly = ((2 * Math.PI) / S2_ORBITAL_PERIOD_YEARS) * safeT;

  let eccentricAnomaly = meanAnomaly;
  for (let i = 0; i < 5; i++) {
    const f = eccentricAnomaly - S2_ECCENTRICITY * Math.sin(eccentricAnomaly) - meanAnomaly;
    const fp = 1 - S2_ECCENTRICITY * Math.cos(eccentricAnomaly);
    eccentricAnomaly -= f / Math.max(1e-6, fp);
  }

  const xOrb = S2_SEMI_MAJOR_SCENE * (Math.cos(eccentricAnomaly) - S2_ECCENTRICITY);
  const zOrb = S2_SEMI_MINOR_SCENE * Math.sin(eccentricAnomaly);

  // Relativistic Schwarzschild prograde periapsis precession
  const omega = computeS2PrecessionAngleRad(safeT);
  const cosW = Math.cos(omega);
  const sinW = Math.sin(omega);
  const xRot = xOrb * cosW - zOrb * sinW;
  const zRot = xOrb * sinW + zOrb * cosW;

  // Apply orbital inclination and ascending node orientation
  const yInc = zRot * S2_SIN_INC;
  const zInc = zRot * S2_COS_INC;

  out[0] = xRot * S2_COS_NODE - zInc * S2_SIN_NODE;
  out[1] = yInc;
  out[2] = xRot * S2_SIN_NODE + zInc * S2_COS_NODE;
  return out;
}

export function getGalaxyLandmarkById(id: GalaxyLandmarkId): GalaxyLandmarkSpec {
  return MILKY_WAY_LANDMARKS.find((l) => l.id === id) ?? MILKY_WAY_LANDMARKS[0];
}
