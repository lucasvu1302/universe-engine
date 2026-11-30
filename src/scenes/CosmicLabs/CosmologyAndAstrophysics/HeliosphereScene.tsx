import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { useAppStore } from '@/stores/useAppStore';
import { evaluateHeliosphereCrossing } from '@/simulation/cosmic/HeliospherePhysics';
import { AssetManager } from '@/engine/assets/AssetManager';

const AU_SCALE = 0.085;
const WIND_COUNT = 520;
const STAR_COUNT = 1000;
const _dummy = new THREE.Object3D();

export const HeliosphereScene: React.FC = () => {
  const activeLab = useAppStore((s) => s.activeCosmicLab);
  const probeAU = useAppStore((s) => s.heliosphereProbeAU);
  const pressure = useAppStore((s) => s.heliosphereSolarWindPressure);
  const ismB = useAppStore((s) => s.heliosphereInterstellarB);
  const isTabHidden = useAppStore((s) => s.isTabHidden);
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  const tsRef = useRef<THREE.Mesh>(null);
  const hpRef = useRef<THREE.Mesh>(null);
  const hWallRef = useRef<THREE.Mesh>(null);
  const voyagerRef = useRef<THREE.Group>(null);
  const particlesRef = useRef<THREE.InstancedMesh>(null);
  const timeRef = useRef<number>(0);

  const resources = useMemo(() => {
    const softMap = AssetManager.getInstance().getSoftParticleMap();

    const sunGeo = new THREE.SphereGeometry(0.45, 24, 18);
    const sunMat = new THREE.MeshBasicMaterial({ color: '#fde047' });

    const tsGeo = new THREE.SphereGeometry(1.0, 40, 28);
    const tsMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      wireframe: true,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const hpGeo = new THREE.SphereGeometry(1.0, 48, 32);
    const hpMat = new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const hWallGeo = new THREE.SphereGeometry(1.0, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.42);
    hWallGeo.rotateZ(Math.PI / 2);
    const hWallMat = new THREE.MeshBasicMaterial({
      color: '#f43f5e',
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const particleGeo = new THREE.SphereGeometry(0.08, 6, 6);
    const particleMat = new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const dishGeo = new THREE.CylinderGeometry(0.32, 0.08, 0.14, 16);
    const dishMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      metalness: 0.5,
      roughness: 0.3,
    });
    const busGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    const busMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      metalness: 0.8,
      roughness: 0.25,
    });
    const boomGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6);
    const boomMat = new THREE.MeshBasicMaterial({ color: '#94a3b8' });

    const starPos = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      const u = ((i * 7919) % 10000) / 10000;
      const v = ((i * 3571) % 10000) / 10000;
      const th = u * Math.PI * 2;
      const ph = Math.acos(2 * v - 1);
      const r = 36 + ((i * 191) % 34);
      starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = r * Math.cos(ph);
      starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.44,
      map: softMap,
      color: '#cbd5e1',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });

    return {
      sunGeo,
      sunMat,
      tsGeo,
      tsMat,
      hpGeo,
      hpMat,
      hWallGeo,
      hWallMat,
      particleGeo,
      particleMat,
      dishGeo,
      dishMat,
      busGeo,
      busMat,
      boomGeo,
      boomMat,
      starGeo,
      starMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      resources.sunGeo.dispose();
      resources.sunMat.dispose();
      resources.tsGeo.dispose();
      resources.tsMat.dispose();
      resources.hpGeo.dispose();
      resources.hpMat.dispose();
      resources.hWallGeo.dispose();
      resources.hWallMat.dispose();
      resources.particleGeo.dispose();
      resources.particleMat.dispose();
      resources.dishGeo.dispose();
      resources.dishMat.dispose();
      resources.busGeo.dispose();
      resources.busMat.dispose();
      resources.boomGeo.dispose();
      resources.boomMat.dispose();
      resources.starGeo.dispose();
      resources.starMat.dispose();
    };
  }, [resources]);

  useFrame((_, delta) => {
    if (activeLab !== 'heliosphere_voyager' || isTabHidden) return;
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    if (!reducedMotion) {
      timeRef.current += dt;
    }
    const t = timeRef.current;
    const st = evaluateHeliosphereCrossing(probeAU, pressure, ismB);

    const tsVis = st.terminationShockAU * AU_SCALE;
    const hpVis = st.heliopauseAU * AU_SCALE;
    const wallVis = st.hydrogenWallAU * AU_SCALE;

    if (tsRef.current) {
      tsRef.current.scale.set(tsVis, tsVis * 0.92, tsVis * 0.92);
      tsRef.current.position.set(tsVis * 0.14, 0, 0);
    }
    if (hpRef.current) {
      hpRef.current.scale.set(hpVis * 1.48, hpVis * 0.96, hpVis * 0.96);
      hpRef.current.position.set(hpVis * 0.42, 0, 0);
    }
    if (hWallRef.current) {
      hWallRef.current.scale.setScalar(wallVis);
      hWallRef.current.position.set(0, 0, 0);
    }

    if (voyagerRef.current) {
      // Voyager flies nose-ward (-X, slight +Y)
      const pVis = st.probeAU * AU_SCALE;
      voyagerRef.current.position.set(-pVis * 0.94, pVis * 0.26, 0);
      voyagerRef.current.rotation.z = -0.35;
    }

    if (particlesRef.current) {
      for (let i = 0; i < WIND_COUNT; i++) {
        const isISM = i % 3 === 0;
        const seedA = ((i * 733) % 1000) / 1000;
        const seedB = ((i * 197) % 1000) / 1000;
        if (!isISM) {
          // Solar wind streaming outward and sweeping down the heliotail (+X)
          const cycle = (t * 0.35 + seedA) % 1.0;
          const r = cycle * hpVis * 1.1;
          const theta = seedB * Math.PI * 2;
          const phi = Math.acos(2 * (((i * 313) % 1000) / 1000) - 1);
          const x = Math.cos(phi) * r + cycle * cycle * 4.5;
          const y = Math.sin(phi) * Math.sin(theta) * r * 0.85;
          const z = Math.sin(phi) * Math.cos(theta) * r * 0.85;
          _dummy.position.set(x, y, z);
          _dummy.scale.setScalar(0.85);
        } else {
          // Interstellar plasma draping past the nose (-X -> +X)
          const x = -19 + ((t * 4.2 + seedA * 38) % 38);
          const impactR = 3.2 + seedB * 9.5;
          const ang = (i * 2.399) % (Math.PI * 2);
          const bow = x < 0 ? 1 + Math.max(0, 1 + x / 18) * 0.35 : 1.0;
          _dummy.position.set(x, Math.sin(ang) * impactR * bow, Math.cos(ang) * impactR * bow);
          _dummy.scale.setScalar(1.05);
        }
        _dummy.updateMatrix();
        particlesRef.current.setMatrixAt(i, _dummy.matrix);
      }
      particlesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  if (activeLab !== 'heliosphere_voyager') return null;

  return (
    <group name="heliosphere-voyager-scene">
      <ambientLight intensity={0.48} />
      <directionalLight position={[-12, 10, 14]} intensity={1.1} color="#e0f2fe" />
      <points geometry={resources.starGeo} material={resources.starMat} raycast={NOOP_RAYCAST} />

      <mesh geometry={resources.sunGeo} material={resources.sunMat} raycast={NOOP_RAYCAST} />
      <mesh ref={tsRef} geometry={resources.tsGeo} material={resources.tsMat} raycast={NOOP_RAYCAST} />
      <mesh ref={hpRef} geometry={resources.hpGeo} material={resources.hpMat} raycast={NOOP_RAYCAST} />
      <mesh ref={hWallRef} geometry={resources.hWallGeo} material={resources.hWallMat} raycast={NOOP_RAYCAST} />

      <instancedMesh
        ref={particlesRef}
        args={[resources.particleGeo, resources.particleMat, WIND_COUNT]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />

      <group ref={voyagerRef}>
        <mesh geometry={resources.busGeo} material={resources.busMat} raycast={NOOP_RAYCAST} />
        <mesh position={[0, 0.16, 0]} geometry={resources.dishGeo} material={resources.dishMat} raycast={NOOP_RAYCAST} />
        <mesh position={[0.45, 0, 0]} rotation={[0, 0, Math.PI / 2]} geometry={resources.boomGeo} material={resources.boomMat} raycast={NOOP_RAYCAST} />
      </group>
    </group>
  );
};
