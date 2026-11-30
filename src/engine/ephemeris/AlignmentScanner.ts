import * as THREE from 'three';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { COMET_CATALOG, CometId, computeCometWorldPosition } from '@/data/cometCatalog';
import { SimulationClock } from '@/engine/simulation/SimulationClock';

export type AlignmentScanMode = 'opposition' | 'conjunction_solar' | 'quadrature' | 'perihelion';

export type EpochPresetId =
  | 'live_now'
  | 'j2000'
  | 'voyager_1977'
  | 'great_conjunction_2020'
  | 'halley_perihelion';

export interface AstronomicalDateInfo {
  simTime: number;
  isoDate: string;
  julianDay: number;
  yearsFromJ2000: number;
  daysFromJ2000: number;
}

export interface LiveAlignmentMetrics {
  valid: boolean;
  phaseAngleDeg: number;
  separationAU: number;
  lightTimeSeconds: number;
}

export interface AlignmentScanQuery {
  primaryId: string;
  targetId: string;
  mode: AlignmentScanMode;
  startSimTime: number;
  maxSearchYears?: number;
}

export interface AlignmentScanResult {
  valid: boolean;
  foundSimTime: number;
  deltaDays: number;
  isoDate: string;
  phaseAngleDeg: number;
  separationAU: number;
  heliocentricRadiusVisual: number;
}

export const SIM_TIME_PER_EARTH_YEAR = Math.PI * 20; // Earth orbitalSpeed = 1.0 => 2π / 0.1
const EARTH_YEAR_DAYS = 365.25;
const MS_PER_DAY = 86400_000;
const J2000_UTC_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const J2000_JD = 2451545.0;

const _posA = new THREE.Vector3();
const _posB = new THREE.Vector3();

function isHeliocentricBody(id: string): boolean {
  const b = CELESTIAL_BODIES[id];
  if (!b) return false;
  if (b.type === 'comet') return true;
  return (
    b.type === 'rocky' ||
    b.type === 'atmospheric' ||
    b.type === 'gas_giant' ||
    b.type === 'ice_giant'
  );
}

function getHeliocentricBodyPos(bodyId: string, simTime: number, out: THREE.Vector3): boolean {
  const b = CELESTIAL_BODIES[bodyId];
  if (!b) {
    out.set(0, 0, 0);
    return false;
  }
  if (b.type === 'comet') {
    computeCometWorldPosition(bodyId, simTime, out);
    return true;
  }
  if (!isHeliocentricBody(bodyId)) {
    out.set(0, 0, 0);
    return false;
  }
  SimulationClock.calculateOrbitPosition(
    {
      distance: b.visualDistance,
      speed: b.orbitalSpeed,
      eccentricity: b.type === 'rocky' ? 0.04 : 0.01,
      inclinationDeg: b.orbitalInclinationDeg ?? 0.0,
    },
    simTime,
    out
  );
  return true;
}

function visualPosToTrueAU(bodyId: string, visualPos: THREE.Vector3, outAU: THREE.Vector3): void {
  const body = CELESTIAL_BODIES[bodyId];
  if (!body || body.visualDistance <= 0) {
    outAU.set(0, 0, 0);
    return;
  }
  const rVis = visualPos.length();
  if (rVis <= 1e-6) {
    outAU.set(0, 0, 0);
    return;
  }
  const comet = COMET_CATALOG[bodyId as CometId];
  let rAU: number;
  if (comet) {
    const semiMajorAU = 0.5 * (comet.realPerihelionAU + comet.realAphelionAU);
    const minVis = comet.visualDistance * (1 - comet.eccentricity);
    const maxVis = comet.visualDistance * (1 + comet.eccentricity);
    const t = THREE.MathUtils.clamp((rVis - minVis) / Math.max(1e-4, maxVis - minVis), 0, 1);
    rAU = comet.realPerihelionAU + t * (Math.min(semiMajorAU * 1.4, 42) - comet.realPerihelionAU);
  } else {
    rAU = (rVis / body.visualDistance) * body.orbitalDistanceAU;
  }
  outAU.copy(visualPos).multiplyScalar(rAU / rVis);
}

const _auPosA = new THREE.Vector3();
const _auPosB = new THREE.Vector3();

export function simTimeToAstronomicalDate(simTime: number): AstronomicalDateInfo {
  const safeSim = Number.isFinite(simTime) ? simTime : 0;
  const yearsFromJ2000 = safeSim / SIM_TIME_PER_EARTH_YEAR;
  const daysFromJ2000 = yearsFromJ2000 * EARTH_YEAR_DAYS;
  const clampedDays = Math.max(-365250, Math.min(365250, daysFromJ2000));
  const utcMs = J2000_UTC_MS + clampedDays * MS_PER_DAY;
  const isoDate = new Date(utcMs).toISOString().slice(0, 10);

  return {
    simTime: safeSim,
    isoDate,
    julianDay: +(J2000_JD + clampedDays).toFixed(2),
    yearsFromJ2000,
    daysFromJ2000: clampedDays,
  };
}

