import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { AssetManager } from '@/engine/assets/AssetManager';
import { LaunchController } from '@/simulation/launch/LaunchController';
import type { DockingRcsInput, EvaTetherInput } from '@/simulation/launch/LaunchVehiclesAndDocking';

const TETHER_SEGMENTS = 24;

// Shared touch/HUD controls for 6-DOF Docking & EVA Tether
const activeTrainingInput: {
  docking: DockingRcsInput;
  eva: EvaTetherInput;
} = {
  docking: { tx: 0, ty: 0, tz: 0, pitch: 0, yaw: 0, roll: 0 },
  eva: { forward: 0, strafe: 0, vertical: 0, reelDelta: 0 },
};

export function setDockingHudInput(patch: Partial<DockingRcsInput>): void {
  Object.assign(activeTrainingInput.docking, patch);
}

export function setEvaHudInput(patch: Partial<EvaTetherInput>): void {
  Object.assign(activeTrainingInput.eva, patch);
}

export const DockingAndEvaLayer: React.FC = () => {
  const controller = useMemo(() => LaunchController.getInstance(), []);
  const assets = useMemo(() => AssetManager.getInstance(), []);
  const kaptonGold = useMemo(() => assets.getKaptonFoilMap('gold'), [assets]);
  const hullMap = useMemo(() => assets.getAerospaceHullMap(), [assets]);
  const solarMap = useMemo(() => assets.getSolarArrayMap(), [assets]);

  const rootRef = useRef<THREE.Group>(null);
  const dockingGroupRef = useRef<THREE.Group>(null);
  const chaserRef = useRef<THREE.Group>(null);
  const rcsPlumeRef = useRef<THREE.Mesh>(null);
  const alignRingMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const evaGroupRef = useRef<THREE.Group>(null);
  const astronautRef = useRef<THREE.Group>(null);
  const tetherPositions = useMemo(() => new Float32Array(TETHER_SEGMENTS * 3), []);
  const tetherGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(tetherPositions, 3));
    return geo;
  }, [tetherPositions]);
  const tetherMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: '#facc15',
        transparent: true,
        opacity: 0.92,
      }),
    []
  );
  const tetherLine = useMemo(() => new THREE.Line(tetherGeo, tetherMat), [tetherGeo, tetherMat]);

  const keysRef = useRef<Set<string>>(new Set());
  const combinedDocking = useRef<DockingRcsInput>({
    tx: 0,
    ty: 0,
    tz: 0,
    pitch: 0,
    yaw: 0,
    roll: 0,
  });
  const combinedEva = useRef<EvaTetherInput>({
    forward: 0,
    strafe: 0,
    vertical: 0,
    reelDelta: 0,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      keysRef.current.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    const onBlur = () => {
      keysRef.current.clear();
      activeTrainingInput.docking = { tx: 0, ty: 0, tz: 0, pitch: 0, yaw: 0, roll: 0 };
      activeTrainingInput.eva = { forward: 0, strafe: 0, vertical: 0, reelDelta: 0 };
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    return () => {
      tetherGeo.dispose();
      tetherMat.dispose();
      root?.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
    };
  }, [tetherGeo, tetherMat]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(Math.max(rawDelta, 0), 0.05);
    const flightMode = controller.getFlightMode();
    if (rootRef.current) {
      rootRef.current.visible = flightMode !== 'ascent';
    }
    if (flightMode === 'ascent') return;

    const traj = controller.getTrajectoryState();
    if (rootRef.current) {
      // Anchor orbital station/tether training rig ahead of the rocket in orbital corridor
      rootRef.current.position.set(traj.position.x, traj.position.y + 12, traj.position.z + 24);
    }

    const keys = keysRef.current;

    if (flightMode === 'docking') {
      if (dockingGroupRef.current) dockingGroupRef.current.visible = true;
      if (evaGroupRef.current) evaGroupRef.current.visible = false;

      const dIn = combinedDocking.current;
      dIn.tz = THREE.MathUtils.clamp(
        (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0) + activeTrainingInput.docking.tz,
        -1,
        1
      );
      dIn.tx = THREE.MathUtils.clamp(
        (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0) + activeTrainingInput.docking.tx,
        -1,
        1
      );
      dIn.ty = THREE.MathUtils.clamp(
        (keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0) + activeTrainingInput.docking.ty,
        -1,
        1
      );
      dIn.pitch = THREE.MathUtils.clamp(
        (keys.has('i') ? 1 : 0) - (keys.has('k') ? 1 : 0) + activeTrainingInput.docking.pitch,
        -1,
        1
      );
      dIn.yaw = THREE.MathUtils.clamp(
        (keys.has('l') ? 1 : 0) - (keys.has('j') ? 1 : 0) + activeTrainingInput.docking.yaw,
        -1,
        1
      );
      dIn.roll = THREE.MathUtils.clamp(
        (keys.has('o') ? 1 : 0) - (keys.has('u') ? 1 : 0) + activeTrainingInput.docking.roll,
        -1,
        1
      );

      const dState = controller.stepDocking(dIn, dt);
      if (chaserRef.current) {
        chaserRef.current.position.set(dState.x, dState.y, dState.z);
        chaserRef.current.rotation.set(
          THREE.MathUtils.degToRad(dState.pitchDeg),
          THREE.MathUtils.degToRad(dState.yawDeg),
          THREE.MathUtils.degToRad(dState.rollDeg)
        );
      }
      if (rcsPlumeRef.current) {
        rcsPlumeRef.current.visible = dState.lastThrustActive;
      }
      if (alignRingMatRef.current) {
        alignRingMatRef.current.color.set(
          dState.docked ? '#10b981' : dState.aligned ? '#22d3ee' : '#f59e0b'
        );
      }
    } else if (flightMode === 'eva') {
      if (dockingGroupRef.current) dockingGroupRef.current.visible = false;
      if (evaGroupRef.current) evaGroupRef.current.visible = true;

      const eIn = combinedEva.current;
      eIn.forward = THREE.MathUtils.clamp(
        (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0) + activeTrainingInput.eva.forward,
        -1,
        1
      );
      eIn.strafe = THREE.MathUtils.clamp(
        (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0) + activeTrainingInput.eva.strafe,
        -1,
        1
      );
      eIn.vertical = THREE.MathUtils.clamp(
        (keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0) + activeTrainingInput.eva.vertical,
        -1,
        1
      );
      eIn.reelDelta = THREE.MathUtils.clamp(
        (keys.has('r') ? 1 : 0) - (keys.has('f') ? 1 : 0) + activeTrainingInput.eva.reelDelta,
        -1,
        1
      );

      const eState = controller.stepEva(eIn, dt);
      if (astronautRef.current) {
        astronautRef.current.position.set(eState.x, eState.y, eState.z);
        astronautRef.current.lookAt(0, 0, 0);
      }

      // Update catenary safety tether line in-place (zero allocations)
      const posAttr = tetherGeo.attributes.position as THREE.BufferAttribute;
      const slack = Math.max(0, eState.tetherLengthMaxM - eState.distanceM) * 0.08;
      for (let i = 0; i < TETHER_SEGMENTS; i++) {
        const t = i / (TETHER_SEGMENTS - 1);
        const sag = Math.sin(t * Math.PI) * slack;
        tetherPositions[i * 3] = eState.x * t;
        tetherPositions[i * 3 + 1] = eState.y * t - sag;
        tetherPositions[i * 3 + 2] = eState.z * t;
      }
      posAttr.copyArray(tetherPositions);
      posAttr.needsUpdate = true;
    }
  });

  return (
    <group ref={rootRef} visible={false} name="docking-and-eva-layer">
      {/* 1. 6-DOF ISS PMA-2 / IDA DOCKING PORT & APPROACH CORRIDOR */}
      <group ref={dockingGroupRef}>
        {/* ISS Harmony Node Module */}
        <mesh position={[0, 0, 4.2]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[2.2, 2.2, 6.2, 24]} />
          <meshStandardMaterial map={hullMap} color="#e2e8f0" metalness={0.55} roughness={0.35} />
        </mesh>
        {/* Solar Truss Wings */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 7.5, 0, 4.8]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[9.5, 0.06, 2.2]} />
            <meshStandardMaterial map={solarMap} metalness={0.82} roughness={0.22} />
          </mesh>
        ))}
        {/* IDA Docking Target Ring (0,0,0) */}
        <mesh position={[0, 0, 0.25]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[1.15, 1.3, 0.55, 24]} />
          <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0, -0.04]} raycast={NOOP_RAYCAST}>
          <torusGeometry args={[0.92, 0.045, 10, 32]} />
          <meshBasicMaterial ref={alignRingMatRef} color="#f59e0b" />
        </mesh>

        {/* Chaser Dragon Spacecraft */}
        <group ref={chaserRef} position={[1.8, -1.2, -26]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.92, 1.42, 2.8, 24]} />
            <meshStandardMaterial map={hullMap} color="#f8fafc" metalness={0.4} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0, 1.48]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.72, 0.72, 0.2, 20]} />
            <meshStandardMaterial map={kaptonGold} metalness={0.9} roughness={0.22} />
          </mesh>
          {/* Cold-gas RCS thruster puff indicator */}
          <mesh ref={rcsPlumeRef} position={[0, 0, -1.9]} visible={false} raycast={NOOP_RAYCAST}>
            <coneGeometry args={[0.55, 1.6, 12]} />
            <meshBasicMaterial
              color="#7dd3fc"
              transparent
              opacity={0.45}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        </group>
      </group>

      {/* 2. SPACEWALK EVA TETHER MODE */}
      <group ref={evaGroupRef} visible={false}>
        {/* Airlock Hatch Anchor at Origin */}
        <mesh raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[1.4, 1.5, 2.2, 20]} />
          <meshStandardMaterial map={hullMap} color="#cbd5e1" metalness={0.6} roughness={0.35} />
        </mesh>
        {/* Dynamic Gold Safety Tether Line */}
        <primitive object={tetherLine} frustumCulled={false} />
        {/* Astronaut EMU + SAFER Jetpack */}
        <group ref={astronautRef} position={[1.5, 0.4, 6.5]}>
          {/* Torso Suit */}
          <mesh raycast={NOOP_RAYCAST}>
            <boxGeometry args={[0.52, 0.68, 0.34]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.45} metalness={0.15} />
          </mesh>
          {/* SAFER Nitrogen Jetpack */}
          <mesh position={[0, 0.04, -0.26]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[0.42, 0.56, 0.22]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.3} />
          </mesh>
          {/* Gold Sun Visor Helmet */}
          <mesh position={[0, 0.52, 0.04]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.24, 18, 16]} />
            <meshStandardMaterial map={kaptonGold} color="#fbbf24" metalness={0.95} roughness={0.12} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

export default DockingAndEvaLayer;
