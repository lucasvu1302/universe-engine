import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { AssetManager } from '@/engine/assets/AssetManager';

export const ENCELADUS_TIGER_STRIPES = [
  { name: 'Alexandria Sulcus', latDeg: -74, lonDeg: 145 },
  { name: 'Cairo Sulcus', latDeg: -79, lonDeg: 195 },
  { name: 'Baghdad Sulcus', latDeg: -82, lonDeg: 245 },
  { name: 'Damascus Sulcus', latDeg: -77, lonDeg: 295 },
] as const;

export interface SaturnERingAndPlumeProps {
  saturnRadius?: number;
  enceladusOrbitRadius?: number;
  enceladusRadius?: number;
  visible?: boolean;
}

/**
 * Evaluates Saturn's diffuse E-Ring radial particle density peaking sharply at Enceladus's orbit.
 */
export function evaluateERingDensity(
  radius: number,
  enceladusOrbitRadius: number = CELESTIAL_BODIES.enceladus.visualDistance
): number {
  if (!Number.isFinite(radius) || radius <= 0) return 0;
  const sigma = Math.max(0.5, enceladusOrbitRadius * 0.35);
  const diff = radius - enceladusOrbitRadius;
  return Math.exp(-(diff * diff) / (2 * sigma * sigma));
}

const E_RING_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const E_RING_FRAG = /* glsl */ `
  precision highp float;
  uniform float uPeakRadius;
  uniform float uOuterRadius;
  uniform float uTime;
  varying vec3 vLocalPos;
  void main() {
    float r = length(vLocalPos.xy);
    float sigma = max(0.5, uPeakRadius * 0.32);
    float density = exp(-pow((r - uPeakRadius) / sigma, 2.0));
    float fadeOut = 1.0 - smoothstep(uOuterRadius * 0.85, uOuterRadius, r);
    float alpha = clamp(density * fadeOut * 0.24, 0.0, 0.32);
    if (alpha < 0.008) discard;
    vec3 iceBlue = mix(vec3(0.58, 0.82, 0.98), vec3(0.84, 0.94, 1.0), density);
    gl_FragColor = vec4(iceBlue, alpha);
  }
`;

/**
 * Renders Saturn's diffuse icy E-Ring fed by Enceladus's 4 South Polar Tiger Stripes geysers
 * plus Ring Rain water-ion infall arcs onto Saturn's mid-latitudes.
 */
export const SaturnERingAndPlume: React.FC<SaturnERingAndPlumeProps> = ({
  saturnRadius = CELESTIAL_BODIES.saturn.visualRadius,
  enceladusOrbitRadius = CELESTIAL_BODIES.enceladus.visualDistance,
  enceladusRadius = CELESTIAL_BODIES.enceladus.visualRadius,
  visible = true,
}) => {
  const plumesRef = useRef<THREE.Points>(null);
  const scratchWorldScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const basePlumeSize = Math.max(0.14, enceladusRadius * 0.4);

  const gpu = useMemo(() => {
    const innerR = Math.max(saturnRadius * 1.4, enceladusOrbitRadius * 0.72);
    const outerR = enceladusOrbitRadius * 1.95;
    const eRingGeo = new THREE.RingGeometry(innerR, outerR, 96);
    const eRingMat = new THREE.ShaderMaterial({
      vertexShader: E_RING_VERT,
      fragmentShader: E_RING_FRAG,
      uniforms: {
        uPeakRadius: { value: enceladusOrbitRadius },
        uOuterRadius: { value: outerR },
        uTime: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // Enceladus Tiger Stripes south-polar plume particles along Enceladus orbit
    const sprite = AssetManager.getInstance().getSoftParticleMap();
    const plumePositions: number[] = [];
    for (let s = 0; s < ENCELADUS_TIGER_STRIPES.length; s++) {
      const stripe = ENCELADUS_TIGER_STRIPES[s];
      const az = THREE.MathUtils.degToRad(stripe.lonDeg);
      for (let p = 0; p < 10; p++) {
        const f = p / 9;
        plumePositions.push(
          enceladusOrbitRadius + Math.cos(az) * enceladusRadius * 0.25,
          -(enceladusRadius + f * enceladusRadius * 1.6),
          Math.sin(az) * enceladusRadius * 0.25
        );
      }
    }
    const plumeGeo = new THREE.BufferGeometry();
    plumeGeo.setAttribute('position', new THREE.Float32BufferAttribute(plumePositions, 3));
    const plumeMat = new THREE.PointsMaterial({
      map: sprite,
      color: '#e0f2fe',
      size: Math.max(0.14, enceladusRadius * 0.4),
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Ring Rain dipole infall arcs from inner rings onto Saturn mid-latitudes
    const rainPositions: number[] = [];
    const arcCount = 12;
    const segs = 14;
    for (let a = 0; a < arcCount; a++) {
      const phi = (a / arcCount) * Math.PI * 2;
      const lShell = saturnRadius * 1.55;
      for (let i = 0; i < segs; i++) {
        const lat0 = (i / segs) * 0.72;
        const lat1 = ((i + 1) / segs) * 0.72;
        const r0 = lShell * Math.cos(lat0) * Math.cos(lat0);
        const r1 = lShell * Math.cos(lat1) * Math.cos(lat1);
        rainPositions.push(
          r0 * Math.cos(lat0) * Math.cos(phi),
          r0 * Math.sin(lat0),
          r0 * Math.cos(lat0) * Math.sin(phi),
          r1 * Math.cos(lat1) * Math.cos(phi),
          r1 * Math.sin(lat1),
          r1 * Math.cos(lat1) * Math.sin(phi)
        );
      }
    }
    const ringRainGeo = new THREE.BufferGeometry();
    ringRainGeo.setAttribute('position', new THREE.Float32BufferAttribute(rainPositions, 3));
    const ringRainMat = new THREE.LineBasicMaterial({
      color: '#60a5fa',
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return { eRingGeo, eRingMat, plumeGeo, plumeMat, ringRainGeo, ringRainMat };
  }, [saturnRadius, enceladusOrbitRadius, enceladusRadius]);

  useEffect(() => {
    return () => {
      gpu.eRingGeo.dispose();
      gpu.eRingMat.dispose();
      gpu.plumeGeo.dispose();
      gpu.plumeMat.dispose();
      gpu.ringRainGeo.dispose();
      gpu.ringRainMat.dispose();
    };
  }, [gpu]);

  useFrame(({ clock }) => {
    if (!visible) return;
    gpu.eRingMat.uniforms.uTime.value = clock.elapsedTime;
    if (plumesRef.current) {
      plumesRef.current.rotation.y = clock.elapsedTime * 0.25;
      if (typeof plumesRef.current.getWorldScale === 'function') {
        plumesRef.current.getWorldScale(scratchWorldScale);
        gpu.plumeMat.size = basePlumeSize * Math.max(0.001, scratchWorldScale.x);
      }
    }
  });

  if (!visible) return null;

  return (
    <group name="saturn-ering-and-plume">
      <mesh
        name="saturn-e-ring"
        geometry={gpu.eRingGeo}
        material={gpu.eRingMat}
        rotation={[Math.PI / 2, 0, 0]}
        raycast={NOOP_RAYCAST}
      />
      <points
        ref={plumesRef}
        name="enceladus-tiger-stripes-plumes"
        geometry={gpu.plumeGeo}
        material={gpu.plumeMat}
        raycast={NOOP_RAYCAST}
      />
      <lineSegments
        name="saturn-ring-rain"
        geometry={gpu.ringRainGeo}
        material={gpu.ringRainMat}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};
