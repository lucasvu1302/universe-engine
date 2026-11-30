import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { computeConstellation3DPositions } from '@/simulation/cosmic/StellarParallaxPhysics';
import { useAppStore } from '@/stores/useAppStore';

const MAX_STARS = 48;
const MAX_SEGMENTS = 64;
const FIELD_BG_STARS = 320;

export const StellarParallaxScene: React.FC = () => {
  const constellationId = useAppStore((s) => s.parallaxConstellationId);
  const offsetPc = useAppStore((s) => s.parallaxOffsetPc);
  const annualMotion = useAppStore((s) => s.parallaxAnnualMotion);
  const depthMode = useAppStore((s) => s.parallaxDepthMode);

  const starsRef = useRef<THREE.InstancedMesh>(null);
  const bgStarsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorScratch = useMemo(() => new THREE.Color(), []);
  const annualPhaseRef = useRef(0);

  const staticLayout = useMemo(
    () => computeConstellation3DPositions(constellationId, offsetPc, 0, depthMode),
    [constellationId, offsetPc, depthMode]
  );

  const bgCoords = useMemo(() => {
    const arr = new Float32Array(FIELD_BG_STARS * 3);
    for (let i = 0; i < FIELD_BG_STARS; i++) {
      const a = i * 2.39996;
      const r = 26 + (i % 19) * 1.4;
      arr[i * 3 + 0] = Math.cos(a) * r;
      arr[i * 3 + 1] = Math.sin(i * 1.37) * 14;
      arr[i * 3 + 2] = -14 - ((i * 17) % 30);
    }
    return arr;
  }, []);

  const gpu = useMemo(() => {
    const starGeo = new THREE.SphereGeometry(0.36, 16, 12);
    const starMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.98,
    });

    const bgGeo = new THREE.SphereGeometry(0.08, 6, 6);
    const bgMat = new THREE.MeshBasicMaterial({
      color: '#cbd5e1',
      transparent: true,
      opacity: 0.62,
    });

    const segPos = new Float32Array(MAX_SEGMENTS * 2 * 3);
    const segGeo = new THREE.BufferGeometry();
    segGeo.setAttribute('position', new THREE.BufferAttribute(segPos, 3));
    const segMat = new THREE.LineBasicMaterial({
      color: '#67e8f9',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const segLines = new THREE.LineSegments(segGeo, segMat);
    segLines.raycast = NOOP_RAYCAST;
    segLines.frustumCulled = false;

    const gridHelper = new THREE.GridHelper(32, 16, 0x38bdf8, 0x1e293b);
    gridHelper.position.y = -4.5;
    gridHelper.raycast = NOOP_RAYCAST;

    const solGeo = new THREE.SphereGeometry(0.35, 16, 12);
    const solMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.92,
    });

    return { starGeo, starMat, bgGeo, bgMat, segPos, segGeo, segMat, segLines, gridHelper, solGeo, solMat };
  }, []);

  useEffect(() => {
    const bgMesh = bgStarsRef.current;
    if (bgMesh) {
      for (let i = 0; i < FIELD_BG_STARS; i++) {
        dummy.position.set(bgCoords[i * 3], bgCoords[i * 3 + 1], bgCoords[i * 3 + 2]);
        dummy.scale.setScalar(0.8 + (i % 3) * 0.3);
        dummy.updateMatrix();
        bgMesh.setMatrixAt(i, dummy.matrix);
      }
      bgMesh.instanceMatrix.needsUpdate = true;
    }

    return () => {
      gpu.starGeo.dispose();
      gpu.starMat.dispose();
      gpu.bgGeo.dispose();
      gpu.bgMat.dispose();
      gpu.segGeo.dispose();
      gpu.segMat.dispose();
      gpu.gridHelper.geometry.dispose();
      (gpu.gridHelper.material as THREE.Material).dispose();
      gpu.solGeo.dispose();
      gpu.solMat.dispose();
    };
  }, [gpu, dummy, bgCoords]);

  useFrame((_, delta) => {
    if (annualMotion) {
      annualPhaseRef.current = (annualPhaseRef.current + Math.min(0.05, delta) * 2.2) % (Math.PI * 2);
    } else {
      annualPhaseRef.current = 0;
    }

    const layout = annualMotion
      ? computeConstellation3DPositions(constellationId, offsetPc, annualPhaseRef.current, depthMode)
      : staticLayout;

    const mesh = starsRef.current;
    if (mesh) {
      const count = Math.min(MAX_STARS, layout.stars.length);
      mesh.count = count;
      for (let i = 0; i < count; i++) {
        const st = layout.stars[i];
        dummy.position.set(st.xScene, st.yScene, st.zScene);
        const proximityScale = Math.max(0.55, Math.min(2.1, 16 / Math.sqrt(Math.max(4, st.distancePc))));
        dummy.scale.setScalar(proximityScale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        colorScratch.set(st.color || '#e2e8f0');
        mesh.setColorAt(i, colorScratch);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    const segCount = Math.min(MAX_SEGMENTS, layout.segments.length);
    const arr = gpu.segPos;
    for (let i = 0; i < segCount; i++) {
      const s = layout.segments[i];
      const a = layout.stars[s.aIdx];
      const b = layout.stars[s.bIdx];
      if (!a || !b) continue;
      arr[i * 6 + 0] = a.xScene;
      arr[i * 6 + 1] = a.yScene;
      arr[i * 6 + 2] = a.zScene;
      arr[i * 6 + 3] = b.xScene;
      arr[i * 6 + 4] = b.yScene;
      arr[i * 6 + 5] = b.zScene;
    }
    gpu.segGeo.setDrawRange(0, segCount * 2);
    gpu.segGeo.attributes.position.needsUpdate = true;
  });

  const solMarkerX = -(offsetPc * 0.032);

  return (
    <group name="stellar-parallax-3d-scene">
      <primitive object={gpu.gridHelper} />
      <primitive object={gpu.segLines} />
      <mesh
        position={[solMarkerX, -3.6, 4.5]}
        geometry={gpu.solGeo}
        material={gpu.solMat}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={starsRef}
        args={[gpu.starGeo, gpu.starMat, MAX_STARS]}
        raycast={NOOP_RAYCAST}
        frustumCulled={false}
      />
      <instancedMesh
        ref={bgStarsRef}
        args={[gpu.bgGeo, gpu.bgMat, FIELD_BG_STARS]}
        raycast={NOOP_RAYCAST}
        frustumCulled={false}
      />
    </group>
  );
};
