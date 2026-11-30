import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { BRIGHT_NAV_STARS, CONSTELLATION_SPECS } from '@/data/starCatalog';
import { AssetManager } from '@/engine/assets/AssetManager';
import { useI18nStore } from '@/i18n';
import {
  eclipticToEquatorialJ2000,
  galacticToEquatorialJ2000,
} from '@/simulation/ephemeris/AxialPrecessionPhysics';

export type EarthObservatoryId = 'mauna_kea' | 'atacama_alma' | 'svalbard';
export type ObservatorySkyCoordGridMode = 'off' | 'equatorial' | 'ecliptic' | 'galactic';

export interface EarthObservatorySite {
  id: EarthObservatoryId;
  latDeg: number;
  lonDeg: number;
  elevationM: number;
  defaultUtcHours: number;
  nameVi: string;
  nameEn: string;
  instrumentVi: string;
  instrumentEn: string;
  skyNoteVi: string;
  skyNoteEn: string;
  groundColor: string;
  ridgeColor: string;
  accentColor: string;
}

export const EARTH_OBSERVATORY_SITES: Record<EarthObservatoryId, EarthObservatorySite> = {
  mauna_kea: {
    id: 'mauna_kea',
    latDeg: 19.8207,
    lonDeg: -155.4681,
    elevationM: 4207,
    defaultUtcHours: 10.0, // ~23:38 HST local night
    nameVi: 'Mauna Kea (Hawaii)',
    nameEn: 'Mauna Kea (Hawaii)',
    instrumentVi: 'Vòm đôi quang học & hồng ngoại (4.207 m)',
    instrumentEn: 'Optical & IR Twin Domes (4,207 m)',
    skyNoteVi: 'Vĩ độ nhiệt đới Bắc: quan sát cả Bắc Đẩu, Lạp Hộ & dải Ngân Hà',
    skyNoteEn: 'Northern tropics: views Polaris, Orion, and Milky Way overhead',
    groundColor: '#1b1626',
    ridgeColor: '#2a2238',
    accentColor: '#38bdf8',
  },
  atacama_alma: {
    id: 'atacama_alma',
    latDeg: -23.0234,
    lonDeg: -67.7538,
    elevationM: 5058,
    defaultUtcHours: 3.5, // ~23:00 CLT local astronomical night (Crux + Galactic Center near zenith)
    nameVi: 'Atacama ALMA (Chile)',
    nameEn: 'Atacama ALMA (Chile)',
    instrumentVi: 'Mảng ăng-ten giao thoa mm / dưới mm (5.058 m)',
    instrumentEn: 'mm / sub-mm Interferometric Antenna Array (5,058 m)',
    skyNoteVi: 'Nam bán cầu: Tâm Ngân Hà & Nam Thập Tự (Crux) qua thiên đỉnh; Polaris dưới chân trời',
    skyNoteEn: 'Southern sky: Galactic Center & Crux near zenith; Polaris always below horizon',
    groundColor: '#331c15',
    ridgeColor: '#4c281c',
    accentColor: '#fb923c',
  },
  svalbard: {
    id: 'svalbard',
    latDeg: 78.1531,
    lonDeg: 16.0289,
    elevationM: 458,
    defaultUtcHours: 23.0, // ~00:04 CET polar night
    nameVi: 'Svalbard (Na Uy)',
    nameEn: 'Svalbard (Norway)',
    instrumentVi: 'Trạm radar cực & vòm cực quang Bắc Cực (458 m)',
    instrumentEn: 'Polar Radar Dish & Aurora Observatory (458 m)',
    skyNoteVi: 'Vùng cực Bắc: Polaris gần thiên đỉnh (~78°), cực quang & sao quanh cực suốt đêm',
    skyNoteEn: 'High Arctic: Polaris near zenith (~78°), aurora oval & circumpolar stars',
    groundColor: '#0c1629',
    ridgeColor: '#1a2c47',
    accentColor: '#34d399',
  },
};

export const EARTH_OBSERVATORY_SITE_LIST: ReadonlyArray<EarthObservatorySite> = [
  EARTH_OBSERVATORY_SITES.mauna_kea,
  EARTH_OBSERVATORY_SITES.atacama_alma,
  EARTH_OBSERVATORY_SITES.svalbard,
];

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const DOME_RADIUS = 85;
const BG_STAR_COUNT = 1400;
const MAX_LINE_SEGMENTS = 1400; // supports 24+ constellations + coordinate grids + precession trail
const DISH_COUNT = 12;

// Default reference epoch: mid-June 2026 (~day 172) for optimal southern winter sky at Atacama
const DEFAULT_EPOCH_YEAR = 2026.4709;
const PRECESSION_PERIOD_YEARS = 25772;
const OBLIQUITY_RAD = 23.4393 * DEG_TO_RAD;

export interface HorizontalPositionResult {
  altitudeDeg: number;
  azimuthDeg: number;
  visibleAboveHorizon: boolean;
}

export interface ObservatorySkyTargetStatus {
  id: string;
  nameVi: string;
  nameEn: string;
  raHours: number;
  decDeg: number;
  altitudeDeg: number;
  azimuthDeg: number;
  maxAltitudeDeg: number;
  visibleAboveHorizon: boolean;
  color: string;
}

interface DeepSkyAnchor {
  id: string;
  nameVi: string;
  nameEn: string;
  raHours: number;
  decDeg: number;
  color: string;
}

