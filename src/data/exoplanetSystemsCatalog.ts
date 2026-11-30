export type ExoplanetSystemId =
  | 'alpha_centauri'
  | 'j1407_system'
  | 'wasp_76'
  | 'kepler_186'
  | 'psr_b1257';

export const EXOPLANET_SYSTEM_IDS: readonly ExoplanetSystemId[] = [
  'alpha_centauri',
  'j1407_system',
  'wasp_76',
  'kepler_186',
  'psr_b1257',
] as const;

export interface BilingualText {
  vi: string;
  en: string;
}

export interface ExoplanetBodySpec {
  id: string;
  name: string;
  orbitalPeriodDays: number;
  semiMajorAxisAu: number;
  massEarth: number;
  radiusEarth: number;
  eccentricity: number;
  eqTempK: number;
  inHabitableZone: boolean;
  colorHex: string;
  visualRadius: number;
  visualOrbitRadius: number;
  inclinationDeg: number;
  argPeriapsisRad: number;
  phaseOffsetRad: number;
  notes: BilingualText;
}

export interface HostStarSpec {
  name: string;
  spectralType: string;
  colorHex: string;
  secondaryColorHex?: string;
  massSolar: number;
  tempK: number;
  radiusSolar: number;
  spinPeriodMs?: number;
}

export interface J1407RingBandSpec {
  index: number;
  innerRadiusAu: number;
  outerRadiusAu: number;
  opticalDepth: number;
  isGapAdjacent: boolean;
}

export interface ExoplanetSystemSpec {
  id: ExoplanetSystemId;
  name: BilingualText;
  subtitle: BilingualText;
  scienceNotes: BilingualText;
  distanceLy: number;
  hostStar: HostStarSpec;
  planets: ExoplanetBodySpec[];
  primaryPlanetId: string;
  ringCount?: number;
  ringOuterRadiusAu?: number;
  moonGapAu?: number;
  tidallyLocked?: boolean;
  daysideTempK?: number;
  nightsideTempK?: number;
}

export interface SpectralLineShiftResult {
  rvMs: number;
  beta: number;
  dopplerFactor: number;
  hAlphaRestNm: number;
  hAlphaObservedNm: number;
  hAlphaDeltaNm: number;
  naD1RestNm: number;
  naD1ObservedNm: number;
  naD1DeltaNm: number;
  naD2RestNm: number;
  naD2ObservedNm: number;
  naD2DeltaNm: number;
}

export interface DopplerSample {
  phase: number;
  rvMs: number;
  hAlphaDeltaNm: number;
  naDDeltaNm: number;
}

export interface TransitSample {
  phase: number;
  flux: number;
}

const C_LIGHT_MS = 299_792_458;
const H_ALPHA_REST_NM = 656.28;
const NA_D1_REST_NM = 589.59;
const NA_D2_REST_NM = 589.0;
const JUPITER_MASS_IN_EARTH = 317.828;
const SUN_RADIUS_IN_EARTH = 109.076;

/**
 * 37 concentric rings for J1407b spanning ~0.04 AU to 0.60 AU with a prominent
 * exomoon clearing gap centered at 0.40 AU (Kenworthy & Mamajek 2015 model).
 */
export const J1407_RING_BANDS: readonly J1407RingBandSpec[] = (() => {
  const count = 37;
  const rMin = 0.04;
  const rMax = 0.6;
  const step = (rMax - rMin) / count;
  const bands: J1407RingBandSpec[] = [];

  for (let i = 0; i < count; i++) {
    const innerRadiusAu = rMin + i * step;
    const outerRadiusAu = innerRadiusAu + step;
    const midAu = 0.5 * (innerRadiusAu + outerRadiusAu);

    // Prominent 0.40 AU exomoon clearing gap (bands around 0.388..0.418 AU)
    const distFromMoonGap = Math.abs(midAu - 0.4);
    const inMoonGap = distFromMoonGap < 0.019;
    // Secondary narrower Cassini-like resonance sub-gaps for fine multi-dip structure
    const inInnerSubGap = Math.abs(midAu - 0.225) < 0.009 || Math.abs(midAu - 0.315) < 0.008;

    let opticalDepth: number;
    if (inMoonGap) {
      opticalDepth = 0.015;
    } else if (inInnerSubGap) {
      opticalDepth = 0.14;
    } else {
      const radialFalloff = 0.94 - 0.42 * ((midAu - rMin) / (rMax - rMin));
      const ringletWave = 0.22 * Math.sin(i * 1.45 + 0.4) + 0.14 * Math.cos(i * 2.65);
      opticalDepth = Math.max(0.18, Math.min(0.96, radialFalloff + ringletWave));
    }

    bands.push({
      index: i,
      innerRadiusAu: Number(innerRadiusAu.toFixed(4)),
      outerRadiusAu: Number(outerRadiusAu.toFixed(4)),
      opticalDepth: Number(opticalDepth.toFixed(4)),
      isGapAdjacent: distFromMoonGap < 0.038,
    });
  }

  return bands;
})();

