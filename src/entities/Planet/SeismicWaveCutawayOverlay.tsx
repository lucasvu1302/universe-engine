import React, { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getPlanetaryInteriorProfile } from '@/data/planetaryInteriorsData';

export type SeismicBodyId = 'earth' | 'moon' | 'mars';

export interface SeismicPoint3D {
  x: number;
  y: number;
  z: number;
}

export interface SeismicRayEvaluation {
  bodyId: string;
  epicenterDeg: number;
  receiverAngleDeg: number;
  angularDistanceDeg: number;
  pWavePresent: boolean;
  pWaveRefracted: boolean;
  pWaveShadowZone: boolean;
  pWaveTravelTimeSec: number;
  sWavePresent: boolean;
  sWaveBlocked: boolean;
  sWaveShadowZone: boolean;
  sWaveTravelTimeSec: number | null;
  rayCategory: 'direct' | 'core_shadow' | 'pkp_refracted';
  pointsP: SeismicPoint3D[];
  pointsS: SeismicPoint3D[];
}

interface PulseBeadTrack {
  points: SeismicPoint3D[];
  isSWave: boolean;
  isBlocked: boolean;
  phaseOffset: number;
  speedCyclesPerSec: number;
}

function normalizeDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const mod = ((deg % 360) + 360) % 360;
  return mod;
}

function shortestAngularSepDeg(aDeg: number, bDeg: number): number {
  const diff = Math.abs(normalizeDeg(aDeg) - normalizeDeg(bDeg));
  return diff > 180 ? 360 - diff : diff;
}

function getCoreRadiusFraction(bodyId: string): number {
  if (bodyId === 'earth') return 0.55;
  if (bodyId === 'mars') return 0.54;
  if (bodyId === 'moon') return 0.28;
  const profile = getPlanetaryInteriorProfile(bodyId);
  return profile.layers[0]?.outerRadiusNorm ?? 0.5;
}

function getBulkRadiusKm(bodyId: string): number {
  if (bodyId === 'earth') return 6371;
  if (bodyId === 'mars') return 3389.5;
  if (bodyId === 'moon') return 1737.4;
  return getPlanetaryInteriorProfile(bodyId).radiusKm;
}

/**
 * Pure ray-tracing helper evaluating P-wave core refraction and S-wave
 * liquid-outer-core shadow zone (103°..180°) across earth, moon, and mars.
 */
