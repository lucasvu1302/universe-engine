import React, { useEffect, useMemo, useRef } from 'react';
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
  buildAstronautRig,
  buildZeroGParasiteRig,
  disposeObjectTree,
  NOOP_RAYCAST,
} from '@/scenes/SpaceGames/shared/CharacterModels';
import { CombatVfxSystem, type HealthBarEntry } from '@/scenes/SpaceGames/shared/CombatVfx';
import { createHazardMetalFloorTexture } from '@/scenes/SpaceGames/shared/ProceduralPbrTextures';
import { createHudThrottle } from '@/scenes/SpaceGames/shared/gameHudThrottle';
import {
  CosmicSkyDome,
  SpaceGameStarfield,
} from '@/scenes/SpaceGames/shared/SpaceGameBackdrop';
import {
  advanceRescueSector,
  createZeroGRescueState,
  snapshotZeroGRescue,
  stepZeroGRescue,
  zeroGRescueChannel,
  type ZeroGRescueState,
} from '@/scenes/SpaceGames/engines/zeroGRescueEngine';

const MAX_PARASITES = 8;
const MAX_BOLTS = 32;
const MAX_HAZARDS = 3;
const dummyObj = new THREE.Object3D();

function getRescueBonuses() {
  const gp = useAppStore.getState().gameProgress as unknown as {
    cosmicTalents?: Parameters<typeof computeCosmicTalentBonuses>[0];
    rescueUpgrades?: { suit?: number; rifle?: number; repairTool?: number };
  };
  const base = computeCosmicTalentBonuses(gp.cosmicTalents);
  const ru = gp.rescueUpgrades;
  return mergeWorkshopWithPrestigeBonuses(base, {
    hullLv: ru?.suit,
    damageLv: ru?.rifle,
    econLv: ru?.repairTool,
    chronoLv: ru?.repairTool,
  });
}

