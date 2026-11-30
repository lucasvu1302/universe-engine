import * as THREE from 'three';

export const MAX_ECLIPSE_MOONS = 4;

/** Default visual solar angular half-tangent (~0.025 rad) yielding visible crisp umbra + soft penumbra. */
export const DEFAULT_SOLAR_PENUMBRA_TAN = 0.022;

export interface MoonEclipseSource {
  position: THREE.Vector3;
  radius: number;
}

export interface EclipseUniformState {
  /** Umbra shadow disc radius on parent planet for each of up to 4 moons (0 if inactive). */
  umbra: number[];
  /** Penumbra shadow disc radius on parent planet for each of up to 4 moons (0 if inactive). */
  penumbra: number[];
  /** Projected shadow center on the sunlit planet hemisphere for each active moon. */
  shadowCenters: THREE.Vector3[];
  /** GLSL uniform vec4[4]: (moonWorldPos.xyz, moonRadius). */
  moonPosRadius: THREE.Vector4[];
  /** GLSL uniform vec4[4]: (umbraRadius, penumbraRadius, activeFlag 0|1, shadowIntensity). */
  umbraPenumbra: THREE.Vector4[];
  /** Number of active moon transits currently casting shadows onto the parent planet. */
  activeCount: number;
}

export interface LunarEclipseResult {
  isEclipsed: boolean;
  /** Normalized umbra immersion [0..1] (1 = deep center of planet umbra). */
  umbraDepth: number;
  /** Normalized penumbra immersion [0..1]. */
  penumbraDepth: number;
  /** Multiplicative surface brightness factor in (0, 1] (darkens moon inside planet shadow). */
  darkeningFactor: number;
  /** Atmospheric Rayleigh-refracted copper-red tint strength [0..1] during totality. */
  copperRedFactor: number;
  /** Precomputed copper-red tint color (reused/returned safely). */
  tintColor: THREE.Color;
}

const _sunToPlanet = new THREE.Vector3();
const _sunToMoon = new THREE.Vector3();
const _planetToMoon = new THREE.Vector3();
const _sunDir = new THREE.Vector3();
const _perpVec = new THREE.Vector3();
const _lunarTintScratch = new THREE.Color('#ffffff');

export const PLANET_SHADOW_MOONS: Record<
  string,
  ReadonlyArray<{ id: string; radius: number }>
