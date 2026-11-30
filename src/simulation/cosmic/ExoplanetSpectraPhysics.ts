/**
 * Pure deterministic JWST Exoplanet Transmission Spectroscopy Retrieval (0.6..12 um).
 * Completely isolated from earlier Wave 10 catalogs.
 * Zero external API calls, zero module-level THREE allocations, NaN/Inf guarded.
 */

export type ExoplanetTargetId =
  | 'trappist_1e'
  | 'k2_18b'
  | 'lhs_1140b'
  | 'toi_270d'
  | 'wasp_39b'
  | 'archean_earth';

export const EXOPLANET_TARGET_IDS: ReadonlyArray<ExoplanetTargetId> = [
  'trappist_1e',
  'k2_18b',
  'lhs_1140b',
  'toi_270d',
  'wasp_39b',
  'archean_earth',
];

export type TransmissionMoleculeId =
  | 'H2O'
  | 'CH4'
  | 'CO2'
  | 'O3'
  | 'DMS'
  | 'N2O'
  | 'NH3'
  | 'SO2'
  | 'CO';

export const TRANSMISSION_MOLECULE_IDS: ReadonlyArray<TransmissionMoleculeId> = [
  'H2O',
  'CH4',
  'CO2',
  'O3',
  'DMS',
  'N2O',
  'NH3',
  'SO2',
  'CO',
];

export type JwstInstrumentId = 'NIRSpec PRISM' | 'MIRI LRS';

export interface MoleculeSpectralBand {
  centerUm: number;
  sigmaUm: number;
  strengthPpm: number;
}

export interface MoleculeBandMeta {
  id: TransmissionMoleculeId;
  formula: string;
  nameEn: string;
  nameVi: string;
  colorHex: string;
  keyBandsUm: ReadonlyArray<number>;
  bands: ReadonlyArray<MoleculeSpectralBand>;
}

export const TRANSMISSION_MOLECULES: Record<TransmissionMoleculeId, MoleculeBandMeta> = {
  H2O: {
    id: 'H2O',
    formula: 'H₂O',
    nameEn: 'Water Vapor',
    nameVi: 'Hơi nước (H₂O)',
    colorHex: '#38bdf8',
    keyBandsUm: [1.4, 1.9, 2.7, 6.3],
    bands: [
      { centerUm: 1.4, sigmaUm: 0.14, strengthPpm: 160 },
      { centerUm: 1.9, sigmaUm: 0.16, strengthPpm: 190 },
      { centerUm: 2.7, sigmaUm: 0.22, strengthPpm: 230 },
      { centerUm: 6.3, sigmaUm: 0.28, strengthPpm: 210 },
    ],
  },
  CH4: {
    id: 'CH4',
    formula: 'CH₄',
    nameEn: 'Methane',
    nameVi: 'Khí Mê-tan (CH₄)',
    colorHex: '#f59e0b',
    keyBandsUm: [1.66, 2.3, 3.32, 7.7],
    bands: [
      { centerUm: 1.66, sigmaUm: 0.12, strengthPpm: 145 },
      { centerUm: 2.3, sigmaUm: 0.15, strengthPpm: 185 },
      { centerUm: 3.32, sigmaUm: 0.16, strengthPpm: 265 },
      { centerUm: 7.7, sigmaUm: 0.28, strengthPpm: 245 },
    ],
  },
  CO2: {
    id: 'CO2',
    formula: 'CO₂',
    nameEn: 'Carbon Dioxide',
    nameVi: 'Cacbon Đioxit (CO₂)',
    colorHex: '#f43f5e',
    keyBandsUm: [2.0, 4.3, 9.4],
    bands: [
      { centerUm: 2.0, sigmaUm: 0.12, strengthPpm: 160 },
      { centerUm: 4.3, sigmaUm: 0.18, strengthPpm: 340 },
      { centerUm: 9.4, sigmaUm: 0.24, strengthPpm: 140 },
    ],
  },
  O3: {
    id: 'O3',
    formula: 'O₃',
    nameEn: 'Ozone (Photochemical O₂)',
    nameVi: 'Ozon (Dấu hiệu O₂)',
    colorHex: '#a78bfa',
    keyBandsUm: [0.62, 4.75, 9.6],
    bands: [
      { centerUm: 0.62, sigmaUm: 0.1, strengthPpm: 110 },
      { centerUm: 4.75, sigmaUm: 0.16, strengthPpm: 135 },
      { centerUm: 9.6, sigmaUm: 0.26, strengthPpm: 255 },
    ],
  },
  DMS: {
    id: 'DMS',
    formula: 'DMS',
    nameEn: 'Dimethyl Sulfide (Marine Bio)',
    nameVi: 'Dimethyl Sulfide (Sinh học biển)',
    colorHex: '#10b981',
    keyBandsUm: [3.4, 6.9],
    bands: [
      { centerUm: 3.4, sigmaUm: 0.14, strengthPpm: 155 },
      { centerUm: 6.9, sigmaUm: 0.22, strengthPpm: 175 },
    ],
  },
  N2O: {
    id: 'N2O',
    formula: 'N₂O',
    nameEn: 'Nitrous Oxide',
    nameVi: 'Khí N₂O (Sinh quyển)',
    colorHex: '#ec4899',
    keyBandsUm: [4.5, 7.8],
    bands: [
      { centerUm: 4.5, sigmaUm: 0.15, strengthPpm: 145 },
      { centerUm: 7.8, sigmaUm: 0.24, strengthPpm: 165 },
    ],
  },
  NH3: {
    id: 'NH3',
    formula: 'NH₃',
    nameEn: 'Ammonia',
    nameVi: 'Amoniac (NH₃)',
    colorHex: '#2dd4bf',
    keyBandsUm: [1.5, 10.5],
    bands: [
      { centerUm: 1.5, sigmaUm: 0.12, strengthPpm: 120 },
      { centerUm: 10.5, sigmaUm: 0.3, strengthPpm: 220 },
    ],
  },
  SO2: {
    id: 'SO2',
    formula: 'SO₂',
    nameEn: 'Sulfur Dioxide (Photochem)',
    nameVi: 'Lưu huỳnh Đioxit (SO₂)',
    colorHex: '#eab308',
    keyBandsUm: [4.0, 7.3, 8.7],
    bands: [
      { centerUm: 4.0, sigmaUm: 0.14, strengthPpm: 210 },
      { centerUm: 7.3, sigmaUm: 0.22, strengthPpm: 240 },
      { centerUm: 8.7, sigmaUm: 0.24, strengthPpm: 185 },
    ],
  },
  CO: {
    id: 'CO',
    formula: 'CO',
    nameEn: 'Carbon Monoxide',
    nameVi: 'Cacbon Monoxit (CO)',
    colorHex: '#fb923c',
    keyBandsUm: [2.35, 4.67],
    bands: [
      { centerUm: 2.35, sigmaUm: 0.12, strengthPpm: 130 },
      { centerUm: 4.67, sigmaUm: 0.16, strengthPpm: 215 },
    ],
  },
};

