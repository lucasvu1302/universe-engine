export type SolarChannelId =
  | 'continuum_6173'
  | 'aia_171'
  | 'aia_193'
  | 'aia_304'
  | 'aia_131'
  | 'hmi_magnetogram';

export type SolarHelioPMode = 'none' | 'l2_m2' | 'l6_m4' | 'l12_m8';

export type SolarCutawayAngle = 0 | 90 | 180;

export type SolarInteriorZoneId =
  | 'core'
  | 'radiative_zone'
  | 'convection_zone'
  | 'photosphere_chromosphere';

export interface SolarChannelMeta {
  id: SolarChannelId;
  shaderIndex: number;
  wavelengthAngstrom: number;
  temperatureMK: number;
  coreColorHex: string;
  rimColorHex: string;
  accentColorHex: string;
  labelEn: string;
  labelVi: string;
  descriptionEn: string;
  descriptionVi: string;
}

export const SOLAR_CHANNELS: readonly SolarChannelMeta[] = [
  {
    id: 'continuum_6173',
    shaderIndex: 0,
    wavelengthAngstrom: 6173,
    temperatureMK: 0.0058,
    coreColorHex: '#fff9e6',
    rimColorHex: '#ff4400',
    accentColorHex: '#fbbf24',
    labelEn: 'HMI Continuum 6173 Å',
    labelVi: 'Quang cầu liên tục 6173 Å',
    descriptionEn: 'Visible-light photosphere granulation, limb darkening, and sunspot umbra/penumbra at 5,800 K.',
    descriptionVi: 'Hạt đối lưu quang cầu khả kiến, tối viền Eddington và vết đen Mặt Trời ở 5.800 K.',
  },
  {
    id: 'aia_171',
    shaderIndex: 1,
    wavelengthAngstrom: 171,
    temperatureMK: 0.6,
    coreColorHex: '#fef08a',
    rimColorHex: '#d97706',
    accentColorHex: '#f59e0b',
    labelEn: 'AIA 171 Å (Fe IX · 0.6 MK)',
    labelVi: 'AIA 171 Å (Fe IX · 0,6 MK)',
    descriptionEn: 'Quiet corona and upper transition-region golden magnetic coronal loops.',
    descriptionVi: 'Nhật hoa tĩnh và vòng từ trường vàng rực ở vùng chuyển tiếp 600.000 K.',
  },
  {
    id: 'aia_193',
    shaderIndex: 2,
    wavelengthAngstrom: 193,
    temperatureMK: 1.2,
    coreColorHex: '#fed7aa',
    rimColorHex: '#9a3412',
    accentColorHex: '#ea580c',
    labelEn: 'AIA 193 Å (Fe XII · 1.2 MK)',
    labelVi: 'AIA 193 Å (Fe XII · 1,2 MK)',
    descriptionEn: 'Hot corona and dark open-field coronal holes feeding high-speed solar wind.',
    descriptionVi: 'Nhật hoa nóng 1,2 triệu K làm nổi bật lỗ nhật hoa tối phóng gió Mặt Trời tốc độ cao.',
  },
  {
    id: 'aia_304',
    shaderIndex: 3,
    wavelengthAngstrom: 304,
    temperatureMK: 0.05,
    coreColorHex: '#fca5a5',
    rimColorHex: '#b91c1c',
    accentColorHex: '#ef4444',
    labelEn: 'AIA 304 Å (He II · 0.05 MK)',
    labelVi: 'AIA 304 Å (He II · 0,05 MK)',
    descriptionEn: 'Chromosphere supergranulation network, active filaments, and ruby solar prominences.',
    descriptionVi: 'Mạng lưới sắc cầu He II 50.000 K, sợi từ và tai lửa hồng ngoại cực tím.',
  },
  {
    id: 'aia_131',
    shaderIndex: 4,
    wavelengthAngstrom: 131,
    temperatureMK: 10.0,
    coreColorHex: '#99f6e4',
    rimColorHex: '#0e7490',
    accentColorHex: '#22d3ee',
    labelEn: 'AIA 131 Å (Fe XXI · 10 MK)',
    labelVi: 'AIA 131 Å (Fe XXI · 10 MK)',
    descriptionEn: 'Superheated 10 MK flaring plasma ribbons and reconnection arcades.',
    descriptionVi: 'Plasma bùng phát siêu nóng 10 triệu K và cung tái kết nối từ trường.',
  },
  {
    id: 'hmi_magnetogram',
    shaderIndex: 5,
    wavelengthAngstrom: 6173,
    temperatureMK: 0.0058,
    coreColorHex: '#f8fafc',
    rimColorHex: '#1e293b',
    accentColorHex: '#94a3b8',
    labelEn: 'HMI Magnetogram (±B)',
    labelVi: 'Từ đồ HMI (±B)',
    descriptionEn: 'Line-of-sight photospheric magnetic flux polarity showing Hale 22-year N/S dipole reversal.',
    descriptionVi: 'Bản đồ phân cực từ thông quang cầu thể hiện chu kỳ đảo cực Hale 22 năm.',
  },
] as const;