export function evaluateSeismicRayPath(
  bodyId: string,
  epicenterDeg: number,
  receiverAngleDeg: number,
  worldRadius = 1.0
): SeismicRayEvaluation {
  const safeR = Number.isFinite(worldRadius) && worldRadius > 0 ? worldRadius : 1.0;
  const ep = normalizeDeg(epicenterDeg);
  const rx = normalizeDeg(receiverAngleDeg);
  const deltaDeg = shortestAngularSepDeg(ep, rx);
  const coreFrac = getCoreRadiusFraction(bodyId);
  const radiusKm = getBulkRadiusKm(bodyId);

  // Classical core-mantle boundary S-wave shadow zone starts at 103 deg -> 180 deg
  const inSShadow = deltaDeg > 103.0;
  // P-wave direct shadow zone ~103..142 deg; PKP refracted core path emerges 142..180 deg
  const inPShadow = deltaDeg > 103.0 && deltaDeg < 142.0;
  const pWaveRefracted = deltaDeg >= 142.0;
  const pWavePresent = !inPShadow;
  const sWaveBlocked = inSShadow;
  const sWavePresent = !inSShadow;

  const rayCategory: SeismicRayEvaluation['rayCategory'] = pWaveRefracted
    ? 'pkp_refracted'
    : inSShadow
    ? 'core_shadow'
    : 'direct';

  // Travel times scaled by planetary radius (P ~ 10.2 km/s avg, S ~ 5.6 km/s avg)
  const chordKm = 2 * radiusKm * Math.sin(((deltaDeg * Math.PI) / 180) * 0.5);
  const pWaveTravelTimeSec = Number(
    (Math.max(5, chordKm / (pWaveRefracted ? 9.4 : 10.4))).toFixed(1)
  );
  const sWaveTravelTimeSec = sWavePresent
    ? Number((Math.max(9, chordKm / 5.7)).toFixed(1))
    : null;

  const epRad = (ep * Math.PI) / 180;
  const rxRad = (rx * Math.PI) / 180;
  // Ensure shortest arc direction
  let signedDelta = rxRad - epRad;
  if (signedDelta > Math.PI) signedDelta -= Math.PI * 2;
  if (signedDelta < -Math.PI) signedDelta += Math.PI * 2;

  const pointsP: SeismicPoint3D[] = [];
  const pointsS: SeismicPoint3D[] = [];
  const steps = 16;

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const ang = epRad + signedDelta * f;
    // Ray dives deepest at midpoint (f = 0.5)
    const sag = Math.sin(f * Math.PI);
    const maxDive = pWaveRefracted
      ? 1.0 - coreFrac * 0.35
      : Math.min(0.95 - coreFrac * 0.5, (deltaDeg / 180) * 0.88);
    // Refracted PKP bends inward sharply when crossing core boundary
    const refractKink = pWaveRefracted && f > 0.28 && f < 0.72 ? 0.14 : 0;
    const rP = safeR * Math.max(0.12, 1.0 - sag * (maxDive + refractKink));
    pointsP.push({
      x: Number((rP * Math.cos(ang)).toFixed(5)),
      y: Number((rP * Math.sin(ang)).toFixed(5)),
      z: 0.012 * safeR,
    });

    if (!sWaveBlocked) {
      const rS = safeR * Math.max(coreFrac + 0.02, 1.0 - sag * maxDive * 0.92);
      pointsS.push({
        x: Number((rS * Math.cos(ang)).toFixed(5)),
        y: Number((rS * Math.sin(ang)).toFixed(5)),
        z: 0.014 * safeR,
      });
    } else if (f <= 0.45) {
      // Blocked S-wave terminates right at the liquid outer core boundary
      const rCMB = safeR * Math.max(coreFrac, 1.0 - (f / 0.45) * (1.0 - coreFrac));
      pointsS.push({
        x: Number((rCMB * Math.cos(ang)).toFixed(5)),
        y: Number((rCMB * Math.sin(ang)).toFixed(5)),
        z: 0.014 * safeR,
      });
    }
  }

  return {
    bodyId,
    epicenterDeg: ep,
    receiverAngleDeg: rx,
    angularDistanceDeg: Number(deltaDeg.toFixed(2)),
    pWavePresent,
    pWaveRefracted,
    pWaveShadowZone: inPShadow,
    pWaveTravelTimeSec,
    sWavePresent,
    sWaveBlocked,
    sWaveShadowZone: inSShadow,
    sWaveTravelTimeSec,
    rayCategory,
    pointsP,
    pointsS,
  };
}

export interface SeismicWaveCutawayOverlayProps {
  bodyId: SeismicBodyId | string;
  radius: number;
  epicenterDeg?: number;
  active?: boolean;
}

const SAMPLE_RECEIVER_ANGLES = [35, 70, 95, 120, 155, 175];

const PULSE_BEAD_VERT = /* glsl */ `
  attribute vec3 color;
  uniform float uPointSize;
  varying vec3 vColor;
  void main() {
    vColor = color;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = uPointSize * (12.0 / max(0.5, -mvPos.z));
  }
`;

const PULSE_BEAD_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  void main() {
    vec2 d = gl_PointCoord - vec2(0.5);
    float dist = length(d);
    if (dist > 0.5) discard;
    float glow = 1.0 - smoothstep(0.12, 0.5, dist);
    gl_FragColor = vec4(vColor * (0.9 + 0.4 * glow), clamp(glow * 1.15, 0.0, 1.0));
  }
