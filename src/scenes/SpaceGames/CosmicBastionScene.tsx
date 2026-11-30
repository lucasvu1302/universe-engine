import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { InputManager } from '@/engine/input/InputManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useAppStore } from '@/stores/useAppStore';
import {
  animateAlienMonster,
  animateHumanoidRun,
  buildAlienSwarmRig,
  buildAllyDroneRig,
  buildAstronautRig,
  buildBossTitanRig,
  buildDefenseTowerRig,
  buildSpaceBugRig,
  disposeObjectTree,
  NOOP_RAYCAST,
  type DefenseTowerRig,
} from '@/scenes/SpaceGames/shared/CharacterModels';
import { CombatVfxSystem } from '@/scenes/SpaceGames/shared/CombatVfx';
import {
  calculateRunShardReward,
  computeCosmicTalentBonuses,
  mergeWorkshopWithPrestigeBonuses,
} from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';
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
  BASTION_ARENA_RADIUS,
  BASTION_FORTIFICATION_SLOTS,
  BASTION_SPAWN_GATES,
  BASTION_TOWER_SPECS,
  BASTION_TOWER_TYPES,
  buildBastionTower,
  buildOrUpgradeFortification,
  callNextBastionWave,
  clearFortification,
  cosmicBastionChannel,
  createCosmicBastionState,
  evolveBastionTower,
  recruitBastionDrone,
  sellBastionTower,
  snapshotCosmicBastion,
  stepCosmicBastion,
  switchBastionBiome,
  upgradeBastionDroneSquad,
  upgradeBastionStat,
  upgradeBastionTower,
  type BastionBiomeId,
  type BastionDroneRole,
  type BastionEvolutionId,
  type BastionTowerType,
  type CosmicBastionState,
} from '@/scenes/SpaceGames/engines/cosmicBastionEngine';

const MAX_ALIEN_POOL = 30;
const MAX_BULLETS = 48;
const MAX_BEAMS = 12;
const MAX_DRONE_BEAMS = 6;
const MAX_ORBITAL_PILLARS = 4;

const MINE_NODE_OFFSETS: ReadonlyArray<[number, number]> = [
  [0, 0],
  [-1.05, 0.65],
  [1.05, 0.65],
  [-0.95, -0.75],
  [0.95, -0.75],
];

interface BiomeTheme {
  bg: string;
  zenith: string;
  horizon: string;
  nebula: string;
  starTint: string;
  hemiSky: string;
  hemiGround: string;
  dirColor: string;
  groundBase: string;
  groundCrater: string;
  groundRing: string;
  ringColor: string;
  seed: number;
}

const BIOME_THEMES: Record<BastionBiomeId, BiomeTheme> = {
  star_citadel: {
    bg: '#040816',
    zenith: '#020617',
    horizon: '#0f172a',
    nebula: '#38bdf8',
    starTint: '#38bdf8',
    hemiSky: '#bae6fd',
    hemiGround: '#1e293b',
    dirColor: '#f8fafc',
    groundBase: '#1e293b',
    groundCrater: '#0f172a',
    groundRing: '#38bdf8',
    ringColor: '#38bdf8',
    seed: 77,
  },
  mars_iron: {
    bg: '#160705',
    zenith: '#1a0605',
    horizon: '#7c2d12',
    nebula: '#f97316',
    starTint: '#fb923c',
    hemiSky: '#fed7aa',
    hemiGround: '#451a03',
    dirColor: '#ffedd5',
    groundBase: '#7c2d12',
    groundCrater: '#431407',
    groundRing: '#fb923c',
    ringColor: '#f97316',
    seed: 109,
  },
  europa_cryo: {
    bg: '#031322',
    zenith: '#020617',
    horizon: '#0369a1',
    nebula: '#67e8f9',
    starTint: '#a5f3fc',
    hemiSky: '#e0f2fe',
    hemiGround: '#0c4a6e',
    dirColor: '#f0f9ff',
    groundBase: '#164e63',
    groundCrater: '#082f49',
    groundRing: '#67e8f9',
    ringColor: '#22d3ee',
    seed: 211,
  },
  io_volcanic: {
    bg: '#1a0602',
    zenith: '#0f0402',
    horizon: '#991b1b',
    nebula: '#ef4444',
    starTint: '#fca5a5',
    hemiSky: '#fecaca',
    hemiGround: '#450a0a',
    dirColor: '#fef2f2',
    groundBase: '#292524',
    groundCrater: '#7f1d1d',
    groundRing: '#f97316',
    ringColor: '#ef4444',
    seed: 313,
  },
};

interface MountedTower {
  padId: number;
  type: BastionTowerType;
  level: number;
  evolution: BastionEvolutionId | null;
  rig: DefenseTowerRig;
}

interface DroneBeamFlash {
  role: BastionDroneRole;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  life: number;
}

function getTalentBonuses() {
  const gp = useAppStore.getState().gameProgress as unknown as {
    cosmicTalents?: Parameters<typeof computeCosmicTalentBonuses>[0];
    bastionUpgrades?: { core?: number; firepower?: number; treasury?: number };
  };
  const base = computeCosmicTalentBonuses(gp.cosmicTalents);
  const bu = gp.bastionUpgrades;
  return mergeWorkshopWithPrestigeBonuses(base, {
    hullLv: bu?.core,
    damageLv: bu?.firepower,
    econLv: bu?.treasury,
    startGoldLv: bu?.treasury,
  });
}

