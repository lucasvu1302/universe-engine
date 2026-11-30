/**
 * Pure deterministic physics calculators and astronomical catalogs
 * for Next-Gen Astrophysics Suite (F49–F70).
 * 100% offline, zero external APIs, NaN/Inf guarded.
 */

export type NextGenCategoryId = 'optics_observational' | 'extreme_propulsion' | 'neighborhood_deep';

export type NextGenLabModeId =
  | 'jwst_psf_optics'
  | 'exoplanet_biosignature'
  | 'solar_core_fusion'
  | 'eht_vlbi_array'
  | 'cosmic_ray_shower'
  | 'alma_protoplanetary'
  | 'cepheid_ladder'
  | 'microlensing_rogue'
  | 'relativistic_starbow'
  | 'alcubierre_warp'
  | 'space_elevator_tether'
  | 'interstellar_propulsion'
  | 'penrose_ergosphere'
  | 'hawking_evaporation'
  | 'circumbinary_worlds'
  | 'nearby_stars_20ly'
  | 'exotic_exoplanets_12'
  | 'exo_sky_planetarium'
  | 'seti_drake_arecibo'
  | 'deep_field_3d';

export const DEFAULT_NEXT_GEN_LAB_MODE: NextGenLabModeId = 'jwst_psf_optics';

export interface NextGenCategoryMeta {
  id: NextGenCategoryId;
  labelEn: string;
  labelVi: string;
  accentHex: string;
}

export interface NextGenLabModeMeta {
  id: NextGenLabModeId;
  featureCode: string;
  category: NextGenCategoryId;
  titleEn: string;
  titleVi: string;
  subtitleEn: string;
  subtitleVi: string;
  summaryEn: string;
  summaryVi: string;
  cameraPose: {
    position: [number, number, number];
    target: [number, number, number];
  };
}

export const NEXT_GEN_CATEGORIES: ReadonlyArray<NextGenCategoryMeta> = [
  {
    id: 'optics_observational',
    labelEn: 'Optics & Obs',
    labelVi: 'Quang học & Quan sát',
    accentHex: '#38bdf8',
  },
  {
    id: 'extreme_propulsion',
    labelEn: 'Extreme & Drive',
    labelVi: 'Vật lý Cực hạn',
    accentHex: '#a78bfa',
  },
  {
    id: 'neighborhood_deep',
    labelEn: 'Stars & Deep',
    labelVi: 'Lân cận & Trường sâu',
    accentHex: '#34d399',
  },
];

export const NEXT_GEN_LAB_MODES: ReadonlyArray<NextGenLabModeMeta> = [
  {
    id: 'jwst_psf_optics',
    featureCode: 'F49',
    category: 'optics_observational',
    titleEn: 'JWST 18-Hex PSF Optics',
    titleVi: 'Quang học Gương Lục giác JWST',
    subtitleEn: '6-Spike Hexagonal Diffraction & Strehl',
    subtitleVi: 'Nhiễu xạ 6 tia lục giác & Tỉ số Strehl',
    summaryEn: 'Co-phasing 18 gold-coated beryllium hexagons produces JWST signature 6-fold + secondary-strut diffraction spikes.',
    summaryVi: 'Đồng pha 18 gương lục giác mạ vàng tạo nhiễu xạ 6 tia đặc trưng cùng tia phụ từ thanh đỡ gương thứ cấp.',
    cameraPose: { position: [0, 2.5, 16.5], target: [0, 0, 0] },
  },
  {
    id: 'exoplanet_biosignature',
    featureCode: 'F50',
    category: 'optics_observational',
    titleEn: 'Exoplanet Biosignatures',
    titleVi: 'Quang phổ Sinh học Ngoại hành tinh',
    subtitleEn: 'H2O, CH4, CO2 & O3 Transit Lines',
    subtitleVi: 'Vạch hấp thụ truyền qua H2O, CH4, CO2, O3',
    summaryEn: 'Starlight filtering through an exoplanet limb imprints molecular absorption bands across NIRSpec and MIRI wavelengths.',
    summaryVi: 'Ánh sao xuyên qua rìa khí quyển ngoại hành tinh để lại dấu vân tay hấp thụ phân tử trên dải hồng ngoại.',
    cameraPose: { position: [0, 3.2, 16.0], target: [0, 0, 0] },
  },
  {
    id: 'solar_core_fusion',
    featureCode: 'F51',
    category: 'optics_observational',
    titleEn: 'Solar Core Fusion Walk',
    titleVi: 'Nhiệt hạch Lõi & Bước ngẫu nhiên',
    subtitleEn: '2.3s Neutrino vs 100k-yr Photon',
    subtitleVi: 'Neutrino 2.3s vs Photon 100 nghìn năm',
    summaryEn: 'Fusion neutrinos stream straight out of the solar core at light speed while gamma photons random-walk through dense plasma.',
    summaryVi: 'Neutrino thoát thẳng khỏi lõi Mặt Trời trong 2.3 giây, còn photon phải tán xạ hàng trăm nghìn năm mới tới quang cầu.',
    cameraPose: { position: [0, 4.5, 17.0], target: [0, 0, 0] },
  },
  {
    id: 'eht_vlbi_array',
    featureCode: 'F52',
    category: 'optics_observational',
    titleEn: 'EHT VLBI Aperture Array',
    titleVi: 'Giao thoa Vô tuyến EHT (VLBI)',
    subtitleEn: 'Earth-Diameter (u,v) Synthesis',
    subtitleVi: 'Tổng hợp khẩu độ (u,v) cỡ Trái Đất',
    summaryEn: 'Synchronizing millimeter dishes across continents via Earth rotation fills the (u,v) Fourier plane to resolve M87* and Sgr A*.',
    summaryVi: 'Liên kết kính thiên văn toàn cầu nhờ Trái Đất tự quay để lấp đầy mặt phẳng (u,v), chụp bóng chân trời sự kiện.',
    cameraPose: { position: [0, 5.2, 17.5], target: [0, 0, 0] },
  },
  {
    id: 'cosmic_ray_shower',
    featureCode: 'F53',
    category: 'optics_observational',
    titleEn: '10^20 eV Air Shower',
    titleVi: 'Mưa Tia Vũ trụ 10^20 eV',
    subtitleEn: 'Cherenkov & Muon Atmospheric Cascade',
    subtitleVi: 'Thác hạt Muon & Bức xạ Cherenkov',
    summaryEn: 'An ultra-high-energy cosmic proton slams into upper nitrogen, triggering billions of secondary leptons and blue Cherenkov light.',
    summaryVi: 'Proton năng lượng siêu cao va vào khí quyển trên, tạo thác hàng tỷ hạt thứ cấp và nón ánh sáng Cherenkov xanh.',
    cameraPose: { position: [0, 3.8, 17.5], target: [0, 0, 0] },
  },
  {
    id: 'alma_protoplanetary',
    featureCode: 'F54',
    category: 'optics_observational',
    titleEn: 'ALMA Protoplanetary Disk',
    titleVi: 'Đĩa Tiền hành tinh ALMA',
    subtitleEn: 'HL Tauri Resonant Gap Carving',
    subtitleVi: 'Khe hở cộng hưởng & Bẫy bụi HL Tauri',
    summaryEn: 'Growing protoplanets carve concentric dust gaps via Hill-sphere gravity and trap millimeter pebbles at outer pressure bumps.',
    summaryVi: 'Hành tinh sơ khai quét sạch rãnh bụi theo bán kính Hill và gom hạt bụi milimet ở các vành áp suất.',
    cameraPose: { position: [0, 10.5, 16.5], target: [0, -0.4, 0] },
  },
  {
    id: 'cepheid_ladder',
    featureCode: 'F55',
    category: 'optics_observational',
    titleEn: 'Cepheid Distance Ladder',
    titleVi: 'Thang Khoảng cách Cepheid - Ia',
    subtitleEn: 'Leavitt Period-Luminosity & H0',
    subtitleVi: 'Định luật Chu kỳ-Độ sáng Leavitt',
    summaryEn: 'Pulsating Cepheids calibrate Type Ia supernovae across megaparsecs, revealing the local-vs-CMB Hubble tension.',
    summaryVi: 'Sao biến quang Cepheid hiệu chuẩn siêu tân tinh Ia qua hàng triệu parsec, làm lộ rõ độ lệch hằng số Hubble.',
    cameraPose: { position: [0, 4.2, 18.0], target: [0, 0, 0] },
  },
  {
    id: 'microlensing_rogue',
    featureCode: 'F56',
    category: 'optics_observational',
    titleEn: 'Rogue Microlensing',
    titleVi: 'Vi thấu kính Hấp dẫn Hành tinh Lang thang',
    subtitleEn: 'Paczynski Einstein-Ring Magnification',
    subtitleVi: 'Đường cong khuếch đại Paczynski',
    summaryEn: 'An unseen rogue planet drifts across a distant star, bending background light into an Einstein ring and a symmetric flux spike.',
    summaryVi: 'Hành tinh lang thang tối đi ngang trước ngôi sao xa tạo vòng Einstein và đỉnh sáng đối xứng đặc trưng.',
    cameraPose: { position: [0, 3.0, 17.0], target: [0, 0, 0] },
  },
  {
    id: 'relativistic_starbow',
    featureCode: 'F57',
    category: 'extreme_propulsion',
    titleEn: 'Relativistic Starbow',
    titleVi: 'Cầu vồng Sao Tương đối tính',
    subtitleEn: 'Aberration & Doppler Shift (0.1c–0.9995c)',
    subtitleVi: 'Quang sai & Dịch chuyển Doppler',
    summaryEn: 'Near light speed, relativistic aberration collapses the entire sky forward into a glowing Doppler-shifted bow.',
    summaryVi: 'Khi tiến gần tốc độ ánh sáng, quang sai dồn toàn bộ bầu trời về phía trước thành vầng cầu vồng Doppler rực rỡ.',
    cameraPose: { position: [0, 1.5, 15.5], target: [0, 0, 0] },
  },
  {
    id: 'alcubierre_warp',
    featureCode: 'F58',
    category: 'extreme_propulsion',
    titleEn: 'Alcubierre Warp Metric',
    titleVi: 'Bong bóng Không-Thời gian Alcubierre',
    subtitleEn: 'Front Contraction & Aft Expansion',
    subtitleVi: 'Co không gian trước & Giãn phía sau',
    summaryEn: 'A toroidal negative-energy ring contracts spacetime ahead of the ship and expands it astern while the cabin stays flat.',
    summaryVi: 'Vành năng lượng âm làm co không-thời gian phía mũi tàu và giãn phía đuôi trong khi khoang lái đứng yên phẳng.',
    cameraPose: { position: [5.0, 8.5, 16.5], target: [0, 0, 0] },
  },
  {
    id: 'space_elevator_tether',
    featureCode: 'F59',
    category: 'extreme_propulsion',
    titleEn: 'GEO Space Elevator',
    titleVi: 'Thang máy Không gian Địa tĩnh',
    subtitleEn: '35,786 km Tension & Coriolis Bow',
    subtitleVi: 'Lực căng 35,786 km & Độ võng Coriolis',
    summaryEn: 'Anchored on the equator and balanced past 35,786 km GEO, a carbon tether deflects laterally under climber Coriolis torque.',
    summaryVi: 'Neo tại xích đạo và kéo dài qua quỹ đạo địa tĩnh 35,786 km, dây cáp bị uốn cong do lực Coriolis khi thang leo.',
    cameraPose: { position: [0, 5.5, 18.5], target: [0, 0, 0] },
  },
  {
    id: 'interstellar_propulsion',
    featureCode: 'F60',
    category: 'extreme_propulsion',
    titleEn: 'Interstellar Drives',
    titleVi: 'Động cơ Du hành Liên sao',
    subtitleEn: 'Antimatter vs Starshot vs Bussard',
    subtitleVi: 'Phản vật chất vs Cánh buồm Laser vs Bussard',
    summaryEn: 'Compare relativistic travel time and Lorentz time dilation across beamed-laser sails, pion rockets, and magnetic scoops.',
    summaryVi: 'So sánh thời gian bay và giãn nở thời gian giữa buồm laser Starshot, tên lửa phản vật chất và phễu Bussard.',
    cameraPose: { position: [0, 4.0, 17.0], target: [0, 0, 0] },
  },
  {
    id: 'penrose_ergosphere',
    featureCode: 'F61',
    category: 'extreme_propulsion',
    titleEn: 'Kerr Penrose Ergosphere',
    titleVi: 'Vùng Ergosphere & Hiệu ứng Penrose',
    subtitleEn: 'Frame Dragging & 29% Spin Extraction',
    subtitleVi: 'Kéo hệ quy chiếu & Khai thác năng lượng quay',
    summaryEn: 'Inside a spinning black hole ergosphere, negative-energy fragments sacrifice angular momentum to boost escaping payloads.',
    summaryVi: 'Trong vùng ergosphere quanh lỗ đen quay, mảnh mang năng lượng âm bị nuốt để đẩy phần còn lại văng ra mạnh hơn.',
    cameraPose: { position: [0, 8.0, 16.5], target: [0, 0, 0] },
  },
  {
    id: 'hawking_evaporation',
    featureCode: 'F62',
    category: 'extreme_propulsion',
    titleEn: 'Hawking Evaporation',
    titleVi: 'Bức xạ Bốc hơi Hawking',
    subtitleEn: 'T ~ 1/M Black Hole Finale Flash',
    subtitleVi: 'Nhiệt độ T ~ 1/M & Vụ nổ cuối cùng',
    summaryEn: 'As quantum radiation drains black hole mass, Hawking temperature climbs inversely until the final millisecond gamma flash.',
    summaryVi: 'Khi bức xạ lượng tử rút cạn khối lượng lỗ đen, nhiệt độ tăng nghịch đảo tới khoảnh khắc lóe tia gamma cuối.',
    cameraPose: { position: [0, 4.2, 15.5], target: [0, 0, 0] },
  },
  {
    id: 'circumbinary_worlds',
    featureCode: 'F63',
    category: 'extreme_propulsion',
    titleEn: 'Circumbinary Worlds',
    titleVi: 'Hành tinh Hệ Sao Đôi',
    subtitleEn: 'S-Type vs P-Type Stability Zones',
    subtitleVi: 'Vùng ổn định S-Type & P-Type (Tatooine)',
    summaryEn: 'Holman-Wiegert resonance defines where habitable planets survive around one star (S-type) or both stars (P-type).',
    summaryVi: 'Giới hạn ổn định Holman-Wiegert xác định nơi hành tinh sống sót quanh một sao (S-type) hoặc cả hai sao (P-type).',
    cameraPose: { position: [0, 11.5, 17.0], target: [0, -0.3, 0] },
  },
  {
    id: 'nearby_stars_20ly',
    featureCode: 'F64',
    category: 'neighborhood_deep',
    titleEn: '50 Nearby Stars (<=20 ly)',
    titleVi: '50 Ngôi sao Lân cận (<=20 ly)',
    subtitleEn: '3D Solar Neighborhood Atlas',
    subtitleVi: 'Bản đồ 3D vùng lân cận Mặt Trời',
    summaryEn: 'Real 3D positions of 50 stellar systems within 20 light-years of Sol, from Alpha Centauri and Barnard to Tau Ceti.',
    summaryVi: 'Vị trí 3D thực của 50 hệ sao trong bán kính 20 năm ánh sáng quanh Mặt Trời, từ Alpha Centauri đến Tau Ceti.',
    cameraPose: { position: [0, 7.5, 19.5], target: [0, 0, 0] },
  },
  {
    id: 'exotic_exoplanets_12',
    featureCode: 'F65',
    category: 'neighborhood_deep',
    titleEn: '12 Exotic Exoplanets',
    titleVi: '12 Ngoại hành tinh Kỳ dị',
    subtitleEn: 'Mega-Rings, Lava Worlds & Iron Rain',
    subtitleVi: 'Siêu vành đai, Biển dung nham & Mưa sắt',
    summaryEn: 'Explore J1407b colossal rings, 55 Cancri e magma oceans, WASP-76b iron rain, HD 189733b silicate glass winds, and more.',
    summaryVi: 'Khám phá siêu vành J1407b, đại dương dung nham 55 Cancri e, mưa sắt WASP-76b và gió thủy tinh HD 189733b.',
    cameraPose: { position: [0, 4.5, 16.0], target: [0, 0, 0] },
  },
  {
    id: 'exo_sky_planetarium',
    featureCode: 'F66',
    category: 'neighborhood_deep',
    titleEn: 'Exo-Sky Planetarium',
    titleVi: 'Bầu trời từ Ngoại hành tinh',
    subtitleEn: 'Sol Magnitude & Distorted Constellations',
    subtitleVi: 'Độ sáng Mặt Trời & Chòm sao Biến dạng',
    summaryEn: 'Re-project bright stars from any nearby system to view Sol as an alien star and watch familiar constellations warp.',
    summaryVi: 'Chiếu lại bầu trời từ một ngôi sao lân cận để ngắm Mặt Trời ở phương đối diện và thấy các chòm sao bị kéo lệch.',
    cameraPose: { position: [0, 4.0, 17.5], target: [0, 0, 0] },
  },
  {
    id: 'seti_drake_arecibo',
    featureCode: 'F67',
    category: 'neighborhood_deep',
    titleEn: 'SETI Arecibo & Drake',
    titleVi: 'Thông điệp Arecibo & Phương trình Drake',
    subtitleEn: '23x73 Semiprime Grid & N Calculator',
    subtitleVi: 'Lưới nhị phân 23x73 & Tính toán N',
    summaryEn: 'Inspect the 1,679-bit 1974 Arecibo interstellar bitmap in 3D and tune Drake parameters to estimate Galactic civilizations.',
    summaryVi: 'Quan sát lưới 1,679 bit của thông điệp Arecibo 1974 và điều chỉnh tham số Drake ước tính số nền văn minh.',
    cameraPose: { position: [0, 1.5, 17.0], target: [0, 0, 0] },
  },
  {
    id: 'deep_field_3d',
    featureCode: 'F70',
    category: 'neighborhood_deep',
    titleEn: '3D Deep Field Cone',
    titleVi: 'Trường sâu Vũ trụ 3D (Hubble/JWST)',
    subtitleEn: 'z = 0.2 to 14 Lookback Light-Cone',
    subtitleVi: 'Nón ánh sáng dịch chuyển đỏ z = 0.2..14',
    summaryEn: 'Fly through a z-layered Hubble/JWST pencil-beam cone showing cosmological lookback time and Lyman-break galaxy reddening.',
    summaryVi: 'Xuyên qua nón quan sát trường sâu theo dịch chuyển đỏ z, thể hiện thời gian nhìn ngược quá khứ và sắc đỏ thiên hà sơ khai.',
    cameraPose: { position: [8.5, 4.5, 18.5], target: [0, 0, 0] },
  },
];