export const SOLAR_CHANNEL_BY_ID: Record<SolarChannelId, SolarChannelMeta> = {
  continuum_6173: SOLAR_CHANNELS[0],
  aia_171: SOLAR_CHANNELS[1],
  aia_193: SOLAR_CHANNELS[2],
  aia_304: SOLAR_CHANNELS[3],
  aia_131: SOLAR_CHANNELS[4],
  hmi_magnetogram: SOLAR_CHANNELS[5],
};

export function getSolarChannelMeta(channelId: SolarChannelId = 'continuum_6173'): SolarChannelMeta {
  return SOLAR_CHANNEL_BY_ID[channelId] ?? SOLAR_CHANNEL_BY_ID.continuum_6173;
}

export interface SolarInteriorZoneSpec {
  id: SolarInteriorZoneId;
  innerRadiusNorm: number;
  outerRadiusNorm: number;
  temperatureLabel: string;
  densityLabel: string;
  colorHex: string;
  emissiveHex: string;
  labelEn: string;
  labelVi: string;
}

export const SOLAR_INTERIOR_ZONES: readonly SolarInteriorZoneSpec[] = [
  {
    id: 'core',
    innerRadiusNorm: 0.0,
    outerRadiusNorm: 0.25,
    temperatureLabel: '15.7 MK',
    densityLabel: '150 g/cm³',
    colorHex: '#fef9c3',
    emissiveHex: '#ffffff',
    labelEn: 'Thermonuclear Core (0–0.25 R☉)',
    labelVi: 'Lõi nhiệt hạch (0–0,25 R☉)',
  },
  {
    id: 'radiative_zone',
    innerRadiusNorm: 0.25,
    outerRadiusNorm: 0.7,
    temperatureLabel: '7.0 → 2.0 MK',
    densityLabel: '20 → 0.2 g/cm³',
    colorHex: '#fbbf24',
    emissiveHex: '#f59e0b',
    labelEn: 'Radiative Zone (0.25–0.70 R☉)',
    labelVi: 'Đới bức xạ (0,25–0,70 R☉)',
  },
  {
    id: 'convection_zone',
    innerRadiusNorm: 0.7,
    outerRadiusNorm: 1.0,
    temperatureLabel: '2.0 MK → 5,800 K',
    densityLabel: '0.2 → 10⁻⁷ g/cm³',
    colorHex: '#f97316',
    emissiveHex: '#ea580c',
    labelEn: 'Convection Zone (0.70–1.00 R☉)',
    labelVi: 'Đới đối lưu (0,70–1,00 R☉)',
  },
  {
    id: 'photosphere_chromosphere',
    innerRadiusNorm: 1.0,
    outerRadiusNorm: 1.03,
    temperatureLabel: '5,800 → 20,000 K',
    densityLabel: '10⁻⁷ → 10⁻¹¹ g/cm³',
    colorHex: '#ef4444',
    emissiveHex: '#ff4500',
    labelEn: 'Photosphere & Chromosphere Rim',
    labelVi: 'Vành Quang cầu & Sắc cầu',
  },
] as const;

