import * as THREE from 'three';
import type { CelestialBodyData } from '@/data/celestialData';

export interface J2000OrbitalElement {
  id: string;
  /** Semi-major axis in AU */
  a: number;
  /** Orbital eccentricity [0, 0.999] */
  e: number;
  /** Orbital inclination to ecliptic (degrees) */
  i: number;
  /** Longitude of ascending node Ω (degrees) */
  omegaNodeDeg: number;
  /** Argument of perihelion ω (degrees) */
  omegaPeriDeg: number;
  /** Mean anomaly at J2000 epoch M0 (degrees) */
  meanAnomaly0Deg: number;
  /** Hydrostatic J2 equatorial flattening factor f = (a - c) / a */
  flatteningJ2: number;
  /** Sidereal orbital period in Earth days */
  periodDays: number;
  /** Default scene visual orbital semi-major axis */
  visualDistance: number;
}

export interface QuaoarDwarfProfile {
  key: 'dwarf_quaoar';
  name: string;
  nameVi: string;
  zoneLabel: string;
  zoneLabelVi: string;
  visualDistance: number;
  visualRadius: number;
  eccentricity: number;
  inclinationDeg: number;
  perihelionLongitudeDeg: number;
  orbitalSpeed: number;
  initialPhase: number;
  axialTiltDeg: number;
  realDistanceAU: number;
  periodYears: number;
  diameterKm: number;
  massKg: string;
  gravityMs2: number;
  meanTemperatureC: number;
  moonsCount: number;
  color: string;
  emissiveColor: string;
  triaxialScale: [number, number, number];
  hasRing: boolean;
  hasBinaryMoon: boolean;
  description: string;
  descriptionVi: string;
}

export interface CalendarDateInfo {
  year: number;
  month: number;
  day: number;
  dayOfYear: number;
  hourUTC: number;
  julianDate: number;
  isoDate: string;
}

export interface KeplerianOrbitState {
  bodyId: string;
  julianDate: number;
  meanAnomalyRad: number;
  eccentricAnomalyRad: number;
  trueAnomalyRad: number;
  radiusAU: number;
  orbitalVelocityKmS: number;
  xAU: number;
  yAU: number;
  zAU: number;
}

export type HistoricEpochPresetId =
  | 'today'
  | 'grand_tour_1977'
  | 'sl9_impact_1994'
  | 'mars_opposition_2003'
  | 'cassini_2004';

export interface HistoricEpochPreset {
  id: HistoricEpochPresetId;
  year: number;
  month: number;
  day: number;
  dayOfYear: number;
  julianDate: number;
  isoDate: string;
  labelEn: string;
  labelVi: string;
  descriptionEn: string;
  descriptionVi: string;
}

export const MIN_CALENDAR_YEAR = 1900;
export const MAX_CALENDAR_YEAR = 2100;
export const J2000_JD = 2451545.0;
const J2000_UTC_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const MS_PER_DAY = 86_400_000;
const DEG_TO_RAD = Math.PI / 180;
const EARTH_ORBITAL_SPEED_KMS = 29.7847; // sqrt(GM_sun / 1 AU)

const MIN_JD_1900 = J2000_JD + (Date.UTC(1900, 0, 1, 0, 0, 0) - J2000_UTC_MS) / MS_PER_DAY;
const MAX_JD_2100 = J2000_JD + (Date.UTC(2100, 11, 31, 23, 59, 59) - J2000_UTC_MS) / MS_PER_DAY;

export const J2000_PLANET_KEYS = [
  'mercury',
  'venus',
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
] as const;

export const J2000_DWARF_KEYS = [
  'dwarf_ceres',
  'dwarf_pluto',
  'dwarf_haumea',
  'dwarf_makemake',
  'dwarf_eris',
  'dwarf_sedna',
  'dwarf_quaoar',
] as const;

/**
 * JPL J2000 6-element osculating orbital elements + J2 flattening factors
 * for all 8 major planets and 7 dwarf planets.
 */
