import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { CELESTIAL_BODIES } from '@/data/celestialData';

export const JOVIAN_FLUX_CURRENT_AMPS = 5_000_000; // 5 MA Io–Jupiter Alfvén current

export interface JovianFluxTubeOverlayProps {
  jupiterRadius?: number;
  ioOrbitRadius?: number;
  ioAngleRad?: number;
  ioPosRef?: React.RefObject<THREE.Vector3>;
  visible?: boolean;
}

/**
 * Computes dipole Alfvén magnetic flux tube coordinates connecting Jupiter's polar
 * ionosphere (~1.02 * R_J) to Io's orbit (~L * R_J) in Jupiter-local space.
 */
export function computeAlfvenFluxTubePoints(
  jupiterRadius: number = CELESTIAL_BODIES.jupiter.visualRadius,
  ioOrbitRadius: number = CELESTIAL_BODIES.io.visualDistance,
  azimuthRad: number = 0,
  hemisphereSign: 1 | -1 = 1,
  segments: number = 28
): THREE.Vector3[] {
  const safeR = Math.max(0.5, jupiterRadius);
  const safeOrbit = Math.max(safeR * 1.1, ioOrbitRadius);
  const L = safeOrbit / safeR;
  // Ionospheric footprint colatitude: sin^2(theta_foot) = 1 / L -> cos^2(lat) = r / (L * R_J)
  const cosFoot = Math.sqrt(Math.min(0.99, 1.02 / L));
  const footLat = Math.acos(cosFoot); // radians above/below equator
  const points: THREE.Vector3[] = [];
  const cosAz = Math.cos(azimuthRad);
  const sinAz = Math.sin(azimuthRad);

  const count = Math.max(4, segments);
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const lat = hemisphereSign * footLat * (1 - t);
    const cosLat = Math.cos(lat);
    const r = safeOrbit * cosLat * cosLat;
    // Clamp inner foot cleanly to Jupiter ionosphere
    const rClamped = i === 0 ? safeR * 1.02 : Math.max(safeR * 1.02, r);
    const horiz = rClamped * cosLat;
    const y = rClamped * Math.sin(lat);
    // Slight Alfvén wing twist lag behind Io's orbital motion
    const twist = (1 - t) * 0.14;
    const c = Math.cos(azimuthRad - twist);
    const s = Math.sin(azimuthRad - twist);
    const x = i === count - 1 ? safeOrbit * cosAz : horiz * c;
    const z = i === count - 1 ? safeOrbit * sinAz : horiz * s;
    points.push(new THREE.Vector3(x, y, z));
  }
  return points;
}

const FLUX_TUBE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLUX_TUBE_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    float pulse = 0.65 + 0.35 * sin(vUv.x * 24.0 - uTime * 6.5);
    float core = 1.0 - abs(vUv.y - 0.5) * 2.0;
    float alpha = clamp(pow(max(core, 0.0), 1.4) * pulse * 0.85, 0.0, 0.92);
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(uColor * (1.1 + 0.4 * pulse), alpha);
  }
`;

/**
 * Renders Io's 5 MA Alfvén current flux tube connecting Io to Jupiter's north and south
 * auroral lead footprints (pure shader/emissive mesh with clean GPU disposal).
 */
export const JovianFluxTubeOverlay: React.FC<JovianFluxTubeOverlayProps> = ({
  jupiterRadius = CELESTIAL_BODIES.jupiter.visualRadius,
  ioOrbitRadius = CELESTIAL_BODIES.io.visualDistance,
  ioAngleRad = 0,
  ioPosRef,
  visible = true,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const northSpotRef = useRef<THREE.Mesh>(null);
  const southSpotRef = useRef<THREE.Mesh>(null);

  const gpu = useMemo(() => {
    const northPts = computeAlfvenFluxTubePoints(jupiterRadius, ioOrbitRadius, 0, 1, 28);
    const southPts = computeAlfvenFluxTubePoints(jupiterRadius, ioOrbitRadius, 0, -1, 28);
    const northCurve = new THREE.CatmullRomCurve3(northPts);
    const southCurve = new THREE.CatmullRomCurve3(southPts);

    const northTubeGeo = new THREE.TubeGeometry(northCurve, 32, jupiterRadius * 0.022, 8, false);
    const southTubeGeo = new THREE.TubeGeometry(southCurve, 32, jupiterRadius * 0.022, 8, false);
    const spotGeo = new THREE.SphereGeometry(jupiterRadius * 0.055, 12, 10);

    const tubeMat = new THREE.ShaderMaterial({
      vertexShader: FLUX_TUBE_VERT,
      fragmentShader: FLUX_TUBE_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#38bdf8') },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const spotMat = new THREE.MeshBasicMaterial({
      color: '#a5f3fc',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const footN = northPts[0];
    const footS = southPts[0];
    return { northTubeGeo, southTubeGeo, spotGeo, tubeMat, spotMat, footN, footS };
  }, [jupiterRadius, ioOrbitRadius]);

  useEffect(() => {
    return () => {
      gpu.northTubeGeo.dispose();
      gpu.southTubeGeo.dispose();
      gpu.spotGeo.dispose();
      gpu.tubeMat.dispose();
      gpu.spotMat.dispose();
    };
  }, [gpu]);

  useFrame(({ clock }) => {
    if (!visible) return;
    gpu.tubeMat.uniforms.uTime.value = clock.elapsedTime;
    if (groupRef.current) {
      let az = ioAngleRad;
      if (ioPosRef?.current) {
        az = Math.atan2(ioPosRef.current.z, ioPosRef.current.x);
      }
      groupRef.current.rotation.y = -az;
    }
    const pulse = 0.85 + 0.25 * Math.sin(clock.elapsedTime * 5.0);
    if (northSpotRef.current) northSpotRef.current.scale.setScalar(pulse);
    if (southSpotRef.current) southSpotRef.current.scale.setScalar(pulse);
  });

  if (!visible) return null;

  return (
    <group ref={groupRef} name="jovian-alfven-flux-tube-overlay">
      <mesh
        name="io-alfven-tube-north"
        geometry={gpu.northTubeGeo}
        material={gpu.tubeMat}
        raycast={NOOP_RAYCAST}
      />
      <mesh
        name="io-alfven-tube-south"
        geometry={gpu.southTubeGeo}
        material={gpu.tubeMat}
        raycast={NOOP_RAYCAST}
      />
      <mesh
        ref={northSpotRef}
        name="io-auroral-lead-spot-north"
        position={[gpu.footN.x, gpu.footN.y, gpu.footN.z]}
        geometry={gpu.spotGeo}
        material={gpu.spotMat}
        raycast={NOOP_RAYCAST}
      />
      <mesh
        ref={southSpotRef}
        name="io-auroral-lead-spot-south"
        position={[gpu.footS.x, gpu.footS.y, gpu.footS.z]}
        geometry={gpu.spotGeo}
        material={gpu.spotMat}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};
