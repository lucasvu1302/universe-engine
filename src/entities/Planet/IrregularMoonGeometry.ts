import * as THREE from 'three';

export const IRREGULAR_MOON_IDS = [
  'phobos',
  'deimos',
  'amalthea',
  'proteus',
  'mimas',
  'iapetus',
  'hyperion',
  'bennu',
] as const;

export type IrregularMoonId = (typeof IRREGULAR_MOON_IDS)[number];

const _geometryCache = new Map<string, THREE.BufferGeometry>();

export function isIrregularMoonId(bodyId: string): bodyId is IrregularMoonId {
  return (IRREGULAR_MOON_IDS as readonly string[]).includes(bodyId);
}

function hash3(x: number, y: number, z: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return s - Math.floor(s);
}

function smoothNoise3(x: number, y: number, z: number): number {
  const fx = Math.floor(x);
  const fy = Math.floor(y);
  const fz = Math.floor(z);
  const ux = x - fx;
  const uy = y - fy;
  const uz = z - fz;
  const sx = ux * ux * (3 - 2 * ux);
  const sy = uy * uy * (3 - 2 * uy);
  const sz = uz * uz * (3 - 2 * uz);

  const n000 = hash3(fx, fy, fz);
  const n100 = hash3(fx + 1, fy, fz);
  const n010 = hash3(fx, fy + 1, fz);
  const n110 = hash3(fx + 1, fy + 1, fz);
  const n001 = hash3(fx, fy, fz + 1);
  const n101 = hash3(fx + 1, fy, fz + 1);
  const n011 = hash3(fx, fy + 1, fz + 1);
  const n111 = hash3(fx + 1, fy + 1, fz + 1);

  const nx00 = n000 + (n100 - n000) * sx;
  const nx10 = n010 + (n110 - n010) * sx;
  const nx01 = n001 + (n101 - n001) * sx;
  const nx11 = n011 + (n111 - n011) * sx;

  const nxy0 = nx00 + (nx10 - nx00) * sy;
  const nxy1 = nx01 + (nx11 - nx01) * sy;

  return nxy0 + (nxy1 - nxy0) * sz;
}

function craterDepression(
  nx: number,
  ny: number,
  nz: number,
  cx: number,
  cy: number,
  cz: number,
  angularRadius: number,
  depth: number,
  rimHeight: number,
  centralPeak = 0
): number {
  const lenC = Math.hypot(cx, cy, cz) || 1;
  const dot = Math.min(1, Math.max(-1, (nx * cx + ny * cy + nz * cz) / lenC));
  const angle = Math.acos(dot);
  if (angle > angularRadius * 1.45) return 0;

  const u = angle / angularRadius;
  if (u <= 1.0) {
    const bowl = -depth * Math.cos(u * Math.PI * 0.5);
    const peak = centralPeak > 0 ? centralPeak * Math.exp(-u * u * 18.0) : 0;
    return bowl + peak;
  }
  const rimU = (u - 1.0) / 0.45;
  return rimHeight * Math.sin((1.0 - rimU) * Math.PI * 0.5);
}

