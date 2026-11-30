import * as THREE from 'three';

export type RockyPlanetMapId = 'mercury' | 'venus' | 'moon' | 'mars';

export interface ProceduralPlanetMapSet {
  id: RockyPlanetMapId;
  texWidth: number;
  texHeight: number;
  albedo: THREE.DataTexture;
  normal: THREE.DataTexture;
  roughness: THREE.DataTexture;
  height: THREE.DataTexture;
  thermal: THREE.DataTexture;
}

export type RockyPlanetMapEntry = ProceduralPlanetMapSet;

export interface RockyFieldSample {
  heightKm: number;
  normalizedHeight: number;
  albedoRgb: [number, number, number];
  roughness: number;
  thermal: number;
  bouguerMgal: number;
  crustIce: number;
}

export interface ProceduralPlanetMapsCacheStats {
  size: number;
  maxEntries: number;
  hits: number;
  misses: number;
  keys: string[];
}

const MAX_CACHE_ENTRIES = 8;
const mapCache = new Map<string, RockyPlanetMapEntry>();
let cacheHits = 0;
let cacheMisses = 0;

const DEG2RAD = Math.PI / 180;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const denom = edge1 - edge0;
  if (Math.abs(denom) < 1e-6) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / denom);
  return t * t * (3 - 2 * t);
}

/**
 * Great-circle angular distance (in degrees) on a unit sphere between two (lat, lon) pairs.
 */
function sphericalDistDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const p1 = lat1 * DEG2RAD;
  const p2 = lat2 * DEG2RAD;
  const dl = (lon2 - lon1) * DEG2RAD;
  const cosD = clamp(
    Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl),
    -1,
    1
  );
  return Math.acos(cosD) / DEG2RAD;
}

function hash3(x: number, y: number, z: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise3D(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = mix(n000, n100, ux);
  const nx10 = mix(n010, n110, ux);
  const nx01 = mix(n001, n101, ux);
  const nx11 = mix(n011, n111, ux);

  return mix(mix(nx00, nx10, uy), mix(nx01, nx11, uy), uz);
}

function fbm3D(x: number, y: number, z: number): number {
  let sum = 0;
  let amp = 0.52;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    sum += amp * valueNoise3D(x * freq, y * freq, z * freq);
    freq *= 2.09;
    amp *= 0.48;
  }
  return sum;
}

function ridged3D(x: number, y: number, z: number): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < 3; i++) {
    const n = 1.0 - Math.abs(valueNoise3D(x * freq, y * freq, z * freq) * 2.0 - 1.0);
    sum += amp * n * n;
    freq *= 2.13;
    amp *= 0.48;
  }
  return sum;
}

/**
 * Seam-free 3D crater octave: each integer cell places a crater whose outer ejecta
 * stays strictly inside [0, 1]^3 so only 1 cell lookup is needed per octave.
 */
function sampleCraterOctave3D(
  ux: number,
  uy: number,
  uz: number,
  freq: number,
  seedOffset: number
): { relief: number; ejecta: number } {
  const px = ux * freq + seedOffset;
  const py = uy * freq + seedOffset * 0.71;
  const pz = uz * freq + seedOffset * 1.37;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const iz = Math.floor(pz);

  const h1 = hash3(ix, iy, iz);
  const h2 = hash3(ix + 17.3, iy + 5.1, iz + 9.7);
  const h3 = hash3(ix + 31.7, iy + 23.9, iz + 13.1);
  const h4 = hash3(ix + 47.1, iy + 41.3, iz + 29.5);

  if (h4 < 0.34) {
    return { relief: 0, ejecta: 0 };
  }

  const cx = ix + 0.26 + 0.48 * h1;
  const cy = iy + 0.26 + 0.48 * h2;
  const cz = iz + 0.26 + 0.48 * h3;
  const rad = 0.11 + 0.10 * ((h4 - 0.34) / 0.66);

  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  const distSq = dx * dx + dy * dy + dz * dz;
  const maxR = rad * 1.18;
  if (distSq >= maxR * maxR) {
    return { relief: 0, ejecta: 0 };
  }

  const d = Math.sqrt(distSq) / rad;
  const bowl = 1.0 - smoothstep(0.0, 0.78, d);
  const rim = Math.exp(-Math.pow((d - 0.84) / 0.11, 2));
  const ejecta = Math.max(0, 1.0 - smoothstep(0.75, 1.18, d)) * rim;
  return {
    relief: -0.95 * bowl + 0.36 * rim,
    ejecta,
  };
}

