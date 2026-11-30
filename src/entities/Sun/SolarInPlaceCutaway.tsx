import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import {
  SOLAR_INTERIOR_ZONES,
  clampSolarCutawayAngle,
  computeSolarCycleState,
  getSolarChannelMeta,
  type SolarChannelId,
  type SolarCutawayAngle,
  type SolarHelioPMode,
} from '@/simulation/heliophysics/SolarHelioPhysics';

export interface SolarInPlaceCutawayProps {
  sunRadius?: number;
  solarCutawayAngleDeg?: SolarCutawayAngle;
  solarHelioPMode?: SolarHelioPMode;
  solarChannel?: SolarChannelId;
  solarCycleYear?: number | null;
  epochYear?: number;
}

function getPModeParams(mode: SolarHelioPMode): { l: number; m: number; amp: number } {
  if (mode === 'l2_m2') return { l: 2, m: 2, amp: 0.045 };
  if (mode === 'l6_m4') return { l: 6, m: 4, amp: 0.042 };
  if (mode === 'l12_m8') return { l: 12, m: 8, amp: 0.036 };
  return { l: 0, m: 0, amp: 0 };
}

const GLSL_SOLAR_NOISE = /* glsl */ `
  float sHash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float sNoise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = sHash31(i);
    float n100 = sHash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = sHash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = sHash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = sHash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = sHash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = sHash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = sHash31(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  float pModeHarmonic(vec3 dir, float modeL, float modeM, float t) {
    if (modeL < 0.5) return 0.0;
    float cosT = clamp(dir.y, -1.0, 1.0);
    float sin2 = max(0.0, 1.0 - cosT * cosT);
    float cos2 = cosT * cosT;
    float phi = atan(dir.z, dir.x);
    if (modeL < 3.0) {
      return sin2 * cos(2.0 * phi - 2.2 * t);
    }
    if (modeL < 8.0) {
      float sin4 = sin2 * sin2;
      float p64 = (sin4 * (11.0 * cos2 - 1.0)) / 2.2;
      return p64 * cos(4.0 * phi - 3.6 * t);
    }
    float sin4 = sin2 * sin2;
    float sin8 = sin4 * sin4;
    float cos4 = cos2 * cos2;
    float p128 = (sin8 * (161.0 * cos4 - 42.0 * cos2 + 1.0)) / 1.3;
    return p128 * cos(modeM * phi - 5.2 * t);
  }
`;

