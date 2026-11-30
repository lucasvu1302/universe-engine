import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { AssetManager } from '@/engine/assets/AssetManager';
import { getOuterWorldMaps } from '@/engine/assets/ProceduralOuterWorldMaps';
import { QUAOAR_CELESTIAL_ENTRY } from '@/simulation/ephemeris/EphemerisJ2000Physics';

const LOCAL_TEXTURE_IDS = new Set([
  'sun',
  'mercury',
  'venus',
  'earth',
  'moon',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
]);

const WATER_RIPPLE_VERT = `
  uniform float uTime;
  uniform float uFloatA;
  uniform float uFloatB;
  varying vec2 vUv;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float dA = length(pos.xy - vec2(-5.5, 0.0));
    float dB = length(pos.xy - vec2(5.5, 0.0));
    float wave = sin(pos.x * 0.9 + uTime * 1.4) * 0.035 + cos(pos.y * 1.3 - uTime * 1.1) * 0.025;
    float rippleA = sin(dA * 3.4 - uTime * 3.2) * exp(-dA * 0.26) * 0.065 * uFloatA;
    float rippleB = sin(dB * 3.4 - uTime * 3.2 + 1.2) * exp(-dB * 0.26) * 0.065 * uFloatB;
    pos.z += wave + rippleA + rippleB;
    vLocalPos = pos;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const WATER_RIPPLE_FRAG = `
  uniform float uTime;
  uniform float uFloatA;
  uniform float uFloatB;
  varying vec2 vUv;
  varying vec3 vLocalPos;

  void main() {
    float dA = length(vLocalPos.xy - vec2(-5.5, 0.0));
    float dB = length(vLocalPos.xy - vec2(5.5, 0.0));
    float ringA = (0.5 + 0.5 * sin(dA * 4.2 - uTime * 3.4)) * exp(-dA * 0.24) * uFloatA;
    float ringB = (0.5 + 0.5 * sin(dB * 4.2 - uTime * 3.4 + 1.2)) * exp(-dB * 0.24) * uFloatB;
    float caustic = 0.5 + 0.5 * sin(vLocalPos.x * 1.8 + uTime * 1.3) * cos(vLocalPos.y * 2.1 - uTime * 1.0);
    vec3 deepCyan = vec3(0.04, 0.45, 0.72);
    vec3 crestCyan = vec3(0.42, 0.86, 0.99);
    float highlight = clamp(caustic * 0.28 + ringA * 0.55 + ringB * 0.55, 0.0, 1.0);
    vec3 col = mix(deepCyan, crestCyan, highlight);
    float alpha = clamp(0.42 + highlight * 0.26, 0.35, 0.78);
    gl_FragColor = vec4(col, alpha);
  }
