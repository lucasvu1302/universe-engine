import * as THREE from 'three';

export const SATURN_HEXAGON_SIDES = 6;

export interface SaturnHexagonSample {
  sideCount: number;
  thetaShifted: number;
  radiusNormalized: number;
  vertexProximity: number;
}

/**
 * Evaluates Saturn's 6-sided North Polar Hexagon standing Rossby wave at azimuth `thetaRad`.
 */
export function evaluateSaturnHexagon(
  thetaRad: number,
  timeSec: number = 0,
  rotationSpeed: number = 0.032
): SaturnHexagonSample {
  const safeTheta = Number.isFinite(thetaRad) ? thetaRad : 0;
  const safeTime = Number.isFinite(timeSec) ? timeSec : 0;
  const thetaShifted = safeTheta - safeTime * rotationSpeed;
  const wave6 = Math.cos(SATURN_HEXAGON_SIDES * thetaShifted);
  const wave12 = Math.cos(12 * thetaShifted);
  const radiusNormalized = 1.0 + 0.085 * wave6 + 0.015 * wave12;
  const vertexProximity = 0.5 + 0.5 * wave6;
  return {
    sideCount: SATURN_HEXAGON_SIDES,
    thetaShifted,
    radiusNormalized,
    vertexProximity,
  };
}

export interface AdamsArcSpec {
  name: 'Courage' | 'Liberté' | 'Égalité 1' | 'Égalité 2' | 'Fraternité';
  centerDeg: number;
  widthDeg: number;
  weight: number;
}

/**
 * Neptune's 5 discrete Adams ring arcs sculpted by Galatea's 42:43 corotation resonance,
 * concentrated within a <40° longitude span (248°..280°).
 */
export const ADAMS_RING_ARCS: ReadonlyArray<AdamsArcSpec> = [
  { name: 'Courage', centerDeg: 248, widthDeg: 2.0, weight: 0.72 },
  { name: 'Liberté', centerDeg: 256, widthDeg: 2.4, weight: 0.92 },
  { name: 'Égalité 1', centerDeg: 264, widthDeg: 2.0, weight: 0.86 },
  { name: 'Égalité 2', centerDeg: 269, widthDeg: 2.0, weight: 0.84 },
  { name: 'Fraternité', centerDeg: 280, widthDeg: 3.2, weight: 1.0 },
];

/**
 * Evaluates the relative azimuthal optical density along Neptune's Adams ring at `angleDeg`.
 */
export function evaluateAdamsArcsDistribution(angleDeg: number): number {
  const safeDeg = Number.isFinite(angleDeg) ? angleDeg : 0;
  let sum = 0.005; // tenuous background ring floor
  for (const arc of ADAMS_RING_ARCS) {
    let diff = ((safeDeg - arc.centerDeg + 540) % 360) - 180;
    if (diff < -180) diff += 360;
    sum += arc.weight * Math.exp(-Math.pow(diff / arc.widthDeg, 2));
  }
  return sum;
}

export type OuterWorldMapTier = 'standard' | 'high';

export interface OuterWorldMaps {
  id: string;
  albedoMap: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  emissiveMap?: THREE.DataTexture;
  specularMap?: THREE.DataTexture;
  targetAlbedo: number;
  metalness: number;
  baseRoughness: number;
}

const MAX_CACHE_ENTRIES = 36;
const _mapCache = new Map<string, OuterWorldMaps>();

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hash2(x: number, y: number, seed: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

function valueNoise2(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x: number, y: number, seed: number): number {
  return (
    0.52 * valueNoise2(x, y, seed) +
    0.27 * valueNoise2(x * 2.09, y * 2.09, seed + 13) +
    0.14 * valueNoise2(x * 4.27, y * 4.27, seed + 29) +
    0.07 * valueNoise2(x * 8.63, y * 8.63, seed + 53)
  );
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const d = edge1 - edge0;
  if (Math.abs(d) < 1e-6) return x >= edge1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / d));
  return t * t * (3 - 2 * t);
}

interface Voronoi2Result {
  edge: number;
  cellId: number;
  dist: number;
}

const _voronoiOut: Voronoi2Result = { edge: 0, cellId: 0, dist: 0 };

interface OuterCraterResult {
  relief: number;
  rimMask: number;
}

