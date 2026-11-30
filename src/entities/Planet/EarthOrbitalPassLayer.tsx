import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';

export type EarthOrbitShellFilter = 'all' | 'iss' | 'hubble' | 'sso' | 'molniya' | 'geo';
export type EarthOrbitShellId = Exclude<EarthOrbitShellFilter, 'all'>;

export interface EarthOrbitShellSpec {
  id: EarthOrbitShellId;
  nameVi: string;
  nameEn: string;
  altitudeKm: number;
  semiMajorKm: number;
  eccentricity: number;
  inclinationDeg: number;
  argPerigeeDeg: number;
  initialRaanDeg: number;
  initialMeanAnomalyDeg: number;
  periodMin: number;
  fovHalfAngleDeg: number;
  color: string;
}

export const EARTH_ORBIT_SHELLS: ReadonlyArray<EarthOrbitShellSpec> = [
  {
    id: 'iss',
    nameVi: 'Trạm Vũ trụ Quốc tế (ISS)',
    nameEn: 'International Space Station (ISS)',
    altitudeKm: 420,
    semiMajorKm: 6798,
    eccentricity: 0.0005,
    inclinationDeg: 51.6,
    argPerigeeDeg: 0,
    initialRaanDeg: 20,
    initialMeanAnomalyDeg: 35,
    periodMin: 92.9,
    fovHalfAngleDeg: 52,
    color: '#38bdf8',
  },
  {
    id: 'hubble',
    nameVi: 'Kính viễn vọng Hubble (HST)',
    nameEn: 'Hubble Space Telescope (HST)',
    altitudeKm: 540,
    semiMajorKm: 6918,
    eccentricity: 0.0003,
    inclinationDeg: 28.5,
    argPerigeeDeg: 45,
    initialRaanDeg: 110,
    initialMeanAnomalyDeg: 140,
    periodMin: 95.4,
    fovHalfAngleDeg: 48,
    color: '#a78bfa',
  },
  {
    id: 'sso',
    nameVi: 'Quỹ đạo Đồng bộ Mặt Trời (SSO)',
    nameEn: 'Sun-Synchronous Orbit (SSO)',
    altitudeKm: 705,
    semiMajorKm: 7083,
    eccentricity: 0.001,
    inclinationDeg: 97.9,
    argPerigeeDeg: 90,
    initialRaanDeg: 195,
    initialMeanAnomalyDeg: 220,
    periodMin: 98.9,
    fovHalfAngleDeg: 42,
    color: '#34d399',
  },
  {
    id: 'molniya',
    nameVi: 'Quỹ đạo Molniya (HEO e=0.72)',
    nameEn: 'Molniya HEO Orbit (e=0.72)',
    altitudeKm: 20200,
    semiMajorKm: 26560,
    eccentricity: 0.72,
    inclinationDeg: 63.4,
    argPerigeeDeg: 270, // Apogee dwells over Northern Hemisphere
    initialRaanDeg: 280,
    initialMeanAnomalyDeg: 145,
    periodMin: 718,
    fovHalfAngleDeg: 22,
    color: '#fb923c',
  },
  {
    id: 'geo',
    nameVi: 'Quỹ đạo Địa tĩnh (GEO)',
    nameEn: 'Geostationary Orbit (GEO)',
    altitudeKm: 35786,
    semiMajorKm: 42164,
    eccentricity: 0.0001,
    inclinationDeg: 0.0,
    argPerigeeDeg: 0,
    initialRaanDeg: 0,
    initialMeanAnomalyDeg: 60,
    periodMin: 1436.1,
    fovHalfAngleDeg: 8.7,
    color: '#facc15',
  },
];

const EARTH_RADIUS_KM = 6378.137;
const EARTH_MU_KM3_S2 = 398600.4418;
const EARTH_J2 = 1.08262668e-3;
const EARTH_SIDEREAL_ROT_RAD_PER_SEC = (2 * Math.PI) / 86164.0905;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const ORBIT_SEGMENTS = 96;
const GROUND_TRACK_SAMPLES = 96;

