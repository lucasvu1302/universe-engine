import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';

export interface BarycenterSystemState {
  earthMoon: {
    offsetKm: number;
    earthRadiusKm: number;
    isExternalToPrimary: boolean;
    visualOffset: number;
    angleRad: number;
  };
  sunJupiter: {
    offsetSolarRadii: number;
    offsetKm: number;
    isExternalToPrimary: boolean;
    visualOffset: number;
    angleRad: number;
  };
  plutoCharon: {
    offsetKm: number;
    plutoRadiusKm: number;
    massRatio: number;
    isExternalToPrimary: boolean;
    visualOffset: number;
    angleRad: number;
  };
}

export interface BarycenterMarkerLayerProps {
  visible?: boolean;
  simTime?: number;
  earthPosition?: [number, number, number];
  plutoPosition?: [number, number, number];
  jupiterAngleRad?: number;
}

/**
 * Computes physical and scaled visual barycenter offsets for Earth–Moon (4,671 km),
 * Sun–Jupiter (1.07 R☉), and Pluto–Charon (external binary barycenter).
 */
export function computeBarycenterSystems(
  simTime = 0,
  jupiterAngleOverrideRad?: number
): BarycenterSystemState {
  const t = Number.isFinite(simTime) ? simTime : 0;
  const earthMoonAngle = t * 0.42;
  const sunJupiterAngle =
    typeof jupiterAngleOverrideRad === 'number' && Number.isFinite(jupiterAngleOverrideRad)
      ? jupiterAngleOverrideRad
      : t * 0.044;
  const plutoCharonAngle = t * 0.35;

  return {
    earthMoon: {
      offsetKm: 4671,
      earthRadiusKm: 6371,
      isExternalToPrimary: false,
      visualOffset: 1.82,
      angleRad: earthMoonAngle,
    },
    sunJupiter: {
      offsetSolarRadii: 1.07,
      offsetKm: 744400,
      isExternalToPrimary: true,
      visualOffset: 19.26, // 1.07 * Sun visualRadius (18.0)
      angleRad: sunJupiterAngle,
    },
    plutoCharon: {
      offsetKm: 2126,
      plutoRadiusKm: 1188,
      massRatio: 0.122,
      isExternalToPrimary: true,
      visualOffset: 0.337,
      angleRad: plutoCharonAngle,
    },
  };
}

export const BarycenterMarkerLayer: React.FC<BarycenterMarkerLayerProps> = ({
  visible = true,
  simTime = 0,
  earthPosition = [68, 0, 0],
  plutoPosition = [335, 0, 0],
  jupiterAngleRad,
}) => {
  const sunJupRef = useRef<THREE.Group>(null);
  const earthMoonRef = useRef<THREE.Group>(null);
  const plutoCharonRef = useRef<THREE.Group>(null);
  const elapsedRef = useRef(simTime);

  const gpu = useMemo(() => {
    const markerGeo = new THREE.OctahedronGeometry(0.45, 0);
    const ringGeo = new THREE.RingGeometry(0.75, 0.96, 32);

    const sunJupMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const earthMoonMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const plutoCharonMat = new THREE.MeshBasicMaterial({
      color: '#f472b6',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const tetherGeo = new THREE.BufferGeometry();
    const tetherPositions = new Float32Array(6);
    tetherGeo.setAttribute('position', new THREE.BufferAttribute(tetherPositions, 3));
    const tetherMat = new THREE.LineBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const tetherLine = new THREE.Line(tetherGeo, tetherMat);
    tetherLine.raycast = NOOP_RAYCAST;

    return {
      markerGeo,
      ringGeo,
      sunJupMat,
      earthMoonMat,
      plutoCharonMat,
      tetherGeo,
      tetherPositions,
      tetherMat,
      tetherLine,
    };
  }, []);

  useEffect(() => {
    return () => {
      gpu.markerGeo.dispose();
      gpu.ringGeo.dispose();
      gpu.sunJupMat.dispose();
      gpu.earthMoonMat.dispose();
      gpu.plutoCharonMat.dispose();
      gpu.tetherGeo.dispose();
      gpu.tetherMat.dispose();
    };
  }, [gpu]);

  useFrame((_, delta) => {
    if (!visible) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const bary = computeBarycenterSystems(elapsedRef.current, jupiterAngleRad);

    if (sunJupRef.current) {
      const x = Math.cos(bary.sunJupiter.angleRad) * bary.sunJupiter.visualOffset;
      const z = Math.sin(bary.sunJupiter.angleRad) * bary.sunJupiter.visualOffset;
      sunJupRef.current.position.set(x, 0, z);
      gpu.tetherPositions[3] = x;
      gpu.tetherPositions[4] = 0;
      gpu.tetherPositions[5] = z;
      gpu.tetherGeo.attributes.position.needsUpdate = true;
    }

    if (earthMoonRef.current) {
      earthMoonRef.current.position.set(
        earthPosition[0] + Math.cos(bary.earthMoon.angleRad) * bary.earthMoon.visualOffset,
        earthPosition[1],
        earthPosition[2] + Math.sin(bary.earthMoon.angleRad) * bary.earthMoon.visualOffset
      );
    }

    if (plutoCharonRef.current) {
      plutoCharonRef.current.position.set(
        plutoPosition[0] + Math.cos(bary.plutoCharon.angleRad) * bary.plutoCharon.visualOffset,
        plutoPosition[1],
        plutoPosition[2] + Math.sin(bary.plutoCharon.angleRad) * bary.plutoCharon.visualOffset
      );
    }
  });

  if (!visible) return null;

  return (
    <group name="barycenter-marker-layer">
      <primitive object={gpu.tetherLine} />
      <group ref={sunJupRef} name="barycenter-sun-jupiter">
        <mesh geometry={gpu.markerGeo} material={gpu.sunJupMat} raycast={NOOP_RAYCAST} />
        <mesh
          geometry={gpu.ringGeo}
          material={gpu.sunJupMat}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={NOOP_RAYCAST}
        />
      </group>
      <group ref={earthMoonRef} name="barycenter-earth-moon">
        <mesh geometry={gpu.markerGeo} material={gpu.earthMoonMat} raycast={NOOP_RAYCAST} />
        <mesh
          geometry={gpu.ringGeo}
          material={gpu.earthMoonMat}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={NOOP_RAYCAST}
        />
      </group>
      <group ref={plutoCharonRef} name="barycenter-pluto-charon">
        <mesh geometry={gpu.markerGeo} material={gpu.plutoCharonMat} raycast={NOOP_RAYCAST} />
        <mesh
          geometry={gpu.ringGeo}
          material={gpu.plutoCharonMat}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={NOOP_RAYCAST}
        />
      </group>
    </group>
  );
};