export const ZeroGRescueScene: React.FC = () => {
  const { camera } = useThree();
  const cosmicTalents = useAppStore((s) => s.gameProgress.cosmicTalents);
  const rescueUpgrades = (useAppStore((s) => s.gameProgress) as unknown as {
    rescueUpgrades?: { suit?: number; rifle?: number; repairTool?: number };
  }).rescueUpgrades;
  const bonuses = useMemo(
    () =>
      mergeWorkshopWithPrestigeBonuses(computeCosmicTalentBonuses(cosmicTalents), {
        hullLv: rescueUpgrades?.suit,
        damageLv: rescueUpgrades?.rifle,
        econLv: rescueUpgrades?.repairTool,
        chronoLv: rescueUpgrades?.repairTool,
      }),
    [cosmicTalents, rescueUpgrades]
  );
  const bonusesRef = useRef(bonuses);
  bonusesRef.current = bonuses;
  const stateRef = useRef<ZeroGRescueState>(createZeroGRescueState(bonuses));
  const throttleRef = useRef(createHudThrottle(67));
  const pointerFireRef = useRef(false);
  const recordedRef = useRef(false);
  const repairSparkRef = useRef(0);

  const marineRig = useMemo(() => buildAstronautRig('#a855f7'), []);
  const parasitePool = useMemo(
    () => Array.from({ length: MAX_PARASITES }, () => buildZeroGParasiteRig()),
    []
  );
  const vfx = useMemo(() => new CombatVfxSystem(), []);
  const hpScratch = useMemo<HealthBarEntry[]>(() => [], []);
  const shakeOut = useMemo(() => new THREE.Vector3(), []);

  const boltInstRef = useRef<THREE.InstancedMesh>(null);
  const grappleBeamRef = useRef<THREE.Mesh>(null);
  const coreMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const hazardRefs = useRef<Array<THREE.Mesh | null>>([]);

  const localRes = useMemo(() => {
    const boltGeo = new THREE.CapsuleGeometry(0.11, 0.85, 4, 8);
    const boltMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc', toneMapped: false });
    const beamGeo = new THREE.CylinderGeometry(0.08, 0.08, 1, 8);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.94,
      toneMapped: false,
    });
    const coreGeo = new THREE.IcosahedronGeometry(1.15, 1);
    const breachGeo = new THREE.TorusGeometry(2.4, 0.16, 8, 28);
    const breachMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.65,
      toneMapped: false,
    });
    const bulkheadGeo = new THREE.CylinderGeometry(3.4, 3.4, 4.2, 20, 1, true);
    const bulkheadMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const pulsarGeo = new THREE.CylinderGeometry(0.24, 0.24, 1.0, 8);
    pulsarGeo.rotateX(Math.PI / 2);
    pulsarGeo.translate(0, 0, 0.5);
    const pulsarMat = new THREE.MeshBasicMaterial({
      color: '#f43f5e',
      transparent: true,
      opacity: 0.82,
      toneMapped: false,
    });
    const hullTex = createHazardMetalFloorTexture('#94a3b8', '#38bdf8');
    return {
      boltGeo,
      boltMat,
      beamGeo,
      beamMat,
      coreGeo,
      breachGeo,
      breachMat,
      bulkheadGeo,
      bulkheadMat,
      pulsarGeo,
      pulsarMat,
      hullTex,
    };
  }, []);

  const firePointerIdRef = useRef<number | null>(null);

  useEffect(() => {
    const snapCameraToPlayer = () => {
      const p = stateRef.current.player;
      camera.position.set(p.x * 0.72, p.y + 4.8, p.z + 15.0);
      camera.lookAt(p.x * 0.7, p.y, p.z - 3.0);
    };

    zeroGRescueChannel.resetTouch();
    snapCameraToPlayer();
    zeroGRescueChannel.publishSnapshot(snapshotZeroGRescue(stateRef.current));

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

    const unsub = zeroGRescueChannel.subscribeCommand((cmd) => {
      const curBonuses = getRescueBonuses();
      if (cmd.type === 'next_sector') {
        advanceRescueSector(stateRef.current, curBonuses);
        recordedRef.current = false;
        clearFire();
        vfx.clear();
        zeroGRescueChannel.resetTouch();
        snapCameraToPlayer();
        throttleRef.current.forceEmit(performance.now(), () =>
          zeroGRescueChannel.publishSnapshot(snapshotZeroGRescue(stateRef.current))
        );
      } else if (cmd.type === 'restart') {
        stateRef.current = createZeroGRescueState(curBonuses);
        recordedRef.current = false;
        clearFire();
        vfx.clear();
        zeroGRescueChannel.resetTouch();
        snapCameraToPlayer();
        throttleRef.current.forceEmit(performance.now(), () =>
          zeroGRescueChannel.publishSnapshot(snapshotZeroGRescue(stateRef.current))
        );
      }
    });

    return () => {
      unsub();
      zeroGRescueChannel.reset(snapshotZeroGRescue(createZeroGRescueState()));
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', clearFire, true);
      window.removeEventListener('blur', clearFire);
      document.removeEventListener('visibilitychange', onVis);
      disposeObjectTree(marineRig.root);
      parasitePool.forEach((p) => disposeObjectTree(p.root));
      vfx.dispose();
      Object.values(localRes).forEach((r) => {
        if (r && (r as { userData?: { localOwned?: boolean } }).userData?.localOwned !== false) {
          r.dispose();
        }
      });
    };
  }, [marineRig, parasitePool, vfx, localRes, camera]);

  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const dirVec = useMemo(() => new THREE.Vector3(), []);
  const quatScratch = useMemo(() => new THREE.Quaternion(), []);

  useFrame((_, delta) => {
    const st = stateRef.current;
    const input = InputManager.getInstance();

    let moveX = zeroGRescueChannel.touchMove.x;
    let moveZ = zeroGRescueChannel.touchMove.y;
    let moveY = 0;
    if (input.isKeyPressed('w') || input.isKeyPressed('ArrowUp')) moveZ -= 1;
    if (input.isKeyPressed('s') || input.isKeyPressed('ArrowDown')) moveZ += 1;
    if (input.isKeyPressed('a') || input.isKeyPressed('ArrowLeft')) moveX -= 1;
    if (input.isKeyPressed('d') || input.isKeyPressed('ArrowRight')) moveX += 1;
    if (input.isKeyPressed('r') || input.isKeyPressed(' ') || input.isKeyPressed('Space') || zeroGRescueChannel.touchActions.up) {
      moveY += 1;
    }
    if (input.isKeyPressed('f') || input.isKeyPressed('Shift') || zeroGRescueChannel.touchActions.down) {
      moveY -= 1;
    }

    const fire =
      pointerFireRef.current ||
      input.isKeyPressed('j') ||
      Boolean(zeroGRescueChannel.touchActions.fire);
    const grapple =
      input.isKeyPressed('g') || Boolean(zeroGRescueChannel.touchActions.grapple);
    const repair =
      input.isKeyPressed('e') || Boolean(zeroGRescueChannel.touchActions.repair);

    const clampedDt = Math.min(Math.max(delta, 0.001), 0.05);
    const ev = stepZeroGRescue(
      st,
      clampedDt,
      { moveX, moveY, moveZ, fire, grapple, repair },
      bonusesRef.current
    );
    const audio = AudioManager.getInstance();

    if (ev.fired) {
      audio.playLaserShot();
      vfx.spawnMuzzleFlash(
        st.player.x + Math.sin(st.player.yaw) * 0.9,
        st.player.y + 0.1,
        st.player.z + Math.cos(st.player.yaw) * 0.9,
        '#38bdf8',
        1.1
      );
    }
    for (const hp of ev.hitPoints) {
      vfx.spawnHitImpact(hp.x, hp.y, hp.z, '#a855f7', false);
    }
    for (const kp of ev.killPoints) {
      vfx.spawnExplosion(kp.x, kp.y, kp.z, '#f43f5e', false);
    }
    if (ev.parasiteKilled) audio.playExplosion();
    if (ev.coreRepaired) {
      audio.playCorePickup();
      vfx.spawnExplosion(st.player.x, st.player.y, st.player.z, '#34d399', true);
    }
    if (ev.hit) {
      audio.playHitDamage();
      vfx.spawnHitImpact(st.player.x, st.player.y, st.player.z, '#f43f5e', true);
    }
    if (st.repairingCoreIndex !== null) {
      repairSparkRef.current += clampedDt;
      if (repairSparkRef.current >= 0.07) {
        repairSparkRef.current = 0;
        const c = st.cores[st.repairingCoreIndex];
        if (c) vfx.spawnContinuousSpark(c.x, c.y, c.z, '#34d399');
      }
    }
    if (ev.victory || ev.failed) {
      zeroGRescueChannel.resetTouch();
    }
    if (ev.victory) {
      audio.playVictoryFanfare();
      if (!recordedRef.current && st.rank) {
        recordedRef.current = true;
        const creditsEarned =
          (st.rank === 'S' ? 140 : st.rank === 'A' ? 100 : 70) + (st.sector - 1) * 40;
        const shardsEarned = calculateRunShardReward('zero_g_rescue', {
          rank: st.rank,
          sector: st.sector,
          score: st.score,
        });
        (useAppStore.getState().recordGameResult as (g: 'zero_g_rescue', p: Record<string, unknown>) => void)(
          'zero_g_rescue',
          {
            score: st.score,
            rank: st.rank,
            sector: st.sector,
            creditsEarned,
            shardsEarned,
          }
        );
      }
    }

    vfx.update(clampedDt);

    // Floating Zero-G Marine
    marineRig.root.position.set(st.player.x, st.player.y - 0.9, st.player.z);
    marineRig.root.rotation.y = st.player.yaw;
    animateHumanoidRun(
      marineRig,
      st.elapsedSec * 0.7,
      Math.min(1, Math.hypot(st.player.vx, st.player.vy, st.player.vz) / 6),
      true
    );

    // Reactor Core glow color
    for (let idx = 0; idx < st.cores.length; idx++) {
      const c = st.cores[idx];
      const mat = coreMatsRef.current[idx];
      if (!mat) continue;
      if (c.repaired) {
        mat.color.setHex(0x34d399);
        mat.emissive.setHex(0x10b981);
        mat.emissiveIntensity = 1.65;
      } else {
        const pulse = 0.9 + Math.sin(st.elapsedSec * 6 + idx) * 0.45;
        mat.color.setHex(0xfb923c);
        mat.emissive.setHex(0xef4444);
        mat.emissiveIntensity = pulse;
      }
    }

    // Magnetic Grapple tether beam
    if (grappleBeamRef.current) {
      if (st.grappleTargetCoreIndex !== null) {
        const target = st.cores[st.grappleTargetCoreIndex];
        grappleBeamRef.current.visible = true;
        dirVec.set(target.x - st.player.x, target.y - st.player.y, target.z - st.player.z);
        const len = dirVec.length();
        grappleBeamRef.current.position.set(
          (st.player.x + target.x) * 0.5,
          (st.player.y + target.y) * 0.5,
          (st.player.z + target.z) * 0.5
        );
        if (len > 0.01) {
          dirVec.divideScalar(len);
          quatScratch.setFromUnitVectors(upVec, dirVec);
          grappleBeamRef.current.quaternion.copy(quatScratch);
          grappleBeamRef.current.scale.set(1, len, 1);
        }
      } else {
        grappleBeamRef.current.visible = false;
      }
    }

    // Articulated Tentacled Void Parasites + Floating 3D HP bars
    hpScratch.length = 0;
    const pCount = Math.min(st.parasites.length, MAX_PARASITES);
    for (let i = 0; i < pCount; i++) {
      const p = st.parasites[i];
      const rig = parasitePool[i];
      rig.root.visible = true;
      rig.root.position.set(p.x, p.y, p.z);
      rig.root.rotation.y = Math.atan2(st.player.x - p.x, st.player.z - p.z);
      rig.root.rotation.z = Math.sin(st.elapsedSec * 2.5 + p.id) * 0.25;
      animateAlienMonster(rig, st.elapsedSec + p.id * 0.5, 1.0, p.hitFlash ?? 0, 1.0);
      if (p.hp < p.maxHp) {
        hpScratch.push({ x: p.x, y: p.y + 1.25, z: p.z, ratio: p.hp / p.maxHp, width: 1.35 });
      }
    }
    for (let i = pCount; i < MAX_PARASITES; i++) {
      parasitePool[i].root.visible = false;
    }
    vfx.updateHealthBars(hpScratch, camera.quaternion);

    // Oriented 3D Pulse bolts
    if (boltInstRef.current) {
      const count = Math.min(st.bolts.length, MAX_BOLTS);
      for (let i = 0; i < count; i++) {
        const b = st.bolts[i];
        dirVec.set(b.vx, b.vy, b.vz);
        const spd = dirVec.length();
        if (spd > 0.01) {
          dirVec.divideScalar(spd);
          quatScratch.setFromUnitVectors(upVec, dirVec);
        } else {
          quatScratch.identity();
        }
        dummyObj.position.set(b.x, b.y, b.z);
        dummyObj.quaternion.copy(quatScratch);
        dummyObj.scale.setScalar(1.0);
        dummyObj.updateMatrix();
        boltInstRef.current.setMatrixAt(i, dummyObj.matrix);
      }
      boltInstRef.current.count = count;
      boltInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // Sync Multi-Sector Station Hazards (Sector 2+)
    for (let i = 0; i < MAX_HAZARDS; i++) {
      const mesh = hazardRefs.current[i];
      const hz = st.hazards[i];
      if (!mesh) continue;
      if (!hz) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      if (hz.kind === 'vacuum_breach') {
        mesh.geometry = localRes.breachGeo;
        mesh.material = localRes.breachMat;
        mesh.position.set(hz.x, hz.y, hz.z);
        mesh.rotation.set(hz.angle, hz.angle * 0.6, 0);
        mesh.scale.setScalar(1 + Math.sin(st.elapsedSec * 4) * 0.12);
      } else if (hz.kind === 'magnetic_bulkhead') {
        mesh.geometry = localRes.bulkheadGeo;
        mesh.material = localRes.bulkheadMat;
        mesh.position.set(hz.x, hz.y, hz.z);
        mesh.rotation.set(0, hz.angle * 0.4, 0);
        mesh.scale.setScalar(1);
      } else {
        mesh.geometry = localRes.pulsarGeo;
        mesh.material = localRes.pulsarMat;
        mesh.position.set(0, 0, 0);
        mesh.rotation.set(0, Math.atan2(Math.cos(hz.angle), Math.sin(hz.angle)), 0);
        mesh.scale.set(1, 1, hz.radius);
      }
    }

    const camDamp = 1 - Math.exp(-5.5 * clampedDt);
    const cx = st.player.x * 0.72;
    const cy = st.player.y + 4.8;
    const cz = st.player.z + 15.0;
    vfx.getShakeOffset(st.elapsedSec, shakeOut);
    camera.position.x += (cx - camera.position.x) * camDamp + shakeOut.x * 0.3;
    camera.position.y += (cy - camera.position.y) * camDamp + shakeOut.y * 0.3;
    camera.position.z += (cz - camera.position.z) * camDamp + shakeOut.z * 0.3;
    camera.lookAt(st.player.x * 0.7, st.player.y, st.player.z - 3.0);

    const now = performance.now();
    if (ev.victory || ev.failed || ev.coreRepaired || ev.parasiteKilled) {
      throttleRef.current.forceEmit(now, () =>
        zeroGRescueChannel.publishSnapshot(snapshotZeroGRescue(st))
      );
    } else {
      throttleRef.current.maybeEmit(now, () =>
        zeroGRescueChannel.publishSnapshot(snapshotZeroGRescue(st))
      );
    }
  });

  return (
    <group>
      <color attach="background" args={['#020612']} />
      <ambientLight intensity={0.74} />
      <hemisphereLight args={['#e0f2fe', '#0ea5e9', 0.86]} />
      <directionalLight
        castShadow
        position={[26, 24, 22]}
        intensity={2.45}
        color="#ffffff"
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
      <CosmicSkyDome zenithHex="#020512" horizonHex="#0c4a6e" nebulaHex="#a855f7" />
      <SpaceGameStarfield tintHex="#a855f7" count={1400} />

      {/* Curved Blue Earth Atmosphere + Glowing Rim Halo Below Orbital Station */}
      <group position={[0, -56, -10]}>
        <mesh raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[46, 40, 32]} />
          <meshStandardMaterial color="#0369a1" emissive="#0284c7" emissiveIntensity={0.38} roughness={0.55} />
        </mesh>
        <mesh raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[47.6, 36, 28]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.25} side={THREE.BackSide} />
        </mesh>
      </group>

      {/* Modular Textured ISS Orbital Station Hull & Solar Arrays */}
      <group position={[0, 0, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[1.35, 1.35, 22, 18]} />
          <meshStandardMaterial
            map={localRes.hullTex ?? undefined}
            color={localRes.hullTex ? '#ffffff' : '#cbd5e1'}
            metalness={0.68}
            roughness={0.3}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[1.1, 1.1, 15, 14]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.72} roughness={0.36} />
        </mesh>
        <mesh castShadow receiveShadow raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[2.1, 18, 16]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.62} roughness={0.28} />
        </mesh>
        {[-12, -8, 8, 12].map((sx, i) => (
          <group key={i} position={[sx, 0, 0]}>
            <mesh position={[0, 5.2, 0]} castShadow receiveShadow raycast={NOOP_RAYCAST}>
              <boxGeometry args={[2.6, 7.6, 0.12]} />
              <meshStandardMaterial color="#1e3a8a" emissive="#0284c7" emissiveIntensity={0.24} metalness={0.82} roughness={0.18} />
            </mesh>
            <mesh position={[0, -5.2, 0]} castShadow receiveShadow raycast={NOOP_RAYCAST}>
              <boxGeometry args={[2.6, 7.6, 0.12]} />
              <meshStandardMaterial color="#1e3a8a" emissive="#0284c7" emissiveIntensity={0.24} metalness={0.82} roughness={0.18} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 4 Glowing Orbital Reactor Cores (ALPHA..DELTA) with Containment Rings */}
      {stateRef.current.cores.map((core, idx) => (
        <group key={core.id} position={[core.x, core.y, core.z]}>
          <mesh geometry={localRes.coreGeo} castShadow raycast={NOOP_RAYCAST}>
            <meshStandardMaterial
              ref={(mat) => {
                coreMatsRef.current[idx] = mat;
              }}
              color="#fb923c"
              emissive="#ef4444"
              emissiveIntensity={1.5}
              roughness={0.18}
              toneMapped={false}
            />
          </mesh>
          <mesh rotation={[Math.PI * 0.35, idx, 0]} raycast={NOOP_RAYCAST}>
            <torusGeometry args={[1.55, 0.08, 6, 24]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.28} />
          </mesh>
        </group>
      ))}

      {/* Zero-G Marine, 8 Articulated Void Parasites, Magnetic Tether, Bolts & Combat VFX */}
      <primitive object={marineRig.root} />
      {parasitePool.map((p, idx) => (
        <primitive key={idx} object={p.root} />
      ))}
      <primitive object={vfx.group} />
      <mesh
        ref={grappleBeamRef}
        visible={false}
        geometry={localRes.beamGeo}
        material={localRes.beamMat}
        raycast={NOOP_RAYCAST}
      />
      {Array.from({ length: MAX_HAZARDS }, (_, idx) => (
        <mesh
          key={`hz-${idx}`}
          ref={(el) => {
            hazardRefs.current[idx] = el;
          }}
          visible={false}
          geometry={localRes.breachGeo}
          material={localRes.breachMat}
          raycast={NOOP_RAYCAST}
        />
      ))}
      <instancedMesh
        ref={boltInstRef}
        args={[localRes.boltGeo, localRes.boltMat, MAX_BOLTS]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};

export default ZeroGRescueScene;
