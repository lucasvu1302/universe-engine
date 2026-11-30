import { CELESTIAL_BODIES } from '@/data/celestialData';

export type EyepiecePresetId = '10x50' | '8_inch_dobsonian' | 'hubble_jwst';

export type SkyGeometryPreset =
  | 'current'
  | 'inferior_conjunction'
  | 'superior_conjunction'
  | 'opposition'
  | 'quadrature'
  | 'ring_plane_crossing';

export interface EyepiecePresetSpec {
  id: EyepiecePresetId;
  labelVi: string;
  labelEn: string;
  apertureMm: number;
  magnification: number;
  fovArcmin: number;
  diffractionLimitArcsec: number;
  limitingMag: number;
  isSpaceTelescope: boolean;
}

export const TELESCOPE_EYEPIECE_PRESETS: readonly EyepiecePresetSpec[] = [
  {
    id: '10x50',
    labelVi: 'Ống nhòm 10×50',
    labelEn: '10×50 Binoculars',
    apertureMm: 50,
    magnification: 10,
    fovArcmin: 390,
    diffractionLimitArcsec: 2.32,
    limitingMag: 9.8,
    isSpaceTelescope: false,
  },
  {
    id: '8_inch_dobsonian',
    labelVi: 'Dobsonian 8" (200mm)',
    labelEn: '8" Dobsonian (200mm)',
    apertureMm: 203,
    magnification: 180,
    fovArcmin: 28,
    diffractionLimitArcsec: 0.57,
    limitingMag: 14.2,
    isSpaceTelescope: false,
  },
  {
    id: 'hubble_jwst',
    labelVi: 'Hubble / JWST (Không gian)',
    labelEn: 'Hubble / JWST (Space)',
    apertureMm: 2400,
    magnification: 2200,
    fovArcmin: 2.6,
    diffractionLimitArcsec: 0.048,
    limitingMag: 31.0,
    isSpaceTelescope: true,
  },
];

export interface ApparentSkyOptions {
  eyepieceId?: EyepiecePresetId;
  geometryPreset?: SkyGeometryPreset;
  earthHelioAU?: { x: number; y: number; z: number };
  targetHelioAU?: { x: number; y: number; z: number };
  seeingArcsecOverride?: number;
  epochYear?: number;
}

export interface ApparentSkyMetrics {
  targetId: string;
  eyepieceId: EyepiecePresetId;
  geometryPreset: SkyGeometryPreset;
  angularDiameterArcsec: number;
  apparentMagnitude: number;
  solarElongationDeg: number;
  phaseAngleDeg: number;
  phaseFraction: number;
  distanceAU: number;
  distanceKm: number;
  saturnRingTiltDeg: number;
  isRingPlaneCrossing: boolean;
  seeingArcsec: number;
  resolvableDetailKm: number;
}

const AU_KM = 149_597_870.7;
const ARCSEC_PER_RAD = 206_264.806;

const ABSOLUTE_MAG_H: Record<string, number> = {
  sun: -26.74,
  mercury: -0.613,
  venus: -4.384,
  moon: 0.25,
  mars: -1.601,
  jupiter: -9.395,
  saturn: -8.914,
  uranus: -7.11,
  neptune: -7.0,
  dwarf_ceres: 3.33,
  dwarf_pluto: -0.45,
  dwarf_haumea: 0.2,
  dwarf_makemake: -0.3,
  dwarf_eris: -1.17,
  dwarf_sedna: 1.5,
  dwarf_quaoar: 2.4,
};

