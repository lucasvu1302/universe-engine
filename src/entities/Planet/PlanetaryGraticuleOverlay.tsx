import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { latLonToVector3 } from '@/data/planetaryLandmarksData';

const _canonSunAxis = new THREE.Vector3(1, 0, 0);

export interface LocalSolarTimeResult {
  hours: number;
  hour: number;
  minute: number;
  formatted: string;
  isDaylight: boolean;
}

export interface PrimeMeridianMeta {
  bodyId: string;
  featureVi: string;
  featureEn: string;
  latDeg: number;
  lonDeg: number;
}

export interface GraticuleBuildOptions {
  radius: number;
  stepDeg?: 15 | 30;
  axialTiltDeg?: number;
  sunDirection?: THREE.Vector3;
}

export interface GraticuleGeometryData {
  gridPositions: Float32Array;
  equatorPositions: Float32Array;
  tropicPositions: Float32Array;
  polarCirclePositions: Float32Array;
  primeMeridianPositions: Float32Array;
  terminatorPositions: Float32Array;
  spinAxisPositions: Float32Array;
  orbitalNormalPositions: Float32Array;
  subSolarPoint: THREE.Vector3;
  tropicLatDeg: number;
}

const PRIME_MERIDIAN_TABLE: Record<string, PrimeMeridianMeta> = {
  earth: {
    bodyId: 'earth',
    featureVi: 'Kinh tuyến gốc Greenwich (0°)',
    featureEn: 'Greenwich Prime Meridian (0°)',
    latDeg: 51.48,
    lonDeg: 0.0,
  },
  mars: {
    bodyId: 'mars',
    featureVi: 'Hố Airy-0 (Kinh tuyến 0° Sao Hỏa)',
    featureEn: 'Airy-0 Crater (Mars 0° Meridian)',
    latDeg: -5.1,
    lonDeg: 0.0,
  },
  mercury: {
    bodyId: 'mercury',
    featureVi: 'Hố Hun Kal (Chuẩn 20°W / 0° Sao Thủy)',
    featureEn: 'Hun Kal Crater (Mercury Meridian Reference)',
    latDeg: -0.5,
    lonDeg: 0.0,
  },
  moon: {
    bodyId: 'moon',
    featureVi: 'Hố Bruce / Tâm Mặt Gần (0°)',
    featureEn: 'Sinus Medii / Bruce Crater (0°)',
    latDeg: 1.1,
    lonDeg: 0.0,
  },
};

export function getPrimeMeridianMeta(bodyId: string | null | undefined): PrimeMeridianMeta {
  if (bodyId && PRIME_MERIDIAN_TABLE[bodyId]) {
    return PRIME_MERIDIAN_TABLE[bodyId];
  }
  return {
    bodyId: bodyId || 'unknown',
    featureVi: 'Kinh tuyến gốc IAU (0°)',
    featureEn: 'IAU Prime Meridian (0°)',
    latDeg: 0,
    lonDeg: 0,
  };
}

/**
 * Computes planetocentric longitude of the sub-solar point from a unit sun vector
 * in body-local coordinates (inverse of latLonToLocalNormal).
 */
export function computeSubSolarLonDeg(sunLocalDir: THREE.Vector3): number {
  if (!Number.isFinite(sunLocalDir.x) || !Number.isFinite(sunLocalDir.z)) {
    return 0;
  }
  if (Math.hypot(sunLocalDir.x, sunLocalDir.z) < 1e-6) {
    return 0;
  }
  return THREE.MathUtils.radToDeg(Math.atan2(-sunLocalDir.z, sunLocalDir.x));
}

/**
 * Computes Mean Local Solar Time at `lonDeg` given the current `subSolarLonDeg`.
 * Sub-solar meridian = 12:00 solar noon; +15° east = 13:00; 180° opposite = 00:00.
 */
export function computeLocalSolarTime(
  lonDeg: number,
  subSolarLonDeg: number
): LocalSolarTimeResult {
  const safeLon = Number.isFinite(lonDeg) ? lonDeg : 0;
  const safeSubSolar = Number.isFinite(subSolarLonDeg) ? subSolarLonDeg : 0;
  const deltaLon = (((safeLon - safeSubSolar) % 360) + 540) % 360 - 180;
  const rawHours = 12 + deltaLon / 15;
  const hours = ((rawHours % 24) + 24) % 24;

  let hour = Math.floor(hours);
  let minute = Math.round((hours - hour) * 60);
  if (minute >= 60) {
    minute = 0;
    hour = (hour + 1) % 24;
  }
  const formatted = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  const isDaylight = Math.abs(deltaLon) < 90;

  return { hours, hour, minute, formatted, isDaylight };
}

