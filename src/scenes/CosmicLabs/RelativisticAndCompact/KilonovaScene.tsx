import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { evaluateKilonova } from '@/simulation/cosmic/CompactMergerJetPhysics';
import { useAppStore } from '@/stores/useAppStore';

const EJECTA_COUNT = 640;

/**
 * Lazy-loaded 3D Lab: Binary Neutron Star Kilonova Merger & r-Process Alchemy.
 */
export const KilonovaScene: React.FC = () => {
  const daysAfterMerger = useAppStore((s) => s.kilonovaDays);
  const lanthanideFraction = useAppStore((s) => s.kilonovaLanthanide);
  const ejectaMassSolar = useAppStore((s) => s.kilonovaEjectaSolar);

  const kn = useMemo(
    () => evaluateKilonova(daysAfterMerger, lanthanideFraction, ejectaMassSolar),
    [daysAfterMerger, lanthanideFraction, ejectaMassSolar]
  );

  const cloudRef = useRef<THREE.InstancedMesh>(null);
  const jetTopRef = useRef<THREE.Mesh>(null);
  const jetBottomRef = useRef<THREE.Mesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorScratch = useMemo(
    () => ({
      blue: new THREE.Color('#60a5fa'),
      gold: new THREE.Color('#fbbf24'),
      red: new THREE.Color('#ef4444'),
      temp: new THREE.Color(),
    }),
    []
  );

  const particleSeeds = useMemo(() => {
    const arr = new Float32Array(EJECTA_COUNT * 4);
    for (let i = 0; i < EJECTA_COUNT; i++) {
      // Deterministic spherical Fibonacci distribution
      const t = (i + 0.5) / EJECTA_COUNT;
      const phi = Math.acos(1 - 2 * t);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const equatorialWeight = Math.abs(Math.sin(phi));
      arr[i * 4 + 0] = Math.sin(phi) * Math.cos(theta);
      arr[i * 4 + 1] = Math.cos(phi);
      arr[i * 4 + 2] = Math.sin(phi) * Math.sin(theta);
      arr[i * 4 + 3] = 0.5 + 0.7 * equatorialWeight; // equatorial torus heavier in lanthanides
    }
    return arr;
  }, []);

  const assets = useMemo(() => {
    const remGeo = new THREE.SphereGeometry(0.85, 28, 22);
    const remMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe' });

    const particleGeo = new THREE.IcosahedronGeometry(0.16, 0);
    const particleMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const jetGeo = new THREE.ConeGeometry(1.15, 11.5, 20, 1, true);
    const jetMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const waveGeo = new THREE.TorusGeometry(4.2, 0.06, 12, 72);
    const waveMat = new THREE.MeshBasicMaterial({
      color: '#a78bfa',
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return { remGeo, remMat, particleGeo, particleMat, jetGeo, jetMat, waveGeo, waveMat };
  }, []);

  useEffect(() => {
    return () => {
      assets.remGeo.dispose();
      assets.remMat.dispose();
      assets.particleGeo.dispose();
      assets.particleMat.dispose();
      assets.jetGeo.dispose();
      assets.jetMat.dispose();
      assets.waveGeo.dispose();
      assets.waveMat.dispose();
    };
  }, [assets]);

  useFrame(({ clock }) => {
    const mesh = cloudRef.current;
    if (!mesh) return;

    const elapsed = clock.getElapsedTime();
    const expansion = 1.4 + Math.min(7.5, Math.pow(daysAfterMerger, 0.55) * 2.1);
    const spin = elapsed * 0.28;
    const cosS = Math.cos(spin);
    const sinS = Math.sin(spin);
    const { blue: blueColor, gold: goldColor, red: redColor, temp: tempColor } = colorScratch;

    for (let i = 0; i < EJECTA_COUNT; i++) {
      const dx = particleSeeds[i * 4 + 0];
      const dy = particleSeeds[i * 4 + 1];
      const dz = particleSeeds[i * 4 + 2];
      const radialBias = particleSeeds[i * 4 + 3];

      const rx = dx * cosS - dz * sinS;
      const rz = dx * sinS + dz * cosS;
      const dist = expansion * (0.55 + radialBias * 0.65);

      dummy.position.set(rx * dist, dy * dist * 0.72, rz * dist);
      const scale = (0.75 + radialBias * 0.6) * Math.min(1.8, 0.7 + ejectaMassSolar * 8);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      // Polar ejecta stay hotter/bluer; equatorial lanthanide-rich torus cools gold -> red
      const polarFactor = Math.abs(dy);
      const redness = Math.min(1, kn.colorShiftBlueToRed * (1.25 - polarFactor * 0.55));
      if (redness < 0.5) {
        tempColor.lerpColors(blueColor, goldColor, redness * 2);
      } else {
        tempColor.lerpColors(goldColor, redColor, (redness - 0.5) * 2);
      }
      mesh.setColorAt(i, tempColor);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    const jetFade = Math.max(0.08, 1 - daysAfterMerger * 0.09);
    assets.jetMat.opacity = 0.5 * jetFade;
    if (jetTopRef.current) jetTopRef.current.scale.set(1, 0.7 + jetFade * 0.6, 1);
    if (jetBottomRef.current) jetBottomRef.current.scale.set(1, 0.7 + jetFade * 0.6, 1);
  });

  return (
    <group name="kilonova-rprocess-scene">
      <ambientLight intensity={0.45} />
      <directionalLight position={[12, 18, 10]} intensity={1.1} />

      {/* Central post-merger hypermassive neutron star / black hole remnant */}
      <mesh geometry={assets.remGeo} material={assets.remMat} raycast={NOOP_RAYCAST} />

      {/* Relativistic polar short-GRB jets */}
      <mesh
        ref={jetTopRef}
        geometry={assets.jetGeo}
        material={assets.jetMat}
        position={[0, 5.8, 0]}
        rotation={[Math.PI, 0, 0]}
        raycast={NOOP_RAYCAST}
      />
      <mesh
        ref={jetBottomRef}
        geometry={assets.jetGeo}
        material={assets.jetMat}
        position={[0, -5.8, 0]}
        raycast={NOOP_RAYCAST}
      />

      {/* Quadrupole gravitational-wave ripple ring */}
      <mesh
        geometry={assets.waveGeo}
        material={assets.waveMat}
        rotation={[Math.PI * 0.5, 0, 0]}
        raycast={NOOP_RAYCAST}
      />

      {/* r-Process ejecta cloud */}
      <instancedMesh
        ref={cloudRef}
        args={[assets.particleGeo, assets.particleMat, EJECTA_COUNT]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};