export const EXOPLANET_SYSTEMS: Record<ExoplanetSystemId, ExoplanetSystemSpec> = {
  alpha_centauri: {
    id: 'alpha_centauri',
    name: {
      vi: 'Hệ Sao Đôi Alpha Centauri & Proxima',
      en: 'Alpha Centauri Binary & Proxima System',
    },
    subtitle: {
      vi: 'Hệ sao láng giềng gần nhất · 4,37 năm ánh sáng',
      en: 'Nearest stellar neighbor · 4.37 light-years',
    },
    scienceNotes: {
      vi: 'Hệ ba sao gồm cặp sao đôi A (G2V) và B (K1V) quay quanh tâm khối cùng sao lùn đỏ Proxima Centauri. Proxima b nằm trong vùng ở được với chu kỳ 11,19 ngày.',
      en: 'Hierarchical triple system with G2V/K1V binary Alpha Centauri A/B and red dwarf companion Proxima Centauri, hosting temperate terrestrial world Proxima b in the habitable zone.',
    },
    distanceLy: 4.37,
    hostStar: {
      name: 'Alpha Centauri A/B + Proxima',
      spectralType: 'G2V + K1V + M5.5Ve',
      colorHex: '#fef08a',
      secondaryColorHex: '#fb923c',
      massSolar: 0.122, // Proxima host mass for RV of Proxima b/d
      tempK: 5790,
      radiusSolar: 1.22,
    },
    primaryPlanetId: 'proxima_b',
    tidallyLocked: true,
    planets: [
      {
        id: 'proxima_d',
        name: 'Proxima Centauri d',
        orbitalPeriodDays: 5.122,
        semiMajorAxisAu: 0.02885,
        massEarth: 0.26,
        radiusEarth: 0.81,
        eccentricity: 0.04,
        eqTempK: 360,
        inHabitableZone: false,
        colorHex: '#f59e0b',
        visualRadius: 0.28,
        visualOrbitRadius: 2.35,
        inclinationDeg: 86.5,
        argPeriapsisRad: 0.4,
        phaseOffsetRad: 0.8,
        notes: {
          vi: 'Hành tinh dưới khối lượng Trái Đất (0,26 M⊕) phát hiện qua dịch chuyển Doppler 39 cm/s bằng phổ kế ESPRESSO.',
          en: 'Sub-Earth mass planet (0.26 M_Earth) detected via 39 cm/s radial-velocity wobble with ESPRESSO.',
        },
      },
      {
        id: 'proxima_b',
        name: 'Proxima Centauri b',
        orbitalPeriodDays: 11.186,
        semiMajorAxisAu: 0.04856,
        massEarth: 1.07,
        radiusEarth: 1.03,
        eccentricity: 0.02,
        eqTempK: 234,
        inHabitableZone: true,
        colorHex: '#38bdf8',
        visualRadius: 0.36,
        visualOrbitRadius: 3.65,
        inclinationDeg: 88.2,
        argPeriapsisRad: 1.1,
        phaseOffsetRad: 2.2,
        notes: {
          vi: 'Ngoại hành tinh đá gần Trái Đất nhất nằm trong vùng ở được của Proxima Centauri.',
          en: 'Nearest known rocky exoplanet orbiting inside Proxima Centauri habitable zone.',
        },
      },
    ],
  },

  j1407_system: {
    id: 'j1407_system',
    name: {
      vi: 'Hệ Siêu Vành Đai J1407b (V1400 Centauri)',
      en: 'J1407b Super-Ring System (V1400 Centauri)',
    },
    subtitle: {
      vi: '37 vành đồng tâm 0,6 AU & khe trăng 0,4 AU',
      en: '37 concentric rings (0.6 AU) & 0.4 AU exomoon gap',
    },
    scienceNotes: {
      vi: 'Vật thể đồng hành J1407b sở hữu hệ 37 vành bụi khổng lồ bán kính ~0,6 AU (lớn gấp ~200 lần vành Sao Thổ), bị một ngoại vệ tinh dọn sạch tạo khe trống nổi bật tại bán kính 0,4 AU.',
      en: 'Substellar companion J1407b hosts a gargantuan 37-ring disk spanning ~0.6 AU across, carved by a prominent 0.4 AU clearing gap attributed to a forming exomoon.',
    },
    distanceLy: 451,
    hostStar: {
      name: 'V1400 Centauri',
      spectralType: 'K5IVe',
      colorHex: '#fb923c',
      massSolar: 0.9,
      tempK: 4500,
      radiusSolar: 0.99,
    },
    primaryPlanetId: 'j1407b',
    ringCount: 37,
    ringOuterRadiusAu: 0.6,
    moonGapAu: 0.4,
    planets: [
      {
        id: 'j1407b',
        name: 'J1407b',
        orbitalPeriodDays: 3725,
        semiMajorAxisAu: 3.9,
        massEarth: 6356, // ~20 Jupiter masses
        radiusEarth: 14.5,
        eccentricity: 0.65,
        eqTempK: 310,
        inHabitableZone: false,
        colorHex: '#d97706',
        visualRadius: 0.65,
        visualOrbitRadius: 8.4,
        inclinationDeg: 89.2,
        argPeriapsisRad: 0.72,
        phaseOffsetRad: 0.0,
        notes: {
          vi: 'Quá cảnh năm 2007 kéo dài 56 ngày với hàng chục nhịp tắt sáng bất đối xứng qua 37 vành và đỉnh hồi sáng tại khe 0,4 AU.',
          en: '56-day eclipse in 2007 revealed asymmetric multi-dip occultations across 37 rings with a sharp brightness recovery at the 0.4 AU gap.',
        },
      },
    ],
  },

  wasp_76: {
    id: 'wasp_76',
    name: {
      vi: 'WASP-76b · Sao Mộc Siêu Nóng Mưa Sắt',
      en: 'WASP-76b · Molten Iron Rain Ultra-Hot Jupiter',
    },
    subtitle: {
      vi: 'Khóa thủy triều ~2.400 K · Ngưng tụ sắt phía ban đêm',
      en: 'Tidally locked ~2,400 K dayside · Iron condensation nightside',
    },
    scienceNotes: {
      vi: 'WASP-76b bị khóa thủy triều quanh sao F7V ở khoảng cách 0,033 AU: bán cầu ngày đạt ~2.400 K làm bốc hơi sắt, gió siêu thanh thổi qua ranh giới hoàng hôn tạo mưa sắt nóng chảy rơi xuống bán cầu đêm.',
      en: 'Tidally locked at 0.033 AU from its F7V host, WASP-76b reaches ~2,400 K on its dayside vaporizing iron, which blows across the evening terminator and condenses into molten iron rain on the nightside.',
    },
    distanceLy: 634,
    hostStar: {
      name: 'WASP-76',
      spectralType: 'F7V',
      colorHex: '#fef9c3',
      massSolar: 1.458,
      tempK: 6329,
      radiusSolar: 1.756,
    },
    primaryPlanetId: 'wasp_76b',
    tidallyLocked: true,
    daysideTempK: 2400,
    nightsideTempK: 1500,
    planets: [
      {
        id: 'wasp_76b',
        name: 'WASP-76b',
        orbitalPeriodDays: 1.8099,
        semiMajorAxisAu: 0.033,
        massEarth: 284.1, // 0.894 MJ
        radiusEarth: 20.8, // 1.854 RJ
        eccentricity: 0.0,
        eqTempK: 2160,
        inHabitableZone: false,
        colorHex: '#f97316',
        visualRadius: 0.92,
        visualOrbitRadius: 5.5,
        inclinationDeg: 89.6,
        argPeriapsisRad: 0.0,
        phaseOffsetRad: 0.3,
        notes: {
          vi: 'Phổ hấp thụ vạch kép Na D và Fe I dịch xanh mạnh ở rìa hoàng hôn cho thấy luồng gió sắt siêu thanh.',
          en: 'Asymmetric blueshifted Fe I and Na D absorption across the evening limb reveals supersonic iron winds.',
        },
      },
    ],
  },

  kepler_186: {
    id: 'kepler_186',
    name: {
      vi: 'Hệ Kepler-186 · 5 Hành Tinh Đá',
      en: 'Kepler-186 · Five-Planet Rocky System',
    },
    subtitle: {
      vi: 'Sao lùn đỏ M1V · Kepler-186f cỡ Trái Đất trong vùng ở được',
      en: 'M1V red dwarf · Earth-sized Kepler-186f in habitable zone',
    },
    scienceNotes: {
      vi: 'Kepler-186 là sao lùn đỏ M1V sở hữu 5 hành tinh đá (b, c, d, e, f). Kepler-186f (1,17 R⊕, chu kỳ 129,9 ngày) là ngoại hành tinh kích thước Trái Đất đầu tiên được xác nhận trong vùng ở được.',
      en: 'M1V red dwarf Kepler-186 hosts five rocky planets (b, c, d, e, f), capped by Kepler-186f (1.17 R_Earth, 129.9 d), the first validated Earth-sized planet in the habitable zone.',
    },
    distanceLy: 579,
    hostStar: {
      name: 'Kepler-186',
      spectralType: 'M1V',
      colorHex: '#f97316',
      massSolar: 0.544,
      tempK: 3755,
      radiusSolar: 0.523,
    },
    primaryPlanetId: 'kepler_186f',
    tidallyLocked: true,
    planets: [
      {
        id: 'kepler_186b',
        name: 'Kepler-186b',
        orbitalPeriodDays: 3.887,
        semiMajorAxisAu: 0.0432,
        massEarth: 1.24,
        radiusEarth: 1.07,
        eccentricity: 0.04,
        eqTempK: 579,
        inHabitableZone: false,
        colorHex: '#fb7185',
        visualRadius: 0.25,
        visualOrbitRadius: 2.5,
        inclinationDeg: 88.8,
        argPeriapsisRad: 0.2,
        phaseOffsetRad: 0.2,
        notes: {
          vi: 'Hành tinh đá trong cùng nóng rực sát sao chủ M1V.',
          en: 'Innermost scorched rocky world orbiting every 3.89 days.',
        },
      },
      {
        id: 'kepler_186c',
        name: 'Kepler-186c',
        orbitalPeriodDays: 7.267,
        semiMajorAxisAu: 0.0653,
        massEarth: 2.1,
        radiusEarth: 1.25,
        eccentricity: 0.04,
        eqTempK: 468,
        inHabitableZone: false,
        colorHex: '#f59e0b',
        visualRadius: 0.29,
        visualOrbitRadius: 3.6,
        inclinationDeg: 89.0,
        argPeriapsisRad: 0.9,
        phaseOffsetRad: 1.5,
        notes: {
          vi: 'Siêu Trái Đất đá thứ hai trong chuỗi cộng hưởng quỹ đạo gần 2:1.',
          en: 'Second rocky super-Earth in a near-resonant inner compact architecture.',
        },
      },
      {
        id: 'kepler_186d',
        name: 'Kepler-186d',
        orbitalPeriodDays: 13.343,
        semiMajorAxisAu: 0.0977,
        massEarth: 2.54,
        radiusEarth: 1.4,
        eccentricity: 0.04,
        eqTempK: 382,
        inHabitableZone: false,
        colorHex: '#eab308',
        visualRadius: 0.32,
        visualOrbitRadius: 4.85,
        inclinationDeg: 89.2,
        argPeriapsisRad: 1.7,
        phaseOffsetRad: 2.7,
        notes: {
          vi: 'Hành tinh lớn nhất trong hệ (1,40 R⊕), chuyển tiếp giữa đá và khí quyển dày.',
          en: 'Largest planet in the system (1.40 R_Earth) near the rocky-volatile boundary.',
        },
      },
      {
        id: 'kepler_186e',
        name: 'Kepler-186e',
        orbitalPeriodDays: 22.408,
        semiMajorAxisAu: 0.1381,
        massEarth: 2.15,
        radiusEarth: 1.27,
        eccentricity: 0.04,
        eqTempK: 322,
        inHabitableZone: false,
        colorHex: '#a3e635',
        visualRadius: 0.3,
        visualOrbitRadius: 6.2,
        inclinationDeg: 89.4,
        argPeriapsisRad: 2.3,
        phaseOffsetRad: 4.1,
        notes: {
          vi: 'Hành tinh thứ tư nằm ngay rìa trong vùng ở được.',
          en: 'Fourth rocky planet just interior to the conservative habitable zone.',
        },
      },
      {
        id: 'kepler_186f',
        name: 'Kepler-186f',
        orbitalPeriodDays: 129.944,
        semiMajorAxisAu: 0.432,
        massEarth: 1.71,
        radiusEarth: 1.17,
        eccentricity: 0.04,
        eqTempK: 188,
        inHabitableZone: true,
        colorHex: '#10b981',
        visualRadius: 0.33,
        visualOrbitRadius: 8.6,
        inclinationDeg: 89.96,
        argPeriapsisRad: 0.6,
        phaseOffsetRad: 5.2,
        notes: {
          vi: 'Hành tinh cỡ Trái Đất đầu tiên được xác nhận trong vùng ở được quanh sao khác.',
          en: 'First validated Earth-sized planet orbiting within a star habitable zone.',
        },
      },
    ],
  },

  psr_b1257: {
    id: 'psr_b1257',
    name: {
      vi: 'Hệ Pulsar Mili-giây PSR B1257+12',
      en: 'Millisecond Pulsar PSR B1257+12 System',
    },
    subtitle: {
      vi: 'Chu kỳ quay 6,22 ms · 3 hành tinh pulsar đầu tiên được phát hiện',
      en: '6.22 ms spin period · First exoplanets ever confirmed (3 worlds)',
    },
    scienceNotes: {
      vi: 'Sao neutron quay 161 vòng/giây (chu kỳ 6,22 ms) phát hai chùm bức xạ lưỡng cực. Ba hành tinh Draugr, Poltergeist và Phobetor được phát hiện năm 1992 nhờ sai lệch thời điểm xung radio.',
      en: 'Rapidly spinning neutron star (6.22 ms period) sweeping bipolar beams while three planets (Draugr, Poltergeist, Phobetor) perturb pulsar arrival times.',
    },
    distanceLy: 2300,
    hostStar: {
      name: 'PSR B1257+12',
      spectralType: 'Millisecond Pulsar',
      colorHex: '#38bdf8',
      massSolar: 1.4,
      tempK: 28850,
      radiusSolar: 0.000014,
      spinPeriodMs: 6.22,
    },
    primaryPlanetId: 'poltergeist',
    planets: [
      {
        id: 'draugr',
        name: 'Draugr (PSR B1257+12 b)',
        orbitalPeriodDays: 25.262,
        semiMajorAxisAu: 0.19,
        massEarth: 0.02,
        radiusEarth: 0.34,
        eccentricity: 0.0,
        eqTempK: 720,
        inHabitableZone: false,
        colorHex: '#94a3b8',
        visualRadius: 0.2,
        visualOrbitRadius: 3.4,
        inclinationDeg: 50.0,
        argPeriapsisRad: 0.0,
        phaseOffsetRad: 0.4,
        notes: {
          vi: 'Hành tinh nhẹ nhất từng đo được (~0,02 M⊕, gấp đôi khối lượng Mặt Trăng).',
          en: 'Lowest-mass exoplanet known (~0.02 M_Earth, roughly twice lunar mass).',
        },
      },
      {
        id: 'poltergeist',
        name: 'Poltergeist (PSR B1257+12 c)',
        orbitalPeriodDays: 66.5419,
        semiMajorAxisAu: 0.36,
        massEarth: 4.3,
        radiusEarth: 1.55,
        eccentricity: 0.0186,
        eqTempK: 520,
        inHabitableZone: false,
        colorHex: '#38bdf8',
        visualRadius: 0.38,
        visualOrbitRadius: 5.8,
        inclinationDeg: 53.0,
        argPeriapsisRad: 4.36,
        phaseOffsetRad: 2.1,
        notes: {
          vi: 'Siêu Trái Đất chịu bức xạ tia X từ đĩa tàn tích siêu tân tinh cổ đại.',
          en: 'Super-Earth formed in fallback supernova debris under intense pulsar wind.',
        },
      },
      {
        id: 'phobetor',
        name: 'Phobetor (PSR B1257+12 d)',
        orbitalPeriodDays: 98.2114,
        semiMajorAxisAu: 0.46,
        massEarth: 3.9,
        radiusEarth: 1.5,
        eccentricity: 0.0252,
        eqTempK: 460,
        inHabitableZone: false,
        colorHex: '#a78bfa',
        visualRadius: 0.36,
        visualOrbitRadius: 8.1,
        inclinationDeg: 47.0,
        argPeriapsisRad: 1.88,
        phaseOffsetRad: 4.5,
        notes: {
          vi: 'Hành tinh ngoài cùng trong cặp cộng hưởng gần 3:2 với Poltergeist.',
          en: 'Outer pulsar planet locked in a near 3:2 gravitational interaction with Poltergeist.',
        },
      },
    ],
  },
};

