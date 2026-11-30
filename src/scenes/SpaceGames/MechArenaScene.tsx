import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { InputManager } from '@/engine/input/InputManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useAppStore } from '@/stores/useAppStore';
import { computeCosmicTalentBonuses } from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';
import {
  animateHumanoidRun,
  buildBossTitanRig,
  buildSpaceMechRig,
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
  SpaceGameStarfield,
} from '@/scenes/SpaceGames/shared/SpaceGameBackdrop';
import {
  ARENA_PILLARS,
  continueMechArenaEndless,
  createMechArenaState,
  evolveMechWeapon,
  mechArenaChannel,
  snapshotMechArena,
  stepMechArena,
  type MechArenaState,
} from '@/scenes/SpaceGames/engines/mechArenaEngine';
import {
  calculateRunShardReward,
} from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';

const MAX_PROJ = 48;
const MAX_ENEMY_MECHS = 8;
const dummyObj = new THREE.Object3D();
const _boltColor = new THREE.Color();

export const MechArenaScene: React.FC = () => {
  const { camera, gl } = useThree();
  const mechPaint = useAppStore((s) => s.gameProgress.mechPaint);
  const mechUpgrades = useAppStore((s) => s.gameProgress.mechUpgrades);
  const cosmicTalents = useAppStore((s) => s.gameProgress.cosmicTalents);
  const bonuses = useMemo(() => computeCosmicTalentBonuses(cosmicTalents), [cosmicTalents]);
  const bonusesRef = useRef(bonuses);
  bonusesRef.current = bonuses;

  const stateRef = useRef<MechArenaState>(createMechArenaState(mechUpgrades, bonuses));
  const throttleRef = useRef(createHudThrottle(67));
  const mouseLeftRef = useRef(false);
  const mouseRightRef = useRef(false);
  const leftPointerIdRef = useRef<number | null>(null);
  const rightPointerIdRef = useRef<number | null>(null);
  const committedCreditsRef = useRef(0);
  const pausedRef = useRef(false);
  const recordedRef = useRef(false);
  const plasmaRecoilRef = useRef(0);

  const playerRig = useMemo(() => buildSpaceMechRig(mechPaint), [mechPaint]);
  const bossRig = useMemo(() => buildBossTitanRig(), []);
  const enemyPool = useMemo(
    () => Array.from({ length: MAX_ENEMY_MECHS }, () => buildSpaceMechRig('obsidian')),
    []
  );
  const vfx = useMemo(() => new CombatVfxSystem(), []);
  const hpScratch = useMemo<HealthBarEntry[]>(() => [], []);
  const shakeOut = useMemo(() => new THREE.Vector3(), []);

  const projInstRef = useRef<THREE.InstancedMesh>(null);
  const telegraphInstRef = useRef<THREE.InstancedMesh>(null);
  const railBeamGroupRef = useRef<THREE.Group>(null);
  const overdriveAuraRef = useRef<THREE.Mesh>(null);

  const localRes = useMemo(() => {
    const projGeo = new THREE.CapsuleGeometry(0.16, 1.05, 4, 8);
    projGeo.rotateX(Math.PI / 2);
    const projMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    const teleGeo = new THREE.RingGeometry(0.76, 1.0, 32);
    teleGeo.rotateX(-Math.PI / 2);
    const teleMat = new THREE.MeshBasicMaterial({
      color: '#f43f5e',
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const beamCoreGeo = new THREE.CylinderGeometry(0.18, 0.18, 1.0, 10);
    beamCoreGeo.rotateX(Math.PI / 2);
    const beamCoreMat = new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.98,
      toneMapped: false,
    });
    const beamHaloGeo = new THREE.CylinderGeometry(0.48, 0.48, 1.0, 10);
    beamHaloGeo.rotateX(Math.PI / 2);
    const beamHaloMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const arenaFloorGeo = new THREE.CylinderGeometry(24, 26, 1.4, 56);
    const rimGeo = new THREE.TorusGeometry(23.5, 0.35, 10, 56);
    rimGeo.rotateX(Math.PI / 2);
    const pillarGeo = new THREE.BoxGeometry(2.2, 3.8, 2.2);
    const bumpTex = createStoneBumpTexture();
    const deckTex = createHazardMetalFloorTexture('#1e293b', '#38bdf8');
    return {
      projGeo,
      projMat,
      teleGeo,
      teleMat,
      beamCoreGeo,
      beamCoreMat,
      beamHaloGeo,
      beamHaloMat,
      arenaFloorGeo,
      rimGeo,
      pillarGeo,
      bumpTex,
      deckTex,
    };
  }, []);

  useEffect(() => {
    return () => {
      disposeObjectTree(playerRig.root);
    };
  }, [playerRig]);

  useEffect(() => {
    const snapCameraToPlayer = () => {
      const p = stateRef.current.player;
      camera.position.set(p.x * 0.65, 12.2, p.z + 20.5);
      camera.lookAt(p.x * 0.75, 2.4, p.z - 6.0);
    };

    mechArenaChannel.resetTouch();
    snapCameraToPlayer();
    mechArenaChannel.publishSnapshot(snapshotMechArena(stateRef.current));

    const dom = gl.domElement;
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    dom.addEventListener('contextmenu', onContextMenu);

    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.tagName !== 'CANVAS') return;
      if (e.button === 2) {
        rightPointerIdRef.current = e.pointerId;
        mouseRightRef.current = true;
      } else if (e.pointerType !== 'mouse' || e.button === 0) {
        leftPointerIdRef.current = e.pointerId;
        mouseLeftRef.current = true;
      }
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        if (e.button === 2) {
          rightPointerIdRef.current = null;
          mouseRightRef.current = false;
        } else if (e.button === 0) {
          leftPointerIdRef.current = null;
          mouseLeftRef.current = false;
        }
      } else {
        if (rightPointerIdRef.current === e.pointerId) {
          rightPointerIdRef.current = null;
          mouseRightRef.current = false;
        }
        if (leftPointerIdRef.current === e.pointerId) {
          leftPointerIdRef.current = null;
          mouseLeftRef.current = false;
        }
      }
    };
    const clearFire = () => {
      leftPointerIdRef.current = null;
      rightPointerIdRef.current = null;
      mouseLeftRef.current = false;
      mouseRightRef.current = false;
    };
    const onVis = () => {
      if (document.hidden) clearFire();
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', clearFire, true);
    window.addEventListener('blur', clearFire);
    document.addEventListener('visibilitychange', onVis);

    const unsub = mechArenaChannel.subscribeCommand((cmd) => {
      const curBonuses = computeCosmicTalentBonuses(useAppStore.getState().gameProgress.cosmicTalents);
      if (cmd.type === 'restart') {
        const upg = useAppStore.getState().gameProgress.mechUpgrades;
        stateRef.current = createMechArenaState(upg, curBonuses);
        recordedRef.current = false;
        committedCreditsRef.current = 0;
        pausedRef.current = false;
        clearFire();
        vfx.clear();
        mechArenaChannel.resetTouch();
        snapCameraToPlayer();
        throttleRef.current.forceEmit(performance.now(), () =>
          mechArenaChannel.publishSnapshot(snapshotMechArena(stateRef.current, curBonuses))
        );
      } else if (cmd.type === 'continue_endless') {
        continueMechArenaEndless(stateRef.current);
        recordedRef.current = false;
        pausedRef.current = false;
        clearFire();
        vfx.clear();
        mechArenaChannel.resetTouch();
        throttleRef.current.forceEmit(performance.now(), () =>
          mechArenaChannel.publishSnapshot(snapshotMechArena(stateRef.current, curBonuses))
        );
      } else if (cmd.type === 'refresh_upgrades') {
        const upg = useAppStore.getState().gameProgress.mechUpgrades;
        const prevMax = stateRef.current.maxArmor;
        stateRef.current.upgrades = { ...upg };
        const nextMax = Math.round((120 + (upg.armor - 1) * 35) * curBonuses.hullMult);
        stateRef.current.maxArmor = nextMax;
        if (stateRef.current.phase === 'playing' && nextMax > prevMax) {
          stateRef.current.armor = Math.min(nextMax, stateRef.current.armor + (nextMax - prevMax));
        }
        throttleRef.current.forceEmit(performance.now(), () =>
          mechArenaChannel.publishSnapshot(snapshotMechArena(stateRef.current, curBonuses))
        );
      } else if (cmd.type === 'evolve_weapon') {
        if (evolveMechWeapon(stateRef.current, cmd.evolution)) {
          AudioManager.getInstance().playLevelUp();
          vfx.spawnShockwave(stateRef.current.player.x, 0.4, stateRef.current.player.z, '#22d3ee', 8, 0.5);
          throttleRef.current.forceEmit(performance.now(), () =>
            mechArenaChannel.publishSnapshot(snapshotMechArena(stateRef.current, curBonuses))
          );
        }
      } else if (cmd.type === 'set_paused') {
        pausedRef.current = cmd.paused;
        if (cmd.paused) {
          clearFire();
          mechArenaChannel.resetTouch();
        }
      }
    });

    return () => {
      unsub();
      dom.removeEventListener('contextmenu', onContextMenu);
      mechArenaChannel.reset(
        snapshotMechArena(createMechArenaState(useAppStore.getState().gameProgress.mechUpgrades))
      );
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', clearFire, true);
      window.removeEventListener('blur', clearFire);
      document.removeEventListener('visibilitychange', onVis);
      disposeObjectTree(bossRig.root);
      enemyPool.forEach((rig) => disposeObjectTree(rig.root));
      vfx.dispose();
      Object.values(localRes).forEach((r) => {
        if (r && (r as { userData?: { localOwned?: boolean } }).userData?.localOwned !== false) {
          r.dispose();
        }
      });
    };
  }, [bossRig, enemyPool, localRes, camera, gl, vfx]);

  useFrame((_, delta) => {
    const clampedDt = Math.min(Math.max(delta, 0.001), 0.05);
    const st = stateRef.current;
    if (pausedRef.current) return;
    const input = InputManager.getInstance();

    let moveX = mechArenaChannel.touchMove.x;
    let moveZ = mechArenaChannel.touchMove.y;
    if (input.isKeyPressed('w') || input.isKeyPressed('ArrowUp')) moveZ -= 1;
    if (input.isKeyPressed('s') || input.isKeyPressed('ArrowDown')) moveZ += 1;
    if (input.isKeyPressed('a') || input.isKeyPressed('ArrowLeft')) moveX -= 1;
    if (input.isKeyPressed('d') || input.isKeyPressed('ArrowRight')) moveX += 1;

    const firePlasma =
      mouseLeftRef.current ||
      input.isKeyPressed('j') ||
      Boolean(mechArenaChannel.touchActions.fire);
    const fireRailgun =
      mouseRightRef.current ||
      input.isKeyPressed('k') ||
      Boolean(mechArenaChannel.touchActions.rail);
    const boost =
      input.isKeyPressed(' ') ||
      input.isKeyPressed('Space') ||
      input.isKeyPressed('Shift') ||
      Boolean(mechArenaChannel.touchActions.boost);
    const overdrive =
      input.isKeyPressed('q') ||
      input.isKeyPressed('e') ||
      Boolean(mechArenaChannel.touchActions.overdrive);

    const curBonuses = bonusesRef.current;
    const ev = stepMechArena(st, clampedDt, {
      moveX,
      moveZ,
      firePlasma,
      fireRailgun,
      boost,
      overdrive,
    }, curBonuses);

    const audio = AudioManager.getInstance();
    if (ev.plasmaFired) {
      audio.playLaserShot();
      plasmaRecoilRef.current = 1.0;
      vfx.spawnMuzzleFlash(
        st.player.x + Math.sin(st.player.yaw) * 1.9,
        1.85,
        st.player.z + Math.cos(st.player.yaw) * 1.9,
        st.overdriveActiveTimer > 0 ? '#fde047' : '#38bdf8',
        1.35
      );
    }
    if (ev.railgunFired) {
      audio.playLaserShot();
      plasmaRecoilRef.current = 1.5;
      vfx.spawnMuzzleFlash(
        st.player.x + Math.sin(st.player.yaw) * 2.1,
        1.85,
        st.player.z + Math.cos(st.player.yaw) * 2.1,
        '#22d3ee',
        2.1
      );
      vfx.shakeIntensity = Math.min(0.42, Math.max(vfx.shakeIntensity, 0.2));
    }
    if (ev.boosted) {
      audio.playDashBoost();
      vfx.spawnShockwave(st.player.x, 0.25, st.player.z, '#38bdf8', 5.2, 0.36);
    }
    if (ev.overdriveStarted) {
      audio.playLevelUp();
      vfx.spawnShockwave(st.player.x, 0.35, st.player.z, '#fbbf24', 10.5, 0.65);
    }
    for (const hp of ev.hitPoints) {
      vfx.spawnHitImpact(hp.x, 1.8, hp.z, hp.heavy ? '#22d3ee' : '#fbbf24', Boolean(hp.heavy));
    }
    for (const kp of ev.killPoints) {
      vfx.spawnExplosion(kp.x, kp.isBoss ? 2.6 : 1.7, kp.z, kp.isBoss ? '#f43f5e' : '#fb923c', kp.isBoss);
    }
    for (const ti of ev.telegraphImpacts) {
      vfx.spawnExplosion(ti.x, 0.6, ti.z, '#ef4444', false);
    }
    if (ev.enemyKilled) audio.playExplosion();
    if (ev.playerHit) {
      audio.playHitDamage();
      vfx.spawnHitImpact(st.player.x, 1.8, st.player.z, '#f43f5e', true);
    }
    if (ev.victory) audio.playVictoryFanfare();

    if (st.creditsEarned > committedCreditsRef.current) {
      const deltaCredits = st.creditsEarned - committedCreditsRef.current;
      committedCreditsRef.current = st.creditsEarned;
      useAppStore.getState().recordGameResult('mech_arena', {
        creditsEarned: deltaCredits,
        wave: st.wave,
      });
    } else if ((ev.victory || ev.gameOver) && !recordedRef.current) {
      const shardsEarned = calculateRunShardReward('mech_arena', { wave: st.wave });
      (useAppStore.getState().recordGameResult as (g: 'mech_arena', p: Record<string, unknown>) => void)(
        'mech_arena',
        {
          creditsEarned: 0,
          wave: st.wave,
          shardsEarned,
        }
      );
    }
    if (ev.victory || ev.gameOver) {
      recordedRef.current = true;
      mechArenaChannel.resetTouch();
    }

    plasmaRecoilRef.current = Math.max(0, plasmaRecoilRef.current - clampedDt * 8.0);
    vfx.update(clampedDt);

    // Update Player Mech Rig
    playerRig.root.position.set(st.player.x, 0, st.player.z);
    playerRig.root.rotation.y = st.player.yaw;
    animateHumanoidRun(
      playerRig,
      st.elapsedSec * 0.8,
      st.player.speedNorm,
      st.boostActiveTimer > 0 || st.overdriveActiveTimer > 0
    );
    if (playerRig.leftArm && plasmaRecoilRef.current > 0.01) {
      playerRig.leftArm.rotation.x -= plasmaRecoilRef.current * 0.22;
    }

    if (overdriveAuraRef.current) {
      overdriveAuraRef.current.visible = st.overdriveActiveTimer > 0;
      overdriveAuraRef.current.position.set(st.player.x, 0.16, st.player.z);
      overdriveAuraRef.current.rotation.z = st.elapsedSec * 2.5;
      overdriveAuraRef.current.scale.setScalar(1 + Math.sin(st.elapsedSec * 12) * 0.08);
    }

    // Update Enemy Mechs & Wave 3 Boss Titan + 3D HP bars
    const boss = st.enemies.find((e) => e.isBoss);
    bossRig.root.visible = Boolean(boss);
    hpScratch.length = 0;
    if (boss) {
      bossRig.root.position.set(boss.x, 0, boss.z);
      bossRig.root.rotation.y = boss.yaw;
      animateHumanoidRun(bossRig, st.elapsedSec * 0.5, 0.7, false);
      const megaScale = boss.isMegaBoss ? 1.45 : 1.0;
      bossRig.root.scale.setScalar(megaScale * (1 + (boss.hitFlash ?? 0) * 0.09));
      hpScratch.push({
        x: boss.x,
        y: boss.isMegaBoss ? 9.2 : 6.6,
        z: boss.z,
        ratio: boss.hp / boss.maxHp,
        width: boss.isMegaBoss ? 5.0 : 3.8,
      });
    }

    let poolIdx = 0;
    for (const e of st.enemies) {
      if (e.isBoss || poolIdx >= MAX_ENEMY_MECHS) continue;
      const rig = enemyPool[poolIdx++];
      rig.root.visible = true;
      rig.root.position.set(e.x, 0, e.z);
      rig.root.rotation.y = e.yaw;
      animateHumanoidRun(rig, st.elapsedSec * 0.75 + e.id, 0.8, false);
      rig.root.scale.setScalar(1 + (e.hitFlash ?? 0) * 0.12);
      if (e.hp < e.maxHp) {
        hpScratch.push({
          x: e.x,
          y: 4.1,
          z: e.z,
          ratio: e.hp / e.maxHp,
          width: 1.9,
        });
      }
    }
    for (let i = poolIdx; i < MAX_ENEMY_MECHS; i++) {
      enemyPool[i].root.visible = false;
    }
    vfx.updateHealthBars(hpScratch, camera.quaternion);

    // HDR Oriented Projectiles (Cyan player / Crimson-Orange enemy)
    if (projInstRef.current) {
      const count = Math.min(st.projectiles.length, MAX_PROJ);
      for (let i = 0; i < count; i++) {
        const p = st.projectiles[i];
        dummyObj.position.set(p.x, 1.85, p.z);
        dummyObj.rotation.set(0, Math.atan2(p.vx, p.vz), 0);
        dummyObj.scale.setScalar(p.fromPlayer ? 1.0 : 1.25);
        dummyObj.updateMatrix();
        projInstRef.current.setMatrixAt(i, dummyObj.matrix);
        if (p.fromPlayer) {
          _boltColor.setRGB(0.6, 2.5, 3.6);
        } else {
          _boltColor.setRGB(3.5, 0.7, 0.45);
        }
        projInstRef.current.setColorAt(i, _boltColor);
      }
      projInstRef.current.count = count;
      projInstRef.current.instanceMatrix.needsUpdate = true;
      if (projInstRef.current.instanceColor) projInstRef.current.instanceColor.needsUpdate = true;
    }

    // Twin-Layer HDR Railgun Beam flash
    if (railBeamGroupRef.current) {
      const beam = st.railBeams[0];
      if (beam) {
        railBeamGroupRef.current.visible = true;
        const mx = (beam.x1 + beam.x2) * 0.5;
        const mz = (beam.z1 + beam.z2) * 0.5;
        const len = Math.hypot(beam.x2 - beam.x1, beam.z2 - beam.z1);
        railBeamGroupRef.current.position.set(mx, 1.85, mz);
        railBeamGroupRef.current.rotation.y = Math.atan2(beam.x2 - beam.x1, beam.z2 - beam.z1);
        railBeamGroupRef.current.scale.set(1, 1, len);
      } else {
        railBeamGroupRef.current.visible = false;
      }
    }

    // Boss red telegraph rings
    if (telegraphInstRef.current) {
      const count = Math.min(st.telegraphs.length, 8);
      for (let i = 0; i < count; i++) {
        const tg = st.telegraphs[i];
        const pulse = 0.8 + (1 - tg.timer / tg.maxTimer) * 0.25;
        dummyObj.position.set(tg.x, 0.1, tg.z);
        dummyObj.rotation.set(0, 0, 0);
        dummyObj.scale.setScalar(tg.radius * pulse);
        dummyObj.updateMatrix();
        telegraphInstRef.current.setMatrixAt(i, dummyObj.matrix);
      }
      telegraphInstRef.current.count = count;
      telegraphInstRef.current.instanceMatrix.needsUpdate = true;
    }

    const camDamp = 1 - Math.exp(-6.5 * clampedDt);
    const cx = st.player.x * 0.65;
    const cy = 12.2;
    const cz = st.player.z + 20.5;
    vfx.getShakeOffset(st.elapsedSec, shakeOut);
    camera.position.x += (cx - camera.position.x) * camDamp + shakeOut.x * 0.4;
    camera.position.y += (cy - camera.position.y) * camDamp + shakeOut.y * 0.4;
    camera.position.z += (cz - camera.position.z) * camDamp + shakeOut.z * 0.4;
    camera.lookAt(st.player.x * 0.75, 2.4, st.player.z - 6.0);

    const now = performance.now();
    if (ev.victory || ev.gameOver || ev.enemyKilled || ev.overdriveStarted) {
      throttleRef.current.forceEmit(now, () =>
        mechArenaChannel.publishSnapshot(snapshotMechArena(st, curBonuses))
      );
    } else {
      throttleRef.current.maybeEmit(now, () =>
        mechArenaChannel.publishSnapshot(snapshotMechArena(st, curBonuses))
      );
    }
  });

  return (
    <group>
      <color attach="background" args={['#040814']} />
      <fog attach="fog" args={['#091224', 44, 145]} />
      <ambientLight intensity={0.72} />
      <hemisphereLight args={['#93c5fd', '#1e293b', 0.82]} />
      <directionalLight
        castShadow
        position={[22, 34, 18]}
        intensity={2.45}
        color="#f8fafc"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={2}
        shadow-camera-far={95}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
      />
      <CosmicSkyDome zenithHex="#020617" horizonHex="#0f172a" nebulaHex="#38bdf8" />
      <SpaceGameStarfield tintHex="#38bdf8" count={1300} />

      {/* Armored Orbital Deck Crater Floor & Glowing Rim */}
      <mesh position={[0, -0.7, 0]} geometry={localRes.arenaFloorGeo} receiveShadow raycast={NOOP_RAYCAST}>
        <meshStandardMaterial
          map={localRes.deckTex ?? undefined}
          bumpMap={localRes.bumpTex ?? undefined}
          bumpScale={0.05}
          color={localRes.deckTex ? '#ffffff' : '#1e293b'}
          roughness={0.62}
          metalness={0.48}
        />
      </mesh>
      <mesh position={[0, 0.2, 0]} geometry={localRes.rimGeo} raycast={NOOP_RAYCAST}>
        <meshBasicMaterial color="#38bdf8" toneMapped={false} />
      </mesh>

      {/* Armored Arena Cover Pillars with Tech Trim */}
      {ARENA_PILLARS.map((pl, idx) => (
        <group key={idx} position={[pl.x, 1.9, pl.z]}>
          <mesh geometry={localRes.pillarGeo} castShadow receiveShadow raycast={NOOP_RAYCAST}>
            <meshStandardMaterial
              map={localRes.deckTex ?? undefined}
              color="#64748b"
              roughness={0.36}
              metalness={0.72}
            />
          </mesh>
          <mesh position={[0, 1.92, 0]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[2.28, 0.14, 2.28]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.8, 0]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[2.35, 0.16, 2.35]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.7} />
          </mesh>
        </group>
      ))}

      {/* Earth Horizon Globe + Atmospheric Rim */}
      <group position={[0, 16.5, -66]}>
        <mesh raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[15, 28, 24]} />
          <meshStandardMaterial color="#1d4ed8" emissive="#0284c7" emissiveIntensity={0.42} roughness={0.6} />
        </mesh>
        <mesh raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[16.2, 24, 20]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.22} side={THREE.BackSide} />
        </mesh>
      </group>

      {/* Player Mech, Boss Titan, Overdrive Halo & Enemy Mech Pool */}
      <primitive object={playerRig.root} />
      <primitive object={bossRig.root} />
      {enemyPool.map((rig, idx) => (
        <primitive key={idx} object={rig.root} />
      ))}

      <mesh ref={overdriveAuraRef} visible={false} rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
        <ringGeometry args={[1.65, 2.15, 32]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.85} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>

      {/* Pooled Combat VFX & Floating 3D Mech HP Bars */}
      <primitive object={vfx.group} />

      {/* Twin-Layer HDR Railgun Beam, Projectiles & Telegraph Rings */}
      <group ref={railBeamGroupRef} visible={false}>
        <mesh geometry={localRes.beamCoreGeo} material={localRes.beamCoreMat} raycast={NOOP_RAYCAST} />
        <mesh geometry={localRes.beamHaloGeo} material={localRes.beamHaloMat} raycast={NOOP_RAYCAST} />
      </group>
      <instancedMesh
        ref={projInstRef}
        args={[localRes.projGeo, localRes.projMat, MAX_PROJ]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={telegraphInstRef}
        args={[localRes.teleGeo, localRes.teleMat, 8]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};

export default MechArenaScene;
