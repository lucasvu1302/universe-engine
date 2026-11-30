import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { InputManager } from '@/engine/input/InputManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useAppStore } from '@/stores/useAppStore';
import {
  calculateRunShardReward,
  computeCosmicTalentBonuses,
  mergeWorkshopWithPrestigeBonuses,
} from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';
import {
  animateAlienMonster,
  animateHumanoidRun,
  buildAlienSwarmRig,
  buildAstronautRig,
  buildBossTitanRig,
  disposeObjectTree,
  NOOP_RAYCAST,
} from '@/scenes/SpaceGames/shared/CharacterModels';
import { CombatVfxSystem, type HealthBarEntry } from '@/scenes/SpaceGames/shared/CombatVfx';
import { createStoneBumpTexture } from '@/scenes/SpaceGames/shared/ProceduralPbrTextures';
import { createHudThrottle } from '@/scenes/SpaceGames/shared/gameHudThrottle';
import {
  CosmicSkyDome,
  createPlanetaryArenaTexture,
  SpaceGameStarfield,
} from '@/scenes/SpaceGames/shared/SpaceGameBackdrop';
import {
  applySurvivorUpgrade,
  astroSurvivorChannel,
  createAstroSurvivorState,
  snapshotAstroSurvivor,
  stepAstroSurvivor,
  type AstroSurvivorState,
  type SurvivorArenaId,
} from '@/scenes/SpaceGames/engines/astroSurvivorEngine';

const ARENA_VISUALS: Record<
  SurvivorArenaId,
  { bg: string; fog: string; ground: string; grid: string; spire: string; horizonBody: string; hasRings: boolean }
> = {
  mars: {
    bg: '#1c0c09',
    fog: '#361610',
    ground: '#9a3f24',
    grid: '#fb923c',
    spire: '#6c2918',
    horizonBody: '#fdba74',
    hasRings: false,
  },
  enceladus: {
    bg: '#040a1a',
    fog: '#0a1c36',
    ground: '#86c5e5',
    grid: '#38bdf8',
    spire: '#bae6fd',
    horizonBody: '#e6c58b',
    hasRings: true,
  },
  io: {
    bg: '#160a06',
    fog: '#291308',
    ground: '#2b2118',
    grid: '#f97316',
    spire: '#451a03',
    horizonBody: '#d97706',
    hasRings: false,
  },
};

const MAX_SWARM_POOL = 28;
const MAX_INSTANCES = 48;
const DUST_POOL = 40;
const dummyObj = new THREE.Object3D();

function getSurvivorBonuses() {
  const gp = useAppStore.getState().gameProgress as unknown as {
    cosmicTalents?: Parameters<typeof computeCosmicTalentBonuses>[0];
    survivorUpgrades?: { hull?: number; plasma?: number; magnet?: number };
  };
  const base = computeCosmicTalentBonuses(gp.cosmicTalents);
  const su = gp.survivorUpgrades;
  return mergeWorkshopWithPrestigeBonuses(base, {
    hullLv: su?.hull,
    damageLv: su?.plasma,
    econLv: su?.magnet,
  });
}

