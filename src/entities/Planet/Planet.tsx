import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import {
  CelestialBodyData,
  CELESTIAL_BODIES,
  evaluateLaplaceResonance,
} from '@/data/celestialData';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { CameraManager } from '@/engine/camera/CameraManager';
import { AssetManager } from '@/engine/assets/AssetManager';
import { useAppStore } from '@/stores/useAppStore';
import {
  getDefaultPlanetSandboxOverride,
  usePlanetSandboxStore,
} from '@/stores/usePlanetSandboxStore';
import { OrbitLine } from '@/entities/Orbits/OrbitLine';
import { PlanetaryEventsLayer } from '@/entities/Phenomena/PlanetaryEventsLayer';
import { computeJ2000VisualPosition } from '@/simulation/ephemeris/EphemerisJ2000Physics';
import {
  computeHyperionChaoticTumble,
  computeJanusEpimetheusExchange,
  computeMercurySpinState,
  computeMoonLibration,
  getOblateBodyScale,
  getOblatenessFlattening,
} from '@/simulation/ephemeris/SpinResonancePhysics';
import {
  getIrregularMoonGeometry,
  isIrregularMoonId,
} from '@/entities/Planet/IrregularMoonGeometry';
import {
  getPlanetMapDimensionsForLod,
  getProceduralPlanetMaps,
  sampleRockyPlanetField,
  type RockyPlanetMapId,
} from '@/engine/assets/ProceduralPlanetMaps';
import { getOuterWorldMaps } from '@/engine/assets/ProceduralOuterWorldMaps';
import {
  CAMERA_FILTER_INDEX,
  MARS_EPOCH_INDEX,
  THEMATIC_MODE_INDEX,
  evaluateEarthshineIntensity,
  evaluateMarsSolarLongitude,
  evaluateSolarIrradianceWm2,
} from '@/simulation/ephemeris/PlanetarySeasonsPhysics';
import {
  PLANET_SHADOW_MOONS,
  computeLunarEclipse,
  createEclipseUniformState,
  updateEclipseUniforms,
  type MoonEclipseSource,
} from '@/entities/Planet/eclipseUniforms';
import { getLandmarksForBody } from '@/data/planetaryLandmarksData';
import { InPlaceCutawayMesh } from '@/entities/Planet/InPlaceCutawayMesh';
import { SeismicWaveCutawayOverlay } from '@/entities/Planet/SeismicWaveCutawayOverlay';
import { PlanetaryAtlasLayer } from '@/entities/Planet/PlanetaryAtlasLayer';
import { PlanetaryGraticuleOverlay } from '@/entities/Planet/PlanetaryGraticuleOverlay';
import { localPointToLatLon, SurfaceGeodesicRuler } from '@/entities/Planet/SurfaceGeodesicRuler';
import { PlanetaryMechanicsOverlay } from '@/entities/Planet/PlanetaryMechanicsOverlay';
import {
  PlanetaryAuroraAndLightning,
  type AuroraLightningBodyId,
} from '@/entities/Planet/PlanetaryAuroraAndLightning';
import { MoonPlumeRimLayer, type PlumeMoonId } from '@/entities/Planet/MoonPlumeRimLayer';
import { SaturnERingAndPlume } from '@/entities/Planet/SaturnERingAndPlume';
import { EarthTectonicsAndCurrentsLayer } from '@/entities/Planet/EarthTectonicsAndCurrentsLayer';
import {
  NATURALLY_MAGNETIZED_BODIES,
  PlanetaryExosphereTail,
} from '@/entities/Planet/PlanetaryExosphereTail';
import { PlanetaryImpactLayer } from '@/entities/Planet/PlanetaryImpactLayer';
import { RocheDisintegrationEffect } from '@/entities/Planet/RocheDisintegrationEffect';
import { EarthOrbitalPassLayer } from '@/entities/Planet/EarthOrbitalPassLayer';

import earthGroundVert from '@/shaders/earth/earthGround.vert.glsl';
import earthGroundFrag from '@/shaders/earth/earthGround.frag.glsl';
import atmosphereVert from '@/shaders/atmosphere/atmosphere.vert.glsl';
import atmosphereFrag from '@/shaders/atmosphere/atmosphere.frag.glsl';
import saturnRingVert from '@/shaders/saturn/saturnRing.vert.glsl';
import saturnRingFrag from '@/shaders/saturn/saturnRing.frag.glsl';
import saturnPlanetVert from '@/shaders/saturn/saturnPlanet.vert.glsl';
import saturnPlanetFrag from '@/shaders/saturn/saturnPlanet.frag.glsl';
import rockyPlanetVert from '@/shaders/rockyPlanet.vert.glsl';
import rockyPlanetFrag from '@/shaders/rockyPlanet.frag.glsl';
import gasGiantFrag from '@/shaders/gasGiant.frag.glsl';
import ringMicroPhysicsFrag from '@/shaders/ringMicroPhysics.frag.glsl';

interface PlanetProps {
  data: CelestialBodyData;
  onSelect?: (id: string) => void;
  onFocus?: (id: string) => void;
  parentPosition?: THREE.Vector3;
  hideMoons?: boolean;
  hideEvents?: boolean;
  sunPosition?: [number, number, number];
}

const _yAxis = new THREE.Vector3(0, 1, 0);

const ROCKY_PROCEDURAL_IDS = new Set<RockyPlanetMapId>(['mercury', 'venus', 'moon', 'mars']);
const GAS_GIANT_SHADER_IDS = new Set(['jupiter', 'uranus', 'neptune']);
const AURORA_LIGHTNING_IDS = new Set<AuroraLightningBodyId>([
  'jupiter',
  'saturn',
  'venus',
  'ganymede',
  'uranus',
  'neptune',
]);
const PLUME_MOON_IDS = new Set<PlumeMoonId>(['io', 'europa', 'triton']);
const SEISMIC_BODY_IDS = new Set(['earth', 'moon', 'mars']);

const OUTER_WORLD_MAP_IDS = new Set([
  'io',
  'europa',
  'ganymede',
  'callisto',
  'titan',
  'iapetus',
  'mimas',
  'tethys',
  'miranda',
  'umbriel',
  'triton',
]);