export function getExoplanetSystem(systemId: ExoplanetSystemId): ExoplanetSystemSpec {
  return EXOPLANET_SYSTEMS[systemId] ?? EXOPLANET_SYSTEMS.alpha_centauri;
}

/**
 * Exact relativistic Doppler wavelength shift for H-alpha (656.28 nm) and Na D doublet (589.59 / 589.00 nm).
 * Positive rvMs = receding (redshift, delta > 0); negative rvMs = approaching (blueshift, delta < 0).
 */
export function computeSpectralLineShiftNm(rvMs: number): SpectralLineShiftResult {
  const beta = Math.max(-0.99, Math.min(0.99, rvMs / C_LIGHT_MS));
  const dopplerFactor = Math.sqrt((1 + beta) / (1 - beta));
  const hAlphaObservedNm = H_ALPHA_REST_NM * dopplerFactor;
  const naD1ObservedNm = NA_D1_REST_NM * dopplerFactor;
  const naD2ObservedNm = NA_D2_REST_NM * dopplerFactor;

  return {
    rvMs,
    beta,
    dopplerFactor,
    hAlphaRestNm: H_ALPHA_REST_NM,
    hAlphaObservedNm,
    hAlphaDeltaNm: hAlphaObservedNm - H_ALPHA_REST_NM,
    naD1RestNm: NA_D1_REST_NM,
    naD1ObservedNm,
    naD1DeltaNm: naD1ObservedNm - NA_D1_REST_NM,
    naD2RestNm: NA_D2_REST_NM,
    naD2ObservedNm,
    naD2DeltaNm: naD2ObservedNm - NA_D2_REST_NM,
  };
}