`;

export const SeismicWaveCutawayOverlay: React.FC<SeismicWaveCutawayOverlayProps> = ({
  bodyId,
  radius,
  epicenterDeg = 90,
  active = true,
}) => {
  const safeR = Number.isFinite(radius) && radius > 0 ? radius : 1.0;

  const objects = useMemo(() => {
    const coreRadiusWorld = getCoreRadiusFraction(bodyId) * safeR;
    const pMat = new THREE.LineBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.72,
    });
    const sDirectMat = new THREE.LineBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.72,
    });
    const sBlockedMat = new THREE.LineBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.55,
    });
    const markerGeo = new THREE.SphereGeometry(safeR * 0.04, 12, 12);
    const markerMat = new THREE.MeshBasicMaterial({ color: '#fde047' });

    const geos: THREE.BufferGeometry[] = [markerGeo];
    const lines: THREE.Line[] = [];
    const tracks: PulseBeadTrack[] = [];

    for (const offset of SAMPLE_RECEIVER_ANGLES) {
      for (const sign of [-1, 1]) {
        const evalRay = evaluateSeismicRayPath(
          bodyId,
          epicenterDeg,
          epicenterDeg + sign * offset,
          safeR
        );
        const pGeo = new THREE.BufferGeometry().setFromPoints(
          evalRay.pointsP.map((pt) => new THREE.Vector3(pt.x, pt.y, pt.z))
        );
        geos.push(pGeo);
        lines.push(new THREE.Line(pGeo, pMat));

        if (evalRay.pointsP.length >= 2) {
          tracks.push({
            points: evalRay.pointsP,
            isSWave: false,
            isBlocked: false,
            phaseOffset: 0,
            speedCyclesPerSec: 0.52,
          });
          tracks.push({
            points: evalRay.pointsP,
            isSWave: false,
            isBlocked: false,
            phaseOffset: 0.5,
            speedCyclesPerSec: 0.52,
          });
        }

        if (evalRay.pointsS.length >= 2) {
          const sGeo = new THREE.BufferGeometry().setFromPoints(
            evalRay.pointsS.map((pt) => new THREE.Vector3(pt.x, pt.y, pt.z))
          );
          geos.push(sGeo);
          lines.push(new THREE.Line(sGeo, evalRay.sWaveBlocked ? sBlockedMat : sDirectMat));

          tracks.push({
            points: evalRay.pointsS,
            isSWave: true,
            isBlocked: evalRay.sWaveBlocked,
            phaseOffset: 0,
            speedCyclesPerSec: 0.3,
          });
        }
      }
    }

    // Animated travelling wavefront pulse beads (P-wave #38bdf8, S-wave #fb923c)
    const beadCount = tracks.length;
    const positions = new Float32Array(beadCount * 3);
    const colors = new Float32Array(beadCount * 3);
    const pColor = new THREE.Color('#38bdf8');
    const sColor = new THREE.Color('#fb923c');

    for (let i = 0; i < beadCount; i++) {
      const tr = tracks[i];
      const pt = tr.points[0];
      positions[i * 3] = pt.x;
      positions[i * 3 + 1] = pt.y;
      positions[i * 3 + 2] = pt.z + 0.004 * safeR;
      const col = tr.isSWave ? sColor : pColor;
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    const pulseGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(positions, 3);
    const colorAttr = new THREE.BufferAttribute(colors, 3);
    pulseGeo.setAttribute('position', posAttr);
    pulseGeo.setAttribute('color', colorAttr);
    geos.push(pulseGeo);

    const pulseMat = new THREE.ShaderMaterial({
      vertexShader: PULSE_BEAD_VERT,
      fragmentShader: PULSE_BEAD_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uPointSize: { value: Math.max(8, safeR * 12) },
      },
    });
    const pulsePoints = new THREE.Points(pulseGeo, pulseMat);

    // Translucent crimson 103..180 deg S-wave shadow-zone limb arcs on both sides
    const epRad = (normalizeDeg(epicenterDeg) * Math.PI) / 180;
    const shadowStartRad = (103 * Math.PI) / 180;
    const shadowSpanRad = ((180 - 103) * Math.PI) / 180;
    const shadowArcGeoPos = new THREE.RingGeometry(
      safeR * 1.006,
      safeR * 1.052,
      28,
      1,
      epRad + shadowStartRad,
      shadowSpanRad
    );
    const shadowArcGeoNeg = new THREE.RingGeometry(
      safeR * 1.006,
      safeR * 1.052,
      28,
      1,
      epRad - Math.PI,
      shadowSpanRad
    );
    geos.push(shadowArcGeoPos, shadowArcGeoNeg);

    const shadowArcMat = new THREE.MeshBasicMaterial({
      color: '#dc2626',
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const epPos: [number, number, number] = [
      safeR * 1.015 * Math.cos(epRad),
      safeR * 1.015 * Math.sin(epRad),
      safeR * 0.02,
    ];

    return {
      coreRadiusWorld,
      geos,
      lines,
      tracks,
      posAttr,
      pulsePoints,
      pulseMat,
      shadowArcGeoPos,
      shadowArcGeoNeg,
      shadowArcMat,
      pMat,
      sDirectMat,
      sBlockedMat,
      markerGeo,
      markerMat,
      epPos,
    };
  }, [bodyId, safeR, epicenterDeg]);

  useEffect(() => {
    return () => {
      objects.geos.forEach((g) => g.dispose());
      objects.pMat.dispose();
      objects.sDirectMat.dispose();
      objects.sBlockedMat.dispose();
      objects.markerMat.dispose();
      objects.pulseMat.dispose();
      objects.shadowArcMat.dispose();
    };
  }, [objects]);

  useFrame((state) => {
    if (!active) return;
    const t = state.clock.elapsedTime;
    const { tracks, posAttr, coreRadiusWorld } = objects;
    const arr = posAttr.array as Float32Array;

    for (let i = 0; i < tracks.length; i++) {
      const tr = tracks[i];
      const pts = tr.points;
      const rawPhase = (t * tr.speedCyclesPerSec + tr.phaseOffset) % 1.0;
      const phase = rawPhase < 0 ? rawPhase + 1.0 : rawPhase;
      // Blocked S-waves linger briefly at rCMB (phase >= 0.8) so the core-mantle stoppage is unmistakable
      const clampedFrac = tr.isBlocked ? Math.min(1.0, phase / 0.8) : phase;
      const scaled = clampedFrac * (pts.length - 1);
      const idx0 = Math.min(pts.length - 2, Math.max(0, Math.floor(scaled)));
      const frac = scaled - idx0;
      const a = pts[idx0];
      const b = pts[idx0 + 1];

      let x = a.x + (b.x - a.x) * frac;
      let y = a.y + (b.y - a.y) * frac;
      const z = a.z + (b.z - a.z) * frac + 0.004 * safeR;

      if (tr.isSWave) {
        const radial = Math.hypot(x, y);
        if (radial > 1e-6 && radial < coreRadiusWorld) {
          const lift = coreRadiusWorld / radial;
          x *= lift;
          y *= lift;
        }
      }

      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;
    }

    posAttr.needsUpdate = true;
  });

  if (!active) return null;

  return (
    <group name={`seismic-overlay-${bodyId}`}>
      <mesh
        geometry={objects.markerGeo}
        material={objects.markerMat}
        position={objects.epPos}
      />
      <mesh
        geometry={objects.shadowArcGeoPos}
        material={objects.shadowArcMat}
        position={[0, 0, safeR * 0.016]}
      />
      <mesh
        geometry={objects.shadowArcGeoNeg}
        material={objects.shadowArcMat}
        position={[0, 0, safeR * 0.016]}
      />
      {objects.lines.map((lineObj, i) => (
        <primitive key={`ray-${i}`} object={lineObj} />
      ))}
      <primitive object={objects.pulsePoints} />
    </group>
  );
};
