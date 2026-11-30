import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { getLandmarksForBody, latLonToVector3 } from '@/data/planetaryLandmarksData';
import { useTranslation } from '@/i18n';

export type SurfaceTravelMode = 'rover' | 'aircraft' | 'orbitalSkip';

export interface GeodesicPointInput {
  latDeg: number;
  lonDeg: number;
  elevationKm?: number;
}

export interface GeodesicLatLon {
  latDeg: number;
  lonDeg: number;
}

export interface GeodesicElevationSample {
  t: number;
  distanceKm: number;
  latDeg: number;
  lonDeg: number;
  elevationKm: number;
}

export interface GeodesicArcResult {
  bodyId: string;
  radiusKm: number;
  distanceKm: number;
  centralAngleDeg: number;
  centralAngleRad: number;
  arcVectors: THREE.Vector3[];
  arcPoints: GeodesicElevationSample[];
  elevationProfileKm: number[];
  minElevationKm: number;
  maxElevationKm: number;
  travelTimeHours: {
    rover: number;
    aircraft: number;
    orbitalSkip: number;
  };
}

const TRAVEL_SPEED_KMH: Record<SurfaceTravelMode, number> = {
  rover: 0.15,       // ~150 m/h planetary rover traverse average
  aircraft: 180.0,   // ~180 km/h aerostat / rotorcraft cruise
  orbitalSkip: 7200, // ~2 km/s suborbital hop
};

const BODY_RELIEF_SCALE_KM: Record<string, number> = {
  mars: 6.5,
  venus: 3.5,
  mercury: 2.5,
  moon: 4.0,
  earth: 4.5,
  io: 5.0,
  europa: 0.6,
  titan: 1.0,
  miranda: 6.0,
  vesta: 8.0,
  dwarf_ceres: 3.0,
  dwarf_pluto: 3.2,
};

/**
 * Converts a local 3D surface point back into geocentric (latDeg, lonDeg) using the
 * Three.js SphereGeometry `-z` East-longitude convention (`lonDeg = radToDeg(atan2(-z, x))`).
 */
export function localPointToLatLon(x: number, y: number, z: number): GeodesicLatLon;
export function localPointToLatLon(point: { x: number; y: number; z: number }): GeodesicLatLon;
export function localPointToLatLon(
  xOrPoint: number | { x: number; y: number; z: number },
  y?: number,
  z?: number
): GeodesicLatLon {
  const px = typeof xOrPoint === 'number' ? xOrPoint : xOrPoint.x;
  const py = typeof xOrPoint === 'number' ? (y ?? 0) : xOrPoint.y;
  const pz = typeof xOrPoint === 'number' ? (z ?? 0) : xOrPoint.z;

  if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) {
    return { latDeg: 0, lonDeg: 0 };
  }

  const len = Math.hypot(px, py, pz);
  if (!Number.isFinite(len) || len <= 1e-6) {
    return { latDeg: 0, lonDeg: 0 };
  }

  const nx = px / len;
  const ny = Math.max(-1, Math.min(1, py / len));
  const nz = pz / len;
  const rawLat = THREE.MathUtils.radToDeg(Math.asin(ny));
  const rawLon = THREE.MathUtils.radToDeg(Math.atan2(-nz, nx));

  return {
    latDeg: Object.is(rawLat, -0) ? 0 : rawLat,
    lonDeg: Object.is(rawLon, -0) ? 0 : rawLon,
  };
}

export function estimateSurfaceTravelTime(distanceKm: number, mode: SurfaceTravelMode): number {
  const safeDist = Number.isFinite(distanceKm) && distanceKm >= 0 ? distanceKm : 0;
  const speed = TRAVEL_SPEED_KMH[mode] ?? TRAVEL_SPEED_KMH.rover;
  return safeDist / speed;
}

function clampLat(lat: number): number {
  return Number.isFinite(lat) ? Math.max(-90, Math.min(90, lat)) : 0;
}