function displaceIrregularVertex(
  id: IrregularMoonId,
  nx: number,
  ny: number,
  nz: number
): [number, number, number] {
  const n1 = smoothNoise3(nx * 2.6 + 1.3, ny * 2.6 - 0.7, nz * 2.6 + 2.1) - 0.5;
  const n2 = smoothNoise3(nx * 5.8 - 2.1, ny * 5.8 + 1.9, nz * 5.8 - 0.4) - 0.5;

  if (id === 'phobos') {
    // 27 x 22 x 18 km triaxial ratio normalized around mean radius
    const sx = 27 / 22;
    const sy = 18 / 22;
    const sz = 1.0;
    // Stickney crater (~9 km diameter) + tidal stress grooves
    const stickney = craterDepression(nx, ny, nz, 0.88, 0.14, 0.45, 0.42, 0.22, 0.06);
    const hall = craterDepression(nx, ny, nz, -0.35, -0.78, 0.52, 0.24, 0.09, 0.025);
    const grooveWave = -0.028 * Math.pow(Math.abs(Math.sin((ny * 12.5 + nz * 4.0) * Math.PI * 0.5)), 4);
    const radial = 1.0 + stickney + hall + grooveWave + n1 * 0.11 + n2 * 0.045;
    return [nx * sx * radial, ny * sy * radial, nz * sz * radial];
  }

  if (id === 'deimos') {
    // 15 x 12.2 x 11 km triaxial ratio, smoother dust-blanketed surface
    const sx = 15 / 12.2;
    const sy = 11 / 12.2;
    const sz = 1.0;
    const swift = craterDepression(nx, ny, nz, 0.55, 0.35, 0.75, 0.28, 0.1, 0.025);
    const voltaire = craterDepression(nx, ny, nz, -0.62, -0.25, 0.74, 0.26, 0.09, 0.02);
    const radial = 1.0 + swift + voltaire + n1 * 0.09 + n2 * 0.025;
    return [nx * sx * radial, ny * sy * radial, nz * sz * radial];
  }

  if (id === 'amalthea') {
    // 250 x 146 x 128 km elongated potato + Pan & Gaea craters
    const sx = 1.38;
    const sy = 0.74;
    const sz = 0.86;
    const pan = craterDepression(nx, ny, nz, 0.45, 0.65, 0.6, 0.38, 0.18, 0.05);
    const gaea = craterDepression(nx, ny, nz, -0.2, -0.88, 0.43, 0.42, 0.2, 0.05);
    const radial = 1.0 + pan + gaea + n1 * 0.14 + n2 * 0.06;
    return [nx * sx * radial, ny * sy * radial, nz * sz * radial];
  }

  if (id === 'proteus') {
    // Polyhedral faceted giant irregular moon + Pharos crater
    const facet = 1.0 - 0.11 * (Math.abs(nx * ny) + Math.abs(ny * nz) + Math.abs(nx * nz));
    const pharos = craterDepression(nx, ny, nz, 0.7, -0.35, 0.62, 0.4, 0.2, 0.055);
    const radial = facet + pharos + n1 * 0.12 + n2 * 0.05;
    return [nx * 1.06 * radial, ny * 0.94 * radial, nz * 1.01 * radial];
  }

  if (id === 'mimas') {
    // Nearly spherical body dominated by colossal Herschel crater with central peak
    const herschel = craterDepression(nx, ny, nz, 0.92, 0.12, 0.36, 0.38, 0.24, 0.065, 0.11);
    const arthur = craterDepression(nx, ny, nz, -0.65, -0.5, 0.56, 0.18, 0.06, 0.018);
    const radial = 1.0 + herschel + arthur + n2 * 0.025;
    return [nx * radial, ny * 0.975 * radial, nz * radial];
  }

  if (id === 'iapetus') {
    // Walnut-shaped oblate spheroid with prominent 20 km equatorial ridge
    const eqBand = Math.exp(-Math.pow(ny / 0.11, 2));
    const ridgeNoise = 0.72 + 0.28 * smoothNoise3(nx * 6.0, 0.5, nz * 6.0);
    const equatorialRidge = 0.19 * eqBand * ridgeNoise;
    const turgis = craterDepression(nx, ny, nz, -0.45, 0.3, 0.84, 0.35, 0.14, 0.035);
    const engelier = craterDepression(nx, ny, nz, 0.4, -0.6, 0.68, 0.3, 0.12, 0.03);
    const radial = 1.0 + equatorialRidge + turgis + engelier + n1 * 0.05;
    return [nx * 1.02 * radial, ny * 0.91 * radial, nz * 1.02 * radial];
  }

  if (id === 'hyperion') {
    // Deep honeycomb sponge craters + chaotic triaxial aspect
    const sponge =
      -0.18 * Math.pow(Math.abs(Math.sin(nx * 5.2 + ny * 3.1) * Math.cos(nz * 5.7 - nx * 2.3)), 0.75);
    const bondLassell = craterDepression(nx, ny, nz, 0.65, 0.45, 0.61, 0.42, 0.21, 0.06);
    const radial = 1.0 + sponge + bondLassell + n1 * 0.14 + n2 * 0.08;
    return [nx * 1.34 * radial, ny * 0.78 * radial, nz * 1.04 * radial];
  }

  // bennu: YORP spinning-top diamond with prominent equatorial bulge & boulder facets
  const absY = Math.abs(ny);
  const diamondProfile = 1.15 - 0.34 * Math.pow(absY, 0.85);
  const eqRidge = 0.08 * Math.exp(-Math.pow(ny / 0.14, 2));
  const boulder = n2 * 0.07 + n1 * 0.05;
  const radial = diamondProfile + eqRidge + boulder;
  return [nx * radial, ny * 0.92 * radial, nz * radial];
}

function buildIrregularMoonGeometry(id: IrregularMoonId, detail: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const [dx, dy, dz] = displaceIrregularVertex(id, x / len, y / len, z / len);
    pos.setXYZ(i, dx, dy, dz);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

/**
 * Returns a cached procedural displaced BufferGeometry for irregular moons / asteroids.
 */
export function getIrregularMoonGeometry(
  bodyId: string,
  detail = 4
): THREE.BufferGeometry {
  const safeDetail = Number.isFinite(detail) ? Math.min(5, Math.max(2, Math.trunc(detail))) : 4;
  const normalizedId: IrregularMoonId = isIrregularMoonId(bodyId) ? bodyId : 'phobos';
  const cacheKey = `${normalizedId}:${safeDetail}`;

  let cached = _geometryCache.get(cacheKey);
  if (!cached) {
    cached = buildIrregularMoonGeometry(normalizedId, safeDetail);
    _geometryCache.set(cacheKey, cached);
  }
  return cached;
}

/**
 * Measures maximum radial deviation from a uniform sphere relative to mean vertex radius.
 */
export function measureRadialDeviationRatio(geometry: THREE.BufferGeometry): number {
  const pos = geometry.getAttribute('position');
  if (!pos || pos.count === 0) return 0;

  let sumR = 0;
  let minR = Infinity;
  let maxR = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i));
    sumR += r;
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
  }
  const meanR = sumR / pos.count;
  if (meanR <= 1e-6) return 0;
  return (maxR - minR) / meanR;
}

/**
 * Disposes all cached irregular moon BufferGeometries to avoid GPU leaks.
 */
export function disposeIrregularMoonGeometries(): void {
  _geometryCache.forEach((geo) => {
    geo.dispose();
  });
  _geometryCache.clear();
}