function solveEccentricAnomaly(meanAnomalyRad: number, ecc: number): number {
  const safeM = Number.isFinite(meanAnomalyRad) ? meanAnomalyRad : 0;
  const safeEcc = Number.isFinite(ecc) ? Math.max(0, Math.min(0.95, ecc)) : 0;
  let eAnomaly = safeM;
  for (let iter = 0; iter < 5; iter++) {
    const f = eAnomaly - safeEcc * Math.sin(eAnomaly) - safeM;
    const fp = 1 - safeEcc * Math.cos(eAnomaly);
    eAnomaly -= f / Math.max(1e-6, fp);
  }
  return eAnomaly;
}

function mapAltitudeKmToVisualRadius(altitudeKm: number, earthRadius: number): number {
  const safeEarthR = Number.isFinite(earthRadius) && earthRadius > 0 ? earthRadius : 2.5;
  const safeAlt = Number.isFinite(altitudeKm) ? Math.max(120, altitudeKm) : 120;
  const norm = Math.log1p(safeAlt / 500) / Math.log1p(40000 / 500);
  return safeEarthR * (1.14 + 1.82 * norm);
}

/**
 * Computes J2 secular nodal precession rate dOmega/dt in degrees per day:
 *   dOmega/dt = -1.5 * J2 * (R_E / p)^2 * n * cos(i)
 */
export function computeJ2NodalPrecessionRateDegPerDay(
  semiMajorKm: number,
  eccentricity: number,
  inclinationDeg: number
): number {
  const safeSemiMajorKm = Number.isFinite(semiMajorKm) ? semiMajorKm : EARTH_RADIUS_KM + 400;
  const safeEcc = Number.isFinite(eccentricity) ? eccentricity : 0;
  const safeIncDeg = Number.isFinite(inclinationDeg) ? inclinationDeg : 0;
  const a = Math.max(EARTH_RADIUS_KM + 100, safeSemiMajorKm);
  const e = Math.max(0, Math.min(0.95, safeEcc));
  const p = a * (1 - e * e);
  const nRadPerSec = Math.sqrt(EARTH_MU_KM3_S2 / (a * a * a));
  const incRad = safeIncDeg * DEG_TO_RAD;
  const dOmegaRadPerSec =
    -1.5 * EARTH_J2 * Math.pow(EARTH_RADIUS_KM / p, 2) * nRadPerSec * Math.cos(incRad);
  return dOmegaRadPerSec * RAD_TO_DEG * 86400;
}

export interface SatelliteOrbitalState {
  shellId: EarthOrbitShellId;
  position: [number, number, number];
  subSatelliteLatDeg: number;
  subSatelliteLonDeg: number;
  subSatellitePosition: [number, number, number];
  altitudeKm: number;
  j2PrecessionDegPerDay: number;
  raanDeg: number;
  trueAnomalyDeg: number;
  footprintRadiusDeg: number;
}

interface SatelliteKinematicsScratch {
  j2DegPerDay: number;
  raanDeg: number;
  raanRad: number;
  nuRad: number;
  altitudeKm: number;
  subLatRad: number;
  subLonRad: number;
}

const _kinematicsScratch: SatelliteKinematicsScratch = {
  j2DegPerDay: 0,
  raanDeg: 0,
  raanRad: 0,
  nuRad: 0,
  altitudeKm: 0,
  subLatRad: 0,
  subLonRad: 0,
};
interface Vec3Writable {
  x: number;
  y: number;
  z: number;
  set(x: number, y: number, z: number): unknown;
}

const _satPosScratch: Vec3Writable = {
  x: 0,
  y: 0,
  z: 0,
  set(nx: number, ny: number, nz: number) {
    this.x = nx;
    this.y = ny;
    this.z = nz;
    return this;
  },
};
const _subPosScratch: Vec3Writable = {
  x: 0,
  y: 0,
  z: 0,
  set(nx: number, ny: number, nz: number) {
    this.x = nx;
    this.y = ny;
    this.z = nz;
    return this;
  },
};