export const SOLAR_EQUATORIAL_PERIOD_DAYS = 25.05;
export const SOLAR_POLAR_PERIOD_DAYS = 34.4;
export const SOLAR_CYCLE_25_MIN_EPOCH = 2019.9;
export const AU_IN_KM = 149_597_870.7;
export const PARKER_R0_AU = 0.1;
export const PARKER_MAX_AU = 30.0;
export const SOLAR_EQUATORIAL_OMEGA_RAD_S = (2 * Math.PI) / (SOLAR_EQUATORIAL_PERIOD_DAYS * 86400);

// Snodgrass sidereal coefficients calibrated so equator = 25.05 d and poles = 34.4 d
const SNODGRASS_A_DEG_DAY = 360 / SOLAR_EQUATORIAL_PERIOD_DAYS;
const SNODGRASS_POLE_DEG_DAY = 360 / SOLAR_POLAR_PERIOD_DAYS;
const SNODGRASS_DELTA_DEG_DAY = SNODGRASS_POLE_DEG_DAY - SNODGRASS_A_DEG_DAY;
const SNODGRASS_B_DEG_DAY = SNODGRASS_DELTA_DEG_DAY * (1.7 / 3.9);
const SNODGRASS_C_DEG_DAY = SNODGRASS_DELTA_DEG_DAY * (2.2 / 3.9);

export function getSolarDifferentialRotationPeriodDays(latDeg: number): number {
  const clampedLat = Number.isFinite(latDeg) ? Math.max(-90, Math.min(90, latDeg)) : 0;
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const sin2 = sinLat * sinLat;
  const omegaDegPerDay =
    SNODGRASS_A_DEG_DAY + SNODGRASS_B_DEG_DAY * sin2 + SNODGRASS_C_DEG_DAY * sin2 * sin2;
  return 360 / omegaDegPerDay;
}

export function getSolarDifferentialAngularRateRadPerDay(latDeg: number): number {
  return (2 * Math.PI) / getSolarDifferentialRotationPeriodDays(latDeg);
}

export interface SolarCycleInput {
  epochYear?: number;
  solarCycleYear?: number | null;
}

export interface SolarCycleState {
  cyclePhase22Yr: number;
  cyclePhase11Yr: number;
  sunspotActivity01: number;
  halePolaritySign: 1 | -1;
  activeLatitudeDeg: number;
  activeLatitudeRad: number;
  cycleNumber: number;
}

export function computeSolarCycleState(input: SolarCycleInput = {}): SolarCycleState {
  const { epochYear = 2026, solarCycleYear = null } = input;

  let cyclePhase22Yr: number;
  let cycleNumber: number;

  if (typeof solarCycleYear === 'number' && Number.isFinite(solarCycleYear)) {
    const clamped = Math.max(0, Math.min(22, solarCycleYear));
    cyclePhase22Yr = clamped >= 22 ? 0 : clamped;
    cycleNumber = cyclePhase22Yr >= 11 ? 26 : 25;
  } else {
    const safeEpoch = Number.isFinite(epochYear) ? epochYear : 2026;
    const elapsed = safeEpoch - SOLAR_CYCLE_25_MIN_EPOCH;
    cyclePhase22Yr = ((elapsed % 22) + 22) % 22;
    cycleNumber = 25 + Math.floor(elapsed / 11);
  }

  const cyclePhase11Yr = cyclePhase22Yr % 11;
  const halePolaritySign: 1 | -1 = cyclePhase22Yr < 11 ? 1 : -1;

  const u = cyclePhase11Yr / 11;
  const sunspotActivity01 =
    u <= 0 || u >= 1 ? 0 : Math.pow(Math.sin(Math.PI * Math.pow(u, 0.85)), 1.4);

  // Spörer's law butterfly migration from ~30° at minimum down to ~8° near cycle end
  const activeLatitudeDeg = Math.max(8, Math.min(30, 30 - 22 * u));
  const activeLatitudeRad = (activeLatitudeDeg * Math.PI) / 180;

  return {
    cyclePhase22Yr,
    cyclePhase11Yr,
    sunspotActivity01,
    halePolaritySign,
    activeLatitudeDeg,
    activeLatitudeRad,
    cycleNumber,
  };
}

