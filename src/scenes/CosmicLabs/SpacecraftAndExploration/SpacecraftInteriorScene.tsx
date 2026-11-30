import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AssetManager } from '@/engine/assets/AssetManager';
import {
  disposeObjectTree,
  NOOP_RAYCAST,
} from '@/engine/three/sceneCleanup';
import { createHudThrottle } from '@/engine/performance/hudThrottle';
import { JWST_HEX_SEGMENTS } from '@/simulation/cosmic/AdvancedAstrophysicsEngine';
import {
  CUPOLA_WINDOWS,
  JWST_INSTRUMENT_IDS,
  evaluateJwstTma,
  normalizeSpacecraftSubMode,
  type SpacecraftSubModeInput,
} from '@/simulation/cosmic/SpacecraftInteriorPhysics';
import { useSpacecraftInteriorStore } from '@/stores/labs/useSpacecraftInteriorStore';

export interface SpacecraftInteriorSceneProps {
  subMode?: SpacecraftSubModeInput;
}

const STAR_COUNT = 1200;

function seeded01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * 3D WebGL scene for Waves 52-53 Spacecraft Interiors:
 * - ISS 7-Window Cupola Observation Dome + Curved Earth Limb + Aurora + Canadarm2
 * - JWST Three-Mirror Anastigmat (TMA) 18-Hex Optical Bench + 5-Layer Kapton Sunshield
 *
 * Invariants:
 * - 0 dynamic point or spot lights (ambient + hemisphere + directional only)
 * - Surface & emissive luminance < 0.78 (below Bloom threshold)
 * - NOOP_RAYCAST on decorative & instanced meshes
 * - disposeObjectTree GPU cleanup on unmount
 * - createHudThrottle <= 15 Hz for store sync
 */