export interface ExoplanetRetrievalTargetSpec {
  id: ExoplanetTargetId;
  nameEn: string;
  nameVi: string;
  starType: string;
  equilibriumTempK: number;
  baseDepthPpm: number;
  scaleHeightFactor: number;
  sigmaPpm: number;
  colorHex: string;
  trueAbundances: Record<TransmissionMoleculeId, number>;
  trueMolecules: ReadonlyArray<TransmissionMoleculeId>;
  summaryEn: string;
  summaryVi: string;
}

export const EXOPLANET_RETRIEVAL_TARGETS: Record<ExoplanetTargetId, ExoplanetRetrievalTargetSpec> = {
  trappist_1e: {
    id: 'trappist_1e',
    nameEn: 'TRAPPIST-1e',
    nameVi: 'TRAPPIST-1e (Đất đá Ôn hòa)',
    starType: 'M8V (2566 K)',
    equilibriumTempK: 251,
    baseDepthPpm: 4820,
    scaleHeightFactor: 0.95,
    sigmaPpm: 42,
    colorHex: '#38bdf8',
    trueAbundances: { H2O: 0.9, CH4: 0.72, CO2: 0.88, O3: 0.65, DMS: 0, N2O: 0.35, NH3: 0, SO2: 0, CO: 0 },
    trueMolecules: ['H2O', 'CH4', 'CO2', 'O3'],
    summaryEn: 'Temperate Earth-sized rocky planet: simultaneous CH4 + O3/CO2 disequilibrium points to possible surface habitability.',
    summaryVi: 'Hành tinh đất đá cỡ Trái Đất: cặp CH4 + O3/CO2 mất cân bằng nhiệt động là ứng viên dấu hiệu sinh học.',
  },
  k2_18b: {
    id: 'k2_18b',
    nameEn: 'K2-18b (Hycean)',
    nameVi: 'K2-18b (Đại dương Hycean)',
    starType: 'M2.5V (3457 K)',
    equilibriumTempK: 255,
    baseDepthPpm: 2940,
    scaleHeightFactor: 1.35,
    sigmaPpm: 36,
    colorHex: '#10b981',
    trueAbundances: { H2O: 0.78, CH4: 1.0, CO2: 0.92, O3: 0, DMS: 0.78, N2O: 0, NH3: 0, SO2: 0, CO: 0 },
    trueMolecules: ['H2O', 'CH4', 'CO2', 'DMS'],
    summaryEn: 'Hycean sub-Neptune with H2-rich envelope: strong CH4 (3.3/7.7 um), CO2 (4.3 um), and tentative DMS (3.4/6.9 um) bands.',
    summaryVi: 'Thế giới Hycean giàu H2: nổi bật vạch CH4 (3,3/7,7 um), CO2 (4,3 um) và ứng viên sinh học biển DMS (3,4/6,9 um).',
  },
  lhs_1140b: {
    id: 'lhs_1140b',
    nameEn: 'LHS 1140b (Ocean World)',
    nameVi: 'LHS 1140b (Thế giới Nước)',
    starType: 'M4.5V (3216 K)',
    equilibriumTempK: 226,
    baseDepthPpm: 2480,
    scaleHeightFactor: 1.05,
    sigmaPpm: 38,
    colorHex: '#60a5fa',
    trueAbundances: { H2O: 1.0, CH4: 0.25, CO2: 0.85, O3: 0, DMS: 0, N2O: 0, NH3: 0, SO2: 0, CO: 0 },
    trueMolecules: ['H2O', 'CO2'],
    summaryEn: 'Dense N2/H2O super-Earth with a likely substellar liquid ocean; strong H2O and CO2 without thick CH4 haze.',
    summaryVi: 'Siêu Trái Đất giàu nước và N2 với đại dương dưới điểm dưới sao; rõ vạch H2O và CO2.',
  },
  toi_270d: {
    id: 'toi_270d',
    nameEn: 'TOI-270d',
    nameVi: 'TOI-270d (Tiểu Hải Vương)',
    starType: 'M3V (3506 K)',
    equilibriumTempK: 340,
    baseDepthPpm: 3410,
    scaleHeightFactor: 1.25,
    sigmaPpm: 40,
    colorHex: '#f59e0b',
    trueAbundances: { H2O: 0.92, CH4: 0.88, CO2: 0.74, O3: 0, DMS: 0, N2O: 0, NH3: 0.3, SO2: 0, CO: 0.48 },
    trueMolecules: ['H2O', 'CH4', 'CO2', 'CO'],
    summaryEn: 'Warm sub-Neptune showing mixed steam H2O, CH4, CO2, and CO chemistry in a deep H2 atmosphere.',
    summaryVi: 'Tiểu Hải Vương ấm giàu hơi nước H2O, CH4, CO2 và CO trong khí quyển H2 sâu.',
  },
  wasp_39b: {
    id: 'wasp_39b',
    nameEn: 'WASP-39b (Hot Saturn)',
    nameVi: 'WASP-39b (Sao Thổ Nóng)',
    starType: 'G8V (5400 K)',
    equilibriumTempK: 1120,
    baseDepthPpm: 21200,
    scaleHeightFactor: 1.75,
    sigmaPpm: 58,
    colorHex: '#eab308',
    trueAbundances: { H2O: 0.96, CH4: 0, CO2: 1.0, O3: 0, DMS: 0, N2O: 0, NH3: 0, SO2: 0.94, CO: 0.76 },
    trueMolecules: ['H2O', 'CO2', 'SO2', 'CO'],
    summaryEn: 'Benchmark hot Saturn with confirmed photochemical SO2 (4.0/7.3/8.7 um), towering CO2 (4.3 um), H2O, and CO.',
    summaryVi: 'Hành tinh chuẩn mực xác nhận SO2 quang hóa (4,0/7,3/8,7 um) cùng đỉnh CO2 khổng lồ (4,3 um), H2O và CO.',
  },
  archean_earth: {
    id: 'archean_earth',
    nameEn: 'Archean Earth (2.8 Ga)',
    nameVi: 'Trái Đất Thái cổ (2,8 tỷ năm)',
    starType: 'G2V (5600 K)',
    equilibriumTempK: 278,
    baseDepthPpm: 1960,
    scaleHeightFactor: 1.02,
    sigmaPpm: 35,
    colorHex: '#c084fc',
    trueAbundances: { H2O: 0.85, CH4: 0.94, CO2: 0.9, O3: 0, DMS: 0.42, N2O: 0.48, NH3: 0.4, SO2: 0, CO: 0.35 },
    trueMolecules: ['H2O', 'CH4', 'CO2', 'N2O'],
    summaryEn: 'Early anoxic Earth analog dominated by microbial CH4 haze, volcanic CO2, water vapor, and trace biogenic N2O/NH3.',
    summaryVi: 'Mô phỏng Trái Đất cổ đại kỵ khí: dày đặc CH4 vi sinh, CO2 núi lửa, H2O và dấu vết N2O/NH3.',
  },
};

