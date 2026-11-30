import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import sunVert from '@/shaders/sun/sun.vert.glsl';
import sunFrag from '@/shaders/sun/sun.frag.glsl';
import prominenceVert from '@/shaders/sun/prominence.vert.glsl';
import prominenceFrag from '@/shaders/sun/prominence.frag.glsl';
import coronaVert from '@/shaders/sun/corona.vert.glsl';
import coronaFrag from '@/shaders/sun/corona.frag.glsl';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { PlanetaryEventsLayer } from '@/entities/Phenomena/PlanetaryEventsLayer';
import { useAppStore } from '@/stores/useAppStore';
import { AssetManager } from '@/engine/assets/AssetManager';
import { PerformanceManager } from '@/engine/performance/PerformanceManager';
import { SolarInPlaceCutaway } from '@/entities/Sun/SolarInPlaceCutaway';
import {
  clampSolarCutawayAngle,
  computeSolarCycleState,
  getSolarChannelMeta,
  type SolarChannelId,
  type SolarCutawayAngle,
  type SolarHelioPMode,
} from '@/simulation/heliophysics/SolarHelioPhysics';

export interface SunProps {
  onSelect?: () => void;
  radiusOverride?: number;
  omitLights?: boolean;
  hideEvents?: boolean;
  solarChannel?: SolarChannelId;
  solarCutawayAngleDeg?: SolarCutawayAngle;
  solarHelioPMode?: SolarHelioPMode;
  solarCycleYear?: number | null;
  epochYear?: number;
}

