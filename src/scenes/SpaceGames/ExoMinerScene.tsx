import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { InputManager } from '@/engine/input/InputManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useAppStore } from '@/stores/useAppStore';
import { computeCosmicTalentBonuses } from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';
import {
  animateAlienMonster,
  animateHumanoidRun,
  buildAstronautRig,
  buildSpaceBugRig,
  disposeObjectTree,
  NOOP_RAYCAST,
} from '@/scenes/SpaceGames/shared/CharacterModels';
import { CombatVfxSystem, type HealthBarEntry } from '@/scenes/SpaceGames/shared/CombatVfx';
import {
  createHazardMetalFloorTexture,
  createStoneBumpTexture,
} from '@/scenes/SpaceGames/shared/ProceduralPbrTextures';
import { createHudThrottle } from '@/scenes/SpaceGames/shared/gameHudThrottle';
import {
  CosmicSkyDome,
  createPlanetaryArenaTexture,
  SpaceGameStarfield,
} from '@/scenes/SpaceGames/shared/SpaceGameBackdrop';
import {
  BASE_RADIUS,
  createExoMinerState,
  exoMinerChannel,
  snapshotExoMiner,
  stepExoMiner,
  TURRET_SLOTS,
  type CrystalVeinType,
  type ExoMinerState,
} from '@/scenes/SpaceGames/engines/exoMinerEngine';

const VEIN_COLORS: Record<CrystalVeinType, string> = {
  helium3: '#22d3ee',
  cryo: '#60a5fa',
  magma: '#fb923c',
};

const MAX_BUGS = 8;