function resolveDeepSkyAnchors(): DeepSkyAnchor[] {
  const polaris = BRIGHT_NAV_STARS.find((s) => s.id === 'polaris');
  const crux = CONSTELLATION_SPECS.find((c) => c.id === 'constellation_crux');
  const orion = CONSTELLATION_SPECS.find((c) => c.id === 'constellation_orion');
  return [
    {
      id: 'galactic_center',
      nameVi: 'Tâm Ngân Hà (Sgr A*)',
      nameEn: 'Galactic Center (Sgr A*)',
      raHours: 17.7611,
      decDeg: -29.0078,
      color: '#fbbf24',
    },
    {
      id: 'crux',
      nameVi: 'Chòm Nam Thập Tự (Crux)',
      nameEn: 'Crux (Southern Cross)',
      raHours: crux?.raHours ?? 12.48,
      decDeg: crux?.decDeg ?? -59.8,
      color: '#38bdf8',
    },
    {
      id: 'polaris',
      nameVi: polaris?.nameVi ?? 'Sao Bắc Cực (Polaris)',
      nameEn: polaris?.nameEn ?? 'Polaris (North Star)',
      raHours: polaris?.raHours ?? 2.53,
      decDeg: polaris?.decDeg ?? 89.26,
      color: '#fef3c7',
    },
    {
      id: 'lmc',
      nameVi: 'Đám mây Magellan Lớn (LMC)',
      nameEn: 'Large Magellanic Cloud (LMC)',
      raHours: 5.39,
      decDeg: -69.76,
      color: '#a78bfa',
    },
    {
      id: 'orion_m42',
      nameVi: 'Tinh vân Lạp Hộ (M42)',
      nameEn: 'Orion Nebula (M42)',
      raHours: orion?.raHours ?? 5.59,
      decDeg: orion?.decDeg ?? -5.39,
      color: '#e879f9',
    },
    {
      id: 'm31',
      nameVi: 'Thiên hà Tiên Nữ (M31)',
      nameEn: 'Andromeda Galaxy (M31)',
      raHours: 0.712,
      decDeg: 41.27,
      color: '#7dd3fc',
    },
  ];
}

function wrapHours24(h: number): number {
  return ((h % 24) + 24) % 24;
}

function wrapDeg360(d: number): number {
  return ((d % 360) + 360) % 360;
}

const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);

/**
 * Computes Local Sidereal Time in [0, 24) hours using IAU J2000.0 GMST + lonDeg / 15.
 * When epochYear = 2000 and utcHours = 12, daysFromJ2000 = 0 and GMST = 18.697374558h.
 */
export function computeLocalSiderealTimeHours(
  lonDeg: number,
  utcHours: number,
  epochYear: number = DEFAULT_EPOCH_YEAR
): number {
  const safeLon = Number.isFinite(lonDeg) ? lonDeg : 0;
  const safeUtc = Number.isFinite(utcHours) ? utcHours : 0;
  const safeEpoch = Number.isFinite(epochYear) ? epochYear : DEFAULT_EPOCH_YEAR;

  const baseYear = Math.floor(safeEpoch);
  const fracYear = safeEpoch - baseYear;
  const ms =
    Date.UTC(baseYear, 0, 1, 0, 0, 0) +
    fracYear * 365.2422 * 86400000 +
    safeUtc * 3600000;
  const daysFromJ2000 = (ms - J2000_MS) / 86400000;
  const gmstHours = 18.697374558 + 24.06570982441908 * daysFromJ2000;
  return wrapHours24(gmstHours + safeLon / 15.0);
}

/**
 * Applies axial precession around the ecliptic pole (25,772-year cycle) relative to J2000.
 */
function precessEquatorialCoords(
  raHours: number,
  decDeg: number,
  precessionYear: number
): { raHours: number; decDeg: number } {
  if (!Number.isFinite(precessionYear) || Math.abs(precessionYear - 2000) < 1e-3) {
    return { raHours, decDeg };
  }
  const raRad = raHours * 15 * DEG_TO_RAD;
  const decRad = decDeg * DEG_TO_RAD;
  const cosDec = Math.cos(decRad);
  const xEq = cosDec * Math.cos(raRad);
  const yEq = cosDec * Math.sin(raRad);
  const zEq = Math.sin(decRad);

  // Equatorial -> Ecliptic
  const cosE = Math.cos(OBLIQUITY_RAD);
  const sinE = Math.sin(OBLIQUITY_RAD);
  const xEc = xEq;
  const yEc = yEq * cosE + zEq * sinE;
  const zEc = -yEq * sinE + zEq * cosE;

  // Precess ecliptic longitude by -(year - 2000) * 360 / 25772 deg (or + along ecliptic)
  const dLonRad = ((precessionYear - 2000) * 2 * Math.PI) / PRECESSION_PERIOD_YEARS;
  const cL = Math.cos(dLonRad);
  const sL = Math.sin(dLonRad);
  const xEcP = xEc * cL - yEc * sL;
  const yEcP = xEc * sL + yEc * cL;
  const zEcP = zEc;

  // Ecliptic -> Equatorial of date
  const xEqP = xEcP;
  const yEqP = yEcP * cosE - zEcP * sinE;
  const zEqP = Math.max(-1, Math.min(1, yEcP * sinE + zEcP * cosE));

  const newDec = Math.asin(zEqP) * RAD_TO_DEG;
  const newRa = wrapHours24((Math.atan2(yEqP, xEqP) * RAD_TO_DEG) / 15);
  return { raHours: newRa, decDeg: newDec };
}

/**
 * Converts Equatorial (RA hours, Dec deg) to Horizontal (Altitude deg, Azimuth deg).
 * Azimuth convention: 0° = North, 90° = East, 180° = South, 270° = West.
 */
export function equatorialToHorizontal(
  raHours: number,
  decDeg: number,
  lstHours: number,
  latDeg: number
): HorizontalPositionResult {
  const clampedLat = Number.isFinite(latDeg) ? Math.max(-90, Math.min(90, latDeg)) : 0;
  const clampedDec = Number.isFinite(decDeg) ? Math.max(-90, Math.min(90, decDeg)) : 0;
  const safeRa = Number.isFinite(raHours) ? raHours : 0;
  const safeLst = Number.isFinite(lstHours) ? lstHours : 0;

  const haRad = (safeLst - safeRa) * 15.0 * DEG_TO_RAD;
  const decRad = clampedDec * DEG_TO_RAD;
  const latRad = clampedLat * DEG_TO_RAD;

  const sinAlt = Math.max(
    -1,
    Math.min(1, Math.sin(decRad) * Math.sin(latRad) + Math.cos(decRad) * Math.cos(latRad) * Math.cos(haRad))
  );
  const altitudeDeg = Math.asin(sinAlt) * RAD_TO_DEG;

  const azY = -Math.sin(haRad) * Math.cos(decRad);
  const azX = Math.sin(decRad) * Math.cos(latRad) - Math.cos(decRad) * Math.sin(latRad) * Math.cos(haRad);
  const azimuthDeg = wrapDeg360(Math.atan2(azY, azX) * RAD_TO_DEG);

  return {
    altitudeDeg,
    azimuthDeg,
    visibleAboveHorizon: altitudeDeg > 0,
  };
}

