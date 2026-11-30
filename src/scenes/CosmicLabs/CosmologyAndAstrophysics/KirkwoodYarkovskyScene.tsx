import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { useAppStore } from '@/stores/useAppStore';
import {
  computeKirkwoodBeltDensity,
  evaluateKirkwoodYarkovsky,
  KIRKWOOD_GAPS,
} from '@/simulation/cosmic/LagrangeKirkwoodPhysics';
import { AssetManager } from '@/engine/assets/AssetManager';

const BELT_ASTEROIDS = 1350;
const AU_TO_UNITS = 3.85;
const _dummy = new THREE.Object3D();

const YARKOVSKY_VERT = /* glsl */ `
  varying vec3 vObjNormal;
  varying vec3 vWorldNormal;
  void main() {
    vObjNormal = normalize(normal);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const YARKOVSKY_FRAG = /* glsl */ `
  uniform float uObliquityRad;
  uniform float uSpinPhase;
  varying vec3 vObjNormal;
  varying vec3 vWorldNormal;
  void main() {
    vec3 sunDir = normalize(vec3(-1.0, 0.15, 0.2));
    float dayLit = max(dot(vWorldNormal, sunDir), 0.0);
    // Thermal lag shifts peak infrared emission ~38 deg afternoon along spin direction
    float lagAngle = (uObliquityRad < 1.5708 ? -0.66 : 0.66);
    vec3 lagDir = normalize(vec3(
      sunDir.x * cos(lagAngle) - sunDir.z * sin(lagAngle),
      sunDir.y,
      sunDir.x * sin(lagAngle) + sunDir.z * cos(lagAngle)
    ));
    float thermalGlow = pow(max(dot(vWorldNormal, lagDir), 0.0), 2.4);
    vec3 coldRock = vec3(0.14, 0.15, 0.18);
    vec3 warmDay = vec3(0.42, 0.39, 0.34) * dayLit;
    vec3 irHot = vec3(1.0, 0.38, 0.08) * thermalGlow * 0.95;
    gl_FragColor = vec4(coldRock + warmDay + irHot, 1.0);
  }