function solveEccentricAnomaly(meanAnomalyRad: number, eccentricity: number): number {
  const e = Math.max(0, Math.min(0.95, eccentricity));
  let E = meanAnomalyRad;
  for (let i = 0; i < 6; i++) {
    const f = E - e * Math.sin(E) - meanAnomalyRad;
    const fp = 1 - e * Math.cos(E);
    E -= f / Math.max(1e-6, fp);
  }
  return E;
}

function computeKeplerianSemiAmplitudeMs(
  starMassSolar: number,
  planet: ExoplanetBodySpec
): number {
  const mPlanetJup = planet.massEarth / JUPITER_MASS_IN_EARTH;
  const mStarPlusPlanet = starMassSolar + mPlanetJup * 0.000954588;
  const periodYr = Math.max(1e-4, planet.orbitalPeriodDays / 365.25);
  const sinI = Math.sin((planet.inclinationDeg * Math.PI) / 180);
  const denom = Math.sqrt(Math.max(1e-4, 1 - planet.eccentricity * planet.eccentricity));
  return (
    (28.4329 / denom) *
    (mPlanetJup * sinI) *
    Math.pow(mStarPlusPlanet, -2 / 3) *
    Math.pow(periodYr, -1 / 3)
  );
}

/**
 * Deterministic multi-planet Keplerian radial velocity curve (m/s) across phase 0..1.
 */