export function safeFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

export function clampFinite(value: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, v));
}

export function getNextGenModeMeta(id: NextGenLabModeId): NextGenLabModeMeta {
  return NEXT_GEN_LAB_MODES.find((m) => m.id === id) ?? NEXT_GEN_LAB_MODES[0];
}

/* ============================================================================
 * F49: JWST 18-Hexagonal Mirror PSF & Diffraction
 * ========================================================================== */

export interface JwstHexSegment {
  index: number;
  ring: 1 | 2;
  q: number;
  r: number;
  xMeters: number;
  yMeters: number;
}

const SQRT3 = Math.sqrt(3);
const HEX_PITCH_M = 1.32;

function buildJwstHexSegments(): JwstHexSegment[] {
  const coords: Array<{ q: number; r: number; ring: 1 | 2 }> = [];
  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      const s = -q - r;
      const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
      if (dist === 1 || dist === 2) {
        coords.push({ q, r, ring: dist as 1 | 2 });
      }
    }
  }
  return coords.map((c, index) => {
    const xMeters = HEX_PITCH_M * (c.q + c.r * 0.5);
    const yMeters = HEX_PITCH_M * ((SQRT3 * 0.5) * c.r);
    return {
      index,
      ring: c.ring,
      q: c.q,
      r: c.r,
      xMeters: Number(xMeters.toFixed(4)),
      yMeters: Number(yMeters.toFixed(4)),
    };
  });
}

export const JWST_HEX_SEGMENTS: ReadonlyArray<JwstHexSegment> = buildJwstHexSegments();

export interface JwstPsfState {
  wavelengthUm: number;
  tiltErrorNm: number;
  pistonErrorMm: number;
  angularResolutionArcsec: number;
  strehlRatio: number;
  airyCoreRadiusPx: number;
  spikeContrast: number;
  coPhased: boolean;
}

export function evaluateJwstPsf(
  wavelengthUm: number,
  tiltErrorNm: number,
  pistonErrorMm: number
): JwstPsfState {
  const lam = clampFinite(wavelengthUm, 0.6, 28.0, 2.0);
  const tilt = clampFinite(tiltErrorNm, 0, 400, 18);
  const piston = clampFinite(pistonErrorMm, 0, 2.0, 0.02);

  // Diffraction limit: 1.22 * lambda / 6.5m in arcseconds
  const lamMeters = lam * 1e-6;
  const angularResolutionArcsec = (1.22 * lamMeters / 6.5) * 206264.806;

  // Combined wavefront OPD error (Marechal approximation)
  const rmsOpdNm = Math.sqrt(tilt * tilt + Math.pow(piston * 140, 2));
  const phaseRad = (2 * Math.PI * rmsOpdNm) / (lam * 1000);
  const strehlRatio = Math.exp(-phaseRad * phaseRad);
  const airyCoreRadiusPx = Math.max(1.5, lam * 1.45);
  const spikeContrast = clampFinite(strehlRatio * 0.92, 0.08, 1.0, 0.9);

  return {
    wavelengthUm: Number(lam.toFixed(2)),
    tiltErrorNm: Number(tilt.toFixed(1)),
    pistonErrorMm: Number(piston.toFixed(3)),
    angularResolutionArcsec: Number(angularResolutionArcsec.toFixed(4)),
    strehlRatio: Number(clampFinite(strehlRatio, 0.01, 1.0, 0.9).toFixed(3)),
    airyCoreRadiusPx: Number(airyCoreRadiusPx.toFixed(2)),
    spikeContrast: Number(spikeContrast.toFixed(3)),
    coPhased: strehlRatio >= 0.8,
  };
}

/**
 * Generates a normalized 2D PSF intensity buffer (0..1) with 6-fold hex spikes + 3-strut secondary spikes.
 */
export function sampleJwstPsfGrid(
  size: number,
  wavelengthUm: number,
  tiltErrorNm: number
): Float32Array {
  const dim = Math.max(16, Math.min(128, Math.round(safeFinite(size, 64))));
  const out = new Float32Array(dim * dim);
  const psf = evaluateJwstPsf(wavelengthUm, tiltErrorNm, 0.02);
  const half = (dim - 1) * 0.5;
  const coreScale = 0.055 * (2.0 / Math.max(0.6, psf.wavelengthUm));
  const defocusSpread = 1 + (1 - psf.strehlRatio) * 3.8;

  for (let y = 0; y < dim; y++) {
    for (let x = 0; x < dim; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const r = Math.hypot(dx, dy);
      const theta = Math.atan2(dy, dx);

      // Airy central lobe + rings
      const u = (r / coreScale) / defocusSpread;
      const airy = u < 0.05 ? 1.0 : Math.pow(Math.sin(u * 2.4) / (u * 2.4), 2);

      // 6-fold hexagonal edge diffraction spikes (every 60 deg)
      const hexAlign = Math.pow(Math.abs(Math.cos(3 * theta)), 34);
      const hexSpikes = hexAlign * Math.exp(-r * 2.1) * psf.spikeContrast * 0.85;

      // Secondary mirror 3-strut vertical/120-deg spikes (perpendicular to struts -> 6 faint rays offset 30 deg)
      const strutAlign = Math.pow(Math.abs(Math.sin(3 * theta)), 48);
      const strutSpikes = strutAlign * Math.exp(-r * 3.0) * psf.spikeContrast * 0.32;

      // Unphased mirror speckle halo when Strehl drops
      const speckleHalo =
        (1 - psf.strehlRatio) *
        0.35 *
        Math.exp(-r * 4.2) *
        (0.5 + 0.5 * Math.sin(dx * 26 + dy * 17));

      const raw = airy * psf.strehlRatio + hexSpikes + strutSpikes + speckleHalo;
      // Log stretch for visual dynamic range
      out[y * dim + x] = clampFinite(Math.log1p(raw * 18) / Math.log1p(19), 0, 1, 0);
    }
  }
  return out;
}

/* ============================================================================
 * F50: Exoplanet Transmission Biosignature Spectroscopy
 * ========================================================================== */

export type BiosignatureTargetId = 'trappist_1e' | 'k2_18b' | 'wasp_39b';

