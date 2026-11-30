import type { Vector3 } from 'three';
import {
  computeEllipticalOrbitPosition,
  createPureVec3,
  degToRad,
  setVec3,
} from '@/data/orbitMath';

export const DWARF_PLANET_KEYS = [
  'dwarf_ceres',
  'dwarf_pluto',
  'dwarf_haumea',
  'dwarf_makemake',
  'dwarf_eris',
] as const;

export const EXTENDED_DWARF_PLANET_KEYS = [
  ...DWARF_PLANET_KEYS,
  'dwarf_quaoar',
  'dwarf_sedna',
] as const;

export type DwarfPlanetKey = (typeof DWARF_PLANET_KEYS)[number];
export type ExtendedDwarfPlanetKey = (typeof EXTENDED_DWARF_PLANET_KEYS)[number];

export interface DwarfPlanetProfile {
  key: ExtendedDwarfPlanetKey;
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
  binaryMoonName?: string;
  binarySeparationVisual?: number;
  binaryMassRatio?: number;
  description: string;
  descriptionVi: string;
}

export const QUAOAR_DWARF_PROFILE: DwarfPlanetProfile = {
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

export const SEDNA_DWARF_PROFILE: DwarfPlanetProfile = {
  key: 'dwarf_sedna',
  name: '90377 Sedna',
  nameVi: 'Hành tinh lùn Sedna',
  zoneLabel: 'Inner Oort Cloud (Detached)',
  zoneLabelVi: 'Đám mây Oort trong (Quỹ đạo tách rời)',
  visualDistance: 460,
  visualRadius: 0.78,
  eccentricity: 0.72,
  inclinationDeg: 11.93,
  perihelionLongitudeDeg: 311.3,
  orbitalSpeed: 0.032,
  initialPhase: 0.7,
  axialTiltDeg: 0,
  realDistanceAU: 506.0,
  periodYears: 11400,
  diameterKm: 995,
  massKg: '~1.0 × 10²¹ kg',
  gravityMs2: 0.35,
  meanTemperatureC: -240,
  moonsCount: 0,
  color: '#c2410c',
  emissiveColor: '#fb7185',
  triaxialScale: [1.0, 0.98, 1.0],
  hasRing: false,
  hasBinaryMoon: false,
  description:
    'Deep-red detached trans-Neptunian dwarf world on an extraordinary 11,400-year elliptical orbit reaching 937 AU toward the inner Oort Cloud.',
  descriptionVi:
    'Thiên thể đỏ thẫm tách rời ngoài Sao Hải Vương trên quỹ đạo elip cực dẹt chu kỳ 11.400 năm, vươn tới rìa trong Đám mây Oort.',
};

export const DWARF_PLANET_CATALOG: Record<ExtendedDwarfPlanetKey, DwarfPlanetProfile> = {
  dwarf_ceres: {
    key: 'dwarf_ceres',
    name: 'Ceres',
    nameVi: 'Hành tinh lùn Ceres',
    zoneLabel: 'Main Asteroid Belt',
    zoneLabelVi: 'Vành đai Tiểu hành tinh chính',
    visualDistance: 116,
    visualRadius: 0.78,
    eccentricity: 0.076,
    inclinationDeg: 10.6,
    perihelionLongitudeDeg: 73.6,
    orbitalSpeed: 0.36,
    initialPhase: 0.65,
    axialTiltDeg: 4.0,
    realDistanceAU: 2.77,
    periodYears: 4.6,
    diameterKm: 939,
    massKg: '9.38 × 10²⁰ kg',
    gravityMs2: 0.28,
    meanTemperatureC: -105,
    moonsCount: 0,
    color: '#9ca3af',
    emissiveColor: '#67e8f9',
    triaxialScale: [1.0, 0.96, 1.0],
    hasRing: false,
    hasBinaryMoon: false,
    description:
      'The largest body in the main asteroid belt between Mars and Jupiter, featuring bright sodium-carbonate evaporite domes inside Occator Crater.',
    descriptionVi:
      'Thiên thể lớn nhất vành đai tiểu hành tinh giữa Sao Hỏa và Sao Mộc, nổi tiếng với các vòm muối natri cacbonat sáng rực trong hố va chạm Occator.',
  },
  dwarf_pluto: {
    key: 'dwarf_pluto',
    name: 'Pluto & Charon',
    nameVi: 'Pluto & Vệ tinh Charon',
    zoneLabel: 'Kuiper Belt (Double Dwarf Binary)',
    zoneLabelVi: 'Vành đai Kuiper (Hệ nhị phân)',
    visualDistance: 335,
    visualRadius: 1.05,
    eccentricity: 0.249,
    inclinationDeg: 17.16,
    perihelionLongitudeDeg: 113.8,
    orbitalSpeed: 0.085,
    initialPhase: -0.45,
    axialTiltDeg: 122.5,
    realDistanceAU: 39.48,
    periodYears: 247.9,
    diameterKm: 2376,
    massKg: '1.303 × 10²² kg',
    gravityMs2: 0.62,
    meanTemperatureC: -229,
    moonsCount: 5,
    color: '#d6bfa8',
    emissiveColor: '#f59e0b',
    triaxialScale: [1.0, 1.0, 1.0],
    hasRing: false,
    hasBinaryMoon: true,
    binaryMoonName: 'Charon',
    binarySeparationVisual: 3.1,
    binaryMassRatio: 0.122, // m_Charon / m_Pluto -> mutual barycenter sits outside Pluto's surface
    description:
      'An icy nitrogen-glacier dwarf world locked in a mutual tidal waltz with Charon around an external shared barycenter in space.',
    descriptionVi:
      'Hành tinh lùn băng nitơ (Sputnik Planitia) cùng Charon tạo thành hệ hành tinh lùn đôi quay quanh khối tâm chung nằm ngoài bề mặt Pluto.',
  },
  dwarf_haumea: {
    key: 'dwarf_haumea',
    name: 'Haumea',
    nameVi: 'Hành tinh lùn Haumea',
    zoneLabel: 'Kuiper Belt (Fast Ellipsoid + Ring)',
    zoneLabelVi: 'Vành đai Kuiper (Hình bầu dục & Vành đai)',
    visualDistance: 368,
    visualRadius: 0.92,
    eccentricity: 0.191,
    inclinationDeg: 28.2,
    perihelionLongitudeDeg: 240.2,
    orbitalSpeed: 0.074,
    initialPhase: 1.9,
    axialTiltDeg: 126.0,
    realDistanceAU: 43.2,
    periodYears: 284.1,
    diameterKm: 1560,
    massKg: '4.01 × 10²¹ kg',
    gravityMs2: 0.4,
    meanTemperatureC: -241,
    moonsCount: 2,
    color: '#e2e8f0',
    emissiveColor: '#a5f3fc',
    triaxialScale: [1.45, 0.72, 1.1],
    hasRing: true,
    hasBinaryMoon: false,
    description:
      'A rapid 3.9-hour rotator stretched into a rugby-ball triaxial ellipsoid of crystalline water ice surrounded by its own narrow dust ring.',
    descriptionVi:
      'Thiên thể tự quay cực nhanh (3.9 giờ/vòng) khiến hình dạng bị kéo dẹt thành khối ellipsoid 3 trục bằng băng nước tinh thể và sở hữu vành đai hẹp riêng.',
  },
  dwarf_makemake: {
    key: 'dwarf_makemake',
    name: 'Makemake',
    nameVi: 'Hành tinh lùn Makemake',
    zoneLabel: 'Classical Kuiper Belt',
    zoneLabelVi: 'Vành đai Kuiper cổ điển',
    visualDistance: 392,
    visualRadius: 0.88,
    eccentricity: 0.158,
    inclinationDeg: 29.0,
    perihelionLongitudeDeg: 294.8,
    orbitalSpeed: 0.068,
    initialPhase: -2.15,
    axialTiltDeg: 29.0,
    realDistanceAU: 45.8,
    periodYears: 306.2,
    diameterKm: 1430,
    massKg: '3.1 × 10²¹ kg',
    gravityMs2: 0.5,
    meanTemperatureC: -239,
    moonsCount: 1,
    color: '#d97757',
    emissiveColor: '#fb923c',
    triaxialScale: [1.0, 0.98, 1.0],
    hasRing: false,
    hasBinaryMoon: false,
    description:
      'A bright methane-coated cubewano coated in reddish tholins formed by cosmic ultraviolet irradiation of frozen hydrocarbons.',
    descriptionVi:
      'Thiên thể cubewano sáng rực phủ băng mê-tan và hợp chất tholin đỏ nâu được tạo bởi bức xạ cực tím ngoài rìa Hệ Mặt Trời.',
  },
  dwarf_eris: {
    key: 'dwarf_eris',
    name: 'Eris',
    nameVi: 'Hành tinh lùn Eris',
    zoneLabel: 'Scattered Disc',
    zoneLabelVi: 'Đĩa Phân tán (Scattered Disc)',
    visualDistance: 445,
    visualRadius: 1.02,
    eccentricity: 0.441,
    inclinationDeg: 44.04,
    perihelionLongitudeDeg: 151.6,
    orbitalSpeed: 0.052,
    initialPhase: 3.1,
    axialTiltDeg: 78.0,
    realDistanceAU: 67.8,
    periodYears: 559.0,
    diameterKm: 2326,
    massKg: '1.646 × 10²² kg',
    gravityMs2: 0.82,
    meanTemperatureC: -243,
    moonsCount: 1,
    color: '#f1f5f9',
    emissiveColor: '#c4b5fd',
    triaxialScale: [1.0, 1.0, 1.0],
    hasRing: false,
    hasBinaryMoon: false,
    description:
      'The most massive known dwarf planet on an extreme 44° inclined scattered-disc orbit whose discovery triggered the 2006 IAU planet definition.',
    descriptionVi:
      'Hành tinh lùn nặng nhất được biết đến trên quỹ đạo nghiêng 44° cực đoan thuộc Đĩa Phân tán — phát hiện năm 2005 dẫn đến định nghĩa hành tinh lùn IAU.',
  },
  dwarf_quaoar: QUAOAR_DWARF_PROFILE,
  dwarf_sedna: SEDNA_DWARF_PROFILE,
};

export const DWARF_PLANET_LIST: DwarfPlanetProfile[] = DWARF_PLANET_KEYS.map(
  (k) => DWARF_PLANET_CATALOG[k]
);

export const EXTENDED_DWARF_PLANET_LIST: DwarfPlanetProfile[] = EXTENDED_DWARF_PLANET_KEYS.map(
  (k) => DWARF_PLANET_CATALOG[k]
);

export function getDwarfPlanetProfile(key: string): DwarfPlanetProfile | null {
  return (DWARF_PLANET_CATALOG as Record<string, DwarfPlanetProfile>)[key] ?? null;
}

let _baryScratch: Vector3 | null = null;

/**
 * Computes heliocentric position for a dwarf planet at `simTime` without module-scope allocations.
 * Returns null for invalid or unknown keys.
 */
export function computeDwarfPlanetPosition(
  key: string,
  simTime: number,
  out?: Vector3
): Vector3 | null {
  const profile = getDwarfPlanetProfile(key);
  if (!profile) return null;

  const target = out ?? createPureVec3();
  const safeTime = Number.isFinite(simTime) ? simTime : 0;

  computeEllipticalOrbitPosition(
    {
      distance: profile.visualDistance,
      speed: profile.orbitalSpeed,
      eccentricity: profile.eccentricity,
      inclinationDeg: profile.inclinationDeg,
      initialPhase: profile.initialPhase,
    },
    safeTime,
    target
  );

  const omegaRad = degToRad(profile.perihelionLongitudeDeg);
  const cosO = Math.cos(omegaRad);
  const sinO = Math.sin(omegaRad);
  const rx = target.x * cosO + target.z * sinO;
  const rz = -target.x * sinO + target.z * cosO;
  target.x = rx;
  target.z = rz;
  return target;
}

/**
 * Computes Pluto and Charon world positions orbiting around their shared orbital barycenter
 * proportional to mass ratio `q = m_Charon / m_Pluto`.
 */
export function computePlutoCharonPositions(
  simTime: number,
  outPluto: Vector3,
  outCharon: Vector3,
  outBarycenter?: Vector3
): void {
  const pluto = DWARF_PLANET_CATALOG.dwarf_pluto;
  const bary = outBarycenter ?? (_baryScratch ??= createPureVec3());
  computeDwarfPlanetPosition('dwarf_pluto', simTime, bary);

  const safeTime = Number.isFinite(simTime) ? simTime : 0;
  const sep = pluto.binarySeparationVisual ?? 3.1;
  const q = pluto.binaryMassRatio ?? 0.122;
  const plutoOffset = sep * (q / (1 + q));
  const charonOffset = sep * (1 / (1 + q));

  const binaryAngle = safeTime * 2.4;
  const tiltRad = 1.08; // High axial/orbital tilt of Pluto-Charon plane
  const cosA = Math.cos(binaryAngle);
  const sinA = Math.sin(binaryAngle);
  const dyFactor = Math.sin(tiltRad);
  const dzFactor = Math.cos(tiltRad);

  const ux = cosA;
  const uy = sinA * dyFactor;
  const uz = sinA * dzFactor;

  setVec3(
    outPluto,
    bary.x - ux * plutoOffset,
    bary.y - uy * plutoOffset,
    bary.z - uz * plutoOffset
  );
  setVec3(
    outCharon,
    bary.x + ux * charonOffset,
    bary.y + uy * charonOffset,
    bary.z + uz * charonOffset
  );
}
