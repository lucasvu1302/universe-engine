import React, { useEffect, useMemo, useRef } from 'react';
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
import { CombatVfxSystem, type HealthBarEntry } from '@/scenes/SpaceGames/shared/CombatVfx';
import { createHudThrottle } from '@/scenes/SpaceGames/shared/gameHudThrottle';
import { CosmicSkyDome, SpaceGameStarfield } from '@/scenes/SpaceGames/shared/SpaceGameBackdrop';
import {
  createStarshipFleetState,
  deployFighterSquadron,
  rotateCarrierShield,
  snapshotStarshipFleet,
  starshipFleetChannel,
  stepStarshipFleet,
  type ShieldArcId,
  type StarshipFleetState,
} from '@/scenes/SpaceGames/engines/starshipFleetEngine';

const MAX_FIGHTERS = 4;
const MAX_ENEMIES = 12;
const MAX_BOLTS = 64;
const dummyObj = new THREE.Object3D();
const _boltColor = new THREE.Color();

const SHIELD_ARC_ANGLES: Record<ShieldArcId, number> = {
  fore: 0,
  starboard: -Math.PI / 2,
  aft: Math.PI,
  port: Math.PI / 2,
};

export const StarshipFleetScene: React.FC = () => {
  const { camera } = useThree();
  const cosmicTalents = useAppStore((s) => s.gameProgress.cosmicTalents);
  const bonuses = useMemo(() => computeCosmicTalentBonuses(cosmicTalents), [cosmicTalents]);
  const bonusesRef = useRef(bonuses);
  bonusesRef.current = bonuses;

  const stateRef = useRef<StarshipFleetState>(createStarshipFleetState(bonuses));
  const throttleRef = useRef(createHudThrottle(67));
  const recordedRef = useRef(false);
  const pointerFireRef = useRef(false);
  const prevShieldRef = useRef(false);
  const prevSquadRef = useRef(false);

  const carrierGroupRef = useRef<THREE.Group>(null);
  const shieldArcRef = useRef<THREE.Mesh>(null);
  const fighterRefs = useRef<Array<THREE.Group | null>>([]);
  const enemyRefs = useRef<Array<THREE.Group | null>>([]);
  const boltInstRef = useRef<THREE.InstancedMesh>(null);

  const vfx = useMemo(() => new CombatVfxSystem(), []);
  const hpScratch = useMemo<HealthBarEntry[]>(() => [], []);

  const localRes = useMemo(() => {
    const carrierHullGeo = new THREE.BoxGeometry(2.4, 1.0, 6.2);
    const carrierWingGeo = new THREE.BoxGeometry(5.6, 0.25, 2.2);
    const carrierBridgeGeo = new THREE.BoxGeometry(1.1, 0.9, 1.8);
    const carrierMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.72,
      roughness: 0.28,
    });
    const accentMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false });
    const shieldArcGeo = new THREE.CylinderGeometry(3.8, 3.8, 1.6, 20, 1, true, -Math.PI / 3, (Math.PI * 2) / 3);
    const shieldArcMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const fighterGeo = new THREE.ConeGeometry(0.42, 1.5, 4);
    fighterGeo.rotateX(Math.PI / 2);
    const fighterMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.65,
      metalness: 0.6,
      roughness: 0.3,
    });
    const enemyGeo = new THREE.OctahedronGeometry(1.15, 0);
    const enemyMat = new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#9f1239',
      emissiveIntensity: 0.55,
      metalness: 0.55,
      roughness: 0.35,
    });
    const boltGeo = new THREE.CapsuleGeometry(0.14, 0.95, 4, 8);
    boltGeo.rotateX(Math.PI / 2);
    const boltMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    return {
      carrierHullGeo,
      carrierWingGeo,
      carrierBridgeGeo,
      carrierMat,
      accentMat,
      shieldArcGeo,
      shieldArcMat,
      fighterGeo,
      fighterMat,
      enemyGeo,
      enemyMat,
      boltGeo,
      boltMat,
    };
  }, []);

  useEffect(() => {
    const snapCam = () => {
      const c = stateRef.current.carrier;
      camera.position.set(c.x * 0.6, 24, c.z + 24);
      camera.lookAt(c.x * 0.7, 0.5, c.z - 4);
    };
    starshipFleetChannel.resetTouch();
    snapCam();
    starshipFleetChannel.publishSnapshot(snapshotStarshipFleet(stateRef.current, bonusesRef.current));

    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === 'CANVAS') {
        pointerFireRef.current = true;
      }
    };
    const onUp = () => {
      pointerFireRef.current = false;
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('blur', onUp);

    const unsub = starshipFleetChannel.subscribeCommand((cmd) => {
      const st = stateRef.current;
      const b = bonusesRef.current;
      if (cmd.type === 'restart') {
        stateRef.current = createStarshipFleetState(b);
        recordedRef.current = false;
        vfx.clear();
        starshipFleetChannel.resetTouch();
        snapCam();
      } else if (cmd.type === 'rotate_shield') {
        rotateCarrierShield(st, cmd.dir ?? 1);
        AudioManager.getInstance().playUIClick();
      } else if (cmd.type === 'deploy_squadron') {
        if (deployFighterSquadron(st, b)) {
          AudioManager.getInstance().playDashBoost();
          vfx.spawnShockwave(st.carrier.x, 0.5, st.carrier.z, '#38bdf8', 5.5, 0.45);
        }
      } else if (cmd.type === 'fire_torpedo') {
        stepStarshipFleet(
          st,
          0.016,
          { moveX: 0, moveZ: 0, fireTorpedo: true, deploySquadron: false, rotateShield: false },
          b
        );
      }
      throttleRef.current.forceEmit(performance.now(), () =>
        starshipFleetChannel.publishSnapshot(snapshotStarshipFleet(stateRef.current, b))
      );
    });

    const carrierNode = carrierGroupRef.current;
    return () => {
      unsub();
      starshipFleetChannel.reset(snapshotStarshipFleet(createStarshipFleetState()));
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('blur', onUp);
      if (carrierNode) disposeObjectTree(carrierNode);
      vfx.dispose();
      Object.values(localRes).forEach((r) => r.dispose());
    };
  }, [camera, localRes, vfx]);

  useFrame((_, delta) => {
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    const st = stateRef.current;
    const input = InputManager.getInstance();

    let moveX = starshipFleetChannel.touchMove.x;
    let moveZ = starshipFleetChannel.touchMove.y;
    if (input.isKeyPressed('w') || input.isKeyPressed('ArrowUp')) moveZ -= 1;
    if (input.isKeyPressed('s') || input.isKeyPressed('ArrowDown')) moveZ += 1;
    if (input.isKeyPressed('a') || input.isKeyPressed('ArrowLeft')) moveX -= 1;
    if (input.isKeyPressed('d') || input.isKeyPressed('ArrowRight')) moveX += 1;

    const fireTorpedo =
      pointerFireRef.current ||
      input.isKeyPressed('j') ||
      Boolean(starshipFleetChannel.touchActions.torpedo);

    const squadHeld =
      input.isKeyPressed(' ') ||
      input.isKeyPressed('Space') ||
      input.isKeyPressed('e') ||
      Boolean(starshipFleetChannel.touchActions.squadron);
    const deploySquadron = squadHeld && !prevSquadRef.current;
    prevSquadRef.current = squadHeld;

    const shieldHeld =
      input.isKeyPressed('q') ||
      input.isKeyPressed('r') ||
      Boolean(starshipFleetChannel.touchActions.shield);
    const rotateShield = shieldHeld && !prevShieldRef.current;
    prevShieldRef.current = shieldHeld;

    const ev = stepStarshipFleet(
      st,
      dt,
      { moveX, moveZ, fireTorpedo, deploySquadron, rotateShield },
      bonusesRef.current
    );

    const audio = AudioManager.getInstance();
    if (ev.torpedoFired) audio.playLaserShot();
    if (ev.squadronDeployed) {
      audio.playDashBoost();
      vfx.spawnShockwave(st.carrier.x, 0.4, st.carrier.z, '#38bdf8', 5.2, 0.45);
    }
    if (ev.shieldRotated) audio.playUIClick();
    for (const hp of ev.hitPoints) {
      vfx.spawnHitImpact(hp.x, 0.6, hp.z, hp.heavy ? '#fbbf24' : '#38bdf8', Boolean(hp.heavy));
    }
    for (const kp of ev.killPoints) {
      vfx.spawnExplosion(kp.x, 0.8, kp.z, kp.isBoss ? '#fb923c' : '#f43f5e', kp.isBoss);
    }
    if (ev.enemyKilled) audio.playExplosion();
    if (ev.carrierHit) {
      audio.playHitDamage();
      vfx.spawnHitImpact(st.carrier.x, 0.8, st.carrier.z, '#f43f5e', false);
    }
    if (ev.gameOver && !recordedRef.current) {
      recordedRef.current = true;
      starshipFleetChannel.resetTouch();
      const shardsEarned = calculateRunShardReward('starship_fleet', {
        wave: st.wave,
        score: st.score,
      });
      (useAppStore.getState().recordGameResult as (g: 'starship_fleet', p: Record<string, unknown>) => void)(
        'starship_fleet',
        { wave: st.wave, score: st.score, shardsEarned }
      );
    }

    vfx.update(dt);

    if (carrierGroupRef.current) {
      carrierGroupRef.current.position.set(st.carrier.x, 0.4, st.carrier.z);
      carrierGroupRef.current.rotation.y = st.carrier.yaw;
    }
    if (shieldArcRef.current) {
      shieldArcRef.current.rotation.y = SHIELD_ARC_ANGLES[st.shieldArc];
      localRes.shieldArcMat.opacity = st.shield > 0 ? 0.25 + 0.45 * (st.shield / st.maxShield) : 0.05;
    }

    for (let i = 0; i < MAX_FIGHTERS; i++) {
      const g = fighterRefs.current[i];
      const f = st.fighters[i];
      if (!g) continue;
      if (!f) {
        g.visible = false;
        continue;
      }
      g.visible = true;
      g.position.set(f.x, f.y + Math.sin(st.elapsedSec * 4 + i) * 0.15, f.z);
      g.rotation.y = f.yaw;
    }

    hpScratch.length = 0;
    for (let i = 0; i < MAX_ENEMIES; i++) {
      const g = enemyRefs.current[i];
      const e = st.enemies[i];
      if (!g) continue;
      if (!e) {
        g.visible = false;
        continue;
      }
      g.visible = true;
      g.position.set(e.x, 0.4, e.z);
      g.rotation.y = e.yaw;
      g.scale.setScalar((e.isDreadnought ? 2.4 : 1.1) * (1 + e.hitFlash * 0.12));
      if (e.hp < e.maxHp) {
        hpScratch.push({
          x: e.x,
          y: e.isDreadnought ? 3.8 : 2.1,
          z: e.z,
          ratio: e.hp / e.maxHp,
          width: e.isDreadnought ? 4.0 : 1.7,
        });
      }
    }
    vfx.updateHealthBars(hpScratch, camera.quaternion);

    if (boltInstRef.current) {
      const count = Math.min(st.bolts.length, MAX_BOLTS);
      for (let i = 0; i < count; i++) {
        const b = st.bolts[i];
        dummyObj.position.set(b.x, 0.55, b.z);
        dummyObj.rotation.set(0, Math.atan2(b.vx, b.vz), 0);
        dummyObj.scale.setScalar(b.isTorpedo ? 1.85 : 1.0);
        dummyObj.updateMatrix();
        boltInstRef.current.setMatrixAt(i, dummyObj.matrix);
        _boltColor.set(b.isTorpedo ? '#fbbf24' : b.fromPlayer ? '#38bdf8' : '#fb7185');
        boltInstRef.current.setColorAt(i, _boltColor);
      }
      boltInstRef.current.count = count;
      boltInstRef.current.instanceMatrix.needsUpdate = true;
      if (boltInstRef.current.instanceColor) boltInstRef.current.instanceColor.needsUpdate = true;
    }

    const damp = 1 - Math.exp(-5 * dt);
    camera.position.x += (st.carrier.x * 0.6 - camera.position.x) * damp;
    camera.position.y += (24 - camera.position.y) * damp;
    camera.position.z += (st.carrier.z + 24 - camera.position.z) * damp;
    camera.lookAt(st.carrier.x * 0.7, 0.5, st.carrier.z - 4);

    throttleRef.current.maybeEmit(performance.now(), () =>
      starshipFleetChannel.publishSnapshot(snapshotStarshipFleet(st, bonusesRef.current))
    );
  });

  return (
    <group>
      <color attach="background" args={['#030714']} />
      <ambientLight intensity={0.78} />
      <hemisphereLight args={['#bae6fd', '#0f172a', 0.85]} />
      <directionalLight position={[18, 32, 20]} intensity={2.2} color="#f8fafc" />

      <CosmicSkyDome zenithHex="#020617" horizonHex="#0f172a" nebulaHex="#38bdf8" />
      <SpaceGameStarfield tintHex="#7dd3fc" count={1500} />

      {/* Tactical Orbital Grid Ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
        <ringGeometry args={[37.2, 38.2, 64]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>

      {/* Capital Carrier Flagship + Directional Shield Trim */}
      <group ref={carrierGroupRef}>
        <mesh geometry={localRes.carrierHullGeo} material={localRes.carrierMat} raycast={NOOP_RAYCAST} />
        <mesh geometry={localRes.carrierWingGeo} material={localRes.carrierMat} position={[0, -0.1, -0.4]} raycast={NOOP_RAYCAST} />
        <mesh geometry={localRes.carrierBridgeGeo} material={localRes.accentMat} position={[0, 0.85, -1.2]} raycast={NOOP_RAYCAST} />
        <mesh ref={shieldArcRef} geometry={localRes.shieldArcGeo} material={localRes.shieldArcMat} raycast={NOOP_RAYCAST} />
      </group>

      {/* Pooled Allied Fighter Squadron */}
      {Array.from({ length: MAX_FIGHTERS }, (_, idx) => (
        <group
          key={`ftr-${idx}`}
          ref={(el) => {
            fighterRefs.current[idx] = el;
          }}
          visible={false}
        >
          <mesh geometry={localRes.fighterGeo} material={localRes.fighterMat} raycast={NOOP_RAYCAST} />
        </group>
      ))}

      {/* Pooled Enemy Frigates & Dreadnoughts */}
      {Array.from({ length: MAX_ENEMIES }, (_, idx) => (
        <group
          key={`enm-${idx}`}
          ref={(el) => {
            enemyRefs.current[idx] = el;
          }}
          visible={false}
        >
          <mesh geometry={localRes.enemyGeo} material={localRes.enemyMat} raycast={NOOP_RAYCAST} />
        </group>
      ))}

      <primitive object={vfx.group} />
      <instancedMesh
        ref={boltInstRef}
        args={[localRes.boltGeo, localRes.boltMat, MAX_BOLTS]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};

export default StarshipFleetScene;
