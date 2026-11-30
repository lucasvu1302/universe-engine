import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import {
  COSMIC_STRUCTURE_CATALOG,
  evaluateLaniakeaVelocityField,
  redshiftZToSlider,
} from '@/simulation/cosmic/CosmologyLabPhysics';
import { PerformanceManager } from '@/engine/performance/PerformanceManager';
import { useAppStore } from '@/stores/useAppStore';

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const STREAMLINE_VERT_SHADER = /* glsl */ `
  attribute float aPhase;
  varying vec3 vColor;
  varying float vPhase;
  void main() {
    vColor = color;
    vPhase = aPhase;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const STREAMLINE_FRAG_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vPhase;
  void main() {
    float wave = 0.5 + 0.5 * sin((vPhase - uTime * 0.42) * 18.84955);
    float pulse = pow(max(wave, 0.0001), 2.2);
    vec3 col = vColor * (0.45 + 0.95 * pulse);
    gl_FragColor = vec4(col, uOpacity * (0.35 + 0.65 * pulse));
  }
`;

const CMB_VERT_SHADER = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CMB_FRAG_SHADER = /* glsl */ `
  uniform float uScale;
  uniform float uOpacity;
  uniform float uTime;
  varying vec3 vDir;

  float hash3(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash3(i);
    float n100 = hash3(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash3(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash3(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash3(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash3(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash3(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash3(i + vec3(1.0, 1.0, 1.0));
    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  void main() {
    vec3 q = vDir * uScale + vec3(uTime * 0.004, 0.0, -uTime * 0.003);
    float f = 0.55 * noise3(q) + 0.30 * noise3(q * 2.15 + 3.7) + 0.15 * noise3(q * 4.4 - 1.9);
    float dT = clamp((f - 0.5) * 2.4, -1.0, 1.0);
    vec3 coldBlue = vec3(0.06, 0.24, 0.68);
    vec3 midCyan = vec3(0.18, 0.68, 0.86);
    vec3 warmAmber = vec3(0.96, 0.68, 0.22);
    vec3 hotRed = vec3(0.88, 0.22, 0.14);
    vec3 col = dT < 0.0
      ? mix(midCyan, coldBlue, clamp(-dT, 0.0, 1.0))
      : mix(warmAmber, hotRed, clamp(dT, 0.0, 1.0));
    gl_FragColor = vec4(col, uOpacity);
  }
`;

/**
 * Lazy-loaded Wave 9 3D Lab:
 * Extragalactic Local Group, Laniakea Peculiar-Velocity Streamlines, BAO Cosmic Web & Planck CMB Horizon.
 * Zero dynamic point/spot lights; deterministic GPU-tiered geometry; full GPU disposal on unmount.
 */
