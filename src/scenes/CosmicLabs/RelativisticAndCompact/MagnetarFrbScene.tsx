import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { useAppStore } from '@/stores/useAppStore';
import { evaluateMagnetarFrb } from '@/simulation/cosmic/MagnetarFrbPhysics';
import { AssetManager } from '@/engine/assets/AssetManager';

const STAR_COUNT = 1200;
const LOOP_COUNT = 8;
const LOOP_PTS = 48;

export const MagnetarFrbScene: React.FC = () => {
  const activeLab = useAppStore((s) => s.activeCosmicLab);
  const logB = useAppStore((s) => s.magnetarLogB);
  const twistDeg = useAppStore((s) => s.magnetarTwistDeg);
  const dm = useAppStore((s) => s.magnetarDM);
  const quakeNonce = useAppStore((s) => s.magnetarQuakeNonce);
  const isTabHidden = useAppStore((s) => s.isTabHidden);
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  const rotorRef = useRef<THREE.Group>(null);
  const shockRef = useRef<THREE.Mesh>(null);
  const lastNonceRef = useRef<number>(quakeNonce);
  const burstProgressRef = useRef<number>(1.0);
  const prevTwistRef = useRef<number>(-1);

  const resources = useMemo(() => {
    const softMap = AssetManager.getInstance().getSoftParticleMap();

    const coreGeo = new THREE.SphereGeometry(2.15, 48, 32);
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#38bdf8',
      emissiveIntensity: 1.6,
      roughness: 0.25,
      metalness: 0.45,
    });

    const crustGeo = new THREE.IcosahedronGeometry(2.2, 2);
    const crustMat = new THREE.MeshBasicMaterial({
      color: '#f43f5e',
      wireframe: true,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const haloGeo = new THREE.SphereGeometry(3.2, 32, 24);
    const haloMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.16,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const beamGeo = new THREE.ConeGeometry(1.55, 18, 24, 1, true);
    beamGeo.translate(0, 9, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#a5f3fc',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const shockGeo = new THREE.SphereGeometry(2.5, 36, 24);
    const shockMat = new THREE.MeshBasicMaterial({
      color: '#f472b6',
      transparent: true,
      opacity: 0,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // 8 Twisted dipole magnetic flux loops
    const loopPositions: Float32Array[] = [];
    const loopGeos: THREE.BufferGeometry[] = [];
    const loopLines: THREE.Line[] = [];
    const loopMat = new THREE.LineBasicMaterial({
      color: '#67e8f9',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (let l = 0; l < LOOP_COUNT; l++) {
      const arr = new Float32Array((LOOP_PTS + 1) * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const line = new THREE.Line(geo, loopMat);
      line.raycast = NOOP_RAYCAST;
      line.frustumCulled = false;
      loopPositions.push(arr);
      loopGeos.push(geo);
      loopLines.push(line);
    }

    // Background stars
    const starPos = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      const u = ((i * 7919) % 10000) / 10000;
      const v = ((i * 3571) % 10000) / 10000;
      const th = u * Math.PI * 2;
      const ph = Math.acos(2 * v - 1);
      const r = 36 + ((i * 193) % 34);
      starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = r * Math.cos(ph);
      starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.48,
      map: softMap,
      color: '#cbd5e1',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return {
      coreGeo,
      coreMat,
      crustGeo,
      crustMat,
      haloGeo,
      haloMat,
      beamGeo,
      beamMat,
      shockGeo,
      shockMat,
      loopPositions,
      loopGeos,
      loopLines,
      loopMat,
      starGeo,
      starMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      resources.coreGeo.dispose();
      resources.coreMat.dispose();
      resources.crustGeo.dispose();
      resources.crustMat.dispose();
      resources.haloGeo.dispose();
      resources.haloMat.dispose();
      resources.beamGeo.dispose();
      resources.beamMat.dispose();
      resources.shockGeo.dispose();
      resources.shockMat.dispose();
      resources.loopGeos.forEach((g) => g.dispose());
      resources.loopMat.dispose();
      resources.starGeo.dispose();
      resources.starMat.dispose();
    };
  }, [resources]);

  useFrame((_, delta) => {
    if (activeLab !== 'magnetar_frb' || isTabHidden) return;
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    const state = evaluateMagnetarFrb(logB, twistDeg, dm);

    if (quakeNonce !== lastNonceRef.current) {
      lastNonceRef.current = quakeNonce;
      burstProgressRef.current = 0;
    }

    if (burstProgressRef.current < 1.0) {
      burstProgressRef.current = Math.min(1.0, burstProgressRef.current + dt * 0.72);
    }

    const p = burstProgressRef.current;
    if (shockRef.current) {
      const activeShock = p < 1.0;
      shockRef.current.visible = activeShock;
      if (activeShock) {
        shockRef.current.scale.setScalar(1.0 + p * 7.8);
        resources.shockMat.opacity = (1 - p) * 0.85;
      }
    }

    if (rotorRef.current && !reducedMotion) {
      rotorRef.current.rotation.y += dt * (0.45 + state.schwingerRatio * 0.012);
    }

    resources.crustMat.opacity = 0.25 + (state.twistDeg / 90) * 0.65 + (p < 0.4 ? 0.35 : 0);
    resources.coreMat.emissiveIntensity = 1.2 + (state.log10B - 13.5) * 0.8 + (p < 0.3 ? 1.4 : 0);

    // Update twisted dipole loops only when twist changes
    if (Math.abs(prevTwistRef.current - state.twistDeg) > 0.05) {
      prevTwistRef.current = state.twistDeg;
      const twistRad = THREE.MathUtils.degToRad(state.twistDeg);
      const rMax = 7.4;

      for (let l = 0; l < LOOP_COUNT; l++) {
        const basePhi = (l / LOOP_COUNT) * Math.PI * 2;
        const arr = resources.loopPositions[l];
        const geo = resources.loopGeos[l];
        for (let i = 0; i <= LOOP_PTS; i++) {
          const theta = 0.14 + (i / LOOP_PTS) * (Math.PI - 0.28);
          const sinT = Math.sin(theta);
          const r = 2.15 + (rMax - 2.15) * sinT * sinT;
          const phi = basePhi + twistRad * Math.cos(theta) * 1.15;
          arr[i * 3] = r * sinT * Math.cos(phi);
          arr[i * 3 + 1] = r * Math.cos(theta);
          arr[i * 3 + 2] = r * sinT * Math.sin(phi);
        }
        geo.attributes.position.needsUpdate = true;
      }
    }
  });

  if (activeLab !== 'magnetar_frb') return null;

  return (
    <group name="magnetar-frb-scene">
      <ambientLight intensity={0.45} />
      <directionalLight position={[12, 16, 14]} intensity={1.1} color="#e0f2fe" />
      <points geometry={resources.starGeo} material={resources.starMat} raycast={NOOP_RAYCAST} />

      <group ref={rotorRef} rotation={[0.28, 0, 0.22]}>
        <mesh geometry={resources.coreGeo} material={resources.coreMat} raycast={NOOP_RAYCAST} />
        <mesh geometry={resources.crustGeo} material={resources.crustMat} raycast={NOOP_RAYCAST} />
        <mesh geometry={resources.haloGeo} material={resources.haloMat} raycast={NOOP_RAYCAST} />
        <mesh geometry={resources.beamGeo} material={resources.beamMat} raycast={NOOP_RAYCAST} />
        <mesh
          geometry={resources.beamGeo}
          material={resources.beamMat}
          rotation={[Math.PI, 0, 0]}
          raycast={NOOP_RAYCAST}
        />
        {resources.loopLines.map((lineObj, idx) => (
          <primitive key={idx} object={lineObj} />
        ))}
      </group>

      <mesh
        ref={shockRef}
        visible={false}
        geometry={resources.shockGeo}
        material={resources.shockMat}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};

export default MagnetarFrbScene;