export const J2000_ORBITAL_ELEMENTS: Record<string, J2000OrbitalElement> = {
  mercury: {
    id: 'mercury',
    a: 0.38709893,
    e: 0.20563069,
    i: 7.00487,
    omegaNodeDeg: 48.33167,
    omegaPeriDeg: 29.12478,
    meanAnomaly0Deg: 174.79439,
    flatteningJ2: 0.0,
    periodDays: 87.9691,
    visualDistance: 32,
  },
  venus: {
    id: 'venus',
    a: 0.72333199,
    e: 0.00677323,
    i: 3.39471,
    omegaNodeDeg: 76.68069,
    omegaPeriDeg: 54.85229,
    meanAnomaly0Deg: 50.44675,
    flatteningJ2: 0.0,
    periodDays: 224.701,
    visualDistance: 48,
  },
  earth: {
    id: 'earth',
    a: 1.00000011,
    e: 0.01671022,
    i: 0.00005,
    omegaNodeDeg: -11.26064,
    omegaPeriDeg: 114.20783,
    meanAnomaly0Deg: 357.51716,
    flatteningJ2: 0.00335,
    periodDays: 365.25636,
    visualDistance: 68,
  },
  mars: {
    id: 'mars',
    a: 1.52366231,
    e: 0.09341233,
    i: 1.85061,
    omegaNodeDeg: 49.57854,
    omegaPeriDeg: 286.4623,
    meanAnomaly0Deg: 19.41248,
    flatteningJ2: 0.00589,
    periodDays: 686.98,
    visualDistance: 92,
  },
  jupiter: {
    id: 'jupiter',
    a: 5.20336301,
    e: 0.04839266,
    i: 1.3053,
    omegaNodeDeg: 100.55615,
    omegaPeriDeg: 274.1977,
    meanAnomaly0Deg: 19.65053,
    flatteningJ2: 0.06487,
    periodDays: 4332.589,
    visualDistance: 140,
  },
  saturn: {
    id: 'saturn',
    a: 9.53707032,
    e: 0.0541506,
    i: 2.48446,
    omegaNodeDeg: 113.71504,
    omegaPeriDeg: 338.7169,
    meanAnomaly0Deg: 317.51238,
    flatteningJ2: 0.09796,
    periodDays: 10759.22,
    visualDistance: 190,
  },
  uranus: {
    id: 'uranus',
    a: 19.19126393,
    e: 0.04716771,
    i: 0.76986,
    omegaNodeDeg: 74.22988,
    omegaPeriDeg: 96.73436,
    meanAnomaly0Deg: 142.26794,
    flatteningJ2: 0.02293,
    periodDays: 30688.5,
    visualDistance: 240,
  },
  neptune: {
    id: 'neptune',
    a: 30.06896348,
    e: 0.00858587,
    i: 1.76917,
    omegaNodeDeg: 131.72169,
    omegaPeriDeg: 273.24966,
    meanAnomaly0Deg: 259.90868,
    flatteningJ2: 0.01708,
    periodDays: 60182.0,
    visualDistance: 290,
  },
  dwarf_ceres: {
    id: 'dwarf_ceres',
    a: 2.7675,
    e: 0.07582,
    i: 10.593,
    omegaNodeDeg: 80.305,
    omegaPeriDeg: 73.597,
    meanAnomaly0Deg: 95.989,
    flatteningJ2: 0.062,
    periodDays: 1681.63,
    visualDistance: 116,
  },
  dwarf_pluto: {
    id: 'dwarf_pluto',
    a: 39.482,
    e: 0.24881,
    i: 17.16,
    omegaNodeDeg: 110.299,
    omegaPeriDeg: 113.834,
    meanAnomaly0Deg: 14.53,
    flatteningJ2: 0.0,
    periodDays: 90560.0,
    visualDistance: 335,
  },
  dwarf_haumea: {
    id: 'dwarf_haumea',
    a: 43.13,
    e: 0.19126,
    i: 28.19,
    omegaNodeDeg: 121.79,
    omegaPeriDeg: 240.2,
    meanAnomaly0Deg: 218.2,
    flatteningJ2: 0.503,
    periodDays: 103468.0,
    visualDistance: 368,
  },
  dwarf_makemake: {
    id: 'dwarf_makemake',
    a: 45.79,
    e: 0.158,
    i: 28.98,
    omegaNodeDeg: 79.62,
    omegaPeriDeg: 294.83,
    meanAnomaly0Deg: 165.5,
    flatteningJ2: 0.02,
    periodDays: 112897.0,
    visualDistance: 392,
  },
  dwarf_eris: {
    id: 'dwarf_eris',
    a: 67.864,
    e: 0.43607,
    i: 44.04,
    omegaNodeDeg: 35.95,
    omegaPeriDeg: 151.639,
    meanAnomaly0Deg: 205.989,
    flatteningJ2: 0.0,
    periodDays: 204199.0,
    visualDistance: 445,
  },
  dwarf_sedna: {
    id: 'dwarf_sedna',
    a: 506.0,
    e: 0.8496,
    i: 11.93,
    omegaNodeDeg: 144.25,
    omegaPeriDeg: 311.3,
    meanAnomaly0Deg: 358.1,
    flatteningJ2: 0.0,
    periodDays: 4164000.0,
    visualDistance: 460,
  },
  dwarf_quaoar: {
    id: 'dwarf_quaoar',
    a: 43.694,
    e: 0.04106,
    i: 7.988,
    omegaNodeDeg: 188.927,
    omegaPeriDeg: 147.48,
    meanAnomaly0Deg: 297.6,
    flatteningJ2: 0.09,
    periodDays: 105495.0,
    visualDistance: 415,
  },
};

export const QUAOAR_DWARF_PROFILE: QuaoarDwarfProfile = {
  key: 'dwarf_quaoar',
  name: '50000 Quaoar',
  nameVi: 'Hành tinh lùn Quaoar',
  zoneLabel: 'Classical Kuiper Belt (Outer-Roche Ring)',
  zoneLabelVi: 'Vành đai Kuiper (Vành kép ngoài giới hạn Roche)',
  visualDistance: 415,
  visualRadius: 0.72,
  eccentricity: 0.041,
  inclinationDeg: 7.99,
  perihelionLongitudeDeg: 147.5,
  orbitalSpeed: 0.062,
  initialPhase: 1.15,
  axialTiltDeg: 14.0,
  realDistanceAU: 43.69,
  periodYears: 288.8,
  diameterKm: 1090,
  massKg: '1.2 × 10²¹ kg',
  gravityMs2: 0.34,
  meanTemperatureC: -229,
  moonsCount: 1,
  color: '#b48a78',
  emissiveColor: '#f472b6',
  triaxialScale: [1.06, 0.91, 1.0],
  hasRing: true,
  hasBinaryMoon: false,
  description:
    'A classical Kuiper Belt dwarf world with crystalline water-ice cryovolcanism, its moon Weywot, and a dense double ring orbiting far outside its Roche limit.',
  descriptionVi:
    'Hành tinh lùn vành đai Kuiper có băng nước tinh thể, vệ tinh Weywot và hệ vành đai kép quay ở khoảng cách vượt xa giới hạn Roche.',
};

export const QUAOAR_CELESTIAL_ENTRY: CelestialBodyData = {
  id: 'dwarf_quaoar',
  name: '50000 Quaoar',
  displayName: '50000 Quaoar (Ringed Kuiper World)',
  type: 'dwarf_planet',
  diameterKm: 1090,
  massKg: '1.2 × 10²¹ kg',
  gravityMs2: 0.34,
  dayLengthHours: 17.68,
  orbitalPeriodDays: 105495,
  meanTemperatureC: -229,
  moonsCount: 1,
  axialTiltDeg: 14.0,
  orbitalInclinationDeg: 7.99,
  eccentricity: 0.041,
  initialPhase: 1.15,
  perihelionLongitudeDeg: 147.5,
  orbitalDistanceAU: 43.69,
  visualRadius: 0.72,
  visualDistance: 415,
  orbitalSpeed: 0.062,
  rotationSpeed: 0.28,
  color: '#b48a78',
  emissiveColor: '#f472b6',
  nameVi: 'Quaoar',
  nameEn: 'Quaoar',
  displayNameVi: '50000 Quaoar (Hành tinh lùn Vành kép)',
  displayNameEn: '50000 Quaoar (Ringed Kuiper World)',
  typeVi: 'Hành Tinh Lùn',
  typeEn: 'Dwarf Planet',
  description: QUAOAR_DWARF_PROFILE.description,
  descriptionEn: QUAOAR_DWARF_PROFILE.description,
  descriptionVi: QUAOAR_DWARF_PROFILE.descriptionVi,
  rings: {
    innerRadius: 1.35,
    outerRadius: 2.05,
    preset: 'uranus',
    opacity: 0.55,
    color: '#e2c7b8',
    bandCount: 2,
  },
};