export const Sun: React.FC<SunProps> = ({
  onSelect,
  radiusOverride,
  omitLights = false,
  hideEvents = false,
  solarChannel = 'continuum_6173',
  solarCutawayAngleDeg = 0,
  solarHelioPMode = 'none',
  solarCycleYear = null,
  epochYear = 2026,
}) => {
  const photosphereMeshRef = useRef<THREE.Mesh>(null);
  const prominenceMeshRef = useRef<THREE.Mesh>(null);
  const coronaMeshRef = useRef<THREE.Mesh>(null);
  const photosphereMatRef = useRef<THREE.ShaderMaterial>(null);
  const prominenceMatRef = useRef<THREE.ShaderMaterial>(null);
  const coronaMatRef = useRef<THREE.ShaderMaterial>(null);

  const setHoveredId = useAppStore((state) => state.setHoveredId);
  const quality = useAppStore((state) => state.graphicsQuality);
  const detectedGPUTier = useAppStore((state) => state.detectedGPUTier);
  const sunRadius = radiusOverride ?? CELESTIAL_BODIES.sun.visualRadius;
  const prominenceRadius = sunRadius * 1.24;
  const coronaRadius = sunRadius * 2.15;

  const cutawayAngle = clampSolarCutawayAngle(solarCutawayAngleDeg);
  const channelMeta = getSolarChannelMeta(solarChannel);
  const cycleState = computeSolarCycleState({ epochYear, solarCycleYear });

  const sphereSegments = useMemo(
    () => PerformanceManager.getInstance().getQualityProfile(quality, detectedGPUTier).sphereSegments,
    [quality, detectedGPUTier]
  );
  const sphereGeo = useMemo(
    () => AssetManager.getInstance().getUnitSphereGeometry(sphereSegments),
    [sphereSegments]
  );

  const photosphereUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uCameraPosition: { value: new THREE.Vector3() },
      uColorCore: { value: new THREE.Color('#fff9e6') },
      uColorRim: { value: new THREE.Color('#ff4400') },
      uChannelIndex: { value: 0 },
      uHalePolarity: { value: 1 },
      uCycleActivity: { value: 0.65 },
      uActiveLatRad: { value: 0.35 },
    }),
    []
  );

  const prominenceUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uCameraPosition: { value: new THREE.Vector3() },
      uSunRadius: { value: CELESTIAL_BODIES.sun.visualRadius },
      uProminenceRadius: { value: CELESTIAL_BODIES.sun.visualRadius * 1.24 }
    }),
    []
  );

  const coronaUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uCameraPosition: { value: new THREE.Vector3() },
      uSunRadius: { value: CELESTIAL_BODIES.sun.visualRadius },
      uCoronaRadius: { value: CELESTIAL_BODIES.sun.visualRadius * 2.15 }
    }),
    []
  );

  useEffect(() => {
    photosphereUniforms.uChannelIndex.value = channelMeta.shaderIndex;
    photosphereUniforms.uHalePolarity.value = cycleState.halePolaritySign;
    photosphereUniforms.uCycleActivity.value = cycleState.sunspotActivity01;
    photosphereUniforms.uActiveLatRad.value = cycleState.activeLatitudeRad;
    photosphereUniforms.uColorCore.value.set(channelMeta.coreColorHex);
    photosphereUniforms.uColorRim.value.set(channelMeta.rimColorHex);
  }, [
    photosphereUniforms,
    channelMeta.shaderIndex,
    channelMeta.coreColorHex,
    channelMeta.rimColorHex,
    cycleState.halePolaritySign,
    cycleState.sunspotActivity01,
    cycleState.activeLatitudeRad,
  ]);

  useEffect(() => {
    prominenceUniforms.uSunRadius.value = sunRadius;
    prominenceUniforms.uProminenceRadius.value = prominenceRadius;
    coronaUniforms.uSunRadius.value = sunRadius;
    coronaUniforms.uCoronaRadius.value = coronaRadius;
  }, [sunRadius, prominenceRadius, coronaRadius, prominenceUniforms, coronaUniforms]);

  useEffect(() => {
    const pMat = photosphereMatRef.current;
    const prMat = prominenceMatRef.current;
    const cMat = coronaMatRef.current;
    return () => {
      if (typeof pMat?.dispose === 'function') pMat.dispose();
      if (typeof prMat?.dispose === 'function') prMat.dispose();
      if (typeof cMat?.dispose === 'function') cMat.dispose();
    };
  }, []);

  useFrame((state) => {
    const time = state.clock.getElapsedTime();
    const simTime = SimulationClock.getInstance().simulationTime;
    const camPos = state.camera.position;

    photosphereUniforms.uTime.value = time;
    photosphereUniforms.uCameraPosition.value.copy(camPos);
    if (photosphereMatRef.current?.uniforms) {
      photosphereMatRef.current.uniforms.uTime.value = time;
      photosphereMatRef.current.uniforms.uCameraPosition.value.copy(camPos);
    }
    if (photosphereMeshRef.current?.rotation) {
      photosphereMeshRef.current.rotation.y = SimulationClock.calculateRotationAngle(
        CELESTIAL_BODIES.sun.rotationSpeed,
        simTime
      );
    }
    prominenceUniforms.uTime.value = time;
    prominenceUniforms.uCameraPosition.value.copy(camPos);
    if (prominenceMatRef.current?.uniforms) {
      prominenceMatRef.current.uniforms.uTime.value = time;
      prominenceMatRef.current.uniforms.uCameraPosition.value.copy(camPos);
    }
    coronaUniforms.uTime.value = time;
    coronaUniforms.uCameraPosition.value.copy(camPos);
    if (coronaMatRef.current?.uniforms) {
      coronaMatRef.current.uniforms.uTime.value = time;
      coronaMatRef.current.uniforms.uCameraPosition.value.copy(camPos);
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {!omitLights && (
        <>
          <pointLight
            position={[0, 0, 0]}
            intensity={5.5}
            distance={4500}
            decay={0.22}
            color="#fffaf0"
          />
          <ambientLight intensity={0.08} color="#0c1830" />
        </>
      )}

      {/* Axial-tilt container syncing solar photosphere & live coronal events with SimulationClock */}
      <group rotation={[THREE.MathUtils.degToRad(CELESTIAL_BODIES.sun.axialTiltDeg), 0, 0]}>
        {/* 1. Photosphere Convective Body (hidden when 3D cutaway is active) */}
        <mesh
          ref={photosphereMeshRef}
          geometry={sphereGeo}
          scale={sunRadius}
          visible={cutawayAngle === 0}
          onClick={(e) => {
            e.stopPropagation();
            onSelect?.();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredId('sun');
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHoveredId(null);
            document.body.style.cursor = 'auto';
          }}
        >
          <shaderMaterial
            ref={photosphereMatRef}
            vertexShader={sunVert}
            fragmentShader={sunFrag}
            uniforms={photosphereUniforms}
          />
        </mesh>

        {/* 1a. Solar 4-Zone In-Place Cutaway + p-Mode Harmonics (0 draw calls when cutawayAngle === 0) */}
        {cutawayAngle > 0 && (
          <SolarInPlaceCutaway
            sunRadius={sunRadius}
            solarCutawayAngleDeg={cutawayAngle}
            solarHelioPMode={solarHelioPMode}
            solarChannel={solarChannel}
            solarCycleYear={solarCycleYear}
            epochYear={epochYear}
          />
        )}

        {/* 1b. Live Solar Surface & Coronal Events (X9 Flare Loops, CME Plume, AR3664 Sunspots) */}
        {!hideEvents && <PlanetaryEventsLayer bodyId="sun" visualRadius={sunRadius} />}
      </group>

      {/* 2. Solar Prominence & Chromosphere Shell */}
      <mesh
        ref={prominenceMeshRef}
        geometry={sphereGeo}
        scale={prominenceRadius}
        raycast={NOOP_RAYCAST}
      >
        <shaderMaterial
          ref={prominenceMatRef}
          vertexShader={prominenceVert}
          fragmentShader={prominenceFrag}
          uniforms={prominenceUniforms}
          transparent
          side={THREE.BackSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* 3. Volumetric Outer Corona & Solar Wind Streamers */}
      <mesh
        ref={coronaMeshRef}
        geometry={sphereGeo}
        scale={coronaRadius}
        raycast={NOOP_RAYCAST}
      >
        <shaderMaterial
          ref={coronaMatRef}
          vertexShader={coronaVert}
          fragmentShader={coronaFrag}
          uniforms={coronaUniforms}
          transparent
          side={THREE.BackSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
};
