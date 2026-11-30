import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';

export type AuroraLightningBodyId = 'jupiter' | 'saturn' | 'venus' | 'ganymede' | 'uranus' | 'neptune';

export const PLANETARY_AURORA_TILT_DEG = {
  uranus: 59,
  neptune: 47,
  ganymede: 14,
} as const;

export interface QuadrupoleAuroraTransform {
  tiltDeg: number;
  tiltRad: number;
  dipoleOffsetRadii: number;
}

/**
 * Returns Voyager 2 offset tilted quadrupole magnetic aurora parameters for Uranus (59°),
 * Neptune (47°), and Ganymede (14°).
 */
export function computeQuadrupoleAuroraTransform(
  bodyId: 'uranus' | 'neptune' | 'ganymede'
): QuadrupoleAuroraTransform {
  if (bodyId === 'uranus') {
    return {
      tiltDeg: PLANETARY_AURORA_TILT_DEG.uranus,
      tiltRad: THREE.MathUtils.degToRad(PLANETARY_AURORA_TILT_DEG.uranus),
      dipoleOffsetRadii: 0.31,
    };
  }
  if (bodyId === 'neptune') {
    return {
      tiltDeg: PLANETARY_AURORA_TILT_DEG.neptune,
      tiltRad: THREE.MathUtils.degToRad(PLANETARY_AURORA_TILT_DEG.neptune),
      dipoleOffsetRadii: 0.55,
    };
  }
  return {
    tiltDeg: PLANETARY_AURORA_TILT_DEG.ganymede,
    tiltRad: THREE.MathUtils.degToRad(PLANETARY_AURORA_TILT_DEG.ganymede),
    dipoleOffsetRadii: 0.04,
  };
}

export interface PlanetaryAuroraAndLightningProps {
  bodyId: AuroraLightningBodyId;
  visualRadius: number;
  visible?: boolean;
}

const LIGHTNING_STORM_CELL_COUNT = 32;
const AURORA_CURTAIN_VERT = /* glsl */ `
uniform float uTime;
uniform float uRadius;

varying vec2 vUv;
varying vec3 vNormalDir;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec3 pos = position;

  // Undulating solar-wind Alfvén waves along the polar auroral crown
  float angle = uv.x * 6.2831853;
  float solarWindWave =
    sin(angle * 5.0 + uTime * 2.1) * 0.046 +
    cos(angle * 11.0 - uTime * 2.9 + uv.y * 2.4) * 0.028 +
    sin(angle * 17.0 + uTime * 3.8) * 0.014;
  float radialPush = solarWindWave * uRadius * (0.25 + 0.75 * uv.y);

  vec2 horiz = normalize(vec2(pos.x, pos.z) + vec2(1e-5, 0.0));
  pos.x += horiz.x * radialPush;
  pos.z += horiz.y * radialPush;

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  vNormalDir = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPosition.xyz);

  gl_Position = projectionMatrix * mvPosition;
}
`;

const AURORA_CURTAIN_FRAG = /* glsl */ `
precision highp float;

uniform float uTime;
uniform vec3 uBodyTint;

varying vec2 vUv;
varying vec3 vNormalDir;
varying vec3 vViewDir;

void main() {
  float angle = vUv.x * 6.2831853;

  // Vertical magnetic field curtain rays shimmering with solar-wind excitation
  float ray1 = 0.5 + 0.5 * sin(angle * 22.0 + uTime * 1.9 + sin(angle * 5.0 - uTime * 0.7) * 1.4);
  float ray2 = 0.5 + 0.5 * sin(angle * 41.0 - uTime * 2.5 + vUv.y * 1.5);
  float curtainRays = mix(0.28, 1.0, pow(clamp(ray1 * 0.62 + ray2 * 0.38, 0.0, 1.0), 1.7));

  // Smoothstep edge feathering: alpha -> 0 cleanly at both bottom (vUv.y = 0) and top (vUv.y = 1)
  float bottomFeather = smoothstep(0.0, 0.24, vUv.y);
  float topFeather = 1.0 - smoothstep(0.54, 1.0, vUv.y);
  float verticalMask = bottomFeather * topFeather;

  float ndotv = clamp(abs(dot(normalize(vNormalDir), normalize(vViewDir))), 0.0, 1.0);
  float grazing = 0.36 + 0.64 * pow(1.0 - ndotv, 1.4);

  // Cyan-emerald-to-violet altitude gradient blended with planetary quadrupole tint
  vec3 emeraldLower = vec3(0.10, 0.94, 0.56);
  vec3 cyanMid = mix(vec3(0.14, 0.84, 0.96), uBodyTint, 0.35);
  vec3 violetUpper = vec3(0.58, 0.30, 0.98);

  vec3 col = mix(emeraldLower, cyanMid, smoothstep(0.14, 0.48, vUv.y));
  col = mix(col, violetUpper, smoothstep(0.46, 0.90, vUv.y));

  float alpha = verticalMask * curtainRays * grazing * 0.78;
  if (alpha < 0.005) discard;

  gl_FragColor = vec4(col * 1.15, clamp(alpha, 0.0, 0.86));
}
`;

