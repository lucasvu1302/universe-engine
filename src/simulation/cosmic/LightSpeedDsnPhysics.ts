import { CELESTIAL_BODIES } from '@/data/celestialData';

/**
 * Pure deterministic physics for Wave 10 (#2):
 * 3D Speed-of-Light (1c) Wavefront & 3-Station 70m Deep Space Network (DSN) X-Band Link Budget.
 * Zero external API calls, zero top-level Three.js allocations, NaN/Inf guarded.
 */

export const SPEED_OF_LIGHT_KMS = 299792.458;
export const SECONDS_PER_AU_AT_C = 499.00478;
export const SPEED_OF_LIGHT_AU_PER_SEC = 1 / SECONDS_PER_AU_AT_C;

// X-band 8.4 GHz link budget reference constants (R1)
export const DSN_FREQ_GHZ = 8.4;
export const DSN_SPACECRAFT_EIRP_DBM = 74.0;
export const DSN_ANTENNA_70M_GAIN_DBI = 74.0;

export interface DsnComplexSpec {
  id: 'goldstone' | 'madrid' | 'canberra';
  nameEn: string;
  nameVi: string;
  dishLabel: string;
  lonDeg: number;
  latDeg: number;
}

export const DSN_COMPLEXES: ReadonlyArray<DsnComplexSpec> = [
  {
    id: 'goldstone',
    nameEn: 'Goldstone DSCC (California)',
    nameVi: 'Đài Goldstone (Hoa Kỳ)',
    dishLabel: 'DSS-14 (70m)',
    lonDeg: -116.89,
    latDeg: 35.43,
  },
  {
    id: 'madrid',
    nameEn: 'Madrid DSCC (Spain)',
    nameVi: 'Đài Madrid (Tây Ban Nha)',
    dishLabel: 'DSS-63 (70m)',
    lonDeg: -4.25,
    latDeg: 40.43,
  },
  {
    id: 'canberra',
    nameEn: 'Canberra DSCC (Australia)',
    nameVi: 'Đài Canberra (Úc)',
    dishLabel: 'DSS-43 (70m)',
    lonDeg: 148.98,
    latDeg: -35.4,
  },
];

const AU_VIS_KNOTS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0.387, CELESTIAL_BODIES.mercury?.visualDistance ?? 20],
  [0.723, CELESTIAL_BODIES.venus?.visualDistance ?? 30],
  [1.0, CELESTIAL_BODIES.earth?.visualDistance ?? 40],
  [1.524, CELESTIAL_BODIES.mars?.visualDistance ?? 55],
  [5.204, CELESTIAL_BODIES.jupiter?.visualDistance ?? 85],
  [9.582, CELESTIAL_BODIES.saturn?.visualDistance ?? 120],
  [19.22, CELESTIAL_BODIES.uranus?.visualDistance ?? 155],
  [30.07, CELESTIAL_BODIES.neptune?.visualDistance ?? 190],
  [39.48, CELESTIAL_BODIES.dwarf_pluto?.visualDistance ?? 225],
  [163.0, 420],
];

/**
 * Monotonically maps astronomical distance (AU) into the nonlinear compressed visualDistance space
 * of SolarSystemScene so a 1c wavefront hits Earth at t = 499.0 s, Mars, Jupiter, Saturn & Neptune accurately.
 */
export function auToVisualRadius(au: number): number {
  if (!Number.isFinite(au) || au <= 0) return 0;
  for (let i = 1; i < AU_VIS_KNOTS.length; i++) {
    const [au0, v0] = AU_VIS_KNOTS[i - 1];
    const [au1, v1] = AU_VIS_KNOTS[i];
    if (au <= au1) {
      const f = (au - au0) / Math.max(1e-6, au1 - au0);
      return Number((v0 + (v1 - v0) * f).toFixed(4));
    }
  }
  const last = AU_VIS_KNOTS[AU_VIS_KNOTS.length - 1];
  return Number((last[1] + (au - last[0]) * 1.4).toFixed(4));
}