export const CosmicBastionScene: React.FC = () => {
  const { camera } = useThree();
  const stateRef = useRef<CosmicBastionState>(
    createCosmicBastionState('star_citadel', getTalentBonuses())
  );
  const [activeBiome, setActiveBiome] = useState<BastionBiomeId>(() => stateRef.current.biome);
  const throttleRef = useRef(createHudThrottle(67));
  const pausedRef = useRef(false);
  const recordedRef = useRef(false);
  const pointerFireRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const prevOrbitalRef = useRef(false);
  const prevEmpRef = useRef(false);

  const heroRig = useMemo(() => buildAstronautRig('#38bdf8'), []);
  const bossRig = useMemo(() => buildBossTitanRig(), []);
  const alienPool = useMemo(
    () =>
      Array.from({ length: MAX_ALIEN_POOL }, (_, idx) =>
        idx % 3 === 2
          ? buildSpaceBugRig()
          : buildAlienSwarmRig(idx % 4 === 0 ? 'ravager' : 'stalker')
      ),
    []
  );
  const strikerDronePool = useMemo(
    () => Array.from({ length: 3 }, () => buildAllyDroneRig('striker')),
    []
  );
  const medicDronePool = useMemo(
    () => Array.from({ length: 3 }, () => buildAllyDroneRig('medic')),
    []
  );
  const vfx = useMemo(() => new CombatVfxSystem(), []);

  const towerHostRef = useRef<THREE.Group>(null);
  const mountedTowersRef = useRef<Map<number, MountedTower>>(new Map());
  const padRingRefs = useRef<Array<THREE.Mesh | null>>([]);
  const barrierRefs = useRef<Array<THREE.Group | null>>([]);
  const mineRefs = useRef<Array<THREE.Group | null>>([]);
  const coreCrystalRef = useRef<THREE.Mesh>(null);
  const coreRingARef = useRef<THREE.Mesh>(null);
  const coreRingBRef = useRef<THREE.Mesh>(null);
  const bulletMeshRef = useRef<THREE.InstancedMesh>(null);
  const beamRefs = useRef<Array<THREE.Mesh | null>>([]);
  const droneBeamRefs = useRef<Array<THREE.Mesh | null>>([]);
  const droneBeamsRef = useRef<DroneBeamFlash[]>([]);
  const orbitalRefs = useRef<Array<THREE.Mesh | null>>([]);
  const dummyObj = useMemo(() => new THREE.Object3D(), []);
  const hpScratch = useMemo<Parameters<CombatVfxSystem['updateHealthBars']>[0]>(() => [], []);

    const activeGroundTex = useMemo(() => {
    const theme = BIOME_THEMES[activeBiome] ?? BIOME_THEMES.star_citadel;
    return createPlanetaryArenaTexture(
      theme.groundBase,
      theme.groundCrater,
      theme.groundRing,
      theme.seed
    );
  }, [activeBiome]);

  useEffect(() => {
    return () => {
      activeGroundTex?.dispose();
    };
  }, [activeGroundTex]);

  const localRes = useMemo(() => {
    const bulletGeo = new THREE.SphereGeometry(0.18, 8, 8);
    const bulletMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc', toneMapped: false });
    const beamGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.0, 8);
    beamGeo.rotateX(Math.PI / 2);
    const makeBeamMat = (color: string) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.92,
        toneMapped: false,
      });
    const beamMats: Record<BastionTowerType, THREE.MeshBasicMaterial> = {
      pulse: makeBeamMat('#22d3ee'),
      mortar: makeBeamMat('#fb923c'),
      tesla: makeBeamMat('#c084fc'),
      railgun: makeBeamMat('#fb7185'),
    };
    const droneBeamMats: Record<BastionDroneRole, THREE.MeshBasicMaterial> = {
      striker: makeBeamMat('#38bdf8'),
      medic: makeBeamMat('#10b981'),
    };
    const pillarGeo = new THREE.CylinderGeometry(0.45, 5.2, 28, 16, 1, true);
    const pillarMat = new THREE.MeshBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const deckTex = createHazardMetalFloorTexture('#334155', '#fbbf24');
    const bumpTex = createStoneBumpTexture();
    const padRingGeo = new THREE.RingGeometry(1.15, 1.48, 28);
    padRingGeo.rotateX(-Math.PI / 2);
    const padMatIdle = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const padMatSelected = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const fortPadGeo = new THREE.RingGeometry(1.35, 1.72, 6);
    fortPadGeo.rotateX(-Math.PI / 2);
    const fortPadMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    });
    const pylonGeo = new THREE.BoxGeometry(0.32, 1.85, 0.36);
    const pylonMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.42,
      metalness: 0.72,
    });
    const barrierShieldGeo = new THREE.BoxGeometry(3.6, 1.65, 0.22);
    const barrierShieldMats = BASTION_FORTIFICATION_SLOTS.map(
      () =>
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.8,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        })
    );
    const mineBodyGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.22, 6);
    const mineBodyMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.38,
      metalness: 0.7,
    });
    const mineGlowGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.26, 6);
    const mineGlowMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      toneMapped: false,
    });
    return {
      bulletGeo,
      bulletMat,
      beamGeo,
      beamMats,
      droneBeamMats,
      pillarGeo,
      pillarMat,
      deckTex,
      bumpTex,
      padRingGeo,
      padMatIdle,
      padMatSelected,
      fortPadGeo,
      fortPadMat,
      pylonGeo,
      pylonMat,
      barrierShieldGeo,
      barrierShieldMats,
      mineBodyGeo,
      mineBodyMat,
      mineGlowGeo,
      mineGlowMat,
    };
  }, []);

  useEffect(() => {
    const snapCameraToArena = () => {
      const p = stateRef.current.player;
      camera.position.set(p.x * 0.45, 22.5, p.z * 0.45 + 22.0);
      camera.lookAt(p.x * 0.3, 0.6, p.z * 0.3 - 1.5);
    };

    const mountedMap = mountedTowersRef.current;
    const clearMountedTowers = () => {
      mountedMap.forEach((m) => {
        towerHostRef.current?.remove(m.rig.root);
        disposeObjectTree(m.rig.root);
      });
      mountedMap.clear();
    };

    const syncMountedTowers = () => {
      const host = towerHostRef.current;
      if (!host) return;
      const st = stateRef.current;
      for (const pad of st.pads) {
        const cur = mountedMap.get(pad.id);
        if (!pad.tower) {
          if (cur) {
            host.remove(cur.rig.root);
            disposeObjectTree(cur.rig.root);
            mountedMap.delete(pad.id);
          }
          continue;
        }
        const evo = pad.tower.evolution ?? null;
        if (!cur || cur.type !== pad.tower.type) {
          if (cur) {
            host.remove(cur.rig.root);
            disposeObjectTree(cur.rig.root);
          }
          const rig = buildDefenseTowerRig(pad.tower.type, pad.tower.level);
          rig.setEvolution(evo);
          rig.root.position.set(pad.x, 0.04, pad.z);
          rig.turretHead.rotation.y = pad.tower.yaw;
          host.add(rig.root);
          mountedMap.set(pad.id, {
            padId: pad.id,
            type: pad.tower.type,
            level: pad.tower.level,
            evolution: evo,
            rig,
          });
        } else {
          if (cur.level !== pad.tower.level) {
            cur.level = pad.tower.level;
            cur.rig.setLevel(pad.tower.level);
          }
          if (cur.evolution !== evo) {
            cur.evolution = evo;
            cur.rig.setEvolution(evo);
          }
          cur.rig.turretHead.rotation.y = pad.tower.yaw;
        }
      }
    };

    cosmicBastionChannel.resetTouch();
    snapCameraToArena();
    syncMountedTowers();
    cosmicBastionChannel.publishSnapshot(snapshotCosmicBastion(stateRef.current));

    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === 'CANVAS' && (e.pointerType !== 'mouse' || e.button === 0)) {
        pointerIdRef.current = e.pointerId;
        pointerFireRef.current = true;
      }
    };
    const onUp = (e: PointerEvent) => {
      if (pointerIdRef.current === null || pointerIdRef.current === e.pointerId) {
        pointerIdRef.current = null;
        pointerFireRef.current = false;
      }
    };
    const clearPointer = () => {
      pointerIdRef.current = null;
      pointerFireRef.current = false;
    };

    // Keyboard shortcuts for fast tower building/upgrading/wave calling on laptop
    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      const app = useAppStore.getState();
      if (app.isCommandPaletteOpen || app.isSettingsOpen || app.gameHubOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;

      const st = stateRef.current;
      const audio = AudioManager.getInstance();
      let changed = false;

      if (e.key >= '1' && e.key <= '4') {
        const tType = BASTION_TOWER_TYPES[Number(e.key) - 1];
        if (tType && buildBastionTower(st, st.selectedPadId, tType)) {
          audio.playLevelUp();
          vfx.spawnExplosion(st.pads[st.selectedPadId].x, 1.2, st.pads[st.selectedPadId].z, BASTION_TOWER_SPECS[tType].accent, false);
          changed = true;
        }
      } else if (e.key === 'u' || e.key === 'U') {
        if (upgradeBastionTower(st, st.selectedPadId)) {
          audio.playLevelUp();
          vfx.spawnShockwave(st.pads[st.selectedPadId].x, 0.5, st.pads[st.selectedPadId].z, '#fbbf24', 2.8, 0.32);
          changed = true;
        }
      } else if (e.key === 'x' || e.key === 'X') {
        if (sellBastionTower(st, st.selectedPadId) > 0) {
          audio.playUIClick();
          changed = true;
        }
      } else if (e.key === 'n' || e.key === 'N') {
        if (callNextBastionWave(st)) {
          audio.playDashBoost();
          changed = true;
        }
      } else if (e.key === 'Tab') {
        e.preventDefault();
        st.selectedPadId = (st.selectedPadId + 1) % st.pads.length;
        audio.playUIClick();
        changed = true;
      }

      if (changed) {
        syncMountedTowers();
        throttleRef.current.forceEmit(performance.now(), () =>
          cosmicBastionChannel.publishSnapshot(snapshotCosmicBastion(st))
        );
      }
    };

    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', clearPointer, true);
    window.addEventListener('blur', clearPointer);
    window.addEventListener('keydown', onKeyDown);

    const unsub = cosmicBastionChannel.subscribeCommand((cmd) => {
      const st = stateRef.current;
      const audio = AudioManager.getInstance();
      if (cmd.type === 'restart') {
        stateRef.current = createCosmicBastionState(st.biome, getTalentBonuses());
        recordedRef.current = false;
        pausedRef.current = false;
        droneBeamsRef.current = [];
        clearMountedTowers();
        vfx.clear();
        cosmicBastionChannel.resetTouch();
        setActiveBiome(stateRef.current.biome);
        snapCameraToArena();
      } else if (cmd.type === 'switch_biome') {
        switchBastionBiome(st, cmd.biome, getTalentBonuses());
        recordedRef.current = false;
        pausedRef.current = false;
        droneBeamsRef.current = [];
        clearMountedTowers();
        vfx.clear();
        cosmicBastionChannel.resetTouch();
        setActiveBiome(cmd.biome);
        snapCameraToArena();
      } else if (cmd.type === 'set_paused') {
        pausedRef.current = cmd.paused;
        if (cmd.paused) {
          clearPointer();
          cosmicBastionChannel.resetTouch();
        }
        return;
      } else if (cmd.type === 'select_pad') {
        st.selectedPadId = Math.max(0, Math.min(st.pads.length - 1, cmd.padId));
      } else if (cmd.type === 'build_tower') {
        if (buildBastionTower(st, cmd.padId, cmd.towerType)) {
          audio.playLevelUp();
          const pad = st.pads[cmd.padId];
          vfx.spawnExplosion(pad.x, 1.2, pad.z, BASTION_TOWER_SPECS[cmd.towerType].accent, false);
        }
      } else if (cmd.type === 'upgrade_tower') {
        if (upgradeBastionTower(st, cmd.padId)) {
          audio.playLevelUp();
          const pad = st.pads[cmd.padId];
          vfx.spawnShockwave(pad.x, 0.5, pad.z, '#fbbf24', 2.8, 0.35);
        }
      } else if (cmd.type === 'evolve_tower') {
        if (evolveBastionTower(st, cmd.padId, cmd.branch)) {
          audio.playLevelUp();
          const pad = st.pads[cmd.padId];
          vfx.spawnExplosion(pad.x, 1.8, pad.z, '#f0abfc', true);
          vfx.spawnShockwave(pad.x, 0.5, pad.z, '#38bdf8', 3.6, 0.45);
        }
      } else if (cmd.type === 'sell_tower') {
        if (sellBastionTower(st, cmd.padId) > 0) {
          audio.playUIClick();
        }
      } else if (cmd.type === 'build_fort') {
        if (buildOrUpgradeFortification(st, cmd.slotId, cmd.kind)) {
          audio.playLevelUp();
          const slot = st.fortifications[cmd.slotId];
          if (slot) {
            vfx.spawnShockwave(
              slot.x,
              0.4,
              slot.z,
              cmd.kind === 'barrier' ? '#38bdf8' : '#fbbf24',
              3.2,
              0.38
            );
          }
        }
      } else if (cmd.type === 'clear_fort') {
        if (clearFortification(st, cmd.slotId) > 0) {
          audio.playUIClick();
        }
      } else if (cmd.type === 'recruit_drone') {
        if (recruitBastionDrone(st, cmd.role)) {
          audio.playLevelUp();
          vfx.spawnShockwave(
            st.player.x,
            1.4,
            st.player.z,
            cmd.role === 'striker' ? '#22d3ee' : '#10b981',
            2.6,
            0.35
          );
        }
      } else if (cmd.type === 'upgrade_drones') {
        if (upgradeBastionDroneSquad(st)) {
          audio.playLevelUp();
          vfx.spawnShockwave(st.player.x, 1.4, st.player.z, '#38bdf8', 3.0, 0.38);
        }
      } else if (cmd.type === 'upgrade_stat') {
        if (upgradeBastionStat(st, cmd.stat)) {
          audio.playLevelUp();
          vfx.spawnShockwave(0, 0.6, 0, '#38bdf8', 4.5, 0.4);
        }
      } else if (cmd.type === 'call_wave') {
        if (callNextBastionWave(st)) {
          audio.playDashBoost();
        }
      }

      syncMountedTowers();
      throttleRef.current.forceEmit(performance.now(), () =>
        cosmicBastionChannel.publishSnapshot(snapshotCosmicBastion(stateRef.current))
      );
    });

    return () => {
      unsub();
      cosmicBastionChannel.reset(snapshotCosmicBastion(createCosmicBastionState()));
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', clearPointer, true);
      window.removeEventListener('blur', clearPointer);
      window.removeEventListener('keydown', onKeyDown);
      clearMountedTowers();
      disposeObjectTree(heroRig.root);
      disposeObjectTree(bossRig.root);
      alienPool.forEach((rig) => disposeObjectTree(rig.root));
      strikerDronePool.forEach((rig) => disposeObjectTree(rig.root));
      medicDronePool.forEach((rig) => disposeObjectTree(rig.root));
      vfx.dispose();
      Object.values(localRes.beamMats).forEach((m) => m.dispose());
      Object.values(localRes.droneBeamMats).forEach((m) => m.dispose());
      localRes.barrierShieldMats.forEach((m) => m.dispose());
      localRes.bulletGeo.dispose();
      localRes.bulletMat.dispose();
      localRes.beamGeo.dispose();
      localRes.pillarGeo.dispose();
      localRes.pillarMat.dispose();
      if (localRes.deckTex?.userData?.localOwned !== false) localRes.deckTex?.dispose();
      if (localRes.bumpTex?.userData?.localOwned !== false) localRes.bumpTex?.dispose();
      localRes.padRingGeo.dispose();
      localRes.padMatIdle.dispose();
      localRes.padMatSelected.dispose();
      localRes.fortPadGeo.dispose();
      localRes.fortPadMat.dispose();
      localRes.pylonGeo.dispose();
      localRes.pylonMat.dispose();
      localRes.barrierShieldGeo.dispose();
      localRes.mineBodyGeo.dispose();
      localRes.mineBodyMat.dispose();
      localRes.mineGlowGeo.dispose();
      localRes.mineGlowMat.dispose();
    };
  }, [heroRig, bossRig, alienPool, strikerDronePool, medicDronePool, localRes, camera, vfx]);

  useFrame((_, delta) => {
    const clampedDt = Math.min(Math.max(delta, 0.001), 0.05);
    const st = stateRef.current;

    let forceSync = false;
    if (!pausedRef.current) {
      const input = InputManager.getInstance();
      let moveX = cosmicBastionChannel.touchMove.x;
      let moveZ = cosmicBastionChannel.touchMove.y;
      if (input.isKeyPressed('w') || input.isKeyPressed('ArrowUp')) moveZ -= 1;
      if (input.isKeyPressed('s') || input.isKeyPressed('ArrowDown')) moveZ += 1;
      if (input.isKeyPressed('a') || input.isKeyPressed('ArrowLeft')) moveX -= 1;
      if (input.isKeyPressed('d') || input.isKeyPressed('ArrowRight')) moveX += 1;

      const fire = pointerFireRef.current || input.isKeyPressed('j') || Boolean(cosmicBastionChannel.touchActions.fire);
      const empHeld = input.isKeyPressed('q') || Boolean(cosmicBastionChannel.touchActions.emp);
      const emp = empHeld && !prevEmpRef.current;
      prevEmpRef.current = empHeld;

      const orbHeld = input.isKeyPressed('r') || Boolean(cosmicBastionChannel.touchActions.orbital);
      const orbital = orbHeld && !prevOrbitalRef.current;
      prevOrbitalRef.current = orbHeld;

      const ev = stepCosmicBastion(st, clampedDt, { moveX, moveZ, fire, emp, orbital });
      forceSync =
        ev.gameOver ||
        ev.killPoints.length > 0 ||
        ev.orbitalTriggered ||
        ev.mineBlasts.length > 0 ||
        ev.hazardStrikes.length > 0;
      const audio = AudioManager.getInstance();

      if (ev.shot) {
        audio.playLaserShot();
        vfx.spawnMuzzleFlash(
          st.player.x + Math.sin(st.player.yaw) * 0.9,
          1.15,
          st.player.z + Math.cos(st.player.yaw) * 0.9,
          '#38bdf8'
        );
      }
      if (ev.empTriggered) {
        audio.playDashBoost();
        vfx.spawnShockwave(st.player.x, 0.35, st.player.z, '#38bdf8', 7.2, 0.45);
      }
      if (ev.orbitalTriggered) {
        audio.playExplosion();
        for (const s of ev.orbitalStrikes) {
          vfx.spawnExplosion(s.x, 1.2, s.z, '#fb923c', true);
          vfx.spawnShockwave(s.x, 0.3, s.z, '#fde047', s.radius, 0.65);
        }
      }
      if (ev.mineBlasts.length > 0) {
        audio.playExplosion();
        for (const mb of ev.mineBlasts) {
          vfx.spawnExplosion(mb.x, 0.85, mb.z, '#fbbf24', false);
          vfx.spawnShockwave(mb.x, 0.25, mb.z, '#f59e0b', mb.radius, 0.45);
        }
      }
      if (ev.hazardStrikes.length > 0) {
        audio.playExplosion();
        for (const hs of ev.hazardStrikes) {
          const isLava = hs.kind === 'lava';
          vfx.spawnExplosion(hs.x, isLava ? 0.9 : 1.4, hs.z, isLava ? '#f97316' : '#fb7185', true);
          vfx.spawnShockwave(hs.x, 0.28, hs.z, isLava ? '#fb923c' : '#f43f5e', hs.radius, 0.56);
        }
      }
      if (ev.droneShots.length > 0) {
        for (const ds of ev.droneShots) {
          if (droneBeamsRef.current.length >= MAX_DRONE_BEAMS) {
            droneBeamsRef.current.shift();
          }
          droneBeamsRef.current.push({ ...ds, life: 0.18 });
        }
      }
      if (ev.hitPoints.length > 0) {
        for (const hp of ev.hitPoints) {
          vfx.spawnHitImpact(hp.x, 1.0, hp.z, hp.color ?? '#38bdf8', false);
        }
      }
      if (ev.killPoints.length > 0) {
        audio.playExplosion();
        for (const kp of ev.killPoints) {
          vfx.spawnExplosion(kp.x, kp.isBoss ? 2.2 : 1.0, kp.z, kp.isBoss ? '#fb923c' : '#f43f5e', kp.isBoss);
        }
      }
      if (ev.gameOver) {
        audio.playHitDamage();
        cosmicBastionChannel.resetTouch();
        if (!recordedRef.current) {
          recordedRef.current = true;
          const creditsEarned = Math.max(10, Math.round(st.score * 0.15 + st.wave * 20));
          const shardsEarned = calculateRunShardReward('cosmic_bastion', { wave: st.wave, score: st.score });
          (useAppStore.getState().recordGameResult as (g: 'cosmic_bastion', p: Record<string, unknown>) => void)('cosmic_bastion', {
            wave: st.wave,
            score: st.score,
            kills: st.kills,
            creditsEarned,
            shardsEarned,
          });
        }
      }
    }

    vfx.update(clampedDt);

    // Hero Astronaut rig flush on deck y = 0
    heroRig.root.position.set(st.player.x, 0, st.player.z);
    heroRig.root.rotation.y = st.player.yaw;
    animateHumanoidRun(heroRig, st.elapsedSec, st.player.speedNorm, false);

    // Sync tower turret rotations, evolution aura & pad highlight rings
    for (const pad of st.pads) {
      const m = mountedTowersRef.current.get(pad.id);
      if (m && pad.tower) {
        m.rig.turretHead.rotation.y = pad.tower.yaw;
        const evo = pad.tower.evolution ?? null;
        if (m.evolution !== evo) {
          m.evolution = evo;
          m.rig.setEvolution(evo);
        }
      }
      const ring = padRingRefs.current[pad.id];
      if (ring) {
        const isSel = pad.id === st.selectedPadId;
        ring.material = isSel ? localRes.padMatSelected : localRes.padMatIdle;
        const pulse = isSel ? 1.12 + Math.sin(st.elapsedSec * 5) * 0.08 : 1.0;
        ring.scale.setScalar(pulse);
      }
    }

    // Sync G1-G4 Fortifications (Laser Barriers & Hexagonal Minefields)
    for (let i = 0; i < st.fortifications.length; i++) {
      const f = st.fortifications[i];
      const bGrp = barrierRefs.current[i];
      if (bGrp) {
        const activeBarrier = f.kind === 'barrier' && f.hp > 0;
        bGrp.visible = activeBarrier;
        if (activeBarrier) {
          const ratio = Math.max(0, Math.min(1, f.hp / Math.max(1, f.maxHp)));
          localRes.barrierShieldMats[i].opacity = 0.2 + 0.65 * ratio;
        }
      }
      const mGrp = mineRefs.current[i];
      if (mGrp) {
        const activeMine = f.kind === 'minefield' && f.charges > 0;
        mGrp.visible = activeMine;
        if (activeMine) {
          const visibleNodes = Math.min(5, f.charges);
          for (let c = 0; c < mGrp.children.length; c++) {
            const child = mGrp.children[c];
            child.visible = c < visibleNodes;
            if (child.visible) {
              child.position.y = 0.14 + Math.sin(st.elapsedSec * 4 + c) * 0.04;
            }
          }
        }
      }
    }

    // Sync 3 pooled Ally Drones orbiting Hero / Citadel
    for (let i = 0; i < 3; i++) {
      const d = st.drones[i];
      const sRig = strikerDronePool[i];
      const mRig = medicDronePool[i];
      if (!d) {
        sRig.root.visible = false;
        mRig.root.visible = false;
        continue;
      }
      const activeRig = d.role === 'striker' ? sRig : mRig;
      const hiddenRig = d.role === 'striker' ? mRig : sRig;
      hiddenRig.root.visible = false;
      activeRig.root.visible = true;
      activeRig.root.position.set(
        d.x,
        2.35 + Math.sin(st.elapsedSec * 3.4 + i * 2.1) * 0.16,
        d.z
      );
      activeRig.root.rotation.y = st.elapsedSec * 1.25 + i * 2.09;
    }

    // Update Drone Fire & Repair Beams
    for (let i = droneBeamsRef.current.length - 1; i >= 0; i--) {
      droneBeamsRef.current[i].life -= clampedDt;
      if (droneBeamsRef.current[i].life <= 0) {
        droneBeamsRef.current.splice(i, 1);
      }
    }
    for (let i = 0; i < MAX_DRONE_BEAMS; i++) {
      const mesh = droneBeamRefs.current[i];
      const db = droneBeamsRef.current[i];
      if (!mesh) continue;
      if (db) {
        mesh.visible = true;
        mesh.material = localRes.droneBeamMats[db.role];
        const mx = (db.x1 + db.x2) * 0.5;
        const mz = (db.z1 + db.z2) * 0.5;
        const len = Math.hypot(db.x2 - db.x1, db.z2 - db.z1);
        mesh.position.set(mx, 1.65, mz);
        mesh.rotation.y = Math.atan2(db.x2 - db.x1, db.z2 - db.z1);
        mesh.scale.set(db.role === 'medic' ? 1.25 : 0.85, 0.85, Math.max(0.2, len));
      } else {
        mesh.visible = false;
      }
    }

    // Quantum Core Citadel crystal & stabilizer rings animation
    if (coreCrystalRef.current) {
      coreCrystalRef.current.rotation.y = st.elapsedSec * 0.9;
      coreCrystalRef.current.position.y = 2.6 + Math.sin(st.elapsedSec * 2.2) * 0.22;
    }
    if (coreRingARef.current) {
      coreRingARef.current.rotation.z = st.elapsedSec * 0.65;
    }
    if (coreRingBRef.current) {
      coreRingBRef.current.rotation.x = st.elapsedSec * 0.55;
    }

    // Update Overlord Boss Titan & pooled Alien Swarm + 3D HP bars
    hpScratch.length = 0;
    const boss = st.enemies.find((e) => e.isBoss);
    bossRig.root.visible = Boolean(boss);
    if (boss) {
      bossRig.root.position.set(boss.x, 0, boss.z);
      bossRig.root.rotation.y = boss.yaw;
      animateAlienMonster(bossRig, st.elapsedSec, 0.9, boss.hitFlash ?? 0, 1.0);
      if (boss.hp < boss.maxHp) {
        hpScratch.push({ x: boss.x, y: 6.2, z: boss.z, ratio: boss.hp / boss.maxHp, width: 3.4 });
      }
    }

    const mobs = st.enemies.filter((e) => !e.isBoss);
    const mobCount = Math.min(mobs.length, MAX_ALIEN_POOL);
    for (let i = 0; i < mobCount; i++) {
      const e = mobs[i];
      const rig = alienPool[i];
      rig.root.visible = true;
      rig.root.position.set(e.x, 0, e.z);
      rig.root.rotation.y = e.yaw;
      const baseScale = e.variant === 'ravager' ? 1.24 : 1.0;
      animateAlienMonster(rig, st.elapsedSec + e.id * 0.5, e.slowTimer > 0 ? 0.45 : 1.0, e.hitFlash ?? 0, baseScale);
      if (e.hp < e.maxHp) {
        hpScratch.push({ x: e.x, y: 1.95, z: e.z, ratio: e.hp / e.maxHp, width: 1.4 });
      }
    }
    for (let i = mobCount; i < MAX_ALIEN_POOL; i++) {
      alienPool[i].root.visible = false;
    }
    vfx.updateHealthBars(hpScratch, camera.quaternion);

    // Update pooled Hero Bullets InstancedMesh
    if (bulletMeshRef.current) {
      const bCount = Math.min(st.bullets.length, MAX_BULLETS);
      for (let i = 0; i < bCount; i++) {
        const b = st.bullets[i];
        dummyObj.position.set(b.x, 1.15, b.z);
        dummyObj.scale.setScalar(1);
        dummyObj.updateMatrix();
        bulletMeshRef.current.setMatrixAt(i, dummyObj.matrix);
      }
      for (let i = bCount; i < MAX_BULLETS; i++) {
        dummyObj.position.set(0, -50, 0);
        dummyObj.scale.setScalar(0.001);
        dummyObj.updateMatrix();
        bulletMeshRef.current.setMatrixAt(i, dummyObj.matrix);
      }
      bulletMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // Update Defense Tower HDR Beams
    for (let i = 0; i < MAX_BEAMS; i++) {
      const m = beamRefs.current[i];
      const shot = st.towerShots[i];
      if (!m) continue;
      if (shot) {
        m.visible = true;
        m.material = localRes.beamMats[shot.towerType];
        const mx = (shot.x1 + shot.x2) * 0.5;
        const mz = (shot.z1 + shot.z2) * 0.5;
        const len = Math.hypot(shot.x2 - shot.x1, shot.z2 - shot.z1);
        m.position.set(mx, 1.75, mz);
        m.rotation.y = Math.atan2(shot.x2 - shot.x1, shot.z2 - shot.z1);
        m.scale.set(
          shot.towerType === 'railgun' ? 2.2 : shot.towerType === 'mortar' ? 1.8 : 1.0,
          1,
          Math.max(0.2, len)
        );
      } else {
        m.visible = false;
      }
    }

    // Update Orbital Strike Sky-to-Ground Beams
    for (let i = 0; i < MAX_ORBITAL_PILLARS; i++) {
      const m = orbitalRefs.current[i];
      const ob = st.orbitalBlasts[i];
      if (!m) continue;
      if (ob) {
        m.visible = true;
        m.position.set(ob.x, 14, ob.z);
        const s = Math.max(0.15, ob.life / 0.75);
        m.scale.set(s, 1, s);
      } else {
        m.visible = false;
      }
    }

    // Smooth tactical isometric camera follow
    const damp = 1 - Math.exp(-5 * clampedDt);
    const camX = st.player.x * 0.45;
    const camZ = st.player.z * 0.45 + 22.0;
    camera.position.x += (camX - camera.position.x) * damp;
    camera.position.y += (22.5 - camera.position.y) * damp;
    camera.position.z += (camZ - camera.position.z) * damp;
    camera.lookAt(st.player.x * 0.3, 0.5, st.player.z * 0.3 - 1.5);

    const now = performance.now();
    if (forceSync) {
      throttleRef.current.forceEmit(now, () =>
        cosmicBastionChannel.publishSnapshot(snapshotCosmicBastion(st))
      );
    } else {
      throttleRef.current.maybeEmit(now, () =>
        cosmicBastionChannel.publishSnapshot(snapshotCosmicBastion(st))
      );
    }
  });

  const st = stateRef.current;
  const theme = BIOME_THEMES[activeBiome] ?? BIOME_THEMES.star_citadel;

  return (
    <group>
      <color attach="background" args={[theme.bg]} />
      <fog attach="fog" args={[theme.bg, 45, 130]} />
      <ambientLight intensity={0.78} />
      <hemisphereLight args={[theme.hemiSky, theme.hemiGround, 0.85]} />
      <directionalLight
        castShadow
        position={[18, 34, 18]}
        intensity={2.3}
        color={theme.dirColor}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={2}
        shadow-camera-far={95}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={32}
        shadow-camera-bottom={-32}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
      />

      <CosmicSkyDome zenithHex={theme.zenith} horizonHex={theme.horizon} nebulaHex={theme.nebula} />
      <SpaceGameStarfield tintHex={theme.starTint} count={1400} />

      {/* Bastion Armored Fortress Ground Platform */}
      <mesh position={[0, -0.5, 0]} receiveShadow raycast={NOOP_RAYCAST}>
        <cylinderGeometry args={[BASTION_ARENA_RADIUS + 1.5, BASTION_ARENA_RADIUS + 3, 1.0, 64]} />
        <meshStandardMaterial
          map={activeGroundTex ?? undefined}
          bumpMap={localRes.bumpTex ?? undefined}
          bumpScale={0.04}
          roughness={0.78}
          metalness={0.28}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} raycast={NOOP_RAYCAST}>
        <ringGeometry args={[BASTION_ARENA_RADIUS - 0.35, BASTION_ARENA_RADIUS + 0.15, 64]} />
        <meshBasicMaterial color={theme.ringColor} transparent opacity={0.55} />
      </mesh>

      {/* 4 Cardinal Alien Approach Conduits & Spawn Gate Obelisks */}
      {BASTION_SPAWN_GATES.map((g, idx) => (
        <group key={`gate-${idx}`} position={[g.x, 0, g.z]}>
          <mesh position={[0, 1.4, 0]} castShadow raycast={NOOP_RAYCAST}>
            <octahedronGeometry args={[1.25, 0]} />
            <meshStandardMaterial color="#f43f5e" emissive="#e11d48" emissiveIntensity={1.6} toneMapped={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} raycast={NOOP_RAYCAST}>
            <ringGeometry args={[1.6, 2.2, 24]} />
            <meshBasicMaterial color="#fb7185" transparent opacity={0.75} />
          </mesh>
        </group>
      ))}

      {/* Central Quantum Core Citadel */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[2.3, 2.85, 0.9, 12]} />
          <meshStandardMaterial
            map={localRes.deckTex ?? undefined}
            color="#334155"
            roughness={0.35}
            metalness={0.78}
          />
        </mesh>
        <mesh ref={coreCrystalRef} position={[0, 2.6, 0]} castShadow raycast={NOOP_RAYCAST}>
          <octahedronGeometry args={[1.05, 0]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#0284c7"
            emissiveIntensity={2.1}
            roughness={0.14}
            toneMapped={false}
          />
        </mesh>
        <mesh ref={coreRingARef} position={[0, 2.6, 0]} raycast={NOOP_RAYCAST}>
          <torusGeometry args={[1.65, 0.08, 8, 32]} />
          <meshBasicMaterial color="#22d3ee" toneMapped={false} />
        </mesh>
        <mesh ref={coreRingBRef} position={[0, 2.6, 0]} raycast={NOOP_RAYCAST}>
          <torusGeometry args={[1.95, 0.06, 8, 32]} />
          <meshBasicMaterial color="#fbbf24" toneMapped={false} />
        </mesh>
      </group>

      {/* 8 Tactical Tower Pads (P1 - P8) */}
      {st.pads.map((pad, idx) => (
        <group key={pad.label} position={[pad.x, 0, pad.z]}>
          <mesh position={[0, 0.03, 0]} receiveShadow raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[1.18, 1.32, 0.08, 8]} />
            <meshStandardMaterial color="#1e293b" roughness={0.42} metalness={0.68} />
          </mesh>
          <mesh
            ref={(el) => {
              padRingRefs.current[idx] = el;
            }}
            position={[0, 0.08, 0]}
            geometry={localRes.padRingGeo}
            material={localRes.padMatIdle}
            raycast={NOOP_RAYCAST}
          />
        </group>
      ))}

      {/* 4 Cardinal Fortification Chokepoints (G1 - G4): Laser Barriers & Hexagonal Minefields */}
      {BASTION_FORTIFICATION_SLOTS.map((slot, idx) => {
        const rotY = Math.atan2(-slot.x, -slot.z);
        return (
          <group key={slot.label} position={[slot.x, 0, slot.z]} rotation={[0, rotY, 0]}>
            <mesh
              position={[0, 0.05, 0]}
              geometry={localRes.fortPadGeo}
              material={localRes.fortPadMat}
              raycast={NOOP_RAYCAST}
            />
            <group
              ref={(el) => {
                barrierRefs.current[idx] = el;
              }}
              visible={false}
            >
              <mesh
                position={[-1.85, 0.92, 0]}
                geometry={localRes.pylonGeo}
                material={localRes.pylonMat}
                castShadow
                raycast={NOOP_RAYCAST}
              />
              <mesh
                position={[1.85, 0.92, 0]}
                geometry={localRes.pylonGeo}
                material={localRes.pylonMat}
                castShadow
                raycast={NOOP_RAYCAST}
              />
              <mesh
                position={[0, 0.95, 0]}
                geometry={localRes.barrierShieldGeo}
                material={localRes.barrierShieldMats[idx]}
                raycast={NOOP_RAYCAST}
              />
            </group>
            <group
              ref={(el) => {
                mineRefs.current[idx] = el;
              }}
              visible={false}
            >
              {MINE_NODE_OFFSETS.map(([ox, oz], mIdx) => (
                <group key={`mine-${slot.id}-${mIdx}`} position={[ox, 0.14, oz]}>
                  <mesh
                    geometry={localRes.mineBodyGeo}
                    material={localRes.mineBodyMat}
                    castShadow
                    raycast={NOOP_RAYCAST}
                  />
                  <mesh
                    position={[0, 0.06, 0]}
                    geometry={localRes.mineGlowGeo}
                    material={localRes.mineGlowMat}
                    raycast={NOOP_RAYCAST}
                  />
                </group>
              ))}
            </group>
          </group>
        );
      })}

      {/* Dynamically Mounted 3D Defense Towers */}
      <group ref={towerHostRef} />

      {/* Commander Hero, Boss Titan, Pooled Ally Drones & Pooled Alien Swarms */}
      <primitive object={heroRig.root} />
      <primitive object={bossRig.root} />
      {strikerDronePool.map((rig, idx) => (
        <primitive key={`bastion-striker-${idx}`} object={rig.root} visible={false} />
      ))}
      {medicDronePool.map((rig, idx) => (
        <primitive key={`bastion-medic-${idx}`} object={rig.root} visible={false} />
      ))}
      {alienPool.map((rig, idx) => (
        <primitive key={`bastion-mob-${idx}`} object={rig.root} />
      ))}

      {/* Combat VFX System + 3D HP Bars */}
      <primitive object={vfx.group} />

      {/* Instanced Hero Rifle Bolts */}
      <instancedMesh
        ref={bulletMeshRef}
        args={[localRes.bulletGeo, localRes.bulletMat, MAX_BULLETS]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />

      {/* Defense Tower Laser/Mortar/Tesla/Railgun Beams */}
      {Array.from({ length: MAX_BEAMS }).map((_, idx) => (
        <mesh
          key={`beam-${idx}`}
          ref={(el) => {
            beamRefs.current[idx] = el;
          }}
          geometry={localRes.beamGeo}
          material={localRes.beamMats.pulse}
          visible={false}
          raycast={NOOP_RAYCAST}
        />
      ))}

      {/* Ally Drone Fire & Nanite Repair Beams */}
      {Array.from({ length: MAX_DRONE_BEAMS }).map((_, idx) => (
        <mesh
          key={`drone-beam-${idx}`}
          ref={(el) => {
            droneBeamRefs.current[idx] = el;
          }}
          geometry={localRes.beamGeo}
          material={localRes.droneBeamMats.striker}
          visible={false}
          raycast={NOOP_RAYCAST}
        />
      ))}

      {/* Orbital Strike Sky Beams */}
      {Array.from({ length: MAX_ORBITAL_PILLARS }).map((_, idx) => (
        <mesh
          key={`orb-${idx}`}
          ref={(el) => {
            orbitalRefs.current[idx] = el;
          }}
          geometry={localRes.pillarGeo}
          material={localRes.pillarMat}
          visible={false}
          raycast={NOOP_RAYCAST}
        />
      ))}
    </group>
  );
};
