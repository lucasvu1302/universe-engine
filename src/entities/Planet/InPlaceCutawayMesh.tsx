import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getPlanetaryInteriorProfile,
  type InteriorLayerSpec,
} from '@/data/planetaryInteriorsData';

export type CutawayAngleOption = 0 | 90 | 180;

export interface ComputedLayerRadius {
  layer: InteriorLayerSpec;
  innerWorldRadius: number;
  outerWorldRadius: number;
}

export interface PackedCutawayLayerUniforms {
  layerCount: number;
  layerBounds: number[];
  layerColors: THREE.Color[];
  layerEmissives: THREE.Color[];
}

const MAX_CUTAWAY_LAYERS = 6;
const DEFAULT_SUN_DIRECTION: readonly [number, number, number] = [0.7, 0.45, 0.55];
const _cutawayWorldPos = new THREE.Vector3();
const _cutawaySunWorld = new THREE.Vector3();
const _cutawayLiveSunDir = new THREE.Vector3();

export function resolveSafeSunDirection(
  sunDirection?: [number, number, number],
  target = new THREE.Vector3()
): THREE.Vector3 {
  const [sx, sy, sz] = sunDirection ?? DEFAULT_SUN_DIRECTION;
  if (Number.isFinite(sx) && Number.isFinite(sy) && Number.isFinite(sz)) {
    target.set(sx, sy, sz);
    if (target.lengthSq() > 1e-6) {
      return target.normalize();
    }
  }
  return target
    .set(DEFAULT_SUN_DIRECTION[0], DEFAULT_SUN_DIRECTION[1], DEFAULT_SUN_DIRECTION[2])
    .normalize();
}

export function resolveSafeOblateScale(
  oblateScale?: [number, number, number]
): [number, number, number] {
  if (!oblateScale) return [1, 1, 1];
  const [x, y, z] = oblateScale;
  if (
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    Number.isFinite(z) &&
    x > 0.1 &&
    y > 0.1 &&
    z > 0.1 &&
    x < 10 &&
    y < 10 &&
    z < 10
  ) {
    return [x, y, z];
  }
  return [1, 1, 1];
}

export function clampInPlaceCutawayAngle(deg: number): CutawayAngleOption {
  if (!Number.isFinite(deg)) return 90;
  if (deg <= 20) return 0;
  if (deg >= 135) return 180;
  return 90;
}

export function computeCutawayLayerRadii(
  bodyId: string,
  radius: number
): ComputedLayerRadius[] {
  const safeRadius = Number.isFinite(radius) && radius > 0 ? radius : 1.0;
  const profile = getPlanetaryInteriorProfile(bodyId);
  return profile.layers.map((layer) => ({
    layer,
    innerWorldRadius: layer.innerRadiusNorm * safeRadius,
    outerWorldRadius: layer.outerRadiusNorm * safeRadius,
  }));
}

export function buildCutawayLayerUniforms(
  layers: ReadonlyArray<InteriorLayerSpec>
): PackedCutawayLayerUniforms {
  const clampedCount = Math.min(MAX_CUTAWAY_LAYERS, Math.max(1, layers.length));
  const fallbackLayer = layers[layers.length - 1] ?? layers[0];
  const layerBounds: number[] = [];
  const layerColors: THREE.Color[] = [];
  const layerEmissives: THREE.Color[] = [];

  for (let i = 0; i < MAX_CUTAWAY_LAYERS; i++) {
    const spec = layers[Math.min(i, clampedCount - 1)] ?? fallbackLayer;
    const bound =
      spec && Number.isFinite(spec.outerRadiusNorm) ? spec.outerRadiusNorm : 1.0;
    layerBounds.push(bound);
    layerColors.push(new THREE.Color(spec?.colorHex ?? '#64748b'));
    layerEmissives.push(new THREE.Color(spec?.emissiveHex ?? '#334155'));
  }

  return {
    layerCount: clampedCount,
    layerBounds,
    layerColors,
    layerEmissives,
  };
}

const GLSL_NOISE_3D = /* glsl */ `
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i);
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.54 * noise3(p);
    p = p * 2.03 + vec3(13.1, 7.7, 5.3);
    v += 0.29 * noise3(p);
    p = p * 2.07 + vec3(3.7, 19.3, 11.1);
    v += 0.17 * noise3(p);
    return v;
  }
`;