function computeSatelliteKinematics(
  shell: EarthOrbitShellSpec,
  elapsedSec: number,
  earthRadius: number,
  outSatPos: Vec3Writable,
  outSubPos: Vec3Writable,
  outMeta?: SatelliteKinematicsScratch
): number {
  const safeElapsedSec = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const safeEarthRadius = Number.isFinite(earthRadius) && earthRadius > 0 ? earthRadius : 2.5;
  const j2DegPerDay = computeJ2NodalPrecessionRateDegPerDay(
    shell.semiMajorKm,
    shell.eccentricity,
    shell.inclinationDeg
  );

  const periodSec = shell.periodMin * 60;
  const meanMotion = (2 * Math.PI) / periodSec;
  const M =
    (((shell.initialMeanAnomalyDeg * DEG_TO_RAD + meanMotion * safeElapsedSec) % (2 * Math.PI)) +
      2 * Math.PI) %
    (2 * Math.PI);
  const E = solveEccentricAnomaly(M, shell.eccentricity);

  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const e = shell.eccentricity;
  const nu = Math.atan2(Math.sqrt(1 - e * e) * sinE, cosE - e);

  const rKm = shell.semiMajorKm * (1 - e * cosE);
  const altitudeKm = Math.max(120, rKm - EARTH_RADIUS_KM);
  const rVis = mapAltitudeKmToVisualRadius(altitudeKm, safeEarthRadius);

  const raanDeg = (((shell.initialRaanDeg + j2DegPerDay * (safeElapsedSec / 86400)) % 360) + 360) % 360;
  const raanRad = raanDeg * DEG_TO_RAD;
  const argLat = shell.argPerigeeDeg * DEG_TO_RAD + nu;
  const incRad = shell.inclinationDeg * DEG_TO_RAD;

  const cosO = Math.cos(raanRad);
  const sinO = Math.sin(raanRad);
  const cosU = Math.cos(argLat);
  const sinU = Math.sin(argLat);
  const cosI = Math.cos(incRad);
  const sinI = Math.sin(incRad);

  const xEci = rVis * (cosO * cosU - sinO * sinU * cosI);
  const yEci = rVis * (sinO * cosU + cosO * sinU * cosI);
  const zEci = rVis * (sinU * sinI);
  outSatPos.set(xEci, zEci, -yEci);

  const gmstRad = EARTH_SIDEREAL_ROT_RAD_PER_SEC * safeElapsedSec;
  const subLatRad = Math.asin(Math.max(-1, Math.min(1, zEci / Math.max(1e-6, rVis))));
  const eciLonRad = Math.atan2(yEci, xEci);
  const subLonRad = eciLonRad - gmstRad;

  const subR = safeEarthRadius * 1.018;
  const cosSubLat = Math.cos(subLatRad);
  outSubPos.set(
    subR * cosSubLat * Math.cos(subLonRad),
    subR * Math.sin(subLatRad),
    -subR * cosSubLat * Math.sin(subLonRad)
  );

  if (outMeta) {
    outMeta.j2DegPerDay = j2DegPerDay;
    outMeta.raanDeg = raanDeg;
    outMeta.raanRad = raanRad;
    outMeta.nuRad = nu;
    outMeta.altitudeKm = altitudeKm;
    outMeta.subLatRad = subLatRad;
    outMeta.subLonRad = subLonRad;
  }

  return raanRad;
}