export interface BiosignatureTargetSpec {
  id: BiosignatureTargetId;
  nameEn: string;
  nameVi: string;
  starType: string;
  baseDepthPpm: number;
  scaleHeightFactor: number;
  bands: {
    h2o: number;
    ch4: number;
    co2: number;
    o3: number;
    so2: number;
  };
  summaryEn: string;
  summaryVi: string;
}

export const EXOPLANET_SPECTRA_CATALOG: ReadonlyArray<BiosignatureTargetSpec> = [
  {
    id: 'trappist_1e',
    nameEn: 'TRAPPIST-1e (Temperate Rocky)',
    nameVi: 'TRAPPIST-1e (Đất đá Ôn hòa)',
    starType: 'M8V (2566 K)',
    baseDepthPpm: 4820,
    scaleHeightFactor: 1.0,
    bands: { h2o: 0.92, ch4: 0.72, co2: 0.85, o3: 0.68, so2: 0.05 },
    summaryEn: 'Earth-sized habitable-zone world where simultaneous CH4 + O3/CO2 indicates thermodynamic disequilibrium.',
    summaryVi: 'Hành tinh cỡ Trái Đất trong vùng ở được với cặp CH4 + O3/CO2 gợi ý dấu hiệu mất cân bằng sinh học.',
  },
  {
    id: 'k2_18b',
    nameEn: 'K2-18b (Hycean Sub-Neptune)',
    nameVi: 'K2-18b (Thế giới Đại dương Hycean)',
    starType: 'M2.5V (3457 K)',
    baseDepthPpm: 2940,
    scaleHeightFactor: 1.45,
    bands: { h2o: 0.88, ch4: 1.0, co2: 0.94, o3: 0.12, so2: 0.08 },
    summaryEn: 'JWST NIRISS/NIRSpec revealed strong CH4 and CO2 in an H2-rich atmosphere over a potential global ocean.',
    summaryVi: 'JWST phát hiện vạch CH4 và CO2 rất rõ trong khí quyển giàu H2 bao phủ đại dương lỏng toàn cầu.',
  },
  {
    id: 'wasp_39b',
    nameEn: 'WASP-39b (Hot Saturn Photochemistry)',
    nameVi: 'WASP-39b (Sao Thổ Nóng Quang hóa)',
    starType: 'G8V (5400 K)',
    baseDepthPpm: 21200,
    scaleHeightFactor: 2.1,
    bands: { h2o: 0.96, ch4: 0.14, co2: 1.0, o3: 0.06, so2: 0.95 },
    summaryEn: 'First exoplanet with confirmed photochemical SO2 (4.05 um) alongside massive CO2 (4.3 um) and H2O bands.',
    summaryVi: 'Ngoại hành tinh đầu tiên xác nhận SO2 quang hóa (4.05 um) cùng đỉnh CO2 khổng lồ (4.3 um) và hơi nước.',
  },
];

export interface SpectrumSamplePoint {
  wavelengthUm: number;
  transitDepthPpm: number;
  dominantMolecule: 'continuum' | 'H2O' | 'CH4' | 'CO2' | 'O3' | 'SO2';
}

export interface BiosignatureEvaluation {
  target: BiosignatureTargetSpec;
  cloudDamping: number;
  samples: SpectrumSamplePoint[];
  peakDepthPpm: number;
  minDepthPpm: number;
  detectionSigma: number;
  biosignatureScore: number;
}

const MOLECULAR_LINES: ReadonlyArray<{
  mol: 'H2O' | 'CH4' | 'CO2' | 'O3' | 'SO2';
  key: keyof BiosignatureTargetSpec['bands'];
  centerUm: number;
  sigmaUm: number;
  strengthPpm: number;
}> = [
  { mol: 'O3', key: 'o3', centerUm: 0.62, sigmaUm: 0.09, strengthPpm: 165 },
  { mol: 'H2O', key: 'h2o', centerUm: 1.4, sigmaUm: 0.13, strengthPpm: 240 },
  { mol: 'H2O', key: 'h2o', centerUm: 1.9, sigmaUm: 0.14, strengthPpm: 265 },
  { mol: 'CO2', key: 'co2', centerUm: 2.02, sigmaUm: 0.09, strengthPpm: 210 },
  { mol: 'CH4', key: 'ch4', centerUm: 2.3, sigmaUm: 0.11, strengthPpm: 225 },
  { mol: 'H2O', key: 'h2o', centerUm: 2.72, sigmaUm: 0.18, strengthPpm: 295 },
  { mol: 'CH4', key: 'ch4', centerUm: 3.32, sigmaUm: 0.14, strengthPpm: 320 },
  { mol: 'SO2', key: 'so2', centerUm: 4.05, sigmaUm: 0.1, strengthPpm: 260 },
  { mol: 'CO2', key: 'co2', centerUm: 4.3, sigmaUm: 0.14, strengthPpm: 420 },
  { mol: 'O3', key: 'o3', centerUm: 4.75, sigmaUm: 0.12, strengthPpm: 220 },
];

export function evaluateBiosignatureSpectrum(
  targetId: BiosignatureTargetId,
  cloudFraction: number,
  transitCount: number
): BiosignatureEvaluation {
  const target =
    EXOPLANET_SPECTRA_CATALOG.find((p) => p.id === targetId) ?? EXOPLANET_SPECTRA_CATALOG[0];
  const cloud = clampFinite(cloudFraction, 0, 0.9, 0.18);
  const transits = clampFinite(transitCount, 1, 25, 6);
  const cloudDamping = 1 - cloud * 0.78;

  const samples: SpectrumSamplePoint[] = [];
  let minDepth = Infinity;
  let maxDepth = -Infinity;

  const steps = 64;
  for (let i = 0; i < steps; i++) {
    const wl = 0.55 + (i / (steps - 1)) * 4.75; // 0.55 -> 5.30 um
    let featurePpm = 0;
    let dominant: SpectrumSamplePoint['dominantMolecule'] = 'continuum';
    let bestContrib = 18;

    for (const line of MOLECULAR_LINES) {
      const z = (wl - line.centerUm) / line.sigmaUm;
      const g = Math.exp(-0.5 * z * z);
      const contrib =
        g * line.strengthPpm * target.bands[line.key] * target.scaleHeightFactor * cloudDamping;
      featurePpm += contrib;
      if (contrib > bestContrib) {
        bestContrib = contrib;
        dominant = line.mol;
      }
    }

    const totalPpm = target.baseDepthPpm + featurePpm;
    if (totalPpm < minDepth) minDepth = totalPpm;
    if (totalPpm > maxDepth) maxDepth = totalPpm;
    samples.push({
      wavelengthUm: Number(wl.toFixed(2)),
      transitDepthPpm: Number(totalPpm.toFixed(1)),
      dominantMolecule: dominant,
    });
  }

  const amplitude = Math.max(0, maxDepth - minDepth);
  const noisePpm = 95 / Math.sqrt(transits);
  const detectionSigma = amplitude / Math.max(1, noisePpm);
  const biosignatureScore = clampFinite(
    (target.bands.h2o * 0.25 + target.bands.ch4 * 0.35 + target.bands.o3 * 0.4) * cloudDamping * 100,
    0,
    100,
    50
  );

  return {
    target,
    cloudDamping: Number(cloudDamping.toFixed(3)),
    samples,
    peakDepthPpm: Number(maxDepth.toFixed(1)),
    minDepthPpm: Number(minDepth.toFixed(1)),
    detectionSigma: Number(detectionSigma.toFixed(1)),
    biosignatureScore: Number(biosignatureScore.toFixed(1)),
  };
}

/* ============================================================================
 * F51: Solar Core Fusion & Photon Random Walk vs Neutrino Escape
 * ========================================================================== */

export interface SolarCoreFusionState {
  coreTempMK: number;
  radiusFraction: number;
  ppChainRateRel: number;
  neutrinoEscapeSec: number;
  photonRandomWalkYears: number;
  photonMeanFreePathCm: number;
  luminositySolar: number;
}

export function evaluateSolarCoreFusion(
  coreTempMK: number,
  radiusFraction: number
): SolarCoreFusionState {
  const temp = clampFinite(coreTempMK, 10, 25, 15.7);
  const rFrac = clampFinite(radiusFraction, 0.05, 1.0, 0.25);

  // pp-chain scales roughly as T^4 around 15.7 MK
  const ppChainRateRel = Math.pow(temp / 15.7, 4.0);
  // Solar radius = 6.957e8 m; speed of light = 2.99792e8 m/s -> 2.321 s from core
  const escapeDistanceM = 6.957e8 * Math.max(0.05, 1 - rFrac * 0.15);
  const neutrinoEscapeSec = escapeDistanceM / 2.99792458e8;
  // Effective mean free path scales from 0.2 cm in core to ~1 cm across radiative zone
  const meanFreePathCm = 0.22 + 0.55 * rFrac;
  // Number of scatter steps N ~ (R / l)^2; time = N * l / c
  const rCm = 6.957e10 * (1 - rFrac * 0.15);
  const steps = Math.pow(rCm / (meanFreePathCm * 100), 2); // scaled radiative effective mfp ~ 1 cm average
  const secondsPerYear = 31557600;
  // Normalize so standard Sun (~15.7 MK, r=0.25) gives ~100,000 - 170,000 years
  const photonRandomWalkYears = clampFinite(
    (steps * (meanFreePathCm * 100) / 2.99792e10 / secondsPerYear) * 0.0098,
    12000,
    450000,
    135000
  );

  return {
    coreTempMK: Number(temp.toFixed(2)),
    radiusFraction: Number(rFrac.toFixed(2)),
    ppChainRateRel: Number(ppChainRateRel.toFixed(2)),
    neutrinoEscapeSec: Number(neutrinoEscapeSec.toFixed(3)),
    photonRandomWalkYears: Math.round(photonRandomWalkYears),
    photonMeanFreePathCm: Number(meanFreePathCm.toFixed(2)),
    luminositySolar: Number(clampFinite(ppChainRateRel, 0.15, 7.5, 1.0).toFixed(2)),
  };
}

export function generateSolarPhotonWalk(
  steps: number,
  seed: number,
  outerRadius: number
): Float32Array {
  const n = Math.max(8, Math.min(512, Math.round(safeFinite(steps, 180))));
  const out = new Float32Array(n * 3);
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = 0; i < n; i++) {
    const progress = i / (n - 1);
    const s = seed + i * 17.13;
    const theta = (Math.sin(s * 12.9898) * 43758.5453) % (Math.PI * 2);
    const phi = Math.acos(clampFinite(Math.sin(s * 78.233), -1, 1, 0));
    const stepLen = outerRadius * (0.045 + 0.025 * Math.sin(i * 0.7));
    // Slight outward radial drift combined with chaotic scattering
    const rNow = Math.hypot(x, y, z) + 1e-5;
    const drift = outerRadius * (progress * 0.96 - rNow / outerRadius) * 0.22;
    x += (Math.sin(phi) * Math.cos(theta)) * stepLen + (x / rNow) * drift;
    y += Math.cos(phi) * stepLen + (y / rNow) * drift;
    z += (Math.sin(phi) * Math.sin(theta)) * stepLen + (z / rNow) * drift;

    const rCap = Math.hypot(x, y, z);
    if (rCap > outerRadius) {
      const scale = outerRadius / rCap;
      x *= scale;
      y *= scale;
      z *= scale;
    }
    out[i * 3 + 0] = x;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = z;
  }
  return out;
}

/* ============================================================================
 * F52: Event Horizon Telescope (EHT) VLBI Aperture Synthesis
 * ========================================================================== */

export type EhtTargetId = 'm87_star' | 'sgr_a_star';

export interface EhtStationSpec {
  id: string;
  name: string;
  latDeg: number;
  lonDeg: number;
}

export const EHT_STATIONS: ReadonlyArray<EhtStationSpec> = [
  { id: 'alma', name: 'ALMA (Chile)', latDeg: -23.02, lonDeg: -67.75 },
  { id: 'spt', name: 'SPT (South Pole)', latDeg: -89.99, lonDeg: 0.0 },
  { id: 'lmt', name: 'LMT (Mexico)', latDeg: 18.98, lonDeg: -97.31 },
  { id: 'smt', name: 'SMT (Arizona)', latDeg: 32.7, lonDeg: -109.89 },
  { id: 'jcmt', name: 'JCMT/SMA (Hawaii)', latDeg: 19.82, lonDeg: -155.48 },
  { id: 'iram', name: 'IRAM 30m (Spain)', latDeg: 37.07, lonDeg: -3.39 },
  { id: 'noema', name: 'NOEMA (France)', latDeg: 44.63, lonDeg: 5.91 },
  { id: 'glt', name: 'GLT (Greenland)', latDeg: 76.54, lonDeg: -68.69 },
];

