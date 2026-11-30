import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  CosmicEventManager,
  getCosmicExtendedEraMode,
  setCosmicExtendedEraMode,
  type CosmicExtendedEraMode,
} from '@/simulation/cosmic/CosmicEventManager';
import { SimulationManager } from '@/simulation/core/SimulationManager';
import { CosmicEventRenderer } from './CosmicEventRenderer';
import type { CosmicEventType } from '@/simulation/core/types';
import { CameraManager } from '@/engine/camera/CameraManager';
import { AssetManager } from '@/engine/assets/AssetManager';
import { StarField } from '@/entities/StarField/StarField';

export {
  getCosmicExtendedEraMode,
  setCosmicExtendedEraMode,
  type CosmicExtendedEraMode,
};

export const CosmicEventScene: React.FC = () => {
  const simulationManager = useMemo(() => SimulationManager.getInstance(), []);
  const timeline = useMemo(() => simulationManager.getTimelineEngine(), [simulationManager]);
  const manager = useMemo(() => CosmicEventManager.getInstance(), []);
  const assets = useMemo(() => AssetManager.getInstance(), []);
  const unitSphere32 = useMemo(() => assets.getUnitSphereGeometry(32), [assets]);

  const backdropMeshRef = useRef<THREE.Mesh>(null);
  const inflationGridRef = useRef<THREE.Mesh>(null);
  const inflationGridMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const pop3ShellRef = useRef<THREE.Mesh>(null);
  const pop3MatRef = useRef<THREE.MeshBasicMaterial>(null);
  const hawkingGroupRef = useRef<THREE.Group>(null);
  const hawkingPointsRef = useRef<THREE.Points>(null);

  const [activeEventType, setActiveEventType] = useState<CosmicEventType>(
    manager.getPlaybackState().currentEvent.type
  );
  const lastEventTypeRef = useRef<CosmicEventType>(activeEventType);

  // Pre-allocated Hawking radiation pair particle ring (zero dynamic lights, zero per-frame alloc)
  const hawkingCount = 320;
  const hawkingData = useMemo(() => {
    const pos = new Float32Array(hawkingCount * 3);
    const vel = new Float32Array(hawkingCount * 3);
    for (let i = 0; i < hawkingCount; i++) {
      const theta = (i * 2.39996) % (Math.PI * 2);
      const phi = Math.acos(1 - (2 * (i + 0.5)) / hawkingCount);
      const r = 10 + (i % 13) * 0.4;
      vel[i * 3] = Math.sin(phi) * Math.cos(theta);
      vel[i * 3 + 1] = Math.cos(phi);
      vel[i * 3 + 2] = Math.sin(phi) * Math.sin(theta);
      pos[i * 3] = vel[i * 3] * r;
      pos[i * 3 + 1] = vel[i * 3 + 1] * r;
      pos[i * 3 + 2] = vel[i * 3 + 2] * r;
    }
    return { pos, vel };
  }, []);
  const hawkingPosBuf = useMemo(() => new Float32Array(hawkingData.pos), [hawkingData.pos]);
  const hawkingElapsedRef = useRef(0);

  useEffect(() => {
    const cam = CameraManager.getInstance();
    cam.setScenarioMode("cosmic_history");
    const bd = backdropMeshRef.current;
    const inf = inflationGridRef.current;
    const pop3 = pop3ShellRef.current;
    const hwPts = hawkingPointsRef.current;
    const hwGrp = hawkingGroupRef.current;
    return () => {
      cam.setScenarioMode("none");
      bd?.geometry?.dispose();
      (bd?.material as THREE.Material | undefined)?.dispose();
      inf?.geometry?.dispose();
      (inf?.material as THREE.Material | undefined)?.dispose();
      (pop3?.material as THREE.Material | undefined)?.dispose();
      hwPts?.geometry?.dispose();
      (hwPts?.material as THREE.Material | undefined)?.dispose();
      hwGrp?.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh) {
          if (m.geometry !== unitSphere32) m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });
    };
  }, [unitSphere32]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(Math.max(rawDelta, 0), 0.05);
    simulationManager.update(delta);

    const current = manager.evaluateAtTime(timeline.getCurrentTime());
    if (current.currentEvent.type !== lastEventTypeRef.current) {
      lastEventTypeRef.current = current.currentEvent.type;
      setActiveEventType(current.currentEvent.type);
    }

    const mode = getCosmicExtendedEraMode();
    const evType = current.currentEvent.type;
    const p = current.progress;

    // 1. Inflation -> Quark-Gluon Metric Lattice
    const showInflation = mode === "INFLATION_QGP" || (mode === "AUTO" && evType === "BIG_BANG");
    if (inflationGridRef.current && inflationGridMatRef.current) {
      inflationGridRef.current.visible = showInflation;
      if (showInflation) {
        const s = 1 + (mode === "INFLATION_QGP" ? 1.8 : p * 3.5);
        inflationGridRef.current.scale.setScalar(s);
        inflationGridRef.current.rotation.y += delta * 0.08;
        inflationGridMatRef.current.opacity = Math.max(0.06, 0.28 * (1 - p * 0.7));
      }
    }

    // 2. Pop III Cosmic Dawn UV Strömgren Bubble
    const showPop3 = mode === "POP_III_DAWN" || (mode === "AUTO" && evType === "STAR_BIRTH");
    if (pop3ShellRef.current && pop3MatRef.current) {
      pop3ShellRef.current.visible = showPop3;
      if (showPop3) {
        const rad = 18 + (mode === "POP_III_DAWN" ? 28 : p * 52);
        pop3ShellRef.current.scale.setScalar(rad);
        pop3MatRef.current.opacity = 0.14 + 0.08 * Math.sin(performance.now() * 0.003);
      }
    }

    // 3. Hawking Future Era (Black Hole Degenerate & Quantum Evaporation)
    const showHawking =
      mode === "HAWKING_ERA" || (mode === "AUTO" && evType === "GALAXY_COLLISION" && p > 0.65);
    if (hawkingGroupRef.current) {
      hawkingGroupRef.current.visible = showHawking;
      if (showHawking && hawkingPointsRef.current) {
        hawkingElapsedRef.current += delta;
        const t = hawkingElapsedRef.current;
        const posAttr = hawkingPointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < hawkingCount; i++) {
          const cycle = ((t * 0.35 + (i % 37) / 37) % 1);
          const dist = 10 + cycle * 42;
          hawkingPosBuf[i * 3] = hawkingData.vel[i * 3] * dist;
          hawkingPosBuf[i * 3 + 1] = hawkingData.vel[i * 3 + 1] * dist;
          hawkingPosBuf[i * 3 + 2] = hawkingData.vel[i * 3 + 2] * dist;
        }
        posAttr.copyArray(hawkingPosBuf);
        posAttr.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      {/* 0. 3D Spectral Deep Space Starfield */}
      <StarField radius={9500} />

      {/* 1. Primary Cosmic Visual Effects */}
      <CosmicEventRenderer eventType={activeEventType} />

      {/* 1b. Extended Era Layers: Inflation Lattice, Pop III Ionization Bubble, Hawking Future Black Hole */}
      <mesh ref={inflationGridRef} visible={false} raycast={() => null}>
        <icosahedronGeometry args={[32, 2]} />
        <meshBasicMaterial
          ref={inflationGridMatRef}
          color="#fbbf24"
          wireframe
          transparent
          opacity={0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      <mesh ref={pop3ShellRef} geometry={unitSphere32} visible={false} raycast={() => null}>
        <meshBasicMaterial
          ref={pop3MatRef}
          color="#60a5fa"
          transparent
          opacity={0.16}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      <group ref={hawkingGroupRef} visible={false}>
        {/* Degenerate Black Hole Event Horizon + Photon Ring */}
        <mesh geometry={unitSphere32} scale={9.5} raycast={() => null}>
          <meshBasicMaterial color="#020105" />
        </mesh>
        <mesh rotation={[Math.PI / 2.4, 0.2, 0]} raycast={() => null}>
          <torusGeometry args={[12.5, 0.45, 12, 48]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.72} blending={THREE.AdditiveBlending} />
        </mesh>
        <points ref={hawkingPointsRef} raycast={() => null}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[hawkingPosBuf, 3]} />
          </bufferGeometry>
          <pointsMaterial
            color="#bae6fd"
            size={1.1}
            transparent
            opacity={0.75}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </points>
      </group>

      {/* 2. Starry Deep Space Backdrop */}
      <mesh ref={backdropMeshRef} raycast={() => null}>
        <sphereGeometry args={[18000, 24, 24]} />
        <meshBasicMaterial color="#020108" side={THREE.BackSide} depthWrite={false} />
      </mesh>
      <ambientLight intensity={0.2} />
    </group>
  );
};
