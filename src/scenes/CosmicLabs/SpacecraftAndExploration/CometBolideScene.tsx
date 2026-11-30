import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { disposeObjectTree, NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { createHudThrottle } from '@/engine/performance/hudThrottle';
import {
  COMET_PRESETS,
  buildCometNucleusGeometryData,
  evaluatePhilaeAtTime,
  normalizeCometBolideSubMode,
  simulateBolideEntry,
  simulateCometNucleus,
  simulateMeteoroidStream,
  simulatePhilaeBounce,
  type CometBolideSubMode,
} from '@/simulation/cosmic/CometBolidePhysics';
import { useCometBolideStore } from '@/stores/labs/useCometBolideStore';

export interface CometBolideSceneProps {
  subMode?: CometBolideSubMode | 'nucleus_rosetta' | string;
}

const JET_PARTICLE_COUNT = 220;
const BOULDER_COUNT = 64;
const STREAM_DUST_COUNT = 320;
const DEBRIS_COUNT = 72;

function seeded01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Waves 60..61 3D WebGL Scene:
 * 1. Sculpted bi-lobate 67P comet nucleus + sunlit sublimation jets + dust/ion coma + Philae 3-hop bounce
 * 2. Heliocentric meteoroid stream dust tube crossing Earth's orbit
 * 3. Curved atmospheric limb (120 -> 0 km) + luminous bolide entry & airburst shockwave ring
 *
 * Invariants: 0 dynamic point or spot lights, luminance < 0.78, NOOP_RAYCAST on decorative & instanced meshes,
 * frustumCulled={false} on InstancedMesh, disposeObjectTree on unmount, <= 15 Hz HUD throttle.
 */
export const CometBolideScene: React.FC<CometBolideSceneProps> = ({ subMode: propSubMode }) => {
  const storeSubMode = useCometBolideStore((s) => s.subMode);
  const activeSubMode = propSubMode ? normalizeCometBolideSubMode(propSubMode) : storeSubMode;

  const cometTargetId = useCometBolideStore((s) => s.cometTargetId);
  const solarDistanceAu = useCometBolideStore((s) => s.solarDistanceAu);
  const philaeActive = useCometBolideStore((s) => s.philaeActive);
  const philaeHarpoonsArmed = useCometBolideStore((s) => s.philaeHarpoonsArmed);
  const meteorStreamId = useCometBolideStore((s) => s.meteorStreamId);
  const streamNodeOffsetDeg = useCometBolideStore((s) => s.streamNodeOffsetDeg);
  const streamFilamentDensity = useCometBolideStore((s) => s.streamFilamentDensity);
  const bolideDiameterM = useCometBolideStore((s) => s.bolideDiameterM);
  const bolideVelocityKmS = useCometBolideStore((s) => s.bolideVelocityKmS);
  const bolideEntryAngleDeg = useCometBolideStore((s) => s.bolideEntryAngleDeg);
  const bolideComposition = useCometBolideStore((s) => s.bolideComposition);
  const bolideObserverRangeKm = useCometBolideStore((s) => s.bolideObserverRangeKm);

  const rootRef = useRef<THREE.Group>(null);
  const cometSpinGroupRef = useRef<THREE.Group>(null);
  const jetMeshRef = useRef<THREE.InstancedMesh>(null);
  const boulderMeshRef = useRef<THREE.InstancedMesh>(null);
  const philaeGroupRef = useRef<THREE.Group>(null);
  const streamDustRef = useRef<THREE.InstancedMesh>(null);
  const earthMeshRef = useRef<THREE.Mesh>(null);
  const fireballRef = useRef<THREE.Mesh>(null);
  const shockRingRef = useRef<THREE.Mesh>(null);
  const debrisRef = useRef<THREE.InstancedMesh>(null);

  const philaeElapsedRef = useRef(0);
  const bolidePhaseRef = useRef(0);
  const hudThrottle = useMemo(() => createHudThrottle(67), []);

  // Pre-allocated scratch helpers (zero allocations inside useFrame)
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorScratch = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    philaeElapsedRef.current = 0;
  }, [philaeActive, philaeHarpoonsArmed]);

  const cometSim = useMemo(
    () => simulateCometNucleus(cometTargetId, solarDistanceAu, 15),
    [cometTargetId, solarDistanceAu]
  );
  const philaeSim = useMemo(
    () => simulatePhilaeBounce(philaeHarpoonsArmed),
    [philaeHarpoonsArmed]
  );
  const streamSim = useMemo(
    () => simulateMeteoroidStream(meteorStreamId, streamNodeOffsetDeg, streamFilamentDensity),
    [meteorStreamId, streamNodeOffsetDeg, streamFilamentDensity]
  );
  const bolideSim = useMemo(
    () =>
      simulateBolideEntry({
        diameterM: bolideDiameterM,
        velocityKmS: bolideVelocityKmS,
        entryAngleDeg: bolideEntryAngleDeg,
        composition: bolideComposition,
        observerRangeKm: bolideObserverRangeKm,
      }),
    [bolideDiameterM, bolideVelocityKmS, bolideEntryAngleDeg, bolideComposition, bolideObserverRangeKm]
  );

  // Build sculpted comet BufferGeometry whenever preset changes, and dispose old geometry
  const nucleusGeo = useMemo(() => {
    const data = buildCometNucleusGeometryData(cometTargetId, 38, 56);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
    geo.setIndex(new THREE.BufferAttribute(data.indices, 1));
    return geo;
  }, [cometTargetId]);

  useEffect(() => {
    return () => {
      nucleusGeo.dispose();
    };
  }, [nucleusGeo]);

  // Philae 3-hop trajectory line geometry
  const philaeTrajectoryGeo = useMemo(() => {
    const ptsCount = 48;
    const arr = new Float32Array(ptsCount * 3);
    for (let i = 0; i < ptsCount; i++) {
      const t = (i / (ptsCount - 1)) * philaeSim.totalDurationS;
      const st = evaluatePhilaeAtTime(philaeSim, t);
      arr[i * 3] = st.xNorm * 2.1;
      arr[i * 3 + 1] = st.yNorm * 1.8;
      arr[i * 3 + 2] = st.zNorm * 1.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return geo;
  }, [philaeSim]);

  useEffect(() => {
    return () => {
      philaeTrajectoryGeo.dispose();
    };
  }, [philaeTrajectoryGeo]);

  // Meteoroid stream orbital tube line geometry
  const streamOrbitLineObj = useMemo(() => {
    const pts = streamSim.orbitPoints;
    const arr = new Float32Array((pts.length + 1) * 3);
    for (let i = 0; i < pts.length; i++) {
      arr[i * 3] = pts[i].x;
      arr[i * 3 + 1] = pts[i].y;
      arr[i * 3 + 2] = pts[i].z;
    }
    if (pts.length > 0) {
      arr[pts.length * 3] = pts[0].x;
      arr[pts.length * 3 + 1] = pts[0].y;
      arr[pts.length * 3 + 2] = pts[0].z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.LineBasicMaterial({
      color: streamSim.streamColorHex,
      transparent: true,
      opacity: 0.72,
    });
    const line = new THREE.Line(geo, mat);
    line.raycast = NOOP_RAYCAST;
    line.frustumCulled = false;
    return { geo, mat, line };
  }, [streamSim]);

  useEffect(() => {
    return () => {
      streamOrbitLineObj.geo.dispose();
      streamOrbitLineObj.mat.dispose();
    };
  }, [streamOrbitLineObj]);

  // Shared GPU geometries & materials (subdued luminance < 0.78)
  const gpu = useMemo(() => {
    const nucleusMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.06,
    });

    const boulderGeo = new THREE.DodecahedronGeometry(0.065, 0);
    const boulderMat = new THREE.MeshStandardMaterial({
      color: '#6b645c',
      roughness: 0.92,
      metalness: 0.05,
    });

    const jetGeo = new THREE.SphereGeometry(0.048, 8, 6);
    const jetMat = new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });

    const comaGeo = new THREE.SphereGeometry(3.2, 24, 18);
    const comaMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });

    const ionTailGeo = new THREE.ConeGeometry(1.15, 9.5, 20, 1, true);
    ionTailGeo.rotateZ(Math.PI * 0.5);
    const ionTailMat = new THREE.MeshBasicMaterial({
      color: '#2563eb',
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Philae lander materials
    const philaeBodyGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.12, 6);
    const philaeBodyMat = new THREE.MeshStandardMaterial({
      color: '#b48a3e',
      metalness: 0.65,
      roughness: 0.35,
    });
    const philaeLegGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.24, 6);
    const philaeLegMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      metalness: 0.5,
      roughness: 0.4,
    });
    const philaePathMat = new THREE.LineBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.72,
    });

    // Meteoroid stream materials
    const sunGeo = new THREE.SphereGeometry(0.48, 20, 16);
    const sunMat = new THREE.MeshBasicMaterial({
      color: '#ca8a04',
    });
    const earthRingGeo = new THREE.RingGeometry(2.17, 2.23, 64);
    earthRingGeo.rotateX(-Math.PI / 2);
    const earthRingMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const earthGeo = new THREE.SphereGeometry(0.2, 16, 12);
    const earthMat = new THREE.MeshStandardMaterial({
      color: '#2563eb',
      roughness: 0.45,
      metalness: 0.1,
    });
    const streamDustGeo = new THREE.SphereGeometry(0.042, 6, 6);
    const streamDustMat = new THREE.MeshBasicMaterial({
      color: '#cbd5e1',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });

    // Bolide entry curved atmospheric limb (120 -> 0 km)
    const groundSphereGeo = new THREE.SphereGeometry(18.0, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.36);
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#1e3a4c',
      roughness: 0.85,
      metalness: 0.05,
    });
    const atmoShellGeo = new THREE.SphereGeometry(19.9, 44, 28, 0, Math.PI * 2, 0, Math.PI * 0.36);
    const atmoShellMat = new THREE.MeshBasicMaterial({
      color: '#0ea5e9',
      transparent: true,
      opacity: 0.16,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const fireballGeo = new THREE.SphereGeometry(0.28, 16, 14);
    const fireballMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.88,
    });
    const shockRingGeo = new THREE.RingGeometry(0.82, 1.0, 48);
    shockRingGeo.rotateX(-Math.PI / 2);
    const shockRingMat = new THREE.MeshBasicMaterial({
      color: '#fb7185',
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const trailGeo = new THREE.CylinderGeometry(0.03, 0.12, 5.8, 12);
    const trailMat = new THREE.MeshBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const debrisGeo = new THREE.OctahedronGeometry(0.06, 0);
    const debrisMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    });

    return {
      nucleusMat,
      boulderGeo,
      boulderMat,
      jetGeo,
      jetMat,
      comaGeo,
      comaMat,
      ionTailGeo,
      ionTailMat,
      philaeBodyGeo,
      philaeBodyMat,
      philaeLegGeo,
      philaeLegMat,
      philaePathMat,
      sunGeo,
      sunMat,
      earthRingGeo,
      earthRingMat,
      earthGeo,
      earthMat,
      streamDustGeo,
      streamDustMat,
      groundSphereGeo,
      groundMat,
      atmoShellGeo,
      atmoShellMat,
      fireballGeo,
      fireballMat,
      shockRingGeo,
      shockRingMat,
      trailGeo,
      trailMat,
      debrisGeo,
      debrisMat,
    };
  }, []);

  // Populate static boulder scatter on comet surface once per target change
  useEffect(() => {
    const mesh = boulderMeshRef.current;
    if (!mesh || typeof mesh.setMatrixAt !== 'function') return;
    mesh.count = BOULDER_COUNT;
    for (let i = 0; i < BOULDER_COUNT; i++) {
      const u = seeded01(i * 5 + 1);
      const v = seeded01(i * 5 + 2);
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const dx = Math.sin(phi) * Math.cos(theta);
      const dy = Math.cos(phi);
      const dz = Math.sin(phi) * Math.sin(theta);
      const r = 1.15;
      dummy.position.set(dx * r, dy * r, dz * r);
      dummy.rotation.set(u * 3.1, v * 3.1, (u + v) * 2.0);
      dummy.scale.setScalar(0.55 + seeded01(i * 5 + 3) * 0.9);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [cometTargetId, dummy]);

  // Full GPU cleanup on unmount
  useEffect(() => {
    const rootNode = rootRef.current;
    return () => {
      if (rootNode && typeof (rootNode as unknown as { traverse?: unknown }).traverse === 'function') {
        disposeObjectTree(rootNode);
      }
      gpu.nucleusMat.dispose();
      gpu.boulderGeo.dispose();
      gpu.boulderMat.dispose();
      gpu.jetGeo.dispose();
      gpu.jetMat.dispose();
      gpu.comaGeo.dispose();
      gpu.comaMat.dispose();
      gpu.ionTailGeo.dispose();
      gpu.ionTailMat.dispose();
      gpu.philaeBodyGeo.dispose();
      gpu.philaeBodyMat.dispose();
      gpu.philaeLegGeo.dispose();
      gpu.philaeLegMat.dispose();
      gpu.philaePathMat.dispose();
      gpu.sunGeo.dispose();
      gpu.sunMat.dispose();
      gpu.earthRingGeo.dispose();
      gpu.earthRingMat.dispose();
      gpu.earthGeo.dispose();
      gpu.earthMat.dispose();
      gpu.streamDustGeo.dispose();
      gpu.streamDustMat.dispose();
      gpu.groundSphereGeo.dispose();
      gpu.groundMat.dispose();
      gpu.atmoShellGeo.dispose();
      gpu.atmoShellMat.dispose();
      gpu.fireballGeo.dispose();
      gpu.fireballMat.dispose();
      gpu.shockRingGeo.dispose();
      gpu.shockRingMat.dispose();
      gpu.trailGeo.dispose();
      gpu.trailMat.dispose();
      gpu.debrisGeo.dispose();
      gpu.debrisMat.dispose();
    };
  }, [gpu]);

  const philaeLineObj = useMemo(() => {
    const line = new THREE.Line(philaeTrajectoryGeo, gpu.philaePathMat);
    line.raycast = NOOP_RAYCAST;
    line.frustumCulled = false;
    return line;
  }, [philaeTrajectoryGeo, gpu.philaePathMat]);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, Math.max(0.001, delta));
    const elapsed = state.clock?.elapsedTime ?? 0;

    if (activeSubMode === 'comet_nucleus') {
      if (cometSpinGroupRef.current?.rotation) {
        const spinSpeed = 12 / Math.max(3, COMET_PRESETS[cometTargetId].rotationPeriodHours);
        cometSpinGroupRef.current.rotation.y += dt * 0.14 * spinSpeed;
      }

      // Animate sunlit cliff sublimation jets
      const jMesh = jetMeshRef.current;
      if (jMesh && typeof jMesh.setMatrixAt === 'function') {
        jMesh.count = JET_PARTICLE_COUNT;
        const jetCount = Math.max(1, cometSim.jets.length);
        for (let i = 0; i < JET_PARTICLE_COUNT; i++) {
          const jet = cometSim.jets[i % jetCount];
          const phase = (elapsed * (0.45 + jet.intensity * 0.55) + seeded01(i * 7 + 1)) % 1;
          const spread = 0.08 + phase * 0.42;
          const jx = (seeded01(i * 7 + 2) - 0.5) * spread;
          const jy = (seeded01(i * 7 + 3) - 0.5) * spread;
          const jz = (seeded01(i * 7 + 4) - 0.5) * spread;
          const reach = 1.15 + phase * (1.2 + Math.min(3.5, jet.intensity * 2.2));
          dummy.position.set(jet.nx * reach + jx, jet.ny * reach + jy, jet.nz * reach + jz);
          const particleScale = (0.35 + (1 - phase) * 0.85) * Math.min(1.6, 0.25 + jet.intensity * 1.4);
          dummy.scale.setScalar(jet.sunlitFactor > 0.05 ? particleScale : 0.05);
          dummy.updateMatrix();
          jMesh.setMatrixAt(i, dummy.matrix);

          if (jet.species === 'CO2') colorScratch.set('#67e8f9');
          else if (jet.species === 'Na') colorScratch.set('#f59e0b');
          else colorScratch.set('#60a5fa');
          jMesh.setColorAt(i, colorScratch);
        }
        jMesh.instanceMatrix.needsUpdate = true;
        if (jMesh.instanceColor) jMesh.instanceColor.needsUpdate = true;
      }

      // Animate Philae 3-hop bounce
      if (philaeActive) {
        philaeElapsedRef.current = Math.min(
          philaeSim.totalDurationS,
          philaeElapsedRef.current + dt * 520
        );
      }
      if (philaeGroupRef.current?.position) {
        const pState = evaluatePhilaeAtTime(philaeSim, philaeElapsedRef.current);
        philaeGroupRef.current.position.set(pState.xNorm * 2.1, pState.yNorm * 1.8, pState.zNorm * 1.4);
        philaeGroupRef.current.rotation.y = elapsed * (pState.settled ? 0 : 0.9);
      }

      const nowMs = typeof performance !== 'undefined' ? performance.now() : elapsed * 1000;
      hudThrottle.maybeEmit(nowMs, () => {
        if (philaeActive) {
          useCometBolideStore.getState().setPhilaeElapsedS(philaeElapsedRef.current);
        }
      });
    } else if (activeSubMode === 'meteoroid_stream') {
      const dustMesh = streamDustRef.current;
      const pts = streamSim.orbitPoints;
      if (dustMesh && typeof dustMesh.setMatrixAt === 'function' && pts.length > 1) {
        dustMesh.count = STREAM_DUST_COUNT;
        const nPts = pts.length;
        for (let i = 0; i < STREAM_DUST_COUNT; i++) {
          const frac = ((elapsed * 0.055 + seeded01(i * 3 + 1)) % 1) * nPts;
          const idx0 = Math.floor(frac) % nPts;
          const idx1 = (idx0 + 1) % nPts;
          const alpha = frac - Math.floor(frac);
          const p0 = pts[idx0];
          const p1 = pts[idx1];
          const tubeJitter = 0.08 + Math.min(0.28, streamFilamentDensity * 0.05);
          const ox = (seeded01(i * 3 + 2) - 0.5) * tubeJitter;
          const oy = (seeded01(i * 3 + 3) - 0.5) * tubeJitter;
          const oz = (seeded01(i * 5 + 4) - 0.5) * tubeJitter;
          dummy.position.set(
            p0.x + (p1.x - p0.x) * alpha + ox,
            p0.y + (p1.y - p0.y) * alpha + oy,
            p0.z + (p1.z - p0.z) * alpha + oz
          );
          dummy.scale.setScalar(0.6 + seeded01(i * 2 + 7) * 0.8);
          dummy.updateMatrix();
          dustMesh.setMatrixAt(i, dummy.matrix);
        }
        dustMesh.instanceMatrix.needsUpdate = true;
      }

      if (earthMeshRef.current?.position) {
        const ang = (streamSim.solarLongitudeDeg * Math.PI) / 180 + Math.sin(elapsed * 0.35) * 0.06;
        earthMeshRef.current.position.set(2.2 * Math.cos(ang), 0, 2.2 * Math.sin(ang));
      }
    } else {
      // Bolide entry 120 -> 0 km
      bolidePhaseRef.current = (bolidePhaseRef.current + dt * 0.28) % 1;
      const prog = bolidePhaseRef.current;

      const burstFrac = Math.max(0.15, Math.min(0.92, (120 - bolideSim.airburstAltitudeKm) / 120));
      const altKm = 120 * (1 - prog);
      const yWorld = -1.2 + (altKm / 120) * 4.4;
      const angleRad = (bolideEntryAngleDeg * Math.PI) / 180;
      const xWorld = -3.4 + (prog / Math.max(0.15, Math.sin(angleRad) + 0.35)) * 4.2;

      if (fireballRef.current?.position) {
        fireballRef.current.position.set(xWorld, yWorld, 0);
        const burstPulse = Math.exp(-Math.pow((prog - burstFrac) / 0.08, 2));
        const scale = 0.65 + burstPulse * 2.6;
        fireballRef.current.scale.setScalar(scale);
      }

      if (shockRingRef.current?.position) {
        const afterBurst = Math.max(0, prog - burstFrac);
        const ringScale = 0.25 + afterBurst * 8.5;
        const burstY = -1.2 + (bolideSim.airburstAltitudeKm / 120) * 4.4;
        const burstX = -3.4 + (burstFrac / Math.max(0.15, Math.sin(angleRad) + 0.35)) * 4.2;
        shockRingRef.current.position.set(burstX, Math.max(-1.05, burstY - afterBurst * 2.2), 0);
        shockRingRef.current.scale.setScalar(ringScale);
        shockRingRef.current.visible = afterBurst > 0.01;
      }

      if (debrisRef.current && typeof debrisRef.current.setMatrixAt === 'function') {
        debrisRef.current.count = DEBRIS_COUNT;
        const afterBurst = Math.max(0, prog - burstFrac);
        const burstY = -1.2 + (bolideSim.airburstAltitudeKm / 120) * 4.4;
        const burstX = -3.4 + (burstFrac / Math.max(0.15, Math.sin(angleRad) + 0.35)) * 4.2;
        for (let i = 0; i < DEBRIS_COUNT; i++) {
          const sx = (seeded01(i * 4 + 1) - 0.5) * 2.0;
          const sy = (seeded01(i * 4 + 2) - 0.5) * 1.6;
          const sz = (seeded01(i * 4 + 3) - 0.5) * 2.0;
          dummy.position.set(
            burstX + sx * afterBurst * 3.8,
            burstY + sy * afterBurst * 2.6 - afterBurst * 1.5,
            sz * afterBurst * 3.8
          );
          dummy.scale.setScalar(afterBurst > 0.01 ? (1 - afterBurst * 0.7) * 1.1 : 0.01);
          dummy.updateMatrix();
          debrisRef.current.setMatrixAt(i, dummy.matrix);
        }
        debrisRef.current.instanceMatrix.needsUpdate = true;
      }

      const nowMs = typeof performance !== 'undefined' ? performance.now() : elapsed * 1000;
      hudThrottle.maybeEmit(nowMs, () => {
        useCometBolideStore.getState().setBolidePlaybackProgress(prog);
      });
    }
  });

  const comaScale = 0.65 + Math.min(1.8, Math.sqrt(cometSim.totalFluxNormalized) * 0.6);

  return (
    <group ref={rootRef} name="comet-bolide-3d-scene">
      <ambientLight intensity={0.42} />
      <directionalLight position={[12, 5, 8]} intensity={1.35} color="#fff7ed" />

      {/* Sub-mode 1: Comet Nucleus (67P / 1P / 109P / 3200 Phaethon) + Jets + Philae */}
      <group visible={activeSubMode === 'comet_nucleus'}>
        <group ref={cometSpinGroupRef}>
          <mesh
            geometry={nucleusGeo}
            material={gpu.nucleusMat}
            raycast={NOOP_RAYCAST}
          />
          <instancedMesh
            ref={boulderMeshRef}
            args={[gpu.boulderGeo, gpu.boulderMat, BOULDER_COUNT]}
            frustumCulled={false}
            raycast={NOOP_RAYCAST}
          />
          <instancedMesh
            ref={jetMeshRef}
            args={[gpu.jetGeo, gpu.jetMat, JET_PARTICLE_COUNT]}
            frustumCulled={false}
            raycast={NOOP_RAYCAST}
          />
        </group>

        {/* Coma & Anti-Solar Ion Tail */}
        <mesh
          geometry={gpu.comaGeo}
          material={gpu.comaMat}
          scale={comaScale}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          geometry={gpu.ionTailGeo}
          material={gpu.ionTailMat}
          position={[-5.2, -0.4, -1.6]}
          scale={[1, comaScale * 0.8, comaScale * 0.8]}
          raycast={NOOP_RAYCAST}
        />

        {/* Philae Lander + 3-Hop Trajectory */}
        <primitive object={philaeLineObj} />
        <group ref={philaeGroupRef} visible={philaeActive}>
          <mesh geometry={gpu.philaeBodyGeo} material={gpu.philaeBodyMat} raycast={NOOP_RAYCAST} />
          <mesh
            geometry={gpu.philaeLegGeo}
            material={gpu.philaeLegMat}
            position={[-0.12, -0.11, 0.08]}
            rotation={[0.35, 0, -0.45]}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            geometry={gpu.philaeLegGeo}
            material={gpu.philaeLegMat}
            position={[0.12, -0.11, 0.08]}
            rotation={[0.35, 0, 0.45]}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            geometry={gpu.philaeLegGeo}
            material={gpu.philaeLegMat}
            position={[0, -0.11, -0.14]}
            rotation={[-0.45, 0, 0]}
            raycast={NOOP_RAYCAST}
          />
        </group>
      </group>

      {/* Sub-mode 2: Heliocentric Meteoroid Stream Crossing Earth's Orbit */}
      <group visible={activeSubMode === 'meteoroid_stream'}>
        <mesh geometry={gpu.sunGeo} material={gpu.sunMat} raycast={NOOP_RAYCAST} />
        <mesh geometry={gpu.earthRingGeo} material={gpu.earthRingMat} raycast={NOOP_RAYCAST} />
        <mesh
          ref={earthMeshRef}
          geometry={gpu.earthGeo}
          material={gpu.earthMat}
          position={[streamSim.earthEncounterPoint.x, 0, streamSim.earthEncounterPoint.z]}
          raycast={NOOP_RAYCAST}
        />
        <primitive object={streamOrbitLineObj.line} />
        <instancedMesh
          ref={streamDustRef}
          args={[gpu.streamDustGeo, gpu.streamDustMat, STREAM_DUST_COUNT]}
          frustumCulled={false}
          raycast={NOOP_RAYCAST}
        />
      </group>

      {/* Sub-mode 3: Bolide Atmospheric Entry (120 -> 0 km) + Airburst & Shockwave */}
      <group visible={activeSubMode === 'bolide_entry'}>
        <mesh
          geometry={gpu.groundSphereGeo}
          material={gpu.groundMat}
          position={[0, -19.2, 0]}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          geometry={gpu.atmoShellGeo}
          material={gpu.atmoShellMat}
          position={[0, -19.2, 0]}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          geometry={gpu.trailGeo}
          material={gpu.trailMat}
          position={[-1.5, 1.2, 0]}
          rotation={[0, 0, -((90 - bolideEntryAngleDeg) * Math.PI) / 180]}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          ref={fireballRef}
          geometry={gpu.fireballGeo}
          material={gpu.fireballMat}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          ref={shockRingRef}
          geometry={gpu.shockRingGeo}
          material={gpu.shockRingMat}
          raycast={NOOP_RAYCAST}
        />
        <instancedMesh
          ref={debrisRef}
          args={[gpu.debrisGeo, gpu.debrisMat, DEBRIS_COUNT]}
          frustumCulled={false}
          raycast={NOOP_RAYCAST}
        />
      </group>
    </group>
  );
};

export default CometBolideScene;
