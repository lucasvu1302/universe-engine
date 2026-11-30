import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { AssetManager } from '@/engine/assets/AssetManager';
import {
  type RockLaserSample,
  type SurfaceExplorerTelemetry,
  SurfaceExplorerVehicle,
  type SurfaceVehicleMode,
} from '@/entities/Surfaces/SurfaceExplorerVehicle';

export type ExtendedSurfaceId =
  | 'venus'
  | 'io'
  | 'enceladus'
  | 'pluto'
  | 'mercury'
  | 'triton';

export const EXTENDED_SURFACE_IDS: readonly ExtendedSurfaceId[] = [
  'venus',
  'io',
  'enceladus',
  'pluto',
  'mercury',
  'triton',
] as const;

export interface ExtendedSurfaceMetadata {
  id: ExtendedSurfaceId;
  title: string;
  titleVi: string;
  subtitle: string;
  subtitleVi: string;
  gravityG: number;
  tempC: number;
  pressureLabel: string;
  pressureLabelVi: string;
  atmosphericDensity: number;
  defaultVehicle: SurfaceVehicleMode;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  terrainPrimary: string;
  terrainSecondary: string;
  accentColor: string;
  dotClass: string;
  phenomenon: 'lava_fissures' | 'lava_lake_plume' | 'tiger_geysers' | 'nitrogen_cells' | 'solar_glare' | 'nitrogen_geysers';
}