export function evaluatePModeDisplacement(
  theta: number,
  phi: number,
  timeSec: number,
  mode: SolarHelioPMode,
  amplitude = 0.045
): number {
  if (mode === 'none') return 0;
  if (!Number.isFinite(theta) || !Number.isFinite(phi) || !Number.isFinite(timeSec)) return 0;

  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const sin2 = sinT * sinT;
  const cos2 = cosT * cosT;

  if (mode === 'l2_m2') {
    return amplitude * sin2 * Math.cos(2 * phi - 2.2 * timeSec);
  }

  if (mode === 'l6_m4') {
    const sin4 = sin2 * sin2;
    const normP64 = (sin4 * (11 * cos2 - 1)) / 2.2;
    return amplitude * normP64 * Math.cos(4 * phi - 3.6 * timeSec);
  }

  // l12_m8
  const sin4 = sin2 * sin2;
  const sin8 = sin4 * sin4;
  const cos4 = cos2 * cos2;
  const normP128 = (sin8 * (161 * cos4 - 42 * cos2 + 1)) / 1.3;
  return amplitude * normP128 * Math.cos(8 * phi - 5.2 * timeSec);
}

export function clampSolarWindSpeedKms(solarWindSpeedKms: number): number {
  if (!Number.isFinite(solarWindSpeedKms)) return 450;
  return Math.max(300, Math.min(900, solarWindSpeedKms));
}

export function clampHcsTiltDeg(hcsTiltDeg: number): number {
  if (!Number.isFinite(hcsTiltDeg)) return 15;
  return Math.max(7, Math.min(65, hcsTiltDeg));
}

export function clampSolarCutawayAngle(angleDeg: number): SolarCutawayAngle {
  if (!Number.isFinite(angleDeg)) return 0;
  if (angleDeg <= 20) return 0;
  if (angleDeg >= 135) return 180;
  return 90;
}

export function computeParkerAzimuthDeltaAt1AuRad(solarWindSpeedKms: number): number {
  const vsw = clampSolarWindSpeedKms(solarWindSpeedKms);
  return (SOLAR_EQUATORIAL_OMEGA_RAD_S * (1.0 - PARKER_R0_AU) * AU_IN_KM) / vsw;
}

export interface Point3DLike {
  x: number;
  y: number;
  z: number;
}

export function computeParkerSpiralPoint<T extends Point3DLike = Point3DLike>(
  rAu: number,
  phi0Rad: number,
  solarWindSpeedKms: number,
  out?: T
): T {
  const safeR = Number.isFinite(rAu) ? Math.max(0.05, Math.min(35, rAu)) : 1.0;
  const safePhi0 = Number.isFinite(phi0Rad) ? phi0Rad : 0;
  const vsw = clampSolarWindSpeedKms(solarWindSpeedKms);
  const deltaPhi = (SOLAR_EQUATORIAL_OMEGA_RAD_S * (safeR - PARKER_R0_AU) * AU_IN_KM) / vsw;
  const phi = safePhi0 - deltaPhi;

  const target = out ?? ({ x: 0, y: 0, z: 0 } as T);
  target.x = safeR * Math.cos(phi);
  target.y = 0;
  target.z = safeR * Math.sin(phi);
  return target;
}

export function computeHcsElevationAu(
  rAu: number,
  phiRad: number,
  hcsTiltDeg: number,
  timePhaseRad: number,
  solarWindSpeedKms = 450
): number {
  const safeR = Number.isFinite(rAu) ? Math.max(0, rAu) : 0;
  const tiltRad = (clampHcsTiltDeg(hcsTiltDeg) * Math.PI) / 180;
  const vsw = clampSolarWindSpeedKms(solarWindSpeedKms);
  const safePhi = Number.isFinite(phiRad) ? phiRad : 0;
  const safePhase = Number.isFinite(timePhaseRad) ? timePhaseRad : 0;

  const spiralPhase =
    safePhi +
    (SOLAR_EQUATORIAL_OMEGA_RAD_S * (safeR - PARKER_R0_AU) * AU_IN_KM) / vsw -
    safePhase;

  const slope = Math.tan(tiltRad) * Math.sin(spiralPhase);
  return (safeR * slope) / Math.sqrt(1 + slope * slope);
}