export const ExoMinerScene: React.FC = () => {
  const { camera } = useThree();
  const minerUpgrades = useAppStore((s) => s.gameProgress.minerUpgrades);
  const cosmicTalents = useAppStore((s) => s.gameProgress.cosmicTalents);
  const bonuses = useMemo(() => computeCosmicTalentBonuses(cosmicTalents), [cosmicTalents]);
  const bonusesRef = useRef(bonuses);
  bonusesRef.current = bonuses;

  const stateRef = useRef<ExoMinerState>(createExoMinerState(minerUpgrades, bonuses));
  const throttleRef = useRef(createHudThrottle(67));
  const recordedBestRef = useRef(0);
  const pointerMineRef = useRef(false);
  const minePointerIdRef = useRef<number | null>(null);
  const sparkAccRef = useRef(0);

  const playerRig = useMemo(() => buildAstronautRig('#34d399'), []);
  const bugPool = useMemo(() => Array.from({ length: MAX_BUGS }, () => buildSpaceBugRig()), []);
  const vfx = useMemo(() => new CombatVfxSystem(), []);
  const hpScratch = useMemo<HealthBarEntry[]>(() => [], []);
  const shakeOut = useMemo(() => new THREE.Vector3(), []);

  const miningBeamRef = useRef<THREE.Mesh>(null);
  const turretBeamRef = useRef<THREE.Mesh>(null);
  const veinRefs = useRef<Array<THREE.Group | null>>([]);
  const turretHeadRefs = useRef<Array<THREE.Mesh | null>>([]);
  const dirLightRef = useRef<THREE.DirectionalLight>(null);

  const localRes = useMemo(() => {
    const beamGeo = new THREE.CylinderGeometry(0.11, 0.11, 1, 8);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    const turretBeamMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.96,
      toneMapped: false,
    });
    const crystalGeo = new THREE.ConeGeometry(0.55, 1.85, 6);
    const smallCrystalGeo = new THREE.ConeGeometry(0.38, 1.3, 5);
    const groundGeo = new THREE.CylinderGeometry(31, 33, 1.5, 56);
    const domeGeo = new THREE.SphereGeometry(3.4, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const baseRingGeo = new THREE.RingGeometry(BASE_RADIUS - 0.18, BASE_RADIUS, 48);
    baseRingGeo.rotateX(-Math.PI / 2);
    const bumpTex = createStoneBumpTexture();
    const deckTex = createHazardMetalFloorTexture('#334155', '#34d399');
    return {
      beamGeo,
      beamMat,
      turretBeamMat,
      crystalGeo,
      smallCrystalGeo,
      groundGeo,
      domeGeo,
      baseRingGeo,
      bumpTex,
      deckTex,
    };
  }, []);

  useEffect(() => {
    stateRef.current.upgrades = { ...minerUpgrades };
    stateRef.current.cargoCapacity = 8 + (minerUpgrades.o2 - 1) * 2;
  }, [minerUpgrades]);

  const pausedRef = useRef(false);

  useEffect(() => {
    const snapCameraToPlayer = () => {
      const p = stateRef.current.player;
      camera.position.set(p.x * 0.72, 12.2, p.z + 17.8);
      camera.lookAt(p.x * 0.85, 1.8, p.z - 4.5);
    };

    exoMinerChannel.resetTouch();
    snapCameraToPlayer();
    exoMinerChannel.publishSnapshot(snapshotExoMiner(stateRef.current));

    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === 'CANVAS') {
        minePointerIdRef.current = e.pointerId;
        pointerMineRef.current = true;
      }
    };
    const onUp = (e: PointerEvent) => {
      if (minePointerIdRef.current === null || minePointerIdRef.current === e.pointerId) {
        minePointerIdRef.current = null;
        pointerMineRef.current = false;
      }
    };
    const clearMine = () => {
      minePointerIdRef.current = null;
      pointerMineRef.current = false;
    };
    const onVis = () => {
      if (document.hidden) clearMine();
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', clearMine, true);
    window.addEventListener('blur', clearMine);
    document.addEventListener('visibilitychange', onVis);

    const unsub = exoMinerChannel.subscribeCommand((cmd) => {
      if (cmd.type === 'restart') {
        const prog = useAppStore.getState().gameProgress;
        stateRef.current = createExoMinerState(prog.minerUpgrades, computeCosmicTalentBonuses(prog.cosmicTalents));
        pausedRef.current = false;
        clearMine();
        vfx.clear();
        exoMinerChannel.resetTouch();
        snapCameraToPlayer();
        throttleRef.current.forceEmit(performance.now(), () =>
          exoMinerChannel.publishSnapshot(snapshotExoMiner(stateRef.current))
        );
      } else if (cmd.type === 'sync_upgrades') {
        stateRef.current.upgrades = { ...cmd.upgrades };
        stateRef.current.cargoCapacity = 8 + (cmd.upgrades.o2 - 1) * 2;
        throttleRef.current.forceEmit(performance.now(), () =>
          exoMinerChannel.publishSnapshot(snapshotExoMiner(stateRef.current))
        );
      } else if (cmd.type === 'set_paused') {
        pausedRef.current = cmd.paused;
        if (cmd.paused) {
          clearMine();
          exoMinerChannel.resetTouch();
        }
      }
    });

    return () => {
      unsub();
      exoMinerChannel.reset(
        snapshotExoMiner(createExoMinerState(useAppStore.getState().gameProgress.minerUpgrades))
      );
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', clearMine, true);
      window.removeEventListener('blur', clearMine);
      document.removeEventListener('visibilitychange', onVis);
      disposeObjectTree(playerRig.root);
      bugPool.forEach((b) => disposeObjectTree(b.root));
      vfx.dispose();
      Object.values(localRes).forEach((r) => r?.dispose());
    };
  }, [playerRig, bugPool, vfx, localRes, camera]);

  useFrame((_, delta) => {
    const clampedDt = Math.min(Math.max(delta, 0.001), 0.05);
    const st = stateRef.current;
    if (pausedRef.current) return;
    const input = InputManager.getInstance();

    let moveX = exoMinerChannel.touchMove.x;
    let moveZ = exoMinerChannel.touchMove.y;
    if (input.isKeyPressed('w') || input.isKeyPressed('ArrowUp')) moveZ -= 1;
    if (input.isKeyPressed('s') || input.isKeyPressed('ArrowDown')) moveZ += 1;
    if (input.isKeyPressed('a') || input.isKeyPressed('ArrowLeft')) moveX -= 1;
    if (input.isKeyPressed('d') || input.isKeyPressed('ArrowRight')) moveX += 1;

    const mine =
      pointerMineRef.current ||
      input.isKeyPressed('e') ||
      input.isKeyPressed(' ') ||
      input.isKeyPressed('Space') ||
      Boolean(exoMinerChannel.touchActions.mine);
    const boost =
      input.isKeyPressed('Shift') || Boolean(exoMinerChannel.touchActions.boost);

    const ev = stepExoMiner(st, clampedDt, { moveX, moveZ, mine, boost }, bonusesRef.current);
    const audio = AudioManager.getInstance();

    const activeVein = st.veins.find((v) => v.id === st.miningTargetVeinId);
    if (st.isMining && activeVein) {
      sparkAccRef.current += clampedDt;
      if (sparkAccRef.current >= 0.08) {
        sparkAccRef.current = 0;
        vfx.spawnContinuousSpark(activeVein.x, 1.1, activeVein.z, VEIN_COLORS[activeVein.type]);
      }
    }
    if (ev.minedOre) {
      audio.playCorePickup();
      vfx.spawnHitImpact(st.player.x, 1.2, st.player.z, '#34d399', true);
    }
    if (ev.turretFired) audio.playLaserShot();
    for (const hp of ev.turretHitPoints) {
      vfx.spawnHitImpact(hp.x, 0.85, hp.z, '#38bdf8', false);
    }
    for (const kp of ev.bugKillPoints) {
      vfx.spawnExplosion(kp.x, 0.85, kp.z, '#a3e635', false);
    }
    if (ev.bugHit) {
      audio.playHitDamage();
      vfx.spawnHitImpact(st.player.x, 1.0, st.player.z, '#f43f5e', false);
    }
    if (ev.soldCredits > 0) {
      audio.playLevelUp();
      vfx.spawnShockwave(0, 0.2, 0, '#34d399', BASE_RADIUS, 0.55);
      useAppStore.getState().recordGameResult('exo_miner', {
        creditsEarned: ev.soldCredits,
        score: st.sessionScore,
      });
      recordedBestRef.current = Math.max(recordedBestRef.current, st.sessionScore);
    }
    if (ev.evacuated) {
      audio.playExplosion();
      vfx.spawnExplosion(st.player.x, 1.1, st.player.z, '#ef4444', false);
      exoMinerChannel.resetTouch();
    }

    vfx.update(clampedDt);

    // Explorer Astronaut rig
    playerRig.root.position.set(st.player.x, 0, st.player.z);
    playerRig.root.rotation.y = st.player.yaw;
    animateHumanoidRun(playerRig, st.elapsedSec, st.player.speedNorm, boost && st.battery > 5);

    // Mining laser beam connecting astronaut to active crystal cluster
    if (miningBeamRef.current) {
      if (st.isMining && activeVein) {
        miningBeamRef.current.visible = true;
        const mx = (st.player.x + activeVein.x) * 0.5;
        const mz = (st.player.z + activeVein.z) * 0.5;
        const len = Math.hypot(activeVein.x - st.player.x, activeVein.z - st.player.z);
        miningBeamRef.current.position.set(mx, 1.05, mz);
        miningBeamRef.current.rotation.y = Math.atan2(activeVein.x - st.player.x, activeVein.z - st.player.z);
        miningBeamRef.current.scale.set(1, 1, Math.max(0.1, len));
      } else {
        miningBeamRef.current.visible = false;
      }
    }

    // Crystal cluster scale & slow shimmer rotation
    st.veins.forEach((v, idx) => {
      const grp = veinRefs.current[idx];
      if (!grp) return;
      grp.visible = v.remaining > 0;
      const s = 0.65 + (v.remaining / v.maxRemaining) * 0.55;
      grp.scale.setScalar(s);
      grp.rotation.y = st.elapsedSec * 0.35 + v.id;
    });

    // Articulated Nocturnal Acid Beetles + HP bars
    hpScratch.length = 0;
    const bugCount = Math.min(st.bugs.length, MAX_BUGS);
    for (let i = 0; i < bugCount; i++) {
      const b = st.bugs[i];
      const rig = bugPool[i];
      rig.root.visible = true;
      rig.root.position.set(b.x, 0.04, b.z);
      rig.root.rotation.y = Math.atan2(st.player.x - b.x, st.player.z - b.z);
      animateAlienMonster(rig, st.elapsedSec + b.id * 0.4, 1.05, b.hitFlash ?? 0, 1.0);
      if (b.hp < b.maxHp) {
        hpScratch.push({ x: b.x, y: 1.55, z: b.z, ratio: b.hp / b.maxHp, width: 1.25 });
      }
    }
    for (let i = bugCount; i < MAX_BUGS; i++) {
      bugPool[i].root.visible = false;
    }
    vfx.updateHealthBars(hpScratch, camera.quaternion);

    // Turret aiming & laser flash
    if (turretBeamRef.current) {
      const shot = st.turretShots[0];
      if (shot) {
        turretBeamRef.current.visible = true;
        const mx = (shot.x1 + shot.x2) * 0.5;
        const mz = (shot.z1 + shot.z2) * 0.5;
        const len = Math.hypot(shot.x2 - shot.x1, shot.z2 - shot.z1);
        turretBeamRef.current.position.set(mx, 1.4, mz);
        turretBeamRef.current.rotation.y = Math.atan2(shot.x2 - shot.x1, shot.z2 - shot.z1);
        turretBeamRef.current.scale.set(1, 1, Math.max(0.1, len));
      } else {
        turretBeamRef.current.visible = false;
      }
    }

    for (let t = 0; t < turretHeadRefs.current.length; t++) {
      const head = turretHeadRefs.current[t];
      if (!head) continue;
      if (st.bugs.length > 0) {
        const nearest = st.bugs[0];
        const slot = TURRET_SLOTS[t];
        head.rotation.y = Math.atan2(nearest.x - slot.x, nearest.z - slot.z);
      } else {
        head.rotation.y = st.elapsedSec * 0.6 + t;
      }
    }

    // Dynamic Day/Night sun brightness
    if (dirLightRef.current) {
      const isNight = st.dayPhase >= 0.58;
      dirLightRef.current.intensity = isNight ? 1.05 : 2.25;
    }

    const camDamp = 1 - Math.exp(-6.5 * clampedDt);
    const cx = st.player.x * 0.72;
    const cy = 12.2;
    const cz = st.player.z + 17.8;
    vfx.getShakeOffset(st.elapsedSec, shakeOut);
    camera.position.x += (cx - camera.position.x) * camDamp + shakeOut.x * 0.3;
    camera.position.y += (cy - camera.position.y) * camDamp + shakeOut.y * 0.3;
    camera.position.z += (cz - camera.position.z) * camDamp + shakeOut.z * 0.3;
    camera.lookAt(st.player.x * 0.85, 1.8, st.player.z - 4.5);

    const now = performance.now();
    if (ev.minedOre || ev.soldCredits > 0 || ev.evacuated) {
      throttleRef.current.forceEmit(now, () =>
        exoMinerChannel.publishSnapshot(snapshotExoMiner(st))
      );
    } else {
      throttleRef.current.maybeEmit(now, () =>
        exoMinerChannel.publishSnapshot(snapshotExoMiner(st))
      );
    }
  });

  const activeTurrets = Math.min(3, minerUpgrades.turrets);
  const groundTex = useMemo(
    () => createPlanetaryArenaTexture('#5c3d30', '#2b1c18', '#34d399', 55),
    []
  );

  useEffect(() => {
    return () => {
      groundTex?.dispose();
    };
  }, [groundTex]);

  return (
    <group>
      <color attach="background" args={['#080d1a']} />
      <fog attach="fog" args={['#10192b', 36, 128]} />
      <ambientLight intensity={0.72} />
      <hemisphereLight args={['#7dd3fc', '#3b241c', 0.82]} />
      <directionalLight
        ref={dirLightRef}
        castShadow
        position={[16, 28, 16]}
        intensity={2.25}
        color="#fef3c7"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={2}
        shadow-camera-far={90}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
      />
      <CosmicSkyDome zenithHex="#050814" horizonHex="#311d17" nebulaHex="#34d399" />
      <SpaceGameStarfield tintHex="#34d399" count={1300} />

      {/* Outpost Ground with Procedural Regolith Craters & BumpMap Relief */}
      <mesh position={[0, -0.75, 0]} geometry={localRes.groundGeo} receiveShadow raycast={NOOP_RAYCAST}>
        <meshStandardMaterial
          map={groundTex ?? undefined}
          bumpMap={localRes.bumpTex ?? undefined}
          bumpScale={0.075}
          color={groundTex ? '#ffffff' : '#47332a'}
          roughness={0.88}
          metalness={0.08}
        />
      </mesh>

      {/* Distant Gas Giant & Moon on Outpost Horizon */}
      <group position={[18, 16, -68]}>
        <mesh raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[12, 26, 22]} />
          <meshStandardMaterial color="#f59e0b" emissive="#b45309" emissiveIntensity={0.24} roughness={0.72} />
        </mesh>
        <mesh rotation={[Math.PI / 2.7, -0.2, 0.15]} raycast={NOOP_RAYCAST}>
          <ringGeometry args={[15, 24, 48]} />
          <meshBasicMaterial color="#fde68a" transparent opacity={0.55} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Armored Habitat Dome Base & Landing Deck Ring */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.05, 0]} receiveShadow raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[3.75, 3.85, 0.1, 32]} />
          <meshStandardMaterial
            map={localRes.deckTex ?? undefined}
            color={localRes.deckTex ? '#ffffff' : '#475569'}
            roughness={0.45}
            metalness={0.65}
          />
        </mesh>
        <mesh geometry={localRes.domeGeo} castShadow receiveShadow raycast={NOOP_RAYCAST}>
          <meshStandardMaterial
            color="#bae6fd"
            emissive="#0284c7"
            emissiveIntensity={0.48}
            transparent
            opacity={0.78}
            roughness={0.18}
            metalness={0.25}
          />
        </mesh>
        <mesh position={[0, 3.8, 0]} castShadow raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[0.15, 0.25, 2.2, 8]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.6} toneMapped={false} />
        </mesh>
        <mesh position={[-5.2, 1.4, -1.5]} rotation={[-0.35, 0, 0]} castShadow raycast={NOOP_RAYCAST}>
          <boxGeometry args={[3.4, 0.1, 1.8]} />
          <meshStandardMaterial color="#1d4ed8" metalness={0.78} roughness={0.2} />
        </mesh>
        <mesh position={[5.2, 1.4, -1.5]} rotation={[-0.35, 0, 0]} castShadow raycast={NOOP_RAYCAST}>
          <boxGeometry args={[3.4, 0.1, 1.8]} />
          <meshStandardMaterial color="#1d4ed8" metalness={0.78} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.08, 0]} geometry={localRes.baseRingGeo} raycast={NOOP_RAYCAST}>
          <meshBasicMaterial color="#34d399" transparent opacity={0.8} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      </group>

      {/* Auto-Defense Turrets (0..3) with Rotating Twin-Barrel Heads */}
      {TURRET_SLOTS.slice(0, activeTurrets).map((slot, idx) => (
        <group key={idx} position={[slot.x, 0, slot.z]}>
          <mesh position={[0, 0.65, 0]} castShadow receiveShadow raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.45, 0.65, 1.3, 12]} />
            <meshStandardMaterial color="#475569" metalness={0.72} roughness={0.35} />
          </mesh>
          <mesh
            ref={(el) => {
              turretHeadRefs.current[idx] = el;
            }}
            position={[0, 1.45, 0]}
            castShadow
            raycast={NOOP_RAYCAST}
          >
            <boxGeometry args={[0.72, 0.45, 1.05]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={1.0} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Jagged 3-Spire Glowing Crystal Vein Clusters */}
      {stateRef.current.veins.map((v, idx) => (
        <group
          key={v.id}
          ref={(el) => {
            veinRefs.current[idx] = el;
          }}
          position={[v.x, 0.05, v.z]}
        >
          <mesh position={[0, 0.92, 0]} geometry={localRes.crystalGeo} castShadow raycast={NOOP_RAYCAST}>
            <meshStandardMaterial
              color={VEIN_COLORS[v.type]}
              emissive={VEIN_COLORS[v.type]}
              emissiveIntensity={1.45}
              roughness={0.16}
              metalness={0.35}
              toneMapped={false}
            />
          </mesh>
          <mesh
            position={[-0.48, 0.56, 0.25]}
            rotation={[0.22, 0.4, 0.35]}
            geometry={localRes.smallCrystalGeo}
            castShadow
            raycast={NOOP_RAYCAST}
          >
            <meshStandardMaterial
              color={VEIN_COLORS[v.type]}
              emissive={VEIN_COLORS[v.type]}
              emissiveIntensity={1.2}
              roughness={0.18}
              toneMapped={false}
            />
          </mesh>
          <mesh
            position={[0.45, 0.54, -0.25]}
            rotation={[-0.25, -0.5, -0.35]}
            geometry={localRes.smallCrystalGeo}
            castShadow
            raycast={NOOP_RAYCAST}
          >
            <meshStandardMaterial
              color={VEIN_COLORS[v.type]}
              emissive={VEIN_COLORS[v.type]}
              emissiveIntensity={1.2}
              roughness={0.18}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Explorer Astronaut, 8 Articulated Night Acid Beetles, Laser Beams & Combat VFX */}
      <primitive object={playerRig.root} />
      {bugPool.map((b, idx) => (
        <primitive key={idx} object={b.root} />
      ))}
      <primitive object={vfx.group} />
      <mesh
        ref={miningBeamRef}
        visible={false}
        geometry={localRes.beamGeo}
        material={localRes.beamMat}
        raycast={NOOP_RAYCAST}
      />
      <mesh
        ref={turretBeamRef}
        visible={false}
        geometry={localRes.beamGeo}
        material={localRes.turretBeamMat}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};

export default ExoMinerScene;
