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
  animateHumanoidRun,
  buildAstronautRig,
  buildMiniTarsRig,
  disposeObjectTree,
  NOOP_RAYCAST,
} from '@/scenes/SpaceGames/shared/CharacterModels';
import { CombatVfxSystem } from '@/scenes/SpaceGames/shared/CombatVfx';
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
  advanceJetpackSector,
  createJetpackOdysseyState,
  jetpackOdysseyChannel,
  ODYSSEY_WORLDS,
  snapshotJetpackOdyssey,
  stepJetpackOdyssey,
  type ExtendedOdysseyWorldId,
  type JetpackOdysseyState,
} from '@/scenes/SpaceGames/engines/jetpackOdysseyEngine';

function getOdysseyBonuses() {
  const gp = useAppStore.getState().gameProgress as unknown as {
    cosmicTalents?: Parameters<typeof computeCosmicTalentBonuses>[0];
    odysseyUpgrades?: { thruster?: number; tank?: number; stabilizer?: number };
  };
  const base = computeCosmicTalentBonuses(gp.cosmicTalents);
  const ou = gp.odysseyUpgrades;
  return mergeWorkshopWithPrestigeBonuses(base, {
    chronoLv: ou?.thruster,
    hullLv: ou?.tank,
    econLv: ou?.stabilizer,
  });
}

