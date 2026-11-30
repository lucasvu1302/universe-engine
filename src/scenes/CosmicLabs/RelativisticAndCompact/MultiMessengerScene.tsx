import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AssetManager } from '@/engine/assets/AssetManager';
import {
  NOOP_RAYCAST,
  disposeObjectTree,
} from '@/engine/three/sceneCleanup';
import { createHudThrottle } from '@/engine/performance/hudThrottle';
import {
  GW_DETECTORS,
  ICECUBE_TOTAL_DOMS,
  MULTI_MESSENGER_EHT_STATIONS,
  evaluateGwTriangulation,
  evaluateIceCubeEvent,
  evaluateMultiMessengerEht,
  generateIceCubeDomLattice,
  normalizeMultiMessengerSubMode,
  type MultiMessengerModeInput,
} from '@/simulation/cosmic/MultiMessengerPhysics';
import { useMultiMessengerStore } from '@/stores/labs/useMultiMessengerStore';
import { useAppStore } from '@/stores/useAppStore';

export interface MultiMessengerSceneProps {
  subMode?: MultiMessengerModeInput;
  onTelemetrySample?: (pulsePhase01: number) => void;
}

const EHT_STATION_COUNT = MULTI_MESSENGER_EHT_STATIONS.length; // 9
const MAX_BASELINE_VERTS = 36 * 26 * 2; // up to 36 great-circle arcs x 26 segments
const MAX_GW_RING_VERTS = 64 * 6 * 2;
const EARTH_GLOBE_RADIUS = 3.2;
const CELESTIAL_RADIUS = 5.4;

function latLonToVec3Tuple(latDeg: number, lonDeg: number, r: number): [number, number, number] {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  return [
    r * Math.cos(lat) * Math.cos(lon),
    r * Math.sin(lat),
    -r * Math.cos(lat) * Math.sin(lon),
  ];
}

function raDecToVec3Tuple(raDeg: number, decDeg: number, r: number): [number, number, number] {
  const ra = (raDeg * Math.PI) / 180;
  const dec = (decDeg * Math.PI) / 180;
  return [
    r * Math.cos(dec) * Math.cos(ra),
    r * Math.sin(dec),
    -r * Math.cos(dec) * Math.sin(ra),
  ];
}

/**
 * Unified 3D WebGL scene for Waves 58-59 Multi-Messenger Astrophysics Lab:
 *  - eht_vlbi: Earth globe + 9 active VLBI dish markers + baseline arcs
 *  - gw_sky_triangulation: Celestial sky sphere + localization banana + NGC 4993 beacon
 *  - icecube_neutrino: 5,160 Antarctic DOM InstancedMesh + Cherenkov wavefront cone
 *
 * Strictly zero dynamic point/spot lights, NOOP_RAYCAST on decorative/instanced
 * meshes, disposeObjectTree cleanup, createHudThrottle <= 15 Hz, zero per-frame Vector3 allocs.
 */