export const NEW_PLANETARY_MOON_KEYS = [
  'hyperion',
  'pan',
  'daphnis',
  'prometheus',
  'pandora',
  'janus',
  'epimetheus',
  'nereid',
  'styx',
  'nix',
  'kerberos',
  'hydra',
  'dysnomia',
] as const;

export type NewPlanetaryMoonKey = (typeof NEW_PLANETARY_MOON_KEYS)[number];

/**
 * Full CelestialBodyData entries for the 13 newly added shepherd, co-orbital, chaotic & TNO moons (P07).
 */
export const NEW_PLANETARY_MOONS: Record<string, CelestialBodyData> = {
  pan: {
    id: 'pan',
    name: 'Pan',
    displayName: 'Pan (Encke Gap Shepherd)',
    type: 'moon',
    parentPlanetId: 'saturn',
    diameterKm: 28.2,
    massKg: '4.95 × 10¹⁵ kg',
    gravityMs2: 0.002,
    dayLengthHours: 13.8,
    orbitalPeriodDays: 0.575,
    meanTemperatureC: -195,
    moonsCount: 0,
    axialTiltDeg: 0,
    orbitalInclinationDeg: 0.001,
    eccentricity: 0.000014,
    initialPhase: 0.4,
    orbitalDistanceAU: 9.582,
    visualRadius: 0.16,
    visualDistance: 12.1,
    orbitalSpeed: 7.4,
    rotationSpeed: 0.25,
    color: '#e7e5e4',
    nameVi: 'Pan',
    nameEn: 'Pan',
    displayNameVi: 'Pan (Vệ tinh chăn khe Encke)',
    displayNameEn: 'Pan (Encke Gap Shepherd)',
    typeVi: 'Vệ Tinh Chăn Vành',
    typeEn: 'Ring Shepherd Moon',
    description: 'Ravioli-shaped inner ring shepherd orbiting inside Saturn’s Encke Gap, sculpting spiral density wakes along both ring edges.',
    descriptionEn: 'Ravioli-shaped inner ring shepherd orbiting inside Saturn’s Encke Gap, sculpting spiral density wakes along both ring edges.',
    descriptionVi: 'Vệ tinh hình bánh xếp ravioli quay gọn bên trong khe Encke của vành A Sao Thổ, tạo gợn sóng mật độ dọc hai mép vành.',
  },
  daphnis: {
    id: 'daphnis',
    name: 'Daphnis',
    displayName: 'Daphnis (Keeler Gap Shepherd)',
    type: 'moon',
    parentPlanetId: 'saturn',
    diameterKm: 7.6,
    massKg: '7.7 × 10¹³ kg',
    gravityMs2: 0.0005,
    dayLengthHours: 14.3,
    orbitalPeriodDays: 0.594,
    meanTemperatureC: -195,
    moonsCount: 0,
    axialTiltDeg: 0,
    orbitalInclinationDeg: 0.004,
    eccentricity: 0.000033,
    initialPhase: 2.1,
    orbitalDistanceAU: 9.582,
    visualRadius: 0.13,
    visualDistance: 12.6,
    orbitalSpeed: 7.15,
    rotationSpeed: 0.24,
    color: '#f1f5f9',
    nameVi: 'Daphnis',
    nameEn: 'Daphnis',
    displayNameVi: 'Daphnis (Vệ tinh khe Keeler)',
    displayNameEn: 'Daphnis (Keeler Gap Shepherd)',
    typeVi: 'Vệ Tinh Chăn Vành',
    typeEn: 'Ring Shepherd Moon',
    description: 'Tiny shepherd moon inside Saturn’s narrow Keeler Gap whose gravity raises vertical and horizontal wave crests in adjacent icy ring particles.',
    descriptionEn: 'Tiny shepherd moon inside Saturn’s narrow Keeler Gap whose gravity raises vertical and horizontal wave crests in adjacent icy ring particles.',
    descriptionVi: 'Vệ tinh nhỏ bé nằm trong khe Keeler hẹp của vành A, khuấy động các gợn sóng đứng và ngang dọc mép băng sáng.',
  },
  prometheus: {
    id: 'prometheus',
    name: 'Prometheus',
    displayName: 'Prometheus (F-Ring Inner Shepherd)',
    type: 'moon',
    parentPlanetId: 'saturn',
    diameterKm: 86.2,
    massKg: '1.595 × 10¹⁷ kg',
    gravityMs2: 0.0058,
    dayLengthHours: 14.7,
    orbitalPeriodDays: 0.613,
    meanTemperatureC: -199,
    moonsCount: 0,
    axialTiltDeg: 0,
    orbitalInclinationDeg: 0.008,
    eccentricity: 0.0022,
    initialPhase: 1.05,
    orbitalDistanceAU: 9.582,
    visualRadius: 0.19,
    visualDistance: 13.05,
    orbitalSpeed: 6.9,
    rotationSpeed: 0.22,
    color: '#d6d3d1',
    nameVi: 'Prometheus',
    nameEn: 'Prometheus',
    displayNameVi: 'Prometheus (Chăn trong vành F)',
    displayNameEn: 'Prometheus (F-Ring Inner Shepherd)',
    typeVi: 'Vệ Tinh Chăn Vành',
    typeEn: 'Ring Shepherd Moon',
    description: 'Elongated potato-like inner shepherd of Saturn’s braided F-ring, periodically stealing dark streamer channels from the ring core.',
    descriptionEn: 'Elongated potato-like inner shepherd of Saturn’s braided F-ring, periodically stealing dark streamer channels from the ring core.',
    descriptionVi: 'Vệ tinh thon dài chăn mặt trong vành F bện xoắn của Sao Thổ, định kỳ kéo ra những dải bụi xoắn qua trọng lực.',
  },
  pandora: {
    id: 'pandora',
    name: 'Pandora',
    displayName: 'Pandora (F-Ring Outer Shepherd)',
    type: 'moon',
    parentPlanetId: 'saturn',
    diameterKm: 81.4,
    massKg: '1.371 × 10¹⁷ kg',
    gravityMs2: 0.006,
    dayLengthHours: 15.1,
    orbitalPeriodDays: 0.629,
    meanTemperatureC: -195,
    moonsCount: 0,
    axialTiltDeg: 0,
    orbitalInclinationDeg: 0.05,
    eccentricity: 0.0042,
    initialPhase: 4.1,
    orbitalDistanceAU: 9.582,
    visualRadius: 0.19,
    visualDistance: 13.45,
    orbitalSpeed: 6.72,
    rotationSpeed: 0.21,
    color: '#cbd5e1',
    nameVi: 'Pandora',
    nameEn: 'Pandora',
    displayNameVi: 'Pandora (Chăn ngoài vành F)',
    displayNameEn: 'Pandora (F-Ring Outer Shepherd)',
    typeVi: 'Vệ Tinh Chăn Vành',
    typeEn: 'Ring Shepherd Moon',
    description: 'Outer shepherd pairing with Prometheus to confine Saturn’s narrow kinky F-ring, dusted with smooth frost over its craters.',
    descriptionEn: 'Outer shepherd pairing with Prometheus to confine Saturn’s narrow kinky F-ring, dusted with smooth frost over its craters.',
    descriptionVi: 'Vệ tinh chăn phía ngoài vành F phối hợp cùng Prometheus giữ ổn định vành mảnh ngoài rìa hệ vành chính.',
  },
  janus: {
    id: 'janus',
    name: 'Janus',
    displayName: 'Janus (Co-Orbital Swapper)',
    type: 'moon',
    parentPlanetId: 'saturn',
    diameterKm: 179.0,
    massKg: '1.898 × 10¹⁸ kg',
    gravityMs2: 0.016,
    dayLengthHours: 16.7,
    orbitalPeriodDays: 0.695,
    meanTemperatureC: -197,
    moonsCount: 0,
    axialTiltDeg: 0,
    orbitalInclinationDeg: 0.163,
    eccentricity: 0.0068,
    initialPhase: 0.2,
    orbitalDistanceAU: 9.582,
    visualRadius: 0.24,
    visualDistance: 14.1,
    orbitalSpeed: 6.25,
    rotationSpeed: 0.19,
    color: '#cbd5e1',
    nameVi: 'Janus',
    nameEn: 'Janus',
    displayNameVi: 'Janus (Vệ tinh hoán đổi quỹ đạo)',
    displayNameEn: 'Janus (Co-Orbital Swapper)',
    typeVi: 'Vệ Tinh Đồng Quỹ Đạo',
    typeEn: 'Co-Orbital Moon',
    description: 'Shares an almost identical orbit with Epimetheus, executing a gravitational horseshoe swap of inner and outer tracks every four years.',
    descriptionEn: 'Shares an almost identical orbit with Epimetheus, executing a gravitational horseshoe swap of inner and outer tracks every four years.',
    descriptionVi: 'Cùng chung quỹ đạo với Epimetheus, thực hiện màn hoán đổi quỹ đạo hình móng ngựa cứ mỗi bốn năm một lần mà không bao giờ va chạm.',
  },
  epimetheus: {
    id: 'epimetheus',
    name: 'Epimetheus',
    displayName: 'Epimetheus (Co-Orbital Swapper)',
    type: 'moon',
    parentPlanetId: 'saturn',
    diameterKm: 116.2,
    massKg: '5.266 × 10¹⁷ kg',
    gravityMs2: 0.011,
    dayLengthHours: 16.7,
    orbitalPeriodDays: 0.694,
    meanTemperatureC: -195,
    moonsCount: 0,
    axialTiltDeg: 0,
    orbitalInclinationDeg: 0.351,
    eccentricity: 0.0098,
    initialPhase: 3.34,
    orbitalDistanceAU: 9.582,
    visualRadius: 0.21,
    visualDistance: 14.15,
    orbitalSpeed: 6.25,
    rotationSpeed: 0.19,
    color: '#d4d4d8',
    nameVi: 'Epimetheus',
    nameEn: 'Epimetheus',
    displayNameVi: 'Epimetheus (Vệ tinh móng ngựa)',
    displayNameEn: 'Epimetheus (Co-Orbital Swapper)',
    typeVi: 'Vệ Tinh Đồng Quỹ Đạo',
    typeEn: 'Co-Orbital Moon',
    description: 'Low-density porous ice partner to Janus that trades orbital altitude in a delicate 4-year co-orbital horseshoe resonance.',
    descriptionEn: 'Low-density porous ice partner to Janus that trades orbital altitude in a delicate 4-year co-orbital horseshoe resonance.',
    descriptionVi: 'Đối tác đồng quỹ đạo với Janus, luân phiên đổi làn quỹ đạo trong và ngoài theo chu kỳ 4 năm nhờ tương tác hấp dẫn.',
  },
  hyperion: {
    id: 'hyperion',
    name: 'Hyperion',
    displayName: 'Hyperion (Chaotic Sponge Moon)',
    type: 'moon',
    parentPlanetId: 'saturn',
    diameterKm: 270.0,
    massKg: '5.62 × 10¹⁸ kg',
    gravityMs2: 0.02,
    dayLengthHours: 312.0,
    orbitalPeriodDays: 21.28,
    meanTemperatureC: -180,
    moonsCount: 0,
    axialTiltDeg: 42.0,
    orbitalInclinationDeg: 0.43,
    eccentricity: 0.123,
    initialPhase: 1.5,
    orbitalDistanceAU: 9.582,
    visualRadius: 0.31,
    visualDistance: 20.6,
    orbitalSpeed: 1.85,
    rotationSpeed: 0.11,
    color: '#d6c7b2',
    nameVi: 'Hyperion',
    nameEn: 'Hyperion',
    displayNameVi: 'Hyperion (Vệ tinh xốp quay hỗn loạn)',
    displayNameEn: 'Hyperion (Chaotic Sponge Moon)',
    typeVi: 'Vệ Tinh Hỗn Loạn',
    typeEn: 'Chaotic Moon',
    description: 'Porous sponge-textured moon locked in a 4:3 resonance with Titan that tumbles chaotically in orientation and builds an electrostatic charge.',
    descriptionEn: 'Porous sponge-textured moon locked in a 4:3 resonance with Titan that tumbles chaotically in orientation and builds an electrostatic charge.',
    descriptionVi: 'Vệ tinh xốp như bọt biển với hàng loạt hố sâu, quay nhào lộn hỗn loạn không chu kỳ cố định do cộng hưởng 4:3 với Titan.',
  },
  nereid: {
    id: 'nereid',
    name: 'Nereid',
    displayName: 'Nereid (Eccentric Neptunian Moon)',
    type: 'moon',
    parentPlanetId: 'neptune',
    diameterKm: 357.0,
    massKg: '3.1 × 10¹⁹ kg',
    gravityMs2: 0.071,
    dayLengthHours: 11.59,
    orbitalPeriodDays: 360.13,
    meanTemperatureC: -223,
    moonsCount: 0,
    axialTiltDeg: 10.0,
    orbitalInclinationDeg: 7.09,
    eccentricity: 0.7507,
    initialPhase: 0.85,
    orbitalDistanceAU: 30.05,
    visualRadius: 0.28,
    visualDistance: 12.5,
    orbitalSpeed: 0.95,
    rotationSpeed: 0.22,
    color: '#94a3b8',
    nameVi: 'Nereid',
    nameEn: 'Nereid',
    displayNameVi: 'Nereid (Quỹ đạo siêu dẹt Hải Vương)',
    displayNameEn: 'Nereid (Eccentric Neptunian Moon)',
    typeVi: 'Vệ Tinh Dị Thường',
    typeEn: 'Irregular Outer Moon',
    description: 'Possesses one of the most eccentric planetary moon orbits in the Solar System (e = 0.75), scattered outward during Triton’s capture.',
    descriptionEn: 'Possesses one of the most eccentric planetary moon orbits in the Solar System (e = 0.75), scattered outward during Triton’s capture.',
    descriptionVi: 'Sở hữu quỹ đạo dẹt bậc nhất trong các vệ tinh Hệ Mặt Trời (e = 0,75), bị hất ra xa khi Sao Hải Vương bắt giữ Triton.',
  },
  styx: {
    id: 'styx',
    name: 'Styx',
    displayName: 'Styx (Inner Pluto Moon)',
    type: 'moon',
    parentPlanetId: 'dwarf_pluto',
    diameterKm: 16.0,
    massKg: '7.5 × 10¹⁵ kg',
    gravityMs2: 0.002,
    dayLengthHours: 77.7,
    orbitalPeriodDays: 20.16,
    meanTemperatureC: -230,
    moonsCount: 0,
    axialTiltDeg: 82.0,
    orbitalInclinationDeg: 0.81,
    eccentricity: 0.0058,
    initialPhase: 0.5,
    orbitalDistanceAU: 39.48,
    visualRadius: 0.14,
    visualDistance: 4.1,
    orbitalSpeed: 2.9,
    rotationSpeed: 0.16,
    color: '#e2e8f0',
    nameVi: 'Styx',
    nameEn: 'Styx',
    displayNameVi: 'Styx (Vệ tinh Pluto)',
    displayNameEn: 'Styx (Inner Pluto Moon)',
    typeVi: 'Vệ Tinh Băng',
    typeEn: 'Icy Moon',
    description: 'The innermost and smallest known circumbinary moon orbiting the Pluto–Charon barycenter.',
    descriptionEn: 'The innermost and smallest known circumbinary moon orbiting the Pluto–Charon barycenter.',
    descriptionVi: 'Vệ tinh nhỏ nhất và nằm trong cùng quay quanh khối tâm chung của hệ đôi Pluto–Charon.',
  },
  nix: {
    id: 'nix',
    name: 'Nix',
    displayName: 'Nix (Bright Pluto Moon)',
    type: 'moon',
    parentPlanetId: 'dwarf_pluto',
    diameterKm: 49.8,
    massKg: '4.5 × 10¹⁶ kg',
    gravityMs2: 0.005,
    dayLengthHours: 43.9,
    orbitalPeriodDays: 24.85,
    meanTemperatureC: -230,
    moonsCount: 0,
    axialTiltDeg: 132.0,
    orbitalInclinationDeg: 0.13,
    eccentricity: 0.002,
    initialPhase: 1.9,
    orbitalDistanceAU: 39.48,
    visualRadius: 0.18,
    visualDistance: 4.8,
    orbitalSpeed: 2.45,
    rotationSpeed: 0.19,
    color: '#f8fafc',
    nameVi: 'Nix',
    nameEn: 'Nix',
    displayNameVi: 'Nix (Vệ tinh sáng Pluto)',
    displayNameEn: 'Nix (Bright Pluto Moon)',
    typeVi: 'Vệ Tinh Băng',
    typeEn: 'Icy Moon',
    description: 'Jellybean-shaped circumbinary moon of Pluto–Charon sporting a reddish impact crater and rapid chaotic spin.',
    descriptionEn: 'Jellybean-shaped circumbinary moon of Pluto–Charon sporting a reddish impact crater and rapid chaotic spin.',
    descriptionVi: 'Vệ tinh hình hạt đậu quay quanh hệ Pluto–Charon với hố va chạm phủ tholin đỏ và trục tự quay nghiêng 132°.',
  },
  kerberos: {
    id: 'kerberos',
    name: 'Kerberos',
    displayName: 'Kerberos (Double-Lobed Pluto Moon)',
    type: 'moon',
    parentPlanetId: 'dwarf_pluto',
    diameterKm: 19.0,
    massKg: '1.65 × 10¹⁶ kg',
    gravityMs2: 0.003,
    dayLengthHours: 127.0,
    orbitalPeriodDays: 32.17,
    meanTemperatureC: -230,
    moonsCount: 0,
    axialTiltDeg: 96.0,
    orbitalInclinationDeg: 0.39,
    eccentricity: 0.0033,
    initialPhase: 3.4,
    orbitalDistanceAU: 39.48,
    visualRadius: 0.15,
    visualDistance: 5.5,
    orbitalSpeed: 2.0,
    rotationSpeed: 0.14,
    color: '#e5e7eb',
    nameVi: 'Kerberos',
    nameEn: 'Kerberos',
    displayNameVi: 'Kerberos (Vệ tinh hai thùy Pluto)',
    displayNameEn: 'Kerberos (Double-Lobed Pluto Moon)',
    typeVi: 'Vệ Tinh Băng',
    typeEn: 'Icy Moon',
    description: 'Double-lobed icy circumbinary moon forged by the gentle merger of two smaller Kuiper objects in orbit around Pluto–Charon.',
    descriptionEn: 'Double-lobed icy circumbinary moon forged by the gentle merger of two smaller Kuiper objects in orbit around Pluto–Charon.',
    descriptionVi: 'Vệ tinh băng hai thùy sáng phản xạ cao nằm giữa quỹ đạo Nix và Hydra quanh hệ Pluto–Charon.',
  },
  hydra: {
    id: 'hydra',
    name: 'Hydra',
    displayName: 'Hydra (Outer Pluto Moon)',
    type: 'moon',
    parentPlanetId: 'dwarf_pluto',
    diameterKm: 50.9,
    massKg: '4.8 × 10¹⁶ kg',
    gravityMs2: 0.005,
    dayLengthHours: 10.3,
    orbitalPeriodDays: 38.2,
    meanTemperatureC: -230,
    moonsCount: 0,
    axialTiltDeg: 110.0,
    orbitalInclinationDeg: 0.24,
    eccentricity: 0.0059,
    initialPhase: 4.8,
    orbitalDistanceAU: 39.48,
    visualRadius: 0.19,
    visualDistance: 6.2,
    orbitalSpeed: 1.72,
    rotationSpeed: 0.26,
    color: '#f1f5f9',
    nameVi: 'Hydra',
    nameEn: 'Hydra',
    displayNameVi: 'Hydra (Vệ tinh ngoài cùng Pluto)',
    displayNameEn: 'Hydra (Outer Pluto Moon)',
    typeVi: 'Vệ Tinh Băng',
    typeEn: 'Icy Moon',
    description: 'Outermost known moon of Pluto–Charon, spinning rapidly every 10.3 hours and coated in extraordinarily bright crystalline water ice.',
    descriptionEn: 'Outermost known moon of Pluto–Charon, spinning rapidly every 10.3 hours and coated in extraordinarily bright crystalline water ice.',
    descriptionVi: 'Vệ tinh ngoài cùng của hệ Pluto–Charon, tự quay nhanh chu kỳ 10,3 giờ với lớp băng nước tinh khiết sáng rực.',
  },
  dysnomia: {
    id: 'dysnomia',
    name: 'Dysnomia',
    displayName: 'Dysnomia (Moon of Eris)',
    type: 'moon',
    parentPlanetId: 'dwarf_eris',
    diameterKm: 700.0,
    massKg: '8.2 × 10¹⁹ kg',
    gravityMs2: 0.04,
    dayLengthHours: 378.7,
    orbitalPeriodDays: 15.79,
    meanTemperatureC: -243,
    moonsCount: 0,
    axialTiltDeg: 0,
    orbitalInclinationDeg: 61.3,
    eccentricity: 0.0062,
    initialPhase: 1.2,
    orbitalDistanceAU: 67.8,
    visualRadius: 0.28,
    visualDistance: 3.6,
    orbitalSpeed: 2.3,
    rotationSpeed: 0.09,
    color: '#64748b',
    nameVi: 'Dysnomia',
    nameEn: 'Dysnomia',
    displayNameVi: 'Dysnomia (Vệ tinh của Eris)',
    displayNameEn: 'Dysnomia (Moon of Eris)',
    typeVi: 'Vệ Tinh Hành Tinh Lùn',
    typeEn: 'Dwarf Planet Moon',
    description: 'Large, surprisingly dark moon tidally locked to Eris, whose orbit revealed Eris to be the most massive dwarf planet.',
    descriptionEn: 'Large, surprisingly dark moon tidally locked to Eris, whose orbit revealed Eris to be the most massive dwarf planet.',
    descriptionVi: 'Vệ tinh tối màu lớn quay quanh Eris, chính quỹ đạo của Dysnomia đã giúp xác định Eris là hành tinh lùn nặng nhất Hệ Mặt Trời.',
  },
};