const LIGHTNING_CELL_VERT = /* glsl */ `
attribute float aPhase;
uniform float uTime;
uniform float uPointSize;
varying float vFlash;

void main() {
  // Asynchronous per-cluster convective lightning flashes
  float t = uTime * 2.3 + aPhase * 19.73;
  float burst = pow(max(0.0, sin(t * 2.7 + aPhase * 7.0) * cos(t * 4.3 - aPhase * 11.0)), 4.0);
  float secondary = pow(max(0.0, sin(t * 7.9 + aPhase * 13.0)), 6.0) * 0.65;
  vFlash = clamp(0.06 + burst * 0.94 + secondary * burst, 0.0, 1.0);

  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uPointSize * (0.55 + 0.85 * vFlash) * clamp(240.0 / max(0.5, -mvPosition.z), 0.35, 3.0);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const LIGHTNING_CELL_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uColor;
varying float vFlash;

void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float r2 = dot(c, c);
  if (r2 > 0.25) discard;

  float glow = exp(-r2 * 11.0) * smoothstep(0.25, 0.02, r2);
  float alpha = clamp(glow * vFlash, 0.0, 0.92);
  if (alpha < 0.01) discard;

  gl_FragColor = vec4(uColor * (0.85 + 0.65 * vFlash), alpha);
}
`;

/**
 * Renders:
 * - Deep atmospheric lightning storm cells on Jupiter, Saturn & Venus (32 asynchronous shader points)
 * - Ganymede's undulating dual 3D auroral curtain crowns
 * - Uranus's 59° and Neptune's 47° offset quadrupole 3D auroral curtain crowns
 */