export const MultiMessengerScene: React.FC<MultiMessengerSceneProps> = ({
  subMode: propSubMode,
  onTelemetrySample,
}) => {
  const appStoreMode = useAppStore(
    (s) => (s as unknown as { multiMessengerMode?: MultiMessengerModeInput }).multiMessengerMode
  );
  const storeSubMode = useMultiMessengerStore((s) => s.subMode);
  const activeSubMode = normalizeMultiMessengerSubMode(propSubMode ?? appStoreMode ?? storeSubMode);

  const ehtTarget = useMultiMessengerStore((s) => s.ehtTarget);
  const activeStations = useMultiMessengerStore((s) => s.activeStations);
  const ehtTrackHours = useMultiMessengerStore((s) => s.ehtTrackHours);
  const ehtUseClean = useMultiMessengerStore((s) => s.ehtUseClean);

  const gwEvent = useMultiMessengerStore((s) => s.gwEvent);
  const gwDetectors = useMultiMessengerStore((s) => s.gwDetectors);

  const iceCubePreset = useMultiMessengerStore((s) => s.iceCubePreset);
  const iceCubeEnergyTev = useMultiMessengerStore((s) => s.iceCubeEnergyTev);
  const iceCubeZenithDeg = useMultiMessengerStore((s) => s.iceCubeZenithDeg);

  const rootGroupRef = useRef<THREE.Group>(null);
  const ehtGlobeRef = useRef<THREE.Group>(null);
  const ehtDishesRef = useRef<THREE.InstancedMesh>(null);
  const gwBeaconRef = useRef<THREE.Mesh>(null);
  const gwPatchRef = useRef<THREE.Mesh>(null);
  const iceCubeDomsRef = useRef<THREE.InstancedMesh>(null);
  const cherenkovConeRef = useRef<THREE.Mesh>(null);
  const cascadeShellRef = useRef<THREE.Mesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorScratch = useMemo(() => new THREE.Color(), []);
  const vecScratchA = useMemo(() => new THREE.Vector3(), []);
  const vecScratchB = useMemo(() => new THREE.Vector3(), []);
  const vecScratchC = useMemo(() => new THREE.Vector3(), []);
  const upAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const quatScratch = useMemo(() => new THREE.Quaternion(), []);
  const hudThrottle = useMemo(() => createHudThrottle(67), []);

  const ehtResult = useMemo(
    () =>
      evaluateMultiMessengerEht({
        targetId: ehtTarget,
        activeStations,
        trackHours: ehtTrackHours,
        useClean: ehtUseClean,
      }),
    [ehtTarget, activeStations, ehtTrackHours, ehtUseClean]
  );

  const gwResult = useMemo(
    () => evaluateGwTriangulation(gwDetectors, gwEvent),
    [gwDetectors, gwEvent]
  );

  const iceCubeLattice = useMemo(() => generateIceCubeDomLattice(), []);
  const iceCubeResult = useMemo(
    () => evaluateIceCubeEvent(iceCubePreset, iceCubeEnergyTev, iceCubeZenithDeg),
    [iceCubePreset, iceCubeEnergyTev, iceCubeZenithDeg]
  );

  const gpu = useMemo(() => {
    const earthTex = AssetManager.getInstance().loadTexture('earth');

    // EHT Earth globe & baseline arcs
    const earthGeo = new THREE.SphereGeometry(EARTH_GLOBE_RADIUS, 48, 32);
    const earthMat = new THREE.MeshStandardMaterial({
      map: earthTex,
      roughness: 0.78,
      metalness: 0.08,
      color: '#cbd5e1',
    });

    const dishGeo = new THREE.CylinderGeometry(0.085, 0.04, 0.14, 10);
    const dishMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.45,
      metalness: 0.35,
    });

    const baselineGeo = new THREE.BufferGeometry();
    baselineGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(MAX_BASELINE_VERTS * 3), 3)
    );
    baselineGeo.setDrawRange(0, 0);
    const baselineMat = new THREE.LineBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.72,
    });
    const baselineLines = new THREE.LineSegments(baselineGeo, baselineMat);
    baselineLines.raycast = NOOP_RAYCAST;

    // GW Celestial Sphere + localization patch + NGC 4993 beacon
    const skyCageGeo = new THREE.SphereGeometry(CELESTIAL_RADIUS, 28, 18);
    const skyCageMat = new THREE.MeshBasicMaterial({
      color: '#1e3a5f',
      wireframe: true,
      transparent: true,
      opacity: 0.36,
    });

    const gwRingGeo = new THREE.BufferGeometry();
    gwRingGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(MAX_GW_RING_VERTS * 3), 3)
    );
    gwRingGeo.setDrawRange(0, 0);
    const gwRingMat = new THREE.LineBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.75,
    });
    const gwRings = new THREE.LineSegments(gwRingGeo, gwRingMat);
    gwRings.raycast = NOOP_RAYCAST;

    const gwPatchGeo = new THREE.SphereGeometry(0.45, 24, 16);
    const gwPatchMat = new THREE.MeshBasicMaterial({
      color: '#c084fc',
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });

    const gwBeaconGeo = new THREE.OctahedronGeometry(0.24, 1);
    const gwBeaconMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#d97706',
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });

    const earthCoreGeo = new THREE.SphereGeometry(0.32, 20, 14);
    const earthCoreMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      roughness: 0.6,
      metalness: 0.15,
    });

    // IceCube 5,160 DOM InstancedMesh + Cherenkov cone + Cascade shell
    const domGeo = new THREE.SphereGeometry(0.042, 8, 6);
    const domMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

    const iceVolumeGeo = new THREE.CylinderGeometry(4.5, 4.5, 7.2, 6, 1, true);
    const iceVolumeMat = new THREE.MeshBasicMaterial({
      color: '#0e7490',
      wireframe: true,
      transparent: true,
      opacity: 0.2,
    });

    const coneGeo = new THREE.ConeGeometry(2.6, 5.2, 32, 1, true);
    const coneMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const cascadeGeo = new THREE.SphereGeometry(1.0, 24, 18);
    const cascadeMat = new THREE.MeshBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });

    return {
      earthGeo,
      earthMat,
      dishGeo,
      dishMat,
      baselineGeo,
      baselineMat,
      baselineLines,
      skyCageGeo,
      skyCageMat,
      gwRingGeo,
      gwRingMat,
      gwRings,
      gwPatchGeo,
      gwPatchMat,
      gwBeaconGeo,
      gwBeaconMat,
      earthCoreGeo,
      earthCoreMat,
      domGeo,
      domMat,
      iceVolumeGeo,
      iceVolumeMat,
      coneGeo,
      coneMat,
      cascadeGeo,
      cascadeMat,
    };
  }, []);

  // Dispose GPU assets & entire scene subtree on unmount
  useEffect(() => {
    const rootNode = rootGroupRef.current;
    return () => {
      if (rootNode) {
        disposeObjectTree(rootNode);
      }
      gpu.earthGeo.dispose();
      gpu.earthMat.dispose();
      gpu.dishGeo.dispose();
      gpu.dishMat.dispose();
      gpu.baselineGeo.dispose();
      gpu.baselineMat.dispose();
      gpu.skyCageGeo.dispose();
      gpu.skyCageMat.dispose();
      gpu.gwRingGeo.dispose();
      gpu.gwRingMat.dispose();
      gpu.gwPatchGeo.dispose();
      gpu.gwPatchMat.dispose();
      gpu.gwBeaconGeo.dispose();
      gpu.gwBeaconMat.dispose();
      gpu.earthCoreGeo.dispose();
      gpu.earthCoreMat.dispose();
      gpu.domGeo.dispose();
      gpu.domMat.dispose();
      gpu.iceVolumeGeo.dispose();
      gpu.iceVolumeMat.dispose();
      gpu.coneGeo.dispose();
      gpu.coneMat.dispose();
      gpu.cascadeGeo.dispose();
      gpu.cascadeMat.dispose();
    };
  }, [gpu]);

  // Sync EHT 9 dish markers + baseline arcs whenever station toggles change
  useEffect(() => {
    const dishes = ehtDishesRef.current;
    if (dishes) {
      for (let i = 0; i < EHT_STATION_COUNT; i++) {
        const st = MULTI_MESSENGER_EHT_STATIONS[i];
        const isActive = ehtResult.activeStations.includes(st.id);
        const [x, y, z] = latLonToVec3Tuple(st.latDeg, st.lonDeg, EARTH_GLOBE_RADIUS + 0.06);
        dummy.position.set(x, y, z);
        vecScratchA.set(x, y, z).normalize();
        quatScratch.setFromUnitVectors(upAxis, vecScratchA);
        dummy.quaternion.copy(quatScratch);
        dummy.scale.setScalar(isActive ? 1.25 : 0.72);
        dummy.updateMatrix();
        dishes.setMatrixAt(i, dummy.matrix);
        colorScratch.set(isActive ? '#38bdf8' : '#475569');
        dishes.setColorAt(i, colorScratch);
      }
      dishes.instanceMatrix.needsUpdate = true;
      if (dishes.instanceColor) dishes.instanceColor.needsUpdate = true;
    }

    // Build curved great-circle baseline arcs (0 vertices when < 2 stations!)
    const posAttr = gpu.baselineGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    let vertIdx = 0;

    if (ehtResult.hasValidInterferometry) {
      const stationMap = new Map(MULTI_MESSENGER_EHT_STATIONS.map((s) => [s.id, s]));
      const segs = 24;
      for (const pair of ehtResult.baselinePairs) {
        const sa = stationMap.get(pair.a);
        const sb = stationMap.get(pair.b);
        if (!sa || !sb) continue;
        const [ax, ay, az] = latLonToVec3Tuple(sa.latDeg, sa.lonDeg, EARTH_GLOBE_RADIUS + 0.08);
        const [bx, by, bz] = latLonToVec3Tuple(sb.latDeg, sb.lonDeg, EARTH_GLOBE_RADIUS + 0.08);
        vecScratchA.set(ax, ay, az);
        vecScratchB.set(bx, by, bz);

        for (let s = 0; s < segs; s++) {
          const t0 = s / segs;
          const t1 = (s + 1) / segs;
          const arcLift0 = 1 + Math.sin(t0 * Math.PI) * 0.14;
          const arcLift1 = 1 + Math.sin(t1 * Math.PI) * 0.14;

          vecScratchC
            .copy(vecScratchA)
            .lerp(vecScratchB, t0)
            .normalize()
            .multiplyScalar(EARTH_GLOBE_RADIUS * arcLift0 + 0.08);
          arr[vertIdx * 3 + 0] = vecScratchC.x;
          arr[vertIdx * 3 + 1] = vecScratchC.y;
          arr[vertIdx * 3 + 2] = vecScratchC.z;
          vertIdx++;

          vecScratchC
            .copy(vecScratchA)
            .lerp(vecScratchB, t1)
            .normalize()
            .multiplyScalar(EARTH_GLOBE_RADIUS * arcLift1 + 0.08);
          arr[vertIdx * 3 + 0] = vecScratchC.x;
          arr[vertIdx * 3 + 1] = vecScratchC.y;
          arr[vertIdx * 3 + 2] = vecScratchC.z;
          vertIdx++;
        }
      }
    }

    gpu.baselineGeo.setDrawRange(0, vertIdx);
    posAttr.needsUpdate = true;
  }, [ehtResult, gpu, dummy, colorScratch, vecScratchA, vecScratchB, vecScratchC, upAxis, quatScratch]);

  // Sync GW Sky Triangulation arcs, credible localization patch, and NGC 4993 beacon
  useEffect(() => {
    const [tx, ty, tz] = raDecToVec3Tuple(
      gwResult.event.raDeg,
      gwResult.event.decDeg,
      CELESTIAL_RADIUS
    );

    if (gwBeaconRef.current) {
      gwBeaconRef.current.position.set(tx, ty, tz);
      gwBeaconRef.current.visible = gwResult.hasEmCounterpart;
    }

    if (gwPatchRef.current) {
      gwPatchRef.current.position.set(tx, ty, tz);
      gwPatchRef.current.visible = gwResult.isLocalized;
      const patchScale = Math.min(6.5, Math.max(0.4, gwResult.angularRadiusDeg * 0.18));
      gwPatchRef.current.scale.setScalar(patchScale);
    }

    // Triangulation rings per active detector pair on celestial sphere
    const posAttr = gpu.gwRingGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    let vertIdx = 0;

    if (gwResult.isLocalized) {
      const detectorAxes = GW_DETECTORS.filter((d) =>
        gwResult.activeDetectors.includes(d.id)
      ).slice(0, 4);
      const ringSegs = 48;

      for (let i = 0; i < detectorAxes.length; i++) {
        const d = detectorAxes[i];
        const [dx, dy, dz] = latLonToVec3Tuple(d.latDeg, d.lonDeg, 1);
        vecScratchA.set(dx, dy, dz).normalize();
        // Orthonormal basis perpendicular to baseline axis
        vecScratchB.set(0, 1, 0);
        if (Math.abs(vecScratchA.y) > 0.9) vecScratchB.set(1, 0, 0);
        vecScratchB.crossVectors(vecScratchA, vecScratchB).normalize();
        vecScratchC.crossVectors(vecScratchA, vecScratchB).normalize();

        // Opening angle matching target direction relative to detector axis
        const targetNormDot =
          (tx * vecScratchA.x + ty * vecScratchA.y + tz * vecScratchA.z) / CELESTIAL_RADIUS;
        const cosAngle = Math.max(-0.92, Math.min(0.92, targetNormDot));
        const sinAngle = Math.sqrt(Math.max(0.05, 1 - cosAngle * cosAngle));

        for (let s = 0; s < ringSegs && vertIdx + 2 < MAX_GW_RING_VERTS; s++) {
          const a0 = (s / ringSegs) * Math.PI * 2;
          const a1 = ((s + 1) / ringSegs) * Math.PI * 2;

          arr[vertIdx * 3 + 0] =
            (vecScratchA.x * cosAngle + (vecScratchB.x * Math.cos(a0) + vecScratchC.x * Math.sin(a0)) * sinAngle) *
            CELESTIAL_RADIUS;
          arr[vertIdx * 3 + 1] =
            (vecScratchA.y * cosAngle + (vecScratchB.y * Math.cos(a0) + vecScratchC.y * Math.sin(a0)) * sinAngle) *
            CELESTIAL_RADIUS;
          arr[vertIdx * 3 + 2] =
            (vecScratchA.z * cosAngle + (vecScratchB.z * Math.cos(a0) + vecScratchC.z * Math.sin(a0)) * sinAngle) *
            CELESTIAL_RADIUS;
          vertIdx++;

          arr[vertIdx * 3 + 0] =
            (vecScratchA.x * cosAngle + (vecScratchB.x * Math.cos(a1) + vecScratchC.x * Math.sin(a1)) * sinAngle) *
            CELESTIAL_RADIUS;
          arr[vertIdx * 3 + 1] =
            (vecScratchA.y * cosAngle + (vecScratchB.y * Math.cos(a1) + vecScratchC.y * Math.sin(a1)) * sinAngle) *
            CELESTIAL_RADIUS;
          arr[vertIdx * 3 + 2] =
            (vecScratchA.z * cosAngle + (vecScratchB.z * Math.cos(a1) + vecScratchC.z * Math.sin(a1)) * sinAngle) *
            CELESTIAL_RADIUS;
          vertIdx++;
        }
      }
    }

    gpu.gwRingGeo.setDrawRange(0, vertIdx);
    posAttr.needsUpdate = true;
  }, [gwResult, gpu, vecScratchA, vecScratchB, vecScratchC]);

  // Sync IceCube 5,160 DOM InstancedMesh + Cherenkov cone / Cascade shell
  useEffect(() => {
    const doms = iceCubeDomsRef.current;
    if (doms) {
      const maxTime = Math.max(1, iceCubeResult.maxArrivalNs);
      for (let i = 0; i < ICECUBE_TOTAL_DOMS; i++) {
        const x = iceCubeLattice[i * 3 + 0];
        const y = iceCubeLattice[i * 3 + 1];
        const z = iceCubeLattice[i * 3 + 2];
        const charge = iceCubeResult.domHitChargesPe[i];
        const hitTime = iceCubeResult.domHitTimesNs[i];

        dummy.position.set(x, y, z);
        const scale = charge > 0 ? Math.min(2.6, 0.95 + Math.log10(1 + charge) * 1.1) : 0.48;
        dummy.scale.setScalar(scale);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        doms.setMatrixAt(i, dummy.matrix);

        if (charge <= 0 || hitTime < 0) {
          colorScratch.set('#1e293b');
        } else {
          const tNorm = Math.min(1, hitTime / maxTime);
          // Early hit = bright warm amber-orange -> late hit = deep cyan
          colorScratch.setRGB(
            0.95 * (1 - tNorm) + 0.1 * tNorm,
            0.42 * (1 - tNorm) + 0.78 * tNorm,
            0.12 * (1 - tNorm) + 0.92 * tNorm
          );
        }
        doms.setColorAt(i, colorScratch);
      }
      doms.instanceMatrix.needsUpdate = true;
      if (doms.instanceColor) doms.instanceColor.needsUpdate = true;
    }

    if (cherenkovConeRef.current) {
      cherenkovConeRef.current.visible = iceCubeResult.topology === 'muon_track';
      vecScratchA.set(iceCubeResult.dirX, iceCubeResult.dirY, iceCubeResult.dirZ).normalize();
      quatScratch.setFromUnitVectors(upAxis, vecScratchA);
      cherenkovConeRef.current.quaternion.copy(quatScratch);
      cherenkovConeRef.current.position.set(0, 0, 0);
    }

    if (cascadeShellRef.current) {
      cascadeShellRef.current.visible = iceCubeResult.topology === 'cascade';
      cascadeShellRef.current.position.set(
        iceCubeResult.vertexX,
        iceCubeResult.vertexY,
        iceCubeResult.vertexZ
      );
    }
  }, [iceCubeLattice, iceCubeResult, dummy, colorScratch, vecScratchA, upAxis, quatScratch]);

  // Zero-alloc per-frame animation + <= 15 Hz throttled HUD callback
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (activeSubMode === 'eht_vlbi' && ehtGlobeRef.current) {
      ehtGlobeRef.current.rotation.y += dt * 0.11;
    } else if (activeSubMode === 'gw_sky_triangulation' && gwBeaconRef.current) {
      const pulse = 0.85 + 0.25 * Math.sin(t * 3.2);
      gwBeaconRef.current.scale.setScalar(pulse);
    } else if (activeSubMode === 'icecube_neutrino') {
      if (cascadeShellRef.current && iceCubeResult.topology === 'cascade') {
        const wave = 1.2 + ((t * 0.8) % 1.0) * 2.4;
        cascadeShellRef.current.scale.setScalar(wave);
      }
      if (cherenkovConeRef.current && iceCubeResult.topology === 'muon_track') {
        const pulse = 0.92 + 0.08 * Math.sin(t * 2.5);
        cherenkovConeRef.current.scale.set(pulse, 1.0, pulse);
      }
    }

    if (onTelemetrySample) {
      hudThrottle.maybeEmit(performance.now(), () => {
        onTelemetrySample((t * 0.25) % 1);
      });
    }
  });

  return (
    <group ref={rootGroupRef} name="multi-messenger-scene">
      <ambientLight intensity={0.48} />
      <directionalLight position={[10, 12, 10]} intensity={0.95} />

      {/* Sub-mode 1: EHT VLBI Earth Globe + 9 Dishes + Baseline Arcs */}
      <group ref={ehtGlobeRef} visible={activeSubMode === 'eht_vlbi'}>
        <mesh geometry={gpu.earthGeo} material={gpu.earthMat} raycast={NOOP_RAYCAST} />
        <instancedMesh
          ref={ehtDishesRef}
          args={[gpu.dishGeo, gpu.dishMat, EHT_STATION_COUNT]}
          raycast={NOOP_RAYCAST}
          frustumCulled={false}
        />
        <primitive object={gpu.baselineLines} />
      </group>

      {/* Sub-mode 2: GW Sky Triangulation Celestial Sphere + NGC 4993 Beacon */}
      <group visible={activeSubMode === 'gw_sky_triangulation'}>
        <mesh geometry={gpu.skyCageGeo} material={gpu.skyCageMat} raycast={NOOP_RAYCAST} />
        <mesh geometry={gpu.earthCoreGeo} material={gpu.earthCoreMat} raycast={NOOP_RAYCAST} />
        <primitive object={gpu.gwRings} />
        <mesh
          ref={gwPatchRef}
          geometry={gpu.gwPatchGeo}
          material={gpu.gwPatchMat}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          ref={gwBeaconRef}
          geometry={gpu.gwBeaconGeo}
          material={gpu.gwBeaconMat}
          raycast={NOOP_RAYCAST}
        />
      </group>

      {/* Sub-mode 3: IceCube 5,160 DOMs (86 Strings x 60 DOMs) + Cherenkov Wavefront */}
      <group visible={activeSubMode === 'icecube_neutrino'}>
        <mesh geometry={gpu.iceVolumeGeo} material={gpu.iceVolumeMat} raycast={NOOP_RAYCAST} />
        <instancedMesh
          ref={iceCubeDomsRef}
          args={[gpu.domGeo, gpu.domMat, ICECUBE_TOTAL_DOMS]}
          raycast={NOOP_RAYCAST}
          frustumCulled={false}
        />
        <mesh
          ref={cherenkovConeRef}
          geometry={gpu.coneGeo}
          material={gpu.coneMat}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          ref={cascadeShellRef}
          geometry={gpu.cascadeGeo}
          material={gpu.cascadeMat}
          raycast={NOOP_RAYCAST}
        />
      </group>
    </group>
  );
};