> = {
  earth: [{ id: 'moon', radius: 0.45 }],
  jupiter: [
    { id: 'io', radius: 0.65 },
    { id: 'europa', radius: 0.6 },
    { id: 'ganymede', radius: 0.85 },
    { id: 'callisto', radius: 0.78 },
  ],
  saturn: [
    { id: 'titan', radius: 0.82 },
    { id: 'rhea', radius: 0.42 },
    { id: 'dione', radius: 0.36 },
    { id: 'tethys', radius: 0.35 },
  ],
  uranus: [
    { id: 'titania', radius: 0.42 },
    { id: 'oberon', radius: 0.4 },
    { id: 'umbriel', radius: 0.34 },
    { id: 'ariel', radius: 0.34 },
  ],
  neptune: [{ id: 'triton', radius: 0.55 }],
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Allocates a reusable uniform packet for up to 4 moon transit eclipses with zero per-frame allocations.
 */
export function createEclipseUniformState(): EclipseUniformState {
  const umbra: number[] = [];
  const penumbra: number[] = [];
  const shadowCenters: THREE.Vector3[] = [];
  const moonPosRadius: THREE.Vector4[] = [];
  const umbraPenumbra: THREE.Vector4[] = [];

  for (let i = 0; i < MAX_ECLIPSE_MOONS; i++) {
    umbra.push(0);
    penumbra.push(0);
    shadowCenters.push(new THREE.Vector3());
    moonPosRadius.push(new THREE.Vector4(0, 0, 0, 0));
    umbraPenumbra.push(new THREE.Vector4(0, 0, 0, 0));
  }

  return {
    umbra,
    penumbra,
    shadowCenters,
    moonPosRadius,
    umbraPenumbra,
    activeCount: 0,
  };
}

/**
 * Computes up to 4 moon transit umbra/penumbra shadow discs projected onto a parent planet.
 * Mutates `state` in place for zero per-frame heap allocations.
 */
export function updateEclipseUniforms(
  state: EclipseUniformState,
  sunPosition: THREE.Vector3,
  planetCenter: THREE.Vector3,
  planetRadius: number,
  moons: ReadonlyArray<MoonEclipseSource>,
  solarAngularTan: number = DEFAULT_SOLAR_PENUMBRA_TAN
): EclipseUniformState {
  for (let i = 0; i < MAX_ECLIPSE_MOONS; i++) {
    state.umbra[i] = 0;
    state.penumbra[i] = 0;
    state.shadowCenters[i].set(0, 0, 0);
    state.moonPosRadius[i].set(0, 0, 0, 0);
    state.umbraPenumbra[i].set(0, 0, 0, 0);
  }
  state.activeCount = 0;

  if (!Number.isFinite(planetRadius) || planetRadius <= 0) {
    return state;
  }

  _sunToPlanet.subVectors(planetCenter, sunPosition);
  const sunDist = _sunToPlanet.length();
  if (!Number.isFinite(sunDist) || sunDist < 1e-4) {
    return state;
  }

  // Unit vector pointing from planet toward Sun
  _sunDir.copy(_sunToPlanet).multiplyScalar(-1 / sunDist);
  const safeTan = Number.isFinite(solarAngularTan) ? Math.max(0.001, Math.min(0.25, solarAngularTan)) : DEFAULT_SOLAR_PENUMBRA_TAN;

  let slot = 0;
  for (let i = 0; i < moons.length && slot < MAX_ECLIPSE_MOONS; i++) {
    const moon = moons[i];
    if (
      !moon ||
      !Number.isFinite(moon.radius) ||
      moon.radius <= 0 ||
      !Number.isFinite(moon.position.x) ||
      !Number.isFinite(moon.position.y) ||
      !Number.isFinite(moon.position.z)
    ) {
      continue;
    }

    _planetToMoon.subVectors(moon.position, planetCenter);
    const sunwardDist = _planetToMoon.dot(_sunDir);

    // Moon must be on the sunward side of the planet (outside the planet's center)
    if (sunwardDist <= 0 || sunwardDist >= sunDist) {
      continue;
    }

    // Perpendicular distance from moon to the Sun–Planet axis
    _perpVec.copy(_planetToMoon).addScaledVector(_sunDir, -sunwardDist);
    const perpDist = _perpVec.length();

    // Distance from moon to the planet's sunlit surface along the shadow ray
    const surfaceDrop = Math.max(0.05, sunwardDist - planetRadius * 0.85);
    const umbraR = Math.max(0.04 * moon.radius, moon.radius - surfaceDrop * safeTan * 0.35);
    const penumbraR = moon.radius + surfaceDrop * safeTan;

    // Check if the penumbra cone intersects the parent planet disc
    if (perpDist > planetRadius + penumbraR) {
      continue;
    }

    state.umbra[slot] = umbraR;
    state.penumbra[slot] = Math.max(umbraR, penumbraR);
    state.shadowCenters[slot]
      .copy(moon.position)
      .addScaledVector(_sunDir, -surfaceDrop);
    state.moonPosRadius[slot].set(moon.position.x, moon.position.y, moon.position.z, moon.radius);
    state.umbraPenumbra[slot].set(state.umbra[slot], state.penumbra[slot], 1.0, 0.96);
    slot++;
  }

  state.activeCount = slot;
  return state;
}

/**
 * Computes lunar eclipse darkening and copper-red atmospheric refraction when a moon
 * passes behind its parent planet into the planet's umbra/penumbra shadow cone.
 */
export function computeLunarEclipse(
  moonPosition: THREE.Vector3,
  moonRadius: number,
  planetCenter: THREE.Vector3,
  planetRadius: number,
  sunPosition: THREE.Vector3,
  solarAngularTan: number = DEFAULT_SOLAR_PENUMBRA_TAN,
  outTint: THREE.Color = _lunarTintScratch
): LunarEclipseResult {
  const tintColor = outTint;
  tintColor.setRGB(1, 1, 1);

  if (
    !Number.isFinite(planetRadius) ||
    planetRadius <= 0 ||
    !Number.isFinite(moonRadius) ||
    moonRadius <= 0 ||
    !Number.isFinite(moonPosition.x) ||
    !Number.isFinite(moonPosition.y) ||
    !Number.isFinite(moonPosition.z)
  ) {
    return {
      isEclipsed: false,
      umbraDepth: 0,
      penumbraDepth: 0,
      darkeningFactor: 1,
      copperRedFactor: 0,
      tintColor,
    };
  }

  _sunToPlanet.subVectors(planetCenter, sunPosition);
  const planetSunDist = _sunToPlanet.length();
  if (!Number.isFinite(planetSunDist) || planetSunDist < 1e-4) {
    return {
      isEclipsed: false,
      umbraDepth: 0,
      penumbraDepth: 0,
      darkeningFactor: 1,
      copperRedFactor: 0,
      tintColor,
    };
  }

  // Unit vector pointing away from Sun (anti-solar shadow axis)
  const antiSunX = _sunToPlanet.x / planetSunDist;
  const antiSunY = _sunToPlanet.y / planetSunDist;
  const antiSunZ = _sunToPlanet.z / planetSunDist;

  _sunToMoon.subVectors(moonPosition, planetCenter);
  const behindDist =
    _sunToMoon.x * antiSunX + _sunToMoon.y * antiSunY + _sunToMoon.z * antiSunZ;

  // Moon must be behind the planet (anti-solar side)
  if (behindDist <= 0) {
    return {
      isEclipsed: false,
      umbraDepth: 0,
      penumbraDepth: 0,
      darkeningFactor: 1,
      copperRedFactor: 0,
      tintColor,
    };
  }

  const px = _sunToMoon.x - antiSunX * behindDist;
  const py = _sunToMoon.y - antiSunY * behindDist;
  const pz = _sunToMoon.z - antiSunZ * behindDist;
  const perpDist = Math.sqrt(px * px + py * py + pz * pz);

  const safeTan = Number.isFinite(solarAngularTan) ? Math.max(0.001, Math.min(0.25, solarAngularTan)) : DEFAULT_SOLAR_PENUMBRA_TAN;
  const umbraRadius = Math.max(planetRadius * 0.25, planetRadius - behindDist * safeTan * 0.25);
  const penumbraRadius = planetRadius + behindDist * safeTan + moonRadius;

  if (perpDist >= penumbraRadius) {
    return {
      isEclipsed: false,
      umbraDepth: 0,
      penumbraDepth: 0,
      darkeningFactor: 1,
      copperRedFactor: 0,
      tintColor,
    };
  }

  const penumbraDepth = 1 - smoothstep(umbraRadius, penumbraRadius, perpDist);
  const umbraDepth = 1 - smoothstep(umbraRadius * 0.65, umbraRadius + moonRadius * 0.35, perpDist);

  // Darken moon strongly in umbra (~0.08..0.14) and blend warm copper-red atmospheric refraction
  const darkeningFactor = Math.max(0.08, 1 - penumbraDepth * 0.42 - umbraDepth * 0.48);
  const copperRedFactor = Math.min(1, umbraDepth * 0.92 + penumbraDepth * 0.12);
  tintColor.setRGB(1.0, 1.0 - copperRedFactor * 0.62, 1.0 - copperRedFactor * 0.84);

  return {
    isEclipsed: true,
    umbraDepth,
    penumbraDepth,
    darkeningFactor,
    copperRedFactor,
    tintColor,
  };
}