function writeSubSatellitePointToArray(
  shell: EarthOrbitShellSpec,
  elapsedSec: number,
  earthRadius: number,
  arr: Float32Array,
  offset: number
): void {
  const safeElapsedSec = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const safeEarthRadius = Number.isFinite(earthRadius) && earthRadius > 0 ? earthRadius : 2.5;
  const j2DegPerDay = computeJ2NodalPrecessionRateDegPerDay(
    shell.semiMajorKm,
    shell.eccentricity,
    shell.inclinationDeg
  );

  const periodSec = shell.periodMin * 60;
  const meanMotion = (2 * Math.PI) / periodSec;
  const M =
    (((shell.initialMeanAnomalyDeg * DEG_TO_RAD + meanMotion * safeElapsedSec) % (2 * Math.PI)) +
      2 * Math.PI) %
    (2 * Math.PI);
  const E = solveEccentricAnomaly(M, shell.eccentricity);

  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const e = shell.eccentricity;
  const nu = Math.atan2(Math.sqrt(1 - e * e) * sinE, cosE - e);

  const raanDeg = (((shell.initialRaanDeg + j2DegPerDay * (safeElapsedSec / 86400)) % 360) + 360) % 360;
  const raanRad = raanDeg * DEG_TO_RAD;
  const argLat = shell.argPerigeeDeg * DEG_TO_RAD + nu;
  const incRad = shell.inclinationDeg * DEG_TO_RAD;

  const cosO = Math.cos(raanRad);
  const sinO = Math.sin(raanRad);
  const cosU = Math.cos(argLat);
  const sinU = Math.sin(argLat);
  const cosI = Math.cos(incRad);
  const sinI = Math.sin(incRad);

  const ux = cosO * cosU - sinO * sinU * cosI;
  const uy = sinO * cosU + cosO * sinU * cosI;
  const uz = sinU * sinI;

  const gmstRad = EARTH_SIDEREAL_ROT_RAD_PER_SEC * safeElapsedSec;
  const subLatRad = Math.asin(Math.max(-1, Math.min(1, uz)));
  const subLonRad = Math.atan2(uy, ux) - gmstRad;

  const subR = safeEarthRadius * 1.018;
  const cosSubLat = Math.cos(subLatRad);
  arr[offset] = subR * cosSubLat * Math.cos(subLonRad);
  arr[offset + 1] = subR * Math.sin(subLatRad);
  arr[offset + 2] = -subR * cosSubLat * Math.sin(subLonRad);
}

function writeOrbitPointToArray(
  shell: EarthOrbitShellSpec,
  trueAnomalyRad: number,
  raanRad: number,
  earthRadius: number,
  arr: Float32Array,
  offset: number
): void {
  const e = shell.eccentricity;
  const pKm = shell.semiMajorKm * (1 - e * e);
  const rKm = pKm / (1 + e * Math.cos(trueAnomalyRad));
  const rVis = mapAltitudeKmToVisualRadius(rKm - EARTH_RADIUS_KM, earthRadius);

  const argLat = shell.argPerigeeDeg * DEG_TO_RAD + trueAnomalyRad;
  const incRad = shell.inclinationDeg * DEG_TO_RAD;

  const cosO = Math.cos(raanRad);
  const sinO = Math.sin(raanRad);
  const cosU = Math.cos(argLat);
  const sinU = Math.sin(argLat);
  const cosI = Math.cos(incRad);
  const sinI = Math.sin(incRad);

  // ECI (x_eq, y_eq, z_north) -> Three.js (X=x_eq, Y=z_north, Z=-y_eq)
  const xEci = rVis * (cosO * cosU - sinO * sinU * cosI);
  const yEci = rVis * (sinO * cosU + cosO * sinU * cosI);
  const zEci = rVis * (sinU * sinI);

  arr[offset] = xEci;
  arr[offset + 1] = zEci;
  arr[offset + 2] = -yEci;
}

/**
 * Pure deterministic orbital mechanics state for any of the 5 Earth orbital shells.
 */