`;

function createRadialRingGeometry(
  innerRadius: number,
  outerRadius: number,
  segments = 72
): THREE.RingGeometry {
  const geo = new THREE.RingGeometry(innerRadius, outerRadius, segments);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const span = Math.max(1e-4, outerRadius - innerRadius);
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    const u = Math.max(0, Math.min(1, (r - innerRadius) / span));
    uv.setXY(i, u, 0.5);
  }
  uv.needsUpdate = true;
  return geo;
}

function createProceduralRingTexture(
  colorHex: string,
  bandCount = 6,
  baseOpacity = 0.45
): THREE.DataTexture {
  const width = 128;
  const bytes = new Uint8Array(width * 4);
  const c = new THREE.Color(colorHex);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);
  for (let i = 0; i < width; i++) {
    const t = i / (width - 1);
    const edgeFade = Math.sin(t * Math.PI);
    const bands = 0.55 + 0.45 * Math.sin(t * bandCount * Math.PI * 2);
    const alpha = Math.max(0, Math.min(255, Math.round(edgeFade * bands * baseOpacity * 255)));
    const p = i * 4;
    bytes[p] = r;
    bytes[p + 1] = g;
    bytes[p + 2] = b;
    bytes[p + 3] = alpha;
  }
  const tex = new THREE.DataTexture(bytes, width, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export const WATER_DENSITY_GCM3 = 1.0;

export const BODY_DENSITY_GCM3: Record<string, number> = {
  sun: 1.408,
  mercury: 5.427,
  venus: 5.243,
  earth: 5.514,
  moon: 3.344,
  mars: 3.933,
  phobos: 1.876,
  deimos: 1.471,
  jupiter: 1.326,
  amalthea: 0.857,
  io: 3.528,
  europa: 3.013,
  ganymede: 1.936,
  callisto: 1.834,
  saturn: 0.687,
  mimas: 1.148,
  enceladus: 1.609,
  tethys: 0.984,
  dione: 1.478,
  rhea: 1.236,
  titan: 1.88,
  iapetus: 1.088,
  uranus: 1.27,
  miranda: 1.2,
  ariel: 1.59,
  umbriel: 1.39,
  titania: 1.71,
  oberon: 1.63,
  neptune: 1.638,
  proteus: 1.3,
  triton: 2.061,
  dwarf_ceres: 2.162,
  dwarf_pluto: 1.854,
  dwarf_haumea: 2.018,
  dwarf_makemake: 1.7,
  dwarf_eris: 2.43,
  dwarf_sedna: 2.0,
  dwarf_quaoar: 1.99,
  vesta: 3.456,
  pallas: 2.92,
  psyche: 3.89,
  bennu: 1.19,
};

export interface DensityBuoyancyResult {
  bodyId: string;
  densityGcm3: number;
  waterDensityGcm3: number;
  floats: boolean;
  submergedFraction: number;
  equilibriumOffsetY: number;
}

/**
 * Evaluates hydrostatic buoyancy in a 1.0 g/cm³ water tank (P81).
 * Saturn (0.687 g/cm³) floats with positive Y offset; Earth (5.514 g/cm³) sinks.
 */
export function computeBodyDensityBuoyancy(bodyId: string): DensityBuoyancyResult {
  const density = BODY_DENSITY_GCM3[bodyId] ?? 2.0;
  const floats = density < WATER_DENSITY_GCM3;
  const submergedFraction = floats ? Math.min(0.98, Math.max(0.1, density / WATER_DENSITY_GCM3)) : 1.0;
  const equilibriumOffsetY = floats
    ? Number(((WATER_DENSITY_GCM3 - density) * 2.4).toFixed(3))
    : Number((-Math.min(3.5, 1.1 + (density - WATER_DENSITY_GCM3) * 0.4)).toFixed(3));

  return {
    bodyId,
    densityGcm3: density,
    waterDensityGcm3: WATER_DENSITY_GCM3,
    floats,
    submergedFraction: Number(submergedFraction.toFixed(3)),
    equilibriumOffsetY,
  };
}

export interface DensityTankViewProps {
  bodyAId: string;
  bodyBId: string;
}

const BuoyantBody: React.FC<{
  bodyId: string;
  offsetX: number;
  sphereGeo: THREE.SphereGeometry;
}> = ({ bodyId, offsetX, sphereGeo }) => {
  const groupRef = useRef<THREE.Group>(null);
  const spinRef = useRef<THREE.Mesh>(null);
  const waterlineRef = useRef<THREE.Mesh>(null);
  const buoyancy = useMemo(() => computeBodyDensityBuoyancy(bodyId), [bodyId]);
  const body = useMemo(
    () =>
      CELESTIAL_BODIES[bodyId] ??
      (bodyId === 'dwarf_quaoar' ? QUAOAR_CELESTIAL_ENTRY : undefined),
    [bodyId]
  );
  const color = body?.color ?? '#94a3b8';
  const tiltRad = THREE.MathUtils.degToRad(body?.axialTiltDeg ?? 0);
  const spinVel = useMemo(() => {
    const dayH = Math.max(2, Math.abs(body?.dayLengthHours || 24));
    const sign = (body?.rotationSpeed ?? 1) < 0 || (body?.axialTiltDeg ?? 0) > 90 ? -1 : 1;
    return sign * Math.min(0.45, Math.max(0.1, (24 / dayH) * 0.18));
  }, [body]);

  const { mat, ringGeo, ringMat, localRingTex, waterlineGeo, waterlineMat } = useMemo(() => {
    const assets = AssetManager.getInstance();
    let surfaceMat: THREE.MeshStandardMaterial;
    if (LOCAL_TEXTURE_IDS.has(bodyId)) {
      const tex = assets.loadTexture(bodyId, () =>
        assets.getProceduralPlanetTexture(bodyId, color)
      );
      surfaceMat = new THREE.MeshStandardMaterial({
        map: tex,
        color: '#ffffff',
        roughness: body?.type === 'star' ? 0.25 : 0.62,
        metalness: 0.06,
        emissive: body?.type === 'star' ? body.emissiveColor ?? color : '#000000',
        emissiveMap: body?.type === 'star' ? tex : null,
        emissiveIntensity: body?.type === 'star' ? 0.85 : 0.0,
      });
    } else {
      const outer = getOuterWorldMaps(bodyId, 'standard');
      surfaceMat = new THREE.MeshStandardMaterial({
        map: outer.albedoMap,
        normalMap: outer.normalMap,
        roughnessMap: outer.roughnessMap,
        emissiveMap: outer.emissiveMap ?? null,
        emissive: outer.emissiveMap ? '#ffffff' : '#000000',
        emissiveIntensity: outer.emissiveMap ? 0.8 : 0.0,
        metalness: outer.metalness,
        roughness: outer.baseRoughness,
      });
    }

    let rGeo: THREE.RingGeometry | null = null;
    let rMat: THREE.MeshBasicMaterial | null = null;
    let rTex: THREE.DataTexture | null = null;
    if (body?.rings) {
      const scaleRatio = body.visualRadius > 0 ? 2.1 / body.visualRadius : 0.4;
      const innerR = Math.max(2.1 * 1.2, body.rings.innerRadius * scaleRatio);
      const outerR = Math.max(innerR + 0.35, body.rings.outerRadius * scaleRatio);
      rGeo = createRadialRingGeometry(innerR, outerR, 72);
      const isSaturn = bodyId === 'saturn' || body.rings.preset === 'saturn';
      const tex = isSaturn
        ? assets.getSaturnRingsTexture()
        : (rTex = createProceduralRingTexture(
            body.rings.color ?? '#94a3b8',
            body.rings.bandCount ?? 6,
            body.rings.opacity ?? 0.55
          ));
      rMat = new THREE.MeshBasicMaterial({
        map: tex,
        color: isSaturn ? '#f5ead6' : '#ffffff',
        transparent: true,
        opacity: isSaturn ? 0.92 : body.rings.opacity ?? 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
    }

    const showWaterline = buoyancy.floats || Math.abs(buoyancy.equilibriumOffsetY - 1.0) < 2.1;
    const wlGeo = showWaterline ? new THREE.RingGeometry(1.92, 2.38, 64) : null;
    const wlMat = showWaterline
      ? new THREE.MeshBasicMaterial({
          color: '#bae6fd',
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      : null;

    return {
      mat: surfaceMat,
      ringGeo: rGeo,
      ringMat: rMat,
      localRingTex: rTex,
      waterlineGeo: wlGeo,
      waterlineMat: wlMat,
    };
  }, [bodyId, body, color, buoyancy.floats, buoyancy.equilibriumOffsetY]);

  useEffect(() => {
    return () => {
      mat.dispose();
      ringGeo?.dispose();
      ringMat?.dispose();
      localRingTex?.dispose();
      waterlineGeo?.dispose();
      waterlineMat?.dispose();
    };
  }, [mat, ringGeo, ringMat, localRingTex, waterlineGeo, waterlineMat]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (groupRef.current) {
      const bob = buoyancy.floats ? Math.sin(state.clock.elapsedTime * 1.6 + offsetX) * 0.18 : 0;
      groupRef.current.position.y = buoyancy.equilibriumOffsetY + bob;
    }
    if (spinRef.current) {
      spinRef.current.rotation.y += dt * spinVel;
    }
    if (waterlineRef.current && waterlineMat) {
      const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 2.2 + offsetX);
      waterlineRef.current.scale.setScalar(1.0 + pulse * 0.08);
      waterlineMat.opacity = 0.34 + pulse * 0.24;
    }
  });

  return (
    <>
      <group
        ref={groupRef}
        position={[offsetX, buoyancy.equilibriumOffsetY, 0]}
        rotation={[0, 0, -tiltRad]}
      >
        <mesh
          ref={spinRef}
          geometry={sphereGeo}
          material={mat}
          scale={2.1}
          raycast={NOOP_RAYCAST}
        />
        {ringGeo && ringMat && (
          <mesh
            geometry={ringGeo}
            material={ringMat}
            rotation={[Math.PI / 2, 0, 0]}
            raycast={NOOP_RAYCAST}
          />
        )}
      </group>
      {waterlineGeo && waterlineMat && (
        <mesh
          ref={waterlineRef}
          geometry={waterlineGeo}
          material={waterlineMat}
          position={[offsetX, 1.02, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={NOOP_RAYCAST}
        />
      )}
    </>
  );
};

export const DensityTankView: React.FC<DensityTankViewProps> = ({ bodyAId, bodyBId }) => {
  const buoyancyA = useMemo(() => computeBodyDensityBuoyancy(bodyAId), [bodyAId]);
  const buoyancyB = useMemo(() => computeBodyDensityBuoyancy(bodyBId), [bodyBId]);

  const shared = useMemo(() => {
    const tankGeo = new THREE.BoxGeometry(26, 9, 10);
    const tankMat = new THREE.MeshBasicMaterial({
      color: '#0284c7',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const surfaceGeo = new THREE.PlaneGeometry(26, 10, 64, 32);
    const surfaceMat = new THREE.ShaderMaterial({
      vertexShader: WATER_RIPPLE_VERT,
      fragmentShader: WATER_RIPPLE_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uFloatA: { value: 1.0 },
        uFloatB: { value: 1.0 },
      },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const sphereGeo = new THREE.SphereGeometry(1, 36, 24);
    return { tankGeo, tankMat, surfaceGeo, surfaceMat, sphereGeo };
  }, []);

  useEffect(() => {
    shared.surfaceMat.uniforms.uFloatA.value = buoyancyA.floats ? 1.0 : 0.45;
    shared.surfaceMat.uniforms.uFloatB.value = buoyancyB.floats ? 1.0 : 0.45;
  }, [shared, buoyancyA.floats, buoyancyB.floats]);

  useFrame((state) => {
    shared.surfaceMat.uniforms.uTime.value = state.clock.elapsedTime;
  });

  useEffect(() => {
    return () => {
      shared.tankGeo.dispose();
      shared.tankMat.dispose();
      shared.surfaceGeo.dispose();
      shared.surfaceMat.dispose();
      shared.sphereGeo.dispose();
    };
  }, [shared]);

  return (
    <group name="density-tank-view">
      <mesh geometry={shared.tankGeo} material={shared.tankMat} position={[0, -3.5, 0]} raycast={NOOP_RAYCAST} />
      <mesh
        geometry={shared.surfaceGeo}
        material={shared.surfaceMat}
        position={[0, 1.0, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={NOOP_RAYCAST}
      />
      <BuoyantBody bodyId={bodyAId} offsetX={-5.5} sphereGeo={shared.sphereGeo} />
      <BuoyantBody bodyId={bodyBId} offsetX={5.5} sphereGeo={shared.sphereGeo} />
    </group>
  );
};

export default DensityTankView;