export const JetpackOdysseyScene: React.FC = () => {
  const { camera } = useThree();
  const [world, setWorld] = useState<ExtendedOdysseyWorldId>('mars');
  const cosmicTalents = useAppStore((s) => s.gameProgress.cosmicTalents);
  const odysseyUpgrades = (useAppStore((s) => s.gameProgress) as unknown as {
    odysseyUpgrades?: { thruster?: number; tank?: number; stabilizer?: number };
  }).odysseyUpgrades;
  const bonuses = useMemo(
    () =>
      mergeWorkshopWithPrestigeBonuses(computeCosmicTalentBonuses(cosmicTalents), {
        chronoLv: odysseyUpgrades?.thruster,
        hullLv: odysseyUpgrades?.tank,
        econLv: odysseyUpgrades?.stabilizer,
      }),
    [cosmicTalents, odysseyUpgrades]
  );
  const bonusesRef = useRef(bonuses);
  bonusesRef.current = bonuses;

  const stateRef = useRef<JetpackOdysseyState>(createJetpackOdysseyState('mars', bonuses));
  const throttleRef = useRef(createHudThrottle(67));
  const recordedRef = useRef(false);
  const prevJumpRef = useRef(false);
  const airTimeRef = useRef(0);
  const trailAccRef = useRef(0);

  const astroRig = useMemo(() => buildAstronautRig('#fbbf24'), []);
  const tarsRig = useMemo(() => buildMiniTarsRig(), []);
  const vfx = useMemo(() => new CombatVfxSystem(), []);

  const platRefs = useRef<Array<THREE.Group | null>>([]);
  const coreRefs = useRef<Array<THREE.Group | null>>([]);
  const laserRefs = useRef<Array<THREE.Mesh | null>>([]);
  const portalRef = useRef<THREE.Group>(null);
  const portalRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const portalDiscMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const localGeoMat = useMemo(() => {
    const coreGeo = new THREE.OctahedronGeometry(0.55, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 2.0,
      roughness: 0.16,
      toneMapped: false,
    });
    const coreRingGeo = new THREE.TorusGeometry(0.82, 0.06, 6, 20);
    const coreRingMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false });
    const laserGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.0, 8);
    laserGeo.rotateZ(Math.PI / 2);
    const laserMat = new THREE.MeshBasicMaterial({ color: '#fb7185', toneMapped: false });
    const geyserGeo = new THREE.CylinderGeometry(0.95, 1.15, 0.28, 18);
    const geyserMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.85,
      toneMapped: false,
    });
    const geyserPlumeGeo = new THREE.CylinderGeometry(0.45, 0.85, 2.2, 12, 1, true);
    const geyserPlumeMat = new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const deckTex = createHazardMetalFloorTexture('#334155', '#fbbf24');
    const bumpTex = createStoneBumpTexture();
    return {
      coreGeo,
      coreMat,
      coreRingGeo,
      coreRingMat,
      laserGeo,
      laserMat,
      geyserGeo,
      geyserMat,
      geyserPlumeGeo,
      geyserPlumeMat,
      deckTex,
      bumpTex,
    };
  }, []);

  useEffect(() => {
    const snapCameraToPlayer = () => {
      const p = stateRef.current.player;
      camera.position.set(p.x * 0.7, p.y + 6.2, p.z + 12.2);
      camera.lookAt(p.x, p.y + 1.2, p.z - 5.5);
    };

    jetpackOdysseyChannel.resetTouch();
    snapCameraToPlayer();
    jetpackOdysseyChannel.publishSnapshot(snapshotJetpackOdyssey(stateRef.current));

    const unsub = jetpackOdysseyChannel.subscribeCommand((cmd) => {
      const curBonuses = getOdysseyBonuses();
      if (cmd.type === 'switch_world') {
        stateRef.current = createJetpackOdysseyState(cmd.world, curBonuses);
        recordedRef.current = false;
        prevJumpRef.current = false;
        airTimeRef.current = 0;
        vfx.clear();
        jetpackOdysseyChannel.resetTouch();
        snapCameraToPlayer();
        setWorld(cmd.world);
        throttleRef.current.forceEmit(performance.now(), () =>
          jetpackOdysseyChannel.publishSnapshot(snapshotJetpackOdyssey(stateRef.current))
        );
      } else if (cmd.type === 'next_sector') {
        advanceJetpackSector(stateRef.current);
        recordedRef.current = false;
        prevJumpRef.current = false;
        airTimeRef.current = 0;
        vfx.clear();
        jetpackOdysseyChannel.resetTouch();
        snapCameraToPlayer();
        throttleRef.current.forceEmit(performance.now(), () =>
          jetpackOdysseyChannel.publishSnapshot(snapshotJetpackOdyssey(stateRef.current))
        );
      } else if (cmd.type === 'restart') {
        stateRef.current = createJetpackOdysseyState(stateRef.current.world, curBonuses);
        recordedRef.current = false;
        prevJumpRef.current = false;
        airTimeRef.current = 0;
        vfx.clear();
        jetpackOdysseyChannel.resetTouch();
        snapCameraToPlayer();
        throttleRef.current.forceEmit(performance.now(), () =>
          jetpackOdysseyChannel.publishSnapshot(snapshotJetpackOdyssey(stateRef.current))
        );
      }
    });

    return () => {
      unsub();
      jetpackOdysseyChannel.reset(snapshotJetpackOdyssey(createJetpackOdysseyState('mars')));
      disposeObjectTree(astroRig.root);
      disposeObjectTree(tarsRig.root);
      vfx.dispose();
      Object.values(localGeoMat).forEach((r) => {
        if (r && (r as { userData?: { localOwned?: boolean } }).userData?.localOwned !== false) {
          r.dispose();
        }
      });
    };
  }, [astroRig, tarsRig, vfx, localGeoMat, camera]);

  useFrame((_, delta) => {
    const clampedDt = Math.min(Math.max(delta, 0.001), 0.05);
    const st = stateRef.current;
    const cfgLive = ODYSSEY_WORLDS[st.world];
    const input = InputManager.getInstance();

    let moveX = jetpackOdysseyChannel.touchMove.x;
    let moveZ = jetpackOdysseyChannel.touchMove.y;
    if (input.isKeyPressed('w') || input.isKeyPressed('ArrowUp')) moveZ -= 1;
    if (input.isKeyPressed('s') || input.isKeyPressed('ArrowDown')) moveZ += 1;
    if (input.isKeyPressed('a') || input.isKeyPressed('ArrowLeft')) moveX -= 1;
    if (input.isKeyPressed('d') || input.isKeyPressed('ArrowRight')) moveX += 1;

    const spaceHeld = input.isKeyPressed(' ') || input.isKeyPressed('Space');
    const jumpHeld = spaceHeld || Boolean(jetpackOdysseyChannel.touchActions.jump);
    const jump = jumpHeld && !prevJumpRef.current;
    prevJumpRef.current = jumpHeld;

    if (st.grounded) {
      airTimeRef.current = 0;
    } else {
      airTimeRef.current += clampedDt;
    }

    const jetpack =
      (spaceHeld && !st.grounded && (airTimeRef.current > 0.16 || st.player.vy < cfgLive.jumpVel * 0.65)) ||
      input.isKeyPressed('Shift') ||
      input.isKeyPressed('j') ||
      Boolean(jetpackOdysseyChannel.touchActions.jetpack);

    const ev = stepJetpackOdyssey(st, clampedDt, { moveX, moveZ, jump, jetpack }, bonusesRef.current);
    const audio = AudioManager.getInstance();
    if (ev.jumped || ev.geyserBoost) {
      audio.playDashBoost();
      vfx.spawnShockwave(st.player.x, st.player.y - 0.35, st.player.z, '#22d3ee', 3.4, 0.35);
    }
    if (ev.coreCollected) {
      audio.playCorePickup();
      vfx.spawnExplosion(st.player.x, st.player.y + 0.6, st.player.z, '#fbbf24', false);
    }
    if (ev.fell || ev.laserHit) {
      audio.playHitDamage();
      vfx.spawnHitImpact(st.player.x, st.player.y + 0.5, st.player.z, '#f43f5e', true);
    }
    if (ev.victory) {
      audio.playVictoryFanfare();
      vfx.spawnExplosion(st.portal.x, st.portal.y, st.portal.z, '#34d399', true);
      jetpackOdysseyChannel.resetTouch();
      if (!recordedRef.current && st.rank) {
        recordedRef.current = true;
        const creditsEarned =
          (st.rank === 'S' ? 140 : st.rank === 'A' ? 95 : st.rank === 'B' ? 65 : 40) +
          (st.sector - 1) * 35;
        const shardsEarned = calculateRunShardReward('jetpack_odyssey', {
          rank: st.rank,
          sector: st.sector,
        });
        (useAppStore.getState().recordGameResult as (g: 'jetpack_odyssey', p: Record<string, unknown>) => void)(
          'jetpack_odyssey',
          {
            world: st.world,
            timeSec: st.elapsedSec,
            rank: st.rank,
            creditsEarned,
            shardsEarned,
          }
        );
      }
    }

    if (st.jetpacking) {
      trailAccRef.current += clampedDt;
      if (trailAccRef.current >= 0.06) {
        trailAccRef.current = 0;
        vfx.spawnContinuousSpark(st.player.x, st.player.y - 0.1, st.player.z, '#38bdf8');
      }
    }
    vfx.update(clampedDt);

    // Update Astronaut & mini TARS companion (cyan platform deck top sits at p.y + 0.56 while st.player.y is p.y + 0.50)
    astroRig.root.position.set(st.player.x, st.player.y + 0.06, st.player.z);
    astroRig.root.rotation.y = st.player.yaw;
    animateHumanoidRun(astroRig, st.elapsedSec, st.player.speedNorm, st.jetpacking || !st.grounded);

    const tarsDamp = 1 - Math.exp(-5 * clampedDt);
    const tarsTargetX = st.player.x + 1.45;
    const tarsTargetY = st.player.y + 1.55 + Math.sin(st.elapsedSec * 3.5) * 0.25;
    const tarsTargetZ = st.player.z + 1.2;
    tarsRig.root.position.x += (tarsTargetX - tarsRig.root.position.x) * tarsDamp;
    tarsRig.root.position.y += (tarsTargetY - tarsRig.root.position.y) * tarsDamp;
    tarsRig.root.position.z += (tarsTargetZ - tarsRig.root.position.z) * tarsDamp;
    tarsRig.root.rotation.y = st.elapsedSec * 0.8;

    for (let idx = 0; idx < st.platforms.length; idx++) {
      const p = st.platforms[idx];
      const g = platRefs.current[idx];
      if (g) g.position.set(p.x, p.y, p.z);
    }

    for (let idx = 0; idx < st.cores.length; idx++) {
      const c = st.cores[idx];
      const g = coreRefs.current[idx];
      if (g) {
        g.visible = !c.collected;
        g.position.set(c.x, c.y + Math.sin(st.elapsedSec * 3.4 + c.id) * 0.25, c.z);
        g.rotation.y = st.elapsedSec * 2.2;
        g.rotation.x = Math.sin(st.elapsedSec * 1.8 + c.id) * 0.25;
      }
    }

    for (let idx = 0; idx < st.laserGates.length; idx++) {
      const g = st.laserGates[idx];
      const m = laserRefs.current[idx];
      if (m) {
        m.rotation.y = -g.angle;
        m.scale.set(g.length, 1, 1);
      }
    }

    if (portalRef.current) {
      portalRef.current.rotation.z = st.elapsedSec * (st.portalUnlocked ? 2.4 : 0.45);
    }
    if (portalRingMatRef.current) {
      portalRingMatRef.current.color.setHex(st.portalUnlocked ? 0x34d399 : 0x64748b);
      portalRingMatRef.current.emissive.setHex(st.portalUnlocked ? 0x10b981 : 0x334155);
      portalRingMatRef.current.emissiveIntensity = st.portalUnlocked ? 2.1 : 0.45;
    }
    if (portalDiscMatRef.current) {
      portalDiscMatRef.current.color.setHex(st.portalUnlocked ? 0x22d3ee : 0x475569);
      portalDiscMatRef.current.opacity = st.portalUnlocked ? 0.58 : 0.2;
    }

    const camDamp = 1 - Math.exp(-6.5 * clampedDt);
    const camTargetX = st.player.x * 0.7;
    const camTargetY = st.player.y + 6.2;
    const camTargetZ = st.player.z + 12.2;
    camera.position.x += (camTargetX - camera.position.x) * camDamp;
    camera.position.y += (camTargetY - camera.position.y) * camDamp;
    camera.position.z += (camTargetZ - camera.position.z) * camDamp;
    camera.lookAt(st.player.x, st.player.y + 1.2, st.player.z - 5.5);

    const now = performance.now();
    if (ev.victory || ev.coreCollected || ev.fell) {
      throttleRef.current.forceEmit(now, () =>
        jetpackOdysseyChannel.publishSnapshot(snapshotJetpackOdyssey(st))
      );
    } else {
      throttleRef.current.maybeEmit(now, () =>
        jetpackOdysseyChannel.publishSnapshot(snapshotJetpackOdyssey(st))
      );
    }
  });

  const cfg = ODYSSEY_WORLDS[world];
  const st = stateRef.current;

  return (
    <group>
      <color attach="background" args={[cfg.skyColor]} />
      <fog attach="fog" args={[cfg.skyColor, 28, 118]} />
      <ambientLight intensity={0.72} />
      <hemisphereLight args={['#e0f2fe', cfg.groundColor, 0.85]} />
      <directionalLight
        castShadow
        position={[15, 34, 20]}
        intensity={2.35}
        color="#fffbeb"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={2}
        shadow-camera-far={120}
        shadow-camera-left={-35}
        shadow-camera-right={35}
        shadow-camera-top={35}
        shadow-camera-bottom={-35}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
      />
      <CosmicSkyDome zenithHex={cfg.skyColor} horizonHex={cfg.groundColor} nebulaHex={cfg.accentColor} />
      <SpaceGameStarfield tintHex={cfg.accentColor} count={1300} />

      {/* Giant Horizon Planet Backdrop */}
      <group position={[-10, 22, -92]}>
        <mesh raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[15, 28, 24]} />
          <meshStandardMaterial
            color={world === 'enceladus' ? '#e6c58b' : cfg.accentColor}
            emissive={world === 'enceladus' ? '#b45309' : cfg.accentColor}
            emissiveIntensity={0.25}
            roughness={0.7}
          />
        </mesh>
        {(world === 'enceladus' || world === 'titan') && (
          <mesh rotation={[Math.PI / 2.5, 0.18, 0.12]} raycast={NOOP_RAYCAST}>
            <ringGeometry args={[19, 33, 56]} />
            <meshBasicMaterial
              color={world === 'titan' ? '#fcd34d' : '#fde68a'}
              transparent
              opacity={0.68}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}
      </group>

      {/* Armored Anti-Gravity Platforms & Plasma Geyser Vents */}
      {st.platforms.map((p, idx) => (
        <group
          key={`${world}-${p.id}`}
          ref={(el) => {
            platRefs.current[idx] = el;
          }}
          position={[p.x, p.y, p.z]}
        >
          <mesh castShadow receiveShadow raycast={NOOP_RAYCAST}>
            <boxGeometry args={[p.w, 1.0, p.d]} />
            <meshStandardMaterial
              map={localGeoMat.deckTex ?? undefined}
              bumpMap={localGeoMat.bumpTex ?? undefined}
              bumpScale={0.03}
              color={localGeoMat.deckTex ? cfg.groundColor : cfg.groundColor}
              roughness={0.55}
              metalness={0.45}
            />
          </mesh>
          <mesh position={[0, 0.52, 0]} receiveShadow raycast={NOOP_RAYCAST}>
            <boxGeometry args={[p.w * 0.92, 0.08, p.d * 0.92]} />
            <meshStandardMaterial
              color={p.isCheckpoint ? '#38bdf8' : cfg.accentColor}
              emissive={p.isCheckpoint ? '#0284c7' : cfg.accentColor}
              emissiveIntensity={0.8}
              toneMapped={false}
            />
          </mesh>
          {/* Underside hover thruster ring */}
          <mesh position={[0, -0.58, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
            <torusGeometry args={[Math.min(p.w, p.d) * 0.34, 0.09, 6, 20]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>
          {p.hasGeyser && (
            <group position={[0, 0.64, 0]}>
              <mesh geometry={localGeoMat.geyserGeo} material={localGeoMat.geyserMat} raycast={NOOP_RAYCAST} />
              <mesh
                position={[0, 1.1, 0]}
                geometry={localGeoMat.geyserPlumeGeo}
                material={localGeoMat.geyserPlumeMat}
                raycast={NOOP_RAYCAST}
              />
            </group>
          )}
        </group>
      ))}

      {/* 5 Multi-Ring Spinning Quantum Cores */}
      {st.cores.map((c, idx) => (
        <group
          key={`${world}-core-${c.id}`}
          ref={(el) => {
            coreRefs.current[idx] = el;
          }}
          position={[c.x, c.y, c.z]}
        >
          <mesh geometry={localGeoMat.coreGeo} material={localGeoMat.coreMat} raycast={NOOP_RAYCAST} />
          <mesh geometry={localGeoMat.coreRingGeo} material={localGeoMat.coreRingMat} raycast={NOOP_RAYCAST} />
        </group>
      ))}

      {/* Rotating Laser Hazard Gates */}
      {st.laserGates.map((g, idx) => (
        <mesh
          key={`${world}-laser-${g.id}`}
          ref={(el) => {
            laserRefs.current[idx] = el;
          }}
          position={[g.x, g.y, g.z]}
          geometry={localGeoMat.laserGeo}
          material={localGeoMat.laserMat}
          raycast={NOOP_RAYCAST}
        />
      ))}

      {/* Summit Quantum Portal */}
      <group ref={portalRef} position={[st.portal.x, st.portal.y, st.portal.z]}>
        <mesh raycast={NOOP_RAYCAST}>
          <torusGeometry args={[2.1, 0.24, 14, 32]} />
          <meshStandardMaterial
            ref={portalRingMatRef}
            color="#64748b"
            emissive="#334155"
            emissiveIntensity={0.45}
            toneMapped={false}
          />
        </mesh>
        <mesh raycast={NOOP_RAYCAST}>
          <circleGeometry args={[1.85, 24]} />
          <meshBasicMaterial
            ref={portalDiscMatRef}
            color="#475569"
            transparent
            opacity={0.18}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Astronaut + TARS Companion + Jetpack VFX */}
      <primitive object={astroRig.root} />
      <primitive object={tarsRig.root} />
      <primitive object={vfx.group} />
    </group>
  );
};

export default JetpackOdysseyScene;