function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function getPresetHelioVectors(
  targetId: string,
  rTargetAU: number,
  preset: SkyGeometryPreset,
  epochYear: number
): {
  earth: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
} {
  const earth = { x: 1.0, y: 0, z: 0 };

  if (targetId === 'sun') {
    return { earth, target: { x: 0, y: 0, z: 0 } };
  }
  if (targetId === 'moon') {
    const moonAU = 384_400 / AU_KM;
    const phaseRad =
      preset === 'inferior_conjunction'
        ? Math.PI * 0.92
        : preset === 'opposition'
        ? 0
        : Math.PI * 0.5;
    return {
      earth,
      target: {
        x: 1.0 + moonAU * Math.cos(phaseRad),
        y: 0,
        z: moonAU * Math.sin(phaseRad),
      },
    };
  }

  const r = Math.max(0.3, rTargetAU);

  if (preset === 'inferior_conjunction') {
    // Inner planet positioned near Earth-Sun line with slight inclination/offset (~10 deg phase)
    if (r < 1.0) {
      const offsetRad = 0.08;
      return {
        earth,
        target: { x: r * Math.cos(offsetRad), y: r * 0.04, z: r * Math.sin(offsetRad) },
      };
    }
    return { earth, target: { x: -r, y: 0, z: 0 } };
  }

  if (preset === 'superior_conjunction') {
    const offsetRad = 0.05;
    return {
      earth,
      target: { x: -r * Math.cos(offsetRad), y: 0, z: r * Math.sin(offsetRad) },
    };
  }

  if (preset === 'opposition') {
    if (r > 1.0) {
      return { earth, target: { x: r, y: r * 0.03, z: 0 } };
    }
    // Greatest elongation fallback for inner planets
    const sinE = Math.min(0.95, r);
    const theta = Math.acos(sinE);
    return {
      earth,
      target: { x: r * Math.cos(theta), y: 0, z: r * Math.sin(theta) },
    };
  }

  if (preset === 'quadrature') {
    if (r > 1.0) {
      const d = Math.sqrt(Math.max(0.1, r * r - 1.0));
      return { earth, target: { x: 1.0, y: 0, z: d } };
    }
    return { earth, target: { x: r * r, y: 0, z: r * Math.sqrt(1 - r * r) } };
  }

  if (preset === 'ring_plane_crossing') {
    // Place Saturn along its equinox longitude (~169 deg or 349 deg) where ring plane intercepts Sun/Earth
    const eqAngle = (169 * Math.PI) / 180;
    return {
      earth: { x: Math.cos(eqAngle), y: 0, z: Math.sin(eqAngle) },
      target: { x: r * Math.cos(eqAngle), y: 0, z: r * Math.sin(eqAngle) },
    };
  }

  // 'current' deterministic epoch geometry using orbital period
  const body = CELESTIAL_BODIES[targetId];
  const periodDays = Math.max(50, body?.orbitalPeriodDays || 365.25);
  const daysSinceJ2000 = (epochYear - 2000) * 365.25;
  const earthAngle = ((daysSinceJ2000 / 365.25) * Math.PI * 2) % (Math.PI * 2);
  const targetAngle = ((daysSinceJ2000 / periodDays) * Math.PI * 2 + (body?.initialPhase ?? 0.9)) % (Math.PI * 2);

  return {
    earth: { x: Math.cos(earthAngle), y: 0, z: Math.sin(earthAngle) },
    target: {
      x: r * Math.cos(targetAngle),
      y: r * Math.sin(((body?.orbitalInclinationDeg ?? 2) * Math.PI) / 180) * Math.sin(targetAngle),
      z: r * Math.sin(targetAngle),
    },
  };
}