function sampleMultiOctaveCraters3D(
  ux: number,
  uy: number,
  uz: number,
  seed: number
): { relief: number; ejecta: number } {
  const c1 = sampleCraterOctave3D(ux, uy, uz, 4.5, seed + 3.1);
  const c2 = sampleCraterOctave3D(ux, uy, uz, 10.5, seed + 19.7);
  const c3 = sampleCraterOctave3D(ux, uy, uz, 23.0, seed + 43.3);
  return {
    relief: c1.relief * 0.65 + c2.relief * 0.35 + c3.relief * 0.18,
    ejecta: clamp01(c1.ejecta * 0.7 + c2.ejecta * 0.45 + c3.ejecta * 0.25),
  };
}

function latLonToUnit(latDeg: number, lonDeg: number): [number, number, number] {
  const phi = latDeg * DEG2RAD;
  const lam = lonDeg * DEG2RAD;
  const cosP = Math.cos(phi);
  return [cosP * Math.cos(lam), Math.sin(phi), cosP * Math.sin(lam)];
}

/**
 * Evaluates geological elevation, albedo, roughness, thermal, Bouguer gravity, and subsurface ice
 * at an arbitrary (latDeg, lonDeg) for mercury, venus, moon, or mars.
 */
export function sampleRockyPlanetField(
  id: RockyPlanetMapId,
  latDeg: number,
  lonDeg: number
): RockyFieldSample {
  const [ux, uy, uz] = latLonToUnit(latDeg, lonDeg);
  const macro = fbm3D(ux * 3.1, uy * 3.1, uz * 3.1);
  const micro = fbm3D(ux * 11.3 + 7.2, uy * 11.3 + 1.9, uz * 11.3 + 4.4);

  let heightKm = (macro - 0.5) * 4.0 + (micro - 0.5) * 1.2;
  let r = 0.5;
  let g = 0.5;
  let b = 0.5;
  let roughness = 0.86;
  let thermal = 0.15;
  let bouguerMgal = (macro - 0.5) * 120;
  let crustIce = 0.05;

  if (id === 'mercury') {
    // Base heavily cratered silicate-graphite crust with multi-octave crater bowls & rims
    const craters = sampleMultiOctaveCraters3D(ux, uy, uz, 11.0);
    heightKm += craters.relief * 2.1;
    r = 0.44 + (macro - 0.5) * 0.14 + (micro - 0.5) * 0.08 + craters.ejecta * 0.12;
    g = 0.42 + (macro - 0.5) * 0.13 + (micro - 0.5) * 0.07 + craters.ejecta * 0.12;
    b = 0.40 + (macro - 0.5) * 0.12 + (micro - 0.5) * 0.07 + craters.ejecta * 0.13;

    // Caloris Basin (30.5°N, -170.2°E, ~1550 km => ~18° radius)
    const dCaloris = sphericalDistDeg(latDeg, lonDeg, 30.5, -170.2);
    if (dCaloris < 22) {
      const basin = 1 - smoothstep(10, 18, dCaloris);
      const rim = Math.exp(-Math.pow((dCaloris - 18.5) / 2.0, 2));
      const innerRing = Math.exp(-Math.pow((dCaloris - 11.0) / 1.2, 2));
      heightKm += -3.8 * basin + 2.4 * rim + 0.9 * innerRing;
      bouguerMgal += 140 * basin;
      r = mix(r, 0.56, basin * 0.55);
      g = mix(g, 0.51, basin * 0.55);
      b = mix(b, 0.46, basin * 0.55);
    }

    // Weird Terrain (antipodal seismic focus -30.5°S, 9.8°E)
    const dWeird = sphericalDistDeg(latDeg, lonDeg, -30.5, 9.8);
    if (dWeird < 18) {
      const w = 1 - smoothstep(4, 18, dWeird);
      heightKm += w * ((micro - 0.4) * 3.8 + 0.9);
      roughness = clamp01(roughness + 0.1 * w);
    }

    // Core contraction thrust scarps: Beagle Rupes (-2°, 100.9°) & Enterprise Rupes (-36°, 76.5°)
    const dBeagle = sphericalDistDeg(latDeg, lonDeg, -2.0, 100.9);
    const dEnterprise = sphericalDistDeg(latDeg, lonDeg, -36.0, 76.5);
    const scarp =
      Math.exp(-Math.pow(dBeagle / 4.2, 2)) + Math.exp(-Math.pow(dEnterprise / 4.8, 2));
    heightKm += scarp * 2.6;

    // Polar permanently shadowed crater water ice (|lat| > 82°)
    const polarShadow = smoothstep(81.5, 88.5, Math.abs(latDeg));
    if (polarShadow > 0.01) {
      crustIce = clamp01(0.15 + polarShadow * 0.82);
      r = mix(r, 0.88, polarShadow * 0.65);
      g = mix(g, 0.92, polarShadow * 0.65);
      b = mix(b, 0.97, polarShadow * 0.65);
      thermal = 0.02;
    } else {
      thermal = clamp01(0.32 + 0.45 * Math.cos(latDeg * DEG2RAD));
    }
  } else if (id === 'venus') {
    // Magellan radar-backscatter terrain + crisp tessera ridges + lowland volcanic plains
    const tessera = ridged3D(ux * 9.5 + 3.1, uy * 9.5 + 7.4, uz * 9.5 + 1.8);
    const tesseraFine = ridged3D(ux * 22.0 + 1.4, uy * 22.0 + 5.9, uz * 22.0 + 9.2);
    heightKm = (macro - 0.5) * 2.8 + (micro - 0.5) * 0.65 + (tessera - 0.4) * 0.9;
    r = 0.58 + (macro - 0.5) * 0.14 + (tesseraFine - 0.4) * 0.06;
    g = 0.44 + (macro - 0.5) * 0.12 + (tesseraFine - 0.4) * 0.05;
    b = 0.24 + (macro - 0.5) * 0.08 + (tesseraFine - 0.4) * 0.03;

    // Maxwell Montes (65.2°N, 3.3°E, +11 km) & Ishtar Terra (70°N, 27°E)
    const dMaxwell = sphericalDistDeg(latDeg, lonDeg, 65.2, 3.3);
    const dIshtar = sphericalDistDeg(latDeg, lonDeg, 70.0, 27.0);
    const maxwellPeak = 11.4 * Math.exp(-Math.pow(dMaxwell / 7.5, 2));
    const ishtarPlateau = 4.2 * (1 - smoothstep(10, 24, dIshtar));
    const maxwellTessera = (1 - smoothstep(5, 20, dMaxwell)) * (tesseraFine * 1.4);
    heightKm += maxwellPeak + ishtarPlateau + maxwellTessera;

    // Aphrodite Terra (-5.8°S, 104.8°E) tessera highland ridges
    const dAphrodite = sphericalDistDeg(latDeg, lonDeg, -5.8, 104.8);
    const aphroditeMask = Math.exp(-Math.pow(dAphrodite / 18.0, 2));
    heightKm += aphroditeMask * (3.8 + tessera * 1.6);

    // Maat Mons (0.5°N, -165.4°E, +8 km volcanic thermal hotspot)
    const dMaat = sphericalDistDeg(latDeg, lonDeg, 0.5, -165.4);
    const maatPeak = 8.0 * Math.exp(-Math.pow(dMaat / 5.5, 2));
    heightKm += maatPeak;

    // Alpha Regio Pancake Domes & tessera (-25.5°S, 0.3°E)
    const dAlpha = sphericalDistDeg(latDeg, lonDeg, -25.5, 0.3);
    const alphaMask = 1 - smoothstep(3.5, 7.5, dAlpha);
    const domeRing = 1.9 * (1 - smoothstep(3.5, 5.5, dAlpha)) + alphaMask * tesseraFine * 1.2;
    heightKm += domeRing;

    // High-elevation PbS/Bi2S3 metallic frost (> 2.6 km)
    const pbsFrost = smoothstep(2.6, 8.5, heightKm);
    r = mix(r, 0.86, pbsFrost * 0.72);
    g = mix(g, 0.87, pbsFrost * 0.72);
    b = mix(b, 0.90, pbsFrost * 0.72);
    roughness = clamp01(0.82 - pbsFrost * 0.48);

    // 1.0 um NIR thermal glow: hot basaltic lowlands glow brightest, Maat Mons has volcanic hotspot
    const lowlandTemp = clamp01(1.0 - (heightKm + 2.0) / 14.0);
    const maatHotspot = Math.exp(-Math.pow(dMaat / 4.2, 2)) * 0.45;
    thermal = clamp01(0.32 + lowlandTemp * 0.58 + maatHotspot);
    bouguerMgal = heightKm * 22 + (macro - 0.5) * 60;
    crustIce = 0.0;
  } else if (id === 'moon') {
    // Nearside (-90..+90 lon) vs Farside highlands dichotomy + multi-octave crater bowls/rims
    const isNearside = smoothstep(105, 65, Math.abs(lonDeg));
    const craters = sampleMultiOctaveCraters3D(ux, uy, uz, 27.0);
    heightKm = 1.8 * (1 - isNearside) + (macro - 0.5) * 3.0 + (micro - 0.5) * 1.1 + craters.relief * 2.2;
    // Bright anorthositic highlands
    r = 0.64 + (macro - 0.5) * 0.12 + craters.ejecta * 0.10;
    g = 0.64 + (macro - 0.5) * 0.12 + craters.ejecta * 0.10;
    b = 0.63 + (macro - 0.5) * 0.11 + craters.ejecta * 0.11;

    // Nearside Maria + Mascons: Procellarum, Imbrium, Tranquillitatis, Serenitatis
    const mariaCenters: Array<[number, number, number, number]> = [
      [18.4, -57.4, 28, -2.6], // Oceanus Procellarum
      [32.8, -15.6, 16, -3.1], // Mare Imbrium
      [8.5, 31.4, 15, -2.2],   // Mare Tranquillitatis
      [28.0, 17.5, 13, -2.8],  // Mare Serenitatis
      [17.0, 59.1, 9, -3.0],   // Mare Crisium
    ];
    let mareMask = 0;
    for (const [mLat, mLon, mRad, mDepth] of mariaCenters) {
      const d = sphericalDistDeg(latDeg, lonDeg, mLat, mLon);
      const m = 1 - smoothstep(mRad * 0.55, mRad, d);
      if (m > 0.01) {
        mareMask = Math.max(mareMask, m);
        heightKm += m * mDepth;
        bouguerMgal += m * 240; // Mascons!
      }
    }
    // Basalt maria darker albedo
    r = mix(r, 0.25, mareMask * 0.85);
    g = mix(g, 0.26, mareMask * 0.85);
    b = mix(b, 0.29, mareMask * 0.85);
    roughness = clamp01(0.92 - mareMask * 0.12);

    // Bright ray craters: Tycho (-43.3°, -11.2°) & Copernicus (9.6°, -20.1°)
    const dTycho = sphericalDistDeg(latDeg, lonDeg, -43.3, -11.2);
    const dCop = sphericalDistDeg(latDeg, lonDeg, 9.6, -20.1);
    const tychoAz = Math.atan2(latDeg + 43.3, (lonDeg + 11.2) * 0.728);
    const copAz = Math.atan2(latDeg - 9.6, (lonDeg + 20.1) * 0.986);
    const tychoSpokes =
      Math.pow(0.5 + 0.5 * Math.cos(tychoAz * 9.0 + micro * 1.4), 3) * 0.65 +
      Math.pow(0.5 + 0.5 * Math.sin(tychoAz * 17.0 - macro * 1.8), 4) * 0.35;
    const copSpokes =
      Math.pow(0.5 + 0.5 * Math.cos(copAz * 11.0 + micro * 1.2), 3) * 0.65 +
      Math.pow(0.5 + 0.5 * Math.sin(copAz * 19.0 + macro * 1.4), 4) * 0.35;
    const tychoCore = 1 - smoothstep(0.5, 3.2, dTycho);
    const copCore = 1 - smoothstep(0.5, 2.8, dCop);
    const tychoRays = Math.max(tychoCore, (1 - smoothstep(2.0, 26.0, dTycho)) * (0.22 + 0.78 * tychoSpokes));
    const copRays = Math.max(copCore, (1 - smoothstep(2.0, 19.0, dCop)) * (0.20 + 0.80 * copSpokes));
    heightKm += -1.8 * (1 - smoothstep(0.0, 1.8, dTycho)) + 0.9 * Math.exp(-Math.pow((dTycho - 2.0) / 0.6, 2));
    heightKm += -1.5 * (1 - smoothstep(0.0, 1.6, dCop)) + 0.8 * Math.exp(-Math.pow((dCop - 1.8) / 0.55, 2));
    const ejecta = clamp01(Math.max(tychoRays, copRays));
    r = mix(r, 0.93, ejecta * 0.78);
    g = mix(g, 0.93, ejecta * 0.78);
    b = mix(b, 0.95, ejecta * 0.78);

    // South Pole-Aitken (SPA) Basin (-53.0°S, -169.0°E, 2500 km => ~41° radius, -8 km)
    const dSpa = sphericalDistDeg(latDeg, lonDeg, -53.0, -169.0);
    if (dSpa < 44) {
      const spa = 1 - smoothstep(14, 42, dSpa);
      heightKm -= spa * 8.2;
      r = mix(r, 0.38, spa * 0.45);
      g = mix(g, 0.37, spa * 0.45);
      b = mix(b, 0.38, spa * 0.45);
    }

    crustIce = clamp01(smoothstep(84, 89.5, Math.abs(latDeg)) * 0.78);
    thermal = clamp01(0.18 + 0.35 * Math.cos(latDeg * DEG2RAD));
  } else {
    // MARS: MOLA North-South dichotomy + Tharsis / Olympus Mons / Marineris / Hellas / Argyre / Syrtis / Jezero
    const dichotomy = smoothstep(20, 52, latDeg);
    const craters = sampleMultiOctaveCraters3D(ux, uy, uz, 47.0);
    // Southern highlands are more heavily cratered than northern Vastitas Borealis lowlands
    const craterWeight = mix(1.4, 0.4, dichotomy);
    heightKm =
      mix(1.6, -4.4, dichotomy) +
      (macro - 0.5) * 2.2 +
      (micro - 0.5) * 0.75 +
      craters.relief * craterWeight;

    // Rusty iron-oxide basaltic ochre
    r = 0.72 + (macro - 0.5) * 0.14;
    g = 0.36 + (macro - 0.5) * 0.10;
    b = 0.21 + (macro - 0.5) * 0.08;

    // Olympus Mons (18.65°N, -133.8°E, +21.9 km) with steep basal scarp & caldera rim
    const dOlympus = sphericalDistDeg(latDeg, lonDeg, 18.65, -133.8);
    const olympusShield = 22.8 * Math.exp(-Math.pow(dOlympus / 4.8, 2));
    const olympusBasalScarp = 2.6 * (1 - smoothstep(3.9, 4.6, dOlympus));
    const olympusCalderaRing = 1.1 * Math.exp(-Math.pow((dOlympus - 0.85) / 0.25, 2));
    const olympusCalderaPit = -2.2 * Math.exp(-Math.pow((dOlympus - 0.45) / 0.28, 2));
    heightKm += olympusShield + olympusBasalScarp + olympusCalderaRing + olympusCalderaPit;

    // Tharsis Montes: Ascraeus, Pavonis, Arsia + Tharsis bulge
    const dTharsis = sphericalDistDeg(latDeg, lonDeg, 1.5, -112.9);
    heightKm += 7.5 * Math.exp(-Math.pow(dTharsis / 22.0, 2));
    for (const [tLat, tLon] of [
      [11.9, -104.1],
      [1.5, -112.9],
      [-8.3, -120.1],
    ] as const) {
      const dt = sphericalDistDeg(latDeg, lonDeg, tLat, tLon);
      heightKm += 11.2 * Math.exp(-Math.pow(dt / 3.4, 2));
    }

    // Valles Marineris (-13.9°S, lon -95°..-40°, 4000 km canyon with stepped cliff walls down to -7.8 km)
    const inMarinerisLon = smoothstep(-98, -88, lonDeg) * (1 - smoothstep(-44, -34, lonDeg));
    const dLatMarineris = Math.abs(latDeg + 13.9 + Math.sin(lonDeg * 0.22) * 0.45);
    const canyonOuterStep = 1 - smoothstep(1.8, 3.2, dLatMarineris);
    const canyonInnerTrench = 1 - smoothstep(0.6, 1.35, dLatMarineris);
    const canyonRimUplift = Math.exp(-Math.pow((dLatMarineris - 3.6) / 0.7, 2)) * 1.4;
    heightKm += inMarinerisLon * (canyonRimUplift - 3.6 * canyonOuterStep - 4.4 * canyonInnerTrench);

    // Hellas Planitia (-42.4°S, 70.5°E, -7.2 km) & Argyre (-49.7°S, -44.0°E, -5.2 km)
    const dHellas = sphericalDistDeg(latDeg, lonDeg, -42.4, 70.5);
    const dArgyre = sphericalDistDeg(latDeg, lonDeg, -49.7, -44.0);
    heightKm -= 8.4 * (1 - smoothstep(7, 17, dHellas));
    heightKm -= 6.0 * (1 - smoothstep(4, 11, dArgyre));

    // Syrtis Major (8.4°N, 69.5°E, dark volcanic shield)
    const dSyrtis = sphericalDistDeg(latDeg, lonDeg, 8.4, 69.5);
    const syrtis = 1 - smoothstep(5, 13, dSyrtis);
    r = mix(r, 0.34, syrtis * 0.72);
    g = mix(g, 0.25, syrtis * 0.72);
    b = mix(b, 0.20, syrtis * 0.72);

    // Jezero Crater (18.38°N, 77.58°E) pale lacustrine delta clay
    const dJezero = sphericalDistDeg(latDeg, lonDeg, 18.38, 77.58);
    const jezero = Math.exp(-Math.pow(dJezero / 2.2, 2));
    heightKm -= jezero * 1.4;
    r = mix(r, 0.79, jezero * 0.45);
    g = mix(g, 0.54, jezero * 0.45);
    b = mix(b, 0.34, jezero * 0.45);

    // Subsurface permafrost / polar ice & mid-latitude glaciers
    const polarIce = smoothstep(66, 86, Math.abs(latDeg));
    crustIce = clamp01(0.08 + polarIce * 0.88 + dichotomy * 0.28);
    bouguerMgal = (heightKm > 8 ? heightKm * 18 : heightKm * 10) + (macro - 0.5) * 80;
    thermal = clamp01(0.14 + 0.36 * Math.cos(latDeg * DEG2RAD));
    roughness = clamp01(0.88 - syrtis * 0.14);
  }

  // Normalized height across [-11 km .. +22 km] -> [0 .. 1]
  const normalizedHeight = clamp01((heightKm + 11.0) / 33.0);

  return {
    heightKm,
    normalizedHeight,
    albedoRgb: [clamp01(r), clamp01(g), clamp01(b)],
    roughness: clamp01(roughness),
    thermal: clamp01(thermal),
    bouguerMgal,
    crustIce: clamp01(crustIce),
  };
}