export const EXTENDED_SURFACE_META: Record<ExtendedSurfaceId, ExtendedSurfaceMetadata> = {
  venus: {
    id: 'venus',
    title: 'VENUS: MAXWELL MONTES & TESSERA',
    titleVi: 'SAO KIM: CAO NGUYÊN MAXWELL MONTES',
    subtitle: '92-Bar Supercritical CO₂ & Basaltic Lava Plains',
    subtitleVi: 'Khí Quyển CO₂ 92 Bar & Đồng Bằng Bazan Rực Nóng',
    gravityG: 0.904,
    tempC: 464,
    pressureLabel: '92.0 atm CO₂',
    pressureLabelVi: '92,0 atm CO₂',
    atmosphericDensity: 65.0,
    defaultVehicle: 'rotorcraft',
    skyTop: '#5c2d0c',
    skyHorizon: '#d97706',
    fogColor: '#b45309',
    fogDensity: 0.015,
    terrainPrimary: '#451a03',
    terrainSecondary: '#b45309',
    accentColor: '#f59e0b',
    dotClass: 'bg-amber-500',
    phenomenon: 'lava_fissures',
  },
  io: {
    id: 'io',
    title: 'IO: LOKI PATERA CALDERA',
    titleVi: 'VỆ TINH IO: HỒ DUNG NHAM LOKI PATERA',
    subtitle: 'Active Tidal Volcanism Beneath Jupiter',
    subtitleVi: 'Núi Lửa Thủy Triều Dưới Bầu Trời Sao Mộc',
    gravityG: 0.183,
    tempC: -143,
    pressureLabel: '10⁻⁹ atm SO₂',
    pressureLabelVi: '10⁻⁹ atm SO₂',
    atmosphericDensity: 0.001,
    defaultVehicle: 'rover',
    skyTop: '#020206',
    skyHorizon: '#1a1008',
    fogColor: '#1f1208',
    fogDensity: 0.003,
    terrainPrimary: '#ca8a04',
    terrainSecondary: '#ea580c',
    accentColor: '#f97316',
    dotClass: 'bg-orange-500',
    phenomenon: 'lava_lake_plume',
  },
  enceladus: {
    id: 'enceladus',
    title: 'ENCELADUS: TIGER STRIPE SULCI',
    titleVi: 'ENCELADUS: RÃNH PHUN BĂNG NAM CỰC',
    subtitle: 'Cryovolcanic Plumes & Ringed Saturn Horizon',
    subtitleVi: 'Mạch Phun Băng Siêu Âm & Sao Thổ Khổng Lồ',
    gravityG: 0.0115,
    tempC: -198,
    pressureLabel: 'Trace H₂O Vapor',
    pressureLabelVi: 'Hơi Nước Siêu Loãng',
    atmosphericDensity: 0.001,
    defaultVehicle: 'rover',
    skyTop: '#01030a',
    skyHorizon: '#082032',
    fogColor: '#0c2740',
    fogDensity: 0.0025,
    terrainPrimary: '#e0f2fe',
    terrainSecondary: '#38bdf8',
    accentColor: '#22d3ee',
    dotClass: 'bg-cyan-400',
    phenomenon: 'tiger_geysers',
  },
  pluto: {
    id: 'pluto',
    title: 'PLUTO: SPUTNIK PLANITIA BASIN',
    titleVi: 'PLUTO: BỒN ĐỊA BĂNG NITƠ SPUTNIK',
    subtitle: 'Polygonal Nitrogen Glaciers & Charon Synchronized Sky',
    subtitleVi: 'Sông Băng Nitơ Đa Giác & Mặt Trăng Charon',
    gravityG: 0.063,
    tempC: -229,
    pressureLabel: '10⁻⁵ atm N₂',
    pressureLabelVi: '10⁻⁵ atm N₂',
    atmosphericDensity: 0.01,
    defaultVehicle: 'rover',
    skyTop: '#040814',
    skyHorizon: '#38bdf8',
    fogColor: '#1e3a5f',
    fogDensity: 0.0045,
    terrainPrimary: '#cbd5e1',
    terrainSecondary: '#7c2d12',
    accentColor: '#7dd3fc',
    dotClass: 'bg-sky-300',
    phenomenon: 'nitrogen_cells',
  },
  mercury: {
    id: 'mercury',
    title: 'MERCURY: CALORIS BASIN RIM',
    titleVi: 'SAO THỦY: VÀNH ĐAI BỒN ĐỊA CALORIS',
    subtitle: 'Blazing Perihelion Sun & Impact Scarps',
    subtitleVi: 'Mặt Trời Khổng Lồ Cận Nhật & Vách Đứt Gãy',
    gravityG: 0.378,
    tempC: 167,
    pressureLabel: '0.000 atm Exosphere',
    pressureLabelVi: '0,000 atm Ngoại Quyển',
    atmosphericDensity: 0,
    defaultVehicle: 'rover',
    skyTop: '#000003',
    skyHorizon: '#09090b',
    fogColor: '#050507',
    fogDensity: 0.001,
    terrainPrimary: '#64748b',
    terrainSecondary: '#334155',
    accentColor: '#e2e8f0',
    dotClass: 'bg-slate-300',
    phenomenon: 'solar_glare',
  },
  triton: {
    id: 'triton',
    title: 'TRITON: CANTALOUPE ICE PLAINS',
    titleVi: 'TRITON: ĐỒNG BẰNG BĂNG VỎ DƯA LƯỚI',
    subtitle: 'Nitrogen Geysers Under Retrograde Neptune',
    subtitleVi: 'Mạch Phun Nitơ Dưới Bầu Trời Sao Hải Vương',
    gravityG: 0.079,
    tempC: -235,
    pressureLabel: '1.4×10⁻⁵ atm N₂',
    pressureLabelVi: '1,4×10⁻⁵ atm N₂',
    atmosphericDensity: 0.012,
    defaultVehicle: 'rover',
    skyTop: '#030712',
    skyHorizon: '#4c1d95',
    fogColor: '#2e1065',
    fogDensity: 0.004,
    terrainPrimary: '#fda4af',
    terrainSecondary: '#94a3b8',
    accentColor: '#a78bfa',
    dotClass: 'bg-violet-400',
    phenomenon: 'nitrogen_geysers',
  },
};

