export interface AtmosphereMilestone {
  id: string;
  pressureBar: number;
  altitudeKm?: number;
  labelVi: string;
  labelEn: string;
}

export const ATMOSPHERE_MILESTONES: readonly AtmosphereMilestone[] = [
  {
    id: 'one_bar',
    pressureBar: 1.0,
    labelVi: 'Mốc chuẩn 1 bar (Mặt biển Trái Đất)',
    labelEn: '1 bar Standard Reference',
  },
  {
    id: 'armstrong_limit',
    pressureBar: 0.0618,
    altitudeKm: 19.2,
    labelVi: 'Ngưỡng sôi Armstrong (0.0618 bar · ~19 km)',
    labelEn: 'Armstrong Limit (0.0618 bar · ~19 km)',
  },
  {
    id: 'venus_aerostat',
    pressureBar: 0.56,
    altitudeKm: 54,
    labelVi: 'Vùng khí cầu Sao Kim (52–55 km · ~0.56 bar)',
    labelEn: 'Venus Aerostat Zone (52–55 km · ~0.56 bar)',
  },
  {
    id: 'ozone_layer',
    pressureBar: 0.025,
    altitudeKm: 25,
    labelVi: 'Tầng Ozon chắn tia cực tím (20–35 km)',
    labelEn: 'Ozone UV Shield Layer (20–35 km)',
  },
];

export interface AtmosphereSample {
  bodyId: string;
  altitudeKm: number;
  tempK: number;
  tempC: number;
  pressureBar: number;
  densityKgM3: number;
  soundSpeedMs: number;
  windMs: number;
  cloudDeckLabel: string;
  cloudDeckLabelVi: string;
  cloudDeckLabelEn: string;
  milestones: AtmosphereMilestone[];
}

interface AtmoNode {
  altKm: number;
  tempK: number;
  pressureBar: number;
  windMs: number;
  deckVi: string;
  deckEn: string;
}

interface BodyAtmosphereModel {
  gamma: number;
  molarMassKgMol: number;
  nodes: AtmoNode[];
}

const GAS_CONSTANT_R = 8.31446;