function readOptionalThreeExport<T>(key: string): T | undefined {
  try {
    const ns = THREE as unknown as Record<string, unknown>;
    if (Object.prototype.hasOwnProperty.call(ns, key)) {
      return ns[key] as T;
    }
  } catch {
    // Headless vi.mock('three') may omit optional Three.js constants
  }
  return undefined;
}

function createSafeDataTexture(
  data: Uint8Array,
  width: number,
  height: number,
  isColor: boolean
): THREE.DataTexture {
  const rgbaFormat = readOptionalThreeExport<THREE.PixelFormat>('RGBAFormat');
  const ubyteType = readOptionalThreeExport<THREE.TextureDataType>('UnsignedByteType');

  const tex =
    rgbaFormat !== undefined && ubyteType !== undefined
      ? new THREE.DataTexture(data, width, height, rgbaFormat, ubyteType)
      : new THREE.DataTexture(data, width, height);

  if (tex && typeof tex === 'object') {
    const t = tex as unknown as Record<string, unknown>;
    const srgb = readOptionalThreeExport('SRGBColorSpace');
    const noColor = readOptionalThreeExport('NoColorSpace');
    if (srgb !== undefined && noColor !== undefined) {
      t.colorSpace = isColor ? srgb : noColor;
    }
    const repeatWrap = readOptionalThreeExport('RepeatWrapping');
    if (repeatWrap !== undefined) {
      t.wrapS = repeatWrap;
    }
    const clampWrap = readOptionalThreeExport('ClampToEdgeWrapping');
    if (clampWrap !== undefined) {
      t.wrapT = clampWrap;
    }
    const linearFilter = readOptionalThreeExport('LinearFilter');
    if (linearFilter !== undefined) {
      t.magFilter = linearFilter;
      t.minFilter = linearFilter;
    }
    t.needsUpdate = true;
    const ud = (t.userData as Record<string, unknown> | undefined) ?? {};
    ud.sharedProcedural = true;
    t.userData = ud;
  }

  return tex;
}