export const AstroSurvivorScene: React.FC = () => {
  const { camera } = useThree();
  const [arena, setArena] = useState<SurvivorArenaId>('mars');
  const cosmicTalents = useAppStore((s) => s.gameProgress.cosmicTalents);
  const survivorUpgrades = (useAppStore((s) => s.gameProgress) as unknown as {
    survivorUpgrades?: { hull?: number; plasma?: number; magnet?: number };
  }).survivorUpgrades;
  const bonuses = useMemo(
    () =>
      mergeWorkshopWithPrestigeBonuses(computeCosmicTalentBonuses(cosmicTalents), {
        hullLv: survivorUpgrades?.hull,
        damageLv: survivorUpgrades?.plasma,
        econLv: survivorUpgrades?.magnet,
      }),
    [cosmicTalents, survivorUpgrades]
  );
  const bonusesRef = useRef(bonuses);
  bonusesRef.current = bonuses;

  const stateRef = useRef<AstroSurvivorState>(createAstroSurvivorState('mars', bonuses));
  const throttleRef = useRef(createHudThrottle(67));
  const pointerFireRef = useRef(false);
  const firePointerIdRef = useRef<number | null>(null);
  const recordedRef = useRef(false);
  const droneMeshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const recoilRef = useRef(0);

  const playerRig = useMemo(() => buildAstronautRig('#38bdf8'), []);
  const bossRig = useMemo(() => buildBossTitanRig(), []);
  const swarmPool = useMemo(
    () =>
      Array.from({ length: MAX_SWARM_POOL }, (_, idx) =>
        buildAlienSwarmRig(idx % 4 === 0 ? 'ravager' : 'stalker')
      ),
    []
  );
  const vfx = useMemo(() => new CombatVfxSystem(), []);
  const hpScratch = useMemo<HealthBarEntry[]>(() => [], []);
  const shakeOut = useMemo(() => new THREE.Vector3(), []);

  const bulletInstRef = useRef<THREE.InstancedMesh>(null);
  const crystalInstRef = useRef<THREE.InstancedMesh>(null);
  const hazardInstRef = useRef<THREE.InstancedMesh>(null);
  const firePatchInstRef = useRef<THREE.InstancedMesh>(null);
  const dustInstRef = useRef<THREE.InstancedMesh>(null);
  const orbitDronesRef = useRef<THREE.Group>(null);
  const sweepLaserRef = useRef<THREE.Mesh>(null);
  const auraRingRef = useRef<THREE.Mesh>(null);

  const localResources = useMemo(() => {
    const bulletGeo = new THREE.CapsuleGeometry(0.13, 0.92, 4, 8);
    bulletGeo.rotateX(Math.PI / 2);
    const bulletMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc', toneMapped: false });
    const crystalGeo = new THREE.OctahedronGeometry(0.45, 0);
    const crystalMat = new THREE.MeshBasicMaterial({ color: '#22d3ee', toneMapped: false });
    const hazardGeo = new THREE.RingGeometry(0.75, 1.0, 28);
    hazardGeo.rotateX(-Math.PI / 2);
    const hazardMat = new THREE.MeshBasicMaterial({
      color: '#f43f5e',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const patchGeo = new THREE.CircleGeometry(1.15, 14);
    patchGeo.rotateX(-Math.PI / 2);
    const patchMat = new THREE.MeshBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    // Unit-length beam shifted forward [0, +1] along +Z so scale.z matches engine sweep hitbox 1:1 (G11)
    const sweepGeo = new THREE.BoxGeometry(0.24, 0.24, 1.0);
    sweepGeo.translate(0, 0, 0.5);
    const sweepMat = new THREE.MeshBasicMaterial({
      color: '#fb7185',
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    });
    const auraGeo = new THREE.RingGeometry(4.6, 5.2, 36);
    auraGeo.rotateX(-Math.PI / 2);
    const auraMat = new THREE.MeshBasicMaterial({
      color: '#c084fc',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const groundGeo = new THREE.CylinderGeometry(28, 30, 1.5, 48);
    const spireGeo = new THREE.ConeGeometry(1.6, 5.5, 6);
    const droneOrbGeo = new THREE.OctahedronGeometry(0.38, 0);
    const droneOrbMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false });
    const dustGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    const dustMat = new THREE.MeshBasicMaterial({ color: '#fdba74', transparent: true, opacity: 0.45 });
    const groundBump = createStoneBumpTexture();

    return {
      bulletGeo,
      bulletMat,
      crystalGeo,
      crystalMat,
      hazardGeo,
      hazardMat,
      patchGeo,
      patchMat,
      sweepGeo,
      sweepMat,
      auraGeo,
      auraMat,
      groundGeo,
      spireGeo,
      droneOrbGeo,
      droneOrbMat,
      dustGeo,
      dustMat,
      groundBump,
    };
  }, []);

  useEffect(() => {
    const snapCameraToPlayer = () => {
      const p = stateRef.current.player;
      camera.position.set(p.x * 0.72, 11.4, p.z + 18.6);
      camera.lookAt(p.x * 0.85, 2.0, p.z - 5.2);
    };

    astroSurvivorChannel.resetTouch();
    snapCameraToPlayer();
    astroSurvivorChannel.publishSnapshot(snapshotAstroSurvivor(stateRef.current));

    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === 'CANVAS') {
        firePointerIdRef.current = e.pointerId;
        pointerFireRef.current = true;
      }
    };
    const onUp = (e: PointerEvent) => {
      if (firePointerIdRef.current === null || firePointerIdRef.current === e.pointerId) {
        firePointerIdRef.current = null;
        pointerFireRef.current = false;
      }
    };
    const clearFire = () => {
      firePointerIdRef.current = null;
      pointerFireRef.current = false;
    };
    const onVis = () => {
      if (document.hidden) clearFire();
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', clearFire, true);
    window.addEventListener('blur', clearFire);
    document.addEventListener('visibilitychange', onVis);

    const unsub = astroSurvivorChannel.subscribeCommand((cmd) => {
      const curBonuses = getSurvivorBonuses();
      if (cmd.type === 'select_upgrade') {
        applySurvivorUpgrade(stateRef.current, cmd.skill, curBonuses);
        AudioManager.getInstance().playLevelUp();
        vfx.spawnShockwave(stateRef.current.player.x, 0.25, stateRef.current.player.z, '#38bdf8', 7, 0.55);
        throttleRef.current.forceEmit(performance.now(), () =>
          astroSurvivorChannel.publishSnapshot(snapshotAstroSurvivor(stateRef.current, curBonuses))
        );
      } else if (cmd.type === 'switch_arena') {
        stateRef.current = createAstroSurvivorState(cmd.arena, curBonuses);
        recordedRef.current = false;
        clearFire();
        vfx.clear();
        astroSurvivorChannel.resetTouch();
        snapCameraToPlayer();
        setArena(cmd.arena);
        throttleRef.current.forceEmit(performance.now(), () =>
          astroSurvivorChannel.publishSnapshot(snapshotAstroSurvivor(stateRef.current, curBonuses))
        );
      } else if (cmd.type === 'restart') {
        stateRef.current = createAstroSurvivorState(stateRef.current.arena, curBonuses);
        recordedRef.current = false;
        clearFire();
        vfx.clear();
        astroSurvivorChannel.resetTouch();
        snapCameraToPlayer();
        throttleRef.current.forceEmit(performance.now(), () =>
          astroSurvivorChannel.publishSnapshot(snapshotAstroSurvivor(stateRef.current, curBonuses))
        );
      }
    });

    return () => {
      unsub();
      astroSurvivorChannel.reset(snapshotAstroSurvivor(createAstroSurvivorState('mars')));
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', clearFire, true);
      window.removeEventListener('blur', clearFire);
      document.removeEventListener('visibilitychange', onVis);
      disposeObjectTree(playerRig.root);
      disposeObjectTree(bossRig.root);
      swarmPool.forEach((rig) => disposeObjectTree(rig.root));
      vfx.dispose();
      Object.values(localResources).forEach((res) => {
        if (res && (res as { userData?: { localOwned?: boolean } }).userData?.localOwned !== false) {
          res.dispose();
        }
      });
    };
  }, [playerRig, bossRig, swarmPool, vfx, localResources, camera]);

  const spires = useMemo(() => {
    const arr: Array<{ x: number; z: number; s: number }> = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      arr.push({ x: Math.cos(a) * 26.5, z: Math.sin(a) * 26.5, s: 0.75 + (i % 3) * 0.4 });
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    const st = stateRef.current;
    const input = InputManager.getInstance();

    let moveX = astroSurvivorChannel.touchMove.x;
    let moveZ = astroSurvivorChannel.touchMove.y;
    if (input.isKeyPressed('w') || input.isKeyPressed('ArrowUp')) moveZ -= 1;
    if (input.isKeyPressed('s') || input.isKeyPressed('ArrowDown')) moveZ += 1;
    if (input.isKeyPressed('a') || input.isKeyPressed('ArrowLeft')) moveX -= 1;
    if (input.isKeyPressed('d') || input.isKeyPressed('ArrowRight')) moveX += 1;

    const dash =
      input.isKeyPressed(' ') ||
      input.isKeyPressed('Space') ||
      input.isKeyPressed('Shift') ||
      Boolean(astroSurvivorChannel.touchActions.dash);
    const burst =
      pointerFireRef.current ||
      input.isKeyPressed('j') ||
      Boolean(astroSurvivorChannel.touchActions.burst);

    const clampedDt = Math.min(Math.max(delta, 0.001), 0.05);
    const curBonuses = bonusesRef.current;
    const ev = stepAstroSurvivor(st, clampedDt, { moveX, moveZ, dash, burst }, curBonuses);
    const audio = AudioManager.getInstance();

    if (ev.shot) {
      audio.playLaserShot();
      recoilRef.current = 1.0;
      const mx = st.player.x + Math.sin(st.player.yaw) * 0.85;
      const mz = st.player.z + Math.cos(st.player.yaw) * 0.85;
      vfx.spawnMuzzleFlash(mx, 1.08, mz, '#38bdf8', burst ? 1.25 : 0.95);
    }
    if (ev.dash) {
      audio.playDashBoost();
      vfx.spawnShockwave(st.player.x, 0.18, st.player.z, '#fbbf24', 4.5, 0.35);
    }
    if (ev.auraTriggered) {
      vfx.spawnShockwave(st.player.x, 0.2, st.player.z, '#c084fc', 5.6 + st.skills.lightning_aura * 0.8, 0.42);
    }
    for (const hp of ev.hitPoints) {
      vfx.spawnHitImpact(hp.x, 1.0, hp.z, hp.color ?? '#fbbf24', false);
    }
    for (const kp of ev.killPoints) {
      vfx.spawnExplosion(kp.x, kp.isBoss ? 2.2 : 1.0, kp.z, kp.isBoss ? '#f43f5e' : '#fb923c', kp.isBoss);
    }
    for (const hz of ev.hazardDetonations) {
      vfx.spawnExplosion(hz.x, 0.5, hz.z, '#ef4444', false);
    }
    if (ev.explosion) audio.playExplosion();
    if (ev.hit) {
      audio.playHitDamage();
      vfx.spawnHitImpact(st.player.x, 1.1, st.player.z, '#f43f5e', true);
    }
    if (ev.pickup) {
      audio.playCorePickup();
      vfx.spawnMuzzleFlash(st.player.x, 0.9, st.player.z, '#22d3ee', 0.65);
    }
    if (ev.levelUp) {
      audio.playLevelUp();
      astroSurvivorChannel.resetTouch();
    }
    if (ev.bossKilled) audio.playVictoryFanfare();

    if (ev.gameOver && !recordedRef.current) {
      recordedRef.current = true;
      astroSurvivorChannel.resetTouch();
      const creditsEarned = Math.max(15, Math.round(st.score * 0.12 + st.wave * 15));
      const shardsEarned = calculateRunShardReward('astro_survivor', {
        wave: st.wave,
        score: st.score,
      });
      (useAppStore.getState().recordGameResult as (g: 'astro_survivor', p: Record<string, unknown>) => void)(
        'astro_survivor',
        { score: st.score, wave: st.wave, creditsEarned, shardsEarned }
      );
    }

    recoilRef.current = Math.max(0, recoilRef.current - clampedDt * 8.0);
    vfx.update(clampedDt);

    // Update 3D Astronaut rig + firing arm recoil kick (boots flush at y = 0)
    playerRig.root.position.set(st.player.x, 0, st.player.z);
    playerRig.root.rotation.y = st.player.yaw;
    animateHumanoidRun(playerRig, st.elapsedSec, st.player.speedNorm, st.dashActiveTimer > 0);
    if (playerRig.rightArm && recoilRef.current > 0.01) {
      playerRig.rightArm.rotation.x -= recoilRef.current * 0.25;
    }

    // Update Overlord Boss Titan rig
    const boss = st.enemies.find((e) => e.isBoss);
    bossRig.root.visible = Boolean(boss);
    hpScratch.length = 0;
    if (boss) {
      bossRig.root.position.set(boss.x, 0, boss.z);
      bossRig.root.rotation.y = Math.atan2(st.player.x - boss.x, st.player.z - boss.z);
      animateHumanoidRun(bossRig, st.elapsedSec * 0.65, 0.85, false);
      const megaScale = boss.isMegaBoss ? 1.45 : 1.0;
      const bossFlash = megaScale * (1 + (boss.hitFlash ?? 0) * 0.1);
      bossRig.root.scale.setScalar(bossFlash);
      hpScratch.push({
        x: boss.x,
        y: boss.isMegaBoss ? 9.0 : 6.4,
        z: boss.z,
        ratio: boss.hp / boss.maxHp,
        width: boss.isMegaBoss ? 5.0 : 3.4,
      });
    }

    // Update articulated 3D Alien Swarmer monsters + floating 3D HP bars
    let swarmIdx = 0;
    for (const e of st.enemies) {
      if (e.isBoss || swarmIdx >= MAX_SWARM_POOL) continue;
      const slotIdx = swarmIdx++;
      const rig = swarmPool[slotIdx];
      rig.root.visible = true;
      rig.root.position.set(e.x, 0.04, e.z);
      rig.root.rotation.y = Math.atan2(st.player.x - e.x, st.player.z - e.z);
      const baseScale = (slotIdx % 4 === 0 ? 1.22 : 1.0) * (e.radius / 0.9);
      animateAlienMonster(rig, st.elapsedSec + e.id * 0.37, 1.0, e.hitFlash ?? 0, baseScale);
      if (e.hp < e.maxHp) {
        hpScratch.push({
          x: e.x,
          y: 2.05,
          z: e.z,
          ratio: e.hp / e.maxHp,
          width: 1.35,
        });
      }
    }
    for (let i = swarmIdx; i < MAX_SWARM_POOL; i++) {
      swarmPool[i].root.visible = false;
    }
    vfx.updateHealthBars(hpScratch, camera.quaternion);

    // Velocity-oriented glowing plasma bolts
    if (bulletInstRef.current) {
      const count = Math.min(st.bullets.length, MAX_INSTANCES);
      for (let i = 0; i < count; i++) {
        const b = st.bullets[i];
        dummyObj.position.set(b.x, 1.05, b.z);
        dummyObj.rotation.set(0, Math.atan2(b.vx, b.vz), 0);
        dummyObj.scale.setScalar(1.0);
        dummyObj.updateMatrix();
        bulletInstRef.current.setMatrixAt(i, dummyObj.matrix);
      }
      bulletInstRef.current.count = count;
      bulletInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // XP crystals
    if (crystalInstRef.current) {
      const count = Math.min(st.crystals.length, MAX_INSTANCES);
      for (let i = 0; i < count; i++) {
        const c = st.crystals[i];
        dummyObj.position.set(c.x, 0.55 + Math.sin(st.elapsedSec * 4 + c.id) * 0.2, c.z);
        dummyObj.rotation.set(0, st.elapsedSec * 3 + c.id, 0);
        dummyObj.scale.setScalar(1.0);
        dummyObj.updateMatrix();
        crystalInstRef.current.setMatrixAt(i, dummyObj.matrix);
      }
      crystalInstRef.current.count = count;
      crystalInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // Meteor / Boss slam telegraph rings
    if (hazardInstRef.current) {
      const count = Math.min(st.hazards.length, 12);
      for (let i = 0; i < count; i++) {
        const h = st.hazards[i];
        const pulse = 0.85 + (1 - h.timer / h.maxTimer) * 0.25;
        dummyObj.position.set(h.x, 0.08, h.z);
        dummyObj.rotation.set(0, 0, 0);
        dummyObj.scale.setScalar(h.radius * pulse);
        dummyObj.updateMatrix();
        hazardInstRef.current.setMatrixAt(i, dummyObj.matrix);
      }
      hazardInstRef.current.count = count;
      hazardInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // Fire trail patches
    if (firePatchInstRef.current) {
      const count = Math.min(st.firePatches.length, 24);
      for (let i = 0; i < count; i++) {
        const p = st.firePatches[i];
        dummyObj.position.set(p.x, 0.06, p.z);
        dummyObj.rotation.set(0, 0, 0);
        dummyObj.scale.setScalar(Math.min(1, p.life));
        dummyObj.updateMatrix();
        firePatchInstRef.current.setMatrixAt(i, dummyObj.matrix);
      }
      firePatchInstRef.current.count = count;
      firePatchInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // Drifting ambient atmospheric embers/dust
    if (dustInstRef.current) {
      for (let i = 0; i < DUST_POOL; i++) {
        const angle = i * 1.618 + st.elapsedSec * 0.25;
        const rad = 4 + (i % 9) * 2.4;
        dummyObj.position.set(
          Math.cos(angle) * rad,
          0.4 + ((i * 0.7 + st.elapsedSec * 0.65) % 4.5),
          Math.sin(angle) * rad
        );
        dummyObj.rotation.set(st.elapsedSec + i, st.elapsedSec * 0.7, 0);
        dummyObj.scale.setScalar(0.8 + (i % 3) * 0.35);
        dummyObj.updateMatrix();
        dustInstRef.current.setMatrixAt(i, dummyObj.matrix);
      }
      dustInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // Orbiting Attack Drones & Sweep Laser
    if (orbitDronesRef.current) {
      const droneLv = st.skills.orbit_drones;
      const droneCount = droneLv > 0 ? Math.min(4, 1 + droneLv) : 0;
      orbitDronesRef.current.visible = droneCount > 0;
      orbitDronesRef.current.position.set(st.player.x, 1.15, st.player.z);
      orbitDronesRef.current.rotation.y = -st.droneAngle;
      for (let d = 0; d < 4; d++) {
        const mesh = droneMeshRefs.current[d];
        if (!mesh) continue;
        if (d < droneCount) {
          mesh.visible = true;
          const a = (d / droneCount) * Math.PI * 2;
          mesh.position.set(Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2);
        } else {
          mesh.visible = false;
        }
      }
    }
    if (sweepLaserRef.current) {
      const sweepLv = st.skills.sweep_laser;
      sweepLaserRef.current.visible = sweepLv > 0;
      if (sweepLv > 0) {
        const laserLen = 7.5 + sweepLv * 1.1;
        sweepLaserRef.current.position.set(st.player.x, 1.0, st.player.z);
        sweepLaserRef.current.rotation.y = -st.sweepAngle + Math.PI / 2;
        sweepLaserRef.current.scale.set(1, 1, laserLen);
      }
    }
    if (auraRingRef.current) {
      auraRingRef.current.visible = st.skills.lightning_aura > 0;
      auraRingRef.current.position.set(st.player.x, 0.12, st.player.z);
      const pulse = 1 + Math.sin(st.elapsedSec * 9) * 0.08;
      auraRingRef.current.scale.setScalar(pulse);
    }

    // Action follow camera + micro combat shake
    const camDamp = 1 - Math.exp(-7 * clampedDt);
    const targetCamX = st.player.x * 0.72;
    const targetCamY = 11.4;
    const targetCamZ = st.player.z + 18.6;
    vfx.getShakeOffset(st.elapsedSec, shakeOut);
    camera.position.x += (targetCamX - camera.position.x) * camDamp + shakeOut.x * 0.35;
    camera.position.y += (targetCamY - camera.position.y) * camDamp + shakeOut.y * 0.35;
    camera.position.z += (targetCamZ - camera.position.z) * camDamp + shakeOut.z * 0.35;
    camera.lookAt(st.player.x * 0.85, 2.0, st.player.z - 5.2);

    const now = performance.now();
    if (ev.levelUp || ev.gameOver || ev.bossKilled) {
      throttleRef.current.forceEmit(now, () =>
        astroSurvivorChannel.publishSnapshot(snapshotAstroSurvivor(st, curBonuses))
      );
    } else {
      throttleRef.current.maybeEmit(now, () =>
        astroSurvivorChannel.publishSnapshot(snapshotAstroSurvivor(st, curBonuses))
      );
    }
  });

  const vis = ARENA_VISUALS[arena];
  const groundTex = useMemo(
    () =>
      createPlanetaryArenaTexture(
        vis.ground,
        vis.spire,
        vis.grid,
        arena === 'mars' ? 11 : arena === 'enceladus' ? 22 : 33
      ),
    [arena, vis.ground, vis.spire, vis.grid]
  );

  useEffect(() => {
    return () => {
      groundTex?.dispose();
    };
  }, [groundTex]);

  return (
    <group>
      <color attach="background" args={[vis.bg]} />
      <fog attach="fog" args={[vis.fog, 38, 132]} />
      <ambientLight intensity={0.68} />
      <hemisphereLight args={['#bae6fd', vis.ground, 0.78]} />
      <directionalLight
        castShadow
        position={[18, 30, 14]}
        intensity={2.3}
        color="#fff7ed"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={2}
        shadow-camera-far={95}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
      />
      <CosmicSkyDome zenithHex={vis.bg} horizonHex={vis.fog} nebulaHex={vis.grid} />
      <SpaceGameStarfield tintHex={vis.grid} count={1300} />

      {/* Planetary Arena Ground with Procedural Craters, Relief BumpMap & Real Shadows */}
      <mesh
        position={[0, -0.75, 0]}
        geometry={localResources.groundGeo}
        receiveShadow
        raycast={NOOP_RAYCAST}
      >
        <meshStandardMaterial
          map={groundTex ?? undefined}
          bumpMap={localResources.groundBump ?? undefined}
          bumpScale={0.08}
          color={groundTex ? '#ffffff' : vis.ground}
          roughness={0.85}
          metalness={0.08}
        />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
        <ringGeometry args={[26.2, 27.2, 64]} />
        <meshBasicMaterial color={vis.grid} transparent opacity={0.72} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>

      {/* Perimeter Canyon Spires / Ice Pillars */}
      {spires.map((sp, i) => (
        <mesh
          key={i}
          position={[sp.x, sp.s * 2.1, sp.z]}
          scale={[sp.s, sp.s, sp.s]}
          geometry={localResources.spireGeo}
          castShadow
          receiveShadow
          raycast={NOOP_RAYCAST}
        >
          <meshStandardMaterial color={vis.spire} roughness={0.86} />
        </mesh>
      ))}

      {/* Giant Horizon Planet / Ringed Saturn on Enceladus */}
      <group position={[0, 14.5, -62]}>
        <mesh raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[12.5, 28, 24]} />
          <meshStandardMaterial
            color={vis.horizonBody}
            emissive={vis.horizonBody}
            emissiveIntensity={0.22}
            roughness={0.68}
          />
        </mesh>
        {vis.hasRings && (
          <mesh rotation={[Math.PI / 2.65, 0.22, 0.14]} raycast={NOOP_RAYCAST}>
            <ringGeometry args={[15.5, 27.5, 56]} />
            <meshBasicMaterial color="#fde68a" transparent opacity={0.65} side={THREE.DoubleSide} />
          </mesh>
        )}
      </group>

      {/* Articulated Hero Astronaut, Overlord Boss Titan & 28 Articulated Alien Swarmer Pool */}
      <primitive object={playerRig.root} />
      <primitive object={bossRig.root} />
      {swarmPool.map((rig, idx) => (
        <primitive key={idx} object={rig.root} />
      ))}

      {/* Orbiting Attack Drones */}
      <group ref={orbitDronesRef} visible={false}>
        {[0, 1, 2, 3].map((idx) => {
          const a = (idx / 4) * Math.PI * 2;
          return (
            <mesh
              key={idx}
              ref={(el) => {
                droneMeshRefs.current[idx] = el;
              }}
              position={[Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2]}
              geometry={localResources.droneOrbGeo}
              material={localResources.droneOrbMat}
              raycast={NOOP_RAYCAST}
            />
          );
        })}
      </group>

      {/* 360 Sweep Laser & Overload Aura */}
      <mesh
        ref={sweepLaserRef}
        visible={false}
        geometry={localResources.sweepGeo}
        material={localResources.sweepMat}
        raycast={NOOP_RAYCAST}
      />
      <mesh
        ref={auraRingRef}
        visible={false}
        geometry={localResources.auraGeo}
        material={localResources.auraMat}
        raycast={NOOP_RAYCAST}
      />

      {/* Pooled Combat VFX & Floating 3D Monster HP Bars */}
      <primitive object={vfx.group} />

      {/* Instanced Dynamic Entities (frustumCulled=false, NOOP_RAYCAST) */}
      <instancedMesh
        ref={bulletInstRef}
        args={[localResources.bulletGeo, localResources.bulletMat, MAX_INSTANCES]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={crystalInstRef}
        args={[localResources.crystalGeo, localResources.crystalMat, MAX_INSTANCES]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={hazardInstRef}
        args={[localResources.hazardGeo, localResources.hazardMat, 12]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={firePatchInstRef}
        args={[localResources.patchGeo, localResources.patchMat, 24]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={dustInstRef}
        args={[localResources.dustGeo, localResources.dustMat, DUST_POOL]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};

export default AstroSurvivorScene;