export function astronomicalDateToSimTime(input: number | string | Date): number {
  let ms: number;
  if (typeof input === 'number') {
    ms = input;
  } else if (input instanceof Date) {
    ms = input.getTime();
  } else {
    ms = Date.parse(input);
  }
  if (!Number.isFinite(ms)) return 0;
  const daysFromJ2000 = (ms - J2000_UTC_MS) / MS_PER_DAY;
  return (daysFromJ2000 / EARTH_YEAR_DAYS) * SIM_TIME_PER_EARTH_YEAR;
}

export function resolveEpochPresetSimTime(preset: EpochPresetId, currentSimTime = 0): number {
  if (preset === 'live_now') {
    return astronomicalDateToSimTime(Date.now());
  }
  if (preset === 'j2000') {
    return 0;
  }
  if (preset === 'voyager_1977') {
    return astronomicalDateToSimTime('1977-09-05T12:56:00Z');
  }
  if (preset === 'great_conjunction_2020') {
    return astronomicalDateToSimTime('2020-12-21T18:20:00Z');
  }
  const peri = scanNextAlignment({
    primaryId: 'earth',
    targetId: 'comet_halley',
    mode: 'perihelion',
    startSimTime: Number.isFinite(currentSimTime) ? currentSimTime : 0,
  });
  return peri.valid ? peri.foundSimTime : 0;
}

export function evaluateLiveAlignment(
  primaryId: string,
  targetId: string,
  simTime: number
): LiveAlignmentMetrics {
  if (!Number.isFinite(simTime) || primaryId === targetId) {
    return { valid: false, phaseAngleDeg: 0, separationAU: 0, lightTimeSeconds: 0 };
  }
  if (!getHeliocentricBodyPos(primaryId, simTime, _posA)) {
    return { valid: false, phaseAngleDeg: 0, separationAU: 0, lightTimeSeconds: 0 };
  }
  if (!getHeliocentricBodyPos(targetId, simTime, _posB)) {
    return { valid: false, phaseAngleDeg: 0, separationAU: 0, lightTimeSeconds: 0 };
  }

  const lenA = Math.hypot(_posA.x, _posA.z);
  const lenB = Math.hypot(_posB.x, _posB.z);
  if (lenA < 1e-6 || lenB < 1e-6) {
    return { valid: false, phaseAngleDeg: 0, separationAU: 0, lightTimeSeconds: 0 };
  }

  const cosPhi = THREE.MathUtils.clamp(
    (_posA.x * _posB.x + _posA.z * _posB.z) / (lenA * lenB),
    -1,
    1
  );
  const phaseAngleDeg = THREE.MathUtils.radToDeg(Math.acos(cosPhi));

  visualPosToTrueAU(primaryId, _posA, _auPosA);
  visualPosToTrueAU(targetId, _posB, _auPosB);
  const separationAU = Math.max(0.01, _auPosA.distanceTo(_auPosB));

  return {
    valid: true,
    phaseAngleDeg,
    separationAU,
    lightTimeSeconds: separationAU * 499.005,
  };
}

function emptyInvalidScan(): AlignmentScanResult {
  return {
    valid: false,
    foundSimTime: 0,
    deltaDays: 0,
    isoDate: '2000-01-01',
    phaseAngleDeg: 0,
    separationAU: 0,
    heliocentricRadiusVisual: 0,
  };
}

function alignmentError(
  primaryId: string,
  targetId: string,
  goalDeg: number,
  t: number
): number {
  const m = evaluateLiveAlignment(primaryId, targetId, t);
  if (!m.valid) return 999;
  return Math.abs(m.phaseAngleDeg - goalDeg);
}

/**
 * Scans forward from `startSimTime` for the next planetary opposition/conjunction/quadrature
 * or exact perihelion passage of a comet/planet.
 */
