import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { InputManager } from '@/engine/input/InputManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useAppStore } from '@/stores/useAppStore';
import { computeCosmicTalentBonuses } from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';
import { disposeObjectTree, NOOP_RAYCAST } from '@/scenes/SpaceGames/shared/CharacterModels';
import { createStoneBumpTexture } from '@/scenes/SpaceGames/shared/ProceduralPbrTextures';
import { createHudThrottle } from '@/scenes/SpaceGames/shared/gameHudThrottle';
import {
  CosmicSkyDome,
  createPlanetaryArenaTexture,
  SpaceGameStarfield,
} from '@/scenes/SpaceGames/shared/SpaceGameBackdrop';
import {
  buildOrUpgradeColonyPad,
  createMarsColonyState,
  dispatchColonyRover,
  marsColonyChannel,
  repairAllColonyStructures,
  snapshotMarsColony,
  stepMarsColony,
  type MarsColonyState,
} from '@/scenes/SpaceGames/engines/marsColonyEngine';

const DUST_POOL = 48;
const dummyObj = new THREE.Object3D();

export const MarsColonyScene: React.FC = () => {
  const { camera } = useThree();
  const cosmicTalents = useAppStore((s) => s.gameProgress.cosmicTalents);
  const bonuses = useMemo(() => computeCosmicTalentBonuses(cosmicTalents), [cosmicTalents]);
  const bonusesRef = useRef(bonuses);
  bonusesRef.current = bonuses;

  const stateRef = useRef<MarsColonyState>(createMarsColonyState(bonuses));
  const throttleRef = useRef(createHudThrottle(67));
  const recordedRef = useRef(false);

  const cursorRef = useRef<THREE.Mesh>(null);
  const padGroupRefs = useRef<Array<THREE.Group | null>>([]);
  const roverRefs = useRef<Array<THREE.Group | null>>([]);
  const dustInstRef = useRef<THREE.InstancedMesh>(null);
  const rootGroupRef = useRef<THREE.Group>(null);

  const localRes = useMemo(() => {
    const marsTex = createPlanetaryArenaTexture('#8c381f', '#431407', '#fb923c', 42);
    const bumpTex = createStoneBumpTexture();
    const padRingGeo = new THREE.RingGeometry(1.7, 2.05, 28);
    padRingGeo.rotateX(-Math.PI / 2);
    const padIdleMat = new THREE.MeshBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const padSelMat = new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const domeGeo = new THREE.SphereGeometry(1.65, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    const domeMat = new THREE.MeshStandardMaterial({
      color: '#a7f3d0',
      emissive: '#059669',
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.72,
      roughness: 0.15,
    });
    const solarGeo = new THREE.BoxGeometry(2.8, 0.12, 1.9);
    const solarMat = new THREE.MeshStandardMaterial({
      color: '#1d4ed8',
      emissive: '#0284c7',
      emissiveIntensity: 0.3,
      metalness: 0.85,
      roughness: 0.2,
    });
    const drillGeo = new THREE.ConeGeometry(0.9, 2.4, 8);
    const drillMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      metalness: 0.7,
      roughness: 0.3,
    });
    const reactorGeo = new THREE.TorusGeometry(1.15, 0.35, 10, 24);
    const reactorMat = new THREE.MeshBasicMaterial({ color: '#c084fc', toneMapped: false });
    const roverGeo = new THREE.BoxGeometry(0.95, 0.48, 1.35);
    const roverMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.55, roughness: 0.35 });
    const dustGeo = new THREE.BoxGeometry(0.24, 0.08, 0.9);
    const dustMat = new THREE.MeshBasicMaterial({
      color: '#fdba74',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    return {
      marsTex,
      bumpTex,
      padRingGeo,
      padIdleMat,
      padSelMat,
      domeGeo,
      domeMat,
      solarGeo,
      solarMat,
      drillGeo,
      drillMat,
      reactorGeo,
      reactorMat,
      roverGeo,
      roverMat,
      dustGeo,
      dustMat,
    };
  }, []);

  useEffect(() => {
    camera.position.set(0, 22, 24);
    camera.lookAt(0, 0, -2);
    marsColonyChannel.resetTouch();
    marsColonyChannel.publishSnapshot(snapshotMarsColony(stateRef.current));

    const unsub = marsColonyChannel.subscribeCommand((cmd) => {
      const st = stateRef.current;
      const audio = AudioManager.getInstance();
      if (cmd.type === 'restart') {
        stateRef.current = createMarsColonyState(bonusesRef.current);
        recordedRef.current = false;
        marsColonyChannel.resetTouch();
      } else if (cmd.type === 'select_pad') {
        st.selectedPadId = Math.max(0, Math.min(st.pads.length - 1, cmd.padId));
        const p = st.pads[st.selectedPadId];
        if (p) {
          st.cursor.x = p.x;
          st.cursor.z = p.z;
        }
      } else if (cmd.type === 'build') {
        if (buildOrUpgradeColonyPad(st, cmd.padId, cmd.structure)) {
          audio.playLevelUp();
        }
      } else if (cmd.type === 'dispatch_rover') {
        if (dispatchColonyRover(st)) audio.playCorePickup();
      } else if (cmd.type === 'repair_all') {
        if (repairAllColonyStructures(st)) audio.playUIClick();
      }
      throttleRef.current.forceEmit(performance.now(), () =>
        marsColonyChannel.publishSnapshot(snapshotMarsColony(stateRef.current))
      );
    });

    const rootNode = rootGroupRef.current;
    return () => {
      unsub();
      marsColonyChannel.reset(snapshotMarsColony(createMarsColonyState()));
      if (rootNode) disposeObjectTree(rootNode);
      Object.values(localRes).forEach((r) => {
        if (r && (r as { userData?: { localOwned?: boolean } }).userData?.localOwned !== false) {
          r.dispose();
        }
      });
    };
  }, [camera, localRes]);

  useFrame((_, delta) => {
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    const st = stateRef.current;
    const input = InputManager.getInstance();

    let moveX = marsColonyChannel.touchMove.x;
    let moveZ = marsColonyChannel.touchMove.y;
    if (input.isKeyPressed('w') || input.isKeyPressed('ArrowUp')) moveZ -= 1;
    if (input.isKeyPressed('s') || input.isKeyPressed('ArrowDown')) moveZ += 1;
    if (input.isKeyPressed('a') || input.isKeyPressed('ArrowLeft')) moveX -= 1;
    if (input.isKeyPressed('d') || input.isKeyPressed('ArrowRight')) moveX += 1;

    const ev = stepMarsColony(st, dt, { moveX, moveZ }, bonusesRef.current);
    const audio = AudioManager.getInstance();
    if (ev.solAdvanced) {
      audio.playCorePickup();
      (useAppStore.getState().recordGameResult as (g: 'mars_colony', p: Record<string, unknown>) => void)(
        'mars_colony',
        { sol: st.sol, population: st.population, shardsEarned: st.sol % 3 === 0 ? 1 : 0 }
      );
    }
    if (ev.gameOver && !recordedRef.current) {
      recordedRef.current = true;
      audio.playHitDamage();
      marsColonyChannel.resetTouch();
      (useAppStore.getState().recordGameResult as (g: 'mars_colony', p: Record<string, unknown>) => void)(
        'mars_colony',
        { sol: st.sol, population: st.population }
      );
    }

    if (cursorRef.current) {
      cursorRef.current.position.set(st.cursor.x, 0.14, st.cursor.z);
    }

    for (let i = 0; i < st.pads.length; i++) {
      const p = st.pads[i];
      const grp = padGroupRefs.current[i];
      if (!grp) continue;
      const dome = grp.children[1];
      const solar = grp.children[2];
      const drill = grp.children[3];
      const reactor = grp.children[4];
      if (dome) dome.visible = p.structure === 'bio_dome';
      if (solar) solar.visible = p.structure === 'solar_array';
      if (drill) {
        drill.visible = p.structure === 'ice_drill';
        if (drill.visible) drill.rotation.y += dt * 2.5;
      }
      if (reactor) {
        reactor.visible = p.structure === 'fusion_reactor';
        if (reactor.visible) reactor.rotation.z += dt * 1.8;
      }
      const ring = grp.children[0] as THREE.Mesh | undefined;
      if (ring) {
        ring.material = p.id === st.selectedPadId ? localRes.padSelMat : localRes.padIdleMat;
      }
    }

    for (let i = 0; i < 3; i++) {
      const rMesh = roverRefs.current[i];
      const r = st.rovers[i];
      if (!rMesh) continue;
      if (!r) {
        rMesh.visible = false;
        continue;
      }
      rMesh.visible = true;
      rMesh.position.set(r.x, 0.3, r.z);
      rMesh.rotation.y = r.yaw;
    }

    if (dustInstRef.current) {
      const activeCount = st.stormActive ? DUST_POOL : 0;
      const t = performance.now() * 0.001;
      for (let i = 0; i < activeCount; i++) {
        const x = ((i * 7.3 + t * 18) % 44) - 22;
        const y = 0.8 + (i % 5) * 0.9;
        const z = ((i * 5.1) % 36) - 18;
        dummyObj.position.set(x, y, z);
        dummyObj.scale.setScalar(1);
        dummyObj.updateMatrix();
        dustInstRef.current.setMatrixAt(i, dummyObj.matrix);
      }
      dustInstRef.current.count = activeCount;
      dustInstRef.current.instanceMatrix.needsUpdate = true;
    }

    throttleRef.current.maybeEmit(performance.now(), () =>
      marsColonyChannel.publishSnapshot(snapshotMarsColony(st))
    );
  });

  const st = stateRef.current;

  return (
    <group ref={rootGroupRef}>
      <color attach="background" args={['#1c0905']} />
      <fog attach="fog" args={['#3b150c', 28, 95]} />
      <ambientLight intensity={0.75} />
      <hemisphereLight args={['#fed7aa', '#451a03', 0.85]} />
      <directionalLight position={[18, 30, 16]} intensity={2.1} color="#ffedd5" />

      <CosmicSkyDome zenithHex="#1a0604" horizonHex="#7c2d12" nebulaHex="#fb923c" />
      <SpaceGameStarfield tintHex="#fdba74" count={1100} />

      {/* Jezero Crater Mars Terrain */}
      <mesh position={[0, -0.5, 0]} receiveShadow raycast={NOOP_RAYCAST}>
        <cylinderGeometry args={[28, 30, 1.0, 56]} />
        <meshStandardMaterial
          map={localRes.marsTex ?? undefined}
          bumpMap={localRes.bumpTex ?? undefined}
          bumpScale={0.05}
          roughness={0.85}
        />
      </mesh>

      {/* Rover Cursor Ring */}
      <mesh ref={cursorRef} geometry={localRes.padRingGeo} material={localRes.padSelMat} scale={[0.55, 1, 0.55]} raycast={NOOP_RAYCAST} />

      {/* 10 Colony Pads + Structures */}
      {st.pads.map((p, idx) => (
        <group
          key={p.id}
          ref={(el) => {
            padGroupRefs.current[idx] = el;
          }}
          position={[p.x, 0, p.z]}
        >
          <mesh position={[0, 0.06, 0]} geometry={localRes.padRingGeo} material={localRes.padIdleMat} raycast={NOOP_RAYCAST} />
          <mesh visible={false} position={[0, 0.05, 0]} geometry={localRes.domeGeo} material={localRes.domeMat} raycast={NOOP_RAYCAST} />
          <mesh visible={false} position={[0, 0.65, 0]} rotation={[0.25, 0, 0]} geometry={localRes.solarGeo} material={localRes.solarMat} raycast={NOOP_RAYCAST} />
          <mesh visible={false} position={[0, 1.2, 0]} rotation={[Math.PI, 0, 0]} geometry={localRes.drillGeo} material={localRes.drillMat} raycast={NOOP_RAYCAST} />
          <mesh visible={false} position={[0, 1.4, 0]} geometry={localRes.reactorGeo} material={localRes.reactorMat} raycast={NOOP_RAYCAST} />
        </group>
      ))}

      {/* Autonomous Logistics Rovers */}
      {Array.from({ length: 3 }, (_, idx) => (
        <group
          key={`rov-${idx}`}
          ref={(el) => {
            roverRefs.current[idx] = el;
          }}
          visible={false}
        >
          <mesh geometry={localRes.roverGeo} material={localRes.roverMat} raycast={NOOP_RAYCAST} />
        </group>
      ))}

      {/* Global Dust Storm Wind Streaks */}
      <instancedMesh
        ref={dustInstRef}
        args={[localRes.dustGeo, localRes.dustMat, DUST_POOL]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};

export default MarsColonyScene;
