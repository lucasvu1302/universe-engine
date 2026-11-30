import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { InputManager } from '@/engine/input/InputManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useAppStore } from '@/stores/useAppStore';
import { computeCosmicTalentBonuses } from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';
import {
  animateSanctuaryHumanPose,
  buildCompanionPetRig,
  buildRealisticHumanRig,
  disposeObjectTree,
  NOOP_RAYCAST,
  type ArticulatedRig,
} from '@/scenes/SpaceGames/shared/CharacterModels';
import { CombatVfxSystem } from '@/scenes/SpaceGames/shared/CombatVfx';
import {
  createSanctuaryPlaqueTexture,
  createStoneBumpTexture,
  createTempleStoneCourtyardTexture,
  createWaterRippleTexture,
  createWoodRoofTileTexture,
} from '@/scenes/SpaceGames/shared/ProceduralPbrTextures';
import { createHudThrottle } from '@/scenes/SpaceGames/shared/gameHudThrottle';
import {
  CosmicSkyDome,
  SpaceGameStarfield,
} from '@/scenes/SpaceGames/shared/SpaceGameBackdrop';
import {
  createStarlightSanctuaryState,
  SANCTUARY_ZONES,
  snapshotStarlightSanctuary,
  starlightSanctuaryChannel,
  stepStarlightSanctuary,
  triggerSanctuaryStationAction,
  unlockSanctuaryLotusItem,
  type StarlightSanctuaryState,
} from '@/scenes/SpaceGames/engines/starlightSanctuaryEngine';

const LANTERN_POOL = 16;
const WATER_LANTERN_POOL = 6;
const SMOKE_POOL = 24;
const PETAL_POOL = 36;
const dummyObj = new THREE.Object3D();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();

const STONE_LANTERN_SPOTS: ReadonlyArray<[number, number]> = [
  [-3.8, 14.5],
  [3.8, 14.5],
  [-3.8, 6.5],
  [3.8, 6.5],
  [-3.8, -1.5],
  [3.8, -1.5],
  [-3.8, -9.5],
  [3.8, -9.5],
  [-6.8, -13.5],
  [6.8, -13.5],
];

const LOTUS_CLUSTER_SPOTS: ReadonlyArray<[number, number, number]> = [
  [-1.9, -1.3, 1.0],
  [1.6, 0.9, 1.15],
  [-0.5, 2.3, 0.95],
  [2.3, -1.6, 1.05],
  [0.2, -2.1, 0.88],
  [-2.6, 1.1, 1.1],
  [0.6, 0.1, 1.2],
];

const LILY_PAD_SPOTS: ReadonlyArray<[number, number, number]> = [
  [-2.4, -1.7, 0.72],
  [-1.4, -0.8, 0.58],
  [1.1, 1.3, 0.78],
  [2.1, 0.4, 0.62],
  [-0.9, 2.7, 0.68],
  [0.1, 1.8, 0.56],
  [2.6, -2.0, 0.7],
  [-2.8, 0.6, 0.64],
  [-0.3, -2.5, 0.65],
  [1.0, -1.8, 0.52],
  [0.2, -0.5, 0.75],
  [1.9, 2.2, 0.6],
];

const BODHI_FOLIAGE_CLUSTERS: ReadonlyArray<[number, number, number, number, number]> = [
  [0, 5.2, 0, 2.15, 0],
  [-1.85, 4.45, 0.95, 1.65, 1],
  [1.9, 4.35, 0.8, 1.6, 2],
  [0.2, 4.5, -1.9, 1.75, 0],
  [-1.5, 4.15, -1.45, 1.55, 1],
  [1.6, 4.1, -1.35, 1.5, 2],
  [-2.5, 3.65, -0.2, 1.35, 0],
  [2.45, 3.6, 0.15, 1.38, 1],
  [0, 6.25, 0.25, 1.45, 2],
  [-0.95, 5.65, 1.35, 1.28, 1],
  [1.05, 5.55, -0.95, 1.25, 0],
  [0.1, 3.85, 2.1, 1.32, 2],
];

const STATUE_LOTUS_ANGLES = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
const BALUSTRADE_ANGLES = Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2);

/**
 * Lazy-loaded 3D Open-World Game: Starlight Sanctuary 3D (Chùa Ánh Sao).
 * Features photorealistic procedural stone/roof/water PBR materials, real-time shadows,
 * volumetric nebula sky, 10 granite courtyard lanterns, sculpted golden meditative statue,
 * rising incense wisps, falling Bodhi blossoms, interactive 3rd-person human hero + 6 pilgrims,
 * clickable laptop & mobile controls, 0 dynamic point/spot lights, and full GPU disposal.
 */