export function computeSatelliteOrbitalState(
  shellId: EarthOrbitShellId,
  elapsedSec: number,
  earthRadius: number = 2.5
): SatelliteOrbitalState {
  const shell = EARTH_ORBIT_SHELLS.find((s) => s.id === shellId) ?? EARTH_ORBIT_SHELLS[0];
  computeSatelliteKinematics(
    shell,
    elapsedSec,
    earthRadius,
    _satPosScratch,
    _subPosScratch,
    _kinematicsScratch
  );

  // Horizon / sensor coverage angular radius on Earth's surface
  const horizonAngRad = Math.acos(
    Math.min(1, EARTH_RADIUS_KM / (EARTH_RADIUS_KM + _kinematicsScratch.altitudeKm))
  );
  const footprintRadiusDeg = Math.min(
    horizonAngRad * RAD_TO_DEG,
    shell.fovHalfAngleDeg * (_kinematicsScratch.altitudeKm / EARTH_RADIUS_KM + 0.5)
  );

  return {
    shellId: shell.id,
    position: [_satPosScratch.x, _satPosScratch.y, _satPosScratch.z],
    subSatelliteLatDeg: Number((_kinematicsScratch.subLatRad * RAD_TO_DEG).toFixed(2)),
    subSatelliteLonDeg: Number(
      (((((_kinematicsScratch.subLonRad * RAD_TO_DEG + 180) % 360) + 360) % 360) - 180).toFixed(2)
    ),
    subSatellitePosition: [_subPosScratch.x, _subPosScratch.y, _subPosScratch.z],
    altitudeKm: Number(_kinematicsScratch.altitudeKm.toFixed(1)),
    j2PrecessionDegPerDay: Number(_kinematicsScratch.j2DegPerDay.toFixed(4)),
    raanDeg: Number(_kinematicsScratch.raanDeg.toFixed(2)),
    trueAnomalyDeg: Number((((_kinematicsScratch.nuRad * RAD_TO_DEG) % 360) + 360) % 360),
    footprintRadiusDeg: Number(footprintRadiusDeg.toFixed(1)),
  };
}

export interface EarthOrbitalPassLayerProps {
  visible?: boolean;
  shellFilter?: EarthOrbitShellFilter;
  earthRadius?: number;
  elapsedTime?: number;
}

