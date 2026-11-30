import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { computeGalaxyRotationSpeedKms } from '@/simulation/cosmic/DarkMatterHaloPhysics';
import { useAppStore } from '@/stores/useAppStore';

const STAR_COUNT = 900;

/**
 * Lazy-loaded 3D Lab: NFW Dark Matter Halo & Vera Rubin Flat Galaxy Rotation Curve.
 */
export const DarkMatterHaloScene: React.FC = () => {
  const probeKpc = useAppStore((s) => s.dmRadiusKpc);
  const diskMass = useAppStore((s) => s.dmDiskMass10Solar);
  const haloVirial = useAppStore((s) => s.dmHaloVirial10Solar);
  const concentration = useAppStore((s) => s.dmConcentration);

  const starsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorScratch = useMemo(
    () => ({
      coreColor: new THREE.Color('#fde68a'),
      armBlue: new THREE.Color('#60a5fa'),
      temp: new THREE.Color(),
    }),
    []
  );

  const starSeeds = useMemo(() => {
    const arr = new Float32Array(STAR_COUNT * 4);
    for (let i = 0; i < STAR_COUNT; i++) {
      const rKpc = 1.2 + Math.pow((i + 1) / STAR_COUNT, 0.85) * 38.0;
      const armOffset = (i % 2) * Math.PI + rKpc * 0.24;
      const angle = armOffset + (((i * 29) % 100) / 100 - 0.5) * 0.85;
      const y = (((i * 41) % 100) / 100 - 0.5) * (0.65 / (1 + rKpc * 0.15));
      arr[i * 4 + 0] = rKpc;
      arr[i * 4 + 1] = angle;
      arr[i * 4 + 2] = y;
      arr[i * 4 + 3] = i % 2;
    }
    return arr;
  }, []);

  const assets = useMemo(() => {
    const haloGeo = new THREE.SphereGeometry(12.2, 28, 20);
    const haloMat = new THREE.MeshBasicMaterial({
      color: '#8b5cf6',
      transparent: true,
      opacity: 0.14,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const probeRingGeo = new THREE.RingGeometry(0.98, 1.02, 64);
    const probeRingMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const starGeo = new THREE.SphereGeometry(0.085, 6, 6);
    const starMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return { haloGeo, haloMat, probeRingGeo, probeRingMat, starGeo, starMat };
  }, []);

  useEffect(() => {
    return () => {
      assets.haloGeo.dispose();
      assets.haloMat.dispose();
      assets.probeRingGeo.dispose();
      assets.probeRingMat.dispose();
      assets.starGeo.dispose();
      assets.starMat.dispose();
    };
  }, [assets]);

  const starOmegas = useMemo(() => {
    const omegas = new Float32Array(STAR_COUNT);
    for (let i = 0; i < STAR_COUNT; i++) {
      const rKpc = starSeeds[i * 4 + 0];
      const { totalKms } = computeGalaxyRotationSpeedKms(rKpc, diskMass, haloVirial, concentration);
      omegas[i] = (totalKms / 180) / Math.max(1.5, rKpc * 0.35);
    }
    return omegas;
  }, [starSeeds, diskMass, haloVirial, concentration]);

  useFrame(({ clock }) => {
    const mesh = starsRef.current;
    if (!mesh) return;

    const t = clock.getElapsedTime();
    const { coreColor, armBlue, temp: c } = colorScratch;

    for (let i = 0; i < STAR_COUNT; i++) {
      const rKpc = starSeeds[i * 4 + 0];
      const baseAngle = starSeeds[i * 4 + 1];
      const y = starSeeds[i * 4 + 2];

      const omega = starOmegas[i];
      const theta = baseAngle + t * omega;
      const rVisual = rKpc * 0.28;

      dummy.position.set(Math.cos(theta) * rVisual, y, Math.sin(theta) * rVisual);
      dummy.scale.setScalar(rKpc < 6 ? 1.35 : 0.95);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      c.lerpColors(coreColor, armBlue, Math.min(1, rKpc / 22));
      mesh.setColorAt(i, c);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  const haloScale = Math.max(0.75, Math.min(1.45, Math.cbrt(haloVirial / 120)));
  const probeVisualRadius = probeKpc * 0.28;

  return (
    <group name="dark-matter-halo-scene">
      <ambientLight intensity={0.45} />
      <directionalLight position={[10, 14, 10]} intensity={0.9} />

      <mesh geometry={assets.haloGeo} material={assets.haloMat} scale={haloScale} raycast={NOOP_RAYCAST} />
      <mesh
        geometry={assets.probeRingGeo}
        material={assets.probeRingMat}
        rotation={[Math.PI * 0.5, 0, 0]}
        scale={probeVisualRadius}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={starsRef}
        args={[assets.starGeo, assets.starMat, STAR_COUNT]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};