const ATMOSPHERE_MODELS: Record<string, BodyAtmosphereModel> = {
  venus: {
    gamma: 1.29,
    molarMassKgMol: 0.04345,
    nodes: [
      { altKm: 0, tempK: 737.15, pressureBar: 92.0, windMs: 1.2, deckVi: 'Khí quyển siêu tới hạn CO₂ mặt đất', deckEn: 'Supercritical CO₂ Surface Layer' },
      { altKm: 30, tempK: 495.15, pressureBar: 9.8, windMs: 32, deckVi: 'Tầng đối lưu dưới khô nóng', deckEn: 'Hot Lower Troposphere' },
      { altKm: 48, tempK: 363.15, pressureBar: 1.35, windMs: 74, deckVi: 'Đáy tầng mây H₂SO₄ dày đặc', deckEn: 'Lower H₂SO₄ Cloud Base' },
      { altKm: 50, tempK: 318.15, pressureBar: 1.0, windMs: 85, deckVi: 'Mốc chuẩn 1 bar trong mây H₂SO₄', deckEn: '1 bar Reference inside H₂SO₄ Clouds' },
      { altKm: 54, tempK: 295.15, pressureBar: 0.56, windMs: 98, deckVi: 'Vùng khí cầu Sao Kim (22°C · H₂SO₄ giữa)', deckEn: 'Venus Aerostat Zone (22°C · Middle H₂SO₄ Deck)' },
      { altKm: 65, tempK: 245.15, pressureBar: 0.11, windMs: 105, deckVi: 'Đỉnh tầng mây axit sunfuric (sóng UV chữ Y)', deckEn: 'Upper H₂SO₄ Cloud Top (UV Y-Wave)' },
      { altKm: 100, tempK: 175.0, pressureBar: 0.00004, windMs: 45, deckVi: 'Tầng trung lưu cực lạnh & lớp mù trên', deckEn: 'Mesosphere & Upper Haze' },
      { altKm: 250, tempK: 290.0, pressureBar: 1e-10, windMs: 15, deckVi: 'Tầng nhiệt đêm 100 K / ngày 300 K', deckEn: 'Thermosphere Day/Night Transition' },
      { altKm: 600, tempK: 320.0, pressureBar: 1e-13, windMs: 5, deckVi: 'Tầng ngoại quyển tiếp xúc gió Mặt Trời', deckEn: 'Exosphere / Induced Ionopause' },
    ],
  },
  earth: {
    gamma: 1.4,
    molarMassKgMol: 0.02897,
    nodes: [
      { altKm: 0, tempK: 288.15, pressureBar: 1.01325, windMs: 8, deckVi: 'Mực nước biển 1 bar & Mây H₂O đối lưu', deckEn: 'Sea Level 1 bar & H₂O Tropospheric Clouds' },
      { altKm: 12, tempK: 216.65, pressureBar: 0.194, windMs: 38, deckVi: 'Đỉnh tầng đối lưu & dòng tia phản lực', deckEn: 'Tropopause & Subtropical Jet Stream' },
      { altKm: 19.2, tempK: 216.65, pressureBar: 0.0618, windMs: 20, deckVi: 'Ngưỡng sôi Armstrong (0.0618 bar)', deckEn: 'Armstrong Limit (0.0618 bar)' },
      { altKm: 25, tempK: 221.65, pressureBar: 0.025, windMs: 28, deckVi: 'Tầng Ozon (O₃) hấp thụ cực tím', deckEn: 'Stratospheric Ozone (O₃) Layer' },
      { altKm: 50, tempK: 270.65, pressureBar: 0.0008, windMs: 52, deckVi: 'Đỉnh tầng bình lưu', deckEn: 'Stratopause' },
      { altKm: 82, tempK: 190.0, pressureBar: 0.000008, windMs: 65, deckVi: 'Mây dạ quang cực cao (Noctilucent H₂O)', deckEn: 'Polar Mesospheric Noctilucent Clouds' },
      { altKm: 100, tempK: 195.0, pressureBar: 0.0000003, windMs: 80, deckVi: 'Đường Kármán & Ranh giới vũ trụ', deckEn: 'Kármán Line & Lower Airglow' },
      { altKm: 300, tempK: 850.0, pressureBar: 1e-10, windMs: 120, deckVi: 'Tầng nhiệt & quỹ đạo ISS / Cực quang', deckEn: 'Thermosphere / LEO / Auroral Oval' },
      { altKm: 600, tempK: 1050.0, pressureBar: 1e-12, windMs: 90, deckVi: 'Đáy tầng ngoại quyển hydro', deckEn: 'Exobase Hydrogen Envelope' },
    ],
  },
  mars: {
    gamma: 1.3,
    molarMassKgMol: 0.04334,
    nodes: [
      { altKm: 0, tempK: 210.0, pressureBar: 0.0061, windMs: 12, deckVi: 'Mặt đất CO₂ 6.1 mbar & Lớp biên bụi', deckEn: '6.1 mbar CO₂ Surface & Dust Boundary' },
      { altKm: 22, tempK: 185.0, pressureBar: 0.0008, windMs: 32, deckVi: 'Đỉnh Olympus Mons & Mây băng H₂O đuôi núi', deckEn: 'Olympus Mons Peak & H₂O Ice Orographic Clouds' },
      { altKm: 55, tempK: 155.0, pressureBar: 0.00003, windMs: 65, deckVi: 'Mây tinh thể băng CO₂ tầng trung lưu', deckEn: 'Mesospheric CO₂ Ice Cirrus' },
      { altKm: 120, tempK: 140.0, pressureBar: 1e-8, windMs: 85, deckVi: 'Tầng đồng hóa CO₂ / N₂', deckEn: 'Homopause' },
      { altKm: 250, tempK: 230.0, pressureBar: 1e-11, windMs: 40, deckVi: 'Tầng điện ly & đuôi thoát khí gió Mặt Trời', deckEn: 'Ionosphere & Solar Wind Escape' },
      { altKm: 600, tempK: 270.0, pressureBar: 1e-14, windMs: 15, deckVi: 'Vành nhật hoa hydro ngoại quyển', deckEn: 'Hydrogen Exosphere Corona' },
    ],
  },
  jupiter: {
    gamma: 1.43,
    molarMassKgMol: 0.00222,
    nodes: [
      { altKm: 0, tempK: 165.0, pressureBar: 1.0, windMs: 110, deckVi: 'Mốc 1 bar & Tầng mây Amoniac (NH₃)', deckEn: '1 bar Ref & NH₃ Ammonia Cloud Deck' },
      { altKm: 25, tempK: 132.0, pressureBar: 0.4, windMs: 135, deckVi: 'Tầng mù NH₃ trên & Vết Đỏ Lớn', deckEn: 'Upper NH₃ Haze & Great Red Spot Top' },
      { altKm: 60, tempK: 112.0, pressureBar: 0.1, windMs: 145, deckVi: 'Đỉnh tầng đối lưu (Tropopause)', deckEn: 'Tropopause' },
      { altKm: 140, tempK: 165.0, pressureBar: 0.001, windMs: 90, deckVi: 'Tầng bình lưu hydrocacbon (C₂H₆/C₂H₂)', deckEn: 'Hydrocarbon Stratosphere' },
      { altKm: 320, tempK: 520.0, pressureBar: 1e-6, windMs: 180, deckVi: 'Tầng nhiệt nung bởi cực quang 5 MA', deckEn: 'Auroral-Heated Thermosphere' },
      { altKm: 600, tempK: 940.0, pressureBar: 1e-9, windMs: 120, deckVi: 'Tầng điện ly nối ống thông lượng Io', deckEn: 'Upper Ionosphere' },
    ],
  },
  saturn: {
    gamma: 1.42,
    molarMassKgMol: 0.00207,
    nodes: [
      { altKm: 0, tempK: 134.0, pressureBar: 1.0, windMs: 380, deckVi: 'Mốc 1 bar & Mây NH₃ / Lục giác cực', deckEn: '1 bar Ref & NH₃ Clouds / Polar Hexagon' },
      { altKm: 45, tempK: 95.0, pressureBar: 0.35, windMs: 420, deckVi: 'Dòng tia xích đạo siêu mạnh 1,500 km/h', deckEn: 'Equatorial 420 m/s Super-Jet & NH₃ Ice' },
      { altKm: 90, tempK: 82.0, pressureBar: 0.1, windMs: 260, deckVi: 'Đỉnh tầng đối lưu lạnh 82 K', deckEn: 'Cold 82 K Tropopause' },
      { altKm: 220, tempK: 145.0, pressureBar: 0.001, windMs: 140, deckVi: 'Tầng bình lưu hấp thụ tia cực tím', deckEn: 'Hydrocarbon Stratosphere' },
      { altKm: 600, tempK: 420.0, pressureBar: 1e-8, windMs: 80, deckVi: 'Tầng nhiệt & vùng mưa nước vành đai', deckEn: 'Thermosphere & Ring-Rain Ionosphere' },
    ],
  },
  uranus: {
    gamma: 1.4,
    molarMassKgMol: 0.00264,
    nodes: [
      { altKm: 0, tempK: 76.0, pressureBar: 1.0, windMs: 190, deckVi: 'Mốc 1 bar & Mây băng Metan (CH₄) / H₂S', deckEn: '1 bar Ref & CH₄ / H₂S Cloud Deck' },
      { altKm: 50, tempK: 53.0, pressureBar: 0.12, windMs: 240, deckVi: 'Điểm lạnh kỷ lục Hệ Mặt Trời (53 K)', deckEn: 'Coldest Planetary Tropopause (53 K)' },
      { altKm: 200, tempK: 120.0, pressureBar: 0.0005, windMs: 120, deckVi: 'Tầng bình lưu mũ mù cực mùa hạ', deckEn: 'Stratospheric Polar Hood Haze' },
      { altKm: 600, tempK: 620.0, pressureBar: 1e-8, windMs: 60, deckVi: 'Tầng nhiệt mở rộng nóng bất thường', deckEn: 'Extended Hot Thermosphere' },
    ],
  },
  neptune: {
    gamma: 1.4,
    molarMassKgMol: 0.00268,
    nodes: [
      { altKm: 0, tempK: 72.0, pressureBar: 1.0, windMs: 520, deckVi: 'Mốc 1 bar & Mây Metan/H₂S gió siêu thanh', deckEn: '1 bar Ref & Supersonic CH₄/H₂S Deck' },
      { altKm: 40, tempK: 55.0, pressureBar: 0.25, windMs: 580, deckVi: 'Mây ti trắng Scooter & Vết Tối Lớn (2,100 km/h)', deckEn: 'Methane Cirrus Scooter & 580 m/s Winds' },
      { altKm: 120, tempK: 110.0, pressureBar: 0.004, windMs: 280, deckVi: 'Tầng bình lưu ấm nhờ nhiệt nội sinh 2.61×', deckEn: 'Stratosphere Warmed by 2.61× Internal Flux' },
      { altKm: 600, tempK: 680.0, pressureBar: 1e-8, windMs: 90, deckVi: 'Tầng nhiệt & cực quang tứ cực lệch tâm', deckEn: 'Thermosphere & Multipole Auroral Zone' },
    ],
  },
  titan: {
    gamma: 1.4,
    molarMassKgMol: 0.0279,
    nodes: [
      { altKm: 0, tempK: 93.7, pressureBar: 1.45, windMs: 2, deckVi: 'Mặt đất N₂ 1.45 bar & Mưa metan lỏng', deckEn: '1.45 bar N₂ Surface & Liquid CH₄ Weather' },
      { altKm: 40, tempK: 71.0, pressureBar: 0.14, windMs: 32, deckVi: 'Mây metan-etan tầng đối lưu lạnh', deckEn: 'Tropopause & Methane-Ethane Clouds' },
      { altKm: 180, tempK: 165.0, pressureBar: 0.0012, windMs: 110, deckVi: 'Tầng mù tholin cam đặc (Haze)', deckEn: 'Dense Orange Tholin Stratospheric Haze' },
      { altKm: 480, tempK: 175.0, pressureBar: 0.000004, windMs: 160, deckVi: 'Lớp mù tách rời xanh tím (Detached Haze 500 km)', deckEn: 'Detached Blue-Violet Haze Layer (~500 km)' },
      { altKm: 600, tempK: 160.0, pressureBar: 1e-7, windMs: 120, deckVi: 'Tầng điện ly tổng hợp hydrocacbon nặng', deckEn: 'Upper Ionosphere Tholin Synthesis' },
    ],
  },
  dwarf_pluto: {
    gamma: 1.4,
    molarMassKgMol: 0.028,
    nodes: [
      { altKm: 0, tempK: 44.0, pressureBar: 0.000011, windMs: 4, deckVi: 'Khí quyển nitơ 11 µbar trên sông băng Sputnik', deckEn: '11 µbar N₂/CH₄ Surface Atmosphere' },
      { altKm: 50, tempK: 102.0, pressureBar: 0.000004, windMs: 12, deckVi: 'Đảo nghịch nhiệt ấm lên nhanh nhờ CH₄', deckEn: 'CH₄ Radiative Inversion Layer' },
      { altKm: 200, tempK: 72.0, pressureBar: 0.0000004, windMs: 8, deckVi: '20 lớp mù xanh quang hóa ngược nắng', deckEn: '20-Layer Photochemical Blue Haze' },
      { altKm: 600, tempK: 65.0, pressureBar: 1e-9, windMs: 5, deckVi: 'Thoát khí chậm (Haze cooling regime)', deckEn: 'Upper Exobase' },
    ],
  },
};

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function sampleAtmosphereProfile(bodyId: string, altitudeKmInput: number): AtmosphereSample {
  const altitudeKm = clampNumber(altitudeKmInput, 0, 600, 0);
  const model = ATMOSPHERE_MODELS[bodyId];

  if (!model) {
    // Trace exosphere / vacuum fallback
    return {
      bodyId,
      altitudeKm,
      tempK: 180,
      tempC: Number((180 - 273.15).toFixed(2)),
      pressureBar: 1e-12,
      densityKgM3: 1e-14,
      soundSpeedMs: 0,
      windMs: 0,
      cloudDeckLabel: 'Surface-Bound Exosphere (Vacuum)',
      cloudDeckLabelVi: 'Ngoại quyển cực loãng (Chân không)',
      cloudDeckLabelEn: 'Surface-Bound Exosphere (Vacuum)',
      milestones: [...ATMOSPHERE_MILESTONES],
    };
  }

  const { nodes, gamma, molarMassKgMol } = model;
  let lower = nodes[0];
  let upper = nodes[nodes.length - 1];

  for (let i = 0; i < nodes.length - 1; i++) {
    if (altitudeKm >= nodes[i].altKm && altitudeKm <= nodes[i + 1].altKm) {
      lower = nodes[i];
      upper = nodes[i + 1];
      break;
    }
  }
  if (altitudeKm >= nodes[nodes.length - 1].altKm) {
    lower = nodes[nodes.length - 1];
    upper = nodes[nodes.length - 1];
  }

  const span = upper.altKm - lower.altKm;
  const t = span > 1e-6 ? (altitudeKm - lower.altKm) / span : 0;

  const tempK = lower.tempK + (upper.tempK - lower.tempK) * t;
  const logP0 = Math.log(Math.max(1e-15, lower.pressureBar));
  const logP1 = Math.log(Math.max(1e-15, upper.pressureBar));
  const pressureBar = Math.exp(logP0 + (logP1 - logP0) * t);
  const windMs = lower.windMs + (upper.windMs - lower.windMs) * t;

  const pressurePa = pressureBar * 1e5;
  const densityKgM3 = (pressurePa * molarMassKgMol) / (GAS_CONSTANT_R * Math.max(1, tempK));
  const soundSpeedMs =
    pressureBar >= 1e-9
      ? Math.sqrt((gamma * GAS_CONSTANT_R * tempK) / molarMassKgMol)
      : 0;

  const nearestNode = t < 0.5 ? lower : upper;

  return {
    bodyId,
    altitudeKm: Number(altitudeKm.toFixed(2)),
    tempK: Number(tempK.toFixed(2)),
    tempC: Number((tempK - 273.15).toFixed(2)),
    pressureBar: Number(pressureBar.toPrecision(4)),
    densityKgM3: Number(densityKgM3.toPrecision(4)),
    soundSpeedMs: Number(soundSpeedMs.toFixed(1)),
    windMs: Number(windMs.toFixed(1)),
    cloudDeckLabel: nearestNode.deckEn,
    cloudDeckLabelVi: nearestNode.deckVi,
    cloudDeckLabelEn: nearestNode.deckEn,
    milestones: [...ATMOSPHERE_MILESTONES],
  };
}

export function sampleAtmosphereSeries(bodyId: string, stepKm = 20): AtmosphereSample[] {
  const safeStep = clampNumber(stepKm, 5, 100, 20);
  const out: AtmosphereSample[] = [];
  for (let alt = 0; alt <= 600; alt += safeStep) {
    out.push(sampleAtmosphereProfile(bodyId, alt));
  }
  if (out[out.length - 1]?.altitudeKm !== 600) {
    out.push(sampleAtmosphereProfile(bodyId, 600));
  }
  return out;
}