/**
 * Upper culmination altitude (deg): 90 - |latDeg - decDeg|.
 * Negative values indicate the celestial object never rises above the horizon at latDeg.
 */
export function computeMaxAltitudeDeg(decDeg: number, latDeg: number): number {
  const clampedLat = Number.isFinite(latDeg) ? Math.max(-90, Math.min(90, latDeg)) : 0;
  const clampedDec = Number.isFinite(decDeg) ? Math.max(-90, Math.min(90, decDeg)) : 0;
  return 90 - Math.abs(clampedLat - clampedDec);
}

/**
 * Converts horizontal (Altitude, Azimuth) into 3D sky-dome Cartesian coordinates
 * without allocating when `out` is supplied. North = -Z, East = +X, South = +Z, Zenith = +Y.
 */
export function horizontalToDomePosition(
  altitudeDeg: number,
  azimuthDeg: number,
  domeRadius: number,
  out?: THREE.Vector3
): THREE.Vector3 {
  const target = out ?? new THREE.Vector3();
  const altRad = altitudeDeg * DEG_TO_RAD;
  const azRad = azimuthDeg * DEG_TO_RAD;
  const cosAlt = Math.cos(altRad);
  target.set(
    domeRadius * cosAlt * Math.sin(azRad),
    domeRadius * Math.sin(altRad),
    -domeRadius * cosAlt * Math.cos(azRad)
  );
  return target;
}

/**
 * Evaluates all deep-sky and navigation targets for an observatory site and UTC hour.
 * Only targets with altitudeDeg > 0 are returned in `visibleTargets`.
 */
