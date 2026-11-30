import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { CELESTIAL_BODIES } from '@/data/celestialData';

const EXTRA_SPIN_SPECS: Record<
  string,
  { dayLengthHours: number; axialTiltDeg: number; diameterKm: number; color: string }
> = {
  dwarf_quaoar: { dayLengthHours: 17.68, axialTiltDeg: 7.9, diameterKm: 1110, color: '#94a3b8' },
};

export interface SpinTiltMetrics {
  bodyId: string;
  dayLengthHours: number;
  axialTiltDeg: number;
  angularVelRadS: number;
  retrograde: boolean;
  equatorialSpeedKmH: number;
}

export function computeSpinTiltMetrics(bodyId: string): SpinTiltMetrics {
  const body = CELESTIAL_BODIES[bodyId];
  const extra = EXTRA_SPIN_SPECS[bodyId];
  const dayHours = Math.max(0.5, Math.abs(body?.dayLengthHours ?? extra?.dayLengthHours ?? 24));
  const tilt = body?.axialTiltDeg ?? extra?.axialTiltDeg ?? 0;
  const diameterKm = body?.diameterKm ?? extra?.diameterKm ?? 12742;
  const retrograde = (body?.rotationSpeed ?? 1) < 0 || tilt > 90;

  // Scaled visual angular velocity so 24h = 0.6 rad/s, Haumea 3.92h spins ~6x faster
  const speedMag = (24 / dayHours) * 0.6;
  const angularVelRadS = Number((retrograde ? -speedMag : speedMag).toFixed(4));
  const equatorialSpeedKmH = Number(((Math.PI * diameterKm) / dayHours).toFixed(1));

  return {
    bodyId,
    dayLengthHours: dayHours,
    axialTiltDeg: tilt,
    angularVelRadS,
    retrograde,
    equatorialSpeedKmH,
  };
}

export interface SpinTiltTurntableProps {
  bodyIds: string[];
}

const TurntableBody: React.FC<{
  bodyId: string;
  positionX: number;
  sphereGeo: THREE.SphereGeometry;
  axisGeo: THREE.CylinderGeometry;
  axisMat: THREE.MeshBasicMaterial;
}> = ({ bodyId, positionX, sphereGeo, axisGeo, axisMat }) => {
  const spinRef = useRef<THREE.Mesh>(null);
  const metrics = useMemo(() => computeSpinTiltMetrics(bodyId), [bodyId]);
  const color = CELESTIAL_BODIES[bodyId]?.color ?? EXTRA_SPIN_SPECS[bodyId]?.color ?? '#94a3b8';

  const bodyMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.65,
        metalness: 0.1,
        wireframe: false,
      }),
    [color]
  );

  useEffect(() => {
    return () => {
      bodyMat.dispose();
    };
  }, [bodyMat]);

  useFrame((_state, delta) => {
    if (!spinRef.current) return;
    spinRef.current.rotation.y += Math.min(delta, 0.05) * metrics.angularVelRadS;
  });

  const tiltRad = THREE.MathUtils.degToRad(metrics.axialTiltDeg);

  return (
    <group position={[positionX, 0, 0]} rotation={[0, 0, -tiltRad]}>
      <mesh ref={spinRef} geometry={sphereGeo} material={bodyMat} scale={2.4} raycast={NOOP_RAYCAST} />
      <mesh geometry={axisGeo} material={axisMat} raycast={NOOP_RAYCAST} />
    </group>
  );
};

export const SpinTiltTurntable: React.FC<SpinTiltTurntableProps> = ({ bodyIds }) => {
  const shown = useMemo(
    () => (bodyIds.length > 0 ? bodyIds.slice(0, 6) : ['venus', 'earth', 'jupiter', 'uranus', 'dwarf_haumea']),
    [bodyIds]
  );

  const shared = useMemo(() => {
    const sphereGeo = new THREE.SphereGeometry(1, 32, 24);
    const axisGeo = new THREE.CylinderGeometry(0.05, 0.05, 6.8, 12);
    const axisMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.75 });
    return { sphereGeo, axisGeo, axisMat };
  }, []);

  useEffect(() => {
    return () => {
      shared.sphereGeo.dispose();
      shared.axisGeo.dispose();
      shared.axisMat.dispose();
    };
  }, [shared]);

  const spacing = 8.2;
  const startX = -((shown.length - 1) * spacing) / 2;

  return (
    <group name="spin-tilt-turntable">
      {shown.map((id, idx) => (
        <TurntableBody
          key={id}
          bodyId={id}
          positionX={startX + idx * spacing}
          sphereGeo={shared.sphereGeo}
          axisGeo={shared.axisGeo}
          axisMat={shared.axisMat}
        />
      ))}
    </group>
  );
};

export default SpinTiltTurntable;