export const PlanetaryAuroraAndLightning: React.FC<PlanetaryAuroraAndLightningProps> = ({
  bodyId,
  visualRadius,
  visible = true,
}) => {
  const auroraGroupRef = useRef<THREE.Group>(null);
  const lightningRef = useRef<THREE.Points>(null);
  const scratchWorldScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const basePointSize = Math.max(4.5, visualRadius * 24.0);

  const hasAurora = bodyId === 'uranus' || bodyId === 'neptune' || bodyId === 'ganymede';
  const hasLightning = bodyId === 'jupiter' || bodyId === 'saturn' || bodyId === 'venus';

  const auroraTransform = useMemo(() => {
    if (!hasAurora) return null;
    return computeQuadrupoleAuroraTransform(bodyId as 'uranus' | 'neptune' | 'ganymede');
  }, [bodyId, hasAurora]);

  const gpu = useMemo(() => {
    let curtainGeo: THREE.CylinderGeometry | null = null;
    let curtainMat: THREE.ShaderMaterial | null = null;

    if (hasAurora) {
      const rBot = visualRadius * 0.42;
      const rTop = visualRadius * 0.54;
      const curtainHeight = visualRadius * 0.26;
      curtainGeo = new THREE.CylinderGeometry(rTop, rBot, curtainHeight, 64, 8, true);
      const tintHex =
        bodyId === 'uranus' ? '#67e8f9' : bodyId === 'neptune' ? '#818cf8' : '#38bdf8';
      curtainMat = new THREE.ShaderMaterial({
        vertexShader: AURORA_CURTAIN_VERT,
        fragmentShader: AURORA_CURTAIN_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uRadius: { value: visualRadius },
          uBodyTint: { value: new THREE.Color(tintHex) },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
    }

    let boltGeo: THREE.BufferGeometry | null = null;
    let boltMat: THREE.ShaderMaterial | null = null;

    if (hasLightning) {
      const boltPositions: number[] = [];
      const boltPhases: number[] = [];
      for (let i = 0; i < LIGHTNING_STORM_CELL_COUNT; i++) {
        const lat = (((i * 37 + 11) % 100) / 100 - 0.5) * 1.28;
        const lon = ((i * 0.61803398875) % 1.0) * Math.PI * 2;
        const r = visualRadius * 1.012;
        boltPositions.push(
          r * Math.cos(lat) * Math.cos(lon),
          r * Math.sin(lat),
          r * Math.cos(lat) * Math.sin(lon)
        );
        boltPhases.push(((i * 53 + 7) % LIGHTNING_STORM_CELL_COUNT) / LIGHTNING_STORM_CELL_COUNT);
      }
      boltGeo = new THREE.BufferGeometry();
      boltGeo.setAttribute('position', new THREE.Float32BufferAttribute(boltPositions, 3));
      boltGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(boltPhases, 1));
      boltMat = new THREE.ShaderMaterial({
        vertexShader: LIGHTNING_CELL_VERT,
        fragmentShader: LIGHTNING_CELL_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(bodyId === 'venus' ? '#fde68a' : '#bae6fd') },
          uPointSize: { value: Math.max(4.5, visualRadius * 24.0) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
    }

    return { curtainGeo, curtainMat, boltGeo, boltMat };
  }, [bodyId, visualRadius, hasAurora, hasLightning]);

  useEffect(() => {
    return () => {
      gpu.curtainGeo?.dispose();
      gpu.curtainMat?.dispose();
      gpu.boltGeo?.dispose();
      gpu.boltMat?.dispose();
    };
  }, [gpu]);

  useFrame(({ clock }) => {
    if (!visible) return;
    const t = clock.elapsedTime;
    if (gpu.curtainMat) {
      gpu.curtainMat.uniforms.uTime.value = t;
    }
    if (auroraGroupRef.current?.rotation && bodyId === 'ganymede') {
      // Swaying dual aurora curtain crowns under Jupiter's magnetospheric wobble
      auroraGroupRef.current.rotation.z = Math.sin(t * 1.6) * 0.14;
    }
    if (lightningRef.current && gpu.boltMat) {
      gpu.boltMat.uniforms.uTime.value = t;
      if (typeof lightningRef.current.getWorldScale === 'function') {
        lightningRef.current.getWorldScale(scratchWorldScale);
        gpu.boltMat.uniforms.uPointSize.value =
          basePointSize * Math.max(0.001, scratchWorldScale.x);
      }
    }
  });

  if (!visible) return null;

  return (
    <group name={`planetary-aurora-lightning-${bodyId}`}>
      {hasAurora && auroraTransform && gpu.curtainGeo && gpu.curtainMat && (
        <group
          ref={auroraGroupRef}
          name={`quadrupole-aurora-${bodyId}`}
          position={[
            visualRadius * auroraTransform.dipoleOffsetRadii * 0.45,
            -visualRadius * auroraTransform.dipoleOffsetRadii * 0.2,
            0,
          ]}
          rotation={[0, 0, auroraTransform.tiltRad]}
        >
          <mesh
            name={`${bodyId}-aurora-north`}
            position={[0, visualRadius * 0.91, 0]}
            geometry={gpu.curtainGeo}
            material={gpu.curtainMat}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            name={`${bodyId}-aurora-south`}
            position={[0, -visualRadius * 0.91, 0]}
            rotation={[Math.PI, 0, 0]}
            geometry={gpu.curtainGeo}
            material={gpu.curtainMat}
            raycast={NOOP_RAYCAST}
          />
        </group>
      )}
      {hasLightning && gpu.boltGeo && gpu.boltMat && (
        <points
          ref={lightningRef}
          name={`${bodyId}-deep-lightning`}
          geometry={gpu.boltGeo}
          material={gpu.boltMat}
          raycast={NOOP_RAYCAST}
        />
      )}
    </group>
  );
};