export const EarthOrbitalPassLayer: React.FC<EarthOrbitalPassLayerProps> = ({
  visible = true,
  shellFilter = 'all',
  earthRadius = 2.5,
  elapsedTime,
}) => {
  const activeShells = useMemo(() => {
    if (shellFilter === 'all') return EARTH_ORBIT_SHELLS;
    return EARTH_ORBIT_SHELLS.filter((s) => s.id === shellFilter);
  }, [shellFilter]);

  const satGroupRefs = useRef<Record<string, THREE.Group | null>>({});
  const coneMeshRefs = useRef<Record<string, THREE.Mesh | null>>({});
  const lastTrackRebuildMsRef = useRef(-Infinity);
  const lastFilterRef = useRef<EarthOrbitShellFilter>(shellFilter);

  // Pre-allocated scratch objects for zero-allocation useFrame (INV3)
  const scratchSatPos = useMemo(() => new THREE.Vector3(), []);
  const scratchSubPos = useMemo(() => new THREE.Vector3(), []);
  const scratchDir = useMemo(() => new THREE.Vector3(), []);
  const scratchUp = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const scratchQuat = useMemo(() => new THREE.Quaternion(), []);
  const scratchMid = useMemo(() => new THREE.Vector3(), []);

  const gpu = useMemo(() => {
    const satGeo = new THREE.OctahedronGeometry(earthRadius * 0.055, 0);
    // Unit cone with apex at +0.5 and base at -0.5; scaled per-shell to reach Earth surface
    const coneGeo = new THREE.ConeGeometry(1, 1, 16, 1, true);

    const perShell = EARTH_ORBIT_SHELLS.map((shell) => {
      const orbitGeo = new THREE.BufferGeometry();
      const orbitArr = new Float32Array((ORBIT_SEGMENTS + 1) * 3);
      for (let i = 0; i <= ORBIT_SEGMENTS; i++) {
        const nu = (i / ORBIT_SEGMENTS) * Math.PI * 2;
        writeOrbitPointToArray(
          shell,
          nu,
          shell.initialRaanDeg * DEG_TO_RAD,
          earthRadius,
          orbitArr,
          i * 3
        );
      }
      orbitGeo.setAttribute('position', new THREE.BufferAttribute(orbitArr, 3));

      const orbitMat = new THREE.LineBasicMaterial({
        color: shell.color,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });

      const trackGeo = new THREE.BufferGeometry();
      const trackArr = new Float32Array(GROUND_TRACK_SAMPLES * 3);
      trackGeo.setAttribute('position', new THREE.BufferAttribute(trackArr, 3));
      const trackMat = new THREE.LineBasicMaterial({
        color: shell.color,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });

      const satMat = new THREE.MeshBasicMaterial({ color: shell.color });
      const coneMat = new THREE.MeshBasicMaterial({
        color: shell.color,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const orbitLineObj = new THREE.Line(orbitGeo, orbitMat);
      orbitLineObj.raycast = NOOP_RAYCAST;
      const trackLineObj = new THREE.Line(trackGeo, trackMat);
      trackLineObj.raycast = NOOP_RAYCAST;

      return {
        shell,
        orbitGeo,
        orbitMat,
        orbitLineObj,
        trackGeo,
        trackMat,
        trackLineObj,
        satMat,
        coneMat,
      };
    });

    return { satGeo, coneGeo, perShell };
  }, [earthRadius]);

  // Populate initial positions + ground tracks synchronously and whenever elapsedTime prop changes
  useEffect(() => {
    if (!visible) return;
    const rawT = elapsedTime ?? 0;
    const tSec = Number.isFinite(rawT) ? rawT : 0;
    const safeEarthR = Number.isFinite(earthRadius) && earthRadius > 0 ? earthRadius : 2.5;
    for (const entry of gpu.perShell) {
      computeSatelliteKinematics(entry.shell, tSec, safeEarthR, scratchSatPos, scratchSubPos);
      const trackAttr = entry.trackGeo.attributes.position as THREE.BufferAttribute;
      const trackArr = trackAttr.array as Float32Array;
      const spanSec = entry.shell.periodMin * 60;
      for (let i = 0; i < GROUND_TRACK_SAMPLES; i++) {
        const sampleT = tSec - spanSec * 0.5 + (i / (GROUND_TRACK_SAMPLES - 1)) * spanSec;
        writeSubSatellitePointToArray(entry.shell, sampleT, safeEarthR, trackArr, i * 3);
      }
      trackAttr.needsUpdate = true;

      const satGroup = satGroupRefs.current[entry.shell.id];
      if (satGroup?.position && typeof satGroup.position.copy === 'function') {
        satGroup.position.copy(scratchSatPos);
      }
    }
    lastTrackRebuildMsRef.current = -Infinity;
  }, [visible, gpu, earthRadius, elapsedTime, scratchSatPos, scratchSubPos]);

  useEffect(() => {
    return () => {
      gpu.satGeo.dispose();
      gpu.coneGeo.dispose();
      for (const entry of gpu.perShell) {
        entry.orbitGeo.dispose();
        entry.orbitMat.dispose();
        entry.trackGeo.dispose();
        entry.trackMat.dispose();
        entry.satMat.dispose();
        entry.coneMat.dispose();
      }
    };
  }, [gpu]);

  useFrame((state) => {
    if (!visible) return;
    // Scale elapsed clock so orbital motion & J2 ground track precession are smoothly observable
    const rawSimSec = elapsedTime ?? state.clock.elapsedTime * 240;
    const simSec = Number.isFinite(rawSimSec) ? rawSimSec : 0;
    const safeEarthR = Number.isFinite(earthRadius) && earthRadius > 0 ? earthRadius : 2.5;
    const nowMs = Number.isFinite(state.clock.elapsedTime) ? state.clock.elapsedTime * 1000 : 0;
    const shouldRebuildTracks =
      nowMs < lastTrackRebuildMsRef.current ||
      nowMs - lastTrackRebuildMsRef.current >= 100 ||
      lastFilterRef.current !== shellFilter;

    for (let sIdx = 0; sIdx < gpu.perShell.length; sIdx++) {
      const entry = gpu.perShell[sIdx];
      if (shellFilter !== 'all' && entry.shell.id !== shellFilter) continue;

      const raanRad = computeSatelliteKinematics(
        entry.shell,
        simSec,
        safeEarthR,
        scratchSatPos,
        scratchSubPos
      );

      if (shouldRebuildTracks) {
        // Update precessing orbit ring in-place (zero allocation, <= 10 Hz)
        const orbitAttr = entry.orbitGeo.attributes.position as THREE.BufferAttribute;
        const orbitArr = orbitAttr.array as Float32Array;
        for (let i = 0; i <= ORBIT_SEGMENTS; i++) {
          const nu = (i / ORBIT_SEGMENTS) * Math.PI * 2;
          writeOrbitPointToArray(entry.shell, nu, raanRad, safeEarthR, orbitArr, i * 3);
        }
        orbitAttr.needsUpdate = true;

        // Update sub-satellite J2 ground track in-place (zero allocation, <= 10 Hz)
        const trackAttr = entry.trackGeo.attributes.position as THREE.BufferAttribute;
        const trackArr = trackAttr.array as Float32Array;
        const spanSec = entry.shell.periodMin * 60;
        for (let i = 0; i < GROUND_TRACK_SAMPLES; i++) {
          const sampleT = simSec - spanSec * 0.5 + (i / (GROUND_TRACK_SAMPLES - 1)) * spanSec;
          writeSubSatellitePointToArray(entry.shell, sampleT, safeEarthR, trackArr, i * 3);
        }
        trackAttr.needsUpdate = true;
      }

      const satGroup = satGroupRefs.current[entry.shell.id];
      if (satGroup?.position && typeof satGroup.position.copy === 'function') {
        satGroup.position.copy(scratchSatPos);
      }

      const coneMesh = coneMeshRefs.current[entry.shell.id];
      if (coneMesh?.position && coneMesh?.quaternion && coneMesh?.scale) {
        scratchDir.subVectors(scratchSatPos, scratchSubPos);
        const height = Math.max(0.1, scratchDir.length());
        scratchDir.normalize();
        scratchMid.addVectors(scratchSatPos, scratchSubPos).multiplyScalar(0.5);
        scratchQuat.setFromUnitVectors(scratchUp, scratchDir);
        coneMesh.position.copy(scratchMid);
        coneMesh.quaternion.copy(scratchQuat);
        const coneRadius = Math.min(
          safeEarthR * 0.65,
          height * Math.tan(entry.shell.fovHalfAngleDeg * DEG_TO_RAD) * 0.45
        );
        coneMesh.scale.set(coneRadius, height, coneRadius);
      }
    }

    if (shouldRebuildTracks) {
      lastTrackRebuildMsRef.current = nowMs;
      lastFilterRef.current = shellFilter;
    }
  });

  if (!visible) return null;

  return (
    <group name="earth-orbital-pass-layer">
      {gpu.perShell
        .filter((entry) => activeShells.some((s) => s.id === entry.shell.id))
        .map((entry) => (
          <group
            key={entry.shell.id}
            data-shell-id={entry.shell.id}
            name={`orbit-shell-${entry.shell.id}`}
          >
            <primitive object={entry.orbitLineObj} />
            <primitive object={entry.trackLineObj} />
            <group
              ref={(el) => {
                satGroupRefs.current[entry.shell.id] = el;
              }}
            >
              <mesh geometry={gpu.satGeo} material={entry.satMat} raycast={NOOP_RAYCAST} />
            </group>
            <mesh
              ref={(el) => {
                coneMeshRefs.current[entry.shell.id] = el;
              }}
              geometry={gpu.coneGeo}
              material={entry.coneMat}
              raycast={NOOP_RAYCAST}
            />
          </group>
        ))}
    </group>
  );
};

export default EarthOrbitalPassLayer;