function appendLatCircleSegments(out: number[], latDeg: number, radius: number, segments = 64): void {
  for (let i = 0; i < segments; i++) {
    const lon0 = -180 + (i / segments) * 360;
    const lon1 = -180 + ((i + 1) / segments) * 360;
    const p0 = latLonToVector3(latDeg, lon0, radius);
    const p1 = latLonToVector3(latDeg, lon1, radius);
    out.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
  }
}

function appendLonMeridianSegments(
  out: number[],
  lonDeg: number,
  radius: number,
  segments = 48
): void {
  for (let i = 0; i < segments; i++) {
    const lat0 = -90 + (i / segments) * 180;
    const lat1 = -90 + ((i + 1) / segments) * 180;
    const p0 = latLonToVector3(lat0, lonDeg, radius);
    const p1 = latLonToVector3(lat1, lonDeg, radius);
    out.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
  }
}

/**
 * Pure geometry builder for 15°/30° planetary graticule, equator, tropics, polar circles,
 * prime meridian, spin axis vs orbital normal vectors, and solar terminator curve.
 */
export function buildGraticuleSegments(opts: GraticuleBuildOptions): GraticuleGeometryData {
  const safeR = Number.isFinite(opts.radius) && opts.radius > 0 ? opts.radius : 1;
  const rGrid = safeR * 1.012;
  const stepDeg = opts.stepDeg === 30 ? 30 : 15;

  const rawTilt = Number.isFinite(opts.axialTiltDeg) ? Math.abs(opts.axialTiltDeg!) : 23.44;
  const foldedTilt = rawTilt > 90 ? Math.abs(180 - rawTilt) : rawTilt;
  const tropicLatDeg = foldedTilt >= 1.5 && foldedTilt <= 85 ? foldedTilt : 23.44;
  const polarLatDeg = 90 - tropicLatDeg;

  const gridVerts: number[] = [];
  for (let lat = -90 + stepDeg; lat <= 90 - stepDeg; lat += stepDeg) {
    if (Math.abs(lat) < 0.01) continue;
    appendLatCircleSegments(gridVerts, lat, rGrid, 56);
  }
  for (let lon = -180; lon < 180; lon += stepDeg) {
    if (Math.abs(lon) < 0.01) continue;
    appendLonMeridianSegments(gridVerts, lon, rGrid, 36);
  }

  const eqVerts: number[] = [];
  appendLatCircleSegments(eqVerts, 0, rGrid * 1.003, 72);

  const tropicVerts: number[] = [];
  appendLatCircleSegments(tropicVerts, tropicLatDeg, rGrid * 1.002, 64);
  appendLatCircleSegments(tropicVerts, -tropicLatDeg, rGrid * 1.002, 64);

  const polarVerts: number[] = [];
  appendLatCircleSegments(polarVerts, polarLatDeg, rGrid * 1.002, 48);
  appendLatCircleSegments(polarVerts, -polarLatDeg, rGrid * 1.002, 48);

  const primeVerts: number[] = [];
  appendLonMeridianSegments(primeVerts, 0, rGrid * 1.004, 48);

  // Terminator great circle orthogonal to sunDirection
  const sunDir = opts.sunDirection
    ? opts.sunDirection.clone()
    : new THREE.Vector3(1, 0, 0);
  if (sunDir.lengthSq() < 1e-6 || !Number.isFinite(sunDir.x)) {
    sunDir.set(1, 0, 0);
  } else {
    sunDir.normalize();
  }

  const refAxis = Math.abs(sunDir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const tangentU = new THREE.Vector3().crossVectors(sunDir, refAxis).normalize();
  const tangentV = new THREE.Vector3().crossVectors(sunDir, tangentU).normalize();

  const terminatorVerts: number[] = [];
  const termSegs = 72;
  const rTerm = rGrid * 1.005;
  for (let i = 0; i < termSegs; i++) {
    const a0 = (i / termSegs) * Math.PI * 2;
    const a1 = ((i + 1) / termSegs) * Math.PI * 2;
    const p0x = (Math.cos(a0) * tangentU.x + Math.sin(a0) * tangentV.x) * rTerm;
    const p0y = (Math.cos(a0) * tangentU.y + Math.sin(a0) * tangentV.y) * rTerm;
    const p0z = (Math.cos(a0) * tangentU.z + Math.sin(a0) * tangentV.z) * rTerm;

    const p1x = (Math.cos(a1) * tangentU.x + Math.sin(a1) * tangentV.x) * rTerm;
    const p1y = (Math.cos(a1) * tangentU.y + Math.sin(a1) * tangentV.y) * rTerm;
    const p1z = (Math.cos(a1) * tangentU.z + Math.sin(a1) * tangentV.z) * rTerm;
    terminatorVerts.push(p0x, p0y, p0z, p1x, p1y, p1z);
  }

  const axisLen = safeR * 1.48;
  const spinAxisPositions = new Float32Array([0, -axisLen, 0, 0, axisLen, 0]);

  // Orbital normal tilted back by -axialTiltDeg around X relative to body's tilted equatorial frame
  const tiltRad = THREE.MathUtils.degToRad(Number.isFinite(opts.axialTiltDeg) ? opts.axialTiltDeg! : 0);
  const orbTop = new THREE.Vector3(0, axisLen, 0).applyAxisAngle(
    new THREE.Vector3(1, 0, 0),
    -tiltRad
  );
  const orbitalNormalPositions = new Float32Array([
    -orbTop.x,
    -orbTop.y,
    -orbTop.z,
    orbTop.x,
    orbTop.y,
    orbTop.z,
  ]);

  const subSolarPoint = sunDir.clone().multiplyScalar(safeR * 1.022);

  return {
    gridPositions: new Float32Array(gridVerts),
    equatorPositions: new Float32Array(eqVerts),
    tropicPositions: new Float32Array(tropicVerts),
    polarCirclePositions: new Float32Array(polarVerts),
    primeMeridianPositions: new Float32Array(primeVerts),
    terminatorPositions: new Float32Array(terminatorVerts),
    spinAxisPositions,
    orbitalNormalPositions,
    subSolarPoint,
    tropicLatDeg,
  };
}

export interface PlanetaryGraticuleOverlayProps {
  bodyId: string;
  radius: number;
  stepDeg?: 15 | 30;
  axialTiltDeg?: number;
  spinAngleRad?: number;
  sunDirection?: THREE.Vector3;
  sunWorldPosition?: [number, number, number];
  visible?: boolean;
  showVectors?: boolean;
  showTerminator?: boolean;
}

/**
 * Pure zero-allocation helper converting a world-space sun position into a unit vector
 * inside the overlay's local coordinate frame (falling back to +X at the origin).
 */
export function computeLocalSunDirection(
  sunWorldPos: readonly [number, number, number],
  overlayWorldPos: THREE.Vector3,
  overlayWorldQuat: THREE.Quaternion,
  out = new THREE.Vector3(),
  scratchQuat = new THREE.Quaternion()
): THREE.Vector3 {
  out.set(
    sunWorldPos[0] - overlayWorldPos.x,
    sunWorldPos[1] - overlayWorldPos.y,
    sunWorldPos[2] - overlayWorldPos.z
  );
  if (out.lengthSq() < 1e-6 || !Number.isFinite(out.x) || !Number.isFinite(out.y) || !Number.isFinite(out.z)) {
    return out.set(1, 0, 0);
  }
  out.normalize();
  scratchQuat.copy(overlayWorldQuat).invert();
  return out.applyQuaternion(scratchQuat).normalize();
}

/**
 * 3D Planetary Graticule Overlay rendering 15°/30° lat/lon lines, equator, tropics,
 * polar circles, 0° prime meridian, spin axis vs orbital normal, sub-solar marker,
 * and dynamic day/night terminator curve.
 */
export const PlanetaryGraticuleOverlay: React.FC<PlanetaryGraticuleOverlayProps> = ({
  bodyId,
  radius,
  stepDeg = 15,
  axialTiltDeg = 23.44,
  spinAngleRad = 0,
  sunDirection,
  sunWorldPosition = [0, 0, 0],
  visible = true,
  showVectors = true,
  showTerminator = true,
}) => {
  const safeRadius = Number.isFinite(radius) && radius > 0 ? radius : 1;
  const safeSpinAngleRad = Number.isFinite(spinAngleRad) ? spinAngleRad : 0;

  const rootRef = useRef<THREE.Group>(null);
  const terminatorGroupRef = useRef<THREE.Group>(null);

  const scratchOverlayWorldPos = useMemo(() => new THREE.Vector3(), []);
  const scratchOverlayWorldQuat = useMemo(() => new THREE.Quaternion(), []);
  const scratchInvQuat = useMemo(() => new THREE.Quaternion(), []);
  const scratchLocalSunDir = useMemo(() => new THREE.Vector3(1, 0, 0), []);

  const gpu = useMemo(() => {
    const data = buildGraticuleSegments({
      radius: safeRadius,
      stepDeg,
      axialTiltDeg,
      sunDirection: _canonSunAxis,
    });

    const mkGeo = (arr: Float32Array) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      return g;
    };

    const gridGeo = mkGeo(data.gridPositions);
    const equatorGeo = mkGeo(data.equatorPositions);
    const tropicGeo = mkGeo(data.tropicPositions);
    const polarGeo = mkGeo(data.polarCirclePositions);
    const primeGeo = mkGeo(data.primeMeridianPositions);
    const terminatorGeo = mkGeo(data.terminatorPositions);
    const spinAxisGeo = mkGeo(data.spinAxisPositions);
    const orbitalNormalGeo = mkGeo(data.orbitalNormalPositions);
    const subSolarGeo = new THREE.SphereGeometry(safeRadius * 0.035, 14, 10);

    const gridMat = new THREE.LineBasicMaterial({
      color: '#64748b',
      transparent: true,
      opacity: 0.34,
    });
    const equatorMat = new THREE.LineBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.78,
    });
    const tropicMat = new THREE.LineBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.56,
    });
    const polarMat = new THREE.LineBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.52,
    });
    const primeMat = new THREE.LineBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.85,
    });
    const terminatorMat = new THREE.LineBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.72,
    });
    const spinAxisMat = new THREE.LineBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.85,
    });
    const orbitalNormalMat = new THREE.LineBasicMaterial({
      color: '#c084fc',
      transparent: true,
      opacity: 0.72,
    });
    const subSolarMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
    });

    return {
      gridGeo,
      equatorGeo,
      tropicGeo,
      polarGeo,
      primeGeo,
      terminatorGeo,
      spinAxisGeo,
      orbitalNormalGeo,
      subSolarGeo,
      gridMat,
      equatorMat,
      tropicMat,
      polarMat,
      primeMat,
      terminatorMat,
      spinAxisMat,
      orbitalNormalMat,
      subSolarMat,
      subSolarDist: safeRadius * 1.022,
    };
  }, [safeRadius, stepDeg, axialTiltDeg]);

  useEffect(() => {
    return () => {
      gpu.gridGeo.dispose();
      gpu.equatorGeo.dispose();
      gpu.tropicGeo.dispose();
      gpu.polarGeo.dispose();
      gpu.primeGeo.dispose();
      gpu.terminatorGeo.dispose();
      gpu.spinAxisGeo.dispose();
      gpu.orbitalNormalGeo.dispose();
      gpu.subSolarGeo.dispose();

      gpu.gridMat.dispose();
      gpu.equatorMat.dispose();
      gpu.tropicMat.dispose();
      gpu.polarMat.dispose();
      gpu.primeMat.dispose();
      gpu.terminatorMat.dispose();
      gpu.spinAxisMat.dispose();
      gpu.orbitalNormalMat.dispose();
      gpu.subSolarMat.dispose();
    };
  }, [gpu]);

  useFrame(() => {
    if (!visible || !showTerminator || !terminatorGroupRef.current) return;
    if (sunDirection && sunDirection.lengthSq() > 1e-6 && Number.isFinite(sunDirection.x)) {
      scratchLocalSunDir.copy(sunDirection).normalize();
    } else if (rootRef.current) {
      rootRef.current.getWorldPosition(scratchOverlayWorldPos);
      rootRef.current.getWorldQuaternion(scratchOverlayWorldQuat);
      computeLocalSunDirection(
        sunWorldPosition,
        scratchOverlayWorldPos,
        scratchOverlayWorldQuat,
        scratchLocalSunDir,
        scratchInvQuat
      );
    } else {
      scratchLocalSunDir.copy(_canonSunAxis);
    }
    terminatorGroupRef.current.quaternion.setFromUnitVectors(_canonSunAxis, scratchLocalSunDir);
  });

  if (!visible) return null;

  return (
    <group ref={rootRef} name={`planetary-graticule-${bodyId}`}>
      <group rotation={[0, safeSpinAngleRad, 0]} name="planetary-graticule-spin-frame">
        <lineSegments geometry={gpu.gridGeo} material={gpu.gridMat} raycast={NOOP_RAYCAST} />
        <lineSegments geometry={gpu.equatorGeo} material={gpu.equatorMat} raycast={NOOP_RAYCAST} />
        <lineSegments geometry={gpu.tropicGeo} material={gpu.tropicMat} raycast={NOOP_RAYCAST} />
        <lineSegments geometry={gpu.polarGeo} material={gpu.polarMat} raycast={NOOP_RAYCAST} />
        <lineSegments geometry={gpu.primeGeo} material={gpu.primeMat} raycast={NOOP_RAYCAST} />
      </group>

      {showTerminator && (
        <group ref={terminatorGroupRef} name="planetary-graticule-terminator">
          <lineSegments
            geometry={gpu.terminatorGeo}
            material={gpu.terminatorMat}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            geometry={gpu.subSolarGeo}
            material={gpu.subSolarMat}
            position={[gpu.subSolarDist, 0, 0]}
            raycast={NOOP_RAYCAST}
          />
        </group>
      )}

      {showVectors && (
        <>
          <lineSegments
            geometry={gpu.spinAxisGeo}
            material={gpu.spinAxisMat}
            raycast={NOOP_RAYCAST}
          />
          <lineSegments
            geometry={gpu.orbitalNormalGeo}
            material={gpu.orbitalNormalMat}
            raycast={NOOP_RAYCAST}
          />
        </>
      )}
    </group>
  );
};

export default PlanetaryGraticuleOverlay;