function wrapLon(lon: number): number {
  if (!Number.isFinite(lon)) return 0;
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function sampleBodyElevationKm(
  bodyId: string,
  latDeg: number,
  lonDeg: number,
  landmarks: ReturnType<typeof getLandmarksForBody>
): number {
  const reliefScale = BODY_RELIEF_SCALE_KM[bodyId] ?? 1.8;
  const latRad = THREE.MathUtils.degToRad(latDeg);
  const lonRad = THREE.MathUtils.degToRad(lonDeg);

  // Deterministic procedural multi-harmonic elevation baseline
  const procedural =
    (Math.sin(latRad * 3.0 + lonRad * 2.0) * 0.45 +
      Math.cos(latRad * 5.0 - lonRad * 4.0) * 0.32 +
      Math.sin(latRad * 11.0 + lonRad * 9.0) * 0.15) *
    reliefScale *
    0.35;

  if (landmarks.length === 0) {
    return Number(procedural.toFixed(3));
  }

  // Inverse-distance weighting on unit sphere toward real IAU landmarks
  const pVec = latLonToVector3(latDeg, lonDeg, 1);
  let weightSum = 0;
  let elevSum = 0;
  for (const lm of landmarks) {
    const lmVec = latLonToVector3(lm.latDeg, lm.lonDeg, 1);
    const dot = Math.max(-1, Math.min(1, pVec.dot(lmVec)));
    const ang = Math.acos(dot);
    if (ang < 0.015) {
      return lm.elevationKm;
    }
    if (ang < 0.45) {
      const w = Math.exp(-(ang * ang) / 0.025);
      weightSum += w;
      elevSum += w * lm.elevationKm;
    }
  }

  const blended = weightSum > 0.05 ? (elevSum + procedural * 0.25) / (weightSum + 0.25) : procedural;
  return Number(blended.toFixed(3));
}

/**
 * Computes exact great-circle geodesic distance (km), unit-sphere arc points,
 * procedural + landmark-anchored elevation profile (km), and travel-time estimates.
 */
export function computeGeodesicArcKm(
  bodyId: string,
  radiusKm: number,
  p1: GeodesicPointInput,
  p2: GeodesicPointInput,
  segments = 48
): GeodesicArcResult {
  const bodyFallbackRadius =
    CELESTIAL_BODIES[bodyId]?.diameterKm && CELESTIAL_BODIES[bodyId].diameterKm > 0
      ? CELESTIAL_BODIES[bodyId].diameterKm * 0.5
      : 3389.5;
  const safeRadiusKm =
    Number.isFinite(radiusKm) && radiusKm > 0 ? radiusKm : bodyFallbackRadius;

  const lat1 = clampLat(p1.latDeg);
  const lon1 = wrapLon(p1.lonDeg);
  const lat2 = clampLat(p2.latDeg);
  const lon2 = wrapLon(p2.lonDeg);

  const phi1 = THREE.MathUtils.degToRad(lat1);
  const phi2 = THREE.MathUtils.degToRad(lat2);
  const dPhi = phi2 - phi1;
  const dLambda = THREE.MathUtils.degToRad(lon2 - lon1);

  const sinDPhi = Math.sin(dPhi * 0.5);
  const sinDLambda = Math.sin(dLambda * 0.5);
  const haversine =
    sinDPhi * sinDPhi + Math.cos(phi1) * Math.cos(phi2) * sinDLambda * sinDLambda;
  const clampedH = Math.max(0, Math.min(1, haversine));
  const centralAngleRad = 2 * Math.atan2(Math.sqrt(clampedH), Math.sqrt(1 - clampedH));
  const centralAngleDeg = THREE.MathUtils.radToDeg(centralAngleRad);
  const distanceKm = safeRadiusKm * centralAngleRad;

  const safeSegs = Math.max(8, Math.min(128, Math.floor(segments)));
  const u1 = latLonToVector3(lat1, lon1, 1);
  const u2 = latLonToVector3(lat2, lon2, 1);
  const landmarks = getLandmarksForBody(bodyId);

  const arcVectors: THREE.Vector3[] = [];
  const arcPoints: GeodesicElevationSample[] = [];
  const elevationProfileKm: number[] = [];

  const sinTheta = Math.sin(centralAngleRad);
  let minElevationKm = Number.POSITIVE_INFINITY;
  let maxElevationKm = Number.NEGATIVE_INFINITY;

  for (let i = 0; i <= safeSegs; i++) {
    const t = i / safeSegs;
    const vec = new THREE.Vector3();
    if (sinTheta < 1e-5) {
      vec.copy(u1).lerp(u2, t).normalize();
    } else {
      const a = Math.sin((1 - t) * centralAngleRad) / sinTheta;
      const b = Math.sin(t * centralAngleRad) / sinTheta;
      vec.set(
        a * u1.x + b * u2.x,
        a * u1.y + b * u2.y,
        a * u1.z + b * u2.z
      ).normalize();
    }

    const latDeg = THREE.MathUtils.radToDeg(Math.asin(Math.max(-1, Math.min(1, vec.y))));
    const lonDeg = THREE.MathUtils.radToDeg(Math.atan2(-vec.z, vec.x));
    let elevKm: number;
    if (i === 0 && typeof p1.elevationKm === 'number' && Number.isFinite(p1.elevationKm)) {
      elevKm = p1.elevationKm;
    } else if (
      i === safeSegs &&
      typeof p2.elevationKm === 'number' &&
      Number.isFinite(p2.elevationKm)
    ) {
      elevKm = p2.elevationKm;
    } else {
      elevKm = sampleBodyElevationKm(bodyId, latDeg, lonDeg, landmarks);
    }

    if (elevKm < minElevationKm) minElevationKm = elevKm;
    if (elevKm > maxElevationKm) maxElevationKm = elevKm;

    arcVectors.push(vec);
    arcPoints.push({
      t,
      distanceKm: distanceKm * t,
      latDeg,
      lonDeg,
      elevationKm: elevKm,
    });
    elevationProfileKm.push(elevKm);
  }

  return {
    bodyId,
    radiusKm: safeRadiusKm,
    distanceKm,
    centralAngleDeg,
    centralAngleRad,
    arcVectors,
    arcPoints,
    elevationProfileKm,
    minElevationKm: Number.isFinite(minElevationKm) ? minElevationKm : 0,
    maxElevationKm: Number.isFinite(maxElevationKm) ? maxElevationKm : 0,
    travelTimeHours: {
      rover: estimateSurfaceTravelTime(distanceKm, 'rover'),
      aircraft: estimateSurfaceTravelTime(distanceKm, 'aircraft'),
      orbitalSkip: estimateSurfaceTravelTime(distanceKm, 'orbitalSkip'),
    },
  };
}

function formatTravelDuration(hours: number, isVi: boolean): string {
  if (!Number.isFinite(hours) || hours <= 0) return isVi ? '0 phút' : '0m';
  if (hours < 1) {
    return `${Math.max(1, Math.round(hours * 60))}${isVi ? ' phút' : 'm'}`;
  }
  if (hours < 48) {
    return `${hours.toFixed(1)}${isVi ? ' giờ' : 'h'}`;
  }
  const days = hours / 24;
  if (days < 365) {
    return `${Math.round(days)}${isVi ? ' ngày' : 'd'}`;
  }
  return `${(days / 365.25).toFixed(1)}${isVi ? ' năm' : 'y'}`;
}

export interface GeodesicElevationProfileCardProps {
  arc: GeodesicArcResult;
  language?: 'vi' | 'en';
  startLabel?: string;
  endLabel?: string;
  className?: string;
}

/**
 * Crisp SVG elevation cross-section profile card for a geodesic surface traverse.
 */
export const GeodesicElevationProfileCard: React.FC<GeodesicElevationProfileCardProps> = ({
  arc,
  language,
  startLabel = 'Point A',
  endLabel = 'Point B',
  className = '',
}) => {
  const { language: storeLang } = useTranslation();
  const isVi = (language ?? storeLang) === 'vi';

  const chart = useMemo(() => {
    const width = 320;
    const height = 104;
    const padX = 12;
    const padTop = 14;
    const padBottom = 18;
    const plotW = width - padX * 2;
    const plotH = height - padTop - padBottom;

    const minE = Number.isFinite(arc.minElevationKm) ? arc.minElevationKm : 0;
    const maxE = Number.isFinite(arc.maxElevationKm) ? arc.maxElevationKm : 0;
    const span = Math.max(0.25, maxE - minE);

    const pts = arc.arcPoints.length > 0 ? arc.arcPoints : [];
    const coords = pts.map((pt) => {
      const x = padX + pt.t * plotW;
      const normY = (pt.elevationKm - minE) / span;
      const y = padTop + plotH - normY * plotH;
      return { x, y };
    });

    const linePath =
      coords.length > 0
        ? coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')
        : `M${padX},${padTop + plotH * 0.5} L${width - padX},${padTop + plotH * 0.5}`;

    const areaPath =
      coords.length > 0
        ? `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${(padTop + plotH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padTop + plotH).toFixed(1)} Z`
        : '';

    const zeroInRange = minE <= 0 && maxE >= 0;
    const zeroY = zeroInRange ? padTop + plotH - ((0 - minE) / span) * plotH : null;

    return {
      width,
      height,
      padX,
      padTop,
      plotW,
      plotH,
      linePath,
      areaPath,
      zeroY,
      startCoord: coords[0] ?? { x: padX, y: padTop + plotH * 0.5 },
      endCoord: coords[coords.length - 1] ?? { x: width - padX, y: padTop + plotH * 0.5 },
      minE,
      maxE,
    };
  }, [arc]);

  return (
    <div
      data-testid="geodesic-elevation-profile-card"
      className={`rounded-xl border border-sky-400/30 bg-slate-950/90 p-3 text-slate-100 shadow-xl space-y-2 ${className}`}
    >
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-mono uppercase tracking-wider text-sky-300 font-semibold">
          {isVi ? 'Mặt cắt địa hình Trắc địa' : 'Geodesic Elevation Profile'}
        </span>
        <span className="font-mono text-slate-300">
          {Math.round(arc.distanceKm).toLocaleString(isVi ? 'vi-VN' : 'en-US')} km ·{' '}
          {arc.centralAngleDeg.toFixed(1)}°
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
        <span className="inline-flex items-center gap-1 truncate max-w-[46%]">
          <span className="inline-block w-2 h-2 rounded-full bg-[#10b981]" />
          {startLabel}
        </span>
        <span className="inline-flex items-center gap-1 truncate max-w-[46%]">
          <span className="inline-block w-2 h-2 rounded-full bg-[#f59e0b]" />
          {endLabel}
        </span>
      </div>

      <svg
        data-testid="geodesic-elevation-svg"
        viewBox={`0 0 ${chart.width} ${chart.height}`}
        className="w-full h-24 rounded-lg bg-slate-900/80 border border-white/10"
      >
        <defs>
          <linearGradient id="geodesic-elev-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75].map((frac) => {
          const tx = chart.padX + frac * chart.plotW;
          return (
            <line
              key={frac}
              x1={tx}
              y1={chart.padTop}
              x2={tx}
              y2={chart.padTop + chart.plotH}
              stroke="#334155"
              strokeWidth="0.8"
              strokeDasharray="2 3"
            />
          );
        })}

        {chart.zeroY !== null && (
          <line
            x1={chart.padX}
            y1={chart.zeroY}
            x2={chart.width - chart.padX}
            y2={chart.zeroY}
            stroke="#64748b"
            strokeWidth="0.9"
            strokeDasharray="4 3"
          />
        )}

        {chart.areaPath && <path d={chart.areaPath} fill="url(#geodesic-elev-grad)" />}
        <path
          d={chart.linePath}
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        <circle cx={chart.startCoord.x} cy={chart.startCoord.y} r="3.4" fill="#10b981" />
        <circle cx={chart.endCoord.x} cy={chart.endCoord.y} r="3.4" fill="#f59e0b" />

        <text x={chart.padX} y={10} fill="#94a3b8" fontSize="8" fontFamily="monospace">
          +{chart.maxE.toFixed(1)} km
        </text>
        <text
          x={chart.padX}
          y={chart.height - 4}
          fill="#94a3b8"
          fontSize="8"
          fontFamily="monospace"
        >
          {chart.minE >= 0 ? `+${chart.minE.toFixed(1)}` : chart.minE.toFixed(1)} km
        </text>
      </svg>

      <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono">
        <div className="rounded-lg bg-white/5 border border-white/10 px-2 py-1">
          <div className="text-slate-400">{isVi ? 'Xe tự hành' : 'Rover'}</div>
          <div className="text-emerald-300 font-semibold">
            {formatTravelDuration(arc.travelTimeHours.rover, isVi)}
          </div>
        </div>
        <div className="rounded-lg bg-white/5 border border-white/10 px-2 py-1">
          <div className="text-slate-400">{isVi ? 'Khí cầu/Bay' : 'Aircraft'}</div>
          <div className="text-sky-300 font-semibold">
            {formatTravelDuration(arc.travelTimeHours.aircraft, isVi)}
          </div>
        </div>
        <div className="rounded-lg bg-white/5 border border-white/10 px-2 py-1">
          <div className="text-slate-400">{isVi ? 'Quỹ đạo' : 'Orbital'}</div>
          <div className="text-amber-300 font-semibold">
            {formatTravelDuration(arc.travelTimeHours.orbitalSkip, isVi)}
          </div>
        </div>
      </div>
    </div>
  );
};