export const SpacecraftInteriorScene: React.FC<SpacecraftInteriorSceneProps> = ({
  subMode: propSubMode,
}) => {
  const storeSubMode = useSpacecraftInteriorStore((s) => s.subMode);
  const activeSubMode = propSubMode
    ? normalizeSpacecraftSubMode(propSubMode)
    : storeSubMode;

  const shuttersClosed = useSpacecraftInteriorStore((s) => s.shuttersClosed);
  const focalMm = useSpacecraftInteriorStore((s) => s.focalMm);
  const orbitPhase = useSpacecraftInteriorStore((s) => s.orbitPhase);
  const autoOrbit = useSpacecraftInteriorStore((s) => s.autoOrbit);
  const canadarmJointsDeg = useSpacecraftInteriorStore((s) => s.canadarmJointsDeg);

  const instrumentId = useSpacecraftInteriorStore((s) => s.instrumentId);
  const segments = useSpacecraftInteriorStore((s) => s.segments);
  const collectivePistonNm = useSpacecraftInteriorStore((s) => s.collectivePistonNm);
  const collectiveTipTiltUrad = useSpacecraftInteriorStore((s) => s.collectiveTipTiltUrad);
  const collectiveClockDeg = useSpacecraftInteriorStore((s) => s.collectiveClockDeg);
  const collectiveRadialMm = useSpacecraftInteriorStore((s) => s.collectiveRadialMm);

  const rootRef = useRef<THREE.Group>(null);
  const earthGroupRef = useRef<THREE.Group>(null);
  const cloudsRef = useRef<THREE.Mesh>(null);
  const shutterRefs = useRef<Array<THREE.Mesh | null>>([]);
  const lensBarrelRef = useRef<THREE.Mesh>(null);
  const canadarmShoulderRef = useRef<THREE.Group>(null);
  const canadarmElbowRef = useRef<THREE.Group>(null);
  const hexInstancedRef = useRef<THREE.InstancedMesh>(null);
  const tmaBeamGroupRef = useRef<THREE.Group>(null);

  const hudThrottle = useMemo(() => createHudThrottle(80), []);
  const orbitPhaseRef = useRef(orbitPhase);
  orbitPhaseRef.current = orbitPhase;

  // Scratch objects pre-allocated once per component mount (zero allocations inside useFrame)
  const scratch = useMemo(
    () => ({
      dummy: new THREE.Object3D(),
      baseQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)),
      tiltQuat: new THREE.Quaternion(),
      rollQuat: new THREE.Quaternion(),
      axis: new THREE.Vector3(1, 0, 0),
      rollAxis: new THREE.Vector3(0, 0, 1),
      color: new THREE.Color(),
    }),
    []
  );

  // Shared AssetManager textures (never disposed by disposeObjectTree)
  const assets = useMemo(() => AssetManager.getInstance(), []);
  const earthDayMap = useMemo(() => assets.loadTexture('earth_day'), [assets]);
  const earthNightMap = useMemo(() => assets.getEarthNightMap(), [assets]);
  const earthCloudsMap = useMemo(() => assets.getEarthCloudsMap(), [assets]);
  const kaptonGoldMap = useMemo(() => assets.getKaptonFoilMap('gold'), [assets]);
  const kaptonSilverMap = useMemo(() => assets.getKaptonFoilMap('silver'), [assets]);
  const hullMap = useMemo(() => assets.getAerospaceHullMap(), [assets]);

  const jwstState = useMemo(
    () =>
      evaluateJwstTma({
        instrumentId,
        segments,
        collectivePistonNm,
        collectiveTipTiltUrad,
        collectiveClockDeg,
        collectiveRadialMm,
      }),
    [
      instrumentId,
      segments,
      collectivePistonNm,
      collectiveTipTiltUrad,
      collectiveClockDeg,
      collectiveRadialMm,
    ]
  );

  // Locally owned geometries & starfield
  const localGpu = useMemo(() => {
    const starPos = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      const u = seeded01(i * 3 + 1);
      const v = seeded01(i * 3 + 2);
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = 115 + seeded01(i * 3 + 3) * 25;
      starPos[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starsMat = new THREE.PointsMaterial({
      color: '#cbd5e1',
      size: 0.42,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });

    const hexGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.08, 6);
    hexGeo.rotateX(Math.PI / 2);

    const sunshieldPts = new Float32Array([
      0, 0, 5.4,
      3.5, 0, 0.9,
      1.8, 0, -4.7,
      -1.8, 0, -4.7,
      -3.5, 0, 0.9,
    ]);
    const sunshieldGeo = new THREE.BufferGeometry();
    sunshieldGeo.setAttribute('position', new THREE.BufferAttribute(sunshieldPts, 3));
    sunshieldGeo.setAttribute(
      'uv',
      new THREE.BufferAttribute(
        new Float32Array([0.5, 1, 1, 0.55, 0.75, 0, 0.25, 0, 0, 0.55]),
        2
      )
    );
    sunshieldGeo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4]);
    sunshieldGeo.computeVertexNormals();

    return { starsGeo, starsMat, hexGeo, sunshieldGeo };
  }, []);

  // Apply NOOP_RAYCAST on all decorative & instanced meshes
  useLayoutEffect(() => {
    rootRef.current?.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        obj.raycast = NOOP_RAYCAST;
      }
    });
  }, [activeSubMode]);

  // Update 18 JWST hexagonal segment transforms whenever 6-DOF alignment state changes
  useLayoutEffect(() => {
    const inst = hexInstancedRef.current;
    if (!inst) return;
    const focalLength = 4.2;
    const scaleXY = 0.58;

    for (let i = 0; i < JWST_HEX_SEGMENTS.length; i++) {
      const seg = jwstState.segments[i];
      const px = seg.xMeters * scaleXY + seg.radialMm * 0.014;
      const py = seg.yMeters * scaleXY;
      const radialDist = Math.hypot(px, py);
      const parabolicZ = (radialDist * radialDist) / (4 * focalLength);
      const pistonZ = seg.pistonNm * 0.00045;

      scratch.dummy.position.set(px, py, parabolicZ + pistonZ);
      scratch.dummy.quaternion.copy(scratch.baseQuat);

      if (radialDist > 1e-4) {
        scratch.axis.set(-py / radialDist, px / radialDist, 0).normalize();
        const slope = Math.atan2(radialDist, 2 * focalLength);
        scratch.tiltQuat.setFromAxisAngle(scratch.axis, slope);
        scratch.dummy.quaternion.premultiply(scratch.tiltQuat);
      }

      const tipRad = seg.tipUrad * 0.004;
      const tiltRad = seg.tiltUrad * 0.004;
      if (Math.abs(tipRad) > 1e-5 || Math.abs(tiltRad) > 1e-5) {
        scratch.axis.set(1, 0, 0);
        scratch.tiltQuat.setFromAxisAngle(scratch.axis, tipRad);
        scratch.dummy.quaternion.premultiply(scratch.tiltQuat);
        scratch.axis.set(0, 1, 0);
        scratch.tiltQuat.setFromAxisAngle(scratch.axis, tiltRad);
        scratch.dummy.quaternion.premultiply(scratch.tiltQuat);
      }

      if (Math.abs(seg.clockDeg) > 1e-4) {
        scratch.rollQuat.setFromAxisAngle(
          scratch.rollAxis,
          (seg.clockDeg * Math.PI) / 180
        );
        scratch.dummy.quaternion.premultiply(scratch.rollQuat);
      }

      scratch.dummy.scale.set(1, 1, 1);
      scratch.dummy.updateMatrix();
      inst.setMatrixAt(i, scratch.dummy.matrix);

      // Subtle amber-gold shift on misaligned segments (kept below Bloom threshold)
      const segError = Math.hypot(seg.pistonNm, seg.tipUrad * 40, seg.tiltUrad * 40);
      if (segError > 250) {
        scratch.color.set('#d97706');
      } else {
        scratch.color.set('#eab308');
      }
      inst.setColorAt(i, scratch.color);
    }

    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
  }, [jwstState, scratch]);

  // Cleanup locally owned GPU resources on unmount
  useEffect(() => {
    const root = rootRef.current;
    return () => {
      hudThrottle.reset();
      if (root) {
        disposeObjectTree(root);
      }
      localGpu.starsGeo.dispose();
      localGpu.starsMat.dispose();
      localGpu.hexGeo.dispose();
      localGpu.sunshieldGeo.dispose();
    };
  }, [hudThrottle, localGpu]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const nowMs = state.clock.elapsedTime * 1000;

    if (activeSubMode === 'iss_cupola') {
      if (autoOrbit) {
        const nextPhase = (orbitPhaseRef.current + dt * 0.015) % 1;
        orbitPhaseRef.current = nextPhase;
        hudThrottle.maybeEmit(nowMs, () => {
          useSpacecraftInteriorStore.getState().setOrbitPhase(nextPhase);
        });
      }

      if (earthGroupRef.current) {
        earthGroupRef.current.rotation.y = orbitPhaseRef.current * Math.PI * 2;
        earthGroupRef.current.rotation.z = THREE.MathUtils.degToRad(22);
      }
      if (cloudsRef.current) {
        cloudsRef.current.rotation.y += dt * 0.012;
      }

      // Smoothly animate 7 meteoroid shutter doors
      for (let i = 0; i < CUPOLA_WINDOWS.length; i++) {
        const mesh = shutterRefs.current[i];
        if (!mesh) continue;
        const closed = Boolean(shuttersClosed[i]);
        const targetScale = closed ? 1.0 : 0.06;
        mesh.scale.y = THREE.MathUtils.lerp(mesh.scale.y, targetScale, Math.min(1, dt * 10));
        mesh.visible = mesh.scale.y > 0.08;
      }

      // Scale telephoto camera lens barrel with 24..400mm focal setting
      if (lensBarrelRef.current) {
        const lensNorm = 0.5 + ((focalMm - 24) / (400 - 24)) * 1.4;
        lensBarrelRef.current.scale.y = THREE.MathUtils.lerp(
          lensBarrelRef.current.scale.y,
          lensNorm,
          Math.min(1, dt * 8)
        );
      }

      // Animate Canadarm2 joint angles
      if (canadarmShoulderRef.current) {
        const targetYaw = THREE.MathUtils.degToRad(canadarmJointsDeg[0] ?? 24);
        canadarmShoulderRef.current.rotation.y = THREE.MathUtils.lerp(
          canadarmShoulderRef.current.rotation.y,
          targetYaw,
          Math.min(1, dt * 5)
        );
      }
      if (canadarmElbowRef.current) {
        const targetPitch = THREE.MathUtils.degToRad((canadarmJointsDeg[2] ?? 62) * 0.5);
        canadarmElbowRef.current.rotation.z = THREE.MathUtils.lerp(
          canadarmElbowRef.current.rotation.z,
          targetPitch,
          Math.min(1, dt * 5)
        );
      }
    } else if (tmaBeamGroupRef.current) {
      const pulse = 0.96 + Math.sin(state.clock.elapsedTime * 2.2) * 0.04;
      tmaBeamGroupRef.current.scale.setScalar(pulse);
    }
  });

  return (
    <group ref={rootRef} name="spacecraft-interiors-root">
      {/* Zero dynamic pointLight or spotLight: ambient + hemisphere + directional key/fill only */}
      <ambientLight intensity={0.44} color="#dbeafe" />
      <hemisphereLight args={['#93c5fd', '#0f172a', 0.45]} />
      <directionalLight position={[14, 12, 10]} intensity={1.35} color="#fff7ed" />
      <directionalLight position={[-12, -8, -10]} intensity={0.35} color="#38bdf8" />

      <points geometry={localGpu.starsGeo} material={localGpu.starsMat} raycast={NOOP_RAYCAST} />

      {/* ===================================================================== */}
      {/* SUB-MODE 1: ISS 7-WINDOW CUPOLA DOME + EARTH LIMB + CANADARM2          */}
      {/* ===================================================================== */}
      {activeSubMode === 'iss_cupola' && (
        <group name="iss-cupola-assembly">
          {/* Curved LEO Earth Limb below Nadir Window */}
          <group ref={earthGroupRef} position={[0, -25.8, -1.5]}>
            <mesh raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[23.2, 64, 48]} />
              <meshStandardMaterial
                map={earthDayMap}
                roughness={0.78}
                metalness={0.05}
                emissive="#0c4a6e"
                emissiveIntensity={0.14}
              />
            </mesh>

            {/* Night-side city lights shell (sub-bloom luminance < 0.78) */}
            <mesh scale={1.003} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[23.2, 48, 36]} />
              <meshBasicMaterial
                map={earthNightMap}
                color="#b48a48"
                transparent
                opacity={0.42}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>

            {/* Moving Atmospheric Cloud Deck */}
            <mesh ref={cloudsRef} scale={1.012} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[23.2, 48, 36]} />
              <meshStandardMaterial
                map={earthCloudsMap}
                transparent
                opacity={0.55}
                roughness={0.9}
                depthWrite={false}
              />
            </mesh>

            {/* Atmosphere Limb Glow (below Bloom threshold) */}
            <mesh scale={1.028} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[23.2, 48, 36]} />
              <meshBasicMaterial
                color="#2563eb"
                transparent
                opacity={0.16}
                side={THREE.BackSide}
                depthWrite={false}
              />
            </mesh>

            {/* High-Latitude Aurora Borealis Oval Ring */}
            <mesh position={[0, 17.6, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
              <torusGeometry args={[14.8, 0.32, 12, 64]} />
              <meshStandardMaterial
                color="#10b981"
                emissive="#059669"
                emissiveIntensity={0.52}
                transparent
                opacity={0.58}
                roughness={0.5}
                depthWrite={false}
              />
            </mesh>
          </group>

          {/* Cupola 7-Window Aluminum Pressure Dome */}
          <group position={[0, 0.65, 0]}>
            {/* Outer Base Docking Collar (Tranquility Node 3 interface) */}
            <mesh position={[0, 0.55, 0]} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[2.35, 2.55, 0.42, 6, 1, true]} />
              <meshStandardMaterial
                map={hullMap}
                color="#cbd5e1"
                metalness={0.62}
                roughness={0.38}
                side={THREE.DoubleSide}
              />
            </mesh>

            {/* 6 Structural Trapezoidal Ribs & Radial Windows + Shutters */}
            {CUPOLA_WINDOWS.map((win, idx) => {
              const isNadir = win.kind === 'nadir';
              const azRad = (win.azimuthDeg * Math.PI) / 180;
              return (
                <group
                  key={win.id}
                  position={[win.center[0] * 1.45, win.center[1] * 1.15, win.center[2] * 1.45]}
                  rotation={
                    isNadir
                      ? [Math.PI / 2, 0, 0]
                      : [0, -azRad + Math.PI / 2, THREE.MathUtils.degToRad(-54)]
                  }
                >
                  {/* Structural Window Frame */}
                  <mesh raycast={NOOP_RAYCAST}>
                    <ringGeometry args={[isNadir ? 0.85 : 0.52, isNadir ? 1.12 : 0.72, isNadir ? 32 : 4]} />
                    <meshStandardMaterial
                      map={hullMap}
                      color="#94a3b8"
                      metalness={0.74}
                      roughness={0.34}
                      side={THREE.DoubleSide}
                    />
                  </mesh>

                  {/* Fused Silica Viewport Glass Pane */}
                  <mesh raycast={NOOP_RAYCAST}>
                    <circleGeometry args={[isNadir ? 0.84 : 0.51, isNadir ? 32 : 4]} />
                    <meshStandardMaterial
                      color="#bae6fd"
                      transparent
                      opacity={0.11}
                      roughness={0.08}
                      metalness={0.15}
                      side={THREE.DoubleSide}
                      depthWrite={false}
                    />
                  </mesh>

                  {/* Articulated Micrometeoroid Shutter Door */}
                  <mesh
                    ref={(el) => {
                      shutterRefs.current[idx] = el;
                    }}
                    position={[0, 0, -0.04]}
                    raycast={NOOP_RAYCAST}
                  >
                    <planeGeometry args={[isNadir ? 1.72 : 1.04, isNadir ? 1.72 : 1.04]} />
                    <meshStandardMaterial
                      map={hullMap}
                      color="#475569"
                      metalness={0.78}
                      roughness={0.36}
                      side={THREE.DoubleSide}
                    />
                  </mesh>
                </group>
              );
            })}

            {/* Interior Telephoto Camera Rig Mounted at Nadir Workstation */}
            <group position={[0.45, -0.35, 0.35]} rotation={[0.35, -0.4, 0]}>
              <mesh raycast={NOOP_RAYCAST}>
                <boxGeometry args={[0.26, 0.18, 0.2]} />
                <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
              </mesh>
              <mesh ref={lensBarrelRef} position={[0, -0.22, 0]} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.075, 0.085, 0.36, 18]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.82} roughness={0.22} />
              </mesh>
            </group>
          </group>

          {/* Canadarm2 Articulated Robotic Arm Outside Cupola */}
          <group position={[-2.9, -0.5, -1.2]} ref={canadarmShoulderRef}>
            <mesh raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.18, 0.22, 0.45, 16]} />
              <meshStandardMaterial map={kaptonGoldMap} color="#d97706" metalness={0.82} roughness={0.26} />
            </mesh>
            <mesh position={[1.15, 0.35, 0]} rotation={[0, 0, -1.25]} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.09, 0.09, 2.4, 14]} />
              <meshStandardMaterial map={hullMap} color="#cbd5e1" metalness={0.68} roughness={0.32} />
            </mesh>
            <group position={[2.25, 0.72, 0]} ref={canadarmElbowRef}>
              <mesh raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.14, 14, 12]} />
                <meshStandardMaterial map={kaptonGoldMap} color="#d97706" metalness={0.84} roughness={0.24} />
              </mesh>
              <mesh position={[0.95, -0.45, 0.2]} rotation={[0.2, 0, 1.15]} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.085, 0.085, 2.1, 14]} />
                <meshStandardMaterial map={hullMap} color="#cbd5e1" metalness={0.68} roughness={0.32} />
              </mesh>
              {/* LEE Latching End Effector */}
              <mesh position={[1.9, -0.88, 0.38]} rotation={[0.2, 0, 1.15]} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.14, 0.12, 0.34, 16]} />
                <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.28} />
              </mesh>
            </group>
          </group>
        </group>
      )}

      {/* ===================================================================== */}
      {/* SUB-MODE 2: JWST TMA 18-HEX OPTICAL BENCH + 5-LAYER KAPTON SUNSHIELD   */}
      {/* ===================================================================== */}
      {activeSubMode === 'jwst_tma' && (
        <group name="jwst-tma-optical-bench" position={[0, -0.35, 0]}>
          {/* 5-Layer Kapton Sunshield Deck (383 K Sunside -> 40 K Telescope Side) */}
          <group position={[0, -1.55, 0]}>
            {[0, 1, 2, 3, 4].map((layerIdx) => {
              const isSunside = layerIdx === 0;
              const yOffset = -layerIdx * 0.16;
              const scale = 1.0 + layerIdx * 0.028;
              return (
                <mesh
                  key={`kapton-layer-${layerIdx}`}
                  geometry={localGpu.sunshieldGeo}
                  position={[0, yOffset, 0]}
                  scale={[scale, 1, scale]}
                  raycast={NOOP_RAYCAST}
                >
                  <meshStandardMaterial
                    map={isSunside ? kaptonGoldMap : kaptonSilverMap}
                    color={isSunside ? '#d97706' : layerIdx === 4 ? '#cbd5e1' : '#94a3b8'}
                    metalness={0.86}
                    roughness={0.26}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              );
            })}
          </group>

          {/* 18-Segment Gold-Coated Beryllium Primary Mirror (InstancedMesh) */}
          <group position={[0, 1.55, 0]}>
            <instancedMesh
              ref={hexInstancedRef}
              args={[localGpu.hexGeo, undefined, JWST_HEX_SEGMENTS.length]}
              raycast={NOOP_RAYCAST}
            >
              <meshStandardMaterial
                color="#d97706"
                emissive="#78350f"
                emissiveIntensity={0.22}
                metalness={0.92}
                roughness={0.14}
              />
            </instancedMesh>

            {/* Primary Backplane Carbon-Composite Frame */}
            <mesh position={[0, 0, -0.18]} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[2.15, 2.25, 0.18, 6]} />
              <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.42} />
            </mesh>

            {/* Aft Optics Subsystem (AOS) Baffle & Tertiary M3 Housing */}
            <mesh position={[0, 0, -0.58]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.38, 0.48, 1.15, 16]} />
              <meshStandardMaterial color="#0f172a" metalness={0.72} roughness={0.35} />
            </mesh>

            {/* Secondary Mirror (M2) + 3 Tripod Struts */}
            <mesh position={[0, 0, 4.2]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.42, 0.42, 0.12, 24]} />
              <meshStandardMaterial
                color="#eab308"
                emissive="#78350f"
                emissiveIntensity={0.2}
                metalness={0.94}
                roughness={0.12}
              />
            </mesh>
            {[
              { pos: [0, 1.05, 2.1] as [number, number, number], rot: [0.46, 0, 0] as [number, number, number] },
              { pos: [-0.95, -0.92, 2.1] as [number, number, number], rot: [-0.42, 0, -0.44] as [number, number, number] },
              { pos: [0.95, -0.92, 2.1] as [number, number, number], rot: [-0.42, 0, 0.44] as [number, number, number] },
            ].map((strut, idx) => (
              <mesh
                key={`sm-strut-${idx}`}
                position={strut.pos}
                rotation={strut.rot}
                raycast={NOOP_RAYCAST}
              >
                <cylinderGeometry args={[0.04, 0.04, 4.65, 10]} />
                <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.32} />
              </mesh>
            ))}

            {/* ISIM 4-Instrument Bay (NIRCam, NIRSpec, MIRI 6.7K Cryocooler, NIRISS) */}
            <group position={[0, 0, -1.68]}>
              <mesh raycast={NOOP_RAYCAST}>
                <boxGeometry args={[1.65, 1.45, 0.72]} />
                <meshStandardMaterial map={hullMap} color="#334155" metalness={0.7} roughness={0.38} />
              </mesh>
              {JWST_INSTRUMENT_IDS.map((instKey, idx) => {
                  const isActive = instKey === jwstState.instrument.id;
                  const xPos = idx === 0 ? -0.48 : idx === 1 ? 0.48 : 0;
                  const yPos = idx === 2 ? -0.42 : idx === 3 ? 0.45 : 0.25;
                  return (
                    <mesh
                      key={instKey}
                      position={[xPos, yPos, -0.32]}
                      raycast={NOOP_RAYCAST}
                    >
                      <boxGeometry args={[0.36, 0.28, 0.26]} />
                      <meshStandardMaterial
                        color={isActive ? jwstState.instrument.accentHex : '#475569'}
                        emissive={isActive ? jwstState.instrument.accentHex : '#0f172a'}
                        emissiveIntensity={isActive ? 0.48 : 0.08}
                        metalness={0.55}
                        roughness={0.32}
                      />
                    </mesh>
                  );
                })}
            </group>

            {/* TMA Optical Ray-Trace Convergence Beams */}
            <group ref={tmaBeamGroupRef}>
              <mesh position={[0, 0, 2.1]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
                <coneGeometry args={[2.0, 4.2, 24, 1, true]} />
                <meshBasicMaterial
                  color={jwstState.coPhased ? jwstState.instrument.accentHex : '#f59e0b'}
                  transparent
                  opacity={0.12 + jwstState.strehlRatio * 0.14}
                  side={THREE.DoubleSide}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </mesh>
              <mesh position={[0, 0, 1.6]} rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
                <coneGeometry args={[0.38, 5.1, 18, 1, true]} />
                <meshBasicMaterial
                  color={jwstState.coPhased ? jwstState.instrument.accentHex : '#f59e0b'}
                  transparent
                  opacity={0.18 + jwstState.strehlRatio * 0.18}
                  side={THREE.DoubleSide}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </mesh>
            </group>
          </group>
        </group>
      )}
    </group>
  );
};