function disposeEntry(entry: RockyPlanetMapEntry): void {
  for (const tex of [entry.albedo, entry.normal, entry.roughness, entry.height, entry.thermal]) {
    if (tex && typeof tex.dispose === 'function') {
      tex.dispose();
    }
  }
}

/**
 * Returns equirectangular DataTexture dimensions for a rocky planet LOD tier.
 */
export function getPlanetMapDimensionsForLod(lod: string): { width: number; height: number } {
  if (lod === 'closeup') {
    return { width: 1024, height: 512 };
  }
  return { width: 256, height: 128 };
}

/**
 * Generates or returns LRU-cached procedural PBR DataTextures (`albedo, normal, roughness, height, thermal`)
 * for rocky worlds (`mercury`, `venus`, `moon`, `mars`). Works safely under headless `vi.mock('three')`.
 */
export function getProceduralPlanetMaps(
  id: RockyPlanetMapId,
  width = 256,
  height = 128
): RockyPlanetMapEntry {
  const normWidth = !Number.isFinite(width) || width <= 0 ? 256 : width;
  const normHeight = !Number.isFinite(height) || height <= 0 ? 128 : height;
  const w = Math.max(8, Math.min(1024, Math.round(normWidth)));
  const h = Math.max(4, Math.min(512, Math.round(normHeight)));
  const key = `${id}:${w}x${h}`;

  const existing = mapCache.get(key);
  if (existing) {
    // Refresh LRU order
    mapCache.delete(key);
    mapCache.set(key, existing);
    cacheHits++;
    return existing;
  }

  cacheMisses++;

  const pixelCount = w * h;
  const albedoData = new Uint8Array(pixelCount * 4);
  const normalData = new Uint8Array(pixelCount * 4);
  const roughnessData = new Uint8Array(pixelCount * 4);
  const heightData = new Uint8Array(pixelCount * 4);
  const thermalData = new Uint8Array(pixelCount * 4);

  const heightsGrid = new Float32Array(pixelCount);

  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    const latDeg = (v - 0.5) * 180;
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const lonDeg = (u - 0.5) * 360;
      const idx = y * w + x;
      const p4 = idx * 4;

      const sample = sampleRockyPlanetField(id, latDeg, lonDeg);
      heightsGrid[idx] = sample.heightKm;

      albedoData[p4] = Math.round(sample.albedoRgb[0] * 255);
      albedoData[p4 + 1] = Math.round(sample.albedoRgb[1] * 255);
      albedoData[p4 + 2] = Math.round(sample.albedoRgb[2] * 255);
      albedoData[p4 + 3] = 255;

      const roughByte = Math.round(sample.roughness * 255);
      const metallicFrost = id === 'venus' ? Math.round(smoothstep(2.6, 8.5, sample.heightKm) * 255) : 0;
      roughnessData[p4] = roughByte;
      roughnessData[p4 + 1] = metallicFrost;
      roughnessData[p4 + 2] = Math.round(sample.crustIce * 255);
      roughnessData[p4 + 3] = 255;

      const hByte = Math.round(sample.normalizedHeight * 255);
      const bouguerByte = Math.round(clamp01((sample.bouguerMgal + 250) / 500) * 255);
      const iceByte = Math.round(sample.crustIce * 255);
      heightData[p4] = hByte;
      heightData[p4 + 1] = bouguerByte;
      heightData[p4 + 2] = iceByte;
      heightData[p4 + 3] = 255;

      const thByte = Math.round(sample.thermal * 255);
      thermalData[p4] = thByte;
      thermalData[p4 + 1] = Math.round(clamp01(sample.thermal * 0.8) * 255);
      thermalData[p4 + 2] = Math.round(clamp01(0.2 + sample.thermal * 0.4) * 255);
      thermalData[p4 + 3] = 255;
    }
  }

  // Compute crisp tangent-space normal map via 3x3 Sobel operator on the height grid
  const baseReliefScale = id === 'mars' ? 0.44 : id === 'venus' ? 0.38 : 0.34;
  const resScale = Math.min(3.0, Math.max(0.5, w / 256));
  const reliefScale = baseReliefScale * resScale * 0.25;
  for (let y = 0; y < h; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(h - 1, y + 1);
    const rowM = ym * w;
    const row0 = y * w;
    const rowP = yp * w;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const idx = row0 + x;
      const p4 = idx * 4;

      const tl = heightsGrid[rowM + xm];
      const tc = heightsGrid[rowM + x];
      const tr = heightsGrid[rowM + xp];
      const ml = heightsGrid[row0 + xm];
      const mr = heightsGrid[row0 + xp];
      const bl = heightsGrid[rowP + xm];
      const bc = heightsGrid[rowP + x];
      const br = heightsGrid[rowP + xp];

      const dhdx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * reliefScale;
      const dhdy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * reliefScale;

      let nx = -dhdx;
      let ny = -dhdy;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      normalData[p4] = Math.round((nx * 0.5 + 0.5) * 255);
      normalData[p4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalData[p4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalData[p4 + 3] = 255;
    }
  }

  const entry: RockyPlanetMapEntry = {
    id,
    texWidth: w,
    texHeight: h,
    albedo: createSafeDataTexture(albedoData, w, h, true),
    normal: createSafeDataTexture(normalData, w, h, false),
    roughness: createSafeDataTexture(roughnessData, w, h, false),
    height: createSafeDataTexture(heightData, w, h, false),
    thermal: createSafeDataTexture(thermalData, w, h, false),
  };

  // Evict oldest LRU entry if full
  while (mapCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = mapCache.keys().next().value as string | undefined;
    if (!oldestKey) break;
    const evicted = mapCache.get(oldestKey);
    mapCache.delete(oldestKey);
    if (evicted) disposeEntry(evicted);
  }

  mapCache.set(key, entry);
  return entry;
}

/**
 * Returns LRU cache telemetry for diagnostics and tests.
 */
export function getProceduralPlanetMapsCacheStats(): ProceduralPlanetMapsCacheStats {
  return {
    size: mapCache.size,
    maxEntries: MAX_CACHE_ENTRIES,
    hits: cacheHits,
    misses: cacheMisses,
    keys: Array.from(mapCache.keys()),
  };
}

/**
 * Disposes cached procedural DataTextures for a single planet ID or all cached entries.
 */
export function disposeProceduralPlanetMaps(id?: RockyPlanetMapId): void {
  if (!id) {
    for (const entry of mapCache.values()) {
      disposeEntry(entry);
    }
    mapCache.clear();
    return;
  }

  for (const [key, entry] of Array.from(mapCache.entries())) {
    if (entry.id === id) {
      disposeEntry(entry);
      mapCache.delete(key);
    }
  }
}
