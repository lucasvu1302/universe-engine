import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { CameraManager } from '@/engine/camera/CameraManager';
import { useAppStore } from '@/stores/useAppStore';

const SECTOR_SEGMENTS = 48;
const _posA = new THREE.Vector3();
const _posB = new THREE.Vector3();

export const AlignmentSightlinesOverlay: React.FC = () => {
  const primaryId = useAppStore((s) => s.alignmentPrimaryId);
  const targetId = useAppStore((s) => s.alignmentTargetId);

  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);

  const gpu = useMemo(() => {
    const raysPos = new Float32Array(6 * 3); // 3 line segments: Sun->A, Sun->B, A->B
    const raysGeo = new THREE.BufferGeometry();
    raysGeo.setAttribute('position', new THREE.BufferAttribute(raysPos, 3));

    const raysMat = new THREE.LineBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const raysLine = new THREE.LineSegments(raysGeo, raysMat);
    raysLine.raycast = NOOP_RAYCAST;
    raysLine.frustumCulled = false;

    const sectorPos = new Float32Array((SECTOR_SEGMENTS + 1) * 3);
    const sectorGeo = new THREE.BufferGeometry();
    sectorGeo.setAttribute('position', new THREE.BufferAttribute(sectorPos, 3));

    const sectorMat = new THREE.LineBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sectorLine = new THREE.Line(sectorGeo, sectorMat);
    sectorLine.raycast = NOOP_RAYCAST;
    sectorLine.frustumCulled = false;

    const ringGeo = new THREE.RingGeometry(2.8, 3.6, 32);
    const ringMatA = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMatB = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return { raysPos, raysGeo, raysMat, raysLine, sectorPos, sectorGeo, sectorMat, sectorLine, ringGeo, ringMatA, ringMatB };
  }, []);

  useEffect(() => {
    return () => {
      gpu.raysGeo.dispose();
      gpu.raysMat.dispose();
      gpu.sectorGeo.dispose();
      gpu.sectorMat.dispose();
      gpu.ringGeo.dispose();
      gpu.ringMatA.dispose();
      gpu.ringMatB.dispose();
    };
  }, [gpu]);

  useFrame((state) => {
    const cam = CameraManager.getInstance();
    cam.getLiveBodyPosition(primaryId, _posA);
    cam.getLiveBodyPosition(targetId, _posB);

    const arr = gpu.raysPos;
    // Sun (0,0,0) -> Primary
    arr[0] = 0; arr[1] = 0; arr[2] = 0;
    arr[3] = _posA.x; arr[4] = _posA.y; arr[5] = _posA.z;
    // Sun (0,0,0) -> Target
    arr[6] = 0; arr[7] = 0; arr[8] = 0;
    arr[9] = _posB.x; arr[10] = _posB.y; arr[11] = _posB.z;
    // Primary -> Target chord
    arr[12] = _posA.x; arr[13] = _posA.y; arr[14] = _posA.z;
    arr[15] = _posB.x; arr[16] = _posB.y; arr[17] = _posB.z;
    gpu.raysGeo.attributes.position.needsUpdate = true;

    // Shortest-arc heliocentric phase sector at r = 24
    const angA = Math.atan2(_posA.z, _posA.x);
    let angB = Math.atan2(_posB.z, _posB.x);
    let diff = angB - angA;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    angB = angA + diff;

    const rArc = 24.0;
    const sArr = gpu.sectorPos;
    for (let i = 0; i <= SECTOR_SEGMENTS; i++) {
      const a = angA + (angB - angA) * (i / SECTOR_SEGMENTS);
      sArr[i * 3] = Math.cos(a) * rArc;
      sArr[i * 3 + 1] = 0.25;
      sArr[i * 3 + 2] = Math.sin(a) * rArc;
    }
    gpu.sectorGeo.attributes.position.needsUpdate = true;

    const pulse = 1.0 + Math.sin(state.clock.elapsedTime * 3.0) * 0.18;
    if (ringARef.current) {
      ringARef.current.position.copy(_posA);
      ringARef.current.scale.setScalar(pulse);
    }
    if (ringBRef.current) {
      ringBRef.current.position.copy(_posB);
      ringBRef.current.scale.setScalar(pulse);
    }
  });

  return (
    <group name="alignment-sightlines-overlay">
      <primitive object={gpu.raysLine} />
      <primitive object={gpu.sectorLine} />
      <mesh
        ref={ringARef}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={gpu.ringGeo}
        material={gpu.ringMatA}
        raycast={NOOP_RAYCAST}
      />
      <mesh
        ref={ringBRef}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={gpu.ringGeo}
        material={gpu.ringMatB}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};