export function getVisibleObservatorySkyTargets(
  observatoryId: EarthObservatoryId,
  utcHours: number,
  epochYear: number = DEFAULT_EPOCH_YEAR,
  precessionYear: number = 2000
): {
  lstHours: number;
  visibleTargets: ObservatorySkyTargetStatus[];
  polaris: ObservatorySkyTargetStatus;
} {
  const site = EARTH_OBSERVATORY_SITES[observatoryId] ?? EARTH_OBSERVATORY_SITES.atacama_alma;
  const lstHours = computeLocalSiderealTimeHours(site.lonDeg, utcHours, epochYear);
  const anchors = resolveDeepSkyAnchors();

  const evaluated: ObservatorySkyTargetStatus[] = anchors.map((a) => {
    const precessed = precessEquatorialCoords(a.raHours, a.decDeg, precessionYear);
    const hz = equatorialToHorizontal(precessed.raHours, precessed.decDeg, lstHours, site.latDeg);
    return {
      ...a,
      altitudeDeg: Number(hz.altitudeDeg.toFixed(2)),
      azimuthDeg: Number(hz.azimuthDeg.toFixed(2)),
      maxAltitudeDeg: Number(computeMaxAltitudeDeg(precessed.decDeg, site.latDeg).toFixed(2)),
      visibleAboveHorizon: hz.visibleAboveHorizon,
    };
  });

  const polaris = evaluated.find((t) => t.id === 'polaris')!;
  const visibleTargets = evaluated
    .filter((t) => t.visibleAboveHorizon)
    .sort((a, b) => b.altitudeDeg - a.altitudeDeg);

  return { lstHours, visibleTargets, polaris };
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
  uniform float uLatRad;
  uniform float uLstRad;
  uniform float uElevationNorm;
  uniform float uAuroraBoost;
  varying vec3 vDir;

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p *= 2.07;
      a *= 0.49;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float elev = clamp(d.y, 0.0, 1.0);

    // Clearer high-altitude sky at Atacama/Mauna Kea vs polar horizon glow at Svalbard
    vec3 horizonCol = mix(vec3(0.04, 0.09, 0.19), vec3(0.015, 0.032, 0.075), uElevationNorm);
    vec3 zenithCol = mix(vec3(0.008, 0.016, 0.04), vec3(0.002, 0.004, 0.012), uElevationNorm);
    vec3 col = mix(horizonCol, zenithCol, smoothstep(0.0, 0.55, elev));

    float horizonMask = smoothstep(0.01, 0.16, elev);
    if (horizonMask > 0.005) {
      // Transform horizontal direction (N=-Z, E=+X, Up=+Y) -> Equatorial -> Galactic band
      float sLat = sin(uLatRad);
      float cLat = cos(uLatRad);
      float n = -d.z;
      float e = d.x;
      float z = d.y;
      float sinDec = clamp(z * sLat + n * cLat, -1.0, 1.0);
      float dec = asin(sinDec);
      float ha = atan(-e, z * cLat - n * sLat);
      float ra = uLstRad - ha;
      vec3 eqDir = vec3(cos(dec) * cos(ra), cos(dec) * sin(ra), sin(dec));

      // Galactic plane pole at RA = 192.859° (3.366 rad), Dec = +27.128° (0.4735 rad)
      vec3 galPole = vec3(-0.8676, -0.1981, 0.4560);
      vec3 galCenterDir = vec3(-0.0549, -0.8734, -0.4838);
      float galLat = dot(eqDir, galPole);
      float mwBand = exp(-(galLat * galLat) / 0.048);

      if (mwBand > 0.012) {
        float galLon = atan(dot(eqDir, cross(galPole, galCenterDir)), dot(eqDir, galCenterDir));
        float bulge = exp(-((galLat * galLat) / 0.055 + (galLon * galLon) / 0.28));
        vec2 gUv = vec2(galLon * 2.3, galLat * 6.5);
        float cloud = fbm(gUv * 2.2 + vec2(1.2, 0.8));
        float riftNoise = 0.65 * noise(gUv * 4.4 + vec2(2.7, -0.3)) + 0.35 * noise(gUv * 9.1 + vec2(5.5, -0.6));
        float rift = smoothstep(0.40, 0.72, riftNoise) * exp(-(galLat * galLat) / 0.008);

        vec3 mwOuter = vec3(0.16, 0.34, 0.66);
        vec3 mwCore = vec3(0.95, 0.78, 0.52);
        vec3 mwCol = mix(mwOuter, mwCore, clamp(bulge * 0.85 + cloud * 0.35, 0.0, 1.0));
        col += mwCol * (mwBand * (0.35 + 0.65 * cloud) + bulge * 0.45) * (1.0 - rift * 0.7) * horizonMask * (0.55 + 0.35 * uElevationNorm);
      }
    }

    if (uAuroraBoost > 0.01) {
      float northMask = smoothstep(0.05, 0.48, -d.z) * smoothstep(0.04, 0.25, elev) * (1.0 - smoothstep(0.35, 0.75, elev));
      if (northMask > 0.01) {
        float curtain = fbm(vec2(d.x * 5.2, d.y * 9.0));
        col += vec3(0.12, 0.86, 0.48) * northMask * curtain * uAuroraBoost * 0.45;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const AURORA_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURORA_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uIntensity;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    float rays = noise(vec2(vUv.x * 16.0 + uTime * 0.18, vUv.y * 2.5 - uTime * 0.08));
    float rays2 = noise(vec2(vUv.x * 32.0 - uTime * 0.24, vUv.y * 4.0));
    float verticalFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
    float edgeFade = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
    vec3 emerald = vec3(0.12, 0.92, 0.56);
    vec3 violet = vec3(0.55, 0.28, 0.92);
    vec3 col = mix(emerald, violet, smoothstep(0.45, 0.9, vUv.y));
    float alpha = (0.35 + 0.65 * rays * rays2) * verticalFade * edgeFade * uIntensity * 0.72;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function createCompassLabelTexture(label: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 160, 64);
    ctx.font = '700 20px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 80, 28);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface EarthObservatorySceneProps {
  observatoryId?: EarthObservatoryId;
  utcHours?: number;
  showSkyGrid?: boolean;
  skyCoordGridMode?: ObservatorySkyCoordGridMode;
  precessionYear?: number;
  showPrecessionTrail?: boolean;
  targetZenith?: boolean;
}

export interface ObservatorySkyBuffersInput {
  observatoryId: EarthObservatoryId;
  utcHours?: number;
  showSkyGrid?: boolean;
  skyCoordGridMode?: ObservatorySkyCoordGridMode;
  precessionYear?: number;
  showPrecessionTrail?: boolean;
}

export function buildObservatorySkyBuffers(
  input: ObservatorySkyBuffersInput,
  scratchPosArg?: THREE.Vector3
) {
  const site = EARTH_OBSERVATORY_SITES[input.observatoryId] ?? EARTH_OBSERVATORY_SITES.atacama_alma;
  const effectiveUtcHours = input.utcHours ?? site.defaultUtcHours;
  const showSkyGrid = input.showSkyGrid ?? false;
  const skyCoordGridMode = input.skyCoordGridMode ?? 'off';
  const precessionYear = input.precessionYear ?? 2000;
  const showPrecessionTrail = input.showPrecessionTrail ?? false;
  const scratchPos = scratchPosArg ?? new THREE.Vector3();

  const lstHours = computeLocalSiderealTimeHours(site.lonDeg, effectiveUtcHours);
  const maxStars = BRIGHT_NAV_STARS.length + BG_STAR_COUNT + 16;
  const starPositions = new Float32Array(maxStars * 3);
  const starColors = new Float32Array(maxStars * 3);
  const tmpCol = new THREE.Color();
  let visibleStarCount = 0;

  // 1. Bright navigation stars (ONLY rendered when altitudeDeg > 0!)
  for (let i = 0; i < BRIGHT_NAV_STARS.length; i++) {
    const s = BRIGHT_NAV_STARS[i];
    const prec = precessEquatorialCoords(s.raHours, s.decDeg, precessionYear);
    const hz = equatorialToHorizontal(prec.raHours, prec.decDeg, lstHours, site.latDeg);
    if (!hz.visibleAboveHorizon) continue; // R6.b: Never render stars below horizon (e.g. Polaris at Atacama)
    horizontalToDomePosition(hz.altitudeDeg, hz.azimuthDeg, DOME_RADIUS - 3, scratchPos);
    const base = visibleStarCount * 3;
    starPositions[base] = scratchPos.x;
    starPositions[base + 1] = scratchPos.y;
    starPositions[base + 2] = scratchPos.z;
    tmpCol.set(s.color);
    starColors[base] = tmpCol.r;
    starColors[base + 1] = tmpCol.g;
    starColors[base + 2] = tmpCol.b;
    visibleStarCount++;
  }

  // 2. Deterministic background starfield (ONLY rendered when altitudeDeg > 0, precessed for epoch)
  for (let i = 0; i < BG_STAR_COUNT; i++) {
    const ra = Math.abs((Math.sin(i * 19.31) * 43758.5453) % 1) * 24;
    const u = Math.abs((Math.sin(i * 73.17 + 1.4) * 24634.63) % 1);
    const dec = (Math.asin(2 * u - 1) * 180) / Math.PI;
    const prec = precessEquatorialCoords(ra, dec, precessionYear);
    const hz = equatorialToHorizontal(prec.raHours, prec.decDeg, lstHours, site.latDeg);
    if (!hz.visibleAboveHorizon) continue;
    horizontalToDomePosition(hz.altitudeDeg, hz.azimuthDeg, DOME_RADIUS - 1.2, scratchPos);
    const base = visibleStarCount * 3;
    starPositions[base] = scratchPos.x;
    starPositions[base + 1] = scratchPos.y;
    starPositions[base + 2] = scratchPos.z;
    const brightness = 0.42 + Math.abs((Math.sin(i * 51.7) * 12345.6) % 1) * 0.58;
    const tint = i % 4 === 0 ? '#bae6fd' : i % 4 === 1 ? '#fef3c7' : '#f1f5f9';
    tmpCol.set(tint).multiplyScalar(brightness);
    starColors[base] = tmpCol.r;
    starColors[base + 1] = tmpCol.g;
    starColors[base + 2] = tmpCol.b;
    visibleStarCount++;
  }

  // 3. Constellation lines (read dynamically from starCatalog.ts; ONLY segments with both endpoints > 0° altitude)
  const linePositions = new Float32Array(MAX_LINE_SEGMENTS * 6);
  let lineSegCount = 0;
  for (const cSpec of CONSTELLATION_SPECS) {
    for (const [a, b] of cSpec.pairs) {
      if (lineSegCount >= MAX_LINE_SEGMENTS) break;
      const pa = precessEquatorialCoords(a[0], a[1], precessionYear);
      const pb = precessEquatorialCoords(b[0], b[1], precessionYear);
      const ha = equatorialToHorizontal(pa.raHours, pa.decDeg, lstHours, site.latDeg);
      const hb = equatorialToHorizontal(pb.raHours, pb.decDeg, lstHours, site.latDeg);
      if (!ha.visibleAboveHorizon || !hb.visibleAboveHorizon) continue;
      const base = lineSegCount * 6;
      horizontalToDomePosition(ha.altitudeDeg, ha.azimuthDeg, DOME_RADIUS - 2.2, scratchPos);
      linePositions[base] = scratchPos.x;
      linePositions[base + 1] = scratchPos.y;
      linePositions[base + 2] = scratchPos.z;
      horizontalToDomePosition(hb.altitudeDeg, hb.azimuthDeg, DOME_RADIUS - 2.2, scratchPos);
      linePositions[base + 3] = scratchPos.x;
      linePositions[base + 4] = scratchPos.y;
      linePositions[base + 5] = scratchPos.z;
      lineSegCount++;
    }
  }

  // 4. Optional sky coordinate grid (equatorial / ecliptic / galactic) & precession trail (only above horizon!)
  const gridActive = showSkyGrid || skyCoordGridMode !== 'off';
  const activeGridMode: Exclude<ObservatorySkyCoordGridMode, 'off'> =
    skyCoordGridMode !== 'off' ? skyCoordGridMode : 'equatorial';
  const gridPositions = new Float32Array(MAX_LINE_SEGMENTS * 6);
  let gridSegCount = 0;

  const toHorizontalGridPoint = (lonDeg: number, latDeg: number): HorizontalPositionResult => {
    if (activeGridMode === 'equatorial') {
      return equatorialToHorizontal(lonDeg / 15, latDeg, lstHours, site.latDeg);
    }
    const eqJ2000 =
      activeGridMode === 'ecliptic'
        ? eclipticToEquatorialJ2000(lonDeg, latDeg)
        : galacticToEquatorialJ2000(lonDeg, latDeg);
    const prec = precessEquatorialCoords(eqJ2000.raHours, eqJ2000.decDeg, precessionYear);
    return equatorialToHorizontal(prec.raHours, prec.decDeg, lstHours, site.latDeg);
  };

  if (gridActive) {
    const latSteps = [-60, -30, 0, 30, 60];
    for (const lat of latSteps) {
      for (let lonDeg = 0; lonDeg < 360; lonDeg += 15) {
        if (gridSegCount >= MAX_LINE_SEGMENTS) break;
        const ha = toHorizontalGridPoint(lonDeg, lat);
        const hb = toHorizontalGridPoint((lonDeg + 15) % 360, lat);
        if (!ha.visibleAboveHorizon || !hb.visibleAboveHorizon) continue;
        const base = gridSegCount * 6;
        horizontalToDomePosition(ha.altitudeDeg, ha.azimuthDeg, DOME_RADIUS - 2.6, scratchPos);
        gridPositions[base] = scratchPos.x;
        gridPositions[base + 1] = scratchPos.y;
        gridPositions[base + 2] = scratchPos.z;
        horizontalToDomePosition(hb.altitudeDeg, hb.azimuthDeg, DOME_RADIUS - 2.6, scratchPos);
        gridPositions[base + 3] = scratchPos.x;
        gridPositions[base + 4] = scratchPos.y;
        gridPositions[base + 5] = scratchPos.z;
        gridSegCount++;
      }
    }
    for (let lonDeg = 0; lonDeg < 360; lonDeg += 45) {
      for (let lat = -80; lat < 80; lat += 10) {
        if (gridSegCount >= MAX_LINE_SEGMENTS) break;
        const ha = toHorizontalGridPoint(lonDeg, lat);
        const hb = toHorizontalGridPoint(lonDeg, lat + 10);
        if (!ha.visibleAboveHorizon || !hb.visibleAboveHorizon) continue;
        const base = gridSegCount * 6;
        horizontalToDomePosition(ha.altitudeDeg, ha.azimuthDeg, DOME_RADIUS - 2.6, scratchPos);
        gridPositions[base] = scratchPos.x;
        gridPositions[base + 1] = scratchPos.y;
        gridPositions[base + 2] = scratchPos.z;
        horizontalToDomePosition(hb.altitudeDeg, hb.azimuthDeg, DOME_RADIUS - 2.6, scratchPos);
        gridPositions[base + 3] = scratchPos.x;
        gridPositions[base + 4] = scratchPos.y;
        gridPositions[base + 5] = scratchPos.z;
        gridSegCount++;
      }
    }
  }

  if (showPrecessionTrail) {
    for (let step = 0; step < 72; step++) {
      if (gridSegCount >= MAX_LINE_SEGMENTS) break;
      const yrA = 2000 + (step / 72) * PRECESSION_PERIOD_YEARS;
      const yrB = 2000 + ((step + 1) / 72) * PRECESSION_PERIOD_YEARS;
      const pA = precessEquatorialCoords(0, 89.9, yrA);
      const pB = precessEquatorialCoords(0, 89.9, yrB);
      const hA = equatorialToHorizontal(pA.raHours, pA.decDeg, lstHours, site.latDeg);
      const hB = equatorialToHorizontal(pB.raHours, pB.decDeg, lstHours, site.latDeg);
      if (!hA.visibleAboveHorizon || !hB.visibleAboveHorizon) continue;
      const base = gridSegCount * 6;
      horizontalToDomePosition(hA.altitudeDeg, hA.azimuthDeg, DOME_RADIUS - 2.5, scratchPos);
      gridPositions[base] = scratchPos.x;
      gridPositions[base + 1] = scratchPos.y;
      gridPositions[base + 2] = scratchPos.z;
      horizontalToDomePosition(hB.altitudeDeg, hB.azimuthDeg, DOME_RADIUS - 2.5, scratchPos);
      gridPositions[base + 3] = scratchPos.x;
      gridPositions[base + 4] = scratchPos.y;
      gridPositions[base + 5] = scratchPos.z;
      gridSegCount++;
    }
  }

  // 5. Highlight positions for Galactic Center & Crux ONLY when strictly above horizon
  const targets = getVisibleObservatorySkyTargets(
    input.observatoryId,
    effectiveUtcHours,
    DEFAULT_EPOCH_YEAR,
    precessionYear
  );
  const visibleMarkers = targets.visibleTargets.map((t) => {
    const p = horizontalToDomePosition(t.altitudeDeg, t.azimuthDeg, DOME_RADIUS - 4);
    return { ...t, domePos: [p.x, p.y, p.z] as [number, number, number] };
  });

  return {
    lstHours,
    starPositions,
    starColors,
    visibleStarCount,
    linePositions,
    lineSegCount,
    gridPositions,
    gridSegCount,
    visibleMarkers,
  };
}

export const EarthObservatoryScene: React.FC<EarthObservatorySceneProps> = ({
  observatoryId = 'atacama_alma',
  utcHours,
  showSkyGrid = false,
  skyCoordGridMode = 'off',
  precessionYear = 2000,
  showPrecessionTrail = false,
  targetZenith = true,
}) => {
  const site = EARTH_OBSERVATORY_SITES[observatoryId] ?? EARTH_OBSERVATORY_SITES.atacama_alma;
  const effectiveUtcHours = utcHours ?? site.defaultUtcHours;
  const language = useI18nStore((s) => s.language);

  const dishesRef = useRef<THREE.InstancedMesh>(null);
  const pedestalRef = useRef<THREE.InstancedMesh>(null);
  const keckDomeARef = useRef<THREE.Group>(null);
  const keckDomeBRef = useRef<THREE.Group>(null);
  const svalbardDishRef = useRef<THREE.Group>(null);
  const auroraMatRef = useRef<THREE.ShaderMaterial>(null);

  // Pre-allocated scratch objects (INV3: 0 allocations in useFrame)
  const scratchDummy = useMemo(() => new THREE.Object3D(), []);
  const scratchPos = useMemo(() => new THREE.Vector3(), []);

  const softParticle = useMemo(() => AssetManager.getInstance().getSoftParticleMap(), []);

  const skyBuffers = useMemo(
    () =>
      buildObservatorySkyBuffers(
        {
          observatoryId,
          utcHours: effectiveUtcHours,
          showSkyGrid,
          skyCoordGridMode,
          precessionYear,
          showPrecessionTrail,
        },
        scratchPos
      ),
    [
      observatoryId,
      effectiveUtcHours,
      showSkyGrid,
      skyCoordGridMode,
      precessionYear,
      showPrecessionTrail,
      scratchPos,
    ]
  );

  const gpu = useMemo(() => {
    const skyDomeGeo = new THREE.SphereGeometry(DOME_RADIUS + 3, 32, 20);
    const skyDomeMat = new THREE.ShaderMaterial({
      vertexShader: SKY_DOME_VERT,
      fragmentShader: SKY_DOME_FRAG,
      uniforms: {
        uLatRad: { value: -23.0234 * DEG_TO_RAD },
        uLstRad: { value: 0 },
        uElevationNorm: { value: 0.99 },
        uAuroraBoost: { value: 0.0 },
      },
      side: THREE.BackSide,
      depthWrite: false,
    });

    const maxStars = BRIGHT_NAV_STARS.length + BG_STAR_COUNT + 16;
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxStars * 3), 3));
    starsGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(maxStars * 3), 3));
    const starsMat = new THREE.PointsMaterial({
      map: softParticle,
      vertexColors: true,
      size: 0.95,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const linesGeo = new THREE.BufferGeometry();
    linesGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(MAX_LINE_SEGMENTS * 6), 3)
    );
    const linesMat = new THREE.LineBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(MAX_LINE_SEGMENTS * 6), 3)
    );
    const gridMat = new THREE.LineBasicMaterial({
      color: '#64748b',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });

    // Ground disc + procedural summit ridge silhouette
    const groundGeo = new THREE.CircleGeometry(DOME_RADIUS + 3, 40);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#331c15',
      roughness: 0.92,
      metalness: 0.05,
    });

    const ridgeGeo = new THREE.CylinderGeometry(DOME_RADIUS - 3, DOME_RADIUS - 2, 12, 64, 1, true);
    const rPos = ridgeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rPos.count; i++) {
      if (rPos.getY(i) > 0) {
        const ang = Math.atan2(rPos.getZ(i), rPos.getX(i));
        const peak = 3.2 + Math.sin(ang * 5.0 + 0.7) * 1.8 + Math.cos(ang * 11.0) * 0.9;
        rPos.setY(i, peak);
      } else {
        rPos.setY(i, -4.0);
      }
    }
    ridgeGeo.computeVertexNormals();
    const ridgeMat = new THREE.MeshBasicMaterial({ color: '#4c281c', side: THREE.BackSide });

    // Observatory instruments
    const pedestalGeo = new THREE.CylinderGeometry(0.45, 0.72, 1.3, 10);
    const pedestalMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.5, metalness: 0.4 });

    // Parabolic dish via LatheGeometry
    const dishPoints: THREE.Vector2[] = [];
    for (let i = 0; i <= 5; i++) {
      const r = (i / 5) * 1.15;
      dishPoints.push(new THREE.Vector2(r, r * r * 0.34));
    }
    const dishGeo = new THREE.LatheGeometry(dishPoints, 14);
    const dishMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.35,
      metalness: 0.65,
      side: THREE.DoubleSide,
    });

    // Optical dome base + hemisphere + shutter slit + laser beam (Mauna Kea)
    const domeBaseGeo = new THREE.CylinderGeometry(2.8, 3.0, 2.2, 24);
    const domeCapGeo = new THREE.SphereGeometry(2.8, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const domeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.38, metalness: 0.35 });
    const slitGeo = new THREE.BoxGeometry(0.65, 2.6, 2.8);
    const slitMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
    const laserGeo = new THREE.CylinderGeometry(0.03, 0.05, 58, 8);
    laserGeo.translate(0, 29, 0);
    const laserMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Marker halo for deep sky targets (Galactic Center, Crux)
    const markerGeo = new THREE.RingGeometry(1.4, 1.85, 24);
    const markerMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });

    // Svalbard aurora ribbon
    const auroraGeo = new THREE.PlaneGeometry(76, 22, 32, 8);
    const auroraMat = new THREE.ShaderMaterial({
      vertexShader: AURORA_VERT,
      fragmentShader: AURORA_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 1.0 },
      },
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return {
      skyDomeGeo,
      skyDomeMat,
      starsGeo,
      starsMat,
      linesGeo,
      linesMat,
      gridGeo,
      gridMat,
      groundGeo,
      groundMat,
      ridgeGeo,
      ridgeMat,
      pedestalGeo,
      pedestalMat,
      dishGeo,
      dishMat,
      domeBaseGeo,
      domeCapGeo,
      domeMat,
      slitGeo,
      slitMat,
      laserGeo,
      laserMat,
      markerGeo,
      markerMat,
      auroraGeo,
      auroraMat,
    };
  }, [softParticle]);

  // Upload sky buffers + drawRange + site material/uniform sync whenever site or sky state updates
  useEffect(() => {
    const posAttr = gpu.starsGeo.attributes.position as THREE.BufferAttribute;
    (posAttr.array as Float32Array).set(skyBuffers.starPositions);
    posAttr.needsUpdate = true;

    const colAttr = gpu.starsGeo.attributes.color as THREE.BufferAttribute;
    (colAttr.array as Float32Array).set(skyBuffers.starColors);
    colAttr.needsUpdate = true;
    gpu.starsGeo.setDrawRange(0, skyBuffers.visibleStarCount);

    const lineAttr = gpu.linesGeo.attributes.position as THREE.BufferAttribute;
    (lineAttr.array as Float32Array).set(skyBuffers.linePositions);
    lineAttr.needsUpdate = true;
    gpu.linesGeo.setDrawRange(0, skyBuffers.lineSegCount * 2);

    const gridAttr = gpu.gridGeo.attributes.position as THREE.BufferAttribute;
    (gridAttr.array as Float32Array).set(skyBuffers.gridPositions);
    gridAttr.needsUpdate = true;
    gpu.gridGeo.setDrawRange(0, skyBuffers.gridSegCount * 2);

    const gridColor =
      skyCoordGridMode === 'ecliptic'
        ? '#fbbf24'
        : skyCoordGridMode === 'galactic'
          ? '#c084fc'
          : skyCoordGridMode === 'equatorial'
            ? '#38bdf8'
            : '#64748b';
    gpu.gridMat.color.set(gridColor);

    gpu.groundMat.color.set(site.groundColor);
    gpu.ridgeMat.color.set(site.ridgeColor);
    gpu.skyDomeMat.uniforms.uLatRad.value = site.latDeg * DEG_TO_RAD;
    gpu.skyDomeMat.uniforms.uLstRad.value = skyBuffers.lstHours * 15 * DEG_TO_RAD;
    gpu.skyDomeMat.uniforms.uElevationNorm.value = Math.min(1, site.elevationM / 5100);
    gpu.skyDomeMat.uniforms.uAuroraBoost.value = observatoryId === 'svalbard' ? 1.0 : 0.0;
  }, [
    gpu,
    skyBuffers,
    skyCoordGridMode,
    site.groundColor,
    site.ridgeColor,
    site.latDeg,
    site.elevationM,
    observatoryId,
  ]);

  // Position ALMA interferometric 12-dish array when atacama_alma is active
  useEffect(() => {
    if (observatoryId !== 'atacama_alma') return;
    const ped = pedestalRef.current;
    const dish = dishesRef.current;
    if (!ped || !dish || typeof ped.setMatrixAt !== 'function' || typeof dish.setMatrixAt !== 'function') {
      return;
    }
    const tiltRad = targetZenith ? 0.04 : 0.42; // 0 = pointed straight to zenith (+Y)
    for (let i = 0; i < DISH_COUNT; i++) {
      const ring = i < 6 ? 0 : 1;
      const idxInRing = ring === 0 ? i : i - 6;
      const angle = (idxInRing / 6) * Math.PI * 2 + ring * 0.52;
      const rad = ring === 0 ? 5.8 : 11.5;
      const x = Math.cos(angle) * rad;
      const z = Math.sin(angle) * rad;

      scratchDummy.position.set(x, 0.65, z);
      scratchDummy.rotation.set(0, 0, 0);
      scratchDummy.updateMatrix();
      ped.setMatrixAt(i, scratchDummy.matrix);

      scratchDummy.position.set(x, 1.35, z);
      scratchDummy.rotation.set(tiltRad, 0.25, 0);
      scratchDummy.updateMatrix();
      dish.setMatrixAt(i, scratchDummy.matrix);
    }
    ped.instanceMatrix.needsUpdate = true;
    dish.instanceMatrix.needsUpdate = true;
  }, [observatoryId, targetZenith, scratchDummy]);

  const compassEntries = useMemo(() => {
    const isVi = language === 'vi';
    const specs = [
      { key: 'N', pos: [0, 4.5, -(DOME_RADIUS - 14)] as [number, number, number], label: isVi ? 'BẮC · N' : 'NORTH · N', accent: '#7dd3fc' },
      { key: 'E', pos: [DOME_RADIUS - 14, 4.5, 0] as [number, number, number], label: isVi ? 'ĐÔNG · E' : 'EAST · E', accent: '#fcd34d' },
      { key: 'S', pos: [0, 4.5, DOME_RADIUS - 14] as [number, number, number], label: isVi ? 'NAM · S' : 'SOUTH · S', accent: '#fda4af' },
      { key: 'W', pos: [-(DOME_RADIUS - 14), 4.5, 0] as [number, number, number], label: isVi ? 'TÂY · W' : 'WEST · W', accent: '#6ee7b7' },
    ];
    return specs.map((s) => {
      const tex = createCompassLabelTexture(s.label, s.accent);
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false });
      return { ...s, tex, mat };
    });
  }, [language]);

  useEffect(() => {
    return () => {
      compassEntries.forEach((c) => {
        c.mat.dispose();
        c.tex.dispose();
      });
    };
  }, [compassEntries]);

  useEffect(() => {
    return () => {
      gpu.skyDomeGeo.dispose();
      gpu.skyDomeMat.dispose();
      gpu.starsGeo.dispose();
      gpu.starsMat.dispose();
      gpu.linesGeo.dispose();
      gpu.linesMat.dispose();
      gpu.gridGeo.dispose();
      gpu.gridMat.dispose();
      gpu.groundGeo.dispose();
      gpu.groundMat.dispose();
      gpu.ridgeGeo.dispose();
      gpu.ridgeMat.dispose();
      gpu.pedestalGeo.dispose();
      gpu.pedestalMat.dispose();
      gpu.dishGeo.dispose();
      gpu.dishMat.dispose();
      gpu.domeBaseGeo.dispose();
      gpu.domeCapGeo.dispose();
      gpu.domeMat.dispose();
      gpu.slitGeo.dispose();
      gpu.slitMat.dispose();
      gpu.laserGeo.dispose();
      gpu.laserMat.dispose();
      gpu.markerGeo.dispose();
      gpu.markerMat.dispose();
      gpu.auroraGeo.dispose();
      gpu.auroraMat.dispose();
    };
  }, [gpu]);

  useFrame((state, delta) => {
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    if (auroraMatRef.current?.uniforms?.uTime) {
      auroraMatRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    }
    if (keckDomeARef.current?.rotation && keckDomeBRef.current?.rotation) {
      const targetRot = targetZenith ? 0 : Math.sin(state.clock.elapsedTime * 0.15) * 0.35;
      keckDomeARef.current.rotation.y += (targetRot - keckDomeARef.current.rotation.y) * Math.min(1, dt * 2.0);
      keckDomeBRef.current.rotation.y += (-targetRot - keckDomeBRef.current.rotation.y) * Math.min(1, dt * 2.0);
    }
    if (svalbardDishRef.current?.rotation) {
      svalbardDishRef.current.rotation.x = targetZenith ? 0.05 : 0.45 + Math.sin(state.clock.elapsedTime * 0.2) * 0.12;
    }
  });

  return (
    <group name="earth-observatory-scene">
      <ambientLight intensity={0.48} color="#cbd5e1" />
      <directionalLight position={[14, 26, 12]} intensity={1.35} color="#fff7ed" />

      {/* Sky dome, visible stars (> 0° alt), constellations (> 0° alt), optional sky grid */}
      <mesh geometry={gpu.skyDomeGeo} material={gpu.skyDomeMat} raycast={NOOP_RAYCAST} />
      <points geometry={gpu.starsGeo} material={gpu.starsMat} raycast={NOOP_RAYCAST} />
      <lineSegments geometry={gpu.linesGeo} material={gpu.linesMat} raycast={NOOP_RAYCAST} />
      {(showSkyGrid || skyCoordGridMode !== 'off' || showPrecessionTrail) && (
        <lineSegments geometry={gpu.gridGeo} material={gpu.gridMat} raycast={NOOP_RAYCAST} />
      )}

      {/* Highlight rings ONLY for targets strictly above horizon (e.g. Galactic Center & Crux at Atacama) */}
      {skyBuffers.visibleMarkers.map((m) => (
        <mesh
          key={m.id}
          position={m.domePos}
          geometry={gpu.markerGeo}
          material={gpu.markerMat}
          raycast={NOOP_RAYCAST}
        />
      ))}

      {/* Terrain & Horizon Ridge */}
      <mesh position={[0, -0.1, 0]} geometry={gpu.groundGeo} material={gpu.groundMat} raycast={NOOP_RAYCAST} />
      <mesh position={[0, 0, 0]} geometry={gpu.ridgeGeo} material={gpu.ridgeMat} raycast={NOOP_RAYCAST} />

      {/* Compass markers */}
      {compassEntries.map((c) => (
        <sprite key={c.key} position={c.pos} scale={[5.6, 2.4, 1]} material={c.mat} raycast={NOOP_RAYCAST} />
      ))}

      {/* Site-specific Observatory Architecture */}
      {observatoryId === 'mauna_kea' && (
        <group name="mauna-kea-twin-domes">
          <group ref={keckDomeARef} position={[-6.5, 1.1, -3]}>
            <mesh geometry={gpu.domeBaseGeo} material={gpu.domeMat} raycast={NOOP_RAYCAST} />
            <mesh position={[0, 1.1, 0]} geometry={gpu.domeCapGeo} material={gpu.domeMat} raycast={NOOP_RAYCAST} />
            <mesh position={[0, 2.1, -1.2]} geometry={gpu.slitGeo} material={gpu.slitMat} raycast={NOOP_RAYCAST} />
            <mesh position={[0, 2.2, 0]} geometry={gpu.laserGeo} material={gpu.laserMat} raycast={NOOP_RAYCAST} />
          </group>
          <group ref={keckDomeBRef} position={[6.5, 1.1, -3]}>
            <mesh geometry={gpu.domeBaseGeo} material={gpu.domeMat} raycast={NOOP_RAYCAST} />
            <mesh position={[0, 1.1, 0]} geometry={gpu.domeCapGeo} material={gpu.domeMat} raycast={NOOP_RAYCAST} />
            <mesh position={[0, 2.1, -1.2]} geometry={gpu.slitGeo} material={gpu.slitMat} raycast={NOOP_RAYCAST} />
          </group>
        </group>
      )}

      {observatoryId === 'atacama_alma' && (
        <group name="atacama-alma-array">
          <instancedMesh
            ref={pedestalRef}
            args={[gpu.pedestalGeo, gpu.pedestalMat, DISH_COUNT]}
            frustumCulled={false}
            raycast={NOOP_RAYCAST}
          />
          <instancedMesh
            ref={dishesRef}
            args={[gpu.dishGeo, gpu.dishMat, DISH_COUNT]}
            frustumCulled={false}
            raycast={NOOP_RAYCAST}
          />
        </group>
      )}

      {observatoryId === 'svalbard' && (
        <group name="svalbard-polar-station">
          <mesh position={[-5.5, 1.1, -2]} geometry={gpu.domeBaseGeo} material={gpu.domeMat} raycast={NOOP_RAYCAST} />
          <mesh position={[-5.5, 2.2, -2]} geometry={gpu.domeCapGeo} material={gpu.domeMat} raycast={NOOP_RAYCAST} />
          <group position={[5.2, 0.7, -1]}>
            <mesh geometry={gpu.pedestalGeo} material={gpu.pedestalMat} raycast={NOOP_RAYCAST} />
            <group ref={svalbardDishRef} position={[0, 0.9, 0]}>
              <mesh scale={[2.1, 2.1, 2.1]} geometry={gpu.dishGeo} material={gpu.dishMat} raycast={NOOP_RAYCAST} />
            </group>
          </group>
          <mesh position={[0, 22, -46]} geometry={gpu.auroraGeo} raycast={NOOP_RAYCAST}>
            <primitive object={gpu.auroraMat} ref={auroraMatRef} attach="material" />
          </mesh>
        </group>
      )}
    </group>
  );
};

export default EarthObservatoryScene;
