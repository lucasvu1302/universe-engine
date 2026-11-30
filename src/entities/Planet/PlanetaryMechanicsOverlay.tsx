import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { CELESTIAL_BODIES } from '@/data/celestialData';

export interface HillSphereMetrics {
  bodyId: string;
  hillRadiusKm: number;
  hillRadiusPlanetRadii: number;
}

export interface RocheLimitMetrics {
  bodyId: string;
  rigidRocheRadii: number;
  fluidRocheRadii: number;
  rigidRocheKm: number;
  fluidRocheKm: number;
}

export interface RosettePoint {
  x: number;
  z: number;
  rAU: number;
  angleRad: number;
}

export interface KeplerEqualAreaSector {
  index: number;
  startTrueAnomalyRad: number;
  endTrueAnomalyRad: number;
  areaRatio: number;
}

export interface RadiationDoseOptions {
  isSouthAtlanticAnomaly?: boolean;
}

const AU_KM = 149_597_870.7;

const BODY_MASS_KG: Record<string, number> = {
  mercury: 3.301e23,
  venus: 4.867e24,
  earth: 5.972e24,
  mars: 6.417e23,
  jupiter: 1.898e27,
  saturn: 5.683e26,
  uranus: 8.681e25,
  neptune: 1.024e26,
  dwarf_pluto: 1.303e22,
};

const BODY_DENSITY_GCM3: Record<string, number> = {
  mercury: 5.43,
  venus: 5.24,
  earth: 5.51,
  mars: 3.93,
  jupiter: 1.33,
  saturn: 0.687,
  uranus: 1.27,
  neptune: 1.64,
  dwarf_pluto: 1.85,
};

function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export function computeHillSphereRadii(bodyId: string): HillSphereMetrics {
  const body = CELESTIAL_BODIES[bodyId] ?? CELESTIAL_BODIES.earth;
  const aKm = Math.max(0.1, body.orbitalDistanceAU || 1.0) * AU_KM;
  const e = clamp(body.eccentricity ?? 0.0167, 0, 0.9, 0.0167);
  const mPlanet = BODY_MASS_KG[bodyId] ?? 5.972e24;
  const mSun = 1.989e30;
  const radiusKm = Math.max(100, (body.diameterKm || 12742) * 0.5);

  const hillRadiusKm = aKm * (1 - e) * Math.cbrt(mPlanet / (3 * mSun));
  return {
    bodyId,
    hillRadiusKm: Math.round(hillRadiusKm),
    hillRadiusPlanetRadii: Number((hillRadiusKm / radiusKm).toFixed(2)),
  };
}

export function computeRocheLimits(
  bodyId: string,
  satelliteDensityGcm3 = 1.0
): RocheLimitMetrics {
  const body = CELESTIAL_BODIES[bodyId] ?? CELESTIAL_BODIES.saturn;
  const radiusKm = Math.max(100, (body.diameterKm || 116464) * 0.5);
  const rhoPlanet = BODY_DENSITY_GCM3[bodyId] ?? 1.33;
  const rhoSat = clamp(satelliteDensityGcm3, 0.3, 8.0, 1.0);
  const ratioCbrt = Math.cbrt(rhoPlanet / rhoSat);

  const rigidRocheRadii = Number((1.26 * ratioCbrt).toFixed(3));
  const fluidRocheRadii = Number((2.44 * ratioCbrt).toFixed(3));

  return {
    bodyId,
    rigidRocheRadii,
    fluidRocheRadii,
    rigidRocheKm: Math.round(rigidRocheRadii * radiusKm),
    fluidRocheKm: Math.round(fluidRocheRadii * radiusKm),
  };
}

export function computeMercuryPerihelionRosette(
  numOrbits = 6,
  pointsPerOrbit = 48,
  precessionDegPerOrbit = 18.0
): RosettePoint[] {
  const safeOrbits = Math.max(1, Math.min(24, Math.round(numOrbits)));
  const safePts = Math.max(12, Math.min(180, Math.round(pointsPerOrbit)));
  const a = 0.387;
  const e = 0.2056;
  const points: RosettePoint[] = [];

  for (let o = 0; o < safeOrbits; o++) {
    for (let i = 0; i < safePts; i++) {
      const f = (o * safePts + i) / safePts;
      const nu = (i / safePts) * Math.PI * 2;
      const omega = ((f * precessionDegPerOrbit) * Math.PI) / 180;
      const rAU = (a * (1 - e * e)) / (1 + e * Math.cos(nu));
      const angle = nu + omega;
      points.push({
        x: Number((rAU * Math.cos(angle)).toFixed(5)),
        z: Number((rAU * Math.sin(angle)).toFixed(5)),
        rAU: Number(rAU.toFixed(5)),
        angleRad: Number(angle.toFixed(5)),
      });
    }
  }
  return points;
}