const CUTAWAY_OUTER_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CUTAWAY_OUTER_FRAG = /* glsl */ `
  precision highp float;
  uniform float uCutAngleRad;
  uniform float uTidalAmp;
  uniform float uTime;
  uniform vec3 uBaseColor;
  uniform vec3 uEmissiveColor;
  uniform vec3 uAtmosphereColor;
  uniform vec3 uSunDir;
  uniform sampler2D uSurfaceMap;
  uniform float uHasSurfaceMap;
  uniform sampler2D uCloudMap;
  uniform float uHasCloudMap;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vec3 p = normalize(vLocalPos);
    float horiz = length(p.xz);
    float phi = horiz > 0.0001 ? atan(p.z, p.x) : 0.0;
    if (phi < 0.0) phi += 6.2831853;
    if (uCutAngleRad > 0.01 && phi < uCutAngleRad) {
      discard;
    }

    vec3 surfCol = uBaseColor;
    if (uHasSurfaceMap > 0.5) {
      surfCol = texture2D(uSurfaceMap, vUv).rgb;
    }
    if (uHasCloudMap > 0.5) {
      vec2 cloudUv = vec2(fract(vUv.x + uTime * 0.004), vUv.y);
      vec4 cloudSample = texture2D(uCloudMap, cloudUv);
      float cloudLum = dot(cloudSample.rgb, vec3(0.299, 0.587, 0.114));
      float cloudAlpha = cloudSample.a < 0.98
        ? cloudSample.a
        : smoothstep(0.2, 0.85, cloudLum);
      surfCol = mix(surfCol, cloudSample.rgb, clamp(cloudAlpha * 0.78, 0.0, 0.88));
    }

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 safeSun = length(uSunDir) > 0.0001 ? normalize(uSunDir) : normalize(vec3(0.7, 0.45, 0.55));
    float ndl = max(dot(N, safeSun), 0.0);
    float ndv = max(dot(N, V), 0.0);
    float fresnel = pow(clamp(1.0 - ndv, 0.001, 1.0), 2.8);
    float tidalPulse = uTidalAmp * (0.5 + 0.5 * sin(uTime * 2.4 + p.x * 3.0));
    vec3 atmoRim = uAtmosphereColor * fresnel * (0.45 + 0.55 * ndl);

    vec3 col = surfCol * (0.24 + 0.84 * ndl)
      + uEmissiveColor * (0.10 + tidalPulse * 3.0)
      + atmoRim;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const CROSS_FACE_VERT = /* glsl */ `
  varying vec2 vLocalXY;
  varying vec3 vObjPos;
  void main() {
    vLocalXY = position.xy;
    vObjPos = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CROSS_FACE_FRAG = /* glsl */ `
  precision highp float;
  uniform float uRadius;
  uniform float uInnerCoreNorm;
  uniform float uTime;
  uniform float uTidalAmp;
  uniform float uConvectionActive;
  uniform float uSelectedLayer;
  uniform float uLayerCount;
  uniform float uLayerBounds[6];
  uniform vec3 uLayerColors[6];
  uniform vec3 uLayerEmissives[6];
  varying vec2 vLocalXY;
  varying vec3 vObjPos;

  ${GLSL_NOISE_3D}

  void main() {
    float rNorm = length(vLocalXY) / max(0.0001, uRadius);
    if (rNorm > 1.001) discard;
    // Leave central cavity open for the uncut 360-degree 3D inner core sphere
    if (rNorm < uInnerCoreNorm * 0.992) discard;

    float ang = rNorm > 0.0001 ? atan(vLocalXY.y, vLocalXY.x) : 0.0;
    vec3 baseCol = uLayerColors[5];
    vec3 emCol = uLayerEmissives[5];
    float idx = max(0.0, uLayerCount - 1.0);
    bool matched = false;
    float minBoundaryDist = 10.0;

    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      if (fi < uLayerCount) {
        if (!matched && rNorm <= uLayerBounds[i]) {
          baseCol = uLayerColors[i];
          emCol = uLayerEmissives[i];
          idx = fi;
          matched = true;
        }
        if (fi < uLayerCount - 0.5) {
          minBoundaryDist = min(minBoundaryDist, abs(rNorm - uLayerBounds[i]));
        }
      }
    }

    vec3 sampleCoord = vec3(vLocalXY / max(0.0001, uRadius), rNorm * 0.65) * 4.5
      + vec3(0.0, -uTime * 0.14, uTime * 0.08);
    float fbmStriation = fbm3(sampleCoord + vec3(idx * 2.1, 0.0, 0.0));
    float swirlNoise = fbm3(sampleCoord * 2.2 + vec3(fbmStriation * 1.4));
    float convect = uConvectionActive > 0.5
      ? (fbmStriation - 0.5) * 0.42 + sin(ang * 5.0 + uTime * 1.3) * 0.05
      : (fbmStriation - 0.5) * 0.24;

    float ringLine = 1.0 - smoothstep(0.0, 0.014, minBoundaryDist);
    float tidalHeat = uTidalAmp > 0.0
      ? smoothstep(0.72, 0.96, rNorm) * (0.5 + 0.5 * sin(uTime * 3.0 + ang * 2.0)) * min(1.0, uTidalAmp * 35.0)
      : 0.0;

    float selBoost = abs(idx - uSelectedLayer) < 0.4 ? 0.28 : 0.0;
    vec3 finalCol = baseCol * (0.78 + convect + swirlNoise * 0.24 + selBoost)
      + emCol * (0.24 + fbmStriation * 0.32 + tidalHeat * 0.65)
      + vec3(0.95, 0.98, 1.0) * ringLine * 0.45
      + vec3(1.0, 0.34, 0.08) * tidalHeat * 0.45;

    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

const INNER_CORE_VERT = /* glsl */ `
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

const INNER_CORE_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3 uCoreColor;
  uniform vec3 uCoreEmissive;
  varying vec3 vLocalDir;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  ${GLSL_NOISE_3D}

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = max(dot(N, V), 0.0);
    float fresnel = pow(clamp(1.0 - ndv, 0.001, 1.0), 2.1);

    float crystal = fbm3(vLocalDir * 5.2 + vec3(uTime * 0.16, -uTime * 0.11, uTime * 0.09));
    float filament = fbm3(vLocalDir * 11.5 - vec3(crystal * 1.6, uTime * 0.22, 0.0));
    float hotCore = smoothstep(0.42, 0.88, crystal * 0.65 + filament * 0.45);

    vec3 col = uCoreColor * (0.65 + 0.55 * crystal)
      + uCoreEmissive * (0.45 + 0.85 * hotCore + fresnel * 0.55);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const OUTER_CORE_SHELL_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const OUTER_CORE_SHELL_FRAG = /* glsl */ `
  precision highp float;
  uniform float uCutAngleRad;
  uniform float uTime;
  uniform vec3 uShellColor;
  uniform vec3 uShellEmissive;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  ${GLSL_NOISE_3D}

  void main() {
    vec3 p = normalize(vLocalPos);
    float horiz = length(p.xz);
    float phi = horiz > 0.0001 ? atan(p.z, p.x) : 0.0;
    if (phi < 0.0) phi += 6.2831853;
    // Carve an inset stepped terrace inside the outer cutaway wedge so the inner core remains visible
    if (uCutAngleRad > 0.01 && phi < uCutAngleRad * 0.55) {
      discard;
    }

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = max(dot(N, V), 0.0);
    float rim = pow(clamp(1.0 - ndv, 0.001, 1.0), 2.4);
    float dynamoFlow = fbm3(p * 4.8 + vec3(0.0, uTime * 0.28, -uTime * 0.14));

    vec3 col = uShellColor * (0.58 + 0.5 * dynamoFlow)
      + uShellEmissive * (0.35 + rim * 0.55 + dynamoFlow * 0.3);
    gl_FragColor = vec4(col, 0.86);
  }
`;

const PLUME_TUBE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PLUME_TUBE_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3 uPlumeColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float wave = 0.5 + 0.5 * sin(vUv.x * 16.0 - uTime * 3.4);
    float core = 1.0 - abs(vUv.y - 0.5) * 1.4;
    vec3 col = uPlumeColor * (0.85 + 0.55 * wave) + vec3(1.0, 0.92, 0.65) * wave * 0.3;
    gl_FragColor = vec4(col, clamp(uOpacity * (0.65 + 0.35 * core), 0.1, 0.95));
  }