export interface EhtUvPoint {
  uGlam: number;
  vGlam: number;
}

export interface EhtVlbiState {
  targetId: EhtTargetId;
  targetName: string;
  ringDiameterUas: number;
  massSolarLabel: string;
  distanceLabel: string;
  freqGhz: number;
  activeStationCount: number;
  maxBaselineKm: number;
  angularResolutionUas: number;
  uvCoveragePercent: number;
  uvPoints: EhtUvPoint[];
}

export function evaluateEhtVlbi(
  targetId: EhtTargetId,
  freqGhz: number,
  activeStationCount: number
): EhtVlbiState {
  const freq = clampFinite(freqGhz, 86, 345, 230);
  const count = Math.round(clampFinite(activeStationCount, 3, EHT_STATIONS.length, 8));
  const stations = EHT_STATIONS.slice(0, count);
  const decDeg = targetId === 'm87_star' ? 12.39 : -29.01;
  const decRad = (decDeg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const wavelengthM = 0.299792458 / freq; // c / (GHz * 1e9)

  // Convert station lat/lon to ECEF (km)
  const ecef = stations.map((s) => {
    const lat = (s.latDeg * Math.PI) / 180;
    const lon = (s.lonDeg * Math.PI) / 180;
    return {
      x: earthRadiusKm * Math.cos(lat) * Math.cos(lon),
      y: earthRadiusKm * Math.cos(lat) * Math.sin(lon),
      z: earthRadiusKm * Math.sin(lat),
    };
  });

  const uvPoints: EhtUvPoint[] = [];
  let maxBaselineKm = 0;

  for (let i = 0; i < ecef.length; i++) {
    for (let j = i + 1; j < ecef.length; j++) {
      const bx = ecef[j].x - ecef[i].x;
      const by = ecef[j].y - ecef[i].y;
      const bz = ecef[j].z - ecef[i].z;
      const bKm = Math.hypot(bx, by, bz);
      if (bKm > maxBaselineKm) maxBaselineKm = bKm;

      // Sample 9 hour-angles across Earth rotation
      for (let h = -4; h <= 4; h++) {
        const ha = (h * 1.4 * Math.PI) / 12;
        const uKm = Math.sin(ha) * bx + Math.cos(ha) * by;
        const vKm =
          -Math.sin(decRad) * Math.cos(ha) * bx +
          Math.sin(decRad) * Math.sin(ha) * by +
          Math.cos(decRad) * bz;
        const uGlam = (uKm * 1000) / wavelengthM / 1e9;
        const vGlam = (vKm * 1000) / wavelengthM / 1e9;
        uvPoints.push({ uGlam, vGlam });
        uvPoints.push({ uGlam: -uGlam, vGlam: -vGlam });
      }
    }
  }

  const angularResolutionUas =
    (wavelengthM / Math.max(1000, maxBaselineKm * 1000)) * 206264.806 * 1e6;
  const maxPairs = (EHT_STATIONS.length * (EHT_STATIONS.length - 1)) / 2;
  const activePairs = (count * (count - 1)) / 2;
  const uvCoveragePercent = clampFinite((activePairs / maxPairs) * 86 + (freq / 345) * 12, 12, 98, 76);

  return {
    targetId,
    targetName: targetId === 'm87_star' ? 'M87* (Virgo A)' : 'Sgr A* (Milky Way)',
    ringDiameterUas: targetId === 'm87_star' ? 42.0 : 51.8,
    massSolarLabel: targetId === 'm87_star' ? '6.5 x 10^9 Msun' : '4.15 x 10^6 Msun',
    distanceLabel: targetId === 'm87_star' ? '16.8 Mpc' : '8.28 kpc',
    freqGhz: Math.round(freq),
    activeStationCount: count,
    maxBaselineKm: Math.round(maxBaselineKm),
    angularResolutionUas: Number(angularResolutionUas.toFixed(1)),
    uvCoveragePercent: Number(uvCoveragePercent.toFixed(1)),
    uvPoints,
  };
}

/* ============================================================================
 * F53: Ultra-High-Energy Cosmic Ray Air Shower (10^20 eV)
 * ========================================================================== */

export interface CosmicRayShowerState {
  log10EnergyEv: number;
  zenithDeg: number;
  xMaxGcm2: number;
  xMaxAltKm: number;
  particleCountBillions: number;
  muonFraction: number;
  cherenkovAngleDeg: number;
  groundPoolRadiusM: number;
}

export function evaluateCosmicRayShower(
  log10EnergyEv: number,
  zenithDeg: number
): CosmicRayShowerState {
  const logE = clampFinite(log10EnergyEv, 15.0, 20.5, 20.0);
  const zen = clampFinite(zenithDeg, 0, 60, 22);
  const energyEv = Math.pow(10, logE);

  // Heitler elongation rate ~58 g/cm^2 per decade
  const xMaxGcm2 = 520 + (logE - 15.0) * 58;
  // Approximate altitude in isothermal atmosphere (X0 = 1030 g/cm^2, scale height H = 7.2 km)
  const cosZ = Math.max(0.4, Math.cos((zen * Math.PI) / 180));
  const xMaxAltKm = clampFinite(-7.2 * Math.log((xMaxGcm2 * cosZ) / 1030), 1.5, 22, 4.8);
  const particleCountBillions = (energyEv / 1.4e9) / 1e9;
  const muonFraction = clampFinite(0.08 + (zen / 60) * 0.14, 0.05, 0.35, 0.11);
  // Cherenkov cone in air (n ~ 1.000293)
  const cherenkovAngleDeg = (Math.acos(1 / 1.000293) * 180) / Math.PI;
  const groundPoolRadiusM = xMaxAltKm * 1000 * Math.tan((cherenkovAngleDeg * Math.PI) / 180);

  return {
    log10EnergyEv: Number(logE.toFixed(1)),
    zenithDeg: Math.round(zen),
    xMaxGcm2: Math.round(xMaxGcm2),
    xMaxAltKm: Number(xMaxAltKm.toFixed(2)),
    particleCountBillions: Number(particleCountBillions.toFixed(2)),
    muonFraction: Number(muonFraction.toFixed(2)),
    cherenkovAngleDeg: Number(cherenkovAngleDeg.toFixed(2)),
    groundPoolRadiusM: Math.round(groundPoolRadiusM),
  };
}

/* ============================================================================
 * F54: ALMA Protoplanetary Disk (HL Tauri Gap Carving)
 * ========================================================================== */

export interface AlmaProtoplanetaryState {
  planetMassMjup: number;
  planetOrbitAu: number;
  hillRadiusAu: number;
  gapWidthAu: number;
  orbitalPeriodYr: number;
  dustRingProfile: number[]; // 48 radial bins 2..110 AU
}

export function evaluateAlmaProtoplanetary(
  planetMassMjup: number,
  planetOrbitAu: number
): AlmaProtoplanetaryState {
  const mP = clampFinite(planetMassMjup, 0.1, 12.0, 1.4);
  const aP = clampFinite(planetOrbitAu, 8, 90, 32);
  const mRatio = (mP * 0.000954588) / 1.0; // relative to 1 M_sun
  const hillRadiusAu = aP * Math.cbrt(mRatio / 3);
  const gapWidthAu = hillRadiusAu * 4.2;
  const orbitalPeriodYr = Math.pow(aP, 1.5);

  // HL Tauri-inspired 3 resonance gaps + active carved planet gap
  const bins = 48;
  const dustRingProfile: number[] = [];
  for (let i = 0; i < bins; i++) {
    const r = 2 + (i / (bins - 1)) * 108;
    let sigma = Math.pow(r / 15, -0.7) * Math.exp(-r / 95);
    const gaps = [
      { pos: 13.5, width: 3.2, depth: 0.72 },
      { pos: aP, width: Math.max(2.5, gapWidthAu * 0.5), depth: clampFinite(0.45 + mP * 0.08, 0.4, 0.96, 0.8) },
      { pos: 64.0, width: 4.5, depth: 0.68 },
    ];
    for (const g of gaps) {
      const z = (r - g.pos) / g.width;
      const notch = Math.exp(-0.5 * z * z);
      sigma *= 1 - g.depth * notch;
      // Pressure bump bright ring at outer edge of carved gap
      const bump = Math.exp(-0.5 * Math.pow((r - (g.pos + g.width * 1.35)) / (g.width * 0.75), 2));
      sigma *= 1 + 0.45 * g.depth * bump;
    }
    dustRingProfile.push(Number(clampFinite(sigma, 0.02, 2.5, 0.5).toFixed(3)));
  }

  return {
    planetMassMjup: Number(mP.toFixed(2)),
    planetOrbitAu: Math.round(aP),
    hillRadiusAu: Number(hillRadiusAu.toFixed(2)),
    gapWidthAu: Number(gapWidthAu.toFixed(2)),
    orbitalPeriodYr: Number(orbitalPeriodYr.toFixed(1)),
    dustRingProfile,
  };
}

/* ============================================================================
 * F55: Cepheid Period-Luminosity & Type Ia Distance Ladder
 * ========================================================================== */

export interface CepheidLadderState {
  periodDays: number;
  apparentMagV: number;
  absMagV: number;
  distanceMpc: number;
  recessionVelKmS: number;
  h0LocalShoes: number;
  h0PlanckCmb: number;
  tensionPercent: number;
}

export function evaluateCepheidLadder(
  periodDays: number,
  apparentMagV: number
): CepheidLadderState {
  const p = clampFinite(periodDays, 2.0, 100.0, 32.0);
  const mV = clampFinite(apparentMagV, 18.0, 29.0, 24.4);

  // Benedict et al. (2007) HST Cepheid PL relation
  const absMagV = -2.43 * (Math.log10(p) - 1.0) - 4.05;
  const distMod = mV - absMagV;
  const distancePc = Math.pow(10, (distMod + 5) / 5);
  const distanceMpc = distancePc / 1e6;
  const h0LocalShoes = 73.04;
  const h0PlanckCmb = 67.4;
  const recessionVelKmS = h0LocalShoes * distanceMpc;

  return {
    periodDays: Number(p.toFixed(1)),
    apparentMagV: Number(mV.toFixed(2)),
    absMagV: Number(absMagV.toFixed(2)),
    distanceMpc: Number(clampFinite(distanceMpc, 0.01, 500, 10).toFixed(2)),
    recessionVelKmS: Math.round(recessionVelKmS),
    h0LocalShoes,
    h0PlanckCmb,
    tensionPercent: Number((((h0LocalShoes - h0PlanckCmb) / h0PlanckCmb) * 100).toFixed(1)),
  };
}

/* ============================================================================
 * F56: Rogue Planet Microlensing (Paczynski Lightcurve)
 * ========================================================================== */

export interface MicrolensingSample {
  dayOffset: number;
  magnification: number;
}

export interface MicrolensingState {
  impactU0: number;
  einsteinTimeDays: number;
  dayOffset: number;
  currentMagnification: number;
  peakMagnification: number;
  einsteinRadiusUas: number;
  lensMassEarth: number;
  curve: MicrolensingSample[];
}

export function paczynskiMagnification(u: number): number {
  const safeU = Math.max(0.015, Math.abs(safeFinite(u, 0.3)));
  return (safeU * safeU + 2) / (safeU * Math.sqrt(safeU * safeU + 4));
}

export function evaluateMicrolensingPaczynski(
  impactU0: number,
  einsteinTimeDays: number,
  dayOffset: number
): MicrolensingState {
  const u0 = clampFinite(impactU0, 0.04, 1.5, 0.18);
  const tE = clampFinite(einsteinTimeDays, 0.5, 40.0, 2.4);
  const t = clampFinite(dayOffset, -3 * tE, 3 * tE, 0);

  const uNow = Math.sqrt(u0 * u0 + Math.pow(t / tE, 2));
  const currentMagnification = paczynskiMagnification(uNow);
  const peakMagnification = paczynskiMagnification(u0);

  // Typical bulge rogue lens scaling (~1.5 M_Earth * tE_days^2)
  const lensMassEarth = clampFinite(1.5 * Math.pow(tE, 2), 0.3, 4000, 8.6);
  const einsteinRadiusUas = clampFinite(2.8 * Math.sqrt(tE), 1.0, 900, 4.3);

  const curve: MicrolensingSample[] = [];
  const count = 65;
  for (let i = 0; i < count; i++) {
    const dt = -2.5 * tE + (i / (count - 1)) * 5.0 * tE;
    const u = Math.sqrt(u0 * u0 + Math.pow(dt / tE, 2));
    curve.push({
      dayOffset: Number(dt.toFixed(2)),
      magnification: Number(paczynskiMagnification(u).toFixed(3)),
    });
  }

  return {
    impactU0: Number(u0.toFixed(2)),
    einsteinTimeDays: Number(tE.toFixed(2)),
    dayOffset: Number(t.toFixed(2)),
    currentMagnification: Number(currentMagnification.toFixed(3)),
    peakMagnification: Number(peakMagnification.toFixed(3)),
    einsteinRadiusUas: Number(einsteinRadiusUas.toFixed(2)),
    lensMassEarth: Number(lensMassEarth.toFixed(1)),
    curve,
  };
}

/* ============================================================================
 * F57: Relativistic Starbow (Aberration & Doppler Shift)
 * ========================================================================== */

export interface RelativisticStarbowState {
  betaC: number;
  gamma: number;
  forwardDoppler: number;
  backwardDoppler: number;
  aberratedApexHalfAngleDeg: number;
  forwardColorHex: string;
  bowRingColorHex: string;
}

export function aberrateCosTheta(cosThetaRest: number, beta: number): number {
  const b = clampFinite(beta, 0, 0.9995, 0.8);
  const c = clampFinite(cosThetaRest, -1, 1, 0);
  return clampFinite((c + b) / (1 + b * c), -1, 1, c);
}

export function evaluateRelativisticStarbow(betaC: number): RelativisticStarbowState {
  const beta = clampFinite(betaC, 0.1, 0.9995, 0.86);
  const gamma = 1 / Math.sqrt(1 - beta * beta);
  const forwardDoppler = Math.sqrt((1 + beta) / (1 - beta));
  const backwardDoppler = Math.sqrt((1 - beta) / (1 + beta));

  // Rest-frame 90-degree equator aberrates forward to cos(theta') = beta
  const aberratedApexHalfAngleDeg = (Math.acos(beta) * 180) / Math.PI;

  const forwardColorHex =
    forwardDoppler > 4.0 ? '#a78bfa' : forwardDoppler > 1.8 ? '#38bdf8' : '#e0f2fe';
  const bowRingColorHex =
    beta > 0.92 ? '#22d3ee' : beta > 0.7 ? '#60a5fa' : '#fde047';

  return {
    betaC: Number(beta.toFixed(4)),
    gamma: Number(gamma.toFixed(2)),
    forwardDoppler: Number(forwardDoppler.toFixed(2)),
    backwardDoppler: Number(backwardDoppler.toFixed(3)),
    aberratedApexHalfAngleDeg: Number(aberratedApexHalfAngleDeg.toFixed(1)),
    forwardColorHex,
    bowRingColorHex,
  };
}

/* ============================================================================
 * F58: Alcubierre Warp Bubble Metric
 * ========================================================================== */

export interface AlcubierreWarpState {
  warpVelocityC: number;
  bubbleRadiusM: number;
  wallThicknessM: number;
  peakYorkExpansion: number;
  exoticMassEquivalentKg: number;
  proximaVoyageDays: number;
}

export function evaluateAlcubierreWarp(
  warpVelocityC: number,
  bubbleRadiusM: number,
  wallThicknessM: number
): AlcubierreWarpState {
  const vs = clampFinite(warpVelocityC, 0.5, 25.0, 4.0);
  const R = clampFinite(bubbleRadiusM, 20, 400, 100);
  const sigmaInv = clampFinite(wallThicknessM, 1, 40, 12);

  // Peak York expansion magnitude ~ vs * sigma / R
  const peakYorkExpansion = (vs * sigmaInv) / R;
  // White-improved toroidal scaling (~1e27 kg scale for 100m thick bubble at 10c)
  const exoticMassEquivalentKg = 4.2e26 * vs * (R / 100) * Math.sqrt(sigmaInv / 10);
  const proximaVoyageDays = (4.2465 * 365.25) / vs;

  return {
    warpVelocityC: Number(vs.toFixed(2)),
    bubbleRadiusM: Math.round(R),
    wallThicknessM: Number(sigmaInv.toFixed(1)),
    peakYorkExpansion: Number(peakYorkExpansion.toFixed(3)),
    exoticMassEquivalentKg,
    proximaVoyageDays: Number(proximaVoyageDays.toFixed(1)),
  };
}

/* ============================================================================
 * F59: Space Elevator Tether (35,786 km GEO Tension + Coriolis)
 * ========================================================================== */

export interface SpaceElevatorState {
  climberSpeedKmh: number;
  tensileStrengthGpa: number;
  geoAltitudeKm: number;
  counterweightKm: number;
  requiredTaperRatio: number;
  peakSpecificStressGpa: number;
  coriolisAccelMmS2: number;
  lateralDeflectionDeg: number;
  safetyFactor: number;
}

export function evaluateSpaceElevatorTether(
  climberSpeedKmh: number,
  tensileStrengthGpa: number
): SpaceElevatorState {
  const vKmh = clampFinite(climberSpeedKmh, 50, 1200, 280);
  const sigmaGpa = clampFinite(tensileStrengthGpa, 25, 130, 65);
  const vMs = vKmh / 3.6;
  const omegaEarth = 7.292115e-5; // rad/s
  const rho = 1300; // kg/m^3 CNT tether

  // Specific potential difference between Earth surface and GEO (~4.85e7 J/kg)
  const deltaPhi = 4.85e7;
  const specificStrength = (sigmaGpa * 1e9) / rho;
  const requiredTaperRatio = Math.exp(deltaPhi / Math.max(1e6, specificStrength));

  // Coriolis acceleration a_c = 2 * v * omega
  const coriolisAccel = 2 * vMs * omegaEarth;
  const coriolisAccelMmS2 = coriolisAccel * 1000;
  const lateralDeflectionDeg = clampFinite((coriolisAccel / 0.12) * 4.5, 0.3, 18.0, 2.2);
  const safetyFactor = sigmaGpa / 48.0;

  return {
    climberSpeedKmh: Math.round(vKmh),
    tensileStrengthGpa: Number(sigmaGpa.toFixed(1)),
    geoAltitudeKm: 35786,
    counterweightKm: 96000,
    requiredTaperRatio: Number(clampFinite(requiredTaperRatio, 1.1, 45.0, 2.4).toFixed(2)),
    peakSpecificStressGpa: 48.0,
    coriolisAccelMmS2: Number(coriolisAccelMmS2.toFixed(2)),
    lateralDeflectionDeg: Number(lateralDeflectionDeg.toFixed(2)),
    safetyFactor: Number(safetyFactor.toFixed(2)),
  };
}

/* ============================================================================
 * F60: Interstellar Propulsion Benchmark
 * ========================================================================== */

export type PropulsionConceptId = 'antimatter_pion' | 'starshot_laser' | 'bussard_ramjet';

export interface PropulsionConceptSpec {
  id: PropulsionConceptId;
  nameEn: string;
  nameVi: string;
  cruiseBetaC: number;
  ispSeconds: number;
  payloadLabelEn: string;
  payloadLabelVi: string;
  colorHex: string;
}

export const INTERSTELLAR_PROPULSION_CONCEPTS: ReadonlyArray<PropulsionConceptSpec> = [
  {
    id: 'antimatter_pion',
    nameEn: 'Antimatter Pion Drive',
    nameVi: 'Động cơ Pion Phản vật chất',
    cruiseBetaC: 0.38,
    ispSeconds: 1.0e7,
    payloadLabelEn: '120t Crewed Probe',
    payloadLabelVi: 'Tàu có người lái 120 tấn',
    colorHex: '#f43f5e',
  },
  {
    id: 'starshot_laser',
    nameEn: 'Breakthrough Starshot Sail',
    nameVi: 'Cánh buồm Laser Starshot',
    cruiseBetaC: 0.20,
    ispSeconds: 3.06e7,
    payloadLabelEn: '2g Wafer Starchip',
    payloadLabelVi: 'Chip nano 2 gram',
    colorHex: '#38bdf8',
  },
  {
    id: 'bussard_ramjet',
    nameEn: 'Bussard Fusion Ramjet',
    nameVi: 'Phễu Nhiệt hạch Bussard',
    cruiseBetaC: 0.65,
    ispSeconds: 3.6e6,
    payloadLabelEn: '450t Interstellar Ark',
    payloadLabelVi: 'Tàu Ark 450 tấn',
    colorHex: '#a78bfa',
  },
];

export interface InterstellarPropulsionState {
  concept: PropulsionConceptSpec;
  targetDistLy: number;
  earthTravelYears: number;
  shipProperYears: number;
  lorentzGamma: number;
  timeSavedYears: number;
}

export function evaluateInterstellarPropulsion(
  conceptId: PropulsionConceptId,
  targetDistLy: number
): InterstellarPropulsionState {
  const concept =
    INTERSTELLAR_PROPULSION_CONCEPTS.find((c) => c.id === conceptId) ??
    INTERSTELLAR_PROPULSION_CONCEPTS[0];
  const dist = clampFinite(targetDistLy, 4.2, 25.0, 4.25);
  const beta = concept.cruiseBetaC;
  const gamma = 1 / Math.sqrt(1 - beta * beta);
  const earthTravelYears = dist / beta;
  const shipProperYears = earthTravelYears / gamma;

  return {
    concept,
    targetDistLy: Number(dist.toFixed(2)),
    earthTravelYears: Number(earthTravelYears.toFixed(2)),
    shipProperYears: Number(shipProperYears.toFixed(2)),
    lorentzGamma: Number(gamma.toFixed(3)),
    timeSavedYears: Number((earthTravelYears - shipProperYears).toFixed(2)),
  };
}

/* ============================================================================
 * F61: Kerr Ergosphere & Penrose Energy Extraction
 * ========================================================================== */

export interface PenroseErgosphereState {
  spinA: number;
  eventHorizonRg: number;
  ergosphereEquatorRg: number;
  frameDragOmega: number;
  maxExtractionEfficiencyPct: number;
  particleGainFactor: number;
}

export function evaluatePenroseErgosphere(
  spinA: number,
  splitAngleDeg: number
): PenroseErgosphereState {
  const a = clampFinite(spinA, 0.05, 0.998, 0.94);
  const split = clampFinite(splitAngleDeg, 0, 90, 20);

  const eventHorizonRg = 1 + Math.sqrt(1 - a * a);
  const ergosphereEquatorRg = 2.0; // in equatorial plane theta=pi/2, r_ergo = 2M
  const frameDragOmega = a / (2 * eventHorizonRg);
  // Penrose-Christodoulou irreducible mass extraction limit: 1 - sqrt((1 + sqrt(1 - a^2)) / 2)
  const maxEff = 1 - Math.sqrt((1 + Math.sqrt(1 - a * a)) / 2);
  const angleEfficiency = Math.cos((split * Math.PI) / 180);
  const particleGainFactor = 1 + maxEff * 0.72 * angleEfficiency;

  return {
    spinA: Number(a.toFixed(3)),
    eventHorizonRg: Number(eventHorizonRg.toFixed(3)),
    ergosphereEquatorRg,
    frameDragOmega: Number(frameDragOmega.toFixed(3)),
    maxExtractionEfficiencyPct: Number((maxEff * 100).toFixed(2)),
    particleGainFactor: Number(particleGainFactor.toFixed(3)),
  };
}

/* ============================================================================
 * F62: Hawking Radiation Evaporation
 * ========================================================================== */

export interface HawkingEvaporationState {
  massLog10Kg: number;
  massKg: number;
  temperatureK: number;
  luminosityWatts: number;
  evaporationTimeSec: number;
  schwarzschildRadiusM: number;
  stage: 'cold_macroscopic' | 'gamma_glow' | 'planck_flash';
}

export function evaluateHawkingEvaporation(massLog10Kg: number): HawkingEvaporationState {
  const logM = clampFinite(massLog10Kg, 5.0, 30.0, 11.5);
  const massKg = Math.pow(10, logM);

  // T_H = 1.227e23 / M(kg)
  const temperatureK = 1.227e23 / massKg;
  // P = 3.56e32 / M(kg)^2 (Watts)
  const luminosityWatts = 3.56e32 / (massKg * massKg);
  // tau = 8.41e-17 * M(kg)^3 (Seconds)
  const evaporationTimeSec = 8.41e-17 * Math.pow(massKg, 3);
  const schwarzschildRadiusM = (2 * 6.6743e-11 * massKg) / (2.99792458e8 * 2.99792458e8);

  let stage: HawkingEvaporationState['stage'] = 'cold_macroscopic';
  if (logM <= 8.5) stage = 'planck_flash';
  else if (logM <= 14.5) stage = 'gamma_glow';

  return {
    massLog10Kg: Number(logM.toFixed(2)),
    massKg,
    temperatureK,
    luminosityWatts,
    evaporationTimeSec,
    schwarzschildRadiusM,
    stage,
  };
}

/* ============================================================================
 * F63: Circumbinary Worlds (S-Type vs P-Type Habitable Zones)
 * ========================================================================== */

export type CircumbinaryOrbitType = 'p_type' | 's_type';

export interface CircumbinaryWorldState {
  orbitType: CircumbinaryOrbitType;
  binarySepAu: number;
  massRatioMu: number;
  criticalRadiusAu: number;
  hzInnerAu: number;
  hzOuterAu: number;
  planetOrbitAu: number;
  dynamicallyStable: boolean;
  inHabitableZone: boolean;
}

export function evaluateCircumbinaryWorlds(
  orbitType: CircumbinaryOrbitType,
  binarySepAu: number,
  massRatioMu: number,
  planetOrbitAu: number
): CircumbinaryWorldState {
  const ab = clampFinite(binarySepAu, 0.15, 30.0, orbitType === 'p_type' ? 0.35 : 18.0);
  const mu = clampFinite(massRatioMu, 0.1, 0.5, 0.32);
  const aP = clampFinite(planetOrbitAu, 0.25, 12.0, orbitType === 'p_type' ? 1.25 : 1.15);

  // Holman & Wiegert (1999) zero-eccentricity polynomial fits
  const criticalRadiusAu =
    orbitType === 'p_type'
      ? ab * (1.6 + 4.12 * mu - 5.09 * mu * mu)
      : ab * (0.464 - 0.38 * mu);

  const lTot = orbitType === 'p_type' ? 1.55 : 1.1;
  const hzInnerAu = 0.95 * Math.sqrt(lTot);
  const hzOuterAu = 1.67 * Math.sqrt(lTot);

  const dynamicallyStable = orbitType === 'p_type' ? aP >= criticalRadiusAu : aP <= criticalRadiusAu;
  const inHabitableZone = aP >= hzInnerAu && aP <= hzOuterAu;

  return {
    orbitType,
    binarySepAu: Number(ab.toFixed(2)),
    massRatioMu: Number(mu.toFixed(2)),
    criticalRadiusAu: Number(criticalRadiusAu.toFixed(2)),
    hzInnerAu: Number(hzInnerAu.toFixed(2)),
    hzOuterAu: Number(hzOuterAu.toFixed(2)),
    planetOrbitAu: Number(aP.toFixed(2)),
    dynamicallyStable,
    inHabitableZone,
  };
}

/* ============================================================================
 * F64: Catalog of 50 Real Nearby Stars <= 20 ly
 * ========================================================================== */

export interface NearbyStarSpec {
  id: string;
  name: string;
  spectral: string;
  distLy: number;
  raHours: number;
  decDeg: number;
  absMagV: number;
  colorHex: string;
  hasExoplanets: boolean;
}

export const NEARBY_STARS_20LY: ReadonlyArray<NearbyStarSpec> = [
  { id: 'proxima_cen', name: 'Proxima Centauri', spectral: 'M5.5V', distLy: 4.246, raHours: 14.49, decDeg: -62.68, absMagV: 15.6, colorHex: '#fb7185', hasExoplanets: true },
  { id: 'alpha_cen_a', name: 'Alpha Centauri A', spectral: 'G2V', distLy: 4.344, raHours: 14.66, decDeg: -60.83, absMagV: 4.38, colorHex: '#fde047', hasExoplanets: false },
  { id: 'alpha_cen_b', name: 'Alpha Centauri B', spectral: 'K1V', distLy: 4.344, raHours: 14.66, decDeg: -60.84, absMagV: 5.71, colorHex: '#fbbf24', hasExoplanets: false },
  { id: 'barnard', name: "Barnard's Star", spectral: 'M4V', distLy: 5.963, raHours: 17.96, decDeg: 4.69, absMagV: 13.21, colorHex: '#f87171', hasExoplanets: true },
  { id: 'luhman_16a', name: 'Luhman 16A', spectral: 'L8', distLy: 6.503, raHours: 10.82, decDeg: -53.32, absMagV: 19.2, colorHex: '#dc2626', hasExoplanets: false },
  { id: 'wise_0855', name: 'WISE 0855-0714', spectral: 'Y2', distLy: 7.42, raHours: 8.92, decDeg: -7.24, absMagV: 23.0, colorHex: '#991b1b', hasExoplanets: false },
  { id: 'wolf_359', name: 'Wolf 359', spectral: 'M6V', distLy: 7.856, raHours: 10.94, decDeg: 7.01, absMagV: 16.64, colorHex: '#fb7185', hasExoplanets: false },
  { id: 'lalande_21185', name: 'Lalande 21185', spectral: 'M2V', distLy: 8.304, raHours: 11.06, decDeg: 35.97, absMagV: 10.48, colorHex: '#fb923c', hasExoplanets: true },
  { id: 'sirius_a', name: 'Sirius A', spectral: 'A1V', distLy: 8.60, raHours: 6.75, decDeg: -16.72, absMagV: 1.42, colorHex: '#e0f2fe', hasExoplanets: false },
  { id: 'sirius_b', name: 'Sirius B (WD)', spectral: 'DA2', distLy: 8.60, raHours: 6.75, decDeg: -16.72, absMagV: 11.18, colorHex: '#93c5fd', hasExoplanets: false },
  { id: 'luyten_726_8a', name: 'Luyten 726-8 A', spectral: 'M5.5V', distLy: 8.73, raHours: 1.65, decDeg: -17.95, absMagV: 15.4, colorHex: '#fb7185', hasExoplanets: false },
  { id: 'ross_154', name: 'Ross 154', spectral: 'M3.5V', distLy: 9.706, raHours: 18.83, decDeg: -23.84, absMagV: 13.07, colorHex: '#f87171', hasExoplanets: false },
  { id: 'ross_248', name: 'Ross 248', spectral: 'M5.5V', distLy: 10.306, raHours: 23.70, decDeg: 44.17, absMagV: 14.79, colorHex: '#fb7185', hasExoplanets: false },
  { id: 'epsilon_eri', name: 'Epsilon Eridani', spectral: 'K2V', distLy: 10.475, raHours: 3.55, decDeg: -9.46, absMagV: 6.19, colorHex: '#fb923c', hasExoplanets: true },
  { id: 'lacaille_9352', name: 'Lacaille 9352', spectral: 'M1V', distLy: 10.724, raHours: 23.10, decDeg: -35.85, absMagV: 9.76, colorHex: '#fb923c', hasExoplanets: true },
  { id: 'ross_128', name: 'Ross 128', spectral: 'M4V', distLy: 11.007, raHours: 11.80, decDeg: 0.80, absMagV: 13.5, colorHex: '#f87171', hasExoplanets: true },
  { id: 'ez_aquarii', name: 'EZ Aquarii A', spectral: 'M5V', distLy: 11.18, raHours: 22.64, decDeg: -15.30, absMagV: 14.6, colorHex: '#fb7185', hasExoplanets: false },
  { id: '61_cygni_a', name: '61 Cygni A', spectral: 'K5V', distLy: 11.404, raHours: 21.11, decDeg: 38.75, absMagV: 7.49, colorHex: '#fb923c', hasExoplanets: false },
  { id: 'procyon_a', name: 'Procyon A', spectral: 'F5IV', distLy: 11.46, raHours: 7.65, decDeg: 5.22, absMagV: 2.66, colorHex: '#fef9c3', hasExoplanets: false },
  { id: '61_cygni_b', name: '61 Cygni B', spectral: 'K7V', distLy: 11.404, raHours: 21.11, decDeg: 38.75, absMagV: 8.31, colorHex: '#f97316', hasExoplanets: false },
  { id: 'struve_2398a', name: 'Struve 2398 A', spectral: 'M3V', distLy: 11.49, raHours: 18.71, decDeg: 59.63, absMagV: 11.16, colorHex: '#f87171', hasExoplanets: true },
  { id: 'groombridge_34a', name: 'Groombridge 34 A', spectral: 'M1.5V', distLy: 11.619, raHours: 0.31, decDeg: 44.02, absMagV: 10.33, colorHex: '#fb923c', hasExoplanets: true },
  { id: 'epsilon_indi', name: 'Epsilon Indi A', spectral: 'K5V', distLy: 11.867, raHours: 22.06, decDeg: -56.79, absMagV: 6.89, colorHex: '#fb923c', hasExoplanets: true },
  { id: 'tau_ceti', name: 'Tau Ceti', spectral: 'G8V', distLy: 11.912, raHours: 1.73, decDeg: -15.94, absMagV: 5.69, colorHex: '#fde047', hasExoplanets: true },
  { id: 'gj_1061', name: 'GJ 1061', spectral: 'M5.5V', distLy: 11.984, raHours: 3.60, decDeg: -44.51, absMagV: 15.2, colorHex: '#fb7185', hasExoplanets: true },
  { id: 'yz_ceti', name: 'YZ Ceti', spectral: 'M4.5V', distLy: 12.122, raHours: 1.21, decDeg: -16.99, absMagV: 14.3, colorHex: '#fb7185', hasExoplanets: true },
  { id: 'luytens_star', name: "Luyten's Star", spectral: 'M3.5V', distLy: 12.348, raHours: 7.46, decDeg: 5.23, absMagV: 11.98, colorHex: '#f87171', hasExoplanets: true },
  { id: 'teegarden', name: "Teegarden's Star", spectral: 'M7V', distLy: 12.496, raHours: 2.88, decDeg: 16.88, absMagV: 17.2, colorHex: '#ef4444', hasExoplanets: true },
  { id: 'kapteyn', name: "Kapteyn's Star", spectral: 'M1V', distLy: 12.83, raHours: 5.19, decDeg: -45.02, absMagV: 10.87, colorHex: '#fb923c', hasExoplanets: true },
  { id: 'lacaille_8760', name: 'Lacaille 8760', spectral: 'M0V', distLy: 12.947, raHours: 21.29, decDeg: -38.87, absMagV: 8.69, colorHex: '#fb923c', hasExoplanets: false },
  { id: 'kruger_60a', name: 'Kruger 60 A', spectral: 'M3V', distLy: 13.072, raHours: 22.47, decDeg: 57.69, absMagV: 11.76, colorHex: '#f87171', hasExoplanets: false },
  { id: 'ross_614', name: 'Ross 614 A', spectral: 'M4.5V', distLy: 13.36, raHours: 6.49, decDeg: -2.81, absMagV: 13.1, colorHex: '#fb7185', hasExoplanets: false },
  { id: 'wolf_1061', name: 'Wolf 1061', spectral: 'M3V', distLy: 14.05, raHours: 16.50, decDeg: -12.66, absMagV: 11.9, colorHex: '#f87171', hasExoplanets: true },
  { id: 'van_maanen', name: "Van Maanen's Star", spectral: 'DZ8', distLy: 14.07, raHours: 0.82, decDeg: 5.39, absMagV: 14.21, colorHex: '#bae6fd', hasExoplanets: false },
  { id: 'gliese_1', name: 'Gliese 1', spectral: 'M1.5V', distLy: 14.17, raHours: 0.09, decDeg: -37.36, absMagV: 10.37, colorHex: '#fb923c', hasExoplanets: false },
  { id: 'tz_arietis', name: 'TZ Arietis', spectral: 'M4.5V', distLy: 14.58, raHours: 2.00, decDeg: 13.05, absMagV: 14.0, colorHex: '#fb7185', hasExoplanets: true },
  { id: 'gliese_687', name: 'Gliese 687', spectral: 'M3V', distLy: 14.84, raHours: 17.61, decDeg: 68.34, absMagV: 10.89, colorHex: '#f87171', hasExoplanets: true },
  { id: 'lhs_292', name: 'LHS 292', spectral: 'M6.5V', distLy: 14.87, raHours: 10.80, decDeg: -11.34, absMagV: 17.3, colorHex: '#ef4444', hasExoplanets: false },
  { id: 'gliese_674', name: 'Gliese 674', spectral: 'M3V', distLy: 14.85, raHours: 17.48, decDeg: -46.89, absMagV: 11.09, colorHex: '#f87171', hasExoplanets: true },
  { id: 'gj_1245', name: 'GJ 1245 A', spectral: 'M5.5V', distLy: 15.20, raHours: 19.90, decDeg: 44.48, absMagV: 15.1, colorHex: '#fb7185', hasExoplanets: false },
  { id: 'gliese_876', name: 'Gliese 876', spectral: 'M4V', distLy: 15.24, raHours: 22.89, decDeg: -14.26, absMagV: 11.81, colorHex: '#f87171', hasExoplanets: true },
  { id: 'gliese_440', name: 'Gliese 440 (WD)', spectral: 'DQ6', distLy: 15.12, raHours: 11.76, decDeg: -64.84, absMagV: 13.18, colorHex: '#93c5fd', hasExoplanets: false },
  { id: 'lhs_288', name: 'LHS 288', spectral: 'M5.5V', distLy: 15.80, raHours: 10.74, decDeg: -61.20, absMagV: 15.5, colorHex: '#fb7185', hasExoplanets: false },
  { id: 'groombridge_1618', name: 'Groombridge 1618', spectral: 'K7V', distLy: 15.89, raHours: 10.19, decDeg: 49.45, absMagV: 8.16, colorHex: '#fb923c', hasExoplanets: false },
  { id: 'ad_leonis', name: 'AD Leonis', spectral: 'M3V', distLy: 16.19, raHours: 10.33, decDeg: 19.87, absMagV: 10.96, colorHex: '#f87171', hasExoplanets: false },
  { id: '40_eridani_a', name: '40 Eridani A', spectral: 'K1V', distLy: 16.33, raHours: 4.25, decDeg: -7.65, absMagV: 5.92, colorHex: '#fbbf24', hasExoplanets: true },
  { id: '70_ophiuchi_a', name: '70 Ophiuchi A', spectral: 'K0V', distLy: 16.71, raHours: 18.09, decDeg: 2.50, absMagV: 5.51, colorHex: '#fbbf24', hasExoplanets: false },
  { id: 'altair', name: 'Altair', spectral: 'A7V', distLy: 16.73, raHours: 19.85, decDeg: 8.87, absMagV: 2.21, colorHex: '#e0f2fe', hasExoplanets: false },
  { id: 'sigma_draconis', name: 'Sigma Draconis', spectral: 'K0V', distLy: 18.79, raHours: 19.54, decDeg: 69.66, absMagV: 5.87, colorHex: '#fde047', hasExoplanets: false },
  { id: 'delta_pavonis', name: 'Delta Pavonis', spectral: 'G8IV', distLy: 19.89, raHours: 20.14, decDeg: -66.18, absMagV: 4.62, colorHex: '#fde047', hasExoplanets: false },
];

export function starRaDecTo3D(
  raHours: number,
  decDeg: number,
  distLy: number,
  sceneScale = 0.45
): [number, number, number] {
  const raRad = (safeFinite(raHours, 0) * 15 * Math.PI) / 180;
  const decRad = (safeFinite(decDeg, 0) * Math.PI) / 180;
  const r = safeFinite(distLy, 5) * sceneScale;
  return [
    r * Math.cos(decRad) * Math.cos(raRad),
    r * Math.sin(decRad),
    r * Math.cos(decRad) * Math.sin(raRad),
  ];
}

/* ============================================================================
 * F65: 12 Iconic Exotic Exoplanets + F68 ESI Calculator
 * ========================================================================== */

export type ExoticArchetype =
  | 'mega_rings'
  | 'lava_world'
  | 'iron_rain'
  | 'glass_wind'
  | 'circumbinary'
  | 'temperate_rocky'
  | 'hycean_ocean'
  | 'coal_absorber'
  | 'ancient_pulsar'
  | 'tidal_egg'
  | 'eyeball_ocean';

export interface ExoticExoplanetSpec {
  id: string;
  name: string;
  distLy: number;
  archetype: ExoticArchetype;
  radiusEarth: number;
  densityEarth: number;
  escapeVelEarth: number;
  surfaceTempK: number;
  primaryColorHex: string;
  secondaryColorHex: string;
  taglineEn: string;
  taglineVi: string;
}

export const EXOTIC_EXOPLANETS_12: ReadonlyArray<ExoticExoplanetSpec> = [
  {
    id: 'j1407b',
    name: '1SWASP J1407b',
    distLy: 434,
    archetype: 'mega_rings',
    radiusEarth: 15.0,
    densityEarth: 0.45,
    escapeVelEarth: 3.1,
    surfaceTempK: 1100,
    primaryColorHex: '#d97706',
    secondaryColorHex: '#fef3c7',
    taglineEn: 'Super-Saturn with a colossal 0.6 AU 37-ring system (200x wider than Saturn).',
    taglineVi: 'Siêu Sao Thổ sở hữu 37 vành đai khổng lồ rộng 0.6 AU (gấp 200 lần Sao Thổ).',
  },
  {
    id: '55_cancri_e',
    name: '55 Cancri e (Janssen)',
    distLy: 41,
    archetype: 'lava_world',
    radiusEarth: 1.88,
    densityEarth: 1.21,
    escapeVelEarth: 2.07,
    surfaceTempK: 2700,
    primaryColorHex: '#ef4444',
    secondaryColorHex: '#fbbf24',
    taglineEn: 'Carbon-rich super-Earth with global dayside silicate lava oceans.',
    taglineVi: 'Siêu Trái Đất giàu carbon với đại dương dung nham rực cháy phía ban ngày.',
  },
  {
    id: 'wasp_76b',
    name: 'WASP-76b',
    distLy: 634,
    archetype: 'iron_rain',
    radiusEarth: 20.5,
    densityEarth: 0.04,
    escapeVelEarth: 1.2,
    surfaceTempK: 2400,
    primaryColorHex: '#f97316',
    secondaryColorHex: '#475569',
    taglineEn: 'Ultra-hot Jupiter where vaporized iron condenses into molten iron rain at nightfall.',
    taglineVi: 'Sao Mộc siêu nóng nơi hơi sắt ngưng tụ thành mưa sắt nóng chảy bên rìa tối.',
  },
  {
    id: 'hd_189733b',
    name: 'HD 189733b',
    distLy: 64.5,
    archetype: 'glass_wind',
    radiusEarth: 12.6,
    densityEarth: 0.18,
    escapeVelEarth: 1.7,
    surfaceTempK: 1200,
    primaryColorHex: '#2563eb',
    secondaryColorHex: '#93c5fd',
    taglineEn: 'Deep cobalt sky swept by 8,700 km/h horizontal winds of molten silicate glass.',
    taglineVi: 'Bầu trời xanh coban với cơn bão thủy tinh silicat thổi ngang 8,700 km/h.',
  },
  {
    id: 'kepler_16b',
    name: 'Kepler-16b (Tatooine)',
    distLy: 245,
    archetype: 'circumbinary',
    radiusEarth: 8.45,
    densityEarth: 0.17,
    escapeVelEarth: 1.15,
    surfaceTempK: 200,
    primaryColorHex: '#64748b',
    secondaryColorHex: '#f59e0b',
    taglineEn: 'Cold Saturn-class world orbiting a binary K+M dwarf pair every 229 days.',
    taglineVi: 'Hành tinh khí lạnh quay quanh hệ sao đôi K+M mỗi 229 ngày.',
  },
  {
    id: 'trappist_1e',
    name: 'TRAPPIST-1e',
    distLy: 40.7,
    archetype: 'temperate_rocky',
    radiusEarth: 0.92,
    densityEarth: 0.89,
    escapeVelEarth: 0.87,
    surfaceTempK: 251,
    primaryColorHex: '#0ea5e9',
    secondaryColorHex: '#34d399',
    taglineEn: 'Prime Earth-sized habitable-zone candidate with rocky iron core.',
    taglineVi: 'Ứng viên hàng đầu cỡ Trái Đất trong vùng có thể ở được quanh sao lùn đỏ.',
  },
  {
    id: 'k2_18b',
    name: 'K2-18b',
    distLy: 124,
    archetype: 'hycean_ocean',
    radiusEarth: 2.61,
    densityEarth: 0.48,
    escapeVelEarth: 1.82,
    surfaceTempK: 284,
    primaryColorHex: '#0284c7',
    secondaryColorHex: '#a5f3fc',
    taglineEn: 'Hycean sub-Neptune showing JWST CH4 + CO2 signatures over liquid water.',
    taglineVi: 'Thế giới đại dương Hycean giàu H2 với vạch CH4 và CO2 đo bởi JWST.',
  },
  {
    id: 'proxima_b',
    name: 'Proxima Centauri b',
    distLy: 4.246,
    archetype: 'temperate_rocky',
    radiusEarth: 1.07,
    densityEarth: 0.96,
    escapeVelEarth: 1.04,
    surfaceTempK: 234,
    primaryColorHex: '#fb7185',
    secondaryColorHex: '#38bdf8',
    taglineEn: 'Closest known temperate exoplanet at just 4.25 light-years away.',
    taglineVi: 'Ngoại hành tinh ôn hòa gần Hệ Mặt Trời nhất ở khoảng cách 4.25 năm ánh sáng.',
  },
  {
    id: 'tres_2b',
    name: 'TrES-2b',
    distLy: 706,
    archetype: 'coal_absorber',
    radiusEarth: 14.3,
    densityEarth: 0.12,
    escapeVelEarth: 1.5,
    surfaceTempK: 1750,
    primaryColorHex: '#0f172a',
    secondaryColorHex: '#dc2626',
    taglineEn: 'Darkest known planet: reflects <1% of light, glowing faint ember crimson.',
    taglineVi: 'Hành tinh tối nhất được biết: phản xạ dưới 1% ánh sáng, chỉ le lói ánh than đỏ.',
  },
  {
    id: 'psr_b1620_26b',
    name: 'PSR B1620-26 b',
    distLy: 12400,
    archetype: 'ancient_pulsar',
    radiusEarth: 12.2,
    densityEarth: 0.44,
    escapeVelEarth: 2.5,
    surfaceTempK: 75,
    primaryColorHex: '#818cf8',
    secondaryColorHex: '#22d3ee',
    taglineEn: 'Methuselah: 12.7-billion-year-old giant orbiting a pulsar + white dwarf pair.',
    taglineVi: 'Hành tinh Methuselah 12.7 tỷ năm tuổi quay quanh cặp sao xung pulsar và sao lùn trắng.',
  },
  {
    id: 'wasp_12b',
    name: 'WASP-12b',
    distLy: 1410,
    archetype: 'tidal_egg',
    radiusEarth: 21.3,
    densityEarth: 0.05,
    escapeVelEarth: 1.3,
    surfaceTempK: 2580,
    primaryColorHex: '#b45309',
    secondaryColorHex: '#f43f5e',
    taglineEn: 'Tidally stretched into an egg as its host star strips its outer atmosphere.',
    taglineVi: 'Bị lực thủy triều kéo méo thành hình quả trứng và mất dần khí quyển vào sao chủ.',
  },
  {
    id: 'lhs_1140b',
    name: 'LHS 1140 b',
    distLy: 48.9,
    archetype: 'eyeball_ocean',
    radiusEarth: 1.73,
    densityEarth: 1.08,
    escapeVelEarth: 1.8,
    surfaceTempK: 279,
    primaryColorHex: '#38bdf8',
    secondaryColorHex: '#f8fafc',
    taglineEn: 'Tidally locked ice-and-ocean eyeball world with a 4,000 km substellar sea.',
    taglineVi: 'Thế giới mắt cầu khóa thủy triều với biển lỏng 4,000 km hướng thẳng về phía sao.',
  },
];

export interface EarthSimilarityResult {
  esiGlobal: number;
  esiInterior: number;
  esiSurface: number;
  esiRadius: number;
  esiDensity: number;
  esiEscapeVel: number;
  esiTemp: number;
  tierEn: 'Earth Twin' | 'Habitable Candidate' | 'Marginal' | 'Hostile';
  tierVi: string;
}

function esiTerm(val: number, ref: number, weight: number): number {
  const denom = val + ref;
  if (denom <= 0) return 0;
  const base = Math.max(0, 1 - Math.abs(val - ref) / denom);
  return Math.pow(base, weight / 4);
}

/**
 * Computes Schulze-Makuch (2011) Earth Similarity Index (ESI).
 * Weights: R (0.57), rho (1.07), v_esc (0.70), T_surf (5.58).
 */
export function evaluateEarthSimilarityIndex(
  radiusEarth: number,
  densityEarth: number,
  escapeVelEarth: number,
  surfaceTempK: number
): EarthSimilarityResult {
  const r = clampFinite(radiusEarth, 0.1, 30.0, 1.0);
  const d = clampFinite(densityEarth, 0.02, 5.0, 1.0);
  const v = clampFinite(escapeVelEarth, 0.1, 10.0, 1.0);
  const t = clampFinite(surfaceTempK, 40, 4000, 288);

  const wR = 0.57;
  const wD = 1.07;
  const wV = 0.70;
  const wT = 5.58;

  const termR = Math.pow(Math.max(0, 1 - Math.abs(r - 1) / (r + 1)), wR * 0.5);
  const termD = Math.pow(Math.max(0, 1 - Math.abs(d - 1) / (d + 1)), wD * 0.5);
  const termV = Math.pow(Math.max(0, 1 - Math.abs(v - 1) / (v + 1)), wV * 0.5);
  const termT = Math.pow(Math.max(0, 1 - Math.abs(t - 288) / (t + 288)), wT * 0.5);

  const esiInterior = Math.sqrt(termR * termD);
  const esiSurface = Math.sqrt(termV * termT);
  const esiGlobal =
    esiTerm(r, 1.0, wR) *
    esiTerm(d, 1.0, wD) *
    esiTerm(v, 1.0, wV) *
    esiTerm(t, 288, wT);

  let tierEn: EarthSimilarityResult['tierEn'] = 'Hostile';
  let tierVi = 'Khắc nghiệt';
  if (esiGlobal >= 0.85) {
    tierEn = 'Earth Twin';
    tierVi = 'Song sinh Trái Đất';
  } else if (esiGlobal >= 0.70) {
    tierEn = 'Habitable Candidate';
    tierVi = 'Tiềm năng Sinh sống';
  } else if (esiGlobal >= 0.50) {
    tierEn = 'Marginal';
    tierVi = 'Cận biên';
  }

  return {
    esiGlobal: Number(clampFinite(esiGlobal, 0, 1, 0).toFixed(3)),
    esiInterior: Number(clampFinite(esiInterior, 0, 1, 0).toFixed(3)),
    esiSurface: Number(clampFinite(esiSurface, 0, 1, 0).toFixed(3)),
    esiRadius: Number(termR.toFixed(3)),
    esiDensity: Number(termD.toFixed(3)),
    esiEscapeVel: Number(termV.toFixed(3)),
    esiTemp: Number(termT.toFixed(3)),
    tierEn,
    tierVi,
  };
}

/* ============================================================================
 * F66: Exo-Sky Planetarium (Sol Magnitude & Distorted Constellations)
 * ========================================================================== */

export interface ExoSkyState {
  observerStar: NearbyStarSpec;
  solApparentMag: number;
  solNakedEyeVisible: boolean;
  solDirectionRaHours: number;
  solDirectionDecDeg: number;
  parallaxShiftDeg: number;
}

export function evaluateExoSkyFromStar(starId: string): ExoSkyState {
  const star = NEARBY_STARS_20LY.find((s) => s.id === starId) ?? NEARBY_STARS_20LY[0];
  const distPc = Math.max(0.1, star.distLy / 3.26156);
  // Sol M_V = +4.83 -> m_V = 4.83 + 5*log10(d_pc / 10)
  const solApparentMag = 4.83 + 5 * Math.log10(distPc / 10);
  const solDirectionRaHours = (star.raHours + 12) % 24;
  const solDirectionDecDeg = -star.decDeg;
  // Angular shift of a 15 pc background star when observer moves distPc away from Sol
  const parallaxShiftDeg = (Math.atan2(distPc, 15) * 180) / Math.PI;

  return {
    observerStar: star,
    solApparentMag: Number(solApparentMag.toFixed(2)),
    solNakedEyeVisible: solApparentMag <= 6.2,
    solDirectionRaHours: Number(solDirectionRaHours.toFixed(2)),
    solDirectionDecDeg: Number(solDirectionDecDeg.toFixed(1)),
    parallaxShiftDeg: Number(parallaxShiftDeg.toFixed(1)),
  };
}

/* ============================================================================
 * F67 & F69: Arecibo 23x73 Semiprime Grid & Interactive Drake Equation
 * ========================================================================== */

export const ARECIBO_WIDTH = 23;
export const ARECIBO_HEIGHT = 73;

/**
 * Generates the canonical 23x73 (1,679-bit) 1974 Arecibo interstellar binary pattern.
 */
export function generateAreciboBitmap(): Uint8Array {
  const grid = new Uint8Array(ARECIBO_WIDTH * ARECIBO_HEIGHT);
  const set = (x: number, y: number) => {
    if (x >= 0 && x < ARECIBO_WIDTH && y >= 0 && y < ARECIBO_HEIGHT) {
      grid[y * ARECIBO_WIDTH + x] = 1;
    }
  };

  // 1. Rows 0..3: Binary numbers 1..10
  for (let n = 1; n <= 10; n++) {
    const col = 1 + (n - 1) * 2;
    set(col, 3);
    for (let b = 0; b < 3; b++) {
      if ((n >> b) & 1) set(col, 2 - b);
    }
  }

  // 2. Rows 6..11: Atomic numbers H(1), C(6), N(7), O(8), P(15)
  const atoms = [1, 6, 7, 8, 15];
  atoms.forEach((z, idx) => {
    const col = 5 + idx * 3;
    set(col, 10);
    for (let b = 0; b < 4; b++) {
      if ((z >> b) & 1) set(col, 9 - b);
    }
  });

  // 3. Rows 14..26: DNA nucleotides blocks
  for (let y = 14; y <= 25; y += 3) {
    for (let x = 2; x <= 8; x += 2) set(x, y);
    for (let x = 14; x <= 20; x += 2) set(x, y + 1);
  }

  // 4. Rows 28..42: DNA double helix + central vertical sugar-phosphate backbone
  for (let y = 28; y <= 41; y++) {
    set(11, y);
    const phase = (y - 28) * 0.62;
    const dx = Math.round(Math.sin(phase) * 5);
    set(11 + dx, y);
    set(11 - dx, y);
  }

  // 5. Rows 44..54: Human figure + binary height & population bars
  set(11, 45);
  set(10, 46); set(11, 46); set(12, 46);
  for (let y = 47; y <= 50; y++) set(11, y);
  set(9, 47); set(10, 47); set(12, 47); set(13, 47);
  set(10, 51); set(12, 51);
  set(10, 52); set(12, 52);
  for (let x = 2; x <= 5; x++) set(x, 48); // height
  for (let x = 16; x <= 20; x++) {
    set(x, 49);
    if (x % 2 === 0) set(x, 50);
  }

  // 6. Rows 56..60: Solar System (Sun + 9 planets, Earth raised)
  set(1, 58); set(2, 58); set(1, 59); set(2, 59); // Sun
  const planetCols = [4, 6, 8, 10, 12, 14, 16, 18, 20];
  planetCols.forEach((col, i) => {
    const row = i === 2 ? 57 : 59; // Earth raised toward human figure
    set(col, row);
    if (i === 4 || i === 5) set(col, 58); // Jupiter / Saturn larger
  });

  // 7. Rows 63..71: Arecibo 305 m dish parabola + feed focus
  for (let x = 3; x <= 19; x++) {
    const dx = x - 11;
    const y = 68 - Math.round((dx * dx) / 16);
    set(x, y);
  }
  set(11, 64);
  set(10, 65); set(12, 65);
  for (let x = 8; x <= 14; x++) set(x, 71);

  return grid;
}

export interface DrakeEquationParams {
  rStar: number; // stars/yr (~1.5..3)
  fp: number; // fraction with planets (0..1)
  ne: number; // habitable planets per system (0.1..5)
  fl: number; // fraction developing life (0..1)
  fi: number; // fraction intelligent (0..1)
  fc: number; // fraction communicating (0..1)
  lYears: number; // communicative lifetime (100..1e7)
}

export interface DrakeEquationResult {
  nCivilizations: number;
  meanSeparationLy: number;
  milkyWayShareLabel: string;
}

export function evaluateDrakeEquation(p: DrakeEquationParams): DrakeEquationResult {
  const rStar = clampFinite(p.rStar, 0.5, 10, 2.0);
  const fp = clampFinite(p.fp, 0.01, 1, 0.85);
  const ne = clampFinite(p.ne, 0.05, 5, 0.4);
  const fl = clampFinite(p.fl, 0.001, 1, 0.25);
  const fi = clampFinite(p.fi, 0.001, 1, 0.15);
  const fc = clampFinite(p.fc, 0.001, 1, 0.2);
  const lYears = clampFinite(p.lYears, 50, 1e7, 5000);

  const nCivilizations = rStar * fp * ne * fl * fi * fc * lYears;
  // Galactic habitable disk volume ~ 1.5e13 ly^3 (R=50,000 ly, thickness=2000 ly)
  const diskVolLy3 = Math.PI * 45000 * 45000 * 1800;
  const meanSeparationLy =
    nCivilizations > 1 ? Math.cbrt(diskVolLy3 / nCivilizations) : 90000;

  return {
    nCivilizations: Number(clampFinite(nCivilizations, 0, 1e9, 1).toFixed(2)),
    meanSeparationLy: Math.round(clampFinite(meanSeparationLy, 10, 100000, 50000)),
    milkyWayShareLabel:
      nCivilizations >= 1000
        ? 'Crowded Galaxy'
        : nCivilizations >= 10
        ? 'Sparse Archipelago'
        : 'Near-Solitude',
  };
}

/* ============================================================================
 * F70: 3D Hubble / JWST Deep Field Galaxy Light-Cone
 * ========================================================================== */

export interface DeepFieldGalaxySample {
  index: number;
  xNorm: number;
  yNorm: number;
  redshiftZ: number;
  lookbackGyr: number;
  colorHex: string;
  sizeRel: number;
}

export interface DeepFieldSummary {
  maxRedshiftZ: number;
  oldestLookbackGyr: number;
  galaxies: DeepFieldGalaxySample[];
  highZCount: number;
}

export function redshiftToLookbackGyr(z: number): number {
  const safeZ = clampFinite(z, 0.05, 16, 2.0);
  // Smooth Planck-calibrated approximation (H0=67.4, Om=0.315, OL=0.685, t0=13.8 Gyr)
  return clampFinite(13.8 * (1 - Math.pow(1 + safeZ, -1.42)), 0.1, 13.65, 10.0);
}

export function generateDeepFieldGalaxies(
  count: number,
  maxRedshiftZ: number
): DeepFieldSummary {
  const n = Math.round(clampFinite(count, 40, 900, 360));
  const zMax = clampFinite(maxRedshiftZ, 1.5, 14.5, 12.0);
  const galaxies: DeepFieldGalaxySample[] = [];
  let highZCount = 0;

  for (let i = 0; i < n; i++) {
    const s1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const u1 = s1 - Math.floor(s1);
    const s2 = Math.sin(i * 78.233 + 1.732) * 29431.123;
    const u2 = s2 - Math.floor(s2);
    const s3 = Math.sin(i * 45.164 + 9.42) * 19384.61;
    const u3 = s3 - Math.floor(s3);

    const angle = u1 * Math.PI * 2;
    const radial = Math.sqrt(u2);
    const xNorm = Math.cos(angle) * radial;
    const yNorm = Math.sin(angle) * radial;
    const redshiftZ = 0.2 + Math.pow(u3, 1.15) * (zMax - 0.2);
    const lookbackGyr = redshiftToLookbackGyr(redshiftZ);

    let colorHex = '#93c5fd';
    if (redshiftZ >= 8.0) {
      colorHex = '#ef4444';
      highZCount++;
    } else if (redshiftZ >= 4.0) {
      colorHex = '#fb923c';
    } else if (redshiftZ >= 1.5) {
      colorHex = '#fde047';
    }

    const sizeRel = clampFinite(1.35 / Math.sqrt(0.4 + redshiftZ * 0.7), 0.25, 1.4, 0.7);
    galaxies.push({
      index: i,
      xNorm: Number(xNorm.toFixed(4)),
      yNorm: Number(yNorm.toFixed(4)),
      redshiftZ: Number(redshiftZ.toFixed(2)),
      lookbackGyr: Number(lookbackGyr.toFixed(2)),
      colorHex,
      sizeRel: Number(sizeRel.toFixed(3)),
    });
  }

  return {
    maxRedshiftZ: Number(zMax.toFixed(1)),
    oldestLookbackGyr: Number(redshiftToLookbackGyr(zMax).toFixed(2)),
    galaxies,
    highZCount,
  };
}