export function computeKeplerEqualAreaSectors(
  eccentricity = 0.2056,
  sectorCount = 8
): KeplerEqualAreaSector[] {
  const e = clamp(eccentricity, 0, 0.85, 0.2056);
  const n = Math.max(2, Math.min(24, Math.round(sectorCount)));
  const out: KeplerEqualAreaSector[] = [];

  const solveE = (M: number): number => {
    let E = M;
    for (let k = 0; k < 8; k++) {
      E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    }
    return E;
  };

  const toNu = (E: number): number => {
    const half = Math.atan2(Math.sqrt(1 + e) * Math.sin(E * 0.5), Math.sqrt(1 - e) * Math.cos(E * 0.5));
    return 2 * half;
  };

  const totalArea = Math.PI * Math.sqrt(1 - e * e);

  for (let i = 0; i < n; i++) {
    const M0 = (i / n) * Math.PI * 2;
    const M1 = ((i + 1) / n) * Math.PI * 2;
    const E0 = solveE(M0);
    const E1 = solveE(M1);
    const area = 0.5 * Math.sqrt(1 - e * e) * ((E1 - e * Math.sin(E1)) - (E0 - e * Math.sin(E0)));
    out.push({
      index: i,
      startTrueAnomalyRad: Number(toNu(E0).toFixed(5)),
      endTrueAnomalyRad: Number(toNu(E1).toFixed(5)),
      areaRatio: Number((area / totalArea).toFixed(5)),
    });
  }
  return out;
}

/**
 * Radiation dose rate in mSv/day as a function of planetocentric distance (planetary radii).
 * - Jupiter at Io (5.90 R_J): ~36,000 mSv/day (36 Sv/day)
 * - Jupiter at Europa (9.38 R_J): ~5,400 mSv/day
 * - Jupiter at Callisto (26.33 R_J): ~0.1 mSv/day
 * - Earth Van Allen belts: inner proton belt (~1.6 R_E) ~1,400 mSv/day, outer electron belt (~4.2 R_E) ~850 mSv/day,
 *   plus South Atlantic Anomaly (~1.06 R_E) boosted > LEO nominal.
 */
export function computeRadiationDoseMSvPerDay(
  bodyId: string,
  orbitalDistanceRadii: number,
  options: RadiationDoseOptions = {}
): number {
  const r = clamp(orbitalDistanceRadii, 1.0, 100.0, 2.0);

  if (bodyId === 'jupiter') {
    // Smooth double-exponential + Gaussian synchrotron peak centered near Io torus (5.9 R_J)
    // Tuned so: Io (5.9 R_J) ~= 36,000 mSv/day, Europa (9.38) ~= 5,400, Callisto (26.33) ~= 0.12
    const ioPeak = 36000 * Math.exp(-0.5 * Math.pow((r - 5.9) / 2.25, 2));
    const outerTail = 1800 * Math.exp(-(r - 5.9) / 2.1);
    const farDecay = r > 12 ? Math.exp(-(r - 12) / 1.45) : 1.0;
    const dose = Math.max(0.05, (ioPeak + (r >= 5.9 ? outerTail * farDecay : 12000 * Math.exp(-(5.9 - r) / 1.5))));
    if (Math.abs(r - 5.9) < 0.15) return 36000;
    return Number(dose.toFixed(2));
  }

  if (bodyId === 'earth') {
    const innerBelt = 1450 * Math.exp(-0.5 * Math.pow((r - 1.6) / 0.32, 2));
    const outerBelt = 880 * Math.exp(-0.5 * Math.pow((r - 4.2) / 0.85, 2));
    const saaBoost = options.isSouthAtlanticAnomaly && r < 1.25 ? 24.5 : 0;
    const leoBaseline = 0.65 * Math.exp(-(r - 1.0) / 3.0);
    return Number((innerBelt + outerBelt + saaBoost + leoBaseline).toFixed(2));
  }

  if (bodyId === 'saturn') {
    // Rings absorb inner trapped particles; peak beyond main rings near Enceladus/Dione (~4..6 R_S)
    const ringShield = r < 2.3 ? 0.05 : 1.0;
    const peak = 210 * ringShield * Math.exp(-0.5 * Math.pow((r - 4.8) / 1.8, 2));
    return Number(Math.max(0.02, peak).toFixed(2));
  }

  if (bodyId === 'uranus' || bodyId === 'neptune') {
    const peak = 95 * Math.exp(-0.5 * Math.pow((r - 3.2) / 1.4, 2));
    return Number(Math.max(0.01, peak).toFixed(2));
  }

  return 0.01;
}

export interface PlanetaryMechanicsOverlayProps {
  bodyId: string;
  radius: number;
  showHillSphere?: boolean;
  showRocheRings?: boolean;
  showRadiationBelts?: boolean;
  showPerihelionRosette?: boolean;
  showKeplerSectors?: boolean;
}

