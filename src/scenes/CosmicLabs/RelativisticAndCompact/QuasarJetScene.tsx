import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { evaluateQuasarJet } from '@/simulation/cosmic/CompactMergerJetPhysics';
import { useAppStore } from '@/stores/useAppStore';

const KNOT_COUNT = 240;

/**
 * Lazy-loaded 3D Lab: Quasar AGN Relativistic Jet & Doppler Beaming Asymmetry.
 */
export const QuasarJetScene: React.FC = () => {
  const betaC = useAppStore((s) => s.quasarBetaC);
  const viewingDeg = useAppStore((s) => s.quasarViewingDeg);
  const bhMassBil = useAppStore((s) => s.quasarMassBil);

  const jetState = useMemo(
    () => evaluateQuasarJet(betaC, viewingDeg, bhMassBil),
    [betaC, viewingDeg, bhMassBil]
  );

  const knotsRef = useRef<THREE.InstancedMesh>(null);
  const assemblyRef = useRef<THREE.Group>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorScratch = useMemo(
    () => ({
      hotBlue: new THREE.Color('#38bdf8'),
      coreWhite: new THREE.Color('#f8fafc'),
      dimRed: new THREE.Color('#7f1d1d'),
      temp: new THREE.Color(),
    }),
    []
  );

  const knotSeeds = useMemo(() => {
    const arr = new Float32Array(KNOT_COUNT * 3);
    for (let i = 0; i < KNOT_COUNT; i++) {
      arr[i * 3 + 0] = (i % 2 === 0 ? 1 : -1); // approaching (+1) vs receding (-1)
      arr[i * 3 + 1] = ((i * 73) % 100) / 100; // phase along jet [0..1)
      arr[i * 3 + 2] = ((i * 37) % 100) / 100; // radial jitter
    }
    return arr;
  }, []);

  const assets = useMemo(() => {
    const bhGeo = new THREE.SphereGeometry(1.35, 32, 24);
    const bhMat = new THREE.MeshBasicMaterial({ color: '#050814' });

    const photonGeo = new THREE.TorusGeometry(1.68, 0.08, 12, 64);
    const photonMat = new THREE.MeshBasicMaterial({
      color: '#fde68a',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });

    const diskGeo = new THREE.RingGeometry(2.1, 6.2, 64);
    const diskMat = new THREE.MeshBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const knotGeo = new THREE.SphereGeometry(0.18, 10, 8);
    const knotMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return { bhGeo, bhMat, photonGeo, photonMat, diskGeo, diskMat, knotGeo, knotMat };
  }, []);

  useEffect(() => {
    return () => {
      assets.bhGeo.dispose();
      assets.bhMat.dispose();
      assets.photonGeo.dispose();
      assets.photonMat.dispose();
      assets.diskGeo.dispose();
      assets.diskMat.dispose();
      assets.knotGeo.dispose();
      assets.knotMat.dispose();
    };
  }, [assets]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (assemblyRef.current) {
      // Tilt jet axis based on viewing angle so 5 deg leans almost straight toward viewer
      const tiltFromZ = THREE.MathUtils.degToRad(90 - viewingDeg);
      assemblyRef.current.rotation.set(tiltFromZ * 0.72, t * 0.08, 0.18);
    }

    const mesh = knotsRef.current;
    if (!mesh) return;

    const approachBoost = Math.min(2.4, Math.log10(Math.max(10, jetState.fluxBoostRatio)) * 0.42);
    const { hotBlue, coreWhite, dimRed, temp: c } = colorScratch;

    for (let i = 0; i < KNOT_COUNT; i++) {
      const sign = knotSeeds[i * 3 + 0];
      const phase0 = knotSeeds[i * 3 + 1];
      const jitter = knotSeeds[i * 3 + 2];
      const speed = 0.25 + betaC * 0.45;
      const distNorm = (phase0 + t * speed) % 1;
      const y = sign * (1.5 + distNorm * 12.5);
      const coneSpread = (0.14 + distNorm * 0.85) * jitter;
      const angle = i * 2.399 + t * 1.4;

      dummy.position.set(Math.cos(angle) * coneSpread, y, Math.sin(angle) * coneSpread);
      const scale =
        sign > 0
          ? (0.55 + approachBoost * 0.45) * (1 - distNorm * 0.45)
          : Math.max(0.22, 0.6 - approachBoost * 0.14) * (1 - distNorm * 0.5);
      dummy.scale.set(scale, scale * 2.2, scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      if (sign > 0) {
        c.lerpColors(coreWhite, hotBlue, distNorm * 0.75);
      } else {
        c.lerpColors(hotBlue, dimRed, Math.min(1, 0.35 + approachBoost * 0.25));
      }
      mesh.setColorAt(i, c);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  const bhScale = Math.max(0.75, Math.min(1.5, 0.7 + Math.cbrt(bhMassBil) * 0.35));

  return (
    <group name="quasar-agn-jet-scene">
      <ambientLight intensity={0.4} />
      <directionalLight position={[10, 12, 8]} intensity={0.9} />

      <group ref={assemblyRef}>
        <mesh geometry={assets.bhGeo} material={assets.bhMat} scale={bhScale} raycast={NOOP_RAYCAST} />
        <mesh geometry={assets.photonGeo} material={assets.photonMat} scale={bhScale} raycast={NOOP_RAYCAST} />
        <mesh
          geometry={assets.diskGeo}
          material={assets.diskMat}
          rotation={[Math.PI * 0.5, 0, 0]}
          raycast={NOOP_RAYCAST}
        />
        <instancedMesh
          ref={knotsRef}
          args={[assets.knotGeo, assets.knotMat, KNOT_COUNT]}
          frustumCulled={false}
          raycast={NOOP_RAYCAST}
        />
      </group>
    </group>
  );
};
