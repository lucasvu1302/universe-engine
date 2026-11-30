import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { useAppStore } from '@/stores/useAppStore';
import { evaluateLagrangeSystem, evaluateRochePotential } from '@/simulation/cosmic/LagrangeKirkwoodPhysics';
import { AssetManager } from '@/engine/assets/AssetManager';

const WORLD_SCALE = 8.4;
const TROJAN_COUNT = 160;
const GRID_SEGS = 48;
const _dummy = new THREE.Object3D();

export const LagrangeTrojanScene: React.FC = () => {
  const activeLab = useAppStore((s) => s.activeCosmicLab);
  const mu = useAppStore((s) => s.lagrangeMu);
  const subMode = useAppStore((s) => s.lagrangeSubMode);
  const showPotential = useAppStore((s) => s.lagrangeShowPotential);
  const isTabHidden = useAppStore((s) => s.isTabHidden);
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  const primaryRef = useRef<THREE.Mesh>(null);
  const secondaryRef = useRef<THREE.Mesh>(null);
  const beaconsRef = useRef<THREE.Group>(null);
  const trojansRef = useRef<THREE.InstancedMesh>(null);
  const haloCraftRef = useRef<THREE.Mesh>(null);
  const phaseRef = useRef<number>(0);
  const lastPotentialMuRef = useRef<number>(-1);

  const resources = useMemo(() => {
    const softMap = AssetManager.getInstance().getSoftParticleMap();

    const primaryGeo = new THREE.SphereGeometry(1.15, 32, 24);
    const primaryMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 1.4,
      roughness: 0.35,
    });

    const secondaryGeo = new THREE.SphereGeometry(0.56, 28, 20);
    const secondaryMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.35,
      roughness: 0.45,
    });

    const orbitRingGeo = new THREE.TorusGeometry(WORLD_SCALE, 0.03, 10, 128);
    const orbitRingMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    });

    const beaconGeo = new THREE.OctahedronGeometry(0.24, 0);
    const beaconStableMat = new THREE.MeshBasicMaterial({ color: '#34d399' });
    const beaconCollinearMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
    const beaconChaosMat = new THREE.MeshBasicMaterial({ color: '#fb7185' });

    const trojanGeo = new THREE.DodecahedronGeometry(0.11, 0);
    const trojanMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.85,
      metalness: 0.15,
      emissive: '#0ea5e9',
      emissiveIntensity: 0.12,
    });

    const haloLoopGeo = new THREE.TorusGeometry(0.95, 0.028, 10, 64);
    const haloLoopMat = new THREE.MeshBasicMaterial({
      color: '#f472b6',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const craftGeo = new THREE.BoxGeometry(0.26, 0.16, 0.32);
    const craftMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      metalness: 0.8,
      roughness: 0.25,
      emissive: '#ca8a04',
      emissiveIntensity: 0.4,
    });

    const potentialGeo = new THREE.PlaneGeometry(32, 32, GRID_SEGS, GRID_SEGS);
    potentialGeo.rotateX(-Math.PI / 2);
    const potentialMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      wireframe: true,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });

    const starPos = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) {
      const u = ((i * 7919) % 10000) / 10000;
      const v = ((i * 3571) % 10000) / 10000;
      const th = u * Math.PI * 2;
      const ph = Math.acos(2 * v - 1);
      const r = 34 + ((i * 173) % 30);
      starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = r * Math.cos(ph);
      starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.45,
      map: softMap,
      color: '#cbd5e1',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });

    return {
      primaryGeo,
      primaryMat,
      secondaryGeo,
      secondaryMat,
      orbitRingGeo,
      orbitRingMat,
      beaconGeo,
      beaconStableMat,
      beaconCollinearMat,
      beaconChaosMat,
      trojanGeo,
      trojanMat,
      haloLoopGeo,
      haloLoopMat,
      craftGeo,
      craftMat,
      potentialGeo,
      potentialMat,
      starGeo,
      starMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      resources.primaryGeo.dispose();
      resources.primaryMat.dispose();
      resources.secondaryGeo.dispose();
      resources.secondaryMat.dispose();
      resources.orbitRingGeo.dispose();
      resources.orbitRingMat.dispose();
      resources.beaconGeo.dispose();
      resources.beaconStableMat.dispose();
      resources.beaconCollinearMat.dispose();
      resources.beaconChaosMat.dispose();
      resources.trojanGeo.dispose();
      resources.trojanMat.dispose();
      resources.haloLoopGeo.dispose();
      resources.haloLoopMat.dispose();
      resources.craftGeo.dispose();
      resources.craftMat.dispose();
      resources.potentialGeo.dispose();
      resources.potentialMat.dispose();
      resources.starGeo.dispose();
      resources.starMat.dispose();
    };
  }, [resources]);

  useFrame((_, delta) => {
    if (activeLab !== 'lagrange_trojans' || isTabHidden) return;
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    if (!reducedMotion) {
      phaseRef.current += dt;
    }
    const t = phaseRef.current;
    const sys = evaluateLagrangeSystem(mu);

    // Sculpt Roche Potential sheet when mu changes
    if (Math.abs(lastPotentialMuRef.current - sys.mu) > 1e-5) {
      lastPotentialMuRef.current = sys.mu;
      const posAttr = resources.potentialGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const wx = posAttr.getX(i);
        const wz = posAttr.getZ(i);
        const pot = evaluateRochePotential(wx / WORLD_SCALE, wz / WORLD_SCALE, sys.mu);
        const yHeight = -Math.min(4.6, (pot - 1.45) * 0.95) - 1.2;
        posAttr.setY(i, yHeight);
      }
      posAttr.needsUpdate = true;
    }

    if (primaryRef.current) {
      primaryRef.current.position.set(sys.primary.x * WORLD_SCALE, 0, sys.primary.z * WORLD_SCALE);
    }
    if (secondaryRef.current) {
      secondaryRef.current.position.set(sys.secondary.x * WORLD_SCALE, 0, sys.secondary.z * WORLD_SCALE);
    }

    if (beaconsRef.current) {
      const pts = [sys.l1, sys.l2, sys.l3, sys.l4, sys.l5];
      for (let i = 0; i < 5; i++) {
        const child = beaconsRef.current.children[i] as THREE.Mesh | undefined;
        if (child) {
          child.position.set(pts[i].x * WORLD_SCALE, 0.28, pts[i].z * WORLD_SCALE);
          child.rotation.y = t * 1.4 + i;
        }
      }
    }

    if (haloCraftRef.current) {
      const l2x = sys.l2.x * WORLD_SCALE;
      haloCraftRef.current.position.set(
        l2x + Math.cos(t * 2.2) * 0.55,
        Math.sin(t * 2.2) * 0.92,
        Math.sin(t * 2.2 + 0.6) * 0.72
      );
      haloCraftRef.current.rotation.y = t * 0.8;
    }

    if (trojansRef.current) {
      for (let i = 0; i < TROJAN_COUNT; i++) {
        const seedA = ((i * 733) % 1000) / 1000;
        const seedB = ((i * 197) % 1000) / 1000;
        const isL4 = i % 2 === 0;
        let angleDeg: number;
        let radial = WORLD_SCALE;
        const yOff = (seedB - 0.5) * 0.55;

        if (subMode === 'horseshoe_swap') {
          const base = 36 + seedA * 288;
          angleDeg = base + Math.sin(t * 0.55 + seedA * 6.28) * 18;
          radial = WORLD_SCALE * (0.93 + 0.14 * Math.sin(t * 0.8 + i));
        } else {
          const centerDeg = isL4 ? 60 : -60;
          const amp = sys.trojanStable ? 24 : 58;
          const radialChaos = sys.trojanStable ? 0.55 : 2.6;
          angleDeg = centerDeg + Math.sin(t * (0.7 + seedA * 0.6) + seedB * 6.28) * amp;
          radial = WORLD_SCALE + (seedA - 0.5) * radialChaos + (sys.trojanStable ? 0 : Math.sin(t * 2.1 + i) * 1.1);
        }

        const rad = THREE.MathUtils.degToRad(angleDeg);
        _dummy.position.set(
          Math.cos(rad) * radial - sys.mu * WORLD_SCALE,
          yOff,
          Math.sin(rad) * radial
        );
        _dummy.rotation.set(t + i, t * 0.7 + i, 0);
        _dummy.scale.setScalar(0.75 + seedB * 0.65);
        _dummy.updateMatrix();
        trojansRef.current.setMatrixAt(i, _dummy.matrix);
      }
      trojansRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  if (activeLab !== 'lagrange_trojans') return null;

  const sys = evaluateLagrangeSystem(mu);
  const trojanBeaconMat = sys.trojanStable ? resources.beaconStableMat : resources.beaconChaosMat;

  return (
    <group name="lagrange-trojan-scene">
      <ambientLight intensity={0.48} />
      <directionalLight position={[10, 18, 12]} intensity={1.15} color="#fef3c7" />
      <points geometry={resources.starGeo} material={resources.starMat} raycast={NOOP_RAYCAST} />

      {showPotential && (
        <mesh
          geometry={resources.potentialGeo}
          material={resources.potentialMat}
          raycast={NOOP_RAYCAST}
        />
      )}

      <mesh
        rotation={[Math.PI / 2, 0, 0]}
        geometry={resources.orbitRingGeo}
        material={resources.orbitRingMat}
        raycast={NOOP_RAYCAST}
      />

      <mesh ref={primaryRef} geometry={resources.primaryGeo} material={resources.primaryMat} raycast={NOOP_RAYCAST} />
      <mesh ref={secondaryRef} geometry={resources.secondaryGeo} material={resources.secondaryMat} raycast={NOOP_RAYCAST} />

      <group ref={beaconsRef}>
        <mesh geometry={resources.beaconGeo} material={resources.beaconCollinearMat} raycast={NOOP_RAYCAST} />
        <mesh geometry={resources.beaconGeo} material={resources.beaconCollinearMat} raycast={NOOP_RAYCAST} />
        <mesh geometry={resources.beaconGeo} material={resources.beaconCollinearMat} raycast={NOOP_RAYCAST} />
        <mesh geometry={resources.beaconGeo} material={trojanBeaconMat} raycast={NOOP_RAYCAST} />
        <mesh geometry={resources.beaconGeo} material={trojanBeaconMat} raycast={NOOP_RAYCAST} />
      </group>

      {subMode === 'halo_l2' && (
        <>
          <mesh
            position={[sys.l2.x * WORLD_SCALE, 0, 0]}
            rotation={[0, Math.PI / 2, 0]}
            geometry={resources.haloLoopGeo}
            material={resources.haloLoopMat}
            raycast={NOOP_RAYCAST}
          />
          <mesh ref={haloCraftRef} geometry={resources.craftGeo} material={resources.craftMat} raycast={NOOP_RAYCAST} />
        </>
      )}

      <instancedMesh
        ref={trojansRef}
        args={[resources.trojanGeo, resources.trojanMat, TROJAN_COUNT]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};
