import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import {
  getSlingshotPresetMeta,
  solveGravityAssistSequence,
  type SlingshotPresetId,
} from '@/engine/ephemeris/GravityAssistPhysics';

export interface GravityAssistOverlayProps {
  visible?: boolean;
  presetId?: SlingshotPresetId;
  flybyAltitudeRadii?: number;
}

export const GravityAssistOverlay: React.FC<GravityAssistOverlayProps> = ({
  visible = false,
  presetId = 'voyager_2',
  flybyAltitudeRadii = 4.0,
}) => {
  const probeRef = useRef<THREE.Mesh>(null);
  const hazardRingRef = useRef<THREE.Mesh>(null);
  const progressRef = useRef(0);

  const solution = useMemo(
    () => solveGravityAssistSequence(presetId, flybyAltitudeRadii),
    [presetId, flybyAltitudeRadii]
  );

  const presetMeta = useMemo(() => getSlingshotPresetMeta(presetId), [presetId]);

  const flattenedPath = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    for (const leg of solution.legs) {
      for (let i = 0; i < leg.points.length; i++) {
        if (pts.length > 0 && i === 0) continue;
        pts.push(leg.points[i]);
      }
    }
    return pts;
  }, [solution.legs]);

  const gpu = useMemo(() => {
    const legLines: THREE.Line[] = [];
    const legGeos: THREE.BufferGeometry[] = [];
    const legMats: THREE.LineBasicMaterial[] = [];

    const safeColor = new THREE.Color(presetMeta.colorHex);
    const hazardColor = new THREE.Color('#ef4444');
    const amberColor = new THREE.Color('#fbbf24');
    const tmpColor = new THREE.Color();

    solution.legs.forEach((leg, legIdx) => {
      const count = leg.points.length;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const tLeg = solution.legs.length > 1 ? legIdx / (solution.legs.length - 1) : 0;

      for (let i = 0; i < count; i++) {
        const pt = leg.points[i];
        positions[i * 3] = pt[0];
        positions[i * 3 + 1] = pt[1];
        positions[i * 3 + 2] = pt[2];

        const f = count > 1 ? i / (count - 1) : 0;
        if (solution.collisionWarning) {
          tmpColor.copy(amberColor).lerp(hazardColor, 0.35 + 0.65 * f);
        } else {
          tmpColor.copy(safeColor).lerp(amberColor, 0.15 + 0.45 * tLeg);
        }
        colors[i * 3] = tmpColor.r;
        colors[i * 3 + 1] = tmpColor.g;
        colors[i * 3 + 2] = tmpColor.b;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const line = new THREE.Line(geo, mat);
      line.raycast = NOOP_RAYCAST;
      legGeos.push(geo);
      legMats.push(mat);
      legLines.push(line);
    });

    const bPlaneRingGeo = new THREE.RingGeometry(4.2, 5.4, 32);
    const bPlaneSafeMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const bPlaneHazardMat = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const nodeSphereGeo = new THREE.SphereGeometry(1.5, 16, 12);
    const nodeSafeMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    const nodeHazardMat = new THREE.MeshBasicMaterial({ color: '#f43f5e' });

    const probeGeo = new THREE.SphereGeometry(1.8, 16, 12);
    const probeMat = new THREE.MeshBasicMaterial({
      color: solution.collisionWarning ? '#fb7185' : '#fef08a',
    });

    const hazardRingGeo = new THREE.RingGeometry(6.2, 8.0, 36);
    const hazardRingMat = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return {
      legLines,
      legGeos,
      legMats,
      bPlaneRingGeo,
      bPlaneSafeMat,
      bPlaneHazardMat,
      nodeSphereGeo,
      nodeSafeMat,
      nodeHazardMat,
      probeGeo,
      probeMat,
      hazardRingGeo,
      hazardRingMat,
    };
  }, [solution, presetMeta.colorHex]);

  useEffect(() => {
    return () => {
      gpu.legGeos.forEach((g) => g.dispose());
      gpu.legMats.forEach((m) => m.dispose());
      gpu.bPlaneRingGeo.dispose();
      gpu.bPlaneSafeMat.dispose();
      gpu.bPlaneHazardMat.dispose();
      gpu.nodeSphereGeo.dispose();
      gpu.nodeSafeMat.dispose();
      gpu.nodeHazardMat.dispose();
      gpu.probeGeo.dispose();
      gpu.probeMat.dispose();
      gpu.hazardRingGeo.dispose();
      gpu.hazardRingMat.dispose();
    };
  }, [gpu]);

  useFrame((state, delta) => {
    if (!visible) return;
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    progressRef.current = (progressRef.current + dt * 0.14) % 1.0;

    if (probeRef.current?.position && flattenedPath.length >= 2) {
      const scaled = progressRef.current * (flattenedPath.length - 1);
      const idx0 = Math.floor(scaled);
      const idx1 = Math.min(flattenedPath.length - 1, idx0 + 1);
      const alpha = scaled - idx0;
      const p0 = flattenedPath[idx0];
      const p1 = flattenedPath[idx1];
      probeRef.current.position.set(
        p0[0] + (p1[0] - p0[0]) * alpha,
        p0[1] + (p1[1] - p0[1]) * alpha,
        p0[2] + (p1[2] - p0[2]) * alpha
      );
    }

    if (hazardRingRef.current?.scale && solution.collisionWarning) {
      const pulse = 1.0 + Math.sin(state.clock.elapsedTime * 5.0) * 0.18;
      hazardRingRef.current.scale.setScalar(pulse);
    }
  });

  if (!visible) return null;

  const firstHazard = solution.encounters.find((e) => e.collisionRisk) ?? null;

  return (
    <group name="gravity-assist-overlay">
      {gpu.legLines.map((lineObj, idx) => (
        <primitive key={`leg-${idx}`} object={lineObj} />
      ))}

      {solution.encounters.map((enc, idx) => (
        <group key={`${enc.bodyId}-${idx}`} position={enc.position}>
          <mesh
            geometry={gpu.nodeSphereGeo}
            material={enc.collisionRisk ? gpu.nodeHazardMat : gpu.nodeSafeMat}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={gpu.bPlaneRingGeo}
            material={enc.collisionRisk ? gpu.bPlaneHazardMat : gpu.bPlaneSafeMat}
            raycast={NOOP_RAYCAST}
          />
        </group>
      ))}

      {solution.collisionWarning && firstHazard && (
        <mesh
          ref={hazardRingRef}
          position={firstHazard.position}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={gpu.hazardRingGeo}
          material={gpu.hazardRingMat}
          raycast={NOOP_RAYCAST}
        />
      )}

      <mesh
        ref={probeRef}
        position={flattenedPath[0] ?? [68, 0, 0]}
        geometry={gpu.probeGeo}
        material={gpu.probeMat}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};

export default GravityAssistOverlay;