const _craterOutDefault: OuterCraterResult = { relief: 0, rimMask: 0 };
const _craterScratch1: OuterCraterResult = { relief: 0, rimMask: 0 };
const _craterScratch2: OuterCraterResult = { relief: 0, rimMask: 0 };

/**
 * Fast 2D Voronoi cell metric returning border proximity (f2 - f1) and cell hash id.
 * Reuses a module-level scratch object to avoid heap allocations inside the pixel generation loop.
 */
function voronoi2(x: number, y: number, seed: number): Voronoi2Result {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let f1 = 9.0;
  let f2 = 9.0;
  let bestId = 0;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx;
      const cy = iy + dy;
      const jx = cx + 0.15 + 0.7 * hash2(cx, cy, seed);
      const jy = cy + 0.15 + 0.7 * hash2(cx + 37, cy + 19, seed + 7);
      const vx = jx - x;
      const vy = jy - y;
      const d = vx * vx + vy * vy;
      if (d < f1) {
        f2 = f1;
        f1 = d;
        bestId = hash2(cx + 91, cy + 53, seed + 17);
      } else if (d < f2) {
        f2 = d;
      }
    }
  }

  const d1 = Math.sqrt(f1);
  const d2 = Math.sqrt(f2);
  _voronoiOut.edge = d2 - d1;
  _voronoiOut.cellId = bestId;
  _voronoiOut.dist = d1;
  return _voronoiOut;
}