export function computeDopplerRadialVelocitySeries(
  systemId: ExoplanetSystemId,
  samples = 96
): DopplerSample[] {
  const sys = getExoplanetSystem(systemId);
  const count = Math.max(8, Math.floor(samples));
  const primaryPlanet =
    sys.planets.find((p) => p.id === sys.primaryPlanetId) ?? sys.planets[0];
  const refPeriodDays = primaryPlanet.orbitalPeriodDays;

  const planetK = sys.planets.map((p) => ({
    planet: p,
    K: computeKeplerianSemiAmplitudeMs(sys.hostStar.massSolar, p),
  }));

  const out: DopplerSample[] = [];
  for (let i = 0; i < count; i++) {
    const phase = count === 1 ? 0 : i / (count - 1);
    const tDays = phase * refPeriodDays;
    let rvMs = 0;

    for (const { planet, K } of planetK) {
      const meanAnomaly =
        ((2 * Math.PI * tDays) / planet.orbitalPeriodDays + planet.phaseOffsetRad) %
        (Math.PI * 2);
      const E = solveEccentricAnomaly(meanAnomaly, planet.eccentricity);
      const nu =
        2 *
        Math.atan2(
          Math.sqrt(1 + planet.eccentricity) * Math.sin(E * 0.5),
          Math.sqrt(1 - planet.eccentricity) * Math.cos(E * 0.5)
        );
      rvMs +=
        K *
        (Math.cos(nu + planet.argPeriapsisRad) +
          planet.eccentricity * Math.cos(planet.argPeriapsisRad));
    }

    const shift = computeSpectralLineShiftNm(rvMs);
    out.push({
      phase,
      rvMs,
      hAlphaDeltaNm: shift.hAlphaDeltaNm,
      naDDeltaNm: shift.naD1DeltaNm,
    });
  }

  return out;
}

