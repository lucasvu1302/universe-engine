import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { evaluateRocheTidal } from '@/simulation/cosmic/CompactMergerJetPhysics';
import { useAppStore } from '@/stores/useAppStore';

const DEBRIS_COUNT = 520;

/**
 * Lazy-loaded 3D Lab: Fluid Roche Limit & Tidal Ring Disruption.
 */
export const RocheTidalScene: React.FC = () => {
  const rhoPrimary = useAppStore((s) => s.rochePrimaryDensity);
  const rhoSat = useAppStore((s) => s.rocheSatDensity);
  const orbitRadii = useAppStore((s) => s.rocheOrbitRadii);

  const roche = useMemo(
    () => evaluateRocheTidal(rhoPrimary, rhoSat, orbitRadii),
    [rhoPrimary, rhoSat, orbitRadii]
  );

  const satRef = useRef<THREE.Mesh>(null);
  const debrisRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const debrisSeeds = useMemo(() => {
    const arr = new Float32Array(DEBRIS_COUNT * 3);
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      arr[i * 3 + 0] = (i / DEBRIS_COUNT) * Math.PI * 2;
      arr[i * 3 + 1] = (((i * 19) % 100) / 100 - 0.5) * 0.9; // radial band scatter
      arr[i * 3 + 2] = (((i * 53) % 100) / 100 - 0.5) * 0.25; // thickness y
    }
    return arr;
  }, []);

  const assets = useMemo(() => {
    const planetGeo = new THREE.SphereGeometry(2.4, 32, 24);
    const planetMat = new THREE.MeshStandardMaterial({
      color: '#eab308',
      roughness: 0.65,
      metalness: 0.1,
    });

    const rocheRingGeo = new THREE.RingGeometry(1.0, 1.04, 72);
    const rocheRingMat = new THREE.MeshBasicMaterial({
      color: '#f43f5e',
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const satGeo = new THREE.SphereGeometry(0.62, 22, 16);
    const satMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      roughness: 0.45,
      metalness: 0.1,
    });

    const debrisGeo = new THREE.DodecahedronGeometry(0.11, 0);
    const debrisMat = new THREE.MeshBasicMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.85,
    });

    return { planetGeo, planetMat, rocheRingGeo, rocheRingMat, satGeo, satMat, debrisGeo, debrisMat };
  }, []);

  useEffect(() => {
    return () => {
      assets.planetGeo.dispose();
      assets.planetMat.dispose();
      assets.rocheRingGeo.dispose();
      assets.rocheRingMat.dispose();
      assets.satGeo.dispose();
      assets.satMat.dispose();
      assets.debrisGeo.dispose();
      assets.debrisMat.dispose();
    };
  }, [assets]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const orbitVisual = 2.4 * orbitRadii;
    const isDisrupted = roche.disruptionRatio < 1.0;

    if (satRef.current) {
      const satAngle = t * 0.65;
      satRef.current.position.set(Math.cos(satAngle) * orbitVisual, 0, Math.sin(satAngle) * orbitVisual);
      satRef.current.rotation.y = -satAngle;
      // Tidal ellipsoid elongation pointing toward the primary planet along X after rotation
      const stretch = Math.min(3.5, roche.elongationAxisRatio);
      const bodyVisibility = isDisrupted ? 0.25 : 1.0;
      satRef.current.scale.set(
        stretch * bodyVisibility,
        (1 / Math.sqrt(stretch)) * bodyVisibility,
        (1 / Math.sqrt(stretch)) * bodyVisibility
      );
    }

    const mesh = debrisRef.current;
    if (!mesh) return;

    const spreadFactor = roche.ringParticleSpread;
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      const baseTheta = debrisSeeds[i * 3 + 0];
      const radOffset = debrisSeeds[i * 3 + 1];
      const yOffset = debrisSeeds[i * 3 + 2];

      const r = orbitVisual + radOffset * (0.4 + spreadFactor * 3.8);
      const angularRate = 0.85 / Math.pow(Math.max(1.2, r / 2.4), 1.5);
      const theta = baseTheta + t * angularRate;
      const arcClamp = isDisrupted ? 1.0 : 0.0;

      if (arcClamp === 0 && spreadFactor < 0.05) {
        dummy.scale.setScalar(0.001);
      } else {
        dummy.position.set(Math.cos(theta) * r, yOffset * (1 + spreadFactor), Math.sin(theta) * r);
        dummy.scale.setScalar(0.45 + spreadFactor * 0.85);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  const rocheVisualRadius = 2.4 * roche.rocheLimitRadii;

  return (
    <group name="roche-tidal-rings-scene">
      <ambientLight intensity={0.5} />
      <directionalLight position={[14, 16, 10]} intensity={1.15} />

      <mesh geometry={assets.planetGeo} material={assets.planetMat} raycast={NOOP_RAYCAST} />
      <mesh
        geometry={assets.rocheRingGeo}
        material={assets.rocheRingMat}
        rotation={[Math.PI * 0.5, 0, 0]}
        scale={rocheVisualRadius}
        raycast={NOOP_RAYCAST}
      />
      <mesh ref={satRef} geometry={assets.satGeo} material={assets.satMat} raycast={NOOP_RAYCAST} />
      <instancedMesh
        ref={debrisRef}
        args={[assets.debrisGeo, assets.debrisMat, DEBRIS_COUNT]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};
