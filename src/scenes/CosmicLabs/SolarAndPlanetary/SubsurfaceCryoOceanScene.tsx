import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AssetManager } from '@/engine/assets/AssetManager';
import { disposeObjectTree, NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { createHudThrottle } from '@/engine/performance/hudThrottle';
import {
  EXOPLANET_RETRIEVAL_TARGETS,
  TRANSMISSION_MOLECULES,
  computeTransmissionRetrieval,
  type ExoplanetTargetId,
} from '@/simulation/cosmic/ExoplanetSpectraPhysics';
import {
  CRYO_OCEAN_WORLDS,
  stepHydrobot,
  type CryoBioSubMode,
  type CryoOceanWorldId,
} from '@/simulation/cosmic/SubsurfaceOceanPhysics';
import { useCryoBioStore } from '@/stores/labs/useCryoBioStore';
import { useAppStore } from '@/stores/useAppStore';

export interface SubsurfaceCryoOceanSceneProps {
  subMode?: CryoBioSubMode;
  worldId?: CryoOceanWorldId;
  exoplanetId?: ExoplanetTargetId;
}

const MARINE_SNOW_COUNT = 240;
const PLUME_PARTICLE_COUNT = 160;
const SPECTRUM_BAR_COUNT = 115;

function seeded01(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Lazy-loaded 3D Lab (Waves 56-57):
 * - Subsurface Cryo-Ocean Dive (Europa / Enceladus / Titan glacier chimney, Cryobot melt tube,
 *   pilotable Hydrobot AUV with forward sonar cone, 350 C hydrothermal vents < 0.78 luminance).
 * - JWST 0.6..12 um Holographic Transmission Retrieval stage.
 * Zero dynamic point/spot lights, NOOP_RAYCAST on decorative geometry, disposeObjectTree cleanup,
 * and <= 15 Hz HUD throttling via createHudThrottle.
 */
export const SubsurfaceCryoOceanScene: React.FC<SubsurfaceCryoOceanSceneProps> = ({
  subMode: propSubMode,
  worldId: propWorldId,
  exoplanetId: propExoId,
}) => {
  const storeWorldId = useAppStore(
    (s) => (s as unknown as { cryoWorldId?: CryoOceanWorldId }).cryoWorldId
  );
  const storeSubMode = useAppStore(
    (s) => (s as unknown as { cryoBioSubMode?: CryoBioSubMode }).cryoBioSubMode
  );

  const subMode = propSubMode ?? storeSubMode ?? useCryoBioStore((s) => s.subMode);
  const worldId = propWorldId ?? storeWorldId ?? useCryoBioStore((s) => s.worldId);
  const exoplanetId = propExoId ?? useCryoBioStore((s) => s.exoplanetId);
  const activeMolecules = useCryoBioStore((s) => s.activeMolecules);

  // Sync external store/prop overrides into local simulation store
  useEffect(() => {
    const state = useCryoBioStore.getState();
    if (propWorldId && propWorldId !== state.worldId) {
      state.setWorldId(propWorldId);
    } else if (storeWorldId && storeWorldId !== state.worldId) {
      state.setWorldId(storeWorldId);
    }
  }, [propWorldId, storeWorldId]);

  useEffect(() => {
    const state = useCryoBioStore.getState();
    if (propSubMode && propSubMode !== state.subMode) {
      state.setSubMode(propSubMode);
    } else if (storeSubMode && storeSubMode !== state.subMode) {
      state.setSubMode(storeSubMode);
    }
  }, [propSubMode, storeSubMode]);

  const world = CRYO_OCEAN_WORLDS[worldId] ?? CRYO_OCEAN_WORLDS.europa;
  const planetSpec = EXOPLANET_RETRIEVAL_TARGETS[exoplanetId] ?? EXOPLANET_RETRIEVAL_TARGETS.k2_18b;

  const retrieval = useMemo(
    () => computeTransmissionRetrieval(exoplanetId, activeMolecules),
    [exoplanetId, activeMolecules]
  );

  // Refs for animation & disposal
  const rootGroupRef = useRef<THREE.Group>(null);
  const hydrobotGroupRef = useRef<THREE.Group>(null);
  const cryobotGroupRef = useRef<THREE.Group>(null);
  const sonarMeshRef = useRef<THREE.Mesh>(null);
  const marineSnowRef = useRef<THREE.InstancedMesh>(null);
  const plumeRef = useRef<THREE.InstancedMesh>(null);
  const specBarsRef = useRef<THREE.InstancedMesh>(null);
  const transitingPlanetRef = useRef<THREE.Mesh>(null);

  const hudThrottleRef = useRef(createHudThrottle(67));
  const keysRef = useRef<Record<string, boolean>>({});
  const hydroSimRef = useRef(useCryoBioStore.getState().hydrobot);

  // Sync local ref when store resets or dives to vent
  const storeHydrobot = useCryoBioStore((s) => s.hydrobot);
  useEffect(() => {
    hydroSimRef.current = storeHydrobot;
  }, [storeHydrobot]);

  // Keyboard WASD / Arrows listener for Hydrobot piloting
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Pre-allocated scratch objects (never allocated inside useFrame)
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorScratch = useMemo(() => new THREE.Color(), []);

  // Deterministic particle seeds
  const snowSeeds = useMemo(() => {
    const arr = new Float32Array(MARINE_SNOW_COUNT * 4);
    for (let i = 0; i < MARINE_SNOW_COUNT; i++) {
      arr[i * 4 + 0] = (seeded01(i * 4 + 1) - 0.5) * 32;
      arr[i * 4 + 1] = -8 + seeded01(i * 4 + 2) * 18;
      arr[i * 4 + 2] = (seeded01(i * 4 + 3) - 0.5) * 32;
      arr[i * 4 + 3] = 0.4 + seeded01(i * 4 + 4) * 0.9;
    }
    return arr;
  }, []);

  const plumeSeeds = useMemo(() => {
    const arr = new Float32Array(PLUME_PARTICLE_COUNT * 3);
    for (let i = 0; i < PLUME_PARTICLE_COUNT; i++) {
      arr[i * 3 + 0] = seeded01(i * 3 + 10);
      arr[i * 3 + 1] = seeded01(i * 3 + 11) * Math.PI * 2;
      arr[i * 3 + 2] = 0.2 + seeded01(i * 3 + 12) * 0.8;
    }
    return arr;
  }, []);

  // Procedural exoplanet surface texture cached via AssetManager
  const exoTexture = useMemo(() => {
    return AssetManager.getInstance().getProceduralPlanetTexture(
      exoplanetId === 'wasp_39b' ? 'jupiter' : 'neptune',
      planetSpec.colorHex
    );
  }, [exoplanetId, planetSpec.colorHex]);

  // Geometries & materials (disposed on unmount + disposeObjectTree)
  const gpu = useMemo(() => {
    const iceCeilingGeo = new THREE.CylinderGeometry(18, 16, 4.2, 32, 1, true);
    const iceCeilingMat = new THREE.MeshStandardMaterial({
      color: world.iceColorHex,
      transparent: true,
      opacity: 0.34,
      roughness: 0.25,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const meltTubeGeo = new THREE.CylinderGeometry(1.35, 1.15, 7.5, 24, 1, true);
    const meltTubeMat = new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#0284c7',
      emissiveIntensity: 0.38,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const seafloorGeo = new THREE.CylinderGeometry(24, 26, 1.4, 36);
    const seafloorMat = new THREE.MeshStandardMaterial({
      color: world.floorColorHex,
      roughness: 0.88,
      metalness: 0.08,
    });

    const chimneyGeo = new THREE.ConeGeometry(1.15, 4.4, 12);
    const chimneyMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.78,
      metalness: 0.12,
      emissive: world.ventColorHex,
      emissiveIntensity: 0.36, // Luminance strictly < 0.78 below Bloom threshold
    });

    const ventCoreGeo = new THREE.SphereGeometry(0.58, 16, 12);
    const ventCoreMat = new THREE.MeshBasicMaterial({
      color: world.id === 'enceladus' ? '#0ea5e9' : '#b45309', // Luminance < 0.78
    });

    const snowGeo = new THREE.SphereGeometry(0.065, 6, 6);
    const snowMat = new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });

    const plumeGeo = new THREE.SphereGeometry(0.18, 8, 6);
    const plumeMat = new THREE.MeshBasicMaterial({
      color: world.id === 'enceladus' ? '#38bdf8' : '#c2410c',
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });

    const cryobotHullGeo = new THREE.CylinderGeometry(0.45, 0.25, 2.2, 16);
    const cryobotMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.65,
      roughness: 0.3,
      emissive: '#0369a1',
      emissiveIntensity: 0.32,
    });

    const hydroHullGeo = new THREE.CapsuleGeometry(0.42, 1.25, 8, 14);
    hydroHullGeo.rotateX(Math.PI / 2);
    const hydroHullMat = new THREE.MeshStandardMaterial({
      color: '#ca8a04', // Luminance < 0.78
      metalness: 0.35,
      roughness: 0.38,
    });

    const hydroDomeGeo = new THREE.SphereGeometry(0.32, 14, 10);
    const hydroDomeMat = new THREE.MeshStandardMaterial({
      color: '#0ea5e9',
      emissive: '#0284c7',
      emissiveIntensity: 0.42,
      roughness: 0.18,
    });

    const sonarConeGeo = new THREE.ConeGeometry(2.2, 6.4, 24, 1, true);
    sonarConeGeo.rotateX(-Math.PI / 2);
    sonarConeGeo.translate(0, 0, -3.5);
    const sonarConeMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Holographic JWST Retrieval Stage assets
    const hostStarGeo = new THREE.SphereGeometry(2.8, 32, 24);
    const hostStarMat = new THREE.MeshBasicMaterial({
      color: '#b45309', // Strictly below 0.78 bloom cutoff
    });

    const planetGeo = new THREE.SphereGeometry(1.15, 28, 22);
    const planetMat = new THREE.MeshStandardMaterial({
      map: exoTexture,
      roughness: 0.45,
      metalness: 0.1,
    });

    const limbRingGeo = new THREE.TorusGeometry(1.22, 0.06, 12, 48);
    const limbRingMat = new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });

    const specBarGeo = new THREE.BoxGeometry(0.11, 1.0, 0.24);
    const specBarMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.88,
    });

    const stageRingGeo = new THREE.TorusGeometry(7.2, 0.05, 10, 72);
    stageRingGeo.rotateX(Math.PI / 2);
    const stageRingMat = new THREE.MeshBasicMaterial({
      color: '#0284c7',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });

    return {
      iceCeilingGeo,
      iceCeilingMat,
      meltTubeGeo,
      meltTubeMat,
      seafloorGeo,
      seafloorMat,
      chimneyGeo,
      chimneyMat,
      ventCoreGeo,
      ventCoreMat,
      snowGeo,
      snowMat,
      plumeGeo,
      plumeMat,
      cryobotHullGeo,
      cryobotMat,
      hydroHullGeo,
      hydroHullMat,
      hydroDomeGeo,
      hydroDomeMat,
      sonarConeGeo,
      sonarConeMat,
      hostStarGeo,
      hostStarMat,
      planetGeo,
      planetMat,
      limbRingGeo,
      limbRingMat,
      specBarGeo,
      specBarMat,
      stageRingGeo,
      stageRingMat,
    };
  }, [world, exoTexture]);

  useEffect(() => {
    const rootNode = rootGroupRef.current;
    return () => {
      if (rootNode) {
        disposeObjectTree(rootNode);
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(gpu).forEach((asset) => {
        if (asset && typeof (asset as { dispose?: () => void }).dispose === 'function') {
          (asset as { dispose: () => void }).dispose();
        }
      });
    };
  }, [gpu]);

  useFrame(({ clock }, delta) => {
    const elapsed = clock.getElapsedTime();
    const dt = Math.min(0.1, Math.max(0.001, delta));

    if (subMode === 'cryo_ocean_dive') {
      const k = keysRef.current;
      const forward = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
      const strafe = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
      const ascend = k.KeyQ ? 1 : 0;
      const descend = k.KeyE ? 1 : 0;

      const nextHydro = stepHydrobot(hydroSimRef.current, { forward, strafe, ascend, descend }, dt);
      hydroSimRef.current = nextHydro;

      // Throttle React/Zustand HUD updates to <= 15 Hz
      hudThrottleRef.current.maybeEmit(performance.now(), () => {
        useCryoBioStore.setState({ hydrobot: nextHydro });
      });

      // Position Hydrobot inside 3D column (-8..+8 Y)
      const depthNorm = nextHydro.yDepthKm / Math.max(1, world.oceanFloorKm);
      const hydroSceneY = 6.2 - depthNorm * 13.4;

      if (hydrobotGroupRef.current) {
        hydrobotGroupRef.current.position.set(
          nextHydro.xM * 0.42,
          hydroSceneY,
          nextHydro.zM * 0.42
        );
        hydrobotGroupRef.current.rotation.y = -nextHydro.headingRad;
      }

      if (cryobotGroupRef.current) {
        const meltY = 7.4 - nextHydro.meltProgress01 * 2.2;
        cryobotGroupRef.current.position.set(0, meltY, 0);
        cryobotGroupRef.current.rotation.y = elapsed * 0.9;
      }

      if (sonarMeshRef.current) {
        const pulse = 0.92 + 0.14 * Math.sin(elapsed * 4.5);
        sonarMeshRef.current.scale.set(pulse, pulse, 1);
      }

      // Marine snow instanced update
      const snowMesh = marineSnowRef.current;
      if (snowMesh) {
        for (let i = 0; i < MARINE_SNOW_COUNT; i++) {
          const sx = snowSeeds[i * 4 + 0];
          const sy = snowSeeds[i * 4 + 1];
          const sz = snowSeeds[i * 4 + 2];
          const sc = snowSeeds[i * 4 + 3];
          const driftY = ((sy - elapsed * 0.35 + 10) % 18) - 8;
          dummy.position.set(sx + Math.sin(elapsed * 0.4 + i) * 0.25, driftY, sz);
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          snowMesh.setMatrixAt(i, dummy.matrix);
        }
        snowMesh.instanceMatrix.needsUpdate = true;
      }

      // Hydrothermal plume particles rising from seafloor chimneys
      const plumeMesh = plumeRef.current;
      if (plumeMesh) {
        const vx = world.ventX * 0.42;
        const vz = world.ventZ * 0.42;
        for (let i = 0; i < PLUME_PARTICLE_COUNT; i++) {
          const phase = (plumeSeeds[i * 3 + 0] + elapsed * 0.32) % 1;
          const angle = plumeSeeds[i * 3 + 1] + elapsed * 0.8;
          const spread = 0.25 + phase * 1.9;
          const py = -5.5 + phase * 8.2;
          dummy.position.set(vx + Math.cos(angle) * spread, py, vz + Math.sin(angle) * spread);
          const s = (1 - phase * 0.55) * plumeSeeds[i * 3 + 2];
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          plumeMesh.setMatrixAt(i, dummy.matrix);
        }
        plumeMesh.instanceMatrix.needsUpdate = true;
      }
    } else {
      // JWST Holographic Transmission Retrieval stage animation
      if (transitingPlanetRef.current) {
        const orbitAngle = elapsed * 0.35;
        transitingPlanetRef.current.position.set(Math.sin(orbitAngle) * 4.5, 1.4, Math.cos(orbitAngle) * 1.4 - 2.6);
        transitingPlanetRef.current.rotation.y = elapsed * 0.4;
      }

      const barsMesh = specBarsRef.current;
      if (barsMesh) {
        const spanPpm = Math.max(250, retrieval.maxPpm - retrieval.minPpm);
        const count = Math.min(SPECTRUM_BAR_COUNT, retrieval.bins.length);
        for (let i = 0; i < count; i++) {
          const bin = retrieval.bins[i];
          const normH = 0.25 + ((bin.modelPpm - retrieval.minPpm) / spanPpm) * 4.2;
          const x = -7.4 + (i / Math.max(1, count - 1)) * 14.8;
          dummy.position.set(x, -2.5 + normH * 0.5, 1.6);
          dummy.scale.set(1, normH, 1);
          dummy.updateMatrix();
          barsMesh.setMatrixAt(i, dummy.matrix);

          const domHex =
            bin.dominantMolecule === 'continuum'
              ? '#475569'
              : TRANSMISSION_MOLECULES[bin.dominantMolecule]?.colorHex ?? '#38bdf8';
          colorScratch.set(domHex);
          barsMesh.setColorAt(i, colorScratch);
        }
        barsMesh.instanceMatrix.needsUpdate = true;
        if (barsMesh.instanceColor) barsMesh.instanceColor.needsUpdate = true;
      }
    }
  });

  const ventPosX = world.ventX * 0.42;
  const ventPosZ = world.ventZ * 0.42;

  return (
    <group ref={rootGroupRef}>
      <ambientLight intensity={0.55} />
      <directionalLight position={[8, 14, 10]} intensity={0.95} color="#e0f2fe" />

      {subMode === 'cryo_ocean_dive' ? (
        <group>
          {/* Ice crust ceiling & Cryobot melt chimney */}
          <mesh
            position={[0, 7.6, 0]}
            geometry={gpu.iceCeilingGeo}
            material={gpu.iceCeilingMat}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            position={[0, 5.4, 0]}
            geometry={gpu.meltTubeGeo}
            material={gpu.meltTubeMat}
            raycast={NOOP_RAYCAST}
          />

          {/* Cryobot Thermal Drill */}
          <group ref={cryobotGroupRef} position={[0, 6.2, 0]}>
            <mesh
              geometry={gpu.cryobotHullGeo}
              material={gpu.cryobotMat}
              raycast={NOOP_RAYCAST}
            />
          </group>

          {/* Seafloor / Ice VI Floor */}
          <mesh
            position={[0, -7.8, 0]}
            geometry={gpu.seafloorGeo}
            material={gpu.seafloorMat}
            raycast={NOOP_RAYCAST}
          />

          {/* 350 C Hydrothermal Chimneys */}
          <group position={[ventPosX, -5.6, ventPosZ]}>
            <mesh geometry={gpu.chimneyGeo} material={gpu.chimneyMat} raycast={NOOP_RAYCAST} />
            <mesh
              position={[1.35, -0.6, 0.85]}
              scale={[0.75, 0.72, 0.75]}
              geometry={gpu.chimneyGeo}
              material={gpu.chimneyMat}
              raycast={NOOP_RAYCAST}
            />
            <mesh
              position={[-1.1, -0.8, -0.7]}
              scale={[0.65, 0.62, 0.65]}
              geometry={gpu.chimneyGeo}
              material={gpu.chimneyMat}
              raycast={NOOP_RAYCAST}
            />
            <mesh
              position={[0, 2.05, 0]}
              geometry={gpu.ventCoreGeo}
              material={gpu.ventCoreMat}
              raycast={NOOP_RAYCAST}
            />
          </group>

          {/* Pilotable Hydrobot AUV + Active Sonar Fan */}
          <group ref={hydrobotGroupRef} position={[0, 3.2, 0]}>
            <mesh geometry={gpu.hydroHullGeo} material={gpu.hydroHullMat} raycast={NOOP_RAYCAST} />
            <mesh
              position={[0, 0.32, -0.25]}
              geometry={gpu.hydroDomeGeo}
              material={gpu.hydroDomeMat}
              raycast={NOOP_RAYCAST}
            />
            <mesh
              ref={sonarMeshRef}
              geometry={gpu.sonarConeGeo}
              material={gpu.sonarConeMat}
              raycast={NOOP_RAYCAST}
            />
          </group>

          {/* Marine snow & Hydrothermal Plume Particles */}
          <instancedMesh
            ref={marineSnowRef}
            args={[gpu.snowGeo, gpu.snowMat, MARINE_SNOW_COUNT]}
            frustumCulled={false}
            raycast={NOOP_RAYCAST}
          />
          <instancedMesh
            ref={plumeRef}
            args={[gpu.plumeGeo, gpu.plumeMat, PLUME_PARTICLE_COUNT]}
            frustumCulled={false}
            raycast={NOOP_RAYCAST}
          />
        </group>
      ) : (
        <group>
          {/* Host Star + Transiting Exoplanet + Atmospheric Limb */}
          <mesh
            position={[0, 1.4, -5.2]}
            geometry={gpu.hostStarGeo}
            material={gpu.hostStarMat}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            ref={transitingPlanetRef}
            position={[0, 1.4, -2.0]}
            geometry={gpu.planetGeo}
            material={gpu.planetMat}
            raycast={NOOP_RAYCAST}
          >
            <mesh geometry={gpu.limbRingGeo} material={gpu.limbRingMat} raycast={NOOP_RAYCAST} />
          </mesh>

          {/* Shimmering 0.6..12 um Holographic Spectral Stage */}
          <mesh
            position={[0, -2.5, 0]}
            geometry={gpu.stageRingGeo}
            material={gpu.stageRingMat}
            raycast={NOOP_RAYCAST}
          />
          <instancedMesh
            ref={specBarsRef}
            args={[gpu.specBarGeo, gpu.specBarMat, SPECTRUM_BAR_COUNT]}
            frustumCulled={false}
            raycast={NOOP_RAYCAST}
          />
        </group>
      )}
    </group>
  );
};