function hash2D(ix: number, iz: number): number {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function getExtendedTerrainHeight(surfaceId: ExtendedSurfaceId, x: number, z: number): number {
  const r = Math.hypot(x, z);
  const padFlat = THREE.MathUtils.smoothstep(r, 4.0, 16.0);
  const rim = THREE.MathUtils.smoothstep(r, 52, 118) * 8.5;

  switch (surfaceId) {
    case 'venus': {
      // Tessera plateaus + pancake volcanic domes
      const dome = Math.exp(-Math.pow((r - 22) / 6.5, 2)) * 2.8;
      const tess = (noise2D(x * 0.06, z * 0.06) - 0.45) * 4.8;
      return -0.2 + (tess + dome + rim) * padFlat;
    }
    case 'io': {
      // Caldera depression at z ~ -26
      const calderaDist = Math.hypot(x - 4, z + 26);
      const caldera = calderaDist < 18 ? -2.2 * (1 - calderaDist / 18) : 0;
      const ridges = (noise2D(x * 0.08 + 3, z * 0.08 - 1) - 0.5) * 4.5;
      return -0.3 + (ridges + rim) * padFlat + caldera;
    }
    case 'enceladus': {
      // Tiger stripe linear sulci troughs + crystalline icy ridges
      const stripe = Math.abs(Math.sin((z + x * 0.35) * 0.22));
      const sulcus = stripe < 0.16 ? -1.8 * (1 - stripe / 0.16) : 0;
      const iceFolds = (noise2D(x * 0.09, z * 0.09) - 0.45) * 3.4;
      return -0.25 + (iceFolds + sulcus + rim * 0.8) * padFlat;
    }
    case 'pluto': {
      // Flat Sputnik Planitia nitrogen polygons in foreground, rugged Tholin highlands beyond r > 32
      const highlands = THREE.MathUtils.smoothstep(r, 28, 85) * 7.5 * noise2D(x * 0.07, z * 0.07);
      const cell = Math.abs(Math.sin(x * 0.25) * Math.cos(z * 0.25)) * 0.35;
      return -0.3 + (cell + highlands) * padFlat;
    }
    case 'mercury': {
      // Deep impact craters & Caloris scarp
      const c1 = Math.hypot(x + 18, z + 22);
      const crater1 = c1 < 12 ? (c1 < 9 ? -2.4 : 1.4) * (1 - Math.abs(c1 - 9) / 10) : 0;
      const c2 = Math.hypot(x - 24, z - 12);
      const crater2 = c2 < 10 ? -1.8 * (1 - c2 / 10) : 0;
      const regolith = (noise2D(x * 0.075, z * 0.075) - 0.48) * 3.6;
      return -0.25 + (regolith + crater1 + crater2 + rim) * padFlat;
    }
    case 'triton':
    default: {
      // Cantaloupe terrain dimples
      const dimple = Math.sin(x * 0.35) * Math.sin(z * 0.35) * 0.85;
      const swells = (noise2D(x * 0.065 + 2, z * 0.065) - 0.45) * 3.2;
      return -0.25 + (dimple + swells + rim * 0.9) * padFlat;
    }
  }
}

const SKY_DOME_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_DOME_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uTopColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunDir;
  uniform float uHazeStrength;
  varying vec3 vDir;

  void main() {
    vec3 dir = normalize(vDir);
    float elev = clamp(dir.y, -0.1, 1.0);
    vec3 sky = mix(uHorizonColor, uTopColor, smoothstep(-0.02, 0.55, elev));
    float sunDot = clamp(dot(dir, normalize(uSunDir)), 0.0, 1.0);
    float halo = pow(sunDot, 22.0) * 0.45 + pow(sunDot, 160.0) * 1.1;
    sky += vec3(1.0, 0.88, 0.72) * halo * (0.4 + uHazeStrength);
    gl_FragColor = vec4(sky, 1.0);
  }
`;

const PHENOMENON_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const LAVA_PLUME_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3 uCoreColor;
  uniform vec3 uEdgeColor;
  varying vec2 vUv;
  void main() {
    float flow = sin(vUv.y * 16.0 - uTime * 3.2) * 0.5 + 0.5;
    float radial = 1.0 - abs(vUv.x - 0.5) * 2.0;
    float vert = smoothstep(0.0, 0.15, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
    float alpha = clamp(radial, 0.0, 1.0) * vert * (0.45 + 0.45 * flow);
    if (alpha < 0.02) discard;
    vec3 col = mix(uEdgeColor, uCoreColor, flow * radial);
    gl_FragColor = vec4(col, alpha * 0.75);
  }
`;

export interface ExtendedSurfacesSceneProps {
  surfaceId: ExtendedSurfaceId;
  visible?: boolean;
  vehicleMode?: SurfaceVehicleMode;
  solarElevationDeg?: number;
  onTelemetry?: (telemetry: SurfaceExplorerTelemetry) => void;
  onScanSample?: (sample: RockLaserSample) => void;
}

// Lightweight global diurnal & vehicle bridge so HUD controls scene seamlessly even without extra store props
const diurnalState = {
  manualElevationDeg: null as number | null,
  autoCycle: true,
};

const surfaceVehicleBridge = {
  modeOverride: null as SurfaceVehicleMode | null,
  listeners: new Set<() => void>(),
  telemetry: null as SurfaceExplorerTelemetry | null,
  sample: null as RockLaserSample | null,
};

export function setExtendedSurfaceSolarElevation(deg: number | null): void {
  diurnalState.manualElevationDeg = deg;
  diurnalState.autoCycle = deg === null;
}

export function setExtendedSurfaceVehicleMode(mode: SurfaceVehicleMode | null): void {
  surfaceVehicleBridge.modeOverride = mode;
  surfaceVehicleBridge.listeners.forEach((fn) => fn());
}

export function getExtendedSurfaceBridgeSample(): RockLaserSample | null {
  return surfaceVehicleBridge.sample;
}

export function subscribeExtendedSurfaceBridge(listener: () => void): () => void {
  surfaceVehicleBridge.listeners.add(listener);
  return () => {
    surfaceVehicleBridge.listeners.delete(listener);
  };
}

export const ExtendedSurfacesScene: React.FC<ExtendedSurfacesSceneProps> = ({
  surfaceId,
  visible = true,
  vehicleMode,
  solarElevationDeg,
  onTelemetry,
  onScanSample,
}) => {
  const { scene } = useThree();
  const meta = EXTENDED_SURFACE_META[surfaceId];
  const [bridgeMode, setBridgeMode] = useState<SurfaceVehicleMode | null>(
    surfaceVehicleBridge.modeOverride
  );

  useEffect(() => {
    const sync = () => setBridgeMode(surfaceVehicleBridge.modeOverride);
    surfaceVehicleBridge.listeners.add(sync);
    return () => {
      surfaceVehicleBridge.listeners.delete(sync);
    };
  }, []);

  useEffect(() => {
    surfaceVehicleBridge.modeOverride = null;
    setBridgeMode(null);
  }, [surfaceId]);

  const resolvedMode = vehicleMode ?? bridgeMode ?? meta.defaultVehicle;

  const skyMatRef = useRef<THREE.ShaderMaterial>(null);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const plume1MatRef = useRef<THREE.ShaderMaterial>(null);
  const lavaLakeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sunOrbRef = useRef<THREE.Mesh>(null);
  const diurnalTimeRef = useRef(0.75);
  const scratchSunDir = useRef(new THREE.Vector3(0.4, 0.5, -0.7));

  const assets = useMemo(() => AssetManager.getInstance(), []);
  const jupiterTex = useMemo(() => assets.loadTexture('jupiter'), [assets]);
  const saturnTex = useMemo(() => assets.loadTexture('saturn'), [assets]);
  const neptuneTex = useMemo(() => assets.loadTexture('neptune'), [assets]);
  const moonTex = useMemo(() => assets.loadTexture('moon'), [assets]);
  const unitSphere32 = useMemo(() => assets.getUnitSphereGeometry(32), [assets]);

  useEffect(() => {
    if (!visible) return;
    const prevFog = scene.fog;
    scene.fog = new THREE.FogExp2(meta.fogColor, meta.fogDensity);
    return () => {
      scene.fog = prevFog;
    };
  }, [scene, visible, meta.fogColor, meta.fogDensity]);

  const heightSampler = useMemo(
    () => (x: number, z: number) => getExtendedTerrainHeight(surfaceId, x, z),
    [surfaceId]
  );

  const terrainGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(240, 240, 128, 128);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const colA = new THREE.Color(meta.terrainPrimary);
    const colB = new THREE.Color(meta.terrainSecondary);
    const colHot = new THREE.Color('#ff5500');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getExtendedTerrainHeight(surfaceId, x, z);
      pos.setY(i, y);

      const n = noise2D(x * 0.11 + 1.4, z * 0.11 - 2.7);
      tmp.copy(colA).lerp(colB, n);
      if (surfaceId === 'venus' && y < -0.55) {
        tmp.lerp(colHot, 0.45);
      } else if (surfaceId === 'enceladus' && y < -0.75) {
        tmp.set('#0284c7');
      } else if (surfaceId === 'pluto' && Math.hypot(x, z) < 28) {
        const poly = Math.abs(Math.sin(x * 0.25) * Math.cos(z * 0.25));
        tmp.lerp(new THREE.Color('#f8fafc'), 0.65 - poly * 0.35);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }, [surfaceId, meta.terrainPrimary, meta.terrainSecondary]);

  useEffect(() => {
    return () => {
      terrainGeo.dispose();
    };
  }, [terrainGeo]);

  const skyUniforms = useMemo(
    () => ({
      uTopColor: { value: new THREE.Color(meta.skyTop) },
      uHorizonColor: { value: new THREE.Color(meta.skyHorizon) },
      uSunDir: { value: new THREE.Vector3(0.35, 0.45, -0.82) },
      uHazeStrength: { value: surfaceId === 'venus' ? 0.9 : 0.25 },
    }),
    [meta.skyTop, meta.skyHorizon, surfaceId]
  );

  const plumeUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uCoreColor: {
        value: new THREE.Color(surfaceId === 'io' ? '#fb923c' : '#bae6fd'),
      },
      uEdgeColor: {
        value: new THREE.Color(surfaceId === 'io' ? '#dc2626' : '#0284c7'),
      },
    }),
    [surfaceId]
  );

  useFrame((_, rawDelta) => {
    const dt = Math.min(Math.max(rawDelta, 0), 0.05);
    let elevDeg = 32;
    if (typeof solarElevationDeg === 'number') {
      elevDeg = solarElevationDeg;
    } else if (diurnalState.manualElevationDeg !== null) {
      elevDeg = diurnalState.manualElevationDeg;
    } else {
      diurnalTimeRef.current += dt * 0.09;
      elevDeg = 22 + Math.sin(diurnalTimeRef.current) * 32; // -10° twilight to +54° afternoon
    }

    const elevRad = THREE.MathUtils.degToRad(elevDeg);
    const azimRad = 0.65;
    scratchSunDir.current
      .set(
        Math.cos(elevRad) * Math.sin(azimRad),
        Math.sin(elevRad),
        -Math.cos(elevRad) * Math.cos(azimRad)
      )
      .normalize();

    if (skyMatRef.current) {
      skyMatRef.current.uniforms.uSunDir.value.copy(scratchSunDir.current);
    }
    if (sunLightRef.current) {
      sunLightRef.current.position.copy(scratchSunDir.current).multiplyScalar(140);
      const dayFactor = THREE.MathUtils.smoothstep(elevDeg, -8, 28);
      sunLightRef.current.intensity =
        (surfaceId === 'mercury' ? 3.2 : surfaceId === 'venus' ? 1.15 : 1.95) * (0.25 + 0.75 * dayFactor);
    }
    if (sunOrbRef.current) {
      sunOrbRef.current.position.copy(scratchSunDir.current).multiplyScalar(175);
    }
    if (plume1MatRef.current) {
      plume1MatRef.current.uniforms.uTime.value += dt;
    }
    if (lavaLakeMatRef.current) {
      lavaLakeMatRef.current.emissiveIntensity = 1.0 + 0.35 * Math.sin(performance.now() * 0.003);
    }
  });

  if (!visible) return null;

  return (
    <group name={`extended-surface-${surfaceId}`}>
      {/* 1. Diurnal Atmospheric / Vacuum Sky Dome */}
      <mesh raycast={() => null}>
        <sphereGeometry args={[220, 32, 24]} />
        <shaderMaterial
          ref={skyMatRef}
          vertexShader={SKY_DOME_VERT}
          fragmentShader={SKY_DOME_FRAG}
          uniforms={skyUniforms}
          side={THREE.BackSide}
          depthWrite={false}
          fog={false}
        />
      </mesh>

      {/* Solar Disc (oversized on Mercury, pale distant star on Pluto/Triton) */}
      <mesh ref={sunOrbRef} geometry={unitSphere32} raycast={() => null}>
        <meshBasicMaterial
          color={surfaceId === 'mercury' ? '#fff7ed' : '#fef3c7'}
          fog={false}
        />
      </mesh>

      {/* 2. Host Planet / Companion Sky Body */}
      {surfaceId === 'io' && (
        <mesh geometry={unitSphere32} position={[-36, 48, -120]} scale={26} raycast={() => null}>
          <meshStandardMaterial map={jupiterTex} roughness={0.7} metalness={0.05} fog={false} />
        </mesh>
      )}
      {surfaceId === 'enceladus' && (
        <group position={[32, 42, -125]} rotation={[0.35, -0.3, 0.25]}>
          <mesh geometry={unitSphere32} scale={22} raycast={() => null}>
            <meshStandardMaterial map={saturnTex} roughness={0.75} metalness={0.05} fog={false} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <ringGeometry args={[27, 48, 64]} />
            <meshBasicMaterial color="#e2d4a8" transparent opacity={0.55} side={THREE.DoubleSide} fog={false} />
          </mesh>
        </group>
      )}
      {surfaceId === 'pluto' && (
        <mesh geometry={unitSphere32} position={[28, 38, -110]} scale={9.5} raycast={() => null}>
          <meshStandardMaterial map={moonTex} color="#94a3b8" roughness={0.85} fog={false} />
        </mesh>
      )}
      {surfaceId === 'triton' && (
        <mesh geometry={unitSphere32} position={[-28, 44, -120]} scale={21} raycast={() => null}>
          <meshStandardMaterial map={neptuneTex} roughness={0.65} metalness={0.1} fog={false} />
        </mesh>
      )}

      {/* 3. Procedural Geological Terrain Mesh */}
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial
          vertexColors
          roughness={surfaceId === 'enceladus' || surfaceId === 'pluto' ? 0.35 : 0.86}
          metalness={surfaceId === 'mercury' ? 0.22 : 0.08}
        />
      </mesh>

      {/* 4. Local World Phenomena (Zero Dynamic Lights) */}
      {surfaceId === 'io' && (
        <>
          {/* Loki Patera Molten Lava Lake */}
          <mesh position={[4, -1.65, -26]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
            <circleGeometry args={[14.5, 40]} />
            <meshStandardMaterial
              ref={lavaLakeMatRef}
              color="#7f1d1d"
              emissive="#f97316"
              emissiveIntensity={1.2}
              roughness={0.4}
            />
          </mesh>
          {/* Pele Volcanic Plume */}
          <mesh position={[4, 14, -26]} raycast={() => null}>
            <cylinderGeometry args={[14, 2.2, 32, 24, 1, true]} />
            <shaderMaterial
              ref={plume1MatRef}
              vertexShader={PHENOMENON_VERT}
              fragmentShader={LAVA_PLUME_FRAG}
              uniforms={plumeUniforms}
              transparent
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        </>
      )}

      {(surfaceId === 'enceladus' || surfaceId === 'triton') && (
        <>
          {[-18, 6, 24].map((gx, i) => (
            <mesh key={i} position={[gx, 9.5, -22 - i * 8]} rotation={[0, 0, surfaceId === 'triton' ? -0.28 : 0]} raycast={() => null}>
              <cylinderGeometry args={[4.5, 0.65, 22, 20, 1, true]} />
              <shaderMaterial
                ref={i === 0 ? plume1MatRef : undefined}
                vertexShader={PHENOMENON_VERT}
                fragmentShader={LAVA_PLUME_FRAG}
                uniforms={plumeUniforms}
                transparent
                side={THREE.DoubleSide}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          ))}
        </>
      )}

      {/* 5. Embedded Surface Explorer Vehicle (6-Wheel Rover or Coaxial Rotorcraft) */}
      <SurfaceExplorerVehicle
        worldId={surfaceId}
        mode={resolvedMode}
        gravityG={meta.gravityG}
        atmosphericDensity={meta.atmosphericDensity}
        baseTempC={meta.tempC}
        sampleHeight={heightSampler}
        onTelemetry={(tel) => {
          surfaceVehicleBridge.telemetry = tel;
          onTelemetry?.(tel);
        }}
        onScanSample={(sample) => {
          surfaceVehicleBridge.sample = sample;
          surfaceVehicleBridge.listeners.forEach((fn) => fn());
          onScanSample?.(sample);
        }}
      />

      {/* 6. Static Solar Directional & Ambient Illumination (Zero point/spot lights!) */}
      <directionalLight ref={sunLightRef} position={[60, 75, -90]} intensity={1.9} color="#fff7ed" />
      <hemisphereLight args={[meta.skyHorizon, meta.terrainPrimary, 0.42]} />
      <ambientLight intensity={0.28} />
    </group>
  );
};

export default ExtendedSurfacesScene;