export interface LightPulseSample {
  elapsedSec: number;
  waveAU: number;
  visualRadius: number;
  reachedTarget: boolean;
}

export function evaluateLightPulse(elapsedSec: number, targetDistanceAU: number): LightPulseSample {
  const t = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const distAU = Number.isFinite(targetDistanceAU) ? Math.max(0.001, targetDistanceAU) : 1.0;
  const waveAU = t * SPEED_OF_LIGHT_AU_PER_SEC;
  return {
    elapsedSec: Number(t.toFixed(2)),
    waveAU: Number(waveAU.toFixed(4)),
    visualRadius: auToVisualRadius(waveAU),
    reachedTarget: waveAU >= distAU,
  };
}

export interface DsnStationTelemetry {
  id: DsnComplexSpec['id'];
  nameEn: string;
  nameVi: string;
  dishLabel: string;
  elevationDeg: number;
  inLineOfSight: boolean;
  isPrimaryLock: boolean;
}

export interface DsnLinkBudgetResult {
  distanceAU: number;
  owltSec: number;
  rtltSec: number;
  fsplDb: number;
  rxPowerDbm: number;
  downlinkKbps: number;
  activeComplexId: DsnComplexSpec['id'];
  stations: DsnStationTelemetry[];
}

export function evaluateDsnLinkBudget(
  distanceAU: number,
  targetLongitudeRad: number,
  earthSpinRad: number
): DsnLinkBudgetResult {
  const dAU = Number.isFinite(distanceAU) ? Math.max(0.002, Math.min(250, distanceAU)) : 1.0;
  const targetLon = Number.isFinite(targetLongitudeRad) ? targetLongitudeRad : 0;
  const spin = Number.isFinite(earthSpinRad) ? earthSpinRad : 0;

  // Approximate target declination (~4.5 deg above ecliptic baseline so northern & southern dishes trade off smoothly)
  const sinDec = Math.sin(0.08);
  const cosDec = Math.cos(0.08);

  let bestId: DsnComplexSpec['id'] = 'goldstone';
  let bestEl = -999;

  const rawStations = DSN_COMPLEXES.map((st) => {
    const latRad = (st.latDeg * Math.PI) / 180;
    const lonRad = (st.lonDeg * Math.PI) / 180;
    const ha = spin + lonRad - targetLon;
    const sinEl = Math.sin(latRad) * sinDec + Math.cos(latRad) * cosDec * Math.cos(ha);
    const elDeg = Number(((Math.asin(Math.max(-1, Math.min(1, sinEl))) * 180) / Math.PI).toFixed(1));
    if (elDeg > bestEl) {
      bestEl = elDeg;
      bestId = st.id;
    }
    return {
      id: st.id,
      nameEn: st.nameEn,
      nameVi: st.nameVi,
      dishLabel: st.dishLabel,
      elevationDeg: elDeg,
      inLineOfSight: elDeg > 0,
      isPrimaryLock: false,
    };
  });

  const stations = rawStations.map((s) => ({
    ...s,
    isPrimaryLock: s.id === bestId,
  }));

  const owltSec = Number((dAU * SECONDS_PER_AU_AT_C).toFixed(2));
  const rtltSec = Number((owltSec * 2).toFixed(2));

  // Free-space path loss at 8.4 GHz over dKm = dAU * 1.4959787e8 km
  const dKm = dAU * 1.4959787e8;
  const fsplDb = Number((32.45 + 20 * Math.log10(DSN_FREQ_GHZ * 1000) + 20 * Math.log10(dKm)).toFixed(1));
  const rxPowerDbm = Number((DSN_SPACECRAFT_EIRP_DBM + DSN_ANTENNA_70M_GAIN_DBI - fsplDb).toFixed(1));
  const downlinkKbps = Number(Math.max(0.15, Math.min(120000, 18000 / (dAU * dAU))).toFixed(2));

  return {
    distanceAU: Number(dAU.toFixed(3)),
    owltSec,
    rtltSec,
    fsplDb,
    rxPowerDbm,
    downlinkKbps,
    activeComplexId: bestId,
    stations,
  };
}