const SOLAR_SHELL_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPModeL;
  uniform float uPModeM;
  uniform float uPModeAmp;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vPModeWave;

  ${GLSL_SOLAR_NOISE}

  void main() {
    vec3 dir = normalize(position);
    float wave = pModeHarmonic(dir, uPModeL, uPModeM, uTime);
    vPModeWave = wave;
    vec3 displaced = position * (1.0 + wave * uPModeAmp);
    vLocalPos = displaced;
    vec4 wp = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SOLAR_SHELL_FRAG = /* glsl */ `
  precision highp float;
  uniform float uCutAngleRad;
  uniform float uTime;
  uniform float uChannelIndex;
  uniform float uHalePolarity;
  uniform vec3 uCoreColor;
  uniform vec3 uRimColor;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vPModeWave;

  ${GLSL_SOLAR_NOISE}

  void main() {
    vec3 p = normalize(vLocalPos);
    float horiz = length(p.xz);
    float phi = horiz > 0.0001 ? atan(p.z, p.x) : 0.0;
    if (phi < 0.0) phi += 6.2831853;
    if (uCutAngleRad > 0.01 && phi < uCutAngleRad) {
      discard;
    }

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float mu = clamp(abs(dot(N, V)), 0.0, 1.0);
    float gran = sNoise3(p * 11.0 + vec3(uTime * 0.2, -uTime * 0.12, uTime * 0.16));
    float meso = sNoise3(p * 4.5 + vec3(0.0, uTime * 0.08, 0.0));

    vec3 col = mix(uRimColor, uCoreColor, clamp(gran * 0.65 + meso * 0.35, 0.0, 1.0));
    if (uChannelIndex >= 4.5) {
      float hemi = p.y >= 0.0 ? 1.0 : -1.0;
      float hale = uHalePolarity < 0.0 ? -1.0 : 1.0;
      float bipole = sin(p.x * 8.0 + p.z * 5.0) * smoothstep(0.1, 0.45, abs(p.y)) * hemi * hale;
      col = bipole >= 0.0
        ? mix(vec3(0.45, 0.48, 0.52), vec3(0.98, 0.99, 1.0), min(1.0, bipole * 1.4))
        : mix(vec3(0.45, 0.48, 0.52), vec3(0.05, 0.07, 0.10), min(1.0, -bipole * 1.4));
    }

    // Highlight p-mode pressure nodes/antinodes when active
    col += vec3(0.35, 0.85, 1.0) * max(0.0, vPModeWave) * 0.35;
    col -= vec3(0.18, 0.06, 0.02) * max(0.0, -vPModeWave) * 0.25;

    float limb = 0.45 + 0.55 * pow(mu, 0.45);
    gl_FragColor = vec4(col * limb, 1.0);
  }
`;

const SOLAR_CROSS_FACE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPModeL;
  uniform float uPModeM;
  uniform float uPModeAmp;
  varying vec2 vLocalXY;
  varying float vPModeWave;

  ${GLSL_SOLAR_NOISE}

  void main() {
    vec3 dir = length(position) > 0.0001 ? normalize(position) : vec3(1.0, 0.0, 0.0);
    float wave = pModeHarmonic(dir, uPModeL, uPModeM, uTime);
    vPModeWave = wave;
    vec3 displaced = position * (1.0 + wave * uPModeAmp * 0.7);
    vLocalXY = displaced.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const SOLAR_CROSS_FACE_FRAG = /* glsl */ `
  precision highp float;
  uniform float uRadius;
  uniform float uCoreBound;
  uniform float uRadBound;
  uniform float uConvBound;
  uniform float uTime;
  uniform float uPModeL;
  uniform float uPModeM;
  uniform vec3 uCoreCol;
  uniform vec3 uRadCol;
  uniform vec3 uConvCol;
  uniform vec3 uRimCol;
  varying vec2 vLocalXY;
  varying float vPModeWave;

  ${GLSL_SOLAR_NOISE}

  void main() {
    float rNorm = length(vLocalXY) / max(0.0001, uRadius);
    if (rNorm > 1.005) discard;
    if (rNorm < uCoreBound * 0.96) discard;

    float ang = atan(vLocalXY.y, vLocalXY.x);
    float swirl = sNoise3(vec3(vLocalXY / max(0.001, uRadius) * 6.5, uTime * 0.18));
    float radRay = sin(ang * 18.0 + swirl * 3.0) * 0.5 + 0.5;

    vec3 col;
    if (rNorm <= uRadBound) {
      // Zone 2: Radiative Zone (0.25..0.70) - dense photon diffusion striations
      float t = (rNorm - uCoreBound) / max(0.01, uRadBound - uCoreBound);
      col = mix(uCoreCol * 0.95, uRadCol, t) * (0.85 + 0.25 * radRay);
    } else if (rNorm <= uConvBound * 0.965) {
      // Zone 3: Convection Zone (0.70..0.965) - rising boiling convective plumes
      float plume = sNoise3(vec3(rNorm * 14.0 - uTime * 0.35, ang * 6.0, uTime * 0.12));
      col = mix(uRadCol * 0.9, uConvCol, clamp(plume * 1.15, 0.0, 1.0));
    } else {
      // Zone 4: Photosphere & Chromosphere Rim
      col = mix(uConvCol, uRimCol, smoothstep(0.965, 1.0, rNorm)) * 1.25;
    }

    // Sharp zone boundary indicators (tachocline at 0.70, core boundary at 0.25)
    float bCore = 1.0 - smoothstep(0.0, 0.012, abs(rNorm - uCoreBound));
    float bTachocline = 1.0 - smoothstep(0.0, 0.014, abs(rNorm - uRadBound));
    col += vec3(1.0, 0.96, 0.8) * (bCore * 0.45 + bTachocline * 0.38);

    // Acoustic p-mode standing wave visualization inside interior cross-section
    if (uPModeL > 0.5) {
      float radialHarmonic = sin(rNorm * (uPModeL * 1.6 + 3.0) - uTime * 2.4);
      col += vec3(0.25, 0.85, 1.0) * max(0.0, vPModeWave * radialHarmonic) * 0.42;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const SOLAR_CORE_VERT = /* glsl */ `
  varying vec3 vLocalDir;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vLocalDir = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SOLAR_CORE_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3 uCoreColor;
  varying vec3 vLocalDir;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  ${GLSL_SOLAR_NOISE}

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = max(dot(N, V), 0.0);
    float fresnel = pow(clamp(1.0 - ndv, 0.001, 1.0), 2.0);
    float fusion = sNoise3(vLocalDir * 7.0 + vec3(uTime * 0.24, -uTime * 0.18, uTime * 0.15));
    vec3 col = uCoreColor * (1.1 + 0.35 * fusion) + vec3(1.0, 0.92, 0.65) * fresnel * 0.65;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const SOLAR_RAD_SHELL_FRAG = /* glsl */ `
  precision highp float;
  uniform float uCutAngleRad;
  uniform float uTime;
  uniform vec3 uRadColor;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  ${GLSL_SOLAR_NOISE}

  void main() {
    vec3 p = normalize(vLocalPos);
    float horiz = length(p.xz);
    float phi = horiz > 0.0001 ? atan(p.z, p.x) : 0.0;
    if (phi < 0.0) phi += 6.2831853;
    if (uCutAngleRad > 0.01 && phi < uCutAngleRad * 0.62) {
      discard;
    }
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float rim = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.001, 1.0), 2.2);
    float diff = sNoise3(p * 6.0 + vec3(0.0, uTime * 0.14, 0.0));
    vec3 col = uRadColor * (0.78 + 0.38 * diff) + vec3(1.0, 0.78, 0.3) * rim * 0.55;
    gl_FragColor = vec4(col, 0.72);
  }
`;

export const SolarInPlaceCutaway: React.FC<SolarInPlaceCutawayProps> = ({
  sunRadius = 18.0,
  solarCutawayAngleDeg = 0,
  solarHelioPMode = 'none',
  solarChannel = 'continuum_6173',
  solarCycleYear = null,
  epochYear = 2026,
}) => {
  const safeRadius = Number.isFinite(sunRadius) && sunRadius > 0 ? sunRadius : 18.0;
  const cutAngle = clampSolarCutawayAngle(solarCutawayAngleDeg);
  const channelMeta = getSolarChannelMeta(solarChannel);
  const cycleState = computeSolarCycleState({ epochYear, solarCycleYear });
  const pModeParams = getPModeParams(solarHelioPMode);

  const outerMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const faceMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const coreMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const radShellMatRef = useRef<THREE.ShaderMaterial | null>(null);

  const resources = useMemo(() => {
    if (cutAngle === 0) return null;

    const cutAngleRad = (cutAngle * Math.PI) / 180;
    const coreZone = SOLAR_INTERIOR_ZONES[0];
    const radZone = SOLAR_INTERIOR_ZONES[1];
    const convZone = SOLAR_INTERIOR_ZONES[2];
    const rimZone = SOLAR_INTERIOR_ZONES[3];

    const shellGeo = new THREE.SphereGeometry(safeRadius, 64, 48);
    const outerMat = new THREE.ShaderMaterial({
      vertexShader: SOLAR_SHELL_VERT,
      fragmentShader: SOLAR_SHELL_FRAG,
      side: THREE.DoubleSide,
      uniforms: {
        uCutAngleRad: { value: cutAngleRad },
        uTime: { value: 0 },
        uPModeL: { value: pModeParams.l },
        uPModeM: { value: pModeParams.m },
        uPModeAmp: { value: pModeParams.amp },
        uChannelIndex: { value: channelMeta.shaderIndex },
        uHalePolarity: { value: cycleState.halePolaritySign },
        uCoreColor: { value: new THREE.Color(channelMeta.coreColorHex) },
        uRimColor: { value: new THREE.Color(channelMeta.rimColorHex) },
      },
    });

    const faceGeo = new THREE.CircleGeometry(safeRadius * 1.001, 64, -Math.PI / 2, Math.PI);
    const faceMat = new THREE.ShaderMaterial({
      vertexShader: SOLAR_CROSS_FACE_VERT,
      fragmentShader: SOLAR_CROSS_FACE_FRAG,
      side: THREE.DoubleSide,
      uniforms: {
        uRadius: { value: safeRadius },
        uCoreBound: { value: coreZone.outerRadiusNorm },
        uRadBound: { value: radZone.outerRadiusNorm },
        uConvBound: { value: convZone.outerRadiusNorm },
        uTime: { value: 0 },
        uPModeL: { value: pModeParams.l },
        uPModeM: { value: pModeParams.m },
        uPModeAmp: { value: pModeParams.amp },
        uCoreCol: { value: new THREE.Color(coreZone.colorHex) },
        uRadCol: { value: new THREE.Color(radZone.colorHex) },
        uConvCol: { value: new THREE.Color(convZone.colorHex) },
        uRimCol: { value: new THREE.Color(rimZone.colorHex) },
      },
    });

    const coreGeo = new THREE.SphereGeometry(safeRadius * coreZone.outerRadiusNorm, 48, 32);
    const coreMat = new THREE.ShaderMaterial({
      vertexShader: SOLAR_CORE_VERT,
      fragmentShader: SOLAR_CORE_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uCoreColor: { value: new THREE.Color(coreZone.colorHex) },
      },
    });

    const radShellGeo = new THREE.SphereGeometry(safeRadius * radZone.outerRadiusNorm * 0.985, 48, 32);
    const radShellMat = new THREE.ShaderMaterial({
      vertexShader: SOLAR_SHELL_VERT,
      fragmentShader: SOLAR_RAD_SHELL_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uCutAngleRad: { value: cutAngleRad },
        uTime: { value: 0 },
        uPModeL: { value: pModeParams.l },
        uPModeM: { value: pModeParams.m },
        uPModeAmp: { value: pModeParams.amp * 0.5 },
        uRadColor: { value: new THREE.Color(radZone.colorHex) },
      },
    });

    return {
      cutAngleRad,
      shellGeo,
      outerMat,
      faceGeo,
      faceMat,
      coreGeo,
      coreMat,
      radShellGeo,
      radShellMat,
    };
  }, [
    cutAngle,
    safeRadius,
    channelMeta.shaderIndex,
    channelMeta.coreColorHex,
    channelMeta.rimColorHex,
    cycleState.halePolaritySign,
    pModeParams.l,
    pModeParams.m,
    pModeParams.amp,
  ]);

  useEffect(() => {
    if (!resources) {
      outerMatRef.current = null;
      faceMatRef.current = null;
      coreMatRef.current = null;
      radShellMatRef.current = null;
      return;
    }

    outerMatRef.current = resources.outerMat;
    faceMatRef.current = resources.faceMat;
    coreMatRef.current = resources.coreMat;
    radShellMatRef.current = resources.radShellMat;

    return () => {
      resources.shellGeo.dispose();
      resources.outerMat.dispose();
      resources.faceGeo.dispose();
      resources.faceMat.dispose();
      resources.coreGeo.dispose();
      resources.coreMat.dispose();
      resources.radShellGeo.dispose();
      resources.radShellMat.dispose();
    };
  }, [resources]);

  useFrame((state) => {
    if (!resources) return;
    const t = state.clock.elapsedTime;
    if (outerMatRef.current) outerMatRef.current.uniforms.uTime.value = t;
    if (faceMatRef.current) faceMatRef.current.uniforms.uTime.value = t;
    if (coreMatRef.current) coreMatRef.current.uniforms.uTime.value = t;
    if (radShellMatRef.current) radShellMatRef.current.uniforms.uTime.value = t;
  });

  if (cutAngle === 0 || !resources) {
    return null;
  }

  return (
    <group name="solar-in-place-cutaway">
      {/* Carved Photosphere / Convection Shell with p-mode oscillation */}
      <mesh
        name="solar-cutaway-outer-shell"
        geometry={resources.shellGeo}
        material={resources.outerMat}
        raycast={NOOP_RAYCAST}
      />
      {/* Full 360-degree Thermonuclear Core (0..0.25 R_sun) */}
      <mesh
        name="solar-cutaway-core"
        geometry={resources.coreGeo}
        material={resources.coreMat}
        raycast={NOOP_RAYCAST}
      />
      {/* Stepped 3D Radiative Zone Shell (0.25..0.70 R_sun) */}
      <mesh
        name="solar-cutaway-radiative-shell"
        geometry={resources.radShellGeo}
        material={resources.radShellMat}
        raycast={NOOP_RAYCAST}
      />
      {/* Cross-section Face at phi = 0 showing all 4 solar interior zones */}
      <mesh
        name="solar-cutaway-face-0"
        geometry={resources.faceGeo}
        material={resources.faceMat}
        raycast={NOOP_RAYCAST}
      />
      {/* Cross-section Face at phi = cutAngleDeg */}
      <mesh
        name="solar-cutaway-face-cut"
        geometry={resources.faceGeo}
        material={resources.faceMat}
        rotation={[0, -resources.cutAngleRad, 0]}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};
