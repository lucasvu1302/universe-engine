import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { InputManager } from '@/engine/input/InputManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useAppStore } from '@/stores/useAppStore';
import {
  calculateRunShardReward,
  computeCosmicTalentBonuses,
} from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';
import { disposeObjectTree, NOOP_RAYCAST } from '@/scenes/SpaceGames/shared/CharacterModels';
import { CombatVfxSystem } from '@/scenes/SpaceGames/shared/CombatVfx';
import { createHudThrottle } from '@/scenes/SpaceGames/shared/gameHudThrottle';
import { CosmicSkyDome, SpaceGameStarfield } from '@/scenes/SpaceGames/shared/SpaceGameBackdrop';
import {
  createOrbitalRacingState,
  orbitalRacingChannel,
  RACING_TRACKS,
  snapshotOrbitalRacing,
  stepOrbitalRacing,
  type OrbitalRacingState,
  type RacingTrackId,
} from '@/scenes/SpaceGames/engines/orbitalRacingEngine';

const _camDesired = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

export const OrbitalRacingScene: React.FC = () => {
  const { camera } = useThree();
  const [track, setTrack] = useState<RacingTrackId>('mars_valles');
  const cosmicTalents = useAppStore((s) => s.gameProgress.cosmicTalents);
  const bonuses = useMemo(() => computeCosmicTalentBonuses(cosmicTalents), [cosmicTalents]);
  const bonusesRef = useRef(bonuses);
  bonusesRef.current = bonuses;

  const stateRef = useRef<OrbitalRacingState>(createOrbitalRacingState('mars_valles', bonuses));
  const throttleRef = useRef(createHudThrottle(67));
  const recordedRef = useRef(false);

  const craftGroupRef = useRef<THREE.Group>(null);
  const gateRingMatsRef = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const vfx = useMemo(() => new CombatVfxSystem(), []);

  const localRes = useMemo(() => {
    const bodyGeo = new THREE.ConeGeometry(0.9, 3.8, 6);
    bodyGeo.rotateX(Math.PI / 2);
    const wingGeo = new THREE.BoxGeometry(3.4, 0.14, 1.3);
    const craftMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.78,
      roughness: 0.22,
    });
    const thrusterMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false });
    const gateGeo = new THREE.TorusGeometry(4.6, 0.28, 8, 28);
    const padGeo = new THREE.BoxGeometry(5.5, 0.15, 7.5);
    const padMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.55,
      toneMapped: false,
    });
    return { bodyGeo, wingGeo, craftMat, thrusterMat, gateGeo, padGeo, padMat };
  }, []);

  useEffect(() => {
    const snapCam = () => {
      const c = stateRef.current.craft;
      camera.position.set(c.x - Math.sin(c.yaw) * 10, c.y + 4.2, c.z - Math.cos(c.yaw) * 10);
      camera.lookAt(c.x + Math.sin(c.yaw) * 8, c.y + 1.0, c.z + Math.cos(c.yaw) * 8);
    };
    orbitalRacingChannel.resetTouch();
    snapCam();
    orbitalRacingChannel.publishSnapshot(snapshotOrbitalRacing(stateRef.current));

    const unsub = orbitalRacingChannel.subscribeCommand((cmd) => {
      if (cmd.type === 'switch_track') {
        stateRef.current = createOrbitalRacingState(cmd.track, bonusesRef.current);
        recordedRef.current = false;
        vfx.clear();
        orbitalRacingChannel.resetTouch();
        setTrack(cmd.track);
        snapCam();
      } else if (cmd.type === 'restart') {
        stateRef.current = createOrbitalRacingState(stateRef.current.track, bonusesRef.current);
        recordedRef.current = false;
        vfx.clear();
        orbitalRacingChannel.resetTouch();
        snapCam();
      }
      throttleRef.current.forceEmit(performance.now(), () =>
        orbitalRacingChannel.publishSnapshot(snapshotOrbitalRacing(stateRef.current))
      );
    });

    const craftNode = craftGroupRef.current;
    return () => {
      unsub();
      orbitalRacingChannel.reset(snapshotOrbitalRacing(createOrbitalRacingState('mars_valles')));
      if (craftNode) disposeObjectTree(craftNode);
      vfx.dispose();
      Object.values(localRes).forEach((r) => r.dispose());
    };
  }, [camera, localRes, vfx]);

  useFrame((_, delta) => {
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    const st = stateRef.current;
    const input = InputManager.getInstance();

    let throttle = -orbitalRacingChannel.touchMove.y;
    let steer = orbitalRacingChannel.touchMove.x;
    if (input.isKeyPressed('w') || input.isKeyPressed('ArrowUp')) throttle = 1;
    else if (input.isKeyPressed('s') || input.isKeyPressed('ArrowDown')) throttle = -0.5;
    if (input.isKeyPressed('a') || input.isKeyPressed('ArrowLeft')) steer -= 1;
    if (input.isKeyPressed('d') || input.isKeyPressed('ArrowRight')) steer += 1;

    const drift =
      input.isKeyPressed('Shift') ||
      input.isKeyPressed('k') ||
      Boolean(orbitalRacingChannel.touchActions.drift);
    const boost =
      input.isKeyPressed(' ') ||
      input.isKeyPressed('Space') ||
      input.isKeyPressed('j') ||
      Boolean(orbitalRacingChannel.touchActions.boost);

    const ev = stepOrbitalRacing(st, dt, { throttle, steer, drift, boost }, bonusesRef.current);
    const audio = AudioManager.getInstance();

    if (ev.gatePassed) {
      audio.playCorePickup();
      vfx.spawnShockwave(st.craft.x, st.craft.y, st.craft.z, '#38bdf8', 5.2, 0.35);
    }
    if (ev.boosted) {
      audio.playDashBoost();
    }
    if (ev.finished && !recordedRef.current) {
      recordedRef.current = true;
      audio.playVictoryFanfare();
      orbitalRacingChannel.resetTouch();
      const shardsEarned = calculateRunShardReward('orbital_racing', { rank: st.rank });
      (useAppStore.getState().recordGameResult as (g: 'orbital_racing', p: Record<string, unknown>) => void)(
        'orbital_racing',
        {
          track: st.track,
          lapTimeSec: st.bestLapSec ?? st.totalElapsedSec,
          rank: st.rank,
          shardsEarned,
        }
      );
    }

    vfx.update(dt);

    if (craftGroupRef.current) {
      craftGroupRef.current.position.set(st.craft.x, st.craft.y + 0.9, st.craft.z);
      craftGroupRef.current.rotation.set(0, st.craft.yaw, st.craft.bankAngle);
    }

    for (let i = 0; i < st.gates.length; i++) {
      const mat = gateRingMatsRef.current[i];
      if (!mat) continue;
      if (i === st.nextGateIndex) {
        mat.color.set('#fbbf24');
      } else if (st.gates[i].isBoostPad) {
        mat.color.set('#22d3ee');
      } else {
        mat.color.set('#64748b');
      }
    }

    const chaseDist = st.boostActiveTimer > 0 ? 11.5 : 9.8;
    _camDesired.set(
      st.craft.x - Math.sin(st.craft.yaw) * chaseDist,
      st.craft.y + 4.3,
      st.craft.z - Math.cos(st.craft.yaw) * chaseDist
    );
    _lookTarget.set(
      st.craft.x + Math.sin(st.craft.yaw) * 9,
      st.craft.y + 1.1,
      st.craft.z + Math.cos(st.craft.yaw) * 9
    );
    camera.position.lerp(_camDesired, 1 - Math.exp(-7 * dt));
    camera.lookAt(_lookTarget);

    throttleRef.current.maybeEmit(performance.now(), () =>
      orbitalRacingChannel.publishSnapshot(snapshotOrbitalRacing(st))
    );
  });

  const cfg = RACING_TRACKS[track];
  const st = stateRef.current;

  return (
    <group>
      <color attach="background" args={[cfg.skyColor]} />
      <fog attach="fog" args={[cfg.skyColor, 40, 175]} />
      <ambientLight intensity={0.78} />
      <hemisphereLight args={['#e0f2fe', cfg.horizonColor, 0.88]} />
      <directionalLight position={[24, 40, 18]} intensity={2.2} color="#fef3c7" />

      <CosmicSkyDome zenithHex={cfg.skyColor} horizonHex={cfg.horizonColor} nebulaHex={cfg.accentColor} />
      <SpaceGameStarfield tintHex={cfg.accentColor} count={1400} />

      {/* Ground Track Plane */}
      <mesh position={[0, -1.6, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
        <circleGeometry args={[110, 48]} />
        <meshStandardMaterial color={cfg.trackColor} roughness={0.85} metalness={0.18} />
      </mesh>

      {/* 12 Illuminated Speed Gates */}
      {st.gates.map((g, idx) => (
        <group key={`${track}-${g.id}`} position={[g.x, g.y + 2.4, g.z]} rotation={[0, g.yaw, 0]}>
          <mesh geometry={localRes.gateGeo} raycast={NOOP_RAYCAST}>
            <meshBasicMaterial
              ref={(m) => {
                gateRingMatsRef.current[idx] = m;
              }}
              color={idx === 1 ? '#fbbf24' : '#64748b'}
              toneMapped={false}
            />
          </mesh>
          {g.isBoostPad && (
            <mesh position={[0, -2.2, 0]} geometry={localRes.padGeo} material={localRes.padMat} raycast={NOOP_RAYCAST} />
          )}
        </group>
      ))}

      {/* Anti-Gravity Racer Craft */}
      <group ref={craftGroupRef}>
        <mesh geometry={localRes.bodyGeo} material={localRes.craftMat} raycast={NOOP_RAYCAST} />
        <mesh geometry={localRes.wingGeo} material={localRes.craftMat} position={[0, 0, -0.5]} raycast={NOOP_RAYCAST} />
        <mesh position={[-0.7, 0, -1.8]} material={localRes.thrusterMat} raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[0.25, 8, 8]} />
        </mesh>
        <mesh position={[0.7, 0, -1.8]} material={localRes.thrusterMat} raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[0.25, 8, 8]} />
        </mesh>
      </group>

      <primitive object={vfx.group} />
    </group>
  );
};

export default OrbitalRacingScene;
