import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { CELESTIAL_BODIES } from '@/data/celestialData';

export type ExosphereTailMode = 'sodium' | 'escaping_haze' | 'ion_stripping' | 'none';

export interface ExosphereTailProfile {
  active: boolean;
  mode: ExosphereTailMode;
  tailLengthScale: number;
  sodiumIntensity: number;
  hazeEscapeOpacity: number;
  ionStrippingRate: number;
  colorHex: string;
}

export interface PlanetaryExosphereTailProps {
  bodyId: string;
  visualRadius: number;
  solarDistanceAU?: number;
  magnetosphereEnabled?: boolean;
  forceStrip?: boolean;
  sunPosition?: [number, number, number];
  visible?: boolean;
}

export const NATURALLY_MAGNETIZED_BODIES: ReadonlySet<string> = new Set([
  'earth',
  'mercury',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'ganymede',
]);

const ION_STREAM_PARTICLE_COUNT = 64;
const EXOSPHERE_TAIL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;

void main() {
  vUv = uv;
  vLocalPos = position;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewNormal = normalize(normalMatrix * normal);
  vViewPos = -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
}
`;

const EXOSPHERE_TAIL_FRAG = /* glsl */ `
precision highp float;

uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
uniform float uNoiseScale;

varying vec2 vUv;
varying vec3 vViewNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3D(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
      mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x),
      f.y
    ),
    mix(
      mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
      mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x),
      f.y
    ),
    f.z
  );
}

float fbm3D(vec3 p) {
  float value = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 3; i++) {
    value += amp * noise3D(p);
    p = p * 2.07 + vec3(13.1, 7.7, 5.3);
    amp *= 0.5;
  }
  return value;
}

void main() {
  vec3 viewDir = normalize(vViewPos);
  // Strong Fresnel grazing fade-out so silhouette edges vanish smoothly to 0.0 alpha
  float fresnel = pow(max(0.0, abs(dot(normalize(vViewNormal), viewDir))), 2.6);

  // CylinderGeometry UV: vUv.y = 0 at planet base, vUv.y = 1 at far tail tip
  float baseFade = smoothstep(0.0, 0.22, vUv.y);
  float tipFade = 1.0 - smoothstep(0.42, 1.0, vUv.y);

  vec3 flowCoord = vLocalPos * uNoiseScale - vec3(0.0, uTime * 0.9, 0.0);
  float fbm = fbm3D(flowCoord);
  float filaments = fbm3D(vec3(vUv.x * 8.0, vUv.y * 3.0 - uTime * 0.7, fbm * 1.6));
  float gossamer = smoothstep(0.24, 0.84, fbm * 0.58 + filaments * 0.52);

  float rawAlpha = baseFade * tipFade * fresnel * (0.32 + 0.68 * gossamer) * uOpacity;
  float alpha = clamp(rawAlpha, 0.0, 0.30);
  if (alpha < 0.004) discard;

  gl_FragColor = vec4(uColor * (0.85 + 0.35 * gossamer), alpha);
}
`;

const ION_PARTICLE_VERT = /* glsl */ `
attribute float aAlpha;
uniform float uPointSize;
varying float vAlpha;

