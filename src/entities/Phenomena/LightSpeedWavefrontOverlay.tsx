import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { CameraManager } from '@/engine/camera/CameraManager';
import { auToVisualRadius, evaluateLightPulse } from '@/simulation/cosmic/LightSpeedDsnPhysics';
import { useAppStore } from '@/stores/useAppStore';

const _originPos = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _headPos = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _photonOffset = new THREE.Vector3(7.5, 5.5, 11.5);

const WAVEFRONT_VERT = /* glsl */ `
  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalDir = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const WAVEFRONT_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  void main() {
    float fresnel = pow(1.0 - abs(dot(normalize(vNormalDir), normalize(vViewDir))), 1.75);
    float alpha = clamp((0.12 + 0.88 * fresnel) * uOpacity, 0.0, 0.85);
    gl_FragColor = vec4(uColor * (0.85 + fresnel * 0.8), alpha);
  }
`;

export const LightSpeedWavefrontOverlay: React.FC = () => {
  const originId = useAppStore((s) => s.dsnOriginId);
  const targetId = useAppStore((s) => s.dsnTargetId);
  const pulsePlaying = useAppStore((s) => s.dsnPulsePlaying);
  const pulseWarp = useAppStore((s) => s.dsnPulseWarp);
  const photonCamActive = useAppStore((s) => s.dsnPhotonCamActive);
  const resetNonce = useAppStore((s) => s.dsnPulseResetNonce);

  const shellRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const photonHeadRef = useRef<THREE.Mesh>(null);
  const elapsedSecRef = useRef(0);

  useEffect(() => {
    elapsedSecRef.current = 0;
  }, [resetNonce, originId, targetId]);

  const gpu = useMemo(() => {
    const shellGeo = new THREE.SphereGeometry(1, 44, 32);
    const shellMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#38bdf8') },
        uOpacity: { value: 0.72 },
      },
      vertexShader: WAVEFRONT_VERT,
      fragmentShader: WAVEFRONT_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    const ringGeo = new THREE.RingGeometry(0.985, 1.0, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#67e8f9',
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const headGeo = new THREE.SphereGeometry(0.9, 16, 12);
    const headMat = new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const beamPos = new Float32Array(2 * 3);
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute('position', new THREE.BufferAttribute(beamPos, 3));
    const beamMat = new THREE.LineBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beamLine = new THREE.Line(beamGeo, beamMat);
    beamLine.raycast = NOOP_RAYCAST;
    beamLine.frustumCulled = false;

    return {
      shellGeo,
      shellMat,
      ringGeo,
      ringMat,
      headGeo,
      headMat,
      beamPos,
      beamGeo,
      beamMat,
      beamLine,
    };
  }, []);

  useEffect(() => {
    return () => {
      gpu.shellGeo.dispose();
      gpu.shellMat.dispose();
      gpu.ringGeo.dispose();
      gpu.ringMat.dispose();
      gpu.headGeo.dispose();
      gpu.headMat.dispose();
      gpu.beamGeo.dispose();
      gpu.beamMat.dispose();
    };
  }, [gpu]);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, Math.max(0, delta));
    if (pulsePlaying) {
      elapsedSecRef.current += dt * pulseWarp;
    }

    const camMgr = CameraManager.getInstance();
    if (originId === 'earth') {
      camMgr.getLiveBodyPosition('earth', _originPos);
    } else {
      _originPos.set(0, 0, 0);
    }
    camMgr.getLiveBodyPosition(targetId, _targetPos);

    const originAU = originId === 'earth' ? 1.0 : 0.0;
    const targetAU = CELESTIAL_BODIES[targetId]?.orbitalDistanceAU ?? 1.524;
    const baselineAU = Math.max(0.05, Math.abs(targetAU - originAU));
    const pulse = evaluateLightPulse(elapsedSecRef.current, baselineAU);

    // Loop wavefront cleanly if photon travels far beyond outermost planet
    if (pulse.waveAU > Math.max(45, baselineAU * 1.6)) {
      elapsedSecRef.current = 0;
    }

    const rVis = Math.max(0.6, auToVisualRadius(pulse.waveAU));
    const distVis = Math.max(1e-3, _rayDir.subVectors(_targetPos, _originPos).length());
    _rayDir.divideScalar(distVis);

    const headScale = Math.min(distVis, rVis);
    _headPos.copy(_originPos).addScaledVector(_rayDir, headScale);

    if (shellRef.current) {
      shellRef.current.position.copy(_originPos);
      shellRef.current.scale.setScalar(rVis);
      gpu.shellMat.uniforms.uColor.value.set(originId === 'earth' ? '#38bdf8' : '#fde047');
    }
    if (innerRingRef.current) {
      innerRingRef.current.position.copy(_originPos);
      innerRingRef.current.scale.setScalar(rVis);
    }
    if (photonHeadRef.current) {
      photonHeadRef.current.position.copy(_headPos);
      const beat = 1.0 + Math.sin(state.clock.elapsedTime * 7.5) * 0.25;
      photonHeadRef.current.scale.setScalar(beat);
    }

    const arr = gpu.beamPos;
    arr[0] = _originPos.x;
    arr[1] = _originPos.y;
    arr[2] = _originPos.z;
    arr[3] = _headPos.x;
    arr[4] = _headPos.y;
    arr[5] = _headPos.z;
    gpu.beamGeo.attributes.position.needsUpdate = true;

    if (photonCamActive) {
      _camDesired.copy(_headPos).add(_photonOffset);
      state.camera.position.lerp(_camDesired, 0.09);
      camMgr.target.copy(_headPos);
      state.camera.lookAt(_headPos);
    }
  });

  return (
    <group name="light-speed-wavefront-overlay">
      <mesh
        ref={shellRef}
        geometry={gpu.shellGeo}
        material={gpu.shellMat}
        raycast={NOOP_RAYCAST}
        frustumCulled={false}
      />
      <mesh
        ref={innerRingRef}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={gpu.ringGeo}
        material={gpu.ringMat}
        raycast={NOOP_RAYCAST}
        frustumCulled={false}
      />
      <mesh
        ref={photonHeadRef}
        geometry={gpu.headGeo}
        material={gpu.headMat}
        raycast={NOOP_RAYCAST}
      />
      <primitive object={gpu.beamLine} />
    </group>
  );
};