export interface SurfaceGeodesicRulerProps {
  bodyId: string;
  visualRadius: number;
  radiusKm?: number;
  startPoint: GeodesicPointInput | null;
  endPoint: GeodesicPointInput | null;
  visible?: boolean;
}

const TICK_FRACTIONS = [0.25, 0.5, 0.75] as const;

/**
 * 3D Great-Circle Geodesic Ruler Overlay rendering a glowing 3D TubeGeometry ribbon,
 * pulsing Point A (#10b981) & Point B (#f59e0b) beacons, and 25%/50%/75% tick markers.
 */
export const SurfaceGeodesicRuler: React.FC<SurfaceGeodesicRulerProps> = ({
  bodyId,
  visualRadius,
  radiusKm,
  startPoint,
  endPoint,
  visible = true,
}) => {
  const safeVisualRadius =
    Number.isFinite(visualRadius) && visualRadius > 0 ? visualRadius : 1;
  const resolvedRadiusKm =
    radiusKm && Number.isFinite(radiusKm) && radiusKm > 0
      ? radiusKm
      : (CELESTIAL_BODIES[bodyId]?.diameterKm ?? 6779) * 0.5;

  const arcResult = useMemo(() => {
    if (!startPoint || !endPoint) return null;
    return computeGeodesicArcKm(bodyId, resolvedRadiusKm, startPoint, endPoint, 56);
  }, [bodyId, resolvedRadiusKm, startPoint, endPoint]);

  const startHaloRef = useRef<THREE.Mesh>(null);
  const endHaloRef = useRef<THREE.Mesh>(null);

  const gpu = useMemo(() => {
    if (!arcResult || arcResult.arcVectors.length < 2) return null;

    const rArc = safeVisualRadius * 1.022;
    const curvePoints = arcResult.arcVectors.map((v) => v.clone().multiplyScalar(rArc));
    const curve = new THREE.CatmullRomCurve3(curvePoints);

    const tubeGeo = new THREE.TubeGeometry(
      curve,
      64,
      safeVisualRadius * 0.011,
      8,
      false
    );
    const tubeMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });

    const haloTubeGeo = new THREE.TubeGeometry(
      curve,
      64,
      safeVisualRadius * 0.022,
      8,
      false
    );
    const haloTubeMat = new THREE.MeshBasicMaterial({
      color: '#0ea5e9',
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const markerGeo = new THREE.SphereGeometry(safeVisualRadius * 0.028, 14, 12);
    const beaconHaloGeo = new THREE.SphereGeometry(safeVisualRadius * 0.046, 14, 12);
    const tickGeo = new THREE.SphereGeometry(safeVisualRadius * 0.016, 10, 8);

    const startMat = new THREE.MeshBasicMaterial({ color: '#10b981' });
    const endMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
    const startHaloMat = new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const endHaloMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const tickMat = new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.9,
    });

    const startVec = curvePoints[0];
    const endVec = curvePoints[curvePoints.length - 1];
    const tickPositions = TICK_FRACTIONS.map((frac) => {
      const idx = Math.min(
        curvePoints.length - 1,
        Math.max(0, Math.round(frac * (curvePoints.length - 1)))
      );
      return curvePoints[idx];
    });

    return {
      tubeGeo,
      tubeMat,
      haloTubeGeo,
      haloTubeMat,
      markerGeo,
      beaconHaloGeo,
      tickGeo,
      startMat,
      endMat,
      startHaloMat,
      endHaloMat,
      tickMat,
      startVec,
      endVec,
      tickPositions,
    };
  }, [arcResult, safeVisualRadius]);

  useFrame((state) => {
    if (!visible || !gpu) return;
    const pulse = 1.0 + 0.28 * Math.sin(state.clock.elapsedTime * 3.2);
    if (startHaloRef.current) {
      startHaloRef.current.scale.setScalar(pulse);
    }
    if (endHaloRef.current) {
      endHaloRef.current.scale.setScalar(1.0 + 0.28 * Math.cos(state.clock.elapsedTime * 3.2));
    }
  });

  useEffect(() => {
    if (!gpu) return;
    return () => {
      gpu.tubeGeo.dispose();
      gpu.tubeMat.dispose();
      gpu.haloTubeGeo.dispose();
      gpu.haloTubeMat.dispose();
      gpu.markerGeo.dispose();
      gpu.beaconHaloGeo.dispose();
      gpu.tickGeo.dispose();
      gpu.startMat.dispose();
      gpu.endMat.dispose();
      gpu.startHaloMat.dispose();
      gpu.endHaloMat.dispose();
      gpu.tickMat.dispose();
    };
  }, [gpu]);

  if (!visible || !gpu) return null;

  return (
    <group name={`surface-geodesic-ruler-${bodyId}`}>
      <mesh geometry={gpu.haloTubeGeo} material={gpu.haloTubeMat} raycast={NOOP_RAYCAST} />
      <mesh geometry={gpu.tubeGeo} material={gpu.tubeMat} raycast={NOOP_RAYCAST} />

      <mesh
        geometry={gpu.markerGeo}
        material={gpu.startMat}
        position={[gpu.startVec.x, gpu.startVec.y, gpu.startVec.z]}
        raycast={NOOP_RAYCAST}
      />
      <mesh
        ref={startHaloRef}
        geometry={gpu.beaconHaloGeo}
        material={gpu.startHaloMat}
        position={[gpu.startVec.x, gpu.startVec.y, gpu.startVec.z]}
        raycast={NOOP_RAYCAST}
      />

      <mesh
        geometry={gpu.markerGeo}
        material={gpu.endMat}
        position={[gpu.endVec.x, gpu.endVec.y, gpu.endVec.z]}
        raycast={NOOP_RAYCAST}
      />
      <mesh
        ref={endHaloRef}
        geometry={gpu.beaconHaloGeo}
        material={gpu.endHaloMat}
        position={[gpu.endVec.x, gpu.endVec.y, gpu.endVec.z]}
        raycast={NOOP_RAYCAST}
      />

      {gpu.tickPositions.map((tp, idx) => (
        <mesh
          key={TICK_FRACTIONS[idx]}
          geometry={gpu.tickGeo}
          material={gpu.tickMat}
          position={[tp.x, tp.y, tp.z]}
          raycast={NOOP_RAYCAST}
        />
      ))}
    </group>
  );
};

export default SurfaceGeodesicRuler;