void main() {
  vAlpha = aAlpha;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uPointSize * clamp(160.0 / max(0.5, -mvPosition.z), 0.5, 2.6);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const ION_PARTICLE_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uColor;
varying float vAlpha;

void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float r2 = dot(c, c);
  if (r2 > 0.25) discard;
  float glow = exp(-r2 * 14.0) * smoothstep(0.25, 0.02, r2);
  float alpha = clamp(glow * vAlpha * 0.30, 0.0, 0.30);
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(uColor * 1.2, alpha);
}
`;

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function isKnownWorld(bodyId: string): boolean {
  if (!bodyId) return false;
  return bodyId === 'pluto' || Object.prototype.hasOwnProperty.call(CELESTIAL_BODIES, bodyId);
}

function makeInactiveProfile(): ExosphereTailProfile {
  return {
    active: false,
    mode: 'none',
    tailLengthScale: 1.0,
    sodiumIntensity: 0.0,
    hazeEscapeOpacity: 0.0,
    ionStrippingRate: 0.05,
    colorHex: '#38bdf8',
  };
}

/**
 * Computes the teardrop bow-envelope radius at normalized axial coordinate t in [0, 1].
 */
function computeWakeEnvelopeRadius(t: number, visualRadius: number): number {
  const bowPeak = Math.max(0.2, visualRadius * 1.18);
  const bowRamp = 0.52 + 0.48 * Math.sin(Math.min(1.0, t * 3.8) * Math.PI * 0.5);
  const parabolicTaper = 0.06 + 0.94 * Math.pow(Math.max(0.0, 1.0 - t), 0.78);
  return bowPeak * bowRamp * parabolicTaper;
}

/**
 * Pure evaluator for Mercury perihelion-enhanced sodium tail (589 nm),
 * Pluto escaping N2/CH4 atmospheric haze, and solar-wind ion stripping when
 * a naturally magnetized planet's shield is disabled or forceStrip is enabled
 * for a known world.
 */
export function evaluateExosphereTailProfile(
  bodyId: string,
  solarDistanceAU: number,
  magnetosphereEnabled = true,
  forceStrip = false
): ExosphereTailProfile {
  if (!isKnownWorld(bodyId)) {
    return makeInactiveProfile();
  }

  const dist = clamp(solarDistanceAU, 0.05, 100);

  if (bodyId === 'mercury') {
    // Mercury orbits 0.307 AU (perihelion) to 0.467 AU (aphelion)
    const periFactor = clamp((0.467 / dist) ** 2, 0.6, 3.2);
    const shieldPenalty = magnetosphereEnabled ? 1.0 : 1.45;
    return {
      active: true,
      mode: 'sodium',
      tailLengthScale: 2.8 * periFactor * shieldPenalty,
      sodiumIntensity: clamp(0.42 * periFactor, 0.25, 1.0),
      hazeEscapeOpacity: 0.0,
      ionStrippingRate: 0.18 * periFactor * shieldPenalty,
      colorHex: '#f59e0b',
    };
  }

  if (bodyId === 'dwarf_pluto' || bodyId === 'pluto') {
    return {
      active: true,
      mode: 'escaping_haze',
      tailLengthScale: 3.4,
      sodiumIntensity: 0.0,
      hazeEscapeOpacity: 0.38,
      ionStrippingRate: magnetosphereEnabled ? 0.12 : 0.28,
      colorHex: '#7dd3fc',
    };
  }

  const isNaturallyMagnetized = NATURALLY_MAGNETIZED_BODIES.has(bodyId);
  if ((isNaturallyMagnetized && !magnetosphereEnabled) || forceStrip) {
    const fluxScale = clamp(1.0 / (dist * dist), 0.02, 4.0);
    return {
      active: true,
      mode: 'ion_stripping',
      tailLengthScale: clamp(2.4 + Math.sqrt(fluxScale) * 1.4, 1.8, 5.5),
      sodiumIntensity: 0.0,
      hazeEscapeOpacity: 0.12,
      ionStrippingRate: clamp(0.65 * fluxScale, 0.15, 2.5),
      colorHex: '#38bdf8',
    };
  }

  return makeInactiveProfile();
}

export const PlanetaryExosphereTail: React.FC<PlanetaryExosphereTailProps> = ({
  bodyId,
  visualRadius,
  solarDistanceAU = 1.0,
  magnetosphereEnabled = true,
  forceStrip = false,
  sunPosition = [0, 0, 0],
  visible = true,
}) => {
  const groupRef = useRef<THREE.Group>(null);

  const profile = useMemo(
    () => evaluateExosphereTailProfile(bodyId, solarDistanceAU, magnetosphereEnabled, forceStrip),
    [bodyId, solarDistanceAU, magnetosphereEnabled, forceStrip]
  );

  const scratchWorldPos = useMemo(() => new THREE.Vector3(), []);
  const scratchWorldScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const scratchSunVec = useMemo(() => new THREE.Vector3(), []);
  const scratchAntiSun = useMemo(() => new THREE.Vector3(), []);
  const scratchUp = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const scratchQuat = useMemo(() => new THREE.Quaternion(), []);

  const gpu = useMemo(() => {
    const length = Math.max(0.5, visualRadius * profile.tailLengthScale);
    // Build curved teardrop bow envelope from open-ended CylinderGeometry(0.1, 1, length, 36, 20, true)
    const geo = new THREE.CylinderGeometry(0.1, 1, length, 36, 20, true);
    geo.translate(0, length * 0.5, 0);

    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      const t = clamp(vy / length, 0, 1);
      const rOrig = Math.hypot(vx, vz);
      const targetR = computeWakeEnvelopeRadius(t, visualRadius);
      // Tuck base slightly sunward inside terminator so the bow wraps smoothly around limbs
      const bowSink = -visualRadius * 0.16 * Math.pow(1.0 - t, 3.0);
      if (rOrig > 1e-6) {
        const scale = targetR / rOrig;
        posAttr.setXYZ(i, vx * scale, vy + bowSink, vz * scale);
      } else {
        posAttr.setY(i, vy + bowSink);
      }
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();

    const baseOpacity = Math.min(
      0.30,
      Math.max(profile.sodiumIntensity, profile.hazeEscapeOpacity, profile.ionStrippingRate * 0.45) * 0.55
    );

    const mat = new THREE.ShaderMaterial({
      vertexShader: EXOSPHERE_TAIL_VERT,
      fragmentShader: EXOSPHERE_TAIL_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(profile.colorHex) },
        uOpacity: { value: baseOpacity },
        uTime: { value: 0 },
        uNoiseScale: { value: 1.6 / Math.max(0.35, visualRadius) },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    // 64 drifting additive solar-wind ion stream particles
    const particlePositions = new Float32Array(ION_STREAM_PARTICLE_COUNT * 3);
    const particleAlphas = new Float32Array(ION_STREAM_PARTICLE_COUNT);
    const particleSeeds = Array.from({ length: ION_STREAM_PARTICLE_COUNT }, (_, i) => ({
      phase: (i * 0.61803398875) % 1.0,
      angle: ((i * 137.508) * Math.PI) / 180,
      radialFrac: 0.25 + 0.62 * (((i * 29) % 17) / 16),
      speed: 0.22 + 0.24 * (((i * 19) % 11) / 10),
    }));

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    particleGeo.setAttribute('aAlpha', new THREE.BufferAttribute(particleAlphas, 1));

    const basePointSize = Math.max(4.0, visualRadius * 10.0);
    const particleMat = new THREE.ShaderMaterial({
      vertexShader: ION_PARTICLE_VERT,
      fragmentShader: ION_PARTICLE_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(profile.colorHex) },
        uPointSize: { value: basePointSize },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geo, mat, particleGeo, particleMat, particleSeeds, length, basePointSize };
  }, [visualRadius, profile]);

  useEffect(() => {
    return () => {
      gpu.geo.dispose();
      gpu.mat.dispose();
      gpu.particleGeo.dispose();
      gpu.particleMat.dispose();
    };
  }, [gpu]);

  useFrame((state) => {
    const group = groupRef.current;
    if (!group || !visible || !profile.active) return;

    if (typeof group.getWorldPosition === 'function') {
      group.getWorldPosition(scratchWorldPos);
      scratchSunVec.set(sunPosition[0], sunPosition[1], sunPosition[2]);
      scratchAntiSun.subVectors(scratchWorldPos, scratchSunVec);
      if (scratchAntiSun.lengthSq() > 1e-8) {
        scratchAntiSun.normalize();
        scratchQuat.setFromUnitVectors(scratchUp, scratchAntiSun);
        group.quaternion.copy(scratchQuat);
      }
    }

    const t = state.clock.elapsedTime;
    gpu.mat.uniforms.uTime.value = t;
    if (typeof group.getWorldScale === 'function') {
      group.getWorldScale(scratchWorldScale);
      gpu.particleMat.uniforms.uPointSize.value =
        gpu.basePointSize * Math.max(0.001, scratchWorldScale.x);
    }

    const pAttr = gpu.particleGeo.attributes.position as THREE.BufferAttribute;
    const aAttr = gpu.particleGeo.attributes.aAlpha as THREE.BufferAttribute;
    for (let i = 0; i < ION_STREAM_PARTICLE_COUNT; i++) {
      const seed = gpu.particleSeeds[i];
      const u = (seed.phase + t * seed.speed) % 1.0;
      const y = u * gpu.length;
      const envR = computeWakeEnvelopeRadius(u, visualRadius) * seed.radialFrac;
      const theta = seed.angle + t * 0.45 + u * 1.4;
      pAttr.setXYZ(i, Math.cos(theta) * envR, y, Math.sin(theta) * envR);
      const fadeIn = Math.min(1, u / 0.18);
      const fadeOut = Math.min(1, Math.max(0, (1.0 - u) / 0.35));
      aAttr.setX(i, fadeIn * fadeOut);
    }
    pAttr.needsUpdate = true;
    aAttr.needsUpdate = true;
  });

  if (!visible || !profile.active) return null;

  return (
    <group ref={groupRef} name={`exosphere-tail-${bodyId}`}>
      <mesh
        geometry={gpu.geo}
        material={gpu.mat}
        raycast={NOOP_RAYCAST}
      />
      <points
        name={`exosphere-ion-stream-${bodyId}`}
        geometry={gpu.particleGeo}
        material={gpu.particleMat}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};