const EARTH_CLOUDS_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vObjPos;
  void main() {
    vUv = uv;
    vObjPos = position;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const EARTH_CLOUDS_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uCloudsMap;
  uniform vec3 uSunPosition;
  uniform float uCloudPeel;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vObjPos;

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

  float fbm2(vec3 p) {
    float v = 0.62 * noise3(p);
    p = p * 2.11 + vec3(11.3, 5.7, 17.9);
    v += 0.38 * noise3(p);
    return v;
  }

  void main() {
    if (uCloudPeel > 0.98) discard;
    float camDist = length(cameraPosition - vWorldPos);
    float leoDetail = 1.0 - smoothstep(1.5, 8.0, camDist);

    float density = texture2D(uCloudsMap, vUv).r;
    float cumulus = 0.5;
    if (leoDetail > 0.01) {
      if (density < 0.004) discard;
      float w1 = fbm2(vObjPos * 22.0);
      cumulus = fbm2(vObjPos * 66.0 + vec3(23.4, 9.1, 14.8));
      vec2 warp = (vec2(w1, cumulus) - 0.5) * (0.0072 * leoDetail);
      vec2 cUv = vec2(fract(vUv.x + warp.x), clamp(vUv.y + warp.y, 0.001, 0.999));
      float baseCloud = texture2D(uCloudsMap, cUv).r;
      float detailedCloud = smoothstep(
        0.12,
        0.86,
        baseCloud * (0.78 + 0.44 * cumulus)
      );
      density = mix(baseCloud, detailedCloud, leoDetail);
    }
    if (density < 0.012) discard;

    vec3 norm = normalize(vNormal);
    vec3 sunDir = normalize(uSunPosition - vWorldPos);
    float NdotL = dot(norm, sunDir);
    float dayLit = smoothstep(-0.14, 0.22, NdotL);
    float twilight = smoothstep(-0.18, 0.05, NdotL) * (1.0 - smoothstep(0.02, 0.26, NdotL));

    float billowLight = 0.84 + 0.22 * cumulus * leoDetail;
    vec3 dayCloudCol = vec3(0.97, 0.98, 1.0) * billowLight * (0.35 + 0.65 * max(NdotL, 0.0));
    vec3 twilightCol = vec3(0.96, 0.64, 0.44) * 0.55;
    vec3 nightCloudCol = vec3(0.02, 0.035, 0.07);

    vec3 col = mix(nightCloudCol, dayCloudCol, dayLit) + twilightCol * twilight;
    float alpha = density * 0.84 * clamp(1.0 - uCloudPeel, 0.0, 1.0);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Procedural cloud deck for super-rotating Venus sulfuric chevron clouds & Titan methane/tholin haze clouds
const PLANET_CLOUD_DECK_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uSunPosition;
  uniform vec3 uCloudColor;
  uniform float uDensity;
  uniform float uTime;
  uniform float uIsVenus;
  uniform float uCloudPeel;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vObjPos;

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

  float fbm(vec3 p) {
    float v = 0.56 * noise3(p);
    p = p * 2.07 + vec3(7.1, 13.4, 5.3);
    v += 0.29 * noise3(p);
    p = p * 2.13 + vec3(3.7, 9.2, 19.1);
    v += 0.15 * noise3(p);
    return v;
  }

  void main() {
    if (uCloudPeel > 0.98) discard;
    float lat = abs(vObjPos.y);
    // Venus Y-wave equatorial chevron shift vs Titan global hydrocarbon shroud
    float chevronShift = uIsVenus * (0.65 * (1.0 - lat * lat));
    vec3 samplePos = vec3(
      vObjPos.x * 3.8 + uTime * 0.045 + chevronShift,
      vObjPos.y * (4.6 + uIsVenus * 2.4),
      vObjPos.z * 3.8 - uTime * 0.032
    );
    float swirl = fbm(samplePos);
    float streak = fbm(samplePos * 1.9 + vec3(swirl * 1.6, 0.0, swirl * 1.1));
    float density = smoothstep(0.32, 0.84, mix(swirl, streak, 0.55));
    if (density < 0.02) discard;

    vec3 norm = normalize(vNormal);
    vec3 sunDir = normalize(uSunPosition - vWorldPos);
    float NdotL = dot(norm, sunDir);
    float dayLit = smoothstep(-0.18, 0.35, NdotL);
    vec3 col = uCloudColor * (0.14 + 0.86 * dayLit);
    float alpha = clamp(density * (0.28 + 0.22 * uDensity), 0.0, 0.64) * clamp(1.0 - uCloudPeel, 0.0, 1.0);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Generalized anti-aliased planetary ring shader preserved for reference / fallback
const GENERAL_RING_FRAG = ringMicroPhysicsFrag;

function getBodyPhotometryRatio(auDist: number): number {
  const safeAu = Math.max(0.2, auDist || 1.0);
  const { normalizedIntensity } = evaluateSolarIrradianceWm2(safeAu);
  return Math.max(0.15, Math.min(4.2, Math.sqrt(normalizedIntensity)));
}

export const Planet: React.FC<PlanetProps> = ({
  data,
  onSelect,
  onFocus,
  parentPosition,
  hideMoons = false,
  hideEvents = false,
  sunPosition = [0, 0, 0],
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const tiltGroupRef = useRef<THREE.Group>(null);
  const spinSurfaceGroupRef = useRef<THREE.Group>(null);
  const planetMeshRef = useRef<THREE.Mesh>(null);
  const cloudsMeshRef = useRef<THREE.Mesh>(null);
  const atmoMeshRef = useRef<THREE.Mesh>(null);
  const hazeMeshRef = useRef<THREE.Mesh>(null);
  const cloudsMatRef = useRef<THREE.ShaderMaterial>(null);
  const extraCloudsMatRef = useRef<THREE.ShaderMaterial>(null);
  const stdSurfaceMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rockyMatRef = useRef<THREE.ShaderMaterial>(null);
  const gasGiantMatRef = useRef<THREE.ShaderMaterial>(null);
  const earthMatRef = useRef<THREE.ShaderMaterial>(null);
  const atmoMatRef = useRef<THREE.ShaderMaterial>(null);
  const hazeMatRef = useRef<THREE.ShaderMaterial>(null);
  const saturnPlanetMatRef = useRef<THREE.ShaderMaterial>(null);
  const saturnRingMeshRef = useRef<THREE.Mesh>(null);
  const saturnRingMatRef = useRef<THREE.ShaderMaterial>(null);
  const generalRingMatRef = useRef<THREE.ShaderMaterial>(null);
  const laplacePulseRef = useRef<THREE.Mesh>(null);
  const laplacePulseMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const tritonVelGroupRef = useRef<THREE.Group>(null);

  const setHoveredId = useAppStore((state) => state.setHoveredId);
  const selectedTarget = useAppStore((state) => state.targetId);
  const showOrbits = useAppStore((state) => state.showOrbits);

  const j2000EpochEnabled = usePlanetSandboxStore((s) => s.j2000EpochEnabled);
  const epochYear = usePlanetSandboxStore((s) => s.epochYear);
  const epochDayOfYear = usePlanetSandboxStore((s) => s.epochDayOfYear);
  const impactClickArmed = usePlanetSandboxStore((s) => s.impactClickArmed);
  const cameraFilter = usePlanetSandboxStore((s) => s.cameraFilter);
  const thematicMapMode = usePlanetSandboxStore((s) => s.thematicMapMode);
  const marsEpoch = usePlanetSandboxStore((s) => s.marsEpoch);
  const photometryTrueInverseSquare = usePlanetSandboxStore((s) => s.photometryTrueInverseSquare);
  const cutawayAngleDeg = usePlanetSandboxStore((s) => s.cutawayAngleDeg);
  const showGraticule = usePlanetSandboxStore((s) => s.showGraticule);
  const showAtlasPins = usePlanetSandboxStore((s) => s.showAtlasPins);
  const showGeodesicRuler = usePlanetSandboxStore((s) => s.showGeodesicRuler);
  const showMechanicsOverlay = usePlanetSandboxStore((s) => s.showMechanicsOverlay);
  const showTectonics = usePlanetSandboxStore((s) => s.showTectonics);
  const showSeismicWaves = usePlanetSandboxStore((s) => s.showSeismicWaves);
  const showEarthOrbitalPass = usePlanetSandboxStore((s) => s.showEarthOrbitalPass);
  const earthOrbitShellFilter = usePlanetSandboxStore((s) => s.earthOrbitShellFilter);
  const geodesicPickArmed = usePlanetSandboxStore((s) => s.geodesicPickArmed);
  const pickGeodesicPoint = usePlanetSandboxStore((s) => s.pickGeodesicPoint);
  const geodesicEndpointsForBody = usePlanetSandboxStore((s) => s.geodesicEndpoints[data.id]);
  const bodyOverride = usePlanetSandboxStore((s) => s.bodies[data.id]);
  const [graticuleSpinAngle, setGraticuleSpinAngle] = useState(0);
  const lastGraticuleSyncRef = useRef(0);

  const isSelected = selectedTarget === data.id;
  const activeCutaway = isSelected && cutawayAngleDeg > 0;
  const effectiveOverride = bodyOverride ?? getDefaultPlanetSandboxOverride(data.id);

  const scratchPos = useMemo(() => new THREE.Vector3(), []);
  const scratchWorldPos = useMemo(() => new THREE.Vector3(), []);
  const scratchWorldScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const scratchSunDir = useMemo(() => new THREE.Vector3(), []);
  const scratchCamDir = useMemo(() => new THREE.Vector3(), []);
  const scratchVelA = useMemo(() => new THREE.Vector3(), []);
  const scratchVelB = useMemo(() => new THREE.Vector3(), []);
  const scratchVelDir = useMemo(() => new THREE.Vector3(), []);
  const scratchQuat = useMemo(() => new THREE.Quaternion(), []);
  const scratchParentPos = useMemo(() => new THREE.Vector3(), []);
  const scratchSunWorld = useMemo(() => new THREE.Vector3(), []);
  const scratchPickLocal = useMemo(() => new THREE.Vector3(), []);
  const scratchMoonTint = useMemo(() => new THREE.Color(1, 1, 1), []);
  const assets = AssetManager.getInstance();

  const eclipseState = useMemo(() => createEclipseUniformState(), []);
  const eclipseMoonScratch = useMemo(
    () => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    []
  );
  const eclipseSourcesScratch = useMemo<MoonEclipseSource[]>(
    () => [
      { position: eclipseMoonScratch[0], radius: 0.65 },
      { position: eclipseMoonScratch[1], radius: 0.6 },
      { position: eclipseMoonScratch[2], radius: 0.85 },
      { position: eclipseMoonScratch[3], radius: 0.78 },
    ],
    [eclipseMoonScratch]
  );

  // Pre-cached unit sphere LOD geometries (64 / 32 / 16 segments) swapped dynamically by camera distance
  const lodSpheres = useMemo(
    () => ({
      high: assets.getUnitSphereGeometry(64),
      medium: assets.getUnitSphereGeometry(32),
      low: assets.getUnitSphereGeometry(16),
    }),
    [assets]
  );

  const isIrregular = isIrregularMoonId(data.id);
  const irregularGeo = useMemo(
    () => (isIrregular ? getIrregularMoonGeometry(data.id) : null),
    [data.id, isIrregular]
  );

  const oblateScale = useMemo<[number, number, number]>(() => {
    const base = getOblateBodyScale(data.id, data.visualRadius);
    const spinBoost =
      bodyOverride && Math.abs(bodyOverride.rotationRateScale) > 1.5
        ? Math.min(0.18, (Math.abs(bodyOverride.rotationRateScale) - 1.5) * 0.06)
        : 0;
    return [base[0] * (1 + spinBoost * 0.4), base[1] * (1 - spinBoost), base[2] * (1 + spinBoost * 0.4)];
  }, [data.id, data.visualRadius, bodyOverride]);

  const surfaceTexture = useMemo(() => {
    return assets.loadTexture(data.id, () =>
      assets.getProceduralPlanetTexture(data.id, data.color)
    );
  }, [assets, data.id, data.color]);

  const isRockyProcedural = ROCKY_PROCEDURAL_IDS.has(data.id as RockyPlanetMapId);
  const rockyMaps = useMemo(() => {
    if (!isRockyProcedural) return null;
    const { width, height } = getPlanetMapDimensionsForLod(isSelected ? 'closeup' : 'overview');
    return getProceduralPlanetMaps(data.id as RockyPlanetMapId, width, height);
  }, [isRockyProcedural, data.id, isSelected]);

  const outerWorldMaps = useMemo(() => {
    if (!OUTER_WORLD_MAP_IDS.has(data.id)) return null;
    return getOuterWorldMaps(data.id, isSelected ? 'high' : 'standard');
  }, [data.id, isSelected]);

  const earthNightMap = useMemo(() => {
    return data.id === 'earth' ? assets.getEarthNightMap() : null;
  }, [assets, data.id]);

  const earthSpecularMap = useMemo(() => {
    return data.id === 'earth' ? assets.getEarthSpecularMap() : null;
  }, [assets, data.id]);

  const earthCloudsMap = useMemo(() => {
    return data.id === 'earth' ? assets.getEarthCloudsMap() : null;
  }, [assets, data.id]);

  const isGasGiantShader = GAS_GIANT_SHADER_IDS.has(data.id);

  const earthGroundUniforms = useMemo(() => {
    if (data.id !== 'earth') return null;
    return {
      uDayMap: { value: surfaceTexture },
      uNightMap: { value: earthNightMap },
      uSpecularMap: { value: earthSpecularMap },
      uCloudsMap: { value: earthCloudsMap },
      uSunPosition: { value: new THREE.Vector3(sunPosition[0], sunPosition[1], sunPosition[2]) },
      uSeasonMonth: { value: 0 },
      uSeaLevelKm: { value: 0 },
      uSeaLevelEnabled: { value: 0 },
      uThematicMode: { value: 0 },
      uCameraFilter: { value: 0 },
      uSolarIntensity: { value: 1.0 },
      uPhotometryTrueInverseSquare: { value: 0 },
      uSunglintBoost: { value: 1.0 },
      uEclipseMoonPosRadius: { value: eclipseState.moonPosRadius },
      uEclipseUmbraPenumbra: { value: eclipseState.umbraPenumbra },
    };
  }, [data.id]);

  const rockyPlanetUniforms = useMemo(() => {
    if (!isRockyProcedural || !rockyMaps) return null;
    const bodyKind =
      data.id === 'mercury'
        ? 0.0
        : data.id === 'venus'
        ? 1.0
        : data.id === 'moon'
        ? 2.0
        : data.id === 'mars'
        ? 3.0
        : 4.0;
    return {
      uAlbedoMap: { value: rockyMaps.albedo },
      uNormalMap: { value: rockyMaps.normal },
      uRoughnessMap: { value: rockyMaps.roughness },
      uHeightMap: { value: rockyMaps.height },
      uThermalMap: { value: rockyMaps.thermal },
      uHasProceduralMaps: { value: 1.0 },
      uSunPosition: { value: new THREE.Vector3(sunPosition[0], sunPosition[1], sunPosition[2]) },
      uPlanetCenter: { value: new THREE.Vector3() },
      uSolarIntensity: { value: 1.0 },
      uPhotometryTrueInverseSquare: { value: 0.0 },
      uBodyKind: { value: bodyKind },
      uCloudPeel: { value: 0.0 },
      uTime: { value: 0.0 },
      uPhaseAngleDeg: { value: 35.0 },
      uEarthshineStrength: { value: 0.04 },
      uMarsLsDeg: { value: 250.9 },
      uDustStormLevel: { value: 0.0 },
      uMarsEpoch: { value: 2.0 },
      uThematicMode: { value: 0.0 },
      uSeaLevelKm: { value: 0.0 },
      uSeaLevelEnabled: { value: 0.0 },
      uCameraFilter: { value: 0.0 },
      uLunarEclipseDarkening: { value: 1.0 },
      uLunarEclipseTint: { value: new THREE.Color(1, 1, 1) },
    };
  }, [isRockyProcedural, rockyMaps, data.id]);

  const gasGiantUniforms = useMemo(() => {
    if (!isGasGiantShader) return null;
    const planetType =
      data.id === 'jupiter' ? 0.0 : data.id === 'saturn' ? 1.0 : data.id === 'uranus' ? 2.0 : 3.0;
    const tiltRad = THREE.MathUtils.degToRad(data.axialTiltDeg);
    return {
      uSurfaceTexture: { value: surfaceTexture },
      uSunPosition: { value: new THREE.Vector3(sunPosition[0], sunPosition[1], sunPosition[2]) },
      uPlanetCenter: { value: new THREE.Vector3() },
      uPlanetRadius: { value: data.visualRadius },
      uTime: { value: 0.0 },
      uPlanetType: { value: planetType },
      uSeasonAngle: { value: 0.0 },
      uHasRings: { value: data.rings ? 1.0 : 0.0 },
      uRingNormal: { value: new THREE.Vector3(0, Math.cos(tiltRad), Math.sin(tiltRad)).normalize() },
      uRingInnerRadius: { value: data.rings?.innerRadius ?? 0.0 },
      uRingOuterRadius: { value: data.rings?.outerRadius ?? 0.0 },
      uRingTint: { value: new THREE.Color(data.rings?.color ?? '#94a3b8') },
      uEclipseMoonPosRadius: { value: eclipseState.moonPosRadius },
      uEclipseUmbraPenumbra: { value: eclipseState.umbraPenumbra },
      uCameraFilter: { value: 0.0 },
      uSolarIntensity: { value: 1.0 },
      uPhotometryTrueInverseSquare: { value: 0.0 },
    };
  }, [isGasGiantShader, data.id]);

  const earthCloudsUniforms = useMemo(() => {
    if (data.id !== 'earth') return null;
    return {
      uCloudsMap: { value: earthCloudsMap },
      uSunPosition: { value: new THREE.Vector3(sunPosition[0], sunPosition[1], sunPosition[2]) },
      uCloudPeel: { value: 0.0 },
    };
  }, [data.id]);

  const hasExtraCloudDeck = Boolean(data.atmosphere?.clouds && data.id !== 'earth');
  const extraCloudsUniforms = useMemo(() => {
    if (!hasExtraCloudDeck) return null;
    return {
      uSunPosition: { value: new THREE.Vector3(sunPosition[0], sunPosition[1], sunPosition[2]) },
      uCloudColor: {
        value: new THREE.Color(data.atmosphere?.cloudColor || data.atmosphere?.color || '#fde68a')
      },
      uDensity: { value: data.atmosphere?.density ?? 1.2 },
      uTime: { value: 0 },
      uIsVenus: { value: data.id === 'venus' ? 1.0 : 0.0 },
      uCloudPeel: { value: 0.0 },
    };
  }, [hasExtraCloudDeck, data.id]);

  const atmosphereUniforms = useMemo(() => {
    const density = data.atmosphere?.density ?? 1.0;
    const atmoKind =
      data.id === 'mars' ? 1.0 : data.id === 'venus' ? 2.0 : data.id === 'titan' ? 3.0 : 0.0;
    return {
      uSunPosition: { value: new THREE.Vector3(sunPosition[0], sunPosition[1], sunPosition[2]) },
      uAtmosphereColor: {
        value: new THREE.Color(data.atmosphere?.color || '#38bdf8')
      },
      uOpacity: { value: Math.min(1.0, 0.35 + density * 0.45) },
      uAtmosphereKind: { value: atmoKind },
      uDustStormLevel: { value: 0.0 },
      uSeasonPhase: { value: 0.0 },
      uTime: { value: 0.0 },
      uCameraFilter: { value: 0.0 },
    };
  }, [data.id]);

  const hazeUniforms = useMemo(() => {
    if (!data.atmosphere?.haze) return null;
    const atmoKind = data.id === 'titan' ? 3.0 : 0.0;
    return {
      uSunPosition: { value: new THREE.Vector3(sunPosition[0], sunPosition[1], sunPosition[2]) },
      uAtmosphereColor: {
        value: new THREE.Color(data.atmosphere.color)
      },
      uOpacity: { value: Math.min(0.62, data.atmosphere.density * 0.6) },
      uAtmosphereKind: { value: atmoKind },
      uDustStormLevel: { value: 0.0 },
      uSeasonPhase: { value: 0.0 },
      uTime: { value: 0.0 },
      uCameraFilter: { value: 0.0 },
    };
  }, [data.id, Boolean(data.atmosphere?.haze)]);

  // Saturn Planet & Ring Shadow Uniforms
  const saturnPlanetUniforms = useMemo(() => {
    if (data.id !== 'saturn') return null;
    const tiltRad = THREE.MathUtils.degToRad(data.axialTiltDeg);
    const ringNormal = new THREE.Vector3(0, Math.cos(tiltRad), Math.sin(tiltRad)).normalize();
    return {
      uSurfaceTexture: { value: surfaceTexture },
      uSunPosition: { value: new THREE.Vector3(sunPosition[0], sunPosition[1], sunPosition[2]) },
      uRingNormal: { value: ringNormal },
      uPlanetCenter: { value: new THREE.Vector3() },
      uRingInnerRadius: { value: data.rings?.innerRadius || 8.5 },
      uRingOuterRadius: { value: data.rings?.outerRadius || 15.0 },
      uTime: { value: 0.0 },
      uGreatWhiteSpot: { value: 0.0 },
      uWinterBlueStrength: { value: 0.65 },
      uOblateness: { value: getOblatenessFlattening('saturn') || 0.09796 },
      uEclipseMoonPosRadius: { value: eclipseState.moonPosRadius },
      uEclipseUmbraPenumbra: { value: eclipseState.umbraPenumbra },
    };
  }, [data.id]);

  const isSaturnRing = Boolean(data.rings && (data.id === 'saturn' || data.rings.preset === 'saturn'));
  const isGeneralRing = Boolean(data.rings && !isSaturnRing);

  const saturnRingUniforms = useMemo(() => {
    if (!isSaturnRing || !data.rings) return null;
    return {
      uSunPosition: { value: new THREE.Vector3(sunPosition[0], sunPosition[1], sunPosition[2]) },
      uPlanetCenter: { value: new THREE.Vector3() },
      uPlanetRadius: { value: data.visualRadius },
      uInnerRadius: { value: data.rings.innerRadius },
      uOuterRadius: { value: data.rings.outerRadius },
      uTime: { value: 0.0 },
      uOblateness: { value: getOblatenessFlattening('saturn') || 0.09796 },
    };
  }, [data.id, isSaturnRing]);

  const generalRingUniforms = useMemo(() => {
    if (!isGeneralRing || !data.rings) return null;
    const presetIdx =
      data.id === 'dwarf_quaoar' || data.rings.preset === 'quaoar'
        ? 3.0
        : data.rings.preset === 'jupiter'
        ? 1.0
        : data.rings.preset === 'neptune'
        ? 2.0
        : 0.0;
    return {
      uSunPosition: { value: new THREE.Vector3(sunPosition[0], sunPosition[1], sunPosition[2]) },
      uPlanetCenter: { value: new THREE.Vector3() },
      uPlanetRadius: { value: data.visualRadius },
      uInnerRadius: { value: data.rings.innerRadius },
      uOuterRadius: { value: data.rings.outerRadius },
      uRingPreset: { value: presetIdx },
      uRingColor: { value: new THREE.Color(data.rings.color || '#94a3b8') },
      uOpacity: { value: data.rings.opacity ?? 0.45 },
      uTime: { value: 0.0 },
      uOblateness: { value: getOblatenessFlattening(data.id) },
    };
  }, [data.id, isGeneralRing]);

  const ringGeometry = useMemo(() => {
    if (!data.rings) return null;
    return new THREE.RingGeometry(data.rings.innerRadius, data.rings.outerRadius, 128);
  }, [data.rings]);

  const laplacePulseGeo = useMemo(() => {
    if (data.id !== 'jupiter') return null;
    return new THREE.RingGeometry(10.1, 10.9, 96);
  }, [data.id]);

  const tritonVelAssets = useMemo(() => {
    if (data.id !== 'triton') return null;
    const shaftGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.35, 8);
    shaftGeo.translate(0, 0.675, 0);
    const tipGeo = new THREE.ConeGeometry(0.11, 0.32, 10);
    tipGeo.translate(0, 1.48, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: '#a78bfa',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    return { shaftGeo, tipGeo, mat };
  }, [data.id]);

  const geodesicDefaultEndpoints = useMemo(() => {
    const lms = getLandmarksForBody(data.id);
    if (lms.length >= 2) {
      return {
        start: { latDeg: lms[0].latDeg, lonDeg: lms[0].lonDeg, elevationKm: lms[0].elevationKm },
        end: { latDeg: lms[1].latDeg, lonDeg: lms[1].lonDeg, elevationKm: lms[1].elevationKm },
      };
    }
    return {
      start: { latDeg: 18.65, lonDeg: -133.8 },
      end: { latDeg: -13.9, lonDeg: -59.2 },
    };
  }, [data.id]);

  useEffect(() => {
    return () => {
      ringGeometry?.dispose();
    };
  }, [ringGeometry]);

  useEffect(() => {
    return () => {
      laplacePulseGeo?.dispose();
    };
  }, [laplacePulseGeo]);

  useEffect(() => {
    return () => {
      if (tritonVelAssets) {
        tritonVelAssets.shaftGeo.dispose();
        tritonVelAssets.tipGeo.dispose();
        tritonVelAssets.mat.dispose();
      }
    };
  }, [tritonVelAssets]);

  const [sunX, sunY, sunZ] = sunPosition;

  useEffect(() => {
    if (earthGroundUniforms) {
      earthGroundUniforms.uDayMap.value = surfaceTexture;
      earthGroundUniforms.uNightMap.value = earthNightMap;
      earthGroundUniforms.uSpecularMap.value = earthSpecularMap;
      earthGroundUniforms.uCloudsMap.value = earthCloudsMap;
      earthGroundUniforms.uSunPosition.value.set(sunX, sunY, sunZ);
    }
    if (rockyPlanetUniforms && rockyMaps) {
      rockyPlanetUniforms.uAlbedoMap.value = rockyMaps.albedo;
      rockyPlanetUniforms.uNormalMap.value = rockyMaps.normal;
      rockyPlanetUniforms.uRoughnessMap.value = rockyMaps.roughness;
      rockyPlanetUniforms.uHeightMap.value = rockyMaps.height;
      rockyPlanetUniforms.uThermalMap.value = rockyMaps.thermal;
      rockyPlanetUniforms.uSunPosition.value.set(sunX, sunY, sunZ);
    }
    if (gasGiantUniforms) {
      gasGiantUniforms.uSurfaceTexture.value = surfaceTexture;
      gasGiantUniforms.uSunPosition.value.set(sunX, sunY, sunZ);
      gasGiantUniforms.uPlanetRadius.value = data.visualRadius;
    }
    if (earthCloudsUniforms) {
      earthCloudsUniforms.uCloudsMap.value = earthCloudsMap;
      earthCloudsUniforms.uSunPosition.value.set(sunX, sunY, sunZ);
    }
    if (extraCloudsUniforms && data.atmosphere) {
      extraCloudsUniforms.uSunPosition.value.set(sunX, sunY, sunZ);
      extraCloudsUniforms.uCloudColor.value.set(
        data.atmosphere.cloudColor || data.atmosphere.color || '#fde68a'
      );
      extraCloudsUniforms.uDensity.value = data.atmosphere.density ?? 1.2;
    }
    const density = data.atmosphere?.density ?? 1.0;
    atmosphereUniforms.uAtmosphereColor.value.set(data.atmosphere?.color || '#38bdf8');
    atmosphereUniforms.uSunPosition.value.set(sunX, sunY, sunZ);
    atmosphereUniforms.uOpacity.value = Math.min(1.0, 0.35 + density * 0.45);

    if (hazeUniforms && data.atmosphere) {
      hazeUniforms.uSunPosition.value.set(sunX, sunY, sunZ);
      hazeUniforms.uAtmosphereColor.value.set(data.atmosphere.color);
      hazeUniforms.uOpacity.value = Math.min(0.62, data.atmosphere.density * 0.6);
    }

    if (saturnPlanetUniforms) {
      const tiltRad = THREE.MathUtils.degToRad(data.axialTiltDeg);
      saturnPlanetUniforms.uSurfaceTexture.value = surfaceTexture;
      saturnPlanetUniforms.uSunPosition.value.set(sunX, sunY, sunZ);
      saturnPlanetUniforms.uRingNormal.value.set(0, Math.cos(tiltRad), Math.sin(tiltRad)).normalize();
      saturnPlanetUniforms.uRingInnerRadius.value = data.rings?.innerRadius || 8.5;
      saturnPlanetUniforms.uRingOuterRadius.value = data.rings?.outerRadius || 15.0;
    }

    if (saturnRingUniforms && data.rings) {
      saturnRingUniforms.uSunPosition.value.set(sunX, sunY, sunZ);
      saturnRingUniforms.uPlanetRadius.value = data.visualRadius;
      saturnRingUniforms.uInnerRadius.value = data.rings.innerRadius;
      saturnRingUniforms.uOuterRadius.value = data.rings.outerRadius;
    }

    if (generalRingUniforms && data.rings) {
      generalRingUniforms.uSunPosition.value.set(sunX, sunY, sunZ);
      generalRingUniforms.uPlanetRadius.value = data.visualRadius;
      generalRingUniforms.uInnerRadius.value = data.rings.innerRadius;
      generalRingUniforms.uOuterRadius.value = data.rings.outerRadius;
      generalRingUniforms.uRingColor.value.set(data.rings.color || '#94a3b8');
      generalRingUniforms.uOpacity.value = data.rings.opacity ?? 0.45;
    }
  }, [
    data.axialTiltDeg,
    data.atmosphere,
    data.rings,
    data.visualRadius,
    surfaceTexture,
    rockyMaps,
    earthNightMap,
    earthSpecularMap,
    earthCloudsMap,
    sunX,
    sunY,
    sunZ,
    earthGroundUniforms,
    rockyPlanetUniforms,
    gasGiantUniforms,
    earthCloudsUniforms,
    extraCloudsUniforms,
    atmosphereUniforms,
    hazeUniforms,
    saturnPlanetUniforms,
    saturnRingUniforms,
    generalRingUniforms,
  ]);

  // Dispose component-owned materials on unmount (preserve shared lodSpheres & cached textures)
  useEffect(() => {
    const earthMat = earthMatRef.current;
    const rockyMat = rockyMatRef.current;
    const gasMat = gasGiantMatRef.current;
    const atmoMat = atmoMatRef.current;
    const hazeMat = hazeMatRef.current;
    const satPlanetMat = saturnPlanetMatRef.current;
    const satRingMat = saturnRingMatRef.current;
    const genRingMat = generalRingMatRef.current;
    const cloudsMat = cloudsMatRef.current;
    const extraCloudsMat = extraCloudsMatRef.current;
    const stdMat = stdSurfaceMatRef.current;
    const laplaceMat = laplacePulseMatRef.current;
    return () => {
      earthMat?.dispose();
      rockyMat?.dispose();
      gasMat?.dispose();
      atmoMat?.dispose();
      hazeMat?.dispose();
      satPlanetMat?.dispose();
      satRingMat?.dispose();
      genRingMat?.dispose();
      cloudsMat?.dispose();
      extraCloudsMat?.dispose();
      stdMat?.dispose();
      laplaceMat?.dispose();
    };
  }, []);

  useFrame((state) => {
    const clock = SimulationClock.getInstance();
    const simTime = clock.simulationTime;
    const daysSinceJ2000 = (epochYear - 2000) * 365.25 + simTime * 5.0;

    if (data.visualDistance > 0) {
      const distScale = effectiveOverride.orbitalDistanceScale ?? 1.0;

      if (j2000EpochEnabled && data.type !== 'moon' && data.type !== 'star') {
        computeJ2000VisualPosition(
          data.id,
          epochYear,
          epochDayOfYear + simTime * 5.0,
          data.visualDistance * distScale,
          scratchPos
        );
      } else {
        let visualDist = data.visualDistance * distScale;
        let phaseOffset = data.initialPhase ?? 0.0;
        if (data.id === 'janus' || data.id === 'epimetheus') {
          const exchange = computeJanusEpimetheusExchange(daysSinceJ2000);
          visualDist *= data.id === 'janus' ? exchange.janusRadiusScale : exchange.epimetheusRadiusScale;
          phaseOffset +=
            data.id === 'janus' ? exchange.janusPhaseOffsetRad : exchange.epimetheusPhaseOffsetRad;
        }
        const ecc =
          data.eccentricity ?? (data.type === 'moon' ? 0.02 : data.type === 'rocky' ? 0.04 : 0.01);
        const inc = data.orbitalInclinationDeg ?? (data.type === 'moon' ? 1.5 : 0.0);
        SimulationClock.calculateOrbitPosition(
          {
            distance: visualDist,
            speed: data.orbitalSpeed,
            eccentricity: ecc,
            inclinationDeg: inc,
            initialPhase: phaseOffset,
          },
          simTime,
          scratchPos
        );
      }

      if (parentPosition) {
        scratchPos.add(parentPosition);
      }

      if (groupRef.current) {
        groupRef.current.position.copy(scratchPos);
      }
    }

    if (groupRef.current) {
      groupRef.current.getWorldPosition(scratchWorldPos);
      groupRef.current.getWorldScale(scratchWorldScale);
      const effectiveScale = Math.max(0.001, scratchWorldScale.x);

      // O12: Dynamic Sphere LOD swap across cached 64 / 32 / 16 geometries (preserve IrregularMoonGeometry)
      const camDist = state.camera.position.distanceTo(scratchWorldPos) / effectiveScale;
      const ratio = camDist / Math.max(0.25, data.visualRadius);
      const targetGeo =
        ratio < 20 ? lodSpheres.high : ratio < 75 ? lodSpheres.medium : lodSpheres.low;

      if (!isIrregular && planetMeshRef.current && planetMeshRef.current.geometry !== targetGeo) {
        planetMeshRef.current.geometry = targetGeo;
      }
      if (cloudsMeshRef.current && cloudsMeshRef.current.geometry !== targetGeo) {
        cloudsMeshRef.current.geometry = targetGeo;
      }
      if (atmoMeshRef.current && atmoMeshRef.current.geometry !== targetGeo) {
        atmoMeshRef.current.geometry = targetGeo;
      }
      if (hazeMeshRef.current && hazeMeshRef.current.geometry !== targetGeo) {
        hazeMeshRef.current.geometry = targetGeo;
      }

      // Compute phase angle & solar intensity without heap allocations
      scratchSunDir.set(sunX - scratchWorldPos.x, sunY - scratchWorldPos.y, sunZ - scratchWorldPos.z);
      if (scratchSunDir.lengthSq() > 1e-6) scratchSunDir.normalize();
      scratchCamDir
        .set(
          state.camera.position.x - scratchWorldPos.x,
          state.camera.position.y - scratchWorldPos.y,
          state.camera.position.z - scratchWorldPos.z
        );
      if (scratchCamDir.lengthSq() > 1e-6) scratchCamDir.normalize();
      const phaseCos = Math.max(-1, Math.min(1, scratchSunDir.dot(scratchCamDir)));
      const phaseAngleDeg = THREE.MathUtils.radToDeg(Math.acos(phaseCos));

      const filterIdx = CAMERA_FILTER_INDEX[cameraFilter] ?? 0;
      const thematicIdx = THEMATIC_MODE_INDEX[thematicMapMode] ?? 0;
      const marsEpochIdx = MARS_EPOCH_INDEX[marsEpoch] ?? 2;
      const photometryFlag = photometryTrueInverseSquare ? 1.0 : 0.0;
      const solarIntensity = getBodyPhotometryRatio(
        data.orbitalDistanceAU * (effectiveOverride.orbitalDistanceScale ?? 1.0)
      );
      const seasonPhase = ((epochYear - 2000) * 12 + simTime * 0.25) % 12;

      if (rockyMatRef.current) {
        const u = rockyMatRef.current.uniforms;
        u.uPlanetCenter.value.copy(scratchWorldPos);
        u.uTime.value = simTime;
        u.uSolarIntensity.value = solarIntensity;
        u.uPhotometryTrueInverseSquare.value = photometryFlag;
        u.uCloudPeel.value = data.id === 'venus' ? effectiveOverride.cloudPeel : 0.0;
        u.uPhaseAngleDeg.value = phaseAngleDeg;
        u.uEarthshineStrength.value = data.id === 'moon' ? evaluateEarthshineIntensity(phaseAngleDeg) : 0.0;
        u.uMarsLsDeg.value = evaluateMarsSolarLongitude(simTime, epochYear);
        u.uDustStormLevel.value = data.id === 'mars' ? effectiveOverride.dustStormLevel : 0.0;
        u.uMarsEpoch.value = marsEpochIdx;
        u.uThematicMode.value = thematicIdx;
        u.uSeaLevelKm.value = effectiveOverride.seaLevelKm;
        u.uSeaLevelEnabled.value = Math.abs(effectiveOverride.seaLevelKm) > 0.01 ? 1.0 : 0.0;
        u.uCameraFilter.value = filterIdx;
      }

      if (earthMatRef.current) {
        const u = earthMatRef.current.uniforms;
        u.uSeasonMonth.value = 1 + (seasonPhase % 12);
        u.uSeaLevelKm.value = effectiveOverride.seaLevelKm;
        u.uSeaLevelEnabled.value = Math.abs(effectiveOverride.seaLevelKm) > 0.01 ? 1.0 : 0.0;
        u.uThematicMode.value = thematicIdx;
        u.uCameraFilter.value = filterIdx;
        u.uSolarIntensity.value = solarIntensity;
        u.uPhotometryTrueInverseSquare.value = photometryFlag;
      }

      if (cloudsMatRef.current) {
        cloudsMatRef.current.uniforms.uCloudPeel.value = effectiveOverride.cloudPeel;
      }

      if (extraCloudsMatRef.current) {
        extraCloudsMatRef.current.uniforms.uTime.value = simTime;
        extraCloudsMatRef.current.uniforms.uCloudPeel.value = effectiveOverride.cloudPeel;
      }

      if (atmoMatRef.current) {
        const u = atmoMatRef.current.uniforms;
        u.uDustStormLevel.value = data.id === 'mars' ? effectiveOverride.dustStormLevel : 0.0;
        u.uSeasonPhase.value = seasonPhase;
        u.uTime.value = simTime;
        u.uCameraFilter.value = filterIdx;
      }

      if (hazeMatRef.current) {
        const u = hazeMatRef.current.uniforms;
        u.uTime.value = simTime;
        u.uCameraFilter.value = filterIdx;
      }

      if (gasGiantMatRef.current) {
        const u = gasGiantMatRef.current.uniforms;
        u.uPlanetCenter.value.copy(scratchWorldPos);
        u.uTime.value = simTime;
        u.uSeasonAngle.value = ((epochYear - 2000) / 84.0) * Math.PI * 2 + simTime * 0.02;
        u.uCameraFilter.value = filterIdx;
        u.uSolarIntensity.value = solarIntensity;
        u.uPhotometryTrueInverseSquare.value = photometryFlag;
      }

      const shadowMoons = PLANET_SHADOW_MOONS[data.id];
      if (shadowMoons && (earthMatRef.current || gasGiantMatRef.current || saturnPlanetMatRef.current)) {
        const cam = CameraManager.getInstance();
        const sunPosVec =
          earthMatRef.current?.uniforms.uSunPosition.value ??
          gasGiantMatRef.current?.uniforms.uSunPosition.value ??
          saturnPlanetMatRef.current!.uniforms.uSunPosition.value;
        for (let i = 0; i < 4; i++) {
          if (i < shadowMoons.length) {
            const m = shadowMoons[i];
            cam.getLiveBodyPosition(m.id, eclipseMoonScratch[i]);
            eclipseSourcesScratch[i].radius = m.radius;
          } else {
            eclipseMoonScratch[i].set(0, 0, 0);
            eclipseSourcesScratch[i].radius = 0;
          }
        }
        updateEclipseUniforms(
          eclipseState,
          sunPosVec,
          scratchWorldPos,
          data.visualRadius,
          eclipseSourcesScratch
        );
      }

      if (data.type === 'moon' && data.parentPlanetId && (rockyMatRef.current || stdSurfaceMatRef.current)) {
        const parentBody = CELESTIAL_BODIES[data.parentPlanetId];
        if (parentBody) {
          CameraManager.getInstance().getLiveBodyPosition(data.parentPlanetId, scratchParentPos);
          scratchSunWorld.set(sunX, sunY, sunZ);
          const lunarEclipse = computeLunarEclipse(
            scratchWorldPos,
            data.visualRadius,
            scratchParentPos,
            parentBody.visualRadius,
            scratchSunWorld,
            undefined,
            scratchMoonTint
          );
          if (rockyMatRef.current) {
            rockyMatRef.current.uniforms.uLunarEclipseDarkening.value = lunarEclipse.darkeningFactor;
            rockyMatRef.current.uniforms.uLunarEclipseTint.value.copy(lunarEclipse.tintColor);
          }
          if (stdSurfaceMatRef.current) {
            stdSurfaceMatRef.current.color
              .copy(lunarEclipse.tintColor)
              .multiplyScalar(lunarEclipse.darkeningFactor);
          }
        }
      }

      if (saturnPlanetMatRef.current) {
        const u = saturnPlanetMatRef.current.uniforms;
        u.uPlanetCenter.value.copy(scratchWorldPos);
        u.uTime.value = simTime;
      }

      if (saturnRingMatRef.current) {
        saturnRingMatRef.current.uniforms.uPlanetCenter.value.copy(scratchWorldPos);
        saturnRingMatRef.current.uniforms.uTime.value = simTime;
      }

      if (generalRingMatRef.current) {
        generalRingMatRef.current.uniforms.uPlanetCenter.value.copy(scratchWorldPos);
        generalRingMatRef.current.uniforms.uTime.value = simTime;
      }
    }

    if (planetMeshRef.current) {
      if (effectiveOverride.eyeballSpinLocked) {
        planetMeshRef.current.rotation.y = Math.atan2(scratchSunDir.x, scratchSunDir.z);
        planetMeshRef.current.rotation.x = 0;
        planetMeshRef.current.rotation.z = 0;
      } else if (data.id === 'mercury') {
        const spin = computeMercurySpinState(daysSinceJ2000, data.eccentricity);
        planetMeshRef.current.rotation.y = spin.siderealRotationRad;
      } else if (data.id === 'moon') {
        const lib = computeMoonLibration(daysSinceJ2000);
        planetMeshRef.current.rotation.y =
          SimulationClock.calculateRotationAngle(data.rotationSpeed, simTime) + lib.longitudeRad;
        planetMeshRef.current.rotation.x = lib.latitudeRad;
      } else if (data.id === 'hyperion') {
        const tumble = computeHyperionChaoticTumble(daysSinceJ2000);
        planetMeshRef.current.rotation.set(tumble.pitchRad, tumble.yawRad, tumble.rollRad);
      } else {
        planetMeshRef.current.rotation.y = SimulationClock.calculateRotationAngle(
          data.rotationSpeed * (effectiveOverride.rotationRateScale ?? 1.0),
          simTime
        );
      }

      if (spinSurfaceGroupRef.current) {
        spinSurfaceGroupRef.current.rotation.copy(planetMeshRef.current.rotation);
      }

      if (isSelected && showGraticule) {
        const nowMs = state.clock.elapsedTime * 1000;
        if (nowMs - lastGraticuleSyncRef.current >= 100) {
          lastGraticuleSyncRef.current = nowMs;
          const nextSpinY = planetMeshRef.current.rotation.y;
          setGraticuleSpinAngle((prev) => (Math.abs(prev - nextSpinY) > 0.002 ? nextSpinY : prev));
        }
      }
    }

    if (cloudsMeshRef.current) {
      const superRot = data.id === 'venus' ? -3.5 : data.id === 'titan' ? 1.8 : 1.15;
      cloudsMeshRef.current.rotation.y = SimulationClock.calculateRotationAngle(
        data.rotationSpeed * superRot,
        simTime
      );
    }

    // F05: 1:2:4 Laplace resonance conjunction pulse around Jupiter
    if (data.id === 'jupiter' && laplacePulseRef.current && laplacePulseMatRef.current) {
      const laplace = evaluateLaplaceResonance(simTime);
      const active = laplace.pulseIntensity > 0.01;
      laplacePulseRef.current.visible = active;
      if (active) {
        const pulseScale = 1.0 + laplace.pulseIntensity * 0.65;
        laplacePulseRef.current.scale.setScalar(pulseScale);
        laplacePulseMatRef.current.opacity = laplace.pulseIntensity * 0.45;
      }
    }

    // F08: Triton retrograde orbital velocity tangent vector indicator
    if (data.id === 'triton' && tritonVelGroupRef.current) {
      const inc = data.orbitalInclinationDeg ?? 156.8;
      SimulationClock.calculateOrbitPosition(
        {
          distance: data.visualDistance,
          speed: data.orbitalSpeed,
          eccentricity: data.eccentricity ?? 0.02,
          inclinationDeg: inc,
          initialPhase: data.initialPhase ?? 0.0
        },
        simTime - 0.02,
        scratchVelA
      );
      SimulationClock.calculateOrbitPosition(
        {
          distance: data.visualDistance,
          speed: data.orbitalSpeed,
          eccentricity: data.eccentricity ?? 0.02,
          inclinationDeg: inc,
          initialPhase: data.initialPhase ?? 0.0
        },
        simTime + 0.02,
        scratchVelB
      );
      scratchVelDir.subVectors(scratchVelB, scratchVelA);
      if (scratchVelDir.lengthSq() > 1e-10) {
        scratchVelDir.normalize();
        scratchQuat.setFromUnitVectors(_yAxis, scratchVelDir);
        tritonVelGroupRef.current.quaternion.copy(scratchQuat);
      }
    }
  });

  const handleSelectClick = (e: {
    delta?: number;
    stopPropagation: () => void;
    point?: THREE.Vector3;
  }) => {
    if (typeof e.delta === 'number' && e.delta > 6) return;
    e.stopPropagation();

    if (isSelected && showGeodesicRuler && geodesicPickArmed && e.point) {
      scratchPickLocal.copy(e.point);
      if (spinSurfaceGroupRef.current) {
        spinSurfaceGroupRef.current.worldToLocal(scratchPickLocal);
      } else if (planetMeshRef.current) {
        planetMeshRef.current.worldToLocal(scratchPickLocal);
      }
      const { latDeg, lonDeg } = localPointToLatLon(scratchPickLocal);
      let elevationKm: number | undefined;
      if (ROCKY_PROCEDURAL_IDS.has(data.id as RockyPlanetMapId)) {
        elevationKm = sampleRockyPlanetField(
          data.id as RockyPlanetMapId,
          latDeg,
          lonDeg
        ).heightKm;
      }
      pickGeodesicPoint(data.id, { latDeg, lonDeg, elevationKm });
      return;
    }

    onSelect?.(data.id);
    const cam = CameraManager.getInstance();
    if (cam.activeFocusId === data.id && cam.state === 'ORBIT') return;
    onFocus?.(data.id);
  };

  const handleFocusDblClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    const cam = CameraManager.getInstance();
    if (cam.activeFocusId === data.id && cam.state === 'ORBIT') return;
    onFocus?.(data.id);
  };

  const handlePointerOver = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    setHoveredId(data.id);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    setHoveredId(null);
    document.body.style.cursor = 'auto';
  };

  const effectiveTiltDeg = bodyOverride ? effectiveOverride.axialTiltDeg : data.axialTiltDeg;
  const cutawayFallbackSun = useMemo<[number, number, number]>(() => {
    const len = Math.hypot(sunX, sunY, sunZ);
    if (len > 1e-4 && Number.isFinite(len)) {
      return [sunX / len, sunY / len, sunZ / len];
    }
    return [0.7, 0.45, 0.55];
  }, [sunX, sunY, sunZ]);

  const unitOblateScale = useMemo<[number, number, number]>(() => {
    const safeR = Math.max(0.001, data.visualRadius);
    return [oblateScale[0] / safeR, oblateScale[1] / safeR, oblateScale[2] / safeR];
  }, [oblateScale, data.visualRadius]);

  const atmoBaseRadius = data.visualRadius * 1.028;
  const atmoOblateScale = useMemo<[number, number, number]>(
    () => [
      atmoBaseRadius * unitOblateScale[0],
      atmoBaseRadius * unitOblateScale[1],
      atmoBaseRadius * unitOblateScale[2],
    ],
    [atmoBaseRadius, unitOblateScale]
  );

  return (
    <group ref={groupRef}>
      {/* O19: Equatorial Axial Tilt Container holds planet, rings, events, AND child moon orbits + moons */}
      <group ref={tiltGroupRef} rotation={[THREE.MathUtils.degToRad(effectiveTiltDeg), 0, 0]}>
        {/* Outer globe hidden cleanly while InPlaceCutawayMesh is open */}
        {!activeCutaway && (
          <>
            {data.id === 'earth' && earthGroundUniforms ? (
              <mesh
                ref={planetMeshRef}
                geometry={lodSpheres.medium}
                scale={oblateScale}
                onClick={handleSelectClick}
                onDoubleClick={handleFocusDblClick}
                onPointerOver={handlePointerOver}
                onPointerOut={handlePointerOut}
              >
                <shaderMaterial
                  ref={earthMatRef}
                  vertexShader={earthGroundVert}
                  fragmentShader={earthGroundFrag}
                  uniforms={earthGroundUniforms}
                />
              </mesh>
            ) : data.id === 'saturn' && saturnPlanetUniforms ? (
              <mesh
                ref={planetMeshRef}
                geometry={lodSpheres.medium}
                scale={oblateScale}
                onClick={handleSelectClick}
                onDoubleClick={handleFocusDblClick}
                onPointerOver={handlePointerOver}
                onPointerOut={handlePointerOut}
              >
                <shaderMaterial
                  ref={saturnPlanetMatRef}
                  vertexShader={saturnPlanetVert}
                  fragmentShader={saturnPlanetFrag}
                  uniforms={saturnPlanetUniforms}
                />
              </mesh>
            ) : isRockyProcedural && rockyPlanetUniforms ? (
              <mesh
                ref={planetMeshRef}
                geometry={lodSpheres.medium}
                scale={oblateScale}
                onClick={handleSelectClick}
                onDoubleClick={handleFocusDblClick}
                onPointerOver={handlePointerOver}
                onPointerOut={handlePointerOut}
              >
                <shaderMaterial
                  ref={rockyMatRef}
                  vertexShader={rockyPlanetVert}
                  fragmentShader={rockyPlanetFrag}
                  uniforms={rockyPlanetUniforms}
                />
              </mesh>
            ) : isGasGiantShader && gasGiantUniforms ? (
              <mesh
                ref={planetMeshRef}
                geometry={lodSpheres.medium}
                scale={oblateScale}
                onClick={handleSelectClick}
                onDoubleClick={handleFocusDblClick}
                onPointerOver={handlePointerOver}
                onPointerOut={handlePointerOut}
              >
                <shaderMaterial
                  ref={gasGiantMatRef}
                  vertexShader={saturnPlanetVert}
                  fragmentShader={gasGiantFrag}
                  uniforms={gasGiantUniforms}
                />
              </mesh>
            ) : (
              <mesh
                ref={planetMeshRef}
                geometry={irregularGeo ?? lodSpheres.medium}
                scale={isIrregular ? data.visualRadius : oblateScale}
                onClick={handleSelectClick}
                onDoubleClick={handleFocusDblClick}
                onPointerOver={handlePointerOver}
                onPointerOut={handlePointerOut}
              >
                <meshStandardMaterial
                  ref={stdSurfaceMatRef}
                  map={outerWorldMaps?.albedoMap ?? surfaceTexture}
                  normalMap={outerWorldMaps?.normalMap ?? null}
                  roughnessMap={outerWorldMaps?.roughnessMap ?? null}
                  emissiveMap={outerWorldMaps?.emissiveMap ?? null}
                  emissive={outerWorldMaps?.emissiveMap ? '#ffffff' : '#000000'}
                  emissiveIntensity={outerWorldMaps?.emissiveMap ? 0.85 : 0.0}
                  roughness={
                    outerWorldMaps?.baseRoughness ?? (data.type === 'gas_giant' ? 0.75 : 0.85)
                  }
                  metalness={outerWorldMaps?.metalness ?? 0.02}
                />
              </mesh>
            )}
          </>
        )}

        {/* Earth Clouds Sphere (1.012× — procedural LEO cumulus FBM beneath 1.028× Rayleigh limb) */}
        {!activeCutaway && data.id === 'earth' && earthCloudsMap && earthCloudsUniforms && (
          <mesh
            ref={cloudsMeshRef}
            geometry={lodSpheres.medium}
            scale={[oblateScale[0] * 1.012, oblateScale[1] * 1.012, oblateScale[2] * 1.012]}
            raycast={NOOP_RAYCAST}
          >
            <shaderMaterial
              ref={cloudsMatRef}
              vertexShader={EARTH_CLOUDS_VERT}
              fragmentShader={EARTH_CLOUDS_FRAG}
              uniforms={earthCloudsUniforms}
              transparent
              depthWrite={false}
              blending={THREE.NormalBlending}
            />
          </mesh>
        )}

        {/* F10 / P09 / P10: Venus Sulfuric Chevron Clouds (w/ cloudPeel) & Titan Golden Methane Cloud Deck */}
        {!activeCutaway && hasExtraCloudDeck && extraCloudsUniforms && (
          <mesh
            ref={cloudsMeshRef}
            geometry={lodSpheres.medium}
            scale={[oblateScale[0] * 1.016, oblateScale[1] * 1.016, oblateScale[2] * 1.016]}
            raycast={NOOP_RAYCAST}
          >
            <shaderMaterial
              ref={extraCloudsMatRef}
              vertexShader={EARTH_CLOUDS_VERT}
              fragmentShader={PLANET_CLOUD_DECK_FRAG}
              uniforms={extraCloudsUniforms}
              transparent
              depthWrite={false}
              blending={THREE.NormalBlending}
            />
          </mesh>
        )}

        {/* Atmospheric Rayleigh Scattering Outer Shell */}
        {!activeCutaway && data.atmosphere && (
          <mesh
            ref={atmoMeshRef}
            geometry={lodSpheres.medium}
            scale={atmoOblateScale}
            raycast={NOOP_RAYCAST}
          >
            <shaderMaterial
              ref={atmoMatRef}
              vertexShader={atmosphereVert}
              fragmentShader={atmosphereFrag}
              uniforms={atmosphereUniforms}
              transparent
              side={THREE.BackSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        )}

        {/* F09: Jupiter / Saturn Upper Stratospheric Atmospheric Haze Shell */}
        {!activeCutaway && data.atmosphere?.haze && hazeUniforms && (
          <mesh
            ref={hazeMeshRef}
            geometry={lodSpheres.medium}
            scale={[oblateScale[0] * 1.044, oblateScale[1] * 1.044, oblateScale[2] * 1.044]}
            raycast={NOOP_RAYCAST}
          >
            <shaderMaterial
              ref={hazeMatRef}
              vertexShader={atmosphereVert}
              fragmentShader={atmosphereFrag}
              uniforms={hazeUniforms}
              transparent
              side={THREE.BackSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        )}

        {/* Saturn Rings with Optical Depth & Planet Shadow Occlusion */}
        {isSaturnRing && saturnRingUniforms && ringGeometry && (
          <mesh
            ref={saturnRingMeshRef}
            geometry={ringGeometry}
            rotation={[Math.PI / 2, 0, 0]}
            raycast={NOOP_RAYCAST}
          >
            <shaderMaterial
              ref={saturnRingMatRef}
              vertexShader={saturnRingVert}
              fragmentShader={saturnRingFrag}
              uniforms={saturnRingUniforms}
              side={THREE.DoubleSide}
              transparent
              depthWrite={false}
            />
          </mesh>
        )}

        {/* Uranus, Jupiter & Neptune Micro-Physics Rings (P37, P40) */}
        {isGeneralRing && generalRingUniforms && ringGeometry && (
          <mesh
            geometry={ringGeometry}
            rotation={[Math.PI / 2, 0, 0]}
            raycast={NOOP_RAYCAST}
          >
            <shaderMaterial
              ref={generalRingMatRef}
              vertexShader={saturnRingVert}
              fragmentShader={GENERAL_RING_FRAG}
              uniforms={generalRingUniforms}
              side={THREE.DoubleSide}
              transparent
              depthWrite={false}
            />
          </mesh>
        )}

        {/* F05: 1:2:4 Laplace Resonance Conjunction Pulse on Jupiter */}
        {data.id === 'jupiter' && laplacePulseGeo && (
          <mesh
            ref={laplacePulseRef}
            geometry={laplacePulseGeo}
            rotation={[Math.PI / 2, 0, 0]}
            visible={false}
            raycast={NOOP_RAYCAST}
          >
            <meshBasicMaterial
              ref={laplacePulseMatRef}
              color="#38bdf8"
              transparent
              opacity={0.3}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        )}

        {/* P25/P27/P42: Aurorae & Lightning */}
        {AURORA_LIGHTNING_IDS.has(data.id as AuroraLightningBodyId) && (
          <PlanetaryAuroraAndLightning
            bodyId={data.id as AuroraLightningBodyId}
            visualRadius={data.visualRadius}
          />
        )}

        {/* P26/P27/P41: Io, Europa & Triton Volcanic / Cryovolcanic Rim Plumes */}
        {PLUME_MOON_IDS.has(data.id as PlumeMoonId) && (
          <MoonPlumeRimLayer moonId={data.id as PlumeMoonId} moonRadius={data.visualRadius} />
        )}

        {/* P31: Saturn E-Ring & Enceladus Tiger-Stripe Geysers */}
        {data.id === 'saturn' && <SaturnERingAndPlume saturnRadius={data.visualRadius} />}

        {/* P08/P75: Mercury Sodium Tail & Magnetosphere-Off Ion Stripping */}
        {(data.id === 'mercury' ||
          data.id === 'dwarf_pluto' ||
          (NATURALLY_MAGNETIZED_BODIES.has(data.id) &&
            bodyOverride !== undefined &&
            !bodyOverride.magnetosphereShield)) && (
          <PlanetaryExosphereTail
            bodyId={data.id}
            visualRadius={data.visualRadius}
            solarDistanceAU={data.orbitalDistanceAU * (effectiveOverride.orbitalDistanceScale ?? 1.0)}
            magnetosphereEnabled={effectiveOverride.magnetosphereShield}
            sunPosition={sunPosition}
          />
        )}

        {/* P50/P52/P56: In-Place 3D Interior Cutaway (focused body only) */}
        {activeCutaway && (
          <InPlaceCutawayMesh
            bodyId={data.id}
            radius={data.visualRadius}
            cutAngleDeg={cutawayAngleDeg}
            showConvectionPlumes
            showTidalFlex={data.type === 'moon'}
            sunDirection={cutawayFallbackSun}
            sunWorldPosition={sunPosition}
            surfaceTexture={rockyMaps?.albedo ?? outerWorldMaps?.albedoMap ?? surfaceTexture}
            cloudTexture={data.id === 'earth' ? earthCloudsMap : null}
            atmosphereColor={data.atmosphere?.color}
            oblateScale={unitOblateScale}
          />
        )}

        {/* P51: P-Wave & S-Wave Seismic Cutaway Overlay (Earth / Moon / Mars) */}
        {isSelected && showSeismicWaves && SEISMIC_BODY_IDS.has(data.id) && (
          <SeismicWaveCutawayOverlay
            bodyId={data.id}
            radius={data.visualRadius}
            active={showSeismicWaves}
          />
        )}

        {/* Surface-anchored overlays rotating strictly in lockstep with planetMeshRef.current.rotation */}
        <group ref={spinSurfaceGroupRef}>
          {/* P12: Earth 15 Tectonic Plates, Ring of Fire & Thermohaline Currents */}
          {data.id === 'earth' && isSelected && showTectonics && (
            <EarthTectonicsAndCurrentsLayer visualRadius={data.visualRadius} visible={showTectonics} />
          )}

          {/* P64: IAU Planetary Atlas Click-to-Fly Pins */}
          {isSelected && showAtlasPins && (
            <PlanetaryAtlasLayer
              bodyId={data.id}
              radius={data.visualRadius}
              visible={showAtlasPins}
              onSelectLandmark={(lm) =>
                CameraManager.getInstance().focusLatLonOnBody(data.id, lm.latDeg, lm.lonDeg)
              }
            />
          )}

          {/* P67: Great-Circle Geodesic Ruler */}
          {isSelected && showGeodesicRuler && (
            <SurfaceGeodesicRuler
              bodyId={data.id}
              visualRadius={data.visualRadius}
              radiusKm={data.diameterKm * 0.5}
              startPoint={geodesicEndpointsForBody?.start ?? geodesicDefaultEndpoints.start}
              endPoint={geodesicEndpointsForBody?.end ?? geodesicDefaultEndpoints.end}
              visible={showGeodesicRuler}
            />
          )}

          {/* P74: Pi-Group Surface Impact Layer */}
          {isSelected && (
            <PlanetaryImpactLayer
              bodyId={data.id}
              radius={data.visualRadius}
              interactive={impactClickArmed}
            />
          )}
        </group>

        {/* P66: Planetary Graticule, Prime Meridian & Terminator */}
        {isSelected && showGraticule && (
          <PlanetaryGraticuleOverlay
            bodyId={data.id}
            radius={data.visualRadius}
            axialTiltDeg={effectiveTiltDeg}
            spinAngleRad={graticuleSpinAngle}
            sunWorldPosition={sunPosition}
            visible={showGraticule}
          />
        )}

        {/* P63: Hill Sphere, Roche Limit & Van Allen / Jovian Radiation Dose Map */}
        {isSelected && showMechanicsOverlay && (
          <PlanetaryMechanicsOverlay
            bodyId={data.id}
            radius={data.visualRadius}
            showHillSphere
            showRocheRings
            showRadiationBelts
          />
        )}

        {/* Wave 48: Earth 5-Shell Orbital Pass & J2 Ground Tracks */}
        {data.id === 'earth' && showEarthOrbitalPass && (
          <EarthOrbitalPassLayer
            visible={showEarthOrbitalPass}
            shellFilter={earthOrbitShellFilter}
            earthRadius={data.visualRadius}
          />
        )}

        {/* P76: Roche Limit Tidal Disintegration Rings */}
        {(effectiveOverride.rocheDisintegrated || effectiveOverride.rocheRingDensity > 0) && (
          <RocheDisintegrationEffect
            parentId={data.id}
            parentRadius={data.visualRadius}
            ringInnerRadius={data.rings?.innerRadius}
            ringOuterRadius={data.rings?.outerRadius}
          />
        )}

        {/* Live Per-Planet Surface & Atmospheric Events */}
        {!hideEvents && (
          <PlanetaryEventsLayer
            bodyId={data.id}
            visualRadius={data.visualRadius}
            ringInnerRadius={data.rings?.innerRadius}
            ringOuterRadius={data.rings?.outerRadius}
          />
        )}

        {/* O19: Child Moon OrbitLines & Hierarchical Moon Bodies inside Parent Equatorial Tilt Group */}
        {!hideMoons &&
          data.moons &&
          data.moons.map((moonKey) => {
            const moonData = CELESTIAL_BODIES[moonKey];
            if (!moonData) return null;
            const showMoonOrbit =
              showOrbits && (selectedTarget === data.id || selectedTarget === moonKey);
            return (
              <React.Fragment key={`moon-node-${moonKey}`}>
                {showMoonOrbit && (
                  <OrbitLine
                    distance={moonData.visualDistance}
                    color={moonData.color}
                    isSelected={selectedTarget === moonKey}
                    eccentricity={moonData.eccentricity ?? 0.02}
                    inclinationDeg={moonData.orbitalInclinationDeg ?? 1.5}
                  />
                )}
                <Planet
                  data={moonData}
                  onSelect={onSelect}
                  onFocus={onFocus}
                  hideEvents={hideEvents}
                />
              </React.Fragment>
            );
          })}
      </group>

      {/* F08: Triton Retrograde Orbital Velocity Tangent Indicator */}
      {data.id === 'triton' && tritonVelAssets && (
        <group ref={tritonVelGroupRef}>
          <mesh
            geometry={tritonVelAssets.shaftGeo}
            material={tritonVelAssets.mat}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            geometry={tritonVelAssets.tipGeo}
            material={tritonVelAssets.mat}
            raycast={NOOP_RAYCAST}
          />
        </group>
      )}
    </group>
  );
};