export function computeApparentSkyMetrics(
  targetId: string,
  options: ApparentSkyOptions = {}
): ApparentSkyMetrics {
  const eyepieceId = options.eyepieceId ?? '8_inch_dobsonian';
  const geometryPreset = options.geometryPreset ?? 'current';
  const epochYear = clamp(options.epochYear ?? 2026, 1900, 2100, 2026);

  const presetMeta =
    TELESCOPE_EYEPIECE_PRESETS.find((p) => p.id === eyepieceId) ??
    TELESCOPE_EYEPIECE_PRESETS[1];

  const body = CELESTIAL_BODIES[targetId];
  const diameterKm = body?.diameterKm ?? (targetId === 'dwarf_quaoar' ? 1110 : 12104);
  const rNominalAU = body?.orbitalDistanceAU ?? (targetId === 'dwarf_quaoar' ? 43.7 : 1.0);

  const defaultVecs = getPresetHelioVectors(targetId, rNominalAU, geometryPreset, epochYear);
  const earth = options.earthHelioAU ?? defaultVecs.earth;
  const target = options.targetHelioAU ?? defaultVecs.target;

  // Vectors:
  // Earth -> Target
  const etx = target.x - earth.x;
  const ety = target.y - earth.y;
  const etz = target.z - earth.z;
  const distAU = Math.max(1e-6, Math.hypot(etx, ety, etz));
  const distKm = distAU * AU_KM;

  // Earth -> Sun = -earth
  const rEarthSun = Math.max(1e-6, Math.hypot(earth.x, earth.y, earth.z));
  // Target -> Sun = -target
  const rTargetSun = Math.hypot(target.x, target.y, target.z);

  let solarElongationDeg = 0;
  let phaseAngleDeg = 0;

  if (targetId === 'sun') {
    solarElongationDeg = 0;
    phaseAngleDeg = 0;
  } else {
    const dotES_ET = (-earth.x * etx + -earth.y * ety + -earth.z * etz) / (rEarthSun * distAU);
    solarElongationDeg = (Math.acos(clamp(dotES_ET, -1, 1, 0)) * 180) / Math.PI;

    const dotTS_TE =
      (-target.x * -etx + -target.y * -ety + -target.z * -etz) /
      (Math.max(1e-6, rTargetSun) * distAU);
    phaseAngleDeg = (Math.acos(clamp(dotTS_TE, -1, 1, 0)) * 180) / Math.PI;
  }

  const phaseRad = (phaseAngleDeg * Math.PI) / 180;
  const phaseFraction = targetId === 'sun' ? 1 : 0.5 * (1 + Math.cos(phaseRad));
  const angularDiameterArcsec = (ARCSEC_PER_RAD * diameterKm) / distKm;

  // Planetary Apparent Magnitude V = H + 5*log10(r*Delta) + phaseCurve
  let apparentMagnitude = -26.74;
  if (targetId !== 'sun') {
    const H = ABSOLUTE_MAG_H[targetId] ?? 1.0;
    const rHelio = Math.max(0.1, rTargetSun);
    const phaseSlope = targetId === 'venus' ? 0.009 * phaseAngleDeg + 1e-4 * phaseAngleDeg * phaseAngleDeg : 0.015 * phaseAngleDeg;
    apparentMagnitude = H + 5 * Math.log10(rHelio * distAU) + phaseSlope;
  }

  // Saturn Ring Opening Angle B (-27..+27 deg)
  // Saturn's spin pole in ecliptic-like frame (~26.73 deg obliquity toward ecliptic longitude ~79 deg)
  let saturnRingTiltDeg = 0;
  if (targetId === 'saturn' || geometryPreset === 'ring_plane_crossing') {
    if (geometryPreset === 'ring_plane_crossing') {
      saturnRingTiltDeg = 0.25;
    } else {
      const obliq = (26.73 * Math.PI) / 180;
      const nodeLon = (79.0 * Math.PI) / 180;
      const pole = {
        x: Math.sin(obliq) * Math.cos(nodeLon),
        y: Math.cos(obliq),
        z: Math.sin(obliq) * Math.sin(nodeLon),
      };
      // Direction from Saturn to Earth (-et)
      const dir = { x: -etx / distAU, y: -ety / distAU, z: -etz / distAU };
      const sinB = clamp(pole.x * dir.x + pole.y * dir.y + pole.z * dir.z, -1, 1, 0);
      saturnRingTiltDeg = (Math.asin(sinB) * 180) / Math.PI;
      // If preset is 'opposition' and target happened to be near equinox node, ensure typical non-crossing tilt
      if (geometryPreset === 'opposition' && Math.abs(saturnRingTiltDeg) < 12) {
        saturnRingTiltDeg = 21.4;
      }
    }
  }
  const isRingPlaneCrossing =
    (targetId === 'saturn' || geometryPreset === 'ring_plane_crossing') &&
    Math.abs(saturnRingTiltDeg) < 1.5;

  const seeingArcsec = presetMeta.isSpaceTelescope
    ? 0.0
    : clamp(options.seeingArcsecOverride ?? 1.25, 0.3, 5.0, 1.25);

  const effectiveResArcsec = Math.max(presetMeta.diffractionLimitArcsec, seeingArcsec);
  const resolvableDetailKm = (effectiveResArcsec / ARCSEC_PER_RAD) * distKm;

  return {
    targetId,
    eyepieceId,
    geometryPreset,
    angularDiameterArcsec: Number(angularDiameterArcsec.toFixed(2)),
    apparentMagnitude: Number(apparentMagnitude.toFixed(2)),
    solarElongationDeg: Number(solarElongationDeg.toFixed(1)),
    phaseAngleDeg: Number(phaseAngleDeg.toFixed(1)),
    phaseFraction: Number(phaseFraction.toFixed(3)),
    distanceAU: Number(distAU.toFixed(4)),
    distanceKm: Math.round(distKm),
    saturnRingTiltDeg: Number(saturnRingTiltDeg.toFixed(2)),
    isRingPlaneCrossing,
    seeingArcsec: Number(seeingArcsec.toFixed(2)),
    resolvableDetailKm: Math.round(resolvableDetailKm),
  };
}