`;

export const KirkwoodYarkovskyScene: React.FC = () => {
  const activeLab = useAppStore((s) => s.activeCosmicLab);
  const viewMode = useAppStore((s) => s.kirkwoodViewMode);
  const resonance = useAppStore((s) => s.kirkwoodResonance);
  const obliquityDeg = useAppStore((s) => s.kirkwoodObliquityDeg);
  const diameterKm = useAppStore((s) => s.kirkwoodDiameterKm);
  const yorpTorque = useAppStore((s) => s.kirkwoodYorpTorque);
  const isTabHidden = useAppStore((s) => s.isTabHidden);
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  const beltMeshRef = useRef<THREE.InstancedMesh>(null);
  const jupiterRef = useRef<THREE.Mesh>(null);
  const testProbeRef = useRef<THREE.Mesh>(null);
  const asteroidGroupRef = useRef<THREE.Group>(null);
  const moonletRef = useRef<THREE.Mesh>(null);
  const phaseRef = useRef<number>(0);

  const beltSeeds = useMemo(() => {
    const arr: Array<{ aAU: number; theta0: number; yOff: number; scale: number; speed: number }> = [];
    let i = 0;
    while (arr.length < BELT_ASTEROIDS && i < 12000) {
      i++;
      const u = ((i * 7919) % 10000) / 10000;
      const v = ((i * 3571) % 10000) / 10000;
      const aAU = 2.05 + u * 1.45;
      const density = computeKirkwoodBeltDensity(aAU);
      if (v > density) continue;
      arr.push({
        aAU,
        theta0: ((i * 1993) % 6283) / 1000,
        yOff: ((((i * 911) % 1000) / 1000) - 0.5) * 0.42,
        scale: 0.45 + (((i * 499) % 1000) / 1000) * 0.85,
        speed: 0.55 / Math.pow(aAU / 2.5, 1.5),
      });
    }
    return arr;
  }, []);

  const resources = useMemo(() => {
    const softMap = AssetManager.getInstance().getSoftParticleMap();

    const sunGeo = new THREE.SphereGeometry(1.15, 28, 20);
    const sunMat = new THREE.MeshBasicMaterial({ color: '#fde047' });

    const jupGeo = new THREE.SphereGeometry(0.68, 24, 18);
    const jupMat = new THREE.MeshStandardMaterial({
      color: '#e2a36b',
      roughness: 0.55,
      emissive: '#78350f',
      emissiveIntensity: 0.25,
    });
    const jupRingGeo = new THREE.TorusGeometry(5.2 * AU_TO_UNITS, 0.025, 8, 128);
    const jupRingMat = new THREE.MeshBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });

    const gapRings = KIRKWOOD_GAPS.map((g) => {
      const geo = new THREE.TorusGeometry(g.semiMajorAU * AU_TO_UNITS, 0.028, 8, 112);
      const mat = new THREE.MeshBasicMaterial({
        color: '#f43f5e',
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      });
      return { id: g.id, geo, mat };
    });

    const rockGeo = new THREE.DodecahedronGeometry(0.085, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.9,
      metalness: 0.1,
    });

    const testAstGeo = new THREE.DodecahedronGeometry(0.28, 0);
    const testAstMat = new THREE.MeshBasicMaterial({ color: '#22d3ee' });

    const closeAstGeo = new THREE.IcosahedronGeometry(2.2, 1);
    closeAstGeo.scale(1.18, 0.86, 1.05);
    const closeAstMat = new THREE.ShaderMaterial({
      vertexShader: YARKOVSKY_VERT,
      fragmentShader: YARKOVSKY_FRAG,
      uniforms: {
        uObliquityRad: { value: 0.6 },
        uSpinPhase: { value: 0 },
      },
    });

    const moonletGeo = new THREE.DodecahedronGeometry(0.46, 0);
    const moonletMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#ea580c',
      emissiveIntensity: 0.35,
      roughness: 0.85,
    });

    const photonArrowGeo = new THREE.ConeGeometry(0.18, 1.8, 12);
    const photonArrowMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
    const recoilArrowMat = new THREE.MeshBasicMaterial({ color: '#f97316' });

    const starPos = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) {
      const u = ((i * 7919) % 10000) / 10000;
      const v = ((i * 3571) % 10000) / 10000;
      const th = u * Math.PI * 2;
      const ph = Math.acos(2 * v - 1);
      const r = 38 + ((i * 197) % 32);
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
      jupGeo,
      jupMat,
      jupRingGeo,
      jupRingMat,
      gapRings,
      rockGeo,
      rockMat,
      testAstGeo,
      testAstMat,
      closeAstGeo,
      closeAstMat,
      moonletGeo,
      moonletMat,
      photonArrowGeo,
      photonArrowMat,
      recoilArrowMat,
      starGeo,
      starMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      resources.sunGeo.dispose();
      resources.sunMat.dispose();
      resources.jupGeo.dispose();
      resources.jupMat.dispose();
      resources.jupRingGeo.dispose();
      resources.jupRingMat.dispose();
      resources.gapRings.forEach((g) => {
        g.geo.dispose();
        g.mat.dispose();
      });
      resources.rockGeo.dispose();
      resources.rockMat.dispose();
      resources.testAstGeo.dispose();
      resources.testAstMat.dispose();
      resources.closeAstGeo.dispose();
      resources.closeAstMat.dispose();
      resources.moonletGeo.dispose();
      resources.moonletMat.dispose();
      resources.photonArrowGeo.dispose();
      resources.photonArrowMat.dispose();
      resources.recoilArrowMat.dispose();
      resources.starGeo.dispose();
      resources.starMat.dispose();
    };
  }, [resources]);

  useFrame((_, delta) => {
    if (activeLab !== 'kirkwood_yarkovsky' || isTabHidden) return;
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    if (!reducedMotion) {
      phaseRef.current += dt;
    }
    const t = phaseRef.current;
    const st = evaluateKirkwoodYarkovsky(resonance, obliquityDeg, diameterKm, yorpTorque);

    if (viewMode === 'belt_resonances') {
      if (beltMeshRef.current) {
        for (let i = 0; i < beltSeeds.length; i++) {
          const s = beltSeeds[i];
          const ang = s.theta0 + t * s.speed;
          const r = s.aAU * AU_TO_UNITS;
          _dummy.position.set(Math.cos(ang) * r, s.yOff, Math.sin(ang) * r);
          _dummy.rotation.set(t + i, t * 0.5 + i, 0);
          _dummy.scale.setScalar(s.scale);
          _dummy.updateMatrix();
          beltMeshRef.current.setMatrixAt(i, _dummy.matrix);
        }
        beltMeshRef.current.instanceMatrix.needsUpdate = true;
      }

      if (jupiterRef.current) {
        const jAng = t * 0.18;
        jupiterRef.current.position.set(
          Math.cos(jAng) * 5.2 * AU_TO_UNITS,
          0,
          Math.sin(jAng) * 5.2 * AU_TO_UNITS
        );
      }

      if (testProbeRef.current) {
        const aVis = st.targetSemiMajorAU * AU_TO_UNITS;
        const e = st.eccentricityPump;
        const nu = t * 0.95;
        const r = (aVis * (1 - e * e)) / (1 + e * Math.cos(nu));
        testProbeRef.current.position.set(Math.cos(nu) * r, 0.25, Math.sin(nu) * r);
      }
    } else {
      resources.closeAstMat.uniforms.uObliquityRad.value = THREE.MathUtils.degToRad(st.obliquityDeg);
      resources.closeAstMat.uniforms.uSpinPhase.value = t;
      if (asteroidGroupRef.current && !reducedMotion) {
        const spinDir = st.obliquityDeg <= 90 ? 1 : -1;
        const spinRate = 2.8 / Math.max(1.35, st.spinPeriodHours);
        asteroidGroupRef.current.rotation.y += dt * spinRate * spinDir;
        asteroidGroupRef.current.rotation.z = THREE.MathUtils.degToRad(st.obliquityDeg * 0.35);
      }
      if (moonletRef.current) {
        moonletRef.current.visible = st.isSpinBarrierFission;
        if (st.isSpinBarrierFission) {
          moonletRef.current.position.set(
            Math.cos(t * 1.45) * 4.4,
            Math.sin(t * 0.9) * 0.35,
            Math.sin(t * 1.45) * 4.4
          );
          moonletRef.current.rotation.y = t * 1.8;
        }
      }
    }
  });

  if (activeLab !== 'kirkwood_yarkovsky') return null;

  const isPrograde = obliquityDeg <= 90;

  return (
    <group name="kirkwood-yarkovsky-scene">
      <ambientLight intensity={0.46} />
      <directionalLight position={[-12, 6, 8]} intensity={1.25} color="#fef3c7" />
      <points geometry={resources.starGeo} material={resources.starMat} raycast={NOOP_RAYCAST} />

      {viewMode === 'belt_resonances' ? (
        <group>
          <mesh geometry={resources.sunGeo} material={resources.sunMat} raycast={NOOP_RAYCAST} />
          <mesh
            rotation={[Math.PI / 2, 0, 0]}
            geometry={resources.jupRingGeo}
            material={resources.jupRingMat}
            raycast={NOOP_RAYCAST}
          />
          <mesh ref={jupiterRef} geometry={resources.jupGeo} material={resources.jupMat} raycast={NOOP_RAYCAST} />
          {resources.gapRings.map((g) => (
            <mesh
              key={g.id}
              rotation={[Math.PI / 2, 0, 0]}
              geometry={g.geo}
              material={g.mat}
              visible={resonance === 'none' || resonance === g.id}
              raycast={NOOP_RAYCAST}
            />
          ))}
          <instancedMesh
            ref={beltMeshRef}
            args={[resources.rockGeo, resources.rockMat, beltSeeds.length]}
            frustumCulled={false}
            raycast={NOOP_RAYCAST}
          />
          <mesh ref={testProbeRef} geometry={resources.testAstGeo} material={resources.testAstMat} raycast={NOOP_RAYCAST} />
        </group>
      ) : (
        <group>
          <group ref={asteroidGroupRef}>
            <mesh geometry={resources.closeAstGeo} material={resources.closeAstMat} raycast={NOOP_RAYCAST} />
          </group>
          <mesh ref={moonletRef} visible={false} geometry={resources.moonletGeo} material={resources.moonletMat} raycast={NOOP_RAYCAST} />
          {/* Incoming solar radiation vector */}
          <mesh
            position={[-4.5, 0, 0]}
            rotation={[0, 0, -Math.PI / 2]}
            geometry={resources.photonArrowGeo}
            material={resources.photonArrowMat}
            raycast={NOOP_RAYCAST}
          />
          {/* Yarkovsky thermal recoil thrust vector along/against orbital motion */}
          <mesh
            position={[0, 0, isPrograde ? 3.8 : -3.8]}
            rotation={[isPrograde ? Math.PI / 2 : -Math.PI / 2, 0, 0]}
            geometry={resources.photonArrowGeo}
            material={resources.recoilArrowMat}
            raycast={NOOP_RAYCAST}
          />
        </group>
      )}
    </group>
  );
};
