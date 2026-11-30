export const SPECTRAL_SPECIES_LIST = [
  'H2O',
  'CO2',
  'O2',
  'O3',
  'CH4',
  'NH3',
  'SO2',
  'Na',
] as const;

export type SpectralSpecies = (typeof SPECTRAL_SPECIES_LIST)[number];

export interface SpectralAbsorptionBand {
  species: SpectralSpecies;
  wavelengthUm: number;
  widthUm: number;
  depth: number; // 0..0.95 fractional absorption dip
  labelVi: string;
  labelEn: string;
}

export interface PlanetarySpectrumProfile {
  bodyId: string;
  nameVi: string;
  nameEn: string;
  continuumBase: number; // baseline reflectance [0.05..0.95]
  uvSlope: number; // blue/UV rolloff
  irThermalRise: number; // thermal emission rise > 5 um
  bands: SpectralAbsorptionBand[];
  summaryVi: string;
  summaryEn: string;
}

export const PLANETARY_SPECTRA: Record<string, PlanetarySpectrumProfile> = {
  earth: {
    bodyId: 'earth',
    nameVi: 'Trái Đất (Dấu ấn sinh học)',
    nameEn: 'Earth (Biosignature Reference)',
    continuumBase: 0.42,
    uvSlope: 0.32,
    irThermalRise: 0.14,
    bands: [
      { species: 'O3', wavelengthUm: 0.32, widthUm: 0.08, depth: 0.62, labelVi: 'Ozon UV (Hartley-Huggins)', labelEn: 'O₃ UV Hartley Cutoff' },
      { species: 'O2', wavelengthUm: 0.76, widthUm: 0.05, depth: 0.58, labelVi: 'Vạch Oxy sinh học A-band (0.76 µm)', labelEn: 'O₂ A-Band Biosignature (0.76 µm)' },
      { species: 'H2O', wavelengthUm: 1.4, widthUm: 0.25, depth: 0.68, labelVi: 'Hơi nước H₂O cận hồng ngoại', labelEn: 'H₂O Near-IR Vapor Band' },
      { species: 'H2O', wavelengthUm: 2.7, widthUm: 0.4, depth: 0.78, labelVi: 'Hấp thụ mạnh H₂O (2.7 µm)', labelEn: 'Strong H₂O Fundamental (2.7 µm)' },
      { species: 'CH4', wavelengthUm: 3.3, widthUm: 0.22, depth: 0.34, labelVi: 'Metan sinh học CH₄ (3.3 µm)', labelEn: 'Biogenic CH₄ (3.3 µm)' },
      { species: 'H2O', wavelengthUm: 6.3, widthUm: 0.85, depth: 0.82, labelVi: 'Dải rung H₂O (6.3 µm)', labelEn: 'H₂O Bending Mode (6.3 µm)' },
      { species: 'CH4', wavelengthUm: 7.7, widthUm: 0.5, depth: 0.42, labelVi: 'Metan CH₄ (7.7 µm)', labelEn: 'CH₄ Deformation (7.7 µm)' },
      { species: 'O3', wavelengthUm: 9.6, widthUm: 0.65, depth: 0.72, labelVi: 'Dấu ấn Ozon tầng bình lưu (9.6 µm)', labelEn: 'Stratospheric O₃ Signature (9.6 µm)' },
      { species: 'CO2', wavelengthUm: 15.0, widthUm: 1.4, depth: 0.85, labelVi: 'Dải CO₂ sâu (15 µm)', labelEn: 'CO₂ Bending Band (15 µm)' },
    ],
    summaryVi: 'Cặp O₂ + O₃ cùng CH₄ và H₂O tạo dấu ấn sinh học không cân bằng đặc trưng.',
    summaryEn: 'Coexisting O₂, O₃, H₂O and trace CH₄ form Earth’s disequilibrium biosignature.',
  },
  venus: {
    bodyId: 'venus',
    nameVi: 'Sao Kim',
    nameEn: 'Venus',
    continuumBase: 0.76,
    uvSlope: 0.48,
    irThermalRise: 0.1,
    bands: [
      { species: 'SO2', wavelengthUm: 0.34, widthUm: 0.09, depth: 0.56, labelVi: 'Hấp thụ UV SO₂ & chất ẩn mây (0.34 µm)', labelEn: 'SO₂ UV & Unknown Cloud Absorber' },
      { species: 'CO2', wavelengthUm: 2.0, widthUm: 0.22, depth: 0.68, labelVi: 'CO₂ (2.0 µm)', labelEn: 'CO₂ Overtone (2.0 µm)' },
      { species: 'H2O', wavelengthUm: 2.55, widthUm: 0.2, depth: 0.26, labelVi: 'Vết hơi nước cực khô H₂O', labelEn: 'Trace H₂O Beneath Sulfuric Clouds' },
      { species: 'CO2', wavelengthUm: 4.3, widthUm: 0.45, depth: 0.92, labelVi: 'CO₂ bão hòa cực mạnh (4.3 µm)', labelEn: 'Saturated CO₂ Fundamental (4.3 µm)' },
      { species: 'SO2', wavelengthUm: 7.3, widthUm: 0.6, depth: 0.64, labelVi: 'Khí núi lửa SO₂ (7.3 µm)', labelEn: 'Volcanic SO₂ Band (7.3 µm)' },
      { species: 'CO2', wavelengthUm: 15.0, widthUm: 1.6, depth: 0.94, labelVi: 'Dải nhà kính CO₂ (15 µm)', labelEn: 'CO₂ Greenhouse Core (15 µm)' },
    ],
    summaryVi: 'Phản xạ mây axit sunfuric rất cao kèm vạch CO₂ dày đặc và SO₂ tầng trên.',
    summaryEn: 'High sulfuric-cloud albedo carved by saturated CO₂ and upper-cloud SO₂.',
  },
  mars: {
    bodyId: 'mars',
    nameVi: 'Sao Hỏa',
    nameEn: 'Mars',
    continuumBase: 0.28,
    uvSlope: 0.22,
    irThermalRise: 0.18,
    bands: [
      { species: 'CO2', wavelengthUm: 1.6, widthUm: 0.16, depth: 0.42, labelVi: 'CO₂ khí quyển mỏng (1.6 µm)', labelEn: 'Thin CO₂ Atmosphere (1.6 µm)' },
      { species: 'CO2', wavelengthUm: 2.0, widthUm: 0.22, depth: 0.64, labelVi: 'CO₂ (2.0 µm)', labelEn: 'CO₂ Triplet (2.0 µm)' },
      { species: 'H2O', wavelengthUm: 2.9, widthUm: 0.35, depth: 0.32, labelVi: 'Khoáng vật ngậm nước & băng H₂O', labelEn: 'Hydrated Minerals & H₂O Ice' },
      { species: 'CO2', wavelengthUm: 4.3, widthUm: 0.45, depth: 0.86, labelVi: 'Vạch CO₂ chính (4.3 µm)', labelEn: 'Primary CO₂ Band (4.3 µm)' },
      { species: 'CH4', wavelengthUm: 3.31, widthUm: 0.14, depth: 0.1, labelVi: 'Vết metan biến thiên theo mùa (ppb)', labelEn: 'Seasonal Trace CH₄ Spike' },
      { species: 'CO2', wavelengthUm: 14.9, widthUm: 1.3, depth: 0.88, labelVi: 'Dải CO₂ 15 µm', labelEn: 'CO₂ 15 µm Band' },
    ],
    summaryVi: 'Nền đỏ oxit sắt + vạch hấp thụ CO₂ nổi bật ở 2.0, 4.3 và 15 µm.',
    summaryEn: 'Iron-oxide surface continuum dominated by thin CO₂ bands at 2.0, 4.3 & 15 µm.',
  },
  jupiter: {
    bodyId: 'jupiter',
    nameVi: 'Sao Mộc',
    nameEn: 'Jupiter',
    continuumBase: 0.56,
    uvSlope: 0.28,
    irThermalRise: 0.24,
    bands: [
      { species: 'CH4', wavelengthUm: 0.89, widthUm: 0.09, depth: 0.68, labelVi: 'Dải Metan CH₄ 889 nm', labelEn: 'CH₄ 889 nm Filter Band' },
      { species: 'CH4', wavelengthUm: 2.3, widthUm: 0.35, depth: 0.78, labelVi: 'CH₄ (2.3 µm)', labelEn: 'CH₄ Deep Absorption (2.3 µm)' },
      { species: 'NH3', wavelengthUm: 3.0, widthUm: 0.3, depth: 0.62, labelVi: 'Mây Amoniac NH₃ (3.0 µm)', labelEn: 'NH₃ Ammonia Ice Cloud (3.0 µm)' },
      { species: 'H2O', wavelengthUm: 5.0, widthUm: 0.45, depth: 0.45, labelVi: 'Cửa sổ nhiệt sâu 5 µm & H₂O', labelEn: '5 µm Deep Thermal Window & H₂O' },
      { species: 'CH4', wavelengthUm: 7.7, widthUm: 0.6, depth: 0.74, labelVi: 'CH₄ tầng bình lưu (7.7 µm)', labelEn: 'Stratospheric CH₄ (7.7 µm)' },
      { species: 'NH3', wavelengthUm: 10.5, widthUm: 0.9, depth: 0.72, labelVi: 'Dải NH₃ đặc trưng (10.5 µm)', labelEn: 'NH₃ Ammonia Band (10.5 µm)' },
    ],
    summaryVi: 'Phổ đậm CH₄ và NH₃ cùng cửa sổ bức xạ nhiệt sâu tại 5 µm.',
    summaryEn: 'Strong CH₄ and NH₃ bands plus the 5 µm deep-troposphere thermal window.',
  },
  saturn: {
    bodyId: 'saturn',
    nameVi: 'Sao Thổ',
    nameEn: 'Saturn',
    continuumBase: 0.52,
    uvSlope: 0.3,
    irThermalRise: 0.18,
    bands: [
      { species: 'CH4', wavelengthUm: 0.89, widthUm: 0.09, depth: 0.66, labelVi: 'Metan CH₄ 889 nm', labelEn: 'CH₄ 889 nm Band' },
      { species: 'NH3', wavelengthUm: 2.0, widthUm: 0.2, depth: 0.48, labelVi: 'Amoniac NH₃ (2.0 µm)', labelEn: 'NH₃ (2.0 µm)' },
      { species: 'H2O', wavelengthUm: 3.1, widthUm: 0.35, depth: 0.52, labelVi: 'Băng nước H₂O từ vành đai', labelEn: 'Ring Water-Ice 3.1 µm' },
      { species: 'CH4', wavelengthUm: 7.7, widthUm: 0.65, depth: 0.76, labelVi: 'Metan (7.7 µm)', labelEn: 'CH₄ (7.7 µm)' },
      { species: 'NH3', wavelengthUm: 10.5, widthUm: 0.95, depth: 0.64, labelVi: 'Amoniac NH₃ (10.5 µm)', labelEn: 'NH₃ (10.5 µm)' },
    ],
    summaryVi: 'Amoniac và metan kết hợp băng nước H₂O từ hệ thống vành đai.',
    summaryEn: 'Atmospheric CH₄/NH₃ blended with 3 µm water-ice absorption from rings.',
  },
  uranus: {
    bodyId: 'uranus',
    nameVi: 'Sao Thiên Vương',
    nameEn: 'Uranus',
    continuumBase: 0.58,
    uvSlope: 0.1,
    irThermalRise: 0.08,
    bands: [
      { species: 'CH4', wavelengthUm: 0.62, widthUm: 0.08, depth: 0.54, labelVi: 'Hấp thụ ánh đỏ CH₄ (619 nm)', labelEn: 'Red-Light CH₄ Absorption (619 nm)' },
      { species: 'CH4', wavelengthUm: 0.89, widthUm: 0.1, depth: 0.84, labelVi: 'Metan sâu 889 nm', labelEn: 'Deep CH₄ 889 nm' },
      { species: 'CH4', wavelengthUm: 1.65, widthUm: 0.25, depth: 0.86, labelVi: 'Metan (1.65 µm)', labelEn: 'CH₄ (1.65 µm)' },
      { species: 'CH4', wavelengthUm: 7.7, widthUm: 0.7, depth: 0.78, labelVi: 'CH₄ (7.7 µm)', labelEn: 'CH₄ (7.7 µm)' },
    ],
    summaryVi: 'Hấp thụ Metan cực sâu từ 0.6 µm tạo màu xanh lơ đặc trưng.',
    summaryEn: 'Extreme methane absorption redward of 0.6 µm gives its cyan hue.',
  },
  neptune: {
    bodyId: 'neptune',
    nameVi: 'Sao Hải Vương',
    nameEn: 'Neptune',
    continuumBase: 0.54,
    uvSlope: 0.08,
    irThermalRise: 0.12,
    bands: [
      { species: 'CH4', wavelengthUm: 0.62, widthUm: 0.08, depth: 0.6, labelVi: 'CH₄ (619 nm)', labelEn: 'CH₄ (619 nm)' },
      { species: 'CH4', wavelengthUm: 0.89, widthUm: 0.11, depth: 0.88, labelVi: 'CH₄ 889 nm (lộ mây cao)', labelEn: 'CH₄ 889 nm (High Methane Cirrus)' },
      { species: 'CH4', wavelengthUm: 2.3, widthUm: 0.35, depth: 0.88, labelVi: 'CH₄ (2.3 µm)', labelEn: 'CH₄ (2.3 µm)' },
      { species: 'CH4', wavelengthUm: 7.7, widthUm: 0.75, depth: 0.82, labelVi: 'CH₄ bình lưu (7.7 µm)', labelEn: 'Stratospheric CH₄ (7.7 µm)' },
    ],
    summaryVi: 'Hấp thụ metan sâu hơn cả Sao Thiên Vương kèm phát xạ tầng bình lưu ấm.',
    summaryEn: 'Deep methane bands paired with stronger stratospheric thermal emission.',
  },
  titan: {
    bodyId: 'titan',
    nameVi: 'Vệ tinh Titan',
    nameEn: 'Titan',
    continuumBase: 0.34,
    uvSlope: 0.55,
    irThermalRise: 0.15,
    bands: [
      { species: 'CH4', wavelengthUm: 0.89, widthUm: 0.1, depth: 0.62, labelVi: 'Cửa sổ/hấp thụ CH₄ (0.89 µm)', labelEn: 'CH₄ Window/Band (0.89 µm)' },
      { species: 'CH4', wavelengthUm: 2.2, widthUm: 0.25, depth: 0.72, labelVi: 'CH₄ (2.2 µm)', labelEn: 'CH₄ (2.2 µm)' },
      { species: 'H2O', wavelengthUm: 3.1, widthUm: 0.28, depth: 0.24, labelVi: 'Băng nước nền bề mặt', labelEn: 'Surface Water-Ice Bedrock' },
      { species: 'CH4', wavelengthUm: 7.7, widthUm: 0.65, depth: 0.78, labelVi: 'Metan tầng mù (7.7 µm)', labelEn: 'Stratospheric CH₄ (7.7 µm)' },
    ],
    summaryVi: 'Sương mù tholin hấp thụ mạnh UV/lam và vạch metan dày đặc ở cận hồng ngoại.',
    summaryEn: 'Tholin aerosol UV absorption combined with dense methane bands.',
  },
  io: {
    bodyId: 'io',
    nameVi: 'Vệ tinh Io',
    nameEn: 'Io',
    continuumBase: 0.62,
    uvSlope: 0.45,
    irThermalRise: 0.38,
    bands: [
      { species: 'Na', wavelengthUm: 0.589, widthUm: 0.04, depth: 0.46, labelVi: 'Đám mây Natri D-doublet (0.589 µm)', labelEn: 'Sodium Cloud D-Doublet (0.589 µm)' },
      { species: 'SO2', wavelengthUm: 4.08, widthUm: 0.28, depth: 0.82, labelVi: 'Băng sương SO₂ núi lửa (4.08 µm)', labelEn: 'Volcanic SO₂ Frost Band (4.08 µm)' },
      { species: 'SO2', wavelengthUm: 7.35, widthUm: 0.55, depth: 0.76, labelVi: 'Khí phun SO₂ (7.35 µm)', labelEn: 'SO₂ Plume Gas (7.35 µm)' },
    ],
    summaryVi: 'Độc nhất với băng SO₂ núi lửa (4.08 µm), Na ngoại quyển (589 nm) và nhiệt dung nham 5 µm.',
    summaryEn: 'Dominated by volcanic SO₂ frost (4.08 µm), sodium cloud (589 nm) & 5 µm lava glow.',
  },
  mercury: {
    bodyId: 'mercury',
    nameVi: 'Sao Thủy',
    nameEn: 'Mercury',
    continuumBase: 0.14,
    uvSlope: 0.15,
    irThermalRise: 0.42,
    bands: [
      { species: 'Na', wavelengthUm: 0.589, widthUm: 0.04, depth: 0.38, labelVi: 'Đuôi Natri ngoại quyển (589 nm)', labelEn: 'Exospheric Sodium Tail (589 nm)' },
    ],
    summaryVi: 'Độ phản chiếu thấp (~0.14) tăng dần sang hồng ngoại nhiệt kèm vạch Natri.',
    summaryEn: 'Low-albedo silicate regolith with strong IR thermal rise & 589 nm Na.',
  },
  moon: {
    bodyId: 'moon',
    nameVi: 'Mặt Trăng',
    nameEn: 'The Moon',
    continuumBase: 0.16,
    uvSlope: 0.14,
    irThermalRise: 0.28,
    bands: [
      { species: 'Na', wavelengthUm: 0.589, widthUm: 0.04, depth: 0.22, labelVi: 'Ngoại quyển Natri loãng (589 nm)', labelEn: 'Tenuous Sodium Exosphere (589 nm)' },
      { species: 'H2O', wavelengthUm: 2.85, widthUm: 0.22, depth: 0.24, labelVi: 'Vạch OH/H₂O trên regolith (2.85 µm)', labelEn: 'Regolith OH/H₂O Hydration (2.85 µm)' },
    ],
    summaryVi: 'Phổ đất đá silicat khô kèm vết hydrat hóa 2.85 µm (SOFIA/Chandrayaan).',
    summaryEn: 'Silicate regolith slope with subtle 2.85 µm OH/H₂O signature.',
  },
  dwarf_pluto: {
    bodyId: 'dwarf_pluto',
    nameVi: 'Hành tinh lùn Pluto',
    nameEn: 'Dwarf Planet Pluto',
    continuumBase: 0.55,
    uvSlope: 0.3,
    irThermalRise: 0.04,
    bands: [
      { species: 'CH4', wavelengthUm: 1.66, widthUm: 0.22, depth: 0.72, labelVi: 'Băng Metan (1.66 µm)', labelEn: 'CH₄ Ice Band (1.66 µm)' },
      { species: 'CH4', wavelengthUm: 2.3, widthUm: 0.28, depth: 0.78, labelVi: 'Băng Metan (2.3 µm)', labelEn: 'CH₄ Ice Band (2.3 µm)' },
      { species: 'H2O', wavelengthUm: 3.1, widthUm: 0.3, depth: 0.42, labelVi: 'Băng nước nền núi Tenzing', labelEn: 'Water-Ice Bedrock (3.1 µm)' },
    ],
    summaryVi: 'Băng CH₄, N₂, CO phủ trên nền băng nước H₂O.',
    summaryEn: 'Volatile CH₄/N₂/CO frosts resting atop water-ice bedrock.',
  },
};

export function getPlanetarySpectrum(bodyId: string): PlanetarySpectrumProfile {
  return PLANETARY_SPECTRA[bodyId] ?? PLANETARY_SPECTRA.earth;
}

export function sampleSpectrumCurve(bodyId: string, wavelengthUm: number): number {
  const profile = getPlanetarySpectrum(bodyId);
  const w = Math.max(0.3, Math.min(15.0, Number.isFinite(wavelengthUm) ? wavelengthUm : 0.55));

  // Smooth continuum: UV rolloff below 0.55 um + gentle thermal rise beyond 5 um
  const uvAtten = w < 0.55 ? 1.0 - profile.uvSlope * ((0.55 - w) / 0.25) : 1.0;
  const irBoost = w > 5.0 ? profile.irThermalRise * ((w - 5.0) / 10.0) : 0.0;
  let value = profile.continuumBase * Math.max(0.15, uvAtten) + irBoost;

  for (const band of profile.bands) {
    const z = (w - band.wavelengthUm) / Math.max(0.02, band.widthUm);
    const absorption = band.depth * Math.exp(-0.5 * z * z);
    value *= 1.0 - absorption;
  }

  return Math.max(0.01, Math.min(1.0, Number(value.toFixed(4))));
}