export const StarlightSanctuaryScene: React.FC = () => {
  const { camera, gl } = useThree();
  const gameProgress = useAppStore((s) => s.gameProgress);
  const recordGameResult = useAppStore((s) => s.recordGameResult);

  const outfit = gameProgress.sanctuaryOutfit;
  const hair = gameProgress.sanctuaryHair;
  const petId = gameProgress.sanctuaryPet;
  const bonuses = useMemo(
    () => computeCosmicTalentBonuses(gameProgress.cosmicTalents),
    [gameProgress.cosmicTalents]
  );
  const bonusesRef = useRef(bonuses);
  bonusesRef.current = bonuses;

  const initialUnlocked = (gameProgress as unknown as { sanctuaryUnlockedItems?: string[] }).sanctuaryUnlockedItems ?? [];
  const stateRef = useRef<StarlightSanctuaryState>(
    createStarlightSanctuaryState(gameProgress.sanctuaryMerit, gameProgress.sanctuaryLotus, initialUnlocked)
  );
  const throttleRef = useRef(createHudThrottle(67));
  const savedMeritRef = useRef(gameProgress.sanctuaryMerit);
  const savedLotusRef = useRef(gameProgress.sanctuaryLotus);

  // Start camera well inside the courtyard (in front of Cổng Tam Quan pillars) framing Chính Điện cleanly
  const camYawRef = useRef(0.08);
  const camPitchRef = useRef(0.25);
  const dragRef = useRef<{ active: boolean; pointerId: number | null; lastX: number; lastY: number }>({
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
  });
  const interactQueuedRef = useRef(false);
  const ePressedLastRef = useRef(false);
  const hotkeyEdgeRef = useRef<{ t: boolean; b: boolean; l: boolean }>({ t: false, b: false, l: false });

  const bellMeshRef = useRef<THREE.Group>(null);
  const bellRingRef = useRef<THREE.Mesh>(null);
  const lanternInstRef = useRef<THREE.InstancedMesh>(null);
  const waterLanternInstRef = useRef<THREE.InstancedMesh>(null);
  const waterLanternHaloInstRef = useRef<THREE.InstancedMesh>(null);
  const smokeInstRef = useRef<THREE.InstancedMesh>(null);
  const petalInstRef = useRef<THREE.InstancedMesh>(null);

  const vfx = useMemo(() => new CombatVfxSystem(), []);

  // Player human rig rebuilt cleanly when outfit/hair changes, freeing previous GPU buffers
  const playerRig = useMemo(
    () => buildRealisticHumanRig({ outfit, hair, hasIncense: true }),
    [outfit, hair]
  );
  useEffect(() => {
    return () => disposeObjectTree(playerRig.root);
  }, [playerRig]);

  const petRig = useMemo(
    () => (petId !== 'none' ? buildCompanionPetRig(petId) : null),
    [petId]
  );
  useEffect(() => {
    return () => {
      if (petRig) disposeObjectTree(petRig.root);
    };
  }, [petRig]);

  // 6 Autonomous 3D human pilgrim NPCs
  const npcRigs = useMemo<ArticulatedRig[]>(() => {
    return stateRef.current.npcVisitors.map((npc, idx) =>
      buildRealisticHumanRig({
        outfit: npc.outfit,
        hair: npc.hair,
        skinToneHex: idx % 2 === 0 ? '#ecc6a8' : '#e0b394',
      })
    );
  }, []);
  useEffect(() => {
    return () => {
      npcRigs.forEach((r) => disposeObjectTree(r.root));
    };
  }, [npcRigs]);

  const sceneAssets = useMemo(() => {
    const courtyardTex = createTempleStoneCourtyardTexture();
    const stoneBump = createStoneBumpTexture();
    const roofTex = createWoodRoofTileTexture('#b45309');
    const secondaryRoofTex = createWoodRoofTileTexture('#78350f');
    const waterTex = createWaterRippleTexture();
    const plaqueTex = createSanctuaryPlaqueTexture('CHÙA ÁNH SAO');

    const plazaGeo = new THREE.CylinderGeometry(29.5, 31.0, 0.7, 64);
    const plazaMat = new THREE.MeshStandardMaterial({
      map: courtyardTex ?? undefined,
      bumpMap: stoneBump ?? undefined,
      bumpScale: 0.045,
      color: courtyardTex ? '#ffffff' : '#1e293b',
      roughness: 0.76,
      metalness: 0.12,
    });
    const outerTerraceMat = new THREE.MeshStandardMaterial({
      bumpMap: stoneBump ?? undefined,
      bumpScale: 0.04,
      color: '#0f172a',
      roughness: 0.84,
      metalness: 0.14,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: '#3f2214',
      roughness: 0.62,
      metalness: 0.12,
    });
    const crimsonPillarMat = new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      roughness: 0.36,
      metalness: 0.22,
    });
    const roofTileMat = new THREE.MeshStandardMaterial({
      map: roofTex ?? undefined,
      color: roofTex ? '#ffffff' : '#b45309',
      roughness: 0.42,
      metalness: 0.35,
    });
    const upperRoofMat = new THREE.MeshStandardMaterial({
      map: secondaryRoofTex ?? undefined,
      color: secondaryRoofTex ? '#ffffff' : '#92400e',
      roughness: 0.38,
      metalness: 0.42,
    });
    const roofGoldMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#d97706',
      emissiveIntensity: 0.42,
      roughness: 0.24,
      metalness: 0.86,
    });
    const buddhaGoldMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#b45309',
      emissiveIntensity: 0.36,
      roughness: 0.2,
      metalness: 0.9,
    });
    const marbleMat = new THREE.MeshStandardMaterial({
      bumpMap: stoneBump ?? undefined,
      bumpScale: 0.025,
      color: '#cbd5e1',
      roughness: 0.52,
      metalness: 0.1,
    });
    const plaqueMat = new THREE.MeshStandardMaterial({
      map: plaqueTex ?? undefined,
      color: plaqueTex ? '#ffffff' : '#450a0a',
      emissive: '#78350f',
      emissiveIntensity: 0.25,
      roughness: 0.35,
      metalness: 0.4,
    });
    const waterMat = new THREE.MeshStandardMaterial({
      map: waterTex ?? undefined,
      color: waterTex ? '#ffffff' : '#0e7490',
      emissive: '#0891b2',
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.85,
    });
    const lilyPadMat = new THREE.MeshStandardMaterial({
      color: '#15803d',
      roughness: 0.55,
      metalness: 0.05,
    });
    const lotusPetalMat = new THREE.MeshStandardMaterial({
      color: '#f9a8d4',
      emissive: '#db2777',
      emissiveIntensity: 0.38,
      roughness: 0.35,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: '#92400e',
      emissive: '#451a03',
      emissiveIntensity: 0.2,
      roughness: 0.28,
      metalness: 0.88,
    });
    const foliageJadeMat = new THREE.MeshStandardMaterial({
      color: '#0d9488',
      emissive: '#0f766e',
      emissiveIntensity: 0.28,
      roughness: 0.65,
    });
    const foliageSkyMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.42,
      roughness: 0.55,
    });
    const foliageGoldMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#d97706',
      emissiveIntensity: 0.35,
      roughness: 0.5,
    });
    const beaconRingMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const haloGlowMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const lanternCoreMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      toneMapped: false,
    });
    const emberMat = new THREE.MeshBasicMaterial({
      color: '#fb923c',
      toneMapped: false,
    });
    const lanternGeo = new THREE.CylinderGeometry(0.24, 0.18, 0.46, 10);
    const lanternMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.94,
      toneMapped: false,
    });
    const waterLanternGeo = new THREE.CylinderGeometry(0.22, 0.14, 0.2, 8);
    const waterLanternMat = new THREE.MeshBasicMaterial({
      color: '#fda4af',
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    const waterLanternHaloGeo = new THREE.RingGeometry(0.24, 0.42, 20);
    waterLanternHaloGeo.rotateX(-Math.PI / 2);
    const waterLanternHaloMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const smokeGeo = new THREE.IcosahedronGeometry(0.24, 1);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    const petalParticleGeo = new THREE.BoxGeometry(0.14, 0.03, 0.18);
    const petalParticleMat = new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.85,
      toneMapped: false,
    });
    const pillarGeo = new THREE.CylinderGeometry(0.26, 0.32, 4.6, 14);
    const smallPillarGeo = new THREE.CylinderGeometry(0.2, 0.24, 3.6, 12);
    const ringMarkerGeo = new THREE.RingGeometry(1.75, 2.0, 36);
    const petalGeo = new THREE.SphereGeometry(0.18, 8, 6);

    const buddhaTorsoGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.02, 0.0),
        new THREE.Vector2(0.75, 0.04),
        new THREE.Vector2(0.58, 0.42),
        new THREE.Vector2(0.52, 0.92),
        new THREE.Vector2(0.32, 1.24),
        new THREE.Vector2(0.16, 1.32),
      ],
      18
    );

    return {
      courtyardTex,
      stoneBump,
      roofTex,
      secondaryRoofTex,
      waterTex,
      plaqueTex,
      plazaGeo,
      plazaMat,
      outerTerraceMat,
      darkWoodMat,
      crimsonPillarMat,
      roofTileMat,
      upperRoofMat,
      roofGoldMat,
      buddhaGoldMat,
      marbleMat,
      plaqueMat,
      waterMat,
      lilyPadMat,
      lotusPetalMat,
      bronzeMat,
      foliageJadeMat,
      foliageSkyMat,
      foliageGoldMat,
      beaconRingMat,
      haloGlowMat,
      lanternCoreMat,
      emberMat,
      lanternGeo,
      lanternMat,
      waterLanternGeo,
      waterLanternMat,
      waterLanternHaloGeo,
      waterLanternHaloMat,
      smokeGeo,
      smokeMat,
      petalParticleGeo,
      petalParticleMat,
      pillarGeo,
      smallPillarGeo,
      ringMarkerGeo,
      petalGeo,
      buddhaTorsoGeo,
    };
  }, []);

  useEffect(() => {
    return () => {
      vfx.dispose();
      Object.values(sceneAssets).forEach((res) => {
        if (
          res &&
          (res as { userData?: { localOwned?: boolean } }).userData?.localOwned !== false &&
          typeof (res as { dispose?: () => void }).dispose === 'function'
        ) {
          (res as { dispose: () => void }).dispose();
        }
      });
    };
  }, [sceneAssets, vfx]);

  // Register canvas pointer orbit drag + HUD command channel
  useEffect(() => {
    const dom = gl.domElement;
    const snapCamera = () => {
      const st = stateRef.current;
      const dist = 5.4;
      const horiz = dist * Math.cos(camPitchRef.current);
      const vert = 1.65 + dist * Math.sin(camPitchRef.current);
      camera.position.set(
        st.playerX + Math.sin(camYawRef.current) * horiz,
        vert,
        st.playerZ + Math.cos(camYawRef.current) * horiz
      );
      camera.lookAt(st.playerX, 1.35, st.playerZ - 1.2);
    };

    starlightSanctuaryChannel.resetTouch();
    snapCamera();

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      dragRef.current = { active: true, pointerId: e.pointerId, lastX: e.clientX, lastY: e.clientY };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      camYawRef.current -= dx * 0.0065;
      camPitchRef.current = Math.max(0.14, Math.min(0.88, camPitchRef.current + dy * 0.0045));
    };
    const onPointerUp = (e: PointerEvent) => {
      if (dragRef.current.pointerId === e.pointerId) {
        dragRef.current.active = false;
        dragRef.current.pointerId = null;
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const onInteractEvent = () => {
      interactQueuedRef.current = true;
    };
    window.addEventListener('sanctuary-interact', onInteractEvent);

    const unsubCmd = starlightSanctuaryChannel.subscribeCommand((cmd) => {
      const st = stateRef.current;
      if (cmd.type === 'station_action') {
        const res = triggerSanctuaryStationAction(
          st,
          cmd.action,
          computeCosmicTalentBonuses(useAppStore.getState().gameProgress.cosmicTalents)
        );
        if (res.ok && res.bellStruck) {
          AudioManager.getInstance().playSanctuaryBell();
          vfx.spawnShockwave(16, 0.25, -6, '#fbbf24', 11, 0.9);
          vfx.spawnHitImpact(16, 2.2, -6, '#fde047', true);
        } else if (res.ok) {
          AudioManager.getInstance().playCorePickup();
          if (cmd.action === 'offer_incense') {
            vfx.spawnShockwave(0, 0.25, -16.6, '#fb923c', 5.5, 0.7);
            vfx.spawnHitImpact(0, 1.4, -16.6, '#fbbf24', false);
          } else if (cmd.action === 'release_lantern') {
            vfx.spawnShockwave(st.playerX, 0.25, st.playerZ, '#fde047', 4.5, 0.65);
          }
        }
        throttleRef.current.forceEmit(performance.now(), () =>
          starlightSanctuaryChannel.publishSnapshot(snapshotStarlightSanctuary(st))
        );
      } else if (cmd.type === 'unlock_lotus_item') {
        if (unlockSanctuaryLotusItem(st, cmd.itemId)) {
          savedLotusRef.current = st.lotusCount;
          AudioManager.getInstance().playLevelUp();
          vfx.spawnShockwave(-14, 0.35, 4, '#f9a8d4', 5.5, 0.75);
        }
        throttleRef.current.forceEmit(performance.now(), () =>
          starlightSanctuaryChannel.publishSnapshot(snapshotStarlightSanctuary(st))
        );
      } else if (cmd.type === 'clear_oracle') {
        st.lastOracle = null;
        throttleRef.current.forceEmit(performance.now(), () =>
          starlightSanctuaryChannel.publishSnapshot(snapshotStarlightSanctuary(st))
        );
      }
    });

    starlightSanctuaryChannel.publishSnapshot(snapshotStarlightSanctuary(stateRef.current));

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('sanctuary-interact', onInteractEvent);
      unsubCmd();
      starlightSanctuaryChannel.resetTouch();
      const finalMeritDelta = stateRef.current.merit - savedMeritRef.current;
      const finalLotusDelta = stateRef.current.lotusCount - savedLotusRef.current;
      if (finalMeritDelta > 0 || finalLotusDelta > 0) {
        savedMeritRef.current = stateRef.current.merit;
        savedLotusRef.current = stateRef.current.lotusCount;
        recordGameResult('starlight_sanctuary', {
          creditsEarned: Math.max(0, finalMeritDelta),
          lotusEarned: Math.max(0, finalLotusDelta),
          score: stateRef.current.merit,
        });
      }
    };
  }, [gl, camera, recordGameResult, vfx]);

  useFrame((_, rawDt) => {
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    const input = InputManager.getInstance();
    let moveX = starlightSanctuaryChannel.touchMove.x;
    let moveY = starlightSanctuaryChannel.touchMove.y;

    if (input.isKeyPressed('a') || input.isKeyPressed('ArrowLeft')) moveX -= 1;
    if (input.isKeyPressed('d') || input.isKeyPressed('ArrowRight')) moveX += 1;
    if (input.isKeyPressed('w') || input.isKeyPressed('ArrowUp')) moveY -= 1;
    if (input.isKeyPressed('s') || input.isKeyPressed('ArrowDown')) moveY += 1;

    // Smooth camera orbit from keyboard Q/R or desktop hold buttons
    if (input.isKeyPressed('q') || starlightSanctuaryChannel.touchActions.cam_left) {
      camYawRef.current += dt * 1.85;
    }
    if (input.isKeyPressed('r') || starlightSanctuaryChannel.touchActions.cam_right) {
      camYawRef.current -= dt * 1.85;
    }

    const eDown = input.isKeyPressed('e') || input.isKeyPressed(' ') || input.isKeyPressed('Space');
    const interactPressed = interactQueuedRef.current || (eDown && !ePressedLastRef.current);
    ePressedLastRef.current = eDown;
    interactQueuedRef.current = false;

    const st = stateRef.current;

    // Discrete quick ritual hotkeys (T meditate, B bow, L release lantern)
    const curBonuses = bonusesRef.current;
    const tDown = input.isKeyPressed('t');
    if (tDown && !hotkeyEdgeRef.current.t) {
      triggerSanctuaryStationAction(st, 'toggle_meditate', curBonuses);
    }
    hotkeyEdgeRef.current.t = tDown;

    const bDown = input.isKeyPressed('b');
    if (bDown && !hotkeyEdgeRef.current.b) {
      triggerSanctuaryStationAction(st, 'bow_salute', curBonuses);
    }
    hotkeyEdgeRef.current.b = bDown;

    const lDown = input.isKeyPressed('l');
    if (lDown && !hotkeyEdgeRef.current.l) {
      const res = triggerSanctuaryStationAction(st, 'release_lantern', curBonuses);
      if (res.ok) {
        AudioManager.getInstance().playCorePickup();
        vfx.spawnShockwave(st.playerX, 0.25, st.playerZ, '#fde047', 4.5, 0.65);
      }
    }
    hotkeyEdgeRef.current.l = lDown;

    const outcome = stepStarlightSanctuary(
      st,
      { moveX, moveY, interactPressed },
      dt,
      camYawRef.current,
      curBonuses
    );

    if (outcome?.ok) {
      if (outcome.bellStruck) {
        AudioManager.getInstance().playSanctuaryBell();
        vfx.spawnShockwave(16, 0.25, -6, '#fbbf24', 11, 0.9);
        vfx.spawnHitImpact(16, 2.2, -6, '#fde047', true);
      } else {
        AudioManager.getInstance().playCorePickup();
        vfx.spawnShockwave(st.playerX, 0.25, st.playerZ, '#fb923c', 4.5, 0.6);
      }
    }

    vfx.update(dt);

    // Persist newly earned merit & lotus count cleanly without drift
    const meritDelta = st.merit - savedMeritRef.current;
    const lotusDelta = st.lotusCount - savedLotusRef.current;
    if (meritDelta > 0 || lotusDelta > 0) {
      savedMeritRef.current = st.merit;
      savedLotusRef.current = st.lotusCount;
      recordGameResult('starlight_sanctuary', {
        creditsEarned: Math.max(0, meritDelta),
        lotusEarned: Math.max(0, lotusDelta),
        score: st.merit,
      });
    }

    // Animate sculpted 3D human protagonist
    playerRig.root.position.x = st.playerX;
    playerRig.root.position.z = st.playerZ;
    playerRig.root.rotation.y = st.playerYaw;
    animateSanctuaryHumanPose(playerRig, st.elapsed, st.playerSpeedNorm, st.playerPose);

    // Animate optional spirit pet floating gently beside shoulder
    if (petRig) {
      const hoverX = st.playerX + Math.cos(st.playerYaw) * 0.95;
      const hoverZ = st.playerZ - Math.sin(st.playerYaw) * 0.95;
      petRig.root.position.set(hoverX, 1.55 + Math.sin(st.elapsed * 2.8) * 0.14, hoverZ);
      petRig.root.rotation.y = st.playerYaw + Math.sin(st.elapsed * 0.9) * 0.25;
      if (petRig.leftArm) petRig.leftArm.rotation.z = Math.sin(st.elapsed * 5.2) * 0.35;
      if (petRig.rightArm) petRig.rightArm.rotation.z = -Math.sin(st.elapsed * 5.2) * 0.35;
    }

    // Animate 6 autonomous 3D human NPC pilgrims
    for (let i = 0; i < st.npcVisitors.length; i++) {
      const npc = st.npcVisitors[i];
      const rig = npcRigs[i];
      if (!rig) continue;
      rig.root.position.x = npc.x;
      rig.root.position.z = npc.z;
      rig.root.rotation.y = npc.facingYaw;
      animateSanctuaryHumanPose(rig, st.elapsed + i * 1.1, npc.speedNorm, npc.pose);
    }

    // Resonance bell swing + expanding shockwave ring
    if (bellMeshRef.current) {
      bellMeshRef.current.rotation.z = Math.sin(st.elapsed * 9.0) * st.bellPulse * 0.24;
    }
    if (bellRingRef.current) {
      const s = st.bellPulse > 0.01 ? 1 + (1 - st.bellPulse) * 9.5 : 0.01;
      bellRingRef.current.scale.setScalar(s);
      bellRingRef.current.visible = st.bellPulse > 0.02;
    }

    // Floating illuminated water lanterns in Hồ Sen Ánh Sao (-14, 0.28, 4)
    const wInst = waterLanternInstRef.current;
    const wHalo = waterLanternHaloInstRef.current;
    if (wInst && wHalo) {
      const auraUnlocked = st.unlockedItems.includes('lotus_lantern_aura');
      const koiUnlocked = st.unlockedItems.includes('starlight_koi_blessing');
      const baseScale = auraUnlocked ? 1.32 : 1.0;
      const haloScale = auraUnlocked || koiUnlocked ? 1.55 : 0.95;
      for (let i = 0; i < WATER_LANTERN_POOL; i++) {
        const wl = st.waterLanterns[i];
        if (!wl) continue;
        const wx = wl.baseX + Math.cos(st.elapsed * 0.42 + wl.phase) * wl.radius;
        const wz = wl.baseZ + Math.sin(st.elapsed * 0.36 + wl.phase) * wl.radius;
        const wy = 0.33 + Math.sin(st.elapsed * 1.9 + wl.phase) * 0.035;
        dummyObj.position.set(wx, wy, wz);
        dummyObj.rotation.set(0, st.elapsed * 0.5 + wl.phase, 0);
        dummyObj.scale.setScalar(baseScale);
        dummyObj.updateMatrix();
        wInst.setMatrixAt(i, dummyObj.matrix);

        dummyObj.position.set(wx, 0.27, wz);
        dummyObj.rotation.set(0, 0, 0);
        dummyObj.scale.setScalar(haloScale * (1 + Math.sin(st.elapsed * 2.4 + wl.phase) * 0.14));
        dummyObj.updateMatrix();
        wHalo.setMatrixAt(i, dummyObj.matrix);
      }
      wInst.instanceMatrix.needsUpdate = true;
      wHalo.instanceMatrix.needsUpdate = true;
    }

    // Floating sky lanterns
    const inst = lanternInstRef.current;
    if (inst) {
      for (let i = 0; i < LANTERN_POOL; i++) {
        const l = st.lanterns[i];
        if (!l || !l.active) {
          dummyObj.scale.setScalar(0.001);
          dummyObj.position.set(0, -10, 0);
        } else {
          dummyObj.position.set(l.x, l.y, l.z);
          dummyObj.rotation.set(0, st.elapsed * 0.6 + i, 0);
          dummyObj.scale.setScalar(1.0);
        }
        dummyObj.updateMatrix();
        inst.setMatrixAt(i, dummyObj.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }

    // Rising incense smoke curls above Chính Điện brazier (0, 1.35, -16.6)
    const smokeInst = smokeInstRef.current;
    if (smokeInst) {
      for (let i = 0; i < SMOKE_POOL; i++) {
        const phase = ((st.elapsed * 0.35 + i / SMOKE_POOL) % 1);
        const y = 1.45 + phase * 4.2;
        const swayX = Math.sin(st.elapsed * 1.4 + i) * (0.18 + phase * 0.45);
        const swayZ = -16.6 + Math.cos(st.elapsed * 1.1 + i * 0.7) * (0.12 + phase * 0.35);
        const scale = (0.35 + phase * 1.15) * (1 - phase * 0.55);
        dummyObj.position.set(swayX, y, swayZ);
        dummyObj.rotation.set(phase * 2, st.elapsed + i, 0);
        dummyObj.scale.setScalar(Math.max(0.01, scale));
        dummyObj.updateMatrix();
        smokeInst.setMatrixAt(i, dummyObj.matrix);
      }
      smokeInst.instanceMatrix.needsUpdate = true;
    }

    // Falling shimmering starlight blossoms around Cây Bồ Đề (-16, -12)
    const petalInst = petalInstRef.current;
    if (petalInst) {
      for (let i = 0; i < PETAL_POOL; i++) {
        const phase = ((st.elapsed * 0.22 + i / PETAL_POOL) % 1);
        const angle = i * 2.3999 + st.elapsed * 0.45;
        const rad = 1.2 + (i % 7) * 0.45 + Math.sin(st.elapsed + i) * 0.35;
        dummyObj.position.set(
          -16 + Math.cos(angle) * rad,
          5.6 - phase * 5.2,
          -12 + Math.sin(angle) * rad
        );
        dummyObj.rotation.set(st.elapsed * 1.8 + i, angle, Math.sin(st.elapsed * 2 + i) * 0.6);
        dummyObj.scale.setScalar(1.0);
        dummyObj.updateMatrix();
        petalInst.setMatrixAt(i, dummyObj.matrix);
      }
      petalInst.instanceMatrix.needsUpdate = true;
    }

    // Smooth 3rd-person over-the-shoulder follow camera
    const camDist = 5.4;
    const horizDist = camDist * Math.cos(camPitchRef.current);
    const vertDist = 1.65 + camDist * Math.sin(camPitchRef.current);
    _camTarget.set(st.playerX, 1.35, st.playerZ);
    _camDesired.set(
      st.playerX + Math.sin(camYawRef.current) * horizDist,
      vertDist,
      st.playerZ + Math.cos(camYawRef.current) * horizDist
    );
    camera.position.lerp(_camDesired, 1 - Math.exp(-9 * dt));
    camera.lookAt(_camTarget);

    throttleRef.current.maybeEmit(performance.now(), () =>
      starlightSanctuaryChannel.publishSnapshot(snapshotStarlightSanctuary(st))
    );
  });

  return (
    <group name="starlight-sanctuary-3d">
      <color attach="background" args={['#040817']} />
      <fog attach="fog" args={['#091128', 36, 118]} />
      <ambientLight intensity={0.68} />
      <hemisphereLight args={['#bae6fd', '#1e1b4b', 0.62]} />
      <directionalLight
        castShadow
        position={[20, 32, 18]}
        intensity={1.65}
        color="#fef3c7"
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
      <directionalLight position={[-18, 14, -20]} intensity={0.5} color="#38bdf8" />

      <CosmicSkyDome zenithHex="#020617" horizonHex="#1e1b4b" nebulaHex="#38bdf8" />
      <SpaceGameStarfield tintHex="#93c5fd" count={1400} />

      {/* Outer Dark Granite Platform & Textured Sacred Courtyard */}
      <mesh position={[0, -0.55, 0]} receiveShadow raycast={NOOP_RAYCAST} material={sceneAssets.outerTerraceMat}>
        <cylinderGeometry args={[33.5, 35.5, 0.6, 64]} />
      </mesh>
      <mesh
        geometry={sceneAssets.plazaGeo}
        material={sceneAssets.plazaMat}
        position={[0, -0.35, 0]}
        receiveShadow
        raycast={NOOP_RAYCAST}
      />

      {/* 16 Carved Marble Perimeter Balustrade Pillars with Golden Lotus Finials */}
      {BALUSTRADE_ANGLES.map((a, idx) => {
        const px = Math.sin(a) * 28.6;
        const pz = Math.cos(a) * 28.6;
        // Leave ceremonial south entrance opening clear behind Cổng Tam Quan
        if (Math.abs(px) < 4.5 && pz > 20) return null;
        return (
          <group key={idx} position={[px, 0, pz]}>
            <mesh position={[0, 0.55, 0]} castShadow receiveShadow material={sceneAssets.marbleMat} raycast={NOOP_RAYCAST}>
              <boxGeometry args={[0.42, 1.1, 0.42]} />
            </mesh>
            <mesh position={[0, 1.22, 0]} castShadow material={sceneAssets.roofGoldMat} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.18, 10, 8]} />
            </mesh>
          </group>
        );
      })}

      {/* 10 Traditional Granite Courtyard Stone Lanterns Flanking Main Axis */}
      {STONE_LANTERN_SPOTS.map(([lx, lz], idx) => (
        <group key={idx} position={[lx, 0, lz]}>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow material={sceneAssets.marbleMat} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.32, 0.44, 0.5, 8]} />
          </mesh>
          <mesh position={[0, 0.85, 0]} castShadow material={sceneAssets.marbleMat} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.14, 0.2, 0.85, 8]} />
          </mesh>
          <mesh position={[0, 1.48, 0]} material={sceneAssets.lanternCoreMat} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[0.34, 0.42, 0.34]} />
          </mesh>
          <mesh position={[0, 1.88, 0]} castShadow material={sceneAssets.roofTileMat} rotation={[0, Math.PI * 0.25, 0]} raycast={NOOP_RAYCAST}>
            <coneGeometry args={[0.56, 0.42, 4]} />
          </mesh>
        </group>
      ))}

      {/* 1. Cổng Tam Quan Tinh Tú (placed behind initial camera frustum at z = 20.5) */}
      <group position={[0, 0, 20.5]}>
        {[-4.4, -2.2, 2.2, 4.4].map((px) => (
          <group key={px} position={[px, 0, 0]}>
            <mesh position={[0, 0.25, 0]} castShadow receiveShadow material={sceneAssets.marbleMat} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.42, 0.52, 0.5, 12]} />
            </mesh>
            <mesh geometry={sceneAssets.pillarGeo} material={sceneAssets.crimsonPillarMat} position={[0, 2.45, 0]} castShadow raycast={NOOP_RAYCAST} />
          </group>
        ))}
        {/* Carved CHÙA ÁNH SAO Gilded Signboard */}
        <mesh material={sceneAssets.plaqueMat} position={[0, 4.35, 0.1]} castShadow raycast={NOOP_RAYCAST}>
          <boxGeometry args={[3.8, 0.92, 0.35]} />
        </mesh>
        {/* Lower Tier Pagoda Eaves */}
        <mesh material={sceneAssets.roofTileMat} position={[0, 5.15, 0]} castShadow raycast={NOOP_RAYCAST}>
          <boxGeometry args={[10.4, 0.45, 2.8]} />
        </mesh>
        <mesh material={sceneAssets.roofGoldMat} position={[0, 5.42, 0]} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[10.6, 0.14, 2.95]} />
        </mesh>
        {/* Upper Tier Crown Roof */}
        <mesh material={sceneAssets.crimsonPillarMat} position={[0, 5.95, 0]} castShadow raycast={NOOP_RAYCAST}>
          <boxGeometry args={[5.2, 0.85, 2.0]} />
        </mesh>
        <mesh material={sceneAssets.upperRoofMat} position={[0, 6.75, 0]} rotation={[0, Math.PI * 0.25, 0]} castShadow raycast={NOOP_RAYCAST}>
          <coneGeometry args={[4.4, 1.35, 4]} />
        </mesh>
        <mesh material={sceneAssets.roofGoldMat} position={[0, 7.55, 0]} raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[0.28, 12, 10]} />
        </mesh>
      </group>

      {/* 2. Chính Điện Hư Không, Tượng Phật Thiền Định & Vạc Hương (z = -18) */}
      <group position={[0, 0, -18]}>
        {/* 3-Step Grand White Marble Plinth & Entry Stairs */}
        <mesh material={sceneAssets.marbleMat} position={[0, 0.2, -2.5]} receiveShadow castShadow raycast={NOOP_RAYCAST}>
          <boxGeometry args={[14.2, 0.4, 10.2]} />
        </mesh>
        <mesh material={sceneAssets.marbleMat} position={[0, 0.55, -2.5]} receiveShadow castShadow raycast={NOOP_RAYCAST}>
          <boxGeometry args={[12.6, 0.35, 8.8]} />
        </mesh>
        {[0, 1, 2].map((step) => (
          <mesh key={step} material={sceneAssets.marbleMat} position={[0, 0.14 + step * 0.22, 2.85 - step * 0.42]} receiveShadow castShadow raycast={NOOP_RAYCAST}>
            <boxGeometry args={[5.2, 0.22, 0.48]} />
          </mesh>
        ))}

        {/* Back Carved Temple Wall Screen */}
        <mesh material={sceneAssets.darkWoodMat} position={[0, 2.85, -6.1]} castShadow receiveShadow raycast={NOOP_RAYCAST}>
          <boxGeometry args={[11.2, 4.3, 0.36]} />
        </mesh>

        {/* 6 Lacquered Crimson Pillars */}
        {[-5.2, -2.6, 2.6, 5.2].map((px) => (
          <mesh key={px} geometry={sceneAssets.pillarGeo} material={sceneAssets.crimsonPillarMat} position={[px, 2.9, 1.2]} castShadow raycast={NOOP_RAYCAST} />
        ))}
        {[-5.2, 5.2].map((px) => (
          <mesh key={`back-${px}`} geometry={sceneAssets.pillarGeo} material={sceneAssets.crimsonPillarMat} position={[px, 2.9, -5.6]} castShadow raycast={NOOP_RAYCAST} />
        ))}

        {/* Two-Tier Upturned Pagoda Roof + Golden Lotus Finial */}
        <mesh material={sceneAssets.roofTileMat} position={[0, 5.55, -2.4]} rotation={[0, Math.PI * 0.25, 0]} castShadow raycast={NOOP_RAYCAST}>
          <coneGeometry args={[9.4, 2.35, 4]} />
        </mesh>
        <mesh material={sceneAssets.upperRoofMat} position={[0, 7.15, -2.4]} rotation={[0, Math.PI * 0.25, 0]} castShadow raycast={NOOP_RAYCAST}>
          <coneGeometry args={[6.1, 1.75, 4]} />
        </mesh>
        <mesh material={sceneAssets.roofGoldMat} position={[0, 8.2, -2.4]} raycast={NOOP_RAYCAST}>
          <octahedronGeometry args={[0.42, 0]} />
        </mesh>

        {/* Hanging Glowing Silk Lanterns under Temple Eaves */}
        {[-3.8, 3.8].map((hx) => (
          <mesh key={hx} position={[hx, 4.35, 1.55]} material={sceneAssets.lanternCoreMat} raycast={NOOP_RAYCAST}>
            <capsuleGeometry args={[0.18, 0.24, 6, 8]} />
          </mesh>
        ))}

        {/* Sculpted Golden Meditative Buddha Statue on Multi-Petal Lotus Throne */}
        <group position={[0, 0.72, -3.4]}>
          <mesh material={sceneAssets.bronzeMat} position={[0, 0.42, 0]} castShadow receiveShadow raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[1.38, 1.65, 0.84, 8]} />
          </mesh>
          <mesh material={sceneAssets.roofGoldMat} position={[0, 0.94, 0]} castShadow raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[1.25, 1.05, 0.26, 16]} />
          </mesh>
          {STATUE_LOTUS_ANGLES.map((a, i) => (
            <mesh
              key={i}
              material={sceneAssets.buddhaGoldMat}
              position={[Math.sin(a) * 1.1, 1.0, Math.cos(a) * 1.1]}
              rotation={[Math.cos(a) * 0.45, 0, -Math.sin(a) * 0.45]}
              scale={[0.55, 0.35, 1.15]}
              raycast={NOOP_RAYCAST}
            >
              <sphereGeometry args={[0.24, 8, 6]} />
            </mesh>
          ))}
          {/* Crossed Seated Knees + Draped Torso + Sculpted Head + Ushnisha */}
          <mesh material={sceneAssets.buddhaGoldMat} position={[0, 1.24, 0.14]} scale={[1.3, 0.52, 0.92]} castShadow raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.72, 16, 12]} />
          </mesh>
          <mesh geometry={sceneAssets.buddhaTorsoGeo} material={sceneAssets.buddhaGoldMat} position={[0, 1.24, 0]} castShadow raycast={NOOP_RAYCAST} />
          <mesh material={sceneAssets.buddhaGoldMat} position={[0, 2.78, 0.04]} castShadow raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.36, 16, 14]} />
          </mesh>
          <mesh material={sceneAssets.buddhaGoldMat} position={[0, 3.16, 0.02]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.16, 10, 8]} />
          </mesh>
          {/* Glowing Golden Mandala Halo Behind Statue */}
          <mesh material={sceneAssets.haloGlowMat} position={[0, 2.55, -0.42]} raycast={NOOP_RAYCAST}>
            <torusGeometry args={[1.55, 0.08, 8, 40]} />
          </mesh>
          <mesh material={sceneAssets.haloGlowMat} position={[0, 2.55, -0.45]} raycast={NOOP_RAYCAST}>
            <ringGeometry args={[1.05, 1.22, 36]} />
          </mesh>
        </group>

        {/* Ornate Bronze Tripod Incense Brazier (Lư Hương) */}
        <group position={[0, 0, 1.4]}>
          <mesh material={sceneAssets.bronzeMat} position={[0, 0.35, 0]} castShadow receiveShadow raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.55, 0.72, 0.7, 12]} />
          </mesh>
          <mesh material={sceneAssets.bronzeMat} position={[0, 0.92, 0]} castShadow raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.78, 0.56, 0.65, 16]} />
          </mesh>
          <mesh material={sceneAssets.emberMat} position={[0, 1.28, 0]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.42, 12, 10]} />
          </mesh>
        </group>
      </group>

      {/* 3. Hồ Sen Ánh Sao (-14, 4) with Shimmering Water, 12 Lily Pads & 7 Blooming Multi-Petal Lotuses */}
      <group position={[-14, 0, 4]}>
        <mesh material={sceneAssets.marbleMat} position={[0, 0.12, 0]} receiveShadow castShadow raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[5.55, 5.9, 0.24, 40]} />
        </mesh>
        <mesh material={sceneAssets.waterMat} position={[0, 0.19, 0]} receiveShadow raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[4.95, 4.95, 0.12, 40]} />
        </mesh>
        {/* Red-Lacquered Decorative Pond Footbridge Accent */}
        <mesh material={sceneAssets.crimsonPillarMat} position={[3.9, 0.36, 0]} castShadow receiveShadow raycast={NOOP_RAYCAST}>
          <boxGeometry args={[2.5, 0.14, 1.45]} />
        </mesh>
        {LILY_PAD_SPOTS.map(([px, pz, scale], idx) => (
          <mesh
            key={`pad-${idx}`}
            material={sceneAssets.lilyPadMat}
            position={[px, 0.26, pz]}
            scale={[scale, 1, scale]}
            receiveShadow
            raycast={NOOP_RAYCAST}
          >
            <cylinderGeometry args={[0.55, 0.55, 0.03, 14, 1, false, 0, Math.PI * 1.82]} />
          </mesh>
        ))}
        {LOTUS_CLUSTER_SPOTS.map(([lx, lz, sc], idx) => (
          <group key={`lotus-${idx}`} position={[lx, 0.32, lz]} scale={[sc, sc, sc]}>
            {Array.from({ length: 7 }, (_, p) => {
              const a = (p / 7) * Math.PI * 2;
              return (
                <mesh
                  key={p}
                  geometry={sceneAssets.petalGeo}
                  material={sceneAssets.lotusPetalMat}
                  position={[Math.sin(a) * 0.24, 0.05, Math.cos(a) * 0.24]}
                  rotation={[-0.45, a, 0]}
                  scale={[0.62, 0.28, 1.55]}
                  raycast={NOOP_RAYCAST}
                />
              );
            })}
            <mesh material={sceneAssets.lanternCoreMat} position={[0, 0.12, 0]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.12, 8, 8]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 4. Lầu Chuông Cộng Hưởng (16, -6) */}
      <group position={[16, 0, -6]}>
        <mesh material={sceneAssets.marbleMat} position={[0, 0.2, 0]} receiveShadow castShadow raycast={NOOP_RAYCAST}>
          <boxGeometry args={[5.4, 0.4, 5.4]} />
        </mesh>
        {[-2.1, 2.1].flatMap((x) =>
          [-2.1, 2.1].map((z) => (
            <mesh key={`${x}-${z}`} geometry={sceneAssets.smallPillarGeo} material={sceneAssets.crimsonPillarMat} position={[x, 2.0, z]} castShadow raycast={NOOP_RAYCAST} />
          ))
        )}
        <mesh material={sceneAssets.roofTileMat} position={[0, 4.1, 0]} rotation={[0, Math.PI * 0.25, 0]} castShadow raycast={NOOP_RAYCAST}>
          <coneGeometry args={[4.4, 1.65, 4]} />
        </mesh>
        <mesh material={sceneAssets.upperRoofMat} position={[0, 5.15, 0]} rotation={[0, Math.PI * 0.25, 0]} castShadow raycast={NOOP_RAYCAST}>
          <coneGeometry args={[2.8, 1.15, 4]} />
        </mesh>
        <group ref={bellMeshRef} position={[0, 2.35, 0]}>
          <mesh material={sceneAssets.bronzeMat} castShadow raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.56, 0.94, 1.5, 20]} />
          </mesh>
          <mesh material={sceneAssets.roofGoldMat} position={[0, -0.35, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
            <torusGeometry args={[0.82, 0.06, 6, 24]} />
          </mesh>
        </group>
        <mesh ref={bellRingRef} material={sceneAssets.beaconRingMat} position={[0, 1.4, 0]} rotation={[Math.PI * 0.5, 0, 0]} raycast={NOOP_RAYCAST}>
          <torusGeometry args={[1.0, 0.09, 8, 40]} />
        </mesh>
      </group>

      {/* 5. Cây Bồ Đề Tinh Vân (-16, -12) with Branched Trunk, 12 Foliage Crowns & Prayer Cushion */}
      <group position={[-16, 0, -12]}>
        <mesh material={sceneAssets.darkWoodMat} position={[0, 1.9, 0]} castShadow receiveShadow raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[0.42, 0.96, 3.8, 14]} />
        </mesh>
        {[0, 1.4, 2.8, 4.2, 5.5].map((a, idx) => (
          <mesh
            key={idx}
            material={sceneAssets.darkWoodMat}
            position={[Math.cos(a) * 0.85, 3.45, Math.sin(a) * 0.85]}
            rotation={[Math.sin(a) * 0.65, 0, -Math.cos(a) * 0.65]}
            castShadow
            raycast={NOOP_RAYCAST}
          >
            <cylinderGeometry args={[0.14, 0.28, 2.1, 8]} />
          </mesh>
        ))}
        {BODHI_FOLIAGE_CLUSTERS.map(([fx, fy, fz, rad, mIdx], idx) => (
          <mesh
            key={idx}
            position={[fx, fy, fz]}
            castShadow
            material={
              mIdx === 0
                ? sceneAssets.foliageJadeMat
                : mIdx === 1
                ? sceneAssets.foliageSkyMat
                : sceneAssets.foliageGoldMat
            }
            raycast={NOOP_RAYCAST}
          >
            <dodecahedronGeometry args={[rad, 1]} />
          </mesh>
        ))}
        <mesh material={sceneAssets.marbleMat} position={[0, 0.22, 2.3]} receiveShadow castShadow raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[1.15, 1.25, 0.44, 18]} />
        </mesh>
      </group>

      {/* 6. Đình Xin Xăm & Thả Đăng (14, 10) */}
      <group position={[14, 0, 10]}>
        <mesh material={sceneAssets.marbleMat} position={[0, 0.18, 0]} receiveShadow castShadow raycast={NOOP_RAYCAST}>
          <boxGeometry args={[4.8, 0.36, 4.8]} />
        </mesh>
        {[-1.8, 1.8].flatMap((x) =>
          [-1.8, 1.8].map((z) => (
            <mesh key={`${x}-${z}`} geometry={sceneAssets.smallPillarGeo} material={sceneAssets.crimsonPillarMat} position={[x, 1.98, z]} castShadow raycast={NOOP_RAYCAST} />
          ))
        )}
        <mesh material={sceneAssets.roofTileMat} position={[0, 4.15, 0]} rotation={[0, Math.PI * 0.25, 0]} castShadow raycast={NOOP_RAYCAST}>
          <coneGeometry args={[3.9, 1.55, 4]} />
        </mesh>
        <mesh material={sceneAssets.bronzeMat} position={[0, 0.85, 0]} castShadow raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[0.52, 0.62, 0.95, 14]} />
        </mesh>
        <mesh material={sceneAssets.emberMat} position={[0, 1.42, 0]} raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[0.28, 0.28, 0.45, 12]} />
        </mesh>
      </group>

      {/* Zone ground ring beacons */}
      {SANCTUARY_ZONES.map((z) => (
        <mesh
          key={z.id}
          geometry={sceneAssets.ringMarkerGeo}
          material={sceneAssets.beaconRingMat}
          position={[z.x, 0.08, z.z]}
          rotation={[Math.PI * 0.5, 0, 0]}
          raycast={NOOP_RAYCAST}
        />
      ))}

      {/* Sculpted Realistic 3D Human Player + Optional Companion Pet + 6 Autonomous 3D NPCs */}
      <primitive object={playerRig.root} />
      {petRig && <primitive object={petRig.root} />}
      {npcRigs.map((rig, idx) => (
        <primitive key={idx} object={rig.root} />
      ))}

      {/* Pooled Ritual VFX, Sky Lanterns, Rising Incense Smoke & Falling Bodhi Blossoms */}
      <primitive object={vfx.group} />
      <instancedMesh
        ref={lanternInstRef}
        args={[sceneAssets.lanternGeo, sceneAssets.lanternMat, LANTERN_POOL]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={waterLanternInstRef}
        args={[sceneAssets.waterLanternGeo, sceneAssets.waterLanternMat, WATER_LANTERN_POOL]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={waterLanternHaloInstRef}
        args={[sceneAssets.waterLanternHaloGeo, sceneAssets.waterLanternHaloMat, WATER_LANTERN_POOL]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={smokeInstRef}
        args={[sceneAssets.smokeGeo, sceneAssets.smokeMat, SMOKE_POOL]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={petalInstRef}
        args={[sceneAssets.petalParticleGeo, sceneAssets.petalParticleMat, PETAL_POOL]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};

export default StarlightSanctuaryScene;