export function scanNextAlignment(query: AlignmentScanQuery): AlignmentScanResult {
  const { primaryId, targetId, mode, startSimTime, maxSearchYears = 120 } = query;
  if (!Number.isFinite(startSimTime)) return emptyInvalidScan();

  if (mode === 'perihelion') {
    const body = CELESTIAL_BODIES[targetId];
    if (!body || !isHeliocentricBody(targetId) || body.orbitalSpeed === 0) {
      return emptyInvalidScan();
    }
    const omega = body.orbitalSpeed * 0.1;
    const phi0 = body.initialPhase ?? 0;
    const twoPi = Math.PI * 2;
    const currentAngle = startSimTime * omega + phi0;
    let foundTime: number;

    if (omega > 0) {
      const nextK = Math.floor(currentAngle / twoPi) + 1;
      foundTime = (nextK * twoPi - phi0) / omega;
      if (foundTime <= startSimTime + 0.05) {
        foundTime = ((nextK + 1) * twoPi - phi0) / omega;
      }
    } else {
      const nextK = Math.ceil(currentAngle / twoPi) - 1;
      foundTime = (nextK * twoPi - phi0) / omega;
      if (foundTime <= startSimTime + 0.05) {
        foundTime = ((nextK - 1) * twoPi - phi0) / omega;
      }
    }

    getHeliocentricBodyPos(targetId, foundTime, _posB);
    const live = evaluateLiveAlignment(
      primaryId === targetId ? 'earth' : primaryId,
      targetId,
      foundTime
    );
    const dateInfo = simTimeToAstronomicalDate(foundTime);
    const deltaDays = ((foundTime - startSimTime) / SIM_TIME_PER_EARTH_YEAR) * EARTH_YEAR_DAYS;

    return {
      valid: true,
      foundSimTime: foundTime,
      deltaDays: +deltaDays.toFixed(1),
      isoDate: dateInfo.isoDate,
      phaseAngleDeg: live.valid ? +live.phaseAngleDeg.toFixed(2) : 0,
      separationAU: live.valid ? +live.separationAU.toFixed(3) : 0,
      heliocentricRadiusVisual: +_posB.length().toFixed(2),
    };
  }

  if (primaryId === targetId || !isHeliocentricBody(primaryId) || !isHeliocentricBody(targetId)) {
    return emptyInvalidScan();
  }

  const goalDeg = mode === 'opposition' ? 0 : mode === 'quadrature' ? 90 : 180;
  const maxDt = Math.max(5, Math.min(200, maxSearchYears)) * SIM_TIME_PER_EARTH_YEAR;
  const step = 0.25;
  const tStart = startSimTime + 0.1;
  const tEnd = startSimTime + maxDt;

  let prevT = tStart;
  let prevErr = alignmentError(primaryId, targetId, goalDeg, prevT);
  let curT = prevT + step;
  let curErr = alignmentError(primaryId, targetId, goalDeg, curT);

  let bracketLo = -1;
  let bracketHi = -1;

  for (let t = curT + step; t <= tEnd; t += step) {
    const nextErr = alignmentError(primaryId, targetId, goalDeg, t);
    if (curErr <= prevErr && curErr <= nextErr && curErr < 4.0) {
      bracketLo = prevT;
      bracketHi = t;
      break;
    }
    prevT = curT;
    prevErr = curErr;
    curT = t;
    curErr = nextErr;
  }

  if (bracketLo < 0) return emptyInvalidScan();

  // Golden-section refinement over bracket [bracketLo, bracketHi]
  const invPhi = (Math.sqrt(5) - 1) / 2;
  let a = bracketLo;
  let b = bracketHi;
  let c = b - invPhi * (b - a);
  let d = a + invPhi * (b - a);
  let fc = alignmentError(primaryId, targetId, goalDeg, c);
  let fd = alignmentError(primaryId, targetId, goalDeg, d);

  for (let i = 0; i < 24; i++) {
    if (fc < fd) {
      b = d;
      d = c;
      fd = fc;
      c = b - invPhi * (b - a);
      fc = alignmentError(primaryId, targetId, goalDeg, c);
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + invPhi * (b - a);
      fd = alignmentError(primaryId, targetId, goalDeg, d);
    }
  }

  const bestT = 0.5 * (a + b);
  const live = evaluateLiveAlignment(primaryId, targetId, bestT);
  if (!live.valid) return emptyInvalidScan();
  getHeliocentricBodyPos(targetId, bestT, _posB);
  const dateInfo = simTimeToAstronomicalDate(bestT);
  const deltaDays = ((bestT - startSimTime) / SIM_TIME_PER_EARTH_YEAR) * EARTH_YEAR_DAYS;

  return {
    valid: true,
    foundSimTime: bestT,
    deltaDays: +deltaDays.toFixed(1),
    isoDate: dateInfo.isoDate,
    phaseAngleDeg: +live.phaseAngleDeg.toFixed(2),
    separationAU: +live.separationAU.toFixed(3),
    heliocentricRadiusVisual: +_posB.length().toFixed(2),
  };
}