function evaluateJ1407RingOpticalDepth(radiusAu: number, azimuthRad: number): number {
  // Opaque substellar companion core
  if (radiusAu <= 0.016) {
    return 12.0;
  }
  if (radiusAu < 0.04 || radiusAu > 0.6) {
    return 0;
  }

  for (let i = 0; i < J1407_RING_BANDS.length; i++) {
    const band = J1407_RING_BANDS[i];
    if (radiusAu >= band.innerRadiusAu && radiusAu <= band.outerRadiusAu) {
      // Smooth sub-ringlet modulation + slight azimuthal warp asymmetry (ingress vs egress)
      const localU =
        (radiusAu - band.innerRadiusAu) / Math.max(1e-5, band.outerRadiusAu - band.innerRadiusAu);
      const edgeTaper = 0.85 + 0.15 * Math.sin(localU * Math.PI);
      const azimuthalWarp = 1 + 0.22 * Math.sin(azimuthRad + 0.55);
      return band.opticalDepth * edgeTaper * azimuthalWarp;
    }
  }

  return 0;
}

function computeJ1407TransitFluxAtPhase(phase: number): number {
  // Map transit phase [-0.5, 0.5] to projected star offset [-0.66 AU, +0.66 AU]
  const starX0 = phase * 1.32;
  const starY0 = 0.042;
  const rStarAu = 0.0145;

  // Ring plane tilt & foreshortening (causes realistic ingress/egress asymmetry)
  const chordTiltRad = 0.24;
  const cosT = Math.cos(chordTiltRad);
  const sinT = Math.sin(chordTiltRad);
  const foreshortenY = 1.65;

  let weightedAttenuated = 0;
  let totalWeight = 0;

  const gridN = 7;
  for (let gx = 0; gx < gridN; gx++) {
    const ux = -1 + (2 * gx) / (gridN - 1);
    for (let gy = 0; gy < gridN; gy++) {
      const uy = -1 + (2 * gy) / (gridN - 1);
      const r2 = ux * ux + uy * uy;
      if (r2 > 1.0) continue;

      const mu = Math.sqrt(Math.max(0, 1 - r2));
      // Solar-type quadratic limb darkening
      const limbIntensity = 1 - 0.35 * (1 - mu) - 0.22 * (1 - mu) * (1 - mu);

      const xSky = starX0 + ux * rStarAu;
      const ySky = starY0 + uy * rStarAu;

      const xRing = xSky * cosT - ySky * sinT;
      const yRing = (xSky * sinT + ySky * cosT) * foreshortenY;
      const rRing = Math.hypot(xRing, yRing);
      const azimuth = Math.atan2(yRing, xRing);

      const tau = evaluateJ1407RingOpticalDepth(rRing, azimuth);
      const transmit = Math.exp(-tau);

      weightedAttenuated += limbIntensity * transmit;
      totalWeight += limbIntensity;
    }
  }

  const flux = totalWeight > 0 ? weightedAttenuated / totalWeight : 1.0;
  return Math.max(0.05, Math.min(1.0, flux));
}