`;

export interface InPlaceCutawayMeshProps {
  bodyId: string;
  radius: number;
  cutAngleDeg?: number;
  selectedLayerIndex?: number;
  showConvectionPlumes?: boolean;
  showTidalFlex?: boolean;
  sunDirection?: [number, number, number];
  sunWorldPosition?: [number, number, number];
  surfaceTexture?: THREE.Texture | null;
  cloudTexture?: THREE.Texture | null;
  atmosphereColor?: string;
  oblateScale?: [number, number, number];
}

export const InPlaceCutawayMesh: React.FC<InPlaceCutawayMeshProps> = ({
  bodyId,
  radius,
  cutAngleDeg = 90,
  selectedLayerIndex = -1,
  showConvectionPlumes = true,
  showTidalFlex = true,
  sunDirection = [0.7, 0.45, 0.55],
  sunWorldPosition = [0, 0, 0],
  surfaceTexture = null,
  cloudTexture = null,
  atmosphereColor,
  oblateScale,
}) => {
  const safeRadius = Number.isFinite(radius) && radius > 0 ? radius : 1.0;
  const snappedAngle = clampInPlaceCutawayAngle(cutAngleDeg);
  const profile = useMemo(() => getPlanetaryInteriorProfile(bodyId), [bodyId]);
  const groupRef = useRef<THREE.Group | null>(null);
  const outerMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const faceMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const innerCoreMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const outerCoreMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const plumeMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const fallbackSunVec = useMemo(() => resolveSafeSunDirection(sunDirection), [sunDirection]);
  const resolvedOblateScale = useMemo(() => resolveSafeOblateScale(oblateScale), [oblateScale]);

  const resources = useMemo(() => {
    const outerLayer = profile.layers[profile.layers.length - 1];
    const l0 = profile.layers[0] ?? outerLayer;
    const l1 = profile.layers[1] ?? l0;
    const l2 = profile.layers[2] ?? l1;
    const packedLayers = buildCutawayLayerUniforms(profile.layers);

    const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
    fallbackTex.needsUpdate = true;

    const cutAngleRad = (snappedAngle * Math.PI) / 180;
    const tidalAmp =
      showTidalFlex && profile.tidalHeating.active ? profile.tidalHeating.flexAmplitudeNorm : 0;

    const shellGeo = new THREE.SphereGeometry(safeRadius * 1.003, 48, 32);
    const outerMat = new THREE.ShaderMaterial({
      vertexShader: CUTAWAY_OUTER_VERT,
      fragmentShader: CUTAWAY_OUTER_FRAG,
      side: THREE.DoubleSide,
      uniforms: {
        uCutAngleRad: { value: cutAngleRad },
        uTidalAmp: { value: tidalAmp },
        uTime: { value: 0 },
        uBaseColor: { value: new THREE.Color(outerLayer?.colorHex ?? '#64748b') },
        uEmissiveColor: { value: new THREE.Color(outerLayer?.emissiveHex ?? '#334155') },
        uAtmosphereColor: {
          value: new THREE.Color(atmosphereColor ?? outerLayer?.emissiveHex ?? '#60a5fa'),
        },
        uSunDir: { value: fallbackSunVec.clone() },
        uSurfaceMap: { value: surfaceTexture ?? fallbackTex },
        uHasSurfaceMap: { value: surfaceTexture ? 1.0 : 0.0 },
        uCloudMap: { value: cloudTexture ?? fallbackTex },
        uHasCloudMap: { value: cloudTexture ? 1.0 : 0.0 },
      },
    });

    // Semi-circle cross-section disc for the two cut faces (0 deg and cutAngleDeg)
    const faceGeo = new THREE.CircleGeometry(safeRadius * 1.001, 48, -Math.PI / 2, Math.PI);
    const faceMat = new THREE.ShaderMaterial({
      vertexShader: CROSS_FACE_VERT,
      fragmentShader: CROSS_FACE_FRAG,
      side: THREE.DoubleSide,
      uniforms: {
        uRadius: { value: safeRadius },
        uInnerCoreNorm: { value: l0?.outerRadiusNorm ?? 0.2 },
        uTime: { value: 0 },
        uTidalAmp: { value: tidalAmp },
        uConvectionActive: {
          value: showConvectionPlumes && profile.convectionPlumes.active ? 1.0 : 0.0,
        },
        uSelectedLayer: { value: selectedLayerIndex },
        uLayerCount: { value: packedLayers.layerCount },
        uLayerBounds: { value: packedLayers.layerBounds },
        uLayerColors: { value: packedLayers.layerColors },
        uLayerEmissives: { value: packedLayers.layerEmissives },
      },
    });

    // Uncut 360-degree 3D Inner Core sphere protruding at the center of the carved wedge
    const innerCoreRadius = Math.max(0.08 * safeRadius, (l0?.outerRadiusNorm ?? 0.2) * safeRadius);
    const innerCoreGeo = new THREE.SphereGeometry(innerCoreRadius, 48, 32);
    const innerCoreMat = new THREE.ShaderMaterial({
      vertexShader: INNER_CORE_VERT,
      fragmentShader: INNER_CORE_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uCoreColor: { value: new THREE.Color(l0?.colorHex ?? '#fef08a') },
        uCoreEmissive: { value: new THREE.Color(l0?.emissiveHex ?? '#f59e0b') },
      },
    });

    // Intermediate 3D Outer Core / Metallic H carved shell slightly inset inside the wedge
    const outerCoreRadius = Math.max(
      innerCoreRadius * 1.18,
      (l1?.outerRadiusNorm ?? 0.5) * safeRadius * 0.985
    );
    const outerCoreGeo = new THREE.SphereGeometry(outerCoreRadius, 40, 24);
    const outerCoreMat = new THREE.ShaderMaterial({
      vertexShader: OUTER_CORE_SHELL_VERT,
      fragmentShader: OUTER_CORE_SHELL_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uCutAngleRad: { value: cutAngleRad },
        uTime: { value: 0 },
        uShellColor: { value: new THREE.Color(l1?.colorHex ?? '#fb923c') },
        uShellEmissive: { value: new THREE.Color(l1?.emissiveHex ?? '#ea580c') },
      },
    });

    // Curved 3D TubeGeometry mantle convection plumes (zero dynamic lights)
    const plumeGeos: THREE.TubeGeometry[] = [];
    const plumeMat = new THREE.ShaderMaterial({
      vertexShader: PLUME_TUBE_VERT,
      fragmentShader: PLUME_TUBE_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uPlumeColor: {
          value: new THREE.Color(profile.convectionPlumes.active ? '#fb923c' : '#64748b'),
        },
        uOpacity: { value: profile.convectionPlumes.active ? 0.88 : 0.25 },
      },
    });

    if (showConvectionPlumes && profile.convectionPlumes.active) {
      const innerR = Math.max(innerCoreRadius * 1.05, (l0?.outerRadiusNorm || 0.25) * safeRadius);
      const outerR = Math.max(innerR * 1.2, (l2?.outerRadiusNorm || 0.9) * safeRadius * 0.96);
      const count = Math.min(6, Math.max(2, Math.round(profile.convectionPlumes.plumeCount / 3)));
      const wedgeMid = cutAngleRad * 0.5;
      for (let i = 0; i < count; i++) {
        const theta = ((i + 0.5) / count) * (Math.PI * 0.78) - Math.PI * 0.39;
        const wedgePhi = wedgeMid + (i % 2 === 0 ? -1 : 1) * cutAngleRad * 0.22;
        const pts: THREE.Vector3[] = [];
        for (let s = 0; s <= 12; s++) {
          const frac = s / 12;
          const r = innerR + (outerR - innerR) * frac;
          const swirl = Math.sin(frac * Math.PI) * 0.24;
          const lat = theta + swirl;
          const lon = -wedgePhi + Math.cos(frac * Math.PI) * 0.14;
          pts.push(
            new THREE.Vector3(
              r * Math.cos(lat) * Math.cos(lon),
              r * Math.sin(lat),
              r * Math.cos(lat) * Math.sin(-lon)
            )
          );
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeo = new THREE.TubeGeometry(curve, 20, Math.max(0.012 * safeRadius, 0.01), 8, false);
        plumeGeos.push(tubeGeo);
      }
    }

    const taylorGeo = new THREE.CylinderGeometry(
      safeRadius * 0.035,
      safeRadius * 0.035,
      safeRadius * (l1?.outerRadiusNorm || 0.5) * 1.4,
      10
    );
    const taylorMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: profile.dynamo.active ? 0.55 : 0.0,
    });

    return {
      fallbackTex,
      shellGeo,
      outerMat,
      faceGeo,
      faceMat,
      innerCoreGeo,
      innerCoreMat,
      outerCoreGeo,
      outerCoreMat,
      plumeGeos,
      plumeMat,
      taylorGeo,
      taylorMat,
    };
  }, [
    profile,
    safeRadius,
    snappedAngle,
    showConvectionPlumes,
    showTidalFlex,
    selectedLayerIndex,
    fallbackSunVec,
    surfaceTexture,
    cloudTexture,
    atmosphereColor,
  ]);

  useEffect(() => {
    outerMatRef.current = resources.outerMat;
    faceMatRef.current = resources.faceMat;
    innerCoreMatRef.current = resources.innerCoreMat;
    outerCoreMatRef.current = resources.outerCoreMat;
    plumeMatRef.current = resources.plumeMat;
    return () => {
      resources.fallbackTex.dispose();
      resources.shellGeo.dispose();
      resources.outerMat.dispose();
      resources.faceGeo.dispose();
      resources.faceMat.dispose();
      resources.innerCoreGeo.dispose();
      resources.innerCoreMat.dispose();
      resources.outerCoreGeo.dispose();
      resources.outerCoreMat.dispose();
      resources.plumeGeos.forEach((g) => g.dispose());
      resources.plumeMat.dispose();
      resources.taylorGeo.dispose();
      resources.taylorMat.dispose();
    };
  }, [resources]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (outerMatRef.current) {
      outerMatRef.current.uniforms.uTime.value = t;
      if (groupRef.current && typeof groupRef.current.getWorldPosition === 'function') {
        groupRef.current.getWorldPosition(_cutawayWorldPos);
        const [sx, sy, sz] = sunWorldPosition;
        if (Number.isFinite(sx) && Number.isFinite(sy) && Number.isFinite(sz)) {
          _cutawaySunWorld.set(sx, sy, sz);
          _cutawayLiveSunDir.subVectors(_cutawaySunWorld, _cutawayWorldPos);
          if (_cutawayLiveSunDir.lengthSq() > 1e-6) {
            _cutawayLiveSunDir.normalize();
            outerMatRef.current.uniforms.uSunDir.value.copy(_cutawayLiveSunDir);
          } else {
            outerMatRef.current.uniforms.uSunDir.value.copy(fallbackSunVec);
          }
        } else {
          outerMatRef.current.uniforms.uSunDir.value.copy(fallbackSunVec);
        }
      } else {
        outerMatRef.current.uniforms.uSunDir.value.copy(fallbackSunVec);
      }
    }
    if (faceMatRef.current) faceMatRef.current.uniforms.uTime.value = t;
    if (innerCoreMatRef.current) innerCoreMatRef.current.uniforms.uTime.value = t;
    if (outerCoreMatRef.current) outerCoreMatRef.current.uniforms.uTime.value = t;
    if (plumeMatRef.current) plumeMatRef.current.uniforms.uTime.value = t;
  });

  if (snappedAngle === 0) {
    return null;
  }

  const cutAngleRad = (snappedAngle * Math.PI) / 180;

  return (
    <group
      ref={groupRef}
      name={`in-place-cutaway-${bodyId}`}
      scale={resolvedOblateScale}
    >
      <mesh geometry={resources.shellGeo} material={resources.outerMat} />
      {/* Full 360-degree 3D Inner Core Sphere protruding inside the wedge */}
      <mesh geometry={resources.innerCoreGeo} material={resources.innerCoreMat} />
      {/* Intermediate carved 3D Outer Core / Metallic H shell */}
      <mesh geometry={resources.outerCoreGeo} material={resources.outerCoreMat} />
      {/* Cut face at phi = 0 */}
      <mesh geometry={resources.faceGeo} material={resources.faceMat} />
      {/* Cut face at phi = snappedAngle */}
      <mesh
        geometry={resources.faceGeo}
        material={resources.faceMat}
        rotation={[0, -cutAngleRad, 0]}
      />
      {/* 3D TubeGeometry mantle convection plumes */}
      {resources.plumeGeos.map((tubeGeo, idx) => (
        <mesh
          key={`plume-tube-${idx}`}
          geometry={tubeGeo}
          material={resources.plumeMat}
        />
      ))}
      {/* Core dynamo Taylor column hint */}
      {profile.dynamo.active && (
        <mesh
          geometry={resources.taylorGeo}
          material={resources.taylorMat}
          position={[safeRadius * 0.14, 0, safeRadius * 0.06]}
        />
      )}
    </group>
  );
};
