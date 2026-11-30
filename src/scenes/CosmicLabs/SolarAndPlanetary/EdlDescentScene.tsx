import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AssetManager } from '@/engine/assets/AssetManager';
import { disposeObjectTree, NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { createHudThrottle } from '@/engine/performance/hudThrottle';
import {
  EDL_SCENARIOS,
  createEdlState,
  edlChannel,
  snapshotEdlState,
  stepEdlInPlace,
  type EdlControlInput,
  type EdlScenarioId,
  type EdlSimulationState,
} from '@/simulation/cosmic/EdlDescentPhysics';
import { useAppStore } from '@/stores/useAppStore';

export interface EdlDescentSceneProps {
  scenarioId?: EdlScenarioId;
}

const WORLD_SCALE = 0.34;
const PLUME_PARTICLES = 64;

function altitudeToSceneY(altM: number): number {
  if (altM <= 30) {
    return altM * 0.32;
  }
  if (altM <= 2000) {
    return 9.6 + Math.pow((altM - 30) / 1970, 0.55) * 14.0;
  }
  return 23.6 + Math.log10(altM / 2000) * 6.0;
}

function terrainHeight(scenarioId: EdlScenarioId, xM: number, zM: number): number {
  const distCenter = Math.hypot(xM, zM);
  const lzFlat = Math.min(1, Math.max(0, (distCenter - 10) / 12));
  const wave =
    Math.sin(xM * 0.14) * Math.cos(zM * 0.13) * 1.15 +
    Math.sin(xM * 0.31 + zM * 0.27) * 0.45;
  const amp = scenarioId === 'titan_huygens_chute' ? 0.65 : 1.0;
  return wave * amp * lzFlat;
}

/**
 * Lazy-loaded 3D Planetary EDL & Lunar Descent Lab:
 * - Procedural Lunar Regolith / Mars Jezero / Titan Hydrocarbon Shoreline terrain
 * - TRN hazard crater/boulder rings + redesignatable Safe LZ beacon
 * - Apollo/Artemis LM, Mars Aeroshell+Chute+Skycrane+20m Bridle+Rover, Titan Huygens Probe
 * - Zero dynamic point/spot lights, NOOP_RAYCAST, disposeObjectTree, <= 15Hz HUD throttle
 */
export const EdlDescentScene: React.FC<EdlDescentSceneProps> = ({ scenarioId: propScenarioId }) => {
  const storeScenarioId = useAppStore(
    (s) => (s as unknown as { edlMissionId?: EdlScenarioId }).edlMissionId
  );

  const stateRef = useRef<EdlSimulationState>(
    createEdlState(propScenarioId ?? storeScenarioId ?? 'apollo_artemis_lunar', 'autopilot')
  );
  const throttleRef = useRef(createHudThrottle(67));
  const keysRef = useRef<{ w: boolean; a: boolean; s: boolean; d: boolean; space: boolean }>({
    w: false,
    a: false,
    s: false,
    d: false,
    space: false,
  });
  const manualThrottleRef = useRef(30);
  const lastOutcomeRef = useRef(stateRef.current.outcome);
  const lastPhaseRef = useRef(stateRef.current.phase);

  const rootRef = useRef<THREE.Group>(null);
  const craftGroupRef = useRef<THREE.Group>(null);
  const apolloGroupRef = useRef<THREE.Group>(null);
  const marsStageGroupRef = useRef<THREE.Group>(null);
  const marsAeroshellRef = useRef<THREE.Mesh>(null);
  const marsRoverRef = useRef<THREE.Group>(null);
  const marsBridleRef = useRef<THREE.Mesh>(null);
  const titanGroupRef = useRef<THREE.Group>(null);
  const chuteGroupRef = useRef<THREE.Group>(null);
  const plasmaSheathRef = useRef<THREE.Mesh>(null);
  const plumeGroupRef = useRef<THREE.Group>(null);
  const plumeInstRef = useRef<THREE.InstancedMesh>(null);
  const lzBeaconRef = useRef<THREE.Group>(null);
  const targetReticleRef = useRef<THREE.Mesh>(null);
  const hazardInstRef = useRef<THREE.InstancedMesh>(null);
  const boulderInstRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const scratchColor = useMemo(() => new THREE.Color(), []);
  const inputScratch = useMemo<EdlControlInput>(
    () => ({ throttlePct: 30, lateralX: 0, lateralZ: 0, rcsBurst: false }),
    []
  );

  // Load shared planetary textures via AssetManager
  const surfaceTextures = useMemo(() => {
    const assets = AssetManager.getInstance();
    return {
      moon: assets.loadTexture('moon'),
      mars: assets.loadTexture('mars'),
      titan: assets.getProceduralPlanetTexture('titan', '#b45309'),
    };
  }, []);

  // Build reusable scene geometries & materials (disposed on unmount via disposeObjectTree)
  const gpu = useMemo(() => {
    const terrainGeo = new THREE.PlaneGeometry(52, 52, 72, 72);
    terrainGeo.rotateX(-Math.PI / 2);

    const terrainMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      map: surfaceTextures.moon,
      roughness: 0.92,
      metalness: 0.04,
      vertexColors: true,
    });

    const hazardGeo = new THREE.RingGeometry(0.75, 1.0, 28);
    hazardGeo.rotateX(-Math.PI / 2);
    const hazardMat = new THREE.MeshBasicMaterial({
      color: '#f43f5e',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const boulderGeo = new THREE.DodecahedronGeometry(0.55, 0);
    const boulderMat = new THREE.MeshStandardMaterial({
      color: '#64748b',
      roughness: 0.9,
      metalness: 0.08,
    });

    const lzRingGeo = new THREE.RingGeometry(2.6, 3.05, 48);
    lzRingGeo.rotateX(-Math.PI / 2);
    const lzRingMat = new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const reticleGeo = new THREE.RingGeometry(1.1, 1.45, 32);
    reticleGeo.rotateX(-Math.PI / 2);
    const reticleMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Vehicle materials (keep emissive luminance well below 0.78)
    const goldFoilMat = new THREE.MeshStandardMaterial({
      color: '#d97706',
      roughness: 0.28,
      metalness: 0.82,
    });
    const hullAlloyMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.42,
      metalness: 0.55,
    });
    const darkCarbonMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.55,
      metalness: 0.45,
    });
    const copperAccentMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#92400e',
      emissiveIntensity: 0.35,
      roughness: 0.38,
      metalness: 0.6,
    });
    const chuteMat = new THREE.MeshStandardMaterial({
      color: '#f97316',
      roughness: 0.75,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const bridleMat = new THREE.MeshBasicMaterial({
      color: '#cbd5e1',
    });
    const plumeMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const plasmaMat = new THREE.MeshBasicMaterial({
      color: '#fb7185',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const hazeDomeGeo = new THREE.SphereGeometry(48, 28, 18);
    const hazeDomeMat = new THREE.MeshBasicMaterial({
      color: '#9a3412',
      transparent: true,
      opacity: 0.16,
      side: THREE.BackSide,
      depthWrite: false,
    });

    const plumeParticleGeo = new THREE.IcosahedronGeometry(0.16, 0);
    const plumeParticleMat = new THREE.MeshBasicMaterial({
      color: '#fde68a',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });

    return {
      terrainGeo,
      terrainMat,
      hazardGeo,
      hazardMat,
      boulderGeo,
      boulderMat,
      lzRingGeo,
      lzRingMat,
      reticleGeo,
      reticleMat,
      goldFoilMat,
      hullAlloyMat,
      darkCarbonMat,
      copperAccentMat,
      chuteMat,
      bridleMat,
      plumeMat,
      plasmaMat,
      hazeDomeGeo,
      hazeDomeMat,
      plumeParticleGeo,
      plumeParticleMat,
    };
  }, [surfaceTextures]);

  // Synchronize terrain displacement, vertex colors & hazards for a scenario
  const applyScenarioVisuals = useCallback(
    (scenarioId: EdlScenarioId) => {
      const meta = EDL_SCENARIOS[scenarioId];
      const posAttr = gpu.terrainGeo.getAttribute('position') as THREE.BufferAttribute;
      let colorAttr = gpu.terrainGeo.getAttribute('color') as THREE.BufferAttribute | undefined;
      if (!colorAttr) {
        colorAttr = new THREE.BufferAttribute(new Float32Array(posAttr.count * 3), 3);
        gpu.terrainGeo.setAttribute('color', colorAttr);
      }

      const baseCol =
        scenarioId === 'apollo_artemis_lunar'
          ? scratchColor.set('#94a3b8')
          : scenarioId === 'mars_skycrane_edl'
            ? scratchColor.set('#b45309')
            : scratchColor.set('#92400e');

      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        const xM = vx / WORLD_SCALE;
        const zM = vz / WORLD_SCALE;
        let y = terrainHeight(scenarioId, xM, zM) * WORLD_SCALE;

        // Carve crater depressions at hazard sites
        for (let hIdx = 0; hIdx < meta.hazards.length; hIdx++) {
          const hz = meta.hazards[hIdx];
          if (hz.kind === 'crater') {
            const d = Math.hypot(xM - hz.xM, zM - hz.zM);
            if (d < hz.radiusM) {
              const norm = d / hz.radiusM;
              y -= (1 - norm * norm) * 0.95;
            }
          }
        }

        posAttr.setY(i, y);
        const shade = 0.72 + Math.max(-0.25, Math.min(0.28, y * 0.25));
        colorAttr.setXYZ(i, baseCol.r * shade, baseCol.g * shade, baseCol.b * shade);
      }
      posAttr.needsUpdate = true;
      colorAttr.needsUpdate = true;
      gpu.terrainGeo.computeVertexNormals();

      gpu.terrainMat.map =
        scenarioId === 'apollo_artemis_lunar'
          ? surfaceTextures.moon
          : scenarioId === 'mars_skycrane_edl'
            ? surfaceTextures.mars
            : surfaceTextures.titan;
      gpu.terrainMat.needsUpdate = true;
      gpu.hazeDomeMat.opacity =
        scenarioId === 'titan_huygens_chute' ? 0.26 : scenarioId === 'mars_skycrane_edl' ? 0.1 : 0.0;

      // Update TRN hazard markers & surface boulders
      const hMesh = hazardInstRef.current;
      const bMesh = boulderInstRef.current;
      let bIdx = 0;
      for (let i = 0; i < 6; i++) {
        const hz = meta.hazards[i];
        if (hMesh) {
          if (hz) {
            dummy.position.set(hz.xM * WORLD_SCALE, 0.08, hz.zM * WORLD_SCALE);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(hz.radiusM * WORLD_SCALE);
          } else {
            dummy.position.set(0, -100, 0);
            dummy.scale.setScalar(0.001);
          }
          dummy.updateMatrix();
          hMesh.setMatrixAt(i, dummy.matrix);
        }
        if (bMesh && hz && hz.kind !== 'crater') {
          dummy.position.set(hz.xM * WORLD_SCALE, 0.35, hz.zM * WORLD_SCALE);
          dummy.rotation.set(0, i * 0.8, 0);
          dummy.scale.set(hz.radiusM * 0.24, hz.radiusM * 0.18, hz.radiusM * 0.24);
          dummy.updateMatrix();
          bMesh.setMatrixAt(bIdx++, dummy.matrix);
        }
      }
      if (hMesh) hMesh.instanceMatrix.needsUpdate = true;
      if (bMesh) {
        for (; bIdx < 6; bIdx++) {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.001);
          dummy.updateMatrix();
          bMesh.setMatrixAt(bIdx, dummy.matrix);
        }
        bMesh.instanceMatrix.needsUpdate = true;
      }
    },
    [dummy, gpu, scratchColor, surfaceTextures]
  );

  // Switch scenario cleanly when prop or store changes
  useEffect(() => {
    const nextId = propScenarioId ?? storeScenarioId;
    if (nextId && nextId !== stateRef.current.scenarioId) {
      stateRef.current = createEdlState(nextId, stateRef.current.controlMode);
      manualThrottleRef.current = stateRef.current.throttlePct;
      lastOutcomeRef.current = stateRef.current.outcome;
      lastPhaseRef.current = stateRef.current.phase;
      applyScenarioVisuals(nextId);
      throttleRef.current.forceEmit(performance.now(), () => {
        edlChannel.publishSnapshot(snapshotEdlState(stateRef.current));
      });
    }
  }, [propScenarioId, storeScenarioId, applyScenarioVisuals]);

  // Initial visuals, command subscription, keyboard listeners & GPU disposal
  useEffect(() => {
    applyScenarioVisuals(stateRef.current.scenarioId);
    throttleRef.current.forceEmit(performance.now(), () => {
      edlChannel.publishSnapshot(snapshotEdlState(stateRef.current));
    });

    const unsubCmd = edlChannel.subscribeCommand((cmd) => {
      if (cmd.type === 'set_scenario') {
        stateRef.current = createEdlState(cmd.scenarioId, stateRef.current.controlMode);
        manualThrottleRef.current = stateRef.current.throttlePct;
        applyScenarioVisuals(cmd.scenarioId);
      } else if (cmd.type === 'set_mode') {
        stateRef.current.controlMode = cmd.mode;
      } else if (cmd.type === 'set_throttle') {
        manualThrottleRef.current = Math.min(100, Math.max(10, cmd.throttlePct));
        stateRef.current.throttlePct = manualThrottleRef.current;
      } else if (cmd.type === 'nudge_lz') {
        stepEdlInPlace(stateRef.current, 0.001, {
          targetLzDeltaX: cmd.dx,
          targetLzDeltaZ: cmd.dz,
        });
      } else if (cmd.type === 'rcs_burst') {
        stepEdlInPlace(stateRef.current, 0.05, {
          throttlePct: manualThrottleRef.current,
          lateralX: edlChannel.touchMove.x,
          lateralZ: edlChannel.touchMove.y,
          rcsBurst: true,
        });
      } else if (cmd.type === 'reset') {
        stateRef.current = createEdlState(
          stateRef.current.scenarioId,
          stateRef.current.controlMode
        );
        manualThrottleRef.current = stateRef.current.throttlePct;
      }

      lastOutcomeRef.current = stateRef.current.outcome;
      lastPhaseRef.current = stateRef.current.phase;
      throttleRef.current.forceEmit(performance.now(), () => {
        edlChannel.publishSnapshot(snapshotEdlState(stateRef.current));
      });
    });

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') keysRef.current.w = true;
      if (k === 's' || e.key === 'ArrowDown') keysRef.current.s = true;
      if (k === 'a' || e.key === 'ArrowLeft') keysRef.current.a = true;
      if (k === 'd' || e.key === 'ArrowRight') keysRef.current.d = true;
      if (e.code === 'Space') keysRef.current.space = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') keysRef.current.w = false;
      if (k === 's' || e.key === 'ArrowDown') keysRef.current.s = false;
      if (k === 'a' || e.key === 'ArrowLeft') keysRef.current.a = false;
      if (k === 'd' || e.key === 'ArrowRight') keysRef.current.d = false;
      if (e.code === 'Space') keysRef.current.space = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const rootNode = rootRef.current;
    return () => {
      unsubCmd();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (rootNode) disposeObjectTree(rootNode);
      gpu.terrainGeo.dispose();
      gpu.terrainMat.dispose();
      gpu.hazardGeo.dispose();
      gpu.hazardMat.dispose();
      gpu.boulderGeo.dispose();
      gpu.boulderMat.dispose();
      gpu.lzRingGeo.dispose();
      gpu.lzRingMat.dispose();
      gpu.reticleGeo.dispose();
      gpu.reticleMat.dispose();
      gpu.goldFoilMat.dispose();
      gpu.hullAlloyMat.dispose();
      gpu.darkCarbonMat.dispose();
      gpu.copperAccentMat.dispose();
      gpu.chuteMat.dispose();
      gpu.bridleMat.dispose();
      gpu.plumeMat.dispose();
      gpu.plasmaMat.dispose();
      gpu.hazeDomeGeo.dispose();
      gpu.hazeDomeMat.dispose();
      gpu.plumeParticleGeo.dispose();
      gpu.plumeParticleMat.dispose();
    };
  }, [gpu, applyScenarioVisuals]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta);
    const state = stateRef.current;

    const keyX = (keysRef.current.d ? 1 : 0) - (keysRef.current.a ? 1 : 0);
    const keyZ = (keysRef.current.s ? 1 : 0) - (keysRef.current.w ? 1 : 0);
    inputScratch.throttlePct = manualThrottleRef.current;
    inputScratch.lateralX = Math.max(-1, Math.min(1, keyX + edlChannel.touchMove.x));
    inputScratch.lateralZ = Math.max(-1, Math.min(1, keyZ + edlChannel.touchMove.y));
    inputScratch.rcsBurst = keysRef.current.space;

    stepEdlInPlace(state, dt, inputScratch);

    // Update target LZ reticle
    if (targetReticleRef.current) {
      targetReticleRef.current.position.set(
        state.targetLzXM * WORLD_SCALE,
        0.1,
        state.targetLzZM * WORLD_SCALE
      );
    }

    const elapsed = clock.getElapsedTime();
    if (lzBeaconRef.current) {
      lzBeaconRef.current.rotation.y = elapsed * 0.45;
    }

    // Position 3D craft assembly
    const craftX = Math.max(-22, Math.min(22, state.posXM * WORLD_SCALE));
    const craftZ = Math.max(-22, Math.min(22, state.posZM * WORLD_SCALE));
    const baseY = altitudeToSceneY(state.altM);

    const isApollo = state.scenarioId === 'apollo_artemis_lunar';
    const isMars = state.scenarioId === 'mars_skycrane_edl';
    const isTitan = state.scenarioId === 'titan_huygens_chute';

    if (apolloGroupRef.current) apolloGroupRef.current.visible = isApollo;
    if (marsStageGroupRef.current) marsStageGroupRef.current.visible = isMars;
    if (marsRoverRef.current) {
      marsRoverRef.current.visible =
        isMars && (state.phase === 'skycrane_bridle' || state.phase === 'flyaway');
    }
    if (titanGroupRef.current) titanGroupRef.current.visible = isTitan;

    if (craftGroupRef.current) {
      const flyOffset = isMars && state.phase === 'flyaway' ? state.flyawayOffsetM * 0.32 : 0;
      const bridleLift = isMars && state.bridleDeployed && !state.bridleReleased
        ? state.bridleLengthM * 0.32
        : 0;
      craftGroupRef.current.position.set(craftX, baseY + bridleLift + flyOffset, craftZ);

      // Gentle attitude tilt from lateral velocity
      const tiltZ = Math.max(-0.22, Math.min(0.22, -state.vxMs * 0.025));
      const tiltX = Math.max(-0.22, Math.min(0.22, state.vzMs * 0.025));
      craftGroupRef.current.rotation.set(tiltX, 0, tiltZ);
    }

    if (marsRoverRef.current && isMars) {
      marsRoverRef.current.position.set(craftX, baseY + 0.38, craftZ);
    }

    if (marsBridleRef.current) {
      const showBridle = isMars && state.bridleDeployed && !state.bridleReleased && state.bridleLengthM > 0.2;
      marsBridleRef.current.visible = showBridle;
      if (showBridle) {
        const len = state.bridleLengthM * 0.32;
        marsBridleRef.current.position.set(craftX, baseY + 0.38 + len * 0.5, craftZ);
        marsBridleRef.current.scale.set(1, len, 1);
      }
    }

    if (marsAeroshellRef.current) {
      marsAeroshellRef.current.visible =
        isMars && (state.phase === 'entry_interface' || state.phase === 'supersonic_chute');
    }

    if (chuteGroupRef.current) {
      chuteGroupRef.current.visible = state.chuteDeployed;
      chuteGroupRef.current.rotation.z = Math.sin(elapsed * 1.9) * 0.08;
    }

    if (plasmaSheathRef.current) {
      const plasmaActive = state.phase === 'entry_interface' && state.mach > 4;
      plasmaSheathRef.current.visible = plasmaActive;
      if (plasmaActive) {
        gpu.plasmaMat.opacity = 0.42 + Math.sin(elapsed * 24) * 0.14;
      }
    }

    // Engine thrust plume & dust scatter
    const firing =
      state.outcome === 'descending' &&
      state.fuelKg > 0 &&
      (isApollo || (isMars && (state.phase === 'trn_divert' || state.phase === 'skycrane_bridle')));
    const flyawayFiring = isMars && state.phase === 'flyaway' && state.flyawayOffsetM < 75;
    const thrustNorm = flyawayFiring ? 0.9 : firing ? state.throttlePct / 100 : 0;

    if (plumeGroupRef.current) {
      plumeGroupRef.current.visible = thrustNorm > 0.05;
      plumeGroupRef.current.scale.set(
        0.65 + thrustNorm * 0.55,
        0.4 + thrustNorm * 1.3 + Math.sin(elapsed * 40) * 0.12,
        0.65 + thrustNorm * 0.55
      );
    }

    // Update plume/regolith dust particles when close to ground
    const dustMesh = plumeInstRef.current;
    if (dustMesh) {
      const groundDist = baseY;
      const showDust = thrustNorm > 0.05 && groundDist < 9.5;
      for (let i = 0; i < PLUME_PARTICLES; i++) {
        if (!showDust) {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.001);
        } else {
          const ang = (i / PLUME_PARTICLES) * Math.PI * 2 + elapsed * 1.4;
          const phase = ((elapsed * 1.8 + i * 0.17) % 1);
          const rad = 0.6 + phase * (4.5 * thrustNorm);
          dummy.position.set(
            craftX + Math.cos(ang) * rad,
            0.12 + Math.sin(phase * Math.PI) * 0.65,
            craftZ + Math.sin(ang) * rad
          );
          dummy.scale.setScalar((1 - phase * 0.6) * (0.4 + thrustNorm * 0.6));
        }
        dummy.updateMatrix();
        dustMesh.setMatrixAt(i, dummy.matrix);
      }
      dustMesh.instanceMatrix.needsUpdate = true;
    }

    // Throttled <= 15 Hz HUD updates; discrete outcome/phase changes emit immediately
    const nowMs = performance.now();
    if (state.outcome !== lastOutcomeRef.current || state.phase !== lastPhaseRef.current) {
      lastOutcomeRef.current = state.outcome;
      lastPhaseRef.current = state.phase;
      throttleRef.current.forceEmit(nowMs, () => {
        edlChannel.publishSnapshot(snapshotEdlState(state));
      });
    } else {
      throttleRef.current.maybeEmit(nowMs, () => {
        edlChannel.publishSnapshot(snapshotEdlState(state));
      });
    }
  });

  return (
    <group ref={rootRef} name="edl-descent-scene">
      {/* Static hemisphere/directional lighting only (0 dynamic point/spot lights) */}
      <ambientLight intensity={0.45} />
      <hemisphereLight args={['#cbd5e1', '#1e293b', 0.55]} />
      <directionalLight position={[18, 28, 16]} intensity={1.25} color="#fff7ed" />

      {/* Atmospheric sky haze dome for Mars & Titan */}
      <mesh geometry={gpu.hazeDomeGeo} material={gpu.hazeDomeMat} raycast={NOOP_RAYCAST} />

      {/* Procedural displaced planetary LZ terrain */}
      <mesh
        geometry={gpu.terrainGeo}
        material={gpu.terrainMat}
        receiveShadow
        raycast={NOOP_RAYCAST}
      />

      {/* Safe LZ Beacon + Target Redesignation Reticle */}
      <group ref={lzBeaconRef} position={[0, 0.12, 0]}>
        <mesh geometry={gpu.lzRingGeo} material={gpu.lzRingMat} raycast={NOOP_RAYCAST} />
      </group>
      <mesh
        ref={targetReticleRef}
        geometry={gpu.reticleGeo}
        material={gpu.reticleMat}
        position={[0, 0.1, 0]}
        raycast={NOOP_RAYCAST}
      />

      {/* TRN Hazard Crater & Boulder Markers */}
      <instancedMesh
        ref={hazardInstRef}
        args={[gpu.hazardGeo, gpu.hazardMat, 6]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />

      {/* Instanced surface boulders around LZ */}
      <instancedMesh
        ref={boulderInstRef}
        args={[gpu.boulderGeo, gpu.boulderMat, 6]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />

      {/* Descending Spacecraft Group */}
      <group ref={craftGroupRef} position={[0, 12, 0]}>
        {/* 1. Apollo / Artemis Lunar Module */}
        <group ref={apolloGroupRef}>
          {/* Octagonal Kapton-foil Descent Stage */}
          <mesh material={gpu.goldFoilMat} position={[0, 0.75, 0]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.92, 0.92, 0.75, 8]} />
          </mesh>
          {/* Ascent Cabin */}
          <mesh material={gpu.hullAlloyMat} position={[0, 1.5, 0]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.72, 0.8, 0.72, 8]} />
          </mesh>
          {/* DPS Vacuum Engine Bell */}
          <mesh material={gpu.darkCarbonMat} position={[0, 0.22, 0]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.2, 0.42, 0.48, 16, 1, true]} />
          </mesh>
          {/* 4 Landing Struts & Footpads */}
          {[0, 1, 2, 3].map((i) => {
            const ang = (i * Math.PI) / 2 + Math.PI / 4;
            const lx = Math.cos(ang) * 1.15;
            const lz = Math.sin(ang) * 1.15;
            return (
              <group key={i}>
                <mesh
                  material={gpu.goldFoilMat}
                  position={[lx * 0.78, 0.35, lz * 0.78]}
                  rotation={[Math.sin(ang) * 0.35, 0, -Math.cos(ang) * 0.35]}
                  raycast={NOOP_RAYCAST}
                >
                  <cylinderGeometry args={[0.045, 0.045, 0.95, 8]} />
                </mesh>
                <mesh material={gpu.goldFoilMat} position={[lx, 0.04, lz]} raycast={NOOP_RAYCAST}>
                  <cylinderGeometry args={[0.22, 0.25, 0.08, 12]} />
                </mesh>
              </group>
            );
          })}
        </group>

        {/* 2. Mars Skycrane Descent Stage + Aeroshell */}
        <group ref={marsStageGroupRef}>
          <mesh material={gpu.hullAlloyMat} position={[0, 0.9, 0]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[1.3, 0.55, 1.3]} />
          </mesh>
          {[
            [-0.8, 0.8, -0.8],
            [0.8, 0.8, -0.8],
            [-0.8, 0.8, 0.8],
            [0.8, 0.8, 0.8],
          ].map(([nx, ny, nz], idx) => (
            <mesh key={idx} material={gpu.darkCarbonMat} position={[nx, ny, nz]} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.14, 0.24, 0.42, 10]} />
            </mesh>
          ))}
          <mesh ref={marsAeroshellRef} material={gpu.copperAccentMat} position={[0, 0.5, 0]} raycast={NOOP_RAYCAST}>
            <coneGeometry args={[1.65, 1.1, 24]} />
          </mesh>
        </group>

        {/* 3. Titan Huygens Saucer Probe */}
        <group ref={titanGroupRef}>
          <mesh material={gpu.goldFoilMat} position={[0, 0.5, 0]} rotation={[Math.PI, 0, 0]} raycast={NOOP_RAYCAST}>
            <coneGeometry args={[1.25, 0.65, 24]} />
          </mesh>
          <mesh material={gpu.hullAlloyMat} position={[0, 0.88, 0]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.72, 0.9, 0.42, 20]} />
          </mesh>
        </group>

        {/* Shared Parachute Canopy (Mars supersonic chute / Titan drogue+main chute) */}
        <group ref={chuteGroupRef} position={[0, 3.8, 0]} visible={false}>
          <mesh material={gpu.chuteMat} position={[0, 0.6, 0]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[2.1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          </mesh>
          {[0, 1, 2, 3].map((i) => {
            const ang = (i * Math.PI) / 2;
            return (
              <mesh
                key={i}
                material={gpu.bridleMat}
                position={[Math.cos(ang) * 0.75, -1.1, Math.sin(ang) * 0.75]}
                rotation={[Math.sin(ang) * 0.34, 0, -Math.cos(ang) * 0.34]}
                raycast={NOOP_RAYCAST}
              >
                <cylinderGeometry args={[0.02, 0.02, 3.4, 6]} />
              </mesh>
            );
          })}
        </group>

        {/* Entry Plasma Sheath */}
        <mesh ref={plasmaSheathRef} material={gpu.plasmaMat} position={[0, 0.3, 0]} visible={false} raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[1.95, 20, 14, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55]} />
        </mesh>

        {/* Powered Descent Thruster Plume */}
        <group ref={plumeGroupRef} position={[0, -0.35, 0]} visible={false}>
          <mesh material={gpu.plumeMat} position={[0, -0.85, 0]} raycast={NOOP_RAYCAST}>
            <coneGeometry args={[0.52, 2.1, 14, 1, true]} />
          </mesh>
        </group>
      </group>

      {/* Mars Skycrane 20 m Bridle Tether & Rover */}
      <mesh ref={marsBridleRef} material={gpu.bridleMat} visible={false} raycast={NOOP_RAYCAST}>
        <cylinderGeometry args={[0.03, 0.03, 1, 6]} />
      </mesh>
      <group ref={marsRoverRef} visible={false}>
        <mesh material={gpu.hullAlloyMat} position={[0, 0.25, 0]} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[0.92, 0.36, 1.15]} />
        </mesh>
        <mesh material={gpu.copperAccentMat} position={[0, 0.62, 0.35]} raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[0.07, 0.07, 0.45, 8]} />
        </mesh>
        {[
          [-0.54, 0, -0.45],
          [0.54, 0, -0.45],
          [-0.54, 0, 0],
          [0.54, 0, 0],
          [-0.54, 0, 0.45],
          [0.54, 0, 0.45],
        ].map(([wx, wy, wz], idx) => (
          <mesh
            key={idx}
            material={gpu.darkCarbonMat}
            position={[wx, wy, wz]}
            rotation={[0, 0, Math.PI / 2]}
            raycast={NOOP_RAYCAST}
          >
            <cylinderGeometry args={[0.16, 0.16, 0.12, 10]} />
          </mesh>
        ))}
      </group>

      {/* Surface Regolith Dust Plume Ring */}
      <instancedMesh
        ref={plumeInstRef}
        args={[gpu.plumeParticleGeo, gpu.plumeParticleMat, PLUME_PARTICLES]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};
