import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { EarthTimelineController, type EarthClimateState } from '@/simulation/earth/EarthTimelineController';
import { SimulationManager } from '@/simulation/core/SimulationManager';
import earthVert from "@/shaders/earth/earthHistorical.vert.glsl";
import earthFrag from "@/shaders/earth/earthHistorical.frag.glsl";

interface EarthHistoricalGlobeProps {
  climate?: EarthClimateState;
  radius?: number;
}

export const EarthHistoricalGlobe: React.FC<EarthHistoricalGlobeProps> = ({
  climate,
  radius = 24
}) => {
  const controller = useMemo(() => EarthTimelineController.getInstance(), []);
  const timeline = useMemo(() => SimulationManager.getInstance().getTimelineEngine(), []);
  const globeGroupRef = useRef<THREE.Group>(null);
  const shaderMatRef = useRef<THREE.ShaderMaterial>(null);
  const cloudsRef = useRef<THREE.Mesh>(null);
  const cloudMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const haloMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const impactMeshRef = useRef<THREE.Mesh>(null);
  const impactMatRef = useRef<THREE.MeshBasicMaterial>(null);

  // Extended Wave 11-26 Refs: Theia Impact, Moon Formation, Tectonic Drift Plates, Snowball Ice, Chicxulub
  const theiaMeshRef = useRef<THREE.Mesh>(null);
  const ejectaRingRef = useRef<THREE.Points>(null);
  const ejectaMatRef = useRef<THREE.PointsMaterial>(null);
  const protoMoonRef = useRef<THREE.Mesh>(null);
  const plateWestRef = useRef<THREE.Mesh>(null);
  const plateEastRef = useRef<THREE.Mesh>(null);
  const snowballIceRef = useRef<THREE.Mesh>(null);
  const snowballMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const chicxulubRef = useRef<THREE.Mesh>(null);
  const simElapsedRef = useRef(0);

  const sunPos = useMemo(() => new THREE.Vector3(200, 80, 150), []);
  const hadeanColor = useMemo(() => new THREE.Color("#f97316"), []);
  const modernColor = useMemo(() => new THREE.Color("#38bdf8"), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  const uniforms = useMemo(
    () => ({
      uSunPosition: { value: sunPos },
      uEpochStage: { value: 0.0 },
      uImpactGlow: { value: 0.0 },
      uTime: { value: 0.0 }
    }),
    [sunPos]
  );

  // Pre-allocated orbital ejecta debris ring from Theia collision (zero GC)
  const ejectaPositions = useMemo(() => {
    const count = 420;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (i % 7) * 0.13;
      const r = radius * (1.35 + ((i * 37) % 100) / 100 * 1.15);
      const y = (((i * 19) % 100) / 100 - 0.5) * 3.2;
      arr[i * 3] = Math.cos(ang) * r;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(ang) * r;
    }
    return arr;
  }, [radius]);

  useEffect(() => {
    const root = globeGroupRef.current;
    return () => {
      root?.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh || (obj as THREE.Points).isPoints) {
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
    };
  }, []);

  useFrame((_, delta) => {
    const activeDelta = timeline.getIsPlaying() ? delta : 0;
    simElapsedRef.current += activeDelta;

    // 1. Rotate Earth on its axis (paused-safe)
    if (globeGroupRef.current && activeDelta > 0) {
      globeGroupRef.current.rotation.y += activeDelta * 0.04;
    }
    if (cloudsRef.current && activeDelta > 0) {
      cloudsRef.current.rotation.y += activeDelta * 0.055;
    }

    const activeClimate = climate || controller.getState();
    const stage = activeClimate.epochStage;
    const impactGlow = activeClimate.activeImpactGlow;

    // 2. Main geological shader uniforms
    if (shaderMatRef.current) {
      shaderMatRef.current.uniforms.uEpochStage.value = stage;
      shaderMatRef.current.uniforms.uImpactGlow.value = impactGlow;
      shaderMatRef.current.uniforms.uTime.value = simElapsedRef.current;
    }

    // 3. Atmospheric cloud veil
    if (cloudMatRef.current) {
      const cloudOpacity = Math.min(Math.max((stage - 0.4) * 0.5, 0.0), 0.35);
      cloudMatRef.current.opacity = cloudOpacity;
      cloudMatRef.current.visible = cloudOpacity > 0.001;
    }

    // 4. Atmospheric scattering halo crossfade
    if (haloMatRef.current) {
      const t = THREE.MathUtils.clamp(stage / 1.5, 0, 1);
      tempColor.lerpColors(hadeanColor, modernColor, t);
      haloMatRef.current.color.copy(tempColor);
    }

    // 5. Asteroid impact shockwave ring
    if (impactMeshRef.current && impactMatRef.current) {
      if (impactGlow > 0.01) {
        impactMeshRef.current.visible = true;
        impactMeshRef.current.scale.setScalar(Math.max(0.1, impactGlow));
        impactMatRef.current.opacity = impactGlow * 0.85;
      } else {
        impactMeshRef.current.visible = false;
      }
    }

    // 6. Theia Moon-Forming Impact & Ejecta Ring (F41)
    const ma = activeClimate.millionYearsAgo;
    const theiaPreImpact = ma < -4490;
    if (theiaMeshRef.current) {
      theiaMeshRef.current.visible = theiaPreImpact;
      if (theiaPreImpact) {
        const approach = THREE.MathUtils.clamp((ma - (-4540)) / 40, 0, 1);
        const dist = THREE.MathUtils.lerp(radius * 3.1, radius * 0.85, approach);
        theiaMeshRef.current.position.set(dist, radius * 0.28 * (1 - approach), dist * 0.45);
      }
    }
    if (ejectaRingRef.current && ejectaMatRef.current) {
      const showRing = ma >= -4505 && ma <= -4200;
      ejectaRingRef.current.visible = showRing;
      if (showRing) {
        ejectaRingRef.current.rotation.y += activeDelta * 0.35;
        const fade = ma < -4450 ? 0.85 : Math.max(0.1, 1 - (ma - (-4450)) / 250);
        ejectaMatRef.current.opacity = fade;
      }
    }
    if (protoMoonRef.current) {
      const showMoon = ma > -4495;
      protoMoonRef.current.visible = showMoon;
      if (showMoon) {
        const orbitR = THREE.MathUtils.lerp(radius * 1.9, radius * 3.2, activeClimate.moonCoalescence);
        const ang = simElapsedRef.current * 0.32;
        protoMoonRef.current.position.set(Math.cos(ang) * orbitR, radius * 0.15, Math.sin(ang) * orbitR);
      }
    }

    // 7. Interactive Continental Drift Rift Plates (F42)
    const drift = activeClimate.continentalDriftFactor;
    const showPlates = stage >= 1.5 && stage <= 4.8;
    if (plateWestRef.current && plateEastRef.current) {
      plateWestRef.current.visible = showPlates;
      plateEastRef.current.visible = showPlates;
      if (showPlates) {
        plateWestRef.current.rotation.y = -drift * 0.95;
        plateEastRef.current.rotation.y = drift * 0.95;
      }
    }

    // 8. Snowball Earth Cryogenian Ice Shell (F43)
    if (snowballIceRef.current && snowballMatRef.current) {
      const sf = activeClimate.snowballFactor;
      snowballIceRef.current.visible = sf > 0.02;
      snowballMatRef.current.opacity = sf * 0.82;
    }

    // 9. Chicxulub Impactor Streak around -66 Ma (F44)
    if (chicxulubRef.current) {
      const cp = activeClimate.chicxulubProgress;
      chicxulubRef.current.visible = cp > 0.05 && ma <= -64;
      if (chicxulubRef.current.visible) {
        const d = THREE.MathUtils.lerp(radius * 2.8, radius * 1.02, cp);
        chicxulubRef.current.position.set(d * 0.32, d * 0.22, d * 0.92);
      }
    }
  });

  return (
    <group ref={globeGroupRef}>
      {/* 1. Main Historical Earth Body with Crossfade Shader */}
      <mesh>
        <sphereGeometry args={[radius, 64, 64]} />
        <shaderMaterial
          ref={shaderMatRef}
          vertexShader={earthVert}
          fragmentShader={earthFrag}
          uniforms={uniforms}
        />
      </mesh>

      {/* 2. Interactive Continental Drift Craton Overlays (Laurasia/Gondwana Rift) */}
      <mesh ref={plateWestRef} visible={false} raycast={NOOP_RAYCAST}>
        <sphereGeometry args={[radius * 1.006, 32, 24, -Math.PI * 0.45, Math.PI * 0.65, 0.4, 2.0]} />
        <meshStandardMaterial color="#15803d" roughness={0.78} metalness={0.05} transparent opacity={0.48} />
      </mesh>
      <mesh ref={plateEastRef} visible={false} raycast={NOOP_RAYCAST}>
        <sphereGeometry args={[radius * 1.006, 32, 24, Math.PI * 0.2, Math.PI * 0.72, 0.5, 2.1]} />
        <meshStandardMaterial color="#b45309" roughness={0.82} metalness={0.05} transparent opacity={0.44} />
      </mesh>

      {/* 3. Cryogenian Snowball Earth Global Glacial Shell */}
      <mesh ref={snowballIceRef} visible={false} raycast={NOOP_RAYCAST}>
        <sphereGeometry args={[radius * 1.01, 40, 32]} />
        <meshStandardMaterial
          ref={snowballMatRef}
          color="#e0f2fe"
          roughness={0.28}
          metalness={0.08}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>

      {/* 4. Atmospheric Cloud Veil */}
      <mesh ref={cloudsRef}>
        <sphereGeometry args={[radius * 1.015, 48, 48]} />
        <meshStandardMaterial
          ref={cloudMatRef}
          color="#ffffff"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* 5. Outer Atmospheric Scattering Halo */}
      <mesh>
        <sphereGeometry args={[radius * 1.035, 32, 32]} />
        <meshBasicMaterial
          ref={haloMatRef}
          color="#f97316"
          transparent
          opacity={0.25}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* 6. Theia Protoplanet, Orbital Ejecta Ring & Coalescing Moon */}
      <mesh ref={theiaMeshRef} visible={false} raycast={NOOP_RAYCAST}>
        <sphereGeometry args={[radius * 0.42, 28, 24]} />
        <meshStandardMaterial color="#b91c1c" emissive="#ea580c" emissiveIntensity={0.85} roughness={0.7} />
      </mesh>

      <points ref={ejectaRingRef} visible={false} raycast={NOOP_RAYCAST}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[ejectaPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          ref={ejectaMatRef}
          color="#fb923c"
          size={1.2}
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      <mesh ref={protoMoonRef} visible={false} raycast={NOOP_RAYCAST}>
        <sphereGeometry args={[radius * 0.24, 24, 20]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.88} metalness={0.05} />
      </mesh>

      {/* 7. Chicxulub Asteroid Impactor & Thermal Shockwave Expansion */}
      <mesh ref={chicxulubRef} visible={false} raycast={NOOP_RAYCAST}>
        <dodecahedronGeometry args={[radius * 0.09, 1]} />
        <meshBasicMaterial color="#fde047" />
      </mesh>

      <mesh
        ref={impactMeshRef}
        position={[radius * 0.3, radius * 0.2, radius * 0.9]}
        visible={false}
      >
        <ringGeometry args={[0.2, radius * 0.6, 32]} />
        <meshBasicMaterial
          ref={impactMatRef}
          color="#ff4400"
          transparent
          opacity={0}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};
