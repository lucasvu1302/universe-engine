import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/scenes/SpaceGames/shared/CharacterModels';

/**
 * Generates a crisp procedural planetary ground texture (craters, tactical rings, fractures)
 * owned locally by the caller and disposed on unmount.
 */
export function createPlanetaryArenaTexture(
  baseColor: string,
  craterColor: string,
  ringColor: string,
  seed = 1
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = size * 0.5;
  const bg = ctx.createRadialGradient(half, half, 20, half, half, half);
  bg.addColorStop(0, baseColor);
  bg.addColorStop(1, craterColor);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Deterministic surface craters & regolith speckles
  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 28;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.stroke();
  }

  // Concentric tactical arena rings (no square grid overhang!)
  ctx.strokeStyle = ringColor;
  ctx.globalAlpha = 0.28;
  for (const frac of [0.22, 0.45, 0.7, 0.92]) {
    ctx.lineWidth = frac === 0.92 ? 3 : 1.4;
    ctx.beginPath();
    ctx.arc(half, half, half * frac, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crosshair radar spokes
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.lineTo(half + Math.cos(a) * half * 0.92, half + Math.sin(a) * half * 0.92);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface SpaceGameStarfieldProps {
  tintHex?: string;
  count?: number;
  radius?: number;
}

/**
 * Lightweight 3D cosmic starfield & nebula dome shared across all 5 Space Games.
 * Zero dynamic lights, NOOP_RAYCAST, full GPU disposal on unmount.
 */
export const SpaceGameStarfield: React.FC<SpaceGameStarfieldProps> = ({
  tintHex = '#38bdf8',
  count = 1100,
  radius = 120,
}) => {
  const { geo, mat } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const tint = new THREE.Color(tintHex);
    const white = new THREE.Color('#f8fafc');
    const warm = new THREE.Color('#fde68a');
    const tmp = new THREE.Color();

    let s = 1337;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = radius * (0.72 + rand() * 0.45);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const pick = rand();
      tmp.copy(pick < 0.6 ? white : pick < 0.85 ? tint : warm);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.95,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      sizeAttenuation: true,
      depthWrite: false,
    });

    return { geo: geometry, mat: material };
  }, [count, radius, tintHex]);

  useEffect(() => {
    return () => {
      geo.dispose();
      mat.dispose();
    };
  }, [geo, mat]);

  return <points geometry={geo} material={mat} raycast={NOOP_RAYCAST} />;
};

interface CosmicSkyDomeProps {
  zenithHex?: string;
  horizonHex?: string;
  nebulaHex?: string;
  radius?: number;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uNebula;
  varying vec3 vDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
          mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
          mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * noise3(p);
      p *= 2.07;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
    float horizonMix = pow(1.0 - abs(d.y), 2.8);
    vec3 baseCol = mix(uZenith, uHorizon, horizonMix);

    // Diagonal Milky Way / Nebula ribbon
    float band = exp(-pow((d.y * 0.85 - d.x * 0.45 + 0.08) * 3.1, 2.0));
    float neb = fbm(d * 3.8 + vec3(1.2, 0.5, -0.8));
    vec3 nebulaGlow = uNebula * band * smoothstep(0.28, 0.82, neb) * 0.95;

    // Horizon celestial sun/moon scatter halo
    vec3 keyDir = normalize(vec3(0.35, 0.32, -0.88));
    float sunAlign = max(0.0, dot(d, keyDir));
    vec3 scatter = uHorizon * pow(sunAlign, 10.0) * 0.55;

    gl_FragColor = vec4(baseCol + nebulaGlow + scatter, 1.0);
  }
`;

/**
 * Volumetric procedural GLSL atmospheric & Milky Way nebula sky dome (zero external assets, 0 lights).
 */
export const CosmicSkyDome: React.FC<CosmicSkyDomeProps> = ({
  zenithHex = '#030712',
  horizonHex = '#1e3a8a',
  nebulaHex = '#38bdf8',
  radius = 148,
}) => {
  const { geo, mat } = useMemo(() => {
    const geometry = new THREE.SphereGeometry(radius, 32, 20);
    const material = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: {
        uZenith: { value: new THREE.Color(zenithHex) },
        uHorizon: { value: new THREE.Color(horizonHex) },
        uNebula: { value: new THREE.Color(nebulaHex) },
      },
      side: THREE.BackSide,
      depthWrite: false,
    });
    return { geo: geometry, mat: material };
  }, [radius, zenithHex, horizonHex, nebulaHex]);

  useEffect(() => {
    return () => {
      geo.dispose();
      mat.dispose();
    };
  }, [geo, mat]);

  return <mesh geometry={geo} material={mat} raycast={NOOP_RAYCAST} />;
};