function sampleOuterCrater(
  u: number,
  v: number,
  freq: number,
  seed: number,
  out: OuterCraterResult = _craterOutDefault
): OuterCraterResult {
  const px = u * freq;
  const py = v * freq * 0.5;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const exist = hash2(ix + 11, iy + 23, seed);
  if (exist < 0.42) {
    out.relief = 0;
    out.rimMask = 0;
    return out;
  }
  const cx = ix + 0.28 + 0.44 * hash2(ix, iy, seed + 3);
  const cy = iy + 0.28 + 0.44 * hash2(ix + 5, iy + 13, seed + 9);
  const rad = 0.12 + 0.10 * ((exist - 0.42) / 0.58);
  const dist = Math.hypot(px - cx, py - cy) / rad;
  if (dist >= 1.15) {
    out.relief = 0;
    out.rimMask = 0;
    return out;
  }
  const bowl = 1.0 - smoothstep(0.0, 0.78, dist);
  const rim = Math.exp(-Math.pow((dist - 0.85) / 0.11, 2));
  out.relief = -0.75 * bowl + 0.30 * rim;
  out.rimMask = rim;
  return out;
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function createDataTexture(
  data: Uint8Array,
  width: number,
  height: number,
  isColor: boolean
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function disposeMapEntry(entry: OuterWorldMaps): void {
  entry.albedoMap.dispose();
  entry.normalMap.dispose();
  entry.roughnessMap.dispose();
  entry.emissiveMap?.dispose();
  entry.specularMap?.dispose();
}

export function getOuterWorldMapCacheSize(): number {
  return _mapCache.size;
}

export function clearOuterWorldMapCache(): void {
  for (const entry of _mapCache.values()) {
    disposeMapEntry(entry);
  }
  _mapCache.clear();
}

/**
 * Generates and LRU-caches deterministic RGBA DataTexture PBR maps (albedo, normal, roughness,
 * and optional emissive/specular) for outer moons, dwarf planets, and featured asteroids.
 */
export function getOuterWorldMaps(
  rawId: string,
  tier: OuterWorldMapTier = 'standard'
): OuterWorldMaps {
  const safeRaw = typeof rawId === 'string' ? rawId.trim().toLowerCase() : '';
  const id = safeRaw.length > 0 ? safeRaw : 'unknown';
  const resolvedTier: OuterWorldMapTier = tier === 'high' ? 'high' : 'standard';
  const cacheKey = `${id}:${resolvedTier}`;
  const cached = _mapCache.get(cacheKey);
  if (cached) {
    // Refresh LRU order
    _mapCache.delete(cacheKey);
    _mapCache.set(cacheKey, cached);
    return cached;
  }

  const width = resolvedTier === 'high' ? 1024 : 256;
  const height = resolvedTier === 'high' ? 512 : 128;
  const pixelCount = width * height;
  const albedoBytes = new Uint8Array(pixelCount * 4);
  const heightField = new Float32Array(pixelCount);
  const roughBytes = new Uint8Array(pixelCount * 4);

  const needsEmissive = id === 'io' || id === 'mimas' || id === 'tethys' || id === 'dwarf_ceres';
  const needsSpecular = id === 'titan';
  const emissiveBytes = needsEmissive ? new Uint8Array(pixelCount * 4) : null;
  const specularBytes = needsSpecular ? new Uint8Array(pixelCount * 4) : null;

  const seed = hashString(id) % 997;

  let targetAlbedo = 0.55;
  let metalness = 0.04;
  let baseRoughness = 0.78;

  if (id === 'dwarf_eris') {
    targetAlbedo = 0.96;
    baseRoughness = 0.24;
  } else if (id === 'psyche') {
    targetAlbedo = 0.42;
    metalness = 0.78;
    baseRoughness = 0.34;
  } else if (id === 'bennu') {
    targetAlbedo = 0.08;
    baseRoughness = 0.94;
  } else if (id === 'umbriel') {
    targetAlbedo = 0.21;
    baseRoughness = 0.88;
  } else if (id === 'enceladus') {
    targetAlbedo = 0.88;
    baseRoughness = 0.28;
  }

  for (let py = 0; py < height; py++) {
    const v = (py + 0.5) / height; // 0 = top (+90 deg N) in canvas-like image space, 1 = bottom (-90 deg S)
    const lat = (0.5 - v) * Math.PI; // +PI/2 north .. -PI/2 south
    const latNorm = lat / (Math.PI * 0.5); // +1 north .. -1 south

    for (let px = 0; px < width; px++) {
      const u = (px + 0.5) / width;
      const lon = (u - 0.5) * Math.PI * 2;
      const idx = py * width + px;
      const p4 = idx * 4;

      const n1 = fbm2(u * 8, v * 4, seed);
      const n2 = fbm2(u * 18, v * 9, seed + 41);
      const n3 = valueNoise2(u * 38, v * 19, seed + 83);

      let r = 160;
      let g = 160;
      let b = 160;
      let h = n1 * 0.5 + n2 * 0.3 + n3 * 0.12;
      let rough = baseRoughness;
      let er = 0;
      let eg = 0;
      let eb = 0;
      let spec = 0;

      if (id === 'io') {
        // Multi-hued sulfur plains + Pele pyroclastic red ring + Loki Patera & Tvashtar calderas with lava cracks
        r = lerp(212, 248, n1 * 0.7 + n3 * 0.3);
        g = lerp(138, 224, n2);
        b = lerp(24, 78, n1 * 0.6);
        const peleDist = Math.hypot(u - 0.62, v - 0.58);
        if (peleDist < 0.145 && peleDist > 0.075) {
          const ringWeight = 1 - Math.abs(peleDist - 0.11) / 0.035;
          r = lerp(r, 204, ringWeight * 0.9);
          g = lerp(g, 58, ringWeight * 0.9);
          b = lerp(b, 30, ringWeight * 0.9);
        }
        const lokiDist = Math.hypot(u - 0.32, v - 0.44);
        const tvashtarDist = Math.hypot(u - 0.74, v - 0.28);
        const inLoki = lokiDist < 0.078;
        const inTvashtar = tvashtarDist < 0.055;
        if (inLoki || inTvashtar) {
          const crack = Math.abs(Math.sin((u * 85 + n2 * 4) * Math.PI) * Math.sin((v * 52 + n3 * 4) * Math.PI)) < 0.16;
          r = crack ? 255 : 28;
          g = crack ? 145 : 22;
          b = crack ? 36 : 18;
          er = crack ? 255 : 215;
          eg = crack ? 135 : 85;
          eb = crack ? 28 : 16;
          h -= 0.35;
        }
      } else if (id === 'europa') {
        // Bright water-ice + intersecting cycloid double-ridges + Conamara Chaos ice rafts
        const waveA = Math.abs(Math.sin((u * 9 + Math.cos(v * 7) * 0.55 + n1 * 0.8) * Math.PI));
        const waveB = Math.abs(Math.sin((u * 11 - Math.cos(v * 8) * 0.5 + n2 * 0.7) * Math.PI));
        const ridgeTrough = waveA < 0.055 || waveB < 0.05;
        const ridgeShoulder = (waveA >= 0.055 && waveA < 0.11) || (waveB >= 0.05 && waveB < 0.10);
        const chaosDist = Math.hypot((u - 0.62) * 1.3, v - 0.56);
        if (chaosDist < 0.15) {
          const raft = voronoi2(u * 26, v * 13, seed + 19);
          const isIceRaft = raft.edge > 0.14 && raft.cellId > 0.32;
          r = isIceRaft ? lerp(224, 246, n3) : lerp(142, 174, n2);
          g = isIceRaft ? lerp(228, 248, n3) : lerp(92, 118, n2);
          b = isIceRaft ? lerp(232, 250, n3) : lerp(72, 92, n2);
          h += isIceRaft ? 0.18 : -0.16;
          rough = isIceRaft ? 0.30 : 0.72;
        } else {
          r = ridgeTrough ? 162 : ridgeShoulder ? 242 : lerp(220, 245, n1);
          g = ridgeTrough ? 108 : ridgeShoulder ? 244 : lerp(224, 246, n1);
          b = ridgeTrough ? 82 : ridgeShoulder ? 248 : lerp(228, 248, n2);
          rough = ridgeTrough ? 0.68 : 0.30;
          if (ridgeTrough) h -= 0.18;
          else if (ridgeShoulder) h += 0.14;
        }
      } else if (id === 'ganymede') {
        // Dark Galileo Regio polygons + bright grooved tectonic sulci
        const regio = n1 < 0.44;
        const sulciGrooves = Math.sin((u * 34 + v * 20 + n1 * 3.0) * Math.PI) * 0.5 + 0.5;
        const c = sampleOuterCrater(u, v, 14, seed + 31);
        r = regio ? lerp(84, 118, n2) + c.rimMask * 32 : lerp(170, 218, sulciGrooves * 0.6 + n2 * 0.4);
        g = regio ? lerp(80, 112, n2) + c.rimMask * 32 : lerp(166, 212, sulciGrooves * 0.6 + n2 * 0.4);
        b = regio ? lerp(74, 106, n2) + c.rimMask * 30 : lerp(158, 202, sulciGrooves * 0.6 + n2 * 0.4);
        h += (regio ? -0.1 : 0.14 + sulciGrooves * 0.12) + c.relief * 0.25;
      } else if (id === 'callisto') {
        // Dark carbonaceous regolith + Valhalla & Asgard concentric multi-ring basins + bright ice craters
        const c = sampleOuterCrater(u, v, 18, seed + 47);
        r = lerp(68, 106, n1) + c.rimMask * 86;
        g = lerp(64, 98, n1) + c.rimMask * 88;
        b = lerp(60, 92, n1) + c.rimMask * 92;
        h += c.relief * 0.3;
        const dValhalla = Math.hypot((u - 0.42) * 1.4, v - 0.46);
        const valhallaRings = Math.pow(Math.max(0, Math.cos(dValhalla * 82)), 5) * (dValhalla < 0.28 ? 1 : 0);
        const dAsgard = Math.hypot((u - 0.72) * 1.35, v - 0.38);
        const asgardRings = Math.pow(Math.max(0, Math.cos(dAsgard * 70)), 5) * (dAsgard < 0.18 ? 1 : 0);
        const basinGlow = Math.max(dValhalla < 0.065 ? 0.85 : 0, valhallaRings * 0.78, asgardRings * 0.65);
        if (basinGlow > 0.05) {
          r = lerp(r, 218, basinGlow);
          g = lerp(g, 224, basinGlow);
          b = lerp(b, 230, basinGlow);
          h += 0.28 * basinGlow;
        }
      } else if (id === 'titan') {
        // Golden hydrocarbon haze + bright Xanadu / dark Shangri-La + fractal northern Kraken/Ligeia Mare specular lakes
        const xanadu = Math.hypot((u - 0.56) * 1.1, v - 0.52) < 0.16;
        const shangriLa = Math.hypot((u - 0.34) * 1.2, v - 0.50) < 0.18;
        r = xanadu ? 228 : shangriLa ? 124 : lerp(188, 226, n1);
        g = xanadu ? 182 : shangriLa ? 86 : lerp(132, 168, n1);
        b = xanadu ? 96 : shangriLa ? 38 : lerp(48, 78, n2);
        // Northern polar Kraken/Ligeia/Punga Mare fractal liquid methane lakes (v < 0.24)
        const krakenDist = Math.hypot((u - 0.48) * 1.45, v - 0.14) + (n2 - 0.5) * 0.055;
        const ligeiaDist = Math.hypot((u - 0.68) * 1.5, v - 0.12) + (n3 - 0.5) * 0.045;
        if (krakenDist < 0.115 || ligeiaDist < 0.085 || (v < 0.22 && n2 * 0.65 + n3 * 0.35 > 0.60)) {
          r = 34;
          g = 44;
          b = 58;
          rough = 0.06;
          spec = 245;
          h -= 0.25;
        }
      } else if (id === 'iapetus') {
        // Sharp V-shaped Cassini Regio Yin-Yang dichotomy (> 3.0 contrast) + 20 km equatorial ridge
        const vBoundary = 0.5 + 0.16 * Math.abs(latNorm);
        const edgeJitter = (n2 - 0.5) * 0.04;
        const isLeadingDark = u < vBoundary + edgeJitter;
        r = isLeadingDark ? lerp(26, 44, n1) : lerp(220, 248, n1);
        g = isLeadingDark ? lerp(22, 38, n1) : lerp(222, 248, n1);
        b = isLeadingDark ? lerp(20, 36, n1) : lerp(226, 250, n1);
        const ridge = Math.exp(-Math.pow(latNorm / 0.055, 2));
        h += ridge * 0.6;
      } else if (id === 'mimas' || id === 'tethys') {
        // Icy moon with Pac-Man thermal anomaly in emissiveMap + Herschel / Odysseus + Ithaca Chasma
        r = lerp(192, 228, n1);
        g = lerp(198, 232, n1);
        b = lerp(206, 238, n1);
        const craterDist = Math.hypot(u - 0.52, v - 0.48);
        if (craterDist < 0.14) {
          h -= 0.35 * (1 - craterDist / 0.14);
          r *= 0.84;
          g *= 0.84;
          b *= 0.84;
        }
        // Pac-Man thermal pattern (warm V-shaped wedge on leading side)
        const ang = Math.atan2(v - 0.5, u - 0.5);
        const inPacMan = Math.hypot(u - 0.5, v - 0.5) < 0.34 && Math.abs(ang) > 0.45;
        if (inPacMan) {
          er = 235;
          eg = 165;
          eb = 45;
        }
      } else if (id === 'miranda') {
        // Chevron coronae + Verona Rupes 20 km fault scarp
        const scarp = Math.abs(u - 0.58) < 0.03 && v > 0.3 && v < 0.72;
        const corona = Math.abs(Math.sin((u * 6 + v * 6) * Math.PI)) < 0.12 && n1 > 0.4;
        r = scarp ? 236 : corona ? 132 : lerp(175, 206, n1);
        g = scarp ? 240 : corona ? 142 : lerp(180, 212, n1);
        b = scarp ? 245 : corona ? 154 : lerp(188, 218, n1);
        if (scarp) h += 0.6;
      } else if (id === 'umbriel') {
        // Very dark carbonaceous crust + bright Wunda crater ring
        r = lerp(52, 78, n1);
        g = lerp(54, 80, n1);
        b = lerp(58, 86, n1);
        const wundaDist = Math.hypot(u - 0.44, v - 0.48);
        if (wundaDist < 0.08 && wundaDist > 0.04) {
          r = 228;
          g = 234;
          b = 242;
        }
      } else if (id === 'triton') {
        // Pink-tinted south polar nitrogen cap + cantaloupe dimpled terrain
        const cantaloupe = voronoi2(u * 26, v * 14, seed + 61);
        const dimple = smoothstep(0.05, 0.35, cantaloupe.dist);
        const southCap = v > 0.64;
        r = southCap ? lerp(218, 240, n1) : lerp(164, 204, dimple);
        g = southCap ? lerp(186, 208, n1) : lerp(152, 190, dimple);
        b = southCap ? lerp(196, 216, n1) : lerp(172, 208, dimple);
        h = dimple * 0.35 + n2 * 0.2;
      } else if (id === 'dwarf_pluto') {
        // Sputnik Planitia heart (Voronoi nitrogen convection cells) + dark red Cthulhu Macula
        const sputnik =
          Math.hypot((u - 0.52) * 1.25, v - 0.48) < 0.16 ||
          Math.hypot((u - 0.61) * 1.4, v - 0.44) < 0.12;
        const cthulhu = v > 0.46 && v < 0.66 && u > 0.14 && u < 0.44;
        if (sputnik) {
          const cell = voronoi2(u * 28, v * 16, seed + 101);
          const ridge = smoothstep(0.0, 0.14, cell.edge);
          r = lerp(214, 248, ridge);
          g = lerp(204, 240, ridge);
          b = lerp(190, 228, ridge);
          rough = lerp(0.38, 0.24, ridge);
          h += (ridge - 0.5) * 0.18;
        } else if (cthulhu) {
          r = lerp(70, 106, n1);
          g = lerp(32, 50, n1);
          b = lerp(26, 40, n1);
          rough = 0.88;
        } else {
          r = lerp(168, 206, n1);
          g = lerp(142, 178, n1);
          b = lerp(124, 156, n1);
        }
      } else if (id === 'charon') {
        // Grey icy crust + Serenity Chasma + dark reddish Mordor Macula polar cap
        const mordor = v < 0.24;
        const serenity = Math.abs(v - 0.52) < 0.035;
        r = mordor ? lerp(118, 148, n1) : serenity ? 92 : lerp(138, 176, n1);
        g = mordor ? lerp(64, 84, n1) : serenity ? 98 : lerp(142, 180, n1);
        b = mordor ? lerp(52, 68, n1) : serenity ? 108 : lerp(148, 186, n1);
        if (serenity) h -= 0.4;
      } else if (id === 'dwarf_ceres') {
        // Dark carbonaceous clay + Occator bright salt faculae (> 240) + Ahuna Mons dome
        const c = sampleOuterCrater(u, v, 16, seed + 71);
        r = lerp(76, 112, n1) + c.rimMask * 24;
        g = lerp(78, 114, n1) + c.rimMask * 24;
        b = lerp(82, 118, n1) + c.rimMask * 26;
        h += c.relief * 0.28;
        const occator = Math.hypot(u - 0.46, v - 0.42);
        if (occator < 0.055) {
          r = 250;
          g = 252;
          b = 255;
          er = 215;
          eg = 230;
          eb = 245;
          rough = 0.32;
        }
        const ahuna = Math.hypot(u - 0.68, v - 0.56);
        if (ahuna < 0.045) h += 0.55;
      } else if (id === 'dwarf_haumea') {
        // Crystalline water ice + dark reddish impact spot
        const redSpot = Math.hypot(u - 0.42, v - 0.50) < 0.11;
        r = redSpot ? 178 : lerp(224, 245, n1);
        g = redSpot ? 96 : lerp(230, 248, n1);
        b = redSpot ? 84 : lerp(238, 252, n1);
        rough = redSpot ? 0.58 : 0.26;
      } else if (id === 'dwarf_eris') {
        // 0.96 ultra-bright methane frost albedo (meanLuma > 215)
        r = lerp(236, 253, n1);
        g = lerp(238, 254, n1);
        b = lerp(242, 255, n1);
        rough = 0.22;
      } else if (id === 'vesta') {
        // Basalt crust + Rheasilvia south polar impact basin + Divalia Fossae equatorial troughs
        const southBasin = v > 0.72;
        const fossae = Math.abs(v - 0.52) < 0.03;
        r = southBasin ? lerp(158, 192, n1) : fossae ? 105 : lerp(128, 166, n1);
        g = southBasin ? lerp(152, 186, n1) : fossae ? 102 : lerp(124, 160, n1);
        b = southBasin ? lerp(146, 178, n1) : fossae ? 98 : lerp(118, 152, n1);
        if (southBasin) h -= 0.45;
      } else if (id === 'psyche') {
        // Exposed metallic Fe-Ni core remnant (metalness 0.78) with cratered metallic relief
        const c1 = sampleOuterCrater(u, v, 10, seed + 109, _craterScratch1);
        const c2 = sampleOuterCrater(u, v, 22, seed + 131, _craterScratch2);
        const craterRelief = c1.relief * 0.65 + c2.relief * 0.35;
        const rimBoost = (c1.rimMask + c2.rimMask) * 28;
        r = lerp(144, 198, n1) + rimBoost;
        g = lerp(150, 204, n1) + rimBoost;
        b = lerp(160, 214, n1) + rimBoost;
        h += craterRelief * 0.45;
        rough = Math.max(0.18, Math.min(0.62, lerp(0.24, 0.46, n2) - craterRelief * 0.16));
      } else if (id === 'bennu') {
        // Dark carbonaceous rubble-pile boulders
        r = lerp(36, 62, n2);
        g = lerp(36, 60, n2);
        b = lerp(38, 64, n2);
        h = n2 * 0.75;
        rough = 0.94;
      } else {
        // Makemake, Quaoar, Sedna, Ariel, Titania, Oberon, Enceladus, Dione, Rhea, Pallas
        const isRedTno = id === 'dwarf_makemake' || id === 'dwarf_quaoar' || id === 'dwarf_sedna';
        r = isRedTno ? lerp(168, 212, n1) : lerp(176, 224, n1);
        g = isRedTno ? lerp(94, 134, n1) : lerp(180, 228, n1);
        b = isRedTno ? lerp(72, 104, n1) : lerp(188, 234, n1);
      }

      albedoBytes[p4] = clampByte(r);
      albedoBytes[p4 + 1] = clampByte(g);
      albedoBytes[p4 + 2] = clampByte(b);
      albedoBytes[p4 + 3] = 255;

      heightField[idx] = h;

      const roughByte = clampByte(rough * 255);
      roughBytes[p4] = roughByte;
      roughBytes[p4 + 1] = roughByte;
      roughBytes[p4 + 2] = roughByte;
      roughBytes[p4 + 3] = 255;

      if (emissiveBytes) {
        emissiveBytes[p4] = clampByte(er);
        emissiveBytes[p4 + 1] = clampByte(eg);
        emissiveBytes[p4 + 2] = clampByte(eb);
        emissiveBytes[p4 + 3] = 255;
      }
      if (specularBytes) {
        const sb = clampByte(spec);
        specularBytes[p4] = sb;
        specularBytes[p4 + 1] = sb;
        specularBytes[p4 + 2] = sb;
        specularBytes[p4 + 3] = 255;
      }

      // Suppress unused warning on lon
      void lon;
    }
  }

  // Compute tangent-space normalMap via central finite differences on heightField
  const normalBytes = new Uint8Array(pixelCount * 4);
  const strength = resolvedTier === 'high' ? 4.8 : 3.2;
  for (let py = 0; py < height; py++) {
    const pyUp = Math.max(0, py - 1);
    const pyDown = Math.min(height - 1, py + 1);
    for (let px = 0; px < width; px++) {
      const pxLeft = (px - 1 + width) % width;
      const pxRight = (px + 1) % width;
      const dx = (heightField[py * width + pxRight] - heightField[py * width + pxLeft]) * strength;
      const dy = (heightField[pyDown * width + px] - heightField[pyUp * width + px]) * strength;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = invLen;
      const p4 = (py * width + px) * 4;
      normalBytes[p4] = clampByte((nx * 0.5 + 0.5) * 255);
      normalBytes[p4 + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      normalBytes[p4 + 2] = clampByte((nz * 0.5 + 0.5) * 255);
      normalBytes[p4 + 3] = 255;
    }
  }

  const entry: OuterWorldMaps = {
    id,
    albedoMap: createDataTexture(albedoBytes, width, height, true),
    normalMap: createDataTexture(normalBytes, width, height, false),
    roughnessMap: createDataTexture(roughBytes, width, height, false),
    emissiveMap: emissiveBytes ? createDataTexture(emissiveBytes, width, height, true) : undefined,
    specularMap: specularBytes ? createDataTexture(specularBytes, width, height, false) : undefined,
    targetAlbedo,
    metalness,
    baseRoughness,
  };

  if (_mapCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = _mapCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldest = _mapCache.get(oldestKey);
      if (oldest) disposeMapEntry(oldest);
      _mapCache.delete(oldestKey);
    }
  }
  _mapCache.set(cacheKey, entry);
  return entry;
}