export interface TransmissionBin {
  wavelengthUm: number;
  instrument: JwstInstrumentId;
  observedPpm: number;
  modelPpm: number;
  sigmaPpm: number;
  residualPpm: number;
  dominantMolecule: TransmissionMoleculeId | 'continuum';
  moleculeContributions: Record<TransmissionMoleculeId, number>;
}

export interface BandAttribution {
  molecule: TransmissionMoleculeId;
  peakWavelengthUm: number;
  peakStrengthPpm: number;
  isActive: boolean;
  inGroundTruth: boolean;
}

export interface TransmissionRetrievalResult {
  planet: ExoplanetRetrievalTargetSpec;
  activeMolecules: TransmissionMoleculeId[];
  bins: TransmissionBin[];
  bandAttributions: BandAttribution[];
  chiSquared: number;
  degreesOfFreedom: number;
  reducedChiSquared: number;
  fitQualityPct: number;
  minPpm: number;
  maxPpm: number;
  dmsDetectedInModel: boolean;
  dmsBandsUm: readonly [3.4, 6.9];
}

function deterministicScatter(seedKey: number): number {
  const s = Math.sin(seedKey * 12.9898 + 78.233) * 43758.5453;
  const frac = s - Math.floor(s);
  return (frac - 0.5) * 1.4; // Bounded +-0.7 sigma realistic JWST scatter
}