export const LaniakeaCosmicWebScene: React.FC = () => {
  const quality = useAppStore((s) => s.graphicsQuality);
  const detectedGPUTier = useAppStore((s) => s.detectedGPUTier);
  const scaleTier = useAppStore((s) => s.laniakeaScaleTier);
  const selectedNodeId = useAppStore((s) => s.laniakeaSelectedNodeId);
  const redshiftSlider = useAppStore((s) => s.laniakeaRedshiftSlider);
  const cmbMultipole = useAppStore((s) => s.laniakeaCmbMultipole);
  const showFlow = useAppStore((s) => s.laniakeaShowFlow);
  const showCmb = useAppStore((s) => s.laniakeaShowCmb);
  const setSelectedNodeId = useAppStore((s) => s.setLaniakeaSelectedNodeId);
  const setRedshiftSlider = useAppStore((s) => s.setLaniakeaRedshiftSlider);

  const resolvedTier = useMemo(
    () => PerformanceManager.getInstance().getQualityProfile(quality, detectedGPUTier).resolvedTier,
    [quality, detectedGPUTier]
  );

  const flowMatRef = useRef<THREE.ShaderMaterial>(null);
  const cmbMatRef = useRef<THREE.ShaderMaterial>(null);
  const reticleRef = useRef<THREE.Mesh>(null);
  const mwBeaconRef = useRef<THREE.Mesh>(null);

  const assets = useMemo(() => {
    const isLow = resolvedTier === 'LOW';
    // Keep total LOW vertex count cleanly under 8000 across web nodes + streamlines
    const webNodeCount = isLow ? 1600 : 3400;
    const streamlineCount = isLow ? 56 : 108;
    const stepsPerLine = isLow ? 22 : 26;

    // 1. Laniakea Velocity Streamlines (LineSegments with per-vertex color + phase)
    const segCount = streamlineCount * (stepsPerLine - 1);
    const streamPos = new Float32Array(segCount * 6);
    const streamCol = new Float32Array(segCount * 6);
    const streamPhase = new Float32Array(segCount * 2);

    const coldPush = new THREE.Color('#22d3ee');
    const midStream = new THREE.Color('#34d399');
    const warmSink = new THREE.Color('#f59e0b');
    const tmpCol = new THREE.Color();

    let sOffset = 0;
    let pOffset = 0;
    for (let i = 0; i < streamlineCount; i++) {
      const r = 1.8 + Math.pow(seededUnit(i * 3 + 1), 0.72) * 11.5;
      const theta = seededUnit(i * 3 + 2) * Math.PI * 2;
      const phi = Math.acos(2 * seededUnit(i * 3 + 3) - 1);
      let cx = r * Math.sin(phi) * Math.cos(theta);
      let cy = r * Math.cos(phi) * 0.62;
      let cz = r * Math.sin(phi) * Math.sin(theta);

      for (let step = 0; step < stepsPerLine - 1; step++) {
        const f1 = evaluateLaniakeaVelocityField([cx, cy, cz], 1.0);
        const dtStep = 0.42;
        const nx = cx + f1.vx * dtStep;
        const ny = cy + f1.vy * dtStep;
        const nz = cz + f1.vz * dtStep;

        const t0 = step / (stepsPerLine - 1);
        const t1 = (step + 1) / (stepsPerLine - 1);
        const speedMix = Math.min(1, Math.max(0, (f1.speedKms - 220) / 850));

        if (speedMix < 0.5) {
          tmpCol.lerpColors(coldPush, midStream, speedMix * 2.0);
        } else {
          tmpCol.lerpColors(midStream, warmSink, (speedMix - 0.5) * 2.0);
        }

        streamPos[sOffset + 0] = cx;
        streamPos[sOffset + 1] = cy;
        streamPos[sOffset + 2] = cz;
        streamPos[sOffset + 3] = nx;
        streamPos[sOffset + 4] = ny;
        streamPos[sOffset + 5] = nz;

        streamCol[sOffset + 0] = tmpCol.r;
        streamCol[sOffset + 1] = tmpCol.g;
        streamCol[sOffset + 2] = tmpCol.b;
        streamCol[sOffset + 3] = Math.min(1, tmpCol.r * 1.08);
        streamCol[sOffset + 4] = Math.min(1, tmpCol.g * 1.08);
        streamCol[sOffset + 5] = Math.min(1, tmpCol.b * 1.08);

        streamPhase[pOffset + 0] = t0 + seededUnit(i + 17);
        streamPhase[pOffset + 1] = t1 + seededUnit(i + 17);

        sOffset += 6;
        pOffset += 2;
        cx = nx;
        cy = ny;
        cz = nz;
      }
    }

    const streamGeo = new THREE.BufferGeometry();
    streamGeo.setAttribute('position', new THREE.BufferAttribute(streamPos, 3));
    streamGeo.setAttribute('color', new THREE.BufferAttribute(streamCol, 3));
    streamGeo.setAttribute('aPhase', new THREE.BufferAttribute(streamPhase, 1));

    const streamMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.78 },
      },
      vertexShader: STREAMLINE_VERT_SHADER,
      fragmentShader: STREAMLINE_FRAG_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    // 2. BAO Cosmic Web Filament Nodes (Points clustered along structure corridors, avoiding supervoids)
    const webPos = new Float32Array(webNodeCount * 3);
    const webCol = new Float32Array(webNodeCount * 3);
    const anchors = COSMIC_STRUCTURE_CATALOG.filter((n) => n.kind !== 'void' && n.kind !== 'horizon');
    const cSilver = new THREE.Color('#cbd5e1');
    const cGold = new THREE.Color('#fbbf24');
    const cViolet = new THREE.Color('#a78bfa');

    let written = 0;
    let attempt = 0;
    while (written < webNodeCount && attempt < webNodeCount * 6) {
      attempt++;
      const idxA = Math.floor(seededUnit(attempt * 5 + 1) * anchors.length);
      const idxB = Math.floor(seededUnit(attempt * 5 + 2) * anchors.length);
      const a = anchors[idxA];
      const b = anchors[(idxB === idxA ? idxA + 1 : idxB) % anchors.length];
      const lerpT = seededUnit(attempt * 5 + 3);
      const scatter = 0.65 + seededUnit(attempt * 5 + 4) * 2.4;
      const sx = (seededUnit(attempt * 5 + 5) - 0.5) * 2.0 * scatter;
      const sy = (seededUnit(attempt * 7 + 1) - 0.5) * 2.0 * scatter;
      const sz = (seededUnit(attempt * 7 + 2) - 0.5) * 2.0 * scatter;

      const x = a.scenePos[0] + (b.scenePos[0] - a.scenePos[0]) * lerpT + sx;
      const y = a.scenePos[1] + (b.scenePos[1] - a.scenePos[1]) * lerpT + sy;
      const z = a.scenePos[2] + (b.scenePos[2] - a.scenePos[2]) * lerpT + sz;

      // Carve Bootes Supervoid & Dipole Repeller spherical cavities cleanly
      const distBootes = Math.hypot(x - 6.6, y - 5.7, z - 4.3);
      const distRepeller = Math.hypot(x + 7.4, y - 1.3, z - 4.7);
      if (distBootes < 2.25 || distRepeller < 2.05) continue;

      webPos[written * 3 + 0] = x;
      webPos[written * 3 + 1] = y;
      webPos[written * 3 + 2] = z;

      const mix = seededUnit(attempt * 7 + 3);
      tmpCol.lerpColors(mix < 0.55 ? cSilver : cViolet, cGold, seededUnit(attempt * 7 + 4) * 0.45);
      webCol[written * 3 + 0] = tmpCol.r;
      webCol[written * 3 + 1] = tmpCol.g;
      webCol[written * 3 + 2] = tmpCol.b;
      written++;
    }

    const webGeo = new THREE.BufferGeometry();
    webGeo.setAttribute('position', new THREE.BufferAttribute(webPos, 3));
    webGeo.setAttribute('color', new THREE.BufferAttribute(webCol, 3));
    webGeo.setDrawRange(0, written);

    const webMat = new THREE.PointsMaterial({
      size: isLow ? 0.16 : 0.13,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });

    // 3. Planck 2.725 K CMB Horizon Sphere (BackSide dome surrounding the observable universe)
    const cmbGeo = new THREE.SphereGeometry(22.5, isLow ? 28 : 48, isLow ? 20 : 32);
    const cmbMat = new THREE.ShaderMaterial({
      uniforms: {
        uScale: { value: 4.5 },
        uOpacity: { value: 0.25 },
        uTime: { value: 0 },
      },
      vertexShader: CMB_VERT_SHADER,
      fragmentShader: CMB_FRAG_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
    });

    // 4. Shared landmark geometries & indicator rings
    const nodeGeo = new THREE.SphereGeometry(0.26, 16, 12);
    const reticleGeo = new THREE.TorusGeometry(0.62, 0.045, 10, 36);
    const reticleMat = new THREE.MeshBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0.92,
    });
    const mwRingGeo = new THREE.RingGeometry(0.32, 0.44, 32);
    const mwRingMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const voidShellGeo = new THREE.SphereGeometry(2.2, 18, 14);
    const voidShellMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      wireframe: true,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });

    return {
      streamGeo,
      streamMat,
      webGeo,
      webMat,
      cmbGeo,
      cmbMat,
      nodeGeo,
      reticleGeo,
      reticleMat,
      mwRingGeo,
      mwRingMat,
      voidShellGeo,
      voidShellMat,
    };
  }, [resolvedTier]);

  const nodeMaterials = useMemo(() => {
    const map: Record<string, THREE.MeshBasicMaterial> = {};
    for (const node of COSMIC_STRUCTURE_CATALOG) {
      map[node.id] = new THREE.MeshBasicMaterial({ color: node.colorHex });
    }
    return map;
  }, []);

  useEffect(() => {
    return () => {
      assets.streamGeo.dispose();
      assets.streamMat.dispose();
      assets.webGeo.dispose();
      assets.webMat.dispose();
      assets.cmbGeo.dispose();
      assets.cmbMat.dispose();
      assets.nodeGeo.dispose();
      assets.reticleGeo.dispose();
      assets.reticleMat.dispose();
      assets.mwRingGeo.dispose();
      assets.mwRingMat.dispose();
      assets.voidShellGeo.dispose();
      assets.voidShellMat.dispose();
      Object.values(nodeMaterials).forEach((m) => m.dispose());
    };
  }, [assets, nodeMaterials]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (flowMatRef.current) {
      flowMatRef.current.uniforms.uTime.value = t;
      flowMatRef.current.uniforms.uOpacity.value =
        scaleTier === 'laniakea_flow' ? 0.92 : scaleTier === 'cosmic_web_bao' ? 0.65 : 0.42;
    }
    if (cmbMatRef.current) {
      cmbMatRef.current.uniforms.uTime.value = t;
      cmbMatRef.current.uniforms.uScale.value = 1.6 + Math.min(9.0, cmbMultipole / 110);
      const targetOpacity =
        scaleTier === 'cmb_horizon'
          ? 0.78
          : scaleTier === 'cosmic_web_bao'
          ? 0.34
          : 0.16 + redshiftSlider * 0.48;
      cmbMatRef.current.uniforms.uOpacity.value = targetOpacity;
    }
    if (reticleRef.current) {
      reticleRef.current.rotation.z = t * 0.9;
      reticleRef.current.rotation.x = Math.PI * 0.5 + Math.sin(t * 1.4) * 0.25;
      const pulse = 1.0 + Math.sin(t * 3.2) * 0.12;
      reticleRef.current.scale.setScalar(pulse);
    }
    if (mwBeaconRef.current) {
      const s = 1.0 + Math.sin(t * 2.5) * 0.18;
      mwBeaconRef.current.scale.setScalar(s);
    }
  });

  const selectedNode =
    COSMIC_STRUCTURE_CATALOG.find((n) => n.id === selectedNodeId) ?? COSMIC_STRUCTURE_CATALOG[5];

  return (
    <group name="laniakea-cosmic-web-scene">
      {/* Laniakea Peculiar-Velocity Streamlines */}
      <lineSegments
        visible={showFlow}
        geometry={assets.streamGeo}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      >
        <primitive object={assets.streamMat} ref={flowMatRef} attach="material" />
      </lineSegments>

      {/* Cosmic Web Galaxy Filaments */}
      <points
        geometry={assets.webGeo}
        material={assets.webMat}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />

      {/* Supervoid Wireframe Cavities (Bootes & Dipole Repeller) */}
      <mesh
        position={[6.6, 5.7, 4.3]}
        geometry={assets.voidShellGeo}
        material={assets.voidShellMat}
        raycast={NOOP_RAYCAST}
      />
      <mesh
        position={[-7.4, 1.3, 4.7]}
        scale={0.9}
        geometry={assets.voidShellGeo}
        material={assets.voidShellMat}
        raycast={NOOP_RAYCAST}
      />

      {/* Planck 2.725 K CMB Surface of Last Scattering Dome */}
      <mesh visible={showCmb} geometry={assets.cmbGeo} raycast={NOOP_RAYCAST}>
        <primitive object={assets.cmbMat} ref={cmbMatRef} attach="material" />
      </mesh>

      {/* Milky Way Origin Beacon */}
      <mesh
        ref={mwBeaconRef}
        rotation={[Math.PI * 0.5, 0, 0]}
        geometry={assets.mwRingGeo}
        material={assets.mwRingMat}
        raycast={NOOP_RAYCAST}
      />

      {/* Interactive 14 Extragalactic Landmark Nodes */}
      {COSMIC_STRUCTURE_CATALOG.map((node) => {
        const isSel = node.id === selectedNode.id;
        const scale = node.kind === 'attractor' || node.kind === 'horizon' ? 1.55 : isSel ? 1.45 : 1.0;
        return (
          <mesh
            key={node.id}
            position={[node.scenePos[0], node.scenePos[1], node.scenePos[2]]}
            scale={scale}
            geometry={assets.nodeGeo}
            material={nodeMaterials[node.id]}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedNodeId(node.id);
              setRedshiftSlider(redshiftZToSlider(node.redshiftZ));
            }}
          />
        );
      })}

      {/* Active Target Selection Reticle */}
      <mesh
        ref={reticleRef}
        position={[selectedNode.scenePos[0], selectedNode.scenePos[1], selectedNode.scenePos[2]]}
        geometry={assets.reticleGeo}
        material={assets.reticleMat}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};