function clampFinite(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function isLeapYear(year: number): boolean {
  const y = Math.trunc(year);
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  const safeYear = Math.trunc(clampFinite(year, MIN_CALENDAR_YEAR, MAX_CALENDAR_YEAR, 2000));
  const safeMonth = Math.trunc(clampFinite(month, 1, 12, 1));
  if (safeMonth === 2) return isLeapYear(safeYear) ? 29 : 28;
  if (safeMonth === 4 || safeMonth === 6 || safeMonth === 9 || safeMonth === 11) return 30;
  return 31;
}

export function clampCalendarDate(
  year: number,
  month = 1,
  day = 1
): { year: number; month: number; day: number } {
  const safeYear = Math.trunc(clampFinite(year, MIN_CALENDAR_YEAR, MAX_CALENDAR_YEAR, 2000));
  const safeMonth = Math.trunc(clampFinite(month, 1, 12, 1));
  const maxD = daysInMonth(safeYear, safeMonth);
  const safeDay = Math.trunc(clampFinite(day, 1, maxD, 1));
  return { year: safeYear, month: safeMonth, day: safeDay };
}

/**
 * Converts a Gregorian UTC date clamped to [1900, 2100] into a Julian Date.
 */
export function calendarToJulianDate(
  year: number,
  month = 1,
  day = 1,
  hourUTC = 12
): number {
  const c = clampCalendarDate(year, month, day);
  const safeHour = clampFinite(hourUTC, 0, 23.9999, 12);
  const wholeHours = Math.floor(safeHour);
  const minutes = Math.floor((safeHour - wholeHours) * 60);
  const seconds = Math.floor(((safeHour - wholeHours) * 60 - minutes) * 60);
  const utcMs = Date.UTC(c.year, c.month - 1, c.day, wholeHours, minutes, seconds);
  const jd = J2000_JD + (utcMs - J2000_UTC_MS) / MS_PER_DAY;
  return clampFinite(jd, MIN_JD_1900, MAX_JD_2100, J2000_JD);
}

/**
 * Converts a Julian Date (safely clamped to [1900-01-01, 2100-12-31]) into calendar fields.
 */
export function julianDateToCalendar(julianDate: number): CalendarDateInfo {
  const safeJd = clampFinite(julianDate, MIN_JD_1900, MAX_JD_2100, J2000_JD);
  const utcMs = J2000_UTC_MS + (safeJd - J2000_JD) * MS_PER_DAY;
  const d = new Date(utcMs);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const hourUTC =
    d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  const startOfYearMs = Date.UTC(year, 0, 1, 0, 0, 0);
  const dayOfYear = Math.floor((Date.UTC(year, month - 1, day) - startOfYearMs) / MS_PER_DAY) + 1;
  const isoDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return {
    year,
    month,
    day,
    dayOfYear,
    hourUTC,
    julianDate: safeJd,
    isoDate,
  };
}

/**
 * Converts (year [1900..2100], dayOfYear [1..366, fractional allowed]) to Julian Date.
 */
export function yearAndDayToJulianDate(year: number, dayOfYear = 1): number {
  const safeYear = Math.trunc(clampFinite(year, MIN_CALENDAR_YEAR, MAX_CALENDAR_YEAR, 2000));
  const maxDay = isLeapYear(safeYear) ? 366 : 365;
  const safeDay = clampFinite(dayOfYear, 1, maxDay + 0.999, 1);
  const startNoonMs = Date.UTC(safeYear, 0, 1, 12, 0, 0);
  const utcMs = startNoonMs + (safeDay - 1) * MS_PER_DAY;
  const jd = J2000_JD + (utcMs - J2000_UTC_MS) / MS_PER_DAY;
  return clampFinite(jd, MIN_JD_1900, MAX_JD_2100, J2000_JD);
}

function buildHistoricPreset(
  id: HistoricEpochPresetId,
  year: number,
  month: number,
  day: number,
  labelEn: string,
  labelVi: string,
  descriptionEn: string,
  descriptionVi: string
): HistoricEpochPreset {
  const jd = calendarToJulianDate(year, month, day, 12);
  const info = julianDateToCalendar(jd);
  return {
    id,
    year: info.year,
    month: info.month,
    day: info.day,
    dayOfYear: info.dayOfYear,
    julianDate: jd,
    isoDate: info.isoDate,
    labelEn,
    labelVi,
    descriptionEn,
    descriptionVi,
  };
}

function getClampedTodayDate(): { year: number; month: number; day: number } {
  const now = new Date();
  return clampCalendarDate(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate());
}

const _today = getClampedTodayDate();

export const HISTORIC_EPOCH_PRESETS: readonly HistoricEpochPreset[] = [
  buildHistoricPreset(
    'today',
    _today.year,
    _today.month,
    _today.day,
    'Sky Today',
    'Bầu trời Hôm nay',
    'Current UTC planetary alignment clamped within the 1900–2100 ephemeris window.',
    'Vị trí hành tinh thực tế hôm nay (UTC) trong cửa sổ lịch thiên văn 1900–2100.'
  ),
  buildHistoricPreset(
    'grand_tour_1977',
    1977,
    8,
    20,
    'Grand Tour 1977',
    'Grand Tour 1977',
    'Voyager 2 launch during the rare once-in-176-year outer-planet geometric alignment.',
    'Thời điểm phóng Voyager 2 tận dụng sự thẳng hàng 176 năm một lần của bốn hành tinh khí.'
  ),
  buildHistoricPreset(
    'sl9_impact_1994',
    1994,
    7,
    16,
    'SL9 Impact (1994)',
    'Sao chổi SL9 (07/1994)',
    'Comet Shoemaker–Levy 9 fragments plunge into Jupiter’s southern cloud belts.',
    'Các mảnh sao chổi Shoemaker–Levy 9 lao vào dải mây Nam bán cầu Sao Mộc.'
  ),
  buildHistoricPreset(
    'mars_opposition_2003',
    2003,
    8,
    27,
    'Mars Opposition 2003',
    'Đại xung đối Sao Hỏa 2003',
    'Closest Earth–Mars perihelic opposition in nearly 60,000 years (55.76 million km).',
    'Lần tiếp cận gần nhất giữa Trái Đất và Sao Hỏa trong gần 60.000 năm (55,76 triệu km).'
  ),
  buildHistoricPreset(
    'cassini_2004',
    2004,
    7,
    1,
    'Cassini 2004',
    'Cassini tới Sao Thổ 2004',
    'Cassini–Huygens enters Saturn orbit after threading between the F and G rings.',
    'Tàu Cassini–Huygens đi vào quỹ đạo quanh Sao Thổ mở màn 13 năm khảo sát hệ vành đai.'
  ),
];

export function getHistoricEpochPreset(id: HistoricEpochPresetId): HistoricEpochPreset {
  if (id === 'today') {
    const t = getClampedTodayDate();
    return buildHistoricPreset(
      'today',
      t.year,
      t.month,
      t.day,
      'Sky Today',
      'Bầu trời Hôm nay',
      'Current UTC planetary alignment clamped within the 1900–2100 ephemeris window.',
      'Vị trí hành tinh thực tế hôm nay (UTC) trong cửa sổ lịch thiên văn 1900–2100.'
    );
  }
  return HISTORIC_EPOCH_PRESETS.find((p) => p.id === id) ?? HISTORIC_EPOCH_PRESETS[0];
}

/**
 * Newton-Raphson solver for Kepler's elliptical equation M = E - e * sin(E).
 * Safely clamps NaN, negative, or >= 1.0 eccentricities to [0, 0.999].
 */
export function solveKeplerElliptical(meanAnomalyRad: number, eccentricity: number): number {
  const safeE = Number.isFinite(eccentricity)
    ? Math.min(0.999, Math.max(0, eccentricity))
    : 0;
  const safeM = Number.isFinite(meanAnomalyRad) ? meanAnomalyRad : 0;

  if (safeE === 0) return safeM;

  const twoPi = Math.PI * 2;
  const k = Math.floor((safeM + Math.PI) / twoPi);
  const M = safeM - k * twoPi;

  let E = safeE > 0.8 ? Math.PI : M + safeE * Math.sin(M);
  for (let iter = 0; iter < 24; iter++) {
    const sinE = Math.sin(E);
    const cosE = Math.cos(E);
    const f = E - safeE * sinE - M;
    if (Math.abs(f) < 1e-11) break;
    const fp = 1 - safeE * cosE;
    const denom = Math.abs(fp) > 1e-10 ? fp : 1e-10;
    E -= f / denom;
  }
  return E + k * twoPi;
}

/**
 * Computes heliocentric ecliptic state (AU + vis-viva orbital velocity km/s) at a Julian Date.
 */
export function computeKeplerianOrbitState(
  bodyId: string,
  julianDate: number = J2000_JD
): KeplerianOrbitState {
  const safeJd = clampFinite(julianDate, MIN_JD_1900, MAX_JD_2100, J2000_JD);
  const el = J2000_ORBITAL_ELEMENTS[bodyId];
  if (!el) {
    return {
      bodyId,
      julianDate: safeJd,
      meanAnomalyRad: 0,
      eccentricAnomalyRad: 0,
      trueAnomalyRad: 0,
      radiusAU: 0,
      orbitalVelocityKmS: 0,
      xAU: 0,
      yAU: 0,
      zAU: 0,
    };
  }

  const daysSinceJ2000 = safeJd - J2000_JD;
  const meanMotionDegPerDay = 360.0 / Math.max(1, el.periodDays);
  const meanAnomalyRad = (el.meanAnomaly0Deg + meanMotionDegPerDay * daysSinceJ2000) * DEG_TO_RAD;
  const e = Math.min(0.999, Math.max(0, el.e));
  const E = solveKeplerElliptical(meanAnomalyRad, e);

  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const sqrt1MinusE2 = Math.sqrt(Math.max(1e-6, 1 - e * e));
  const trueAnomalyRad = 2 * Math.atan2(
    Math.sqrt(1 + e) * Math.sin(E * 0.5),
    Math.sqrt(Math.max(1e-6, 1 - e)) * Math.cos(E * 0.5)
  );

  const xOrb = el.a * (cosE - e);
  const yOrb = el.a * sqrt1MinusE2 * sinE;
  const radiusAU = Math.max(1e-6, el.a * (1 - e * cosE));

  // Vis-viva equation: v = v_earth * sqrt(2/r - 1/a)
  const visVivaFactor = Math.sqrt(Math.max(0, 2 / radiusAU - 1 / el.a));
  const orbitalVelocityKmS = EARTH_ORBITAL_SPEED_KMS * visVivaFactor;

  const omega = el.omegaPeriDeg * DEG_TO_RAD;
  const inc = el.i * DEG_TO_RAD;
  const bigOmega = el.omegaNodeDeg * DEG_TO_RAD;

  const cosW = Math.cos(omega);
  const sinW = Math.sin(omega);
  const cosI = Math.cos(inc);
  const sinI = Math.sin(inc);
  const cosO = Math.cos(bigOmega);
  const sinO = Math.sin(bigOmega);

  // Rotate from perifocal frame to ecliptic (X_ecl, Y_ecl, Z_ecl)
  const px = xOrb * cosW - yOrb * sinW;
  const py = xOrb * sinW + yOrb * cosW;

  const xEcl = px * cosO - py * cosI * sinO;
  const yEcl = px * sinO + py * cosI * cosO;
  const zEcl = py * sinI;

  // Map ecliptic (X_ecl, Y_ecl, Z_ecl) to right-handed Three.js Y-up (X, Z_ecl, -Y_ecl)
  return {
    bodyId,
    julianDate: safeJd,
    meanAnomalyRad,
    eccentricAnomalyRad: E,
    trueAnomalyRad,
    radiusAU,
    orbitalVelocityKmS,
    xAU: xEcl,
    yAU: zEcl,
    zAU: -yEcl,
  };
}

let _lazyScratchOut: THREE.Vector3 | null = null;

/**
 * Computes scaled 3D visual position for a planet or dwarf planet at a calendar (year, dayOfYear).
 * Clamps year to [1900, 2100] and handles invalid inputs safely without module-scope THREE allocations.
 */
export function computeJ2000VisualPosition(
  bodyId: string,
  year: number,
  dayOfYear = 1,
  visualDistance?: number,
  outVec?: THREE.Vector3
): THREE.Vector3 {
  const target = outVec ?? (_lazyScratchOut ??= new THREE.Vector3());
  const el = J2000_ORBITAL_ELEMENTS[bodyId];
  if (!el) {
    return target.set(0, 0, 0);
  }

  const jd = yearAndDayToJulianDate(year, dayOfYear);
  const state = computeKeplerianOrbitState(bodyId, jd);

  const baseDist =
    typeof visualDistance === 'number' && Number.isFinite(visualDistance) && visualDistance > 0
      ? visualDistance
      : el.visualDistance;
  const scale = baseDist / el.a;

  const vx = state.xAU * scale;
  const vy = state.yAU * scale;
  const vz = state.zAU * scale;

  if (!Number.isFinite(vx) || !Number.isFinite(vy) || !Number.isFinite(vz)) {
    return target.set(0, 0, 0);
  }
  return target.set(vx, vy, vz);
}