function evaluateMoleculeContributionAtWavelength(
  mol: TransmissionMoleculeId,
  wavelengthUm: number,
  abundance: number,
  scaleHeightFactor: number
): number {
  if (abundance <= 0) return 0;
  const meta = TRANSMISSION_MOLECULES[mol];
  let sum = 0;
  for (const band of meta.bands) {
    const z = (wavelengthUm - band.centerUm) / band.sigmaUm;
    sum += Math.exp(-0.5 * z * z) * band.strengthPpm;
  }
  return sum * abundance * scaleHeightFactor;
}

/**
 * Computes synthetic JWST NIRSpec PRISM (0.6..5.3 um) + MIRI LRS (5.3..12.0 um)
 * transmission spectrum retrieval and chi-squared goodness-of-fit for 6 exoplanets & 9 molecules.
 */
export function computeTransmissionRetrieval(
  planetId: ExoplanetTargetId,
  activeMoleculesInput: ReadonlyArray<TransmissionMoleculeId> | ReadonlySet<TransmissionMoleculeId>
): TransmissionRetrievalResult {
  const planet = EXOPLANET_RETRIEVAL_TARGETS[planetId] ?? EXOPLANET_RETRIEVAL_TARGETS.k2_18b;
  const activeSet = new Set<TransmissionMoleculeId>(
    Array.from(activeMoleculesInput).filter((m): m is TransmissionMoleculeId =>
      Object.prototype.hasOwnProperty.call(TRANSMISSION_MOLECULES, m)
    )
  );
  const activeMolecules = TRANSMISSION_MOLECULE_IDS.filter((m) => activeSet.has(m));

  const bins: TransmissionBin[] = [];
  const stepCount = 115; // 0.60 .. 12.00 um in 0.10 um steps
  const planetIndex = EXOPLANET_TARGET_IDS.indexOf(planet.id) + 1;

  let chiSquared = 0;
  let minPpm = Infinity;
  let maxPpm = -Infinity;

  const peakAttr: Record<TransmissionMoleculeId, { wl: number; ppm: number }> = {
    H2O: { wl: 2.7, ppm: 0 },
    CH4: { wl: 3.32, ppm: 0 },
    CO2: { wl: 4.3, ppm: 0 },
    O3: { wl: 9.6, ppm: 0 },
    DMS: { wl: 3.4, ppm: 0 },
    N2O: { wl: 7.8, ppm: 0 },
    NH3: { wl: 10.5, ppm: 0 },
    SO2: { wl: 7.3, ppm: 0 },
    CO: { wl: 4.67, ppm: 0 },
  };

  for (let i = 0; i < stepCount; i++) {
    const wl = Number((0.6 + i * 0.1).toFixed(2));
    const instrument: JwstInstrumentId = wl <= 5.3 ? 'NIRSpec PRISM' : 'MIRI LRS';
    // MIRI LRS slightly higher uncertainty at > 8 um
    const sigmaPpm = Number((planet.sigmaPpm * (wl > 8.0 ? 1.25 : 1.0)).toFixed(1));

    // Rayleigh slope in short optical/near-IR + baseline transit depth
    const rayleighPpm = 55 * Math.pow(0.6 / Math.max(0.6, wl), 2.2) * planet.scaleHeightFactor;

    let observedFeaturePpm = rayleighPpm;
    for (const mol of TRANSMISSION_MOLECULE_IDS) {
      const trueAbund = planet.trueAbundances[mol] ?? 0;
      observedFeaturePpm += evaluateMoleculeContributionAtWavelength(
        mol,
        wl,
        trueAbund,
        planet.scaleHeightFactor
      );
    }

    const noise = deterministicScatter(planetIndex * 1000 + i) * sigmaPpm * 0.55;
    const observedPpm = Number((planet.baseDepthPpm + observedFeaturePpm + noise).toFixed(1));

    let modelFeaturePpm = rayleighPpm;
    let dominantMolecule: TransmissionMoleculeId | 'continuum' = 'continuum';
    let bestContrib = 18;

    const moleculeContributions = {} as Record<TransmissionMoleculeId, number>;

    for (const mol of TRANSMISSION_MOLECULE_IDS) {
      const isActive = activeSet.has(mol);
      // Use planet's physical abundance template when matched, or a nominal 0.75 forward-model template when mismatched
      const modelAbund = isActive ? Math.max(0.68, planet.trueAbundances[mol] || 0.72) : 0;
      const contrib = evaluateMoleculeContributionAtWavelength(
        mol,
        wl,
        modelAbund,
        planet.scaleHeightFactor
      );
      moleculeContributions[mol] = Number(contrib.toFixed(1));
      modelFeaturePpm += contrib;

      if (contrib > bestContrib) {
        bestContrib = contrib;
        dominantMolecule = mol;
      }
      if (contrib > peakAttr[mol].ppm) {
        peakAttr[mol] = { wl, ppm: Number(contrib.toFixed(1)) };
      }
    }

    const modelPpm = Number((planet.baseDepthPpm + modelFeaturePpm).toFixed(1));
    const residualPpm = Number((observedPpm - modelPpm).toFixed(1));
    const normRes = residualPpm / Math.max(1, sigmaPpm);
    chiSquared += normRes * normRes;

    if (observedPpm < minPpm) minPpm = observedPpm;
    if (modelPpm < minPpm) minPpm = modelPpm;
    if (observedPpm > maxPpm) maxPpm = observedPpm;
    if (modelPpm > maxPpm) maxPpm = modelPpm;

    bins.push({
      wavelengthUm: wl,
      instrument,
      observedPpm,
      modelPpm,
      sigmaPpm,
      residualPpm,
      dominantMolecule,
      moleculeContributions,
    });
  }

  const degreesOfFreedom = Math.max(1, bins.length - Math.max(1, activeMolecules.length));
  const reducedChiSquared = Number((chiSquared / degreesOfFreedom).toFixed(2));
  const fitQualityPct = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-Math.max(0, reducedChiSquared - 0.8) * 0.22))));

  const bandAttributions: BandAttribution[] = TRANSMISSION_MOLECULE_IDS.map((mol) => ({
    molecule: mol,
    peakWavelengthUm: peakAttr[mol].wl,
    peakStrengthPpm: peakAttr[mol].ppm,
    isActive: activeSet.has(mol),
    inGroundTruth: (planet.trueAbundances[mol] ?? 0) > 0.15,
  }));

  return {
    planet,
    activeMolecules,
    bins,
    bandAttributions,
    chiSquared: Number(chiSquared.toFixed(1)),
    degreesOfFreedom,
    reducedChiSquared,
    fitQualityPct,
    minPpm: Number(minPpm.toFixed(1)),
    maxPpm: Number(maxPpm.toFixed(1)),
    dmsDetectedInModel: activeSet.has('DMS'),
    dmsBandsUm: [3.4, 6.9],
  };
}