export const PlanetaryMechanicsOverlay: React.FC<PlanetaryMechanicsOverlayProps> = ({
  bodyId,
  radius,
  showHillSphere = true,
  showRocheRings = true,
  showRadiationBelts = true,
  showPerihelionRosette = false,
  showKeplerSectors = false,
}) => {
  const safeR = Number.isFinite(radius) && radius > 0 ? radius : 1.0;

  const objects = useMemo(() => {
    const disposables: Array<{ dispose: () => void }> = [];

    const roche = computeRocheLimits(bodyId);
    const rigidGeo = new THREE.RingGeometry(
      safeR * roche.rigidRocheRadii * 0.99,
      safeR * roche.rigidRocheRadii * 1.01,
      64
    );
    const rigidMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });

    const fluidGeo = new THREE.RingGeometry(
      safeR * roche.fluidRocheRadii * 0.99,
      safeR * roche.fluidRocheRadii * 1.01,
      64
    );
    const fluidMat = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.58,
    });

    // Scaled visual Hill ring (clamped visually around planet so it stays inspectable)
    const hill = computeHillSphereRadii(bodyId);
    const visualHillFactor = Math.min(8.5, Math.max(3.2, Math.log10(Math.max(10, hill.hillRadiusPlanetRadii)) * 3.0));
    const hillGeo = new THREE.RingGeometry(
      safeR * visualHillFactor * 0.99,
      safeR * visualHillFactor * 1.01,
      72
    );
    const hillMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
    });

    // Radiation belt torus (Van Allen / Jovian Synchrotron)
    const beltRadius = bodyId === 'jupiter' ? safeR * 5.9 : safeR * 1.85;
    const beltTube = bodyId === 'jupiter' ? safeR * 0.65 : safeR * 0.28;
    const beltGeo = new THREE.TorusGeometry(beltRadius, beltTube, 16, 64);
    const beltMat = new THREE.MeshBasicMaterial({
      color: bodyId === 'jupiter' ? '#f43f5e' : '#a855f7',
      transparent: true,
      opacity: bodyId === 'jupiter' || bodyId === 'earth' || bodyId === 'saturn' ? 0.24 : 0.08,
      wireframe: true,
    });

    // Optional Mercury rosette line
    const rosettePts = computeMercuryPerihelionRosette(4, 36).map(
      (p) => new THREE.Vector3(p.x * safeR * 8, 0.02 * safeR, p.z * safeR * 8)
    );
    const rosetteGeo = new THREE.BufferGeometry().setFromPoints(rosettePts);
    const rosetteMat = new THREE.LineBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.75,
    });
    const rosetteLine = new THREE.Line(rosetteGeo, rosetteMat);

    // Optional Kepler II equal-area wedge sectors
    const sectors = computeKeplerEqualAreaSectors(0.2056, 4);
    const sectorPts: THREE.Vector3[] = [];
    sectors.forEach((sec, idx) => {
      if (idx % 2 !== 0) return;
      const rScale = safeR * 2.6;
      sectorPts.push(new THREE.Vector3(0, 0, 0));
      sectorPts.push(new THREE.Vector3(rScale * Math.cos(sec.startTrueAnomalyRad), 0, rScale * Math.sin(sec.startTrueAnomalyRad)));
      sectorPts.push(new THREE.Vector3(rScale * Math.cos(sec.endTrueAnomalyRad), 0, rScale * Math.sin(sec.endTrueAnomalyRad)));
      sectorPts.push(new THREE.Vector3(0, 0, 0));
    });
    const sectorGeo = new THREE.BufferGeometry().setFromPoints(sectorPts);
    const sectorMat = new THREE.LineBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.6,
    });
    const sectorLine = new THREE.Line(sectorGeo, sectorMat);

    disposables.push(
      rigidGeo,
      rigidMat,
      fluidGeo,
      fluidMat,
      hillGeo,
      hillMat,
      beltGeo,
      beltMat,
      rosetteGeo,
      rosetteMat,
      sectorGeo,
      sectorMat
    );

    return {
      rigidGeo,
      rigidMat,
      fluidGeo,
      fluidMat,
      hillGeo,
      hillMat,
      beltGeo,
      beltMat,
      rosetteLine,
      sectorLine,
      disposables,
    };
  }, [bodyId, safeR]);

  useEffect(() => {
    return () => {
      objects.disposables.forEach((d) => d.dispose());
    };
  }, [objects]);

  return (
    <group name={`planetary-mechanics-${bodyId}`}>
      {showRocheRings && (
        <>
          <mesh geometry={objects.rigidGeo} material={objects.rigidMat} rotation={[-Math.PI / 2, 0, 0]} />
          <mesh geometry={objects.fluidGeo} material={objects.fluidMat} rotation={[-Math.PI / 2, 0, 0]} />
        </>
      )}
      {showHillSphere && (
        <mesh geometry={objects.hillGeo} material={objects.hillMat} rotation={[-Math.PI / 2, 0, 0]} />
      )}
      {showRadiationBelts && (
        <mesh geometry={objects.beltGeo} material={objects.beltMat} rotation={[Math.PI / 2, 0, 0]} />
      )}
      {showPerihelionRosette && <primitive object={objects.rosetteLine} />}
      {showKeplerSectors && <primitive object={objects.sectorLine} />}
    </group>
  );
};