/**
 * Deterministic normalized transit light curve (flux <= 1.0) across phase [-0.5, 0.5].
 * For j1407_system, integrates 37 ring optical-depth bands across a limb-darkened stellar disk,
 * reproducing asymmetric multi-dip structure and the 0.4 AU exomoon gap recovery spike.
 */
export function computeTransitLightCurve(
  systemId: ExoplanetSystemId,
  samples = 128
): TransitSample[] {
  const count = Math.max(16, Math.floor(samples));
  const out: TransitSample[] = [];

  if (systemId === 'j1407_system') {
    for (let i = 0; i < count; i++) {
      const phase = -0.5 + i / (count - 1);
      out.push({
        phase,
        flux: computeJ1407TransitFluxAtPhase(phase),
      });
    }
    return out;
  }

  const sys = getExoplanetSystem(systemId);
  const primary = sys.planets.find((p) => p.id === sys.primaryPlanetId) ?? sys.planets[0];
  const rStarEarth = Math.max(0.01, sys.hostStar.radiusSolar * SUN_RADIUS_IN_EARTH);
  const rawDepth = Math.pow(primary.radiusEarth / rStarEarth, 2);
  // Clamp visual transit depth for tiny pulsar/M-dwarf systems so plots stay physically ordered and readable
  const transitDepth =
    systemId === 'psr_b1257'
      ? 0.008
      : Math.max(0.0012, Math.min(0.06, rawDepth));
  const halfDuration = systemId === 'wasp_76' ? 0.085 : 0.055;

  for (let i = 0; i < count; i++) {
    const phase = -0.5 + i / (count - 1);
    const absP = Math.abs(phase);
    let flux = 1.0;

    if (absP < halfDuration) {
      const u = absP / halfDuration;
      // Smooth limb-darkened transit trough
      const ingressFactor = u < 0.72 ? 1.0 : Math.cos(((u - 0.72) / 0.28) * (Math.PI * 0.5));
      const limbWeight = 0.86 + 0.14 * Math.sqrt(Math.max(0, 1 - u * u));
      flux = 1.0 - transitDepth * ingressFactor * limbWeight;
    } else if (systemId === 'wasp_76') {
      // Dayside thermal emission + hotspot shift phase curve (baseline <= 1.0)
      const hotspotOffset = 0.04;
      const dayPhase = 0.5 * (1 - Math.cos(2 * Math.PI * (phase - hotspotOffset)));
      flux = 1.0 - 0.0045 * (1 - dayPhase);
    }

    out.push({
      phase,
      flux: Math.max(0.01, Math.min(1.0, flux)),
    });
  }

  return out;
}

export function interpolateDopplerAtPhase(
  series: readonly DopplerSample[],
  phase: number
): DopplerSample {
  if (series.length === 0) {
    return { phase: 0, rvMs: 0, hAlphaDeltaNm: 0, naDDeltaNm: 0 };
  }
  const wrapped = ((phase % 1) + 1) % 1;
  const idx = Math.min(series.length - 1, Math.round(wrapped * (series.length - 1)));
  return series[idx];
}

export function interpolateTransitAtPhase(
  series: readonly TransitSample[],
  phase: number
): TransitSample {
  if (series.length === 0) {
    return { phase: 0, flux: 1.0 };
  }
  const wrapped = ((phase % 1) + 1) % 1 - 0.5;
  const norm = Math.max(0, Math.min(1, wrapped + 0.5));
  const idx = Math.min(series.length - 1, Math.round(norm * (series.length - 1)));
  return series[idx];
}
