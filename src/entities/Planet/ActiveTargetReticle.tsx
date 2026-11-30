import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import {
  CELESTIAL_BODIES,
  computeMoonEquatorialOffset,
  computePerihelionOrbitPosition,
} from '@/data/celestialData';
import { CameraManager } from '@/engine/camera/CameraManager';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { useAppStore } from '@/stores/useAppStore';

/**
 * Single world-space holographic targeting reticle tracking the active `targetId`.
 * Replaces 36 per-planet reticle geometries/materials with one shared instance.
 */
export const ActiveTargetReticle: React.FC = () => {
  const targetId = useAppStore((state) => state.targetId);
  const groupRef = useRef<THREE.Group>(null);

  const scratchPos = useMemo(() => new THREE.Vector3(), []);
  const scratchParentPos = useMemo(() => new THREE.Vector3(), []);
  const scratchOffset = useMemo(() => new THREE.Vector3(), []);

  const gpu = useMemo(() => {
    const outerGeo = new THREE.RingGeometry(1.32, 1.34, 96);
    const innerGeo = new THREE.RingGeometry(1.22, 1.23, 96);
    const outerMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: '#0284c7',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    });
    return { outerGeo, innerGeo, outerMat, innerMat };
  }, []);

  useEffect(() => {
    return () => {
      gpu.outerGeo.dispose();
      gpu.innerGeo.dispose();
      gpu.outerMat.dispose();
      gpu.innerMat.dispose();
    };
  }, [gpu]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const body = targetId ? CELESTIAL_BODIES[targetId] : undefined;
    if (
      !body ||
      body.type === 'constellation' ||
      body.id === 'sun' ||
      body.id === 'blackhole' ||
      body.id === 'pulsar' ||
      body.visualRadius <= 0
    ) {
      group.visible = false;
      return;
    }

    const simTime = SimulationClock.getInstance().simulationTime;
    const cam = CameraManager.getInstance();

    if (body.type === 'moon' && body.parentPlanetId) {
      const parent = CELESTIAL_BODIES[body.parentPlanetId];
      cam.getLiveBodyPosition(body.parentPlanetId, scratchParentPos);
      computeMoonEquatorialOffset(body, parent?.axialTiltDeg ?? 0, simTime, scratchOffset);
      scratchPos.copy(scratchParentPos).add(scratchOffset);
    } else if (
      body.type === 'asteroid' ||
      body.id === 'comet_67p' ||
      body.id === 'dwarf_sedna'
    ) {
      computePerihelionOrbitPosition(body, simTime, scratchPos);
    } else {
      cam.getLiveBodyPosition(body.id, scratchPos);
    }

    const camDist = state.camera.position.distanceTo(scratchPos);
    const shouldShow = camDist > body.visualRadius * 7.2;
    group.visible = shouldShow;
    if (!shouldShow) return;

    group.position.copy(scratchPos);
    group.scale.setScalar(body.visualRadius);
    group.rotation.x = THREE.MathUtils.degToRad(body.axialTiltDeg || 0);
    group.rotation.z += Math.min(delta, 0.05) * 0.48;
  });

  return (
    <group ref={groupRef} visible={false} name="active-target-reticle">
      <mesh
        geometry={gpu.outerGeo}
        material={gpu.outerMat}
        rotation={[Math.PI / 2, 0, 0]}
        raycast={NOOP_RAYCAST}
      />
      <mesh
        geometry={gpu.innerGeo}
        material={gpu.innerMat}
        rotation={[Math.PI / 2, 0, 0]}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};
