import { create } from 'zustand';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import type {
  SolarChannelId,
  SolarCutawayAngle,
  SolarHelioPMode,
} from '@/simulation/heliophysics/SolarHelioPhysics';
import type { EarthOrbitShellFilter } from '@/entities/Planet/EarthOrbitalPassLayer';

export type {
  SolarChannelId,
  SolarCutawayAngle,
  SolarHelioPMode,
  EarthOrbitShellFilter,
};

export type CameraFilterMode =
  | 'true_rgb'
  | 'enhanced_contrast'
  | 'uv_365nm'
  | 'methane_889nm'
  | 'thermal_5um'
  | 'radar_sar';

export type ThematicMapMode =
  | 'natural'
  | 'hypsometric'
  | 'bouguer_gravity'
  | 'crust_subsurface_ice';

export type MarsEpochMode =
  | 'noachian'
  | 'hesperian'
  | 'amazonian'
  | 'ringed_future';

export type SolarEvolutionEra =
  | 'protoplanetary'
  | 'theia_impact'
  | 'grand_tack'
  | 'present'
  | 'red_giant';

export type ImpactMaterial = 'ice' | 'rock' | 'iron';

export type CompareSubMode =
  | 'dual'
  | 'lineup'
  | 'gravity_drop'
  | 'spin_tilt'
  | 'density_tank'
  | 'split_sphere'
  | 'survival_matrix';

export type CompareGroupPreset =
  | 'all_35'
  | 'eight_planets'
  | 'solid_worlds'
  | 'ocean_worlds'
  | 'dwarf_and_asteroids';

export interface GeodesicPointInput {
  latDeg: number;
  lonDeg: number;
  elevationKm?: number;
}

export interface PlanetImpactRecord {
  id: string;
  latDeg: number;
  lonDeg: number;
  material: ImpactMaterial;
  diameterKm: number;
  velocityKms: number;
  craterDiameterKm: number;
  energyMt: number;
  timestampMs: number;
}

export interface PlanetSandboxOverride {
  albedo: number;
  greenhouseFactor: number;
  seaLevelKm: number;
  rotationRateScale: number;
  axialTiltDeg: number;
  cloudPeel: number;
  dustStormLevel: number;
  rocheMoonScale: number;
  rocheRingDensity: number;
  rocheDisintegrated: boolean;
  rocheRatioThreshold: number;
  eyeballSpinLocked: boolean;
  magnetosphereShield: boolean;
  orbitalDistanceScale: number;
  impacts: PlanetImpactRecord[];
}

export const SANDBOX_BOUNDS = {
  albedo: [0.02, 0.98] as const,
  greenhouseFactor: [0.0, 5.0] as const,
  seaLevelKm: [-11.0, 10.0] as const,
  rotationRateScale: [-4.0, 4.0] as const,
  axialTiltDeg: [0.0, 180.0] as const,
  cloudPeel: [0.0, 1.0] as const,
  dustStormLevel: [0.0, 1.0] as const,
  rocheMoonScale: [0.4, 2.0] as const,
  rocheRingDensity: [0.0, 1.0] as const,
  rocheRatioThreshold: [0.45, 0.95] as const,
  orbitalDistanceScale: [0.2, 5.0] as const,
  epochYear: [1900, 2100] as const,
  epochMonth: [1, 12] as const,
  epochDay: [1, 31] as const,
  epochDayOfYear: [1, 366] as const,
  selectedAtmosphereAltitudeKm: [0, 600] as const,
  solarCycleYear: [0, 22] as const,
  solarWindSpeedKms: [300, 900] as const,
  hcsTiltDeg: [7, 65] as const,
};

const DEFAULT_ALBEDO_BY_BODY: Record<string, number> = {
  mercury: 0.088,
  venus: 0.76,
  earth: 0.306,
  moon: 0.136,
  mars: 0.25,
  jupiter: 0.538,
  saturn: 0.499,
  uranus: 0.488,
  neptune: 0.442,
  dwarf_ceres: 0.09,
  dwarf_pluto: 0.52,
  dwarf_haumea: 0.66,
  dwarf_makemake: 0.81,
  dwarf_eris: 0.96,
  dwarf_quaoar: 0.12,
  dwarf_sedna: 0.32,
};

const DEFAULT_GREENHOUSE_BY_BODY: Record<string, number> = {
  venus: 4.8,
  earth: 1.0,
  mars: 0.18,
  titan: 0.65,
};

const DEFAULT_ROCHE_THRESHOLD_BY_BODY: Record<string, number> = {
  saturn: 0.78,
  jupiter: 0.76,
  uranus: 0.75,
  neptune: 0.75,
  earth: 0.75,
  mars: 0.72,
};

const MAGNETOSPHERE_DEFAULT_BODIES = new Set([
  'earth',
  'mercury',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'ganymede',
]);

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const EXTRA_SANDBOX_BODY_IDS = new Set(['dwarf_quaoar']);
const MAX_IMPACTS_PER_BODY = 24;

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

export function isKnownSandboxBodyId(bodyId: string): boolean {
  if (typeof bodyId !== 'string') return false;
  const clean = bodyId.trim();
  if (!clean || clean !== bodyId || FORBIDDEN_KEYS.has(clean)) return false;
  if (EXTRA_SANDBOX_BODY_IDS.has(clean)) return true;
  if (!Object.prototype.hasOwnProperty.call(CELESTIAL_BODIES, clean)) return false;
  const type = CELESTIAL_BODIES[clean].type;
  return type !== 'constellation' && type !== 'spacecraft';
}

export function computeRocheRatioThreshold(bodyId: string): number {
  return DEFAULT_ROCHE_THRESHOLD_BY_BODY[bodyId] ?? 0.78;
}

export function getDefaultPlanetSandboxOverride(bodyId: string): PlanetSandboxOverride {
  const body = CELESTIAL_BODIES[bodyId];
  const rawTilt = body?.axialTiltDeg ?? 0;
  return {
    albedo: clampNumber(DEFAULT_ALBEDO_BY_BODY[bodyId], 0.02, 0.98, 0.3),
    greenhouseFactor: clampNumber(DEFAULT_GREENHOUSE_BY_BODY[bodyId], 0.0, 5.0, 0.0),
    seaLevelKm: 0.0,
    rotationRateScale: 1.0,
    axialTiltDeg: clampNumber(rawTilt, 0.0, 180.0, 0.0),
    cloudPeel: 0.0,
    dustStormLevel: 0.0,
    rocheMoonScale: 1.0,
    rocheRingDensity: 0.0,
    rocheDisintegrated: false,
    rocheRatioThreshold: computeRocheRatioThreshold(bodyId),
    eyeballSpinLocked: false,
    magnetosphereShield: MAGNETOSPHERE_DEFAULT_BODIES.has(bodyId),
    orbitalDistanceScale: 1.0,
    impacts: [],
  };
}

export interface PlanetSandboxState {
  bodies: Record<string, PlanetSandboxOverride>;
  j2000EpochEnabled: boolean;
  epochYear: number;
  epochMonth: number;
  epochDay: number;
  epochDayOfYear: number;
  impactClickArmed: boolean;
  geodesicPickArmed: boolean;
  geodesicEndpoints: Record<string, { start: GeodesicPointInput; end?: GeodesicPointInput }>;
  geodesicNextSlot: 'start' | 'end';
  cameraFilter: CameraFilterMode;
  thematicMapMode: ThematicMapMode;
  marsEpoch: MarsEpochMode;
  cutawayAngleDeg: 0 | 90 | 180;
  showGraticule: boolean;
  showAtlasPins: boolean;
  showGeodesicRuler: boolean;
  showMechanicsOverlay: boolean;
  showTectonics: boolean;
  showSeismicWaves: boolean;
  photometryTrueInverseSquare: boolean;
  earthTelescopeOpen: boolean;
  selectedAtmosphereAltitudeKm: number;
  grandTourActive: boolean;
  solarEvolutionEra: SolarEvolutionEra;
  compareSubMode: CompareSubMode;
  compareGroupPreset: CompareGroupPreset;
  compareSelectedIds: string[];
  solarChannel: SolarChannelId;
  solarCutawayAngleDeg: SolarCutawayAngle;
  solarHelioPMode: SolarHelioPMode;
  solarCycleYear: number | null;
  parkerSpiralEnabled: boolean;
  solarWindSpeedKms: number;
  hcsTiltDeg: number;
  showEarthOrbitalPass: boolean;
  earthOrbitShellFilter: EarthOrbitShellFilter;

  setBodyOverride: (bodyId: string, partial: Partial<PlanetSandboxOverride>) => void;
  resetBodySandbox: (bodyId: string) => void;
  resetAllSandboxes: () => void;
  recordImpact: (bodyId: string, impact: PlanetImpactRecord) => void;
  setEpochState: (
    enabled: boolean,
    year?: number,
    dayOfYear?: number,
    month?: number,
    day?: number
  ) => void;
  setImpactClickArmed: (armed: boolean) => void;
  setGeodesicPickArmed: (armed: boolean) => void;
  pickGeodesicPoint: (bodyId: string, point: GeodesicPointInput) => void;
  clearGeodesicEndpoints: (bodyId: string) => void;
  setCameraFilter: (mode: CameraFilterMode) => void;
  setThematicMapMode: (mode: ThematicMapMode) => void;
  setMarsEpoch: (epoch: MarsEpochMode) => void;
  setCutawayAngleDeg: (angle: 0 | 90 | 180) => void;
  setShowGraticule: (show: boolean) => void;
  setShowAtlasPins: (show: boolean) => void;
  setShowGeodesicRuler: (show: boolean) => void;
  setShowMechanicsOverlay: (show: boolean) => void;
  setShowTectonics: (show: boolean) => void;
  setShowSeismicWaves: (show: boolean) => void;
  setPhotometryTrueInverseSquare: (enabled: boolean) => void;
  setEarthTelescopeOpen: (open: boolean) => void;
  setSelectedAtmosphereAltitudeKm: (km: number) => void;
  setGrandTourActive: (active: boolean) => void;
  setSolarEvolutionEra: (era: SolarEvolutionEra) => void;
  setCompareSubMode: (mode: CompareSubMode) => void;
  setCompareGroupPreset: (preset: CompareGroupPreset) => void;
  setCompareSelectedIds: (ids: string[]) => void;
  setSolarChannel: (channel: SolarChannelId) => void;
  setSolarCutawayAngleDeg: (angle: SolarCutawayAngle) => void;
  setSolarHelioPMode: (mode: SolarHelioPMode) => void;
  setSolarCycleYear: (year: number | null) => void;
  setParkerSpiralEnabled: (enabled: boolean) => void;
  setSolarWindSpeedKms: (speed: number) => void;
  setHcsTiltDeg: (tiltDeg: number) => void;
  setShowEarthOrbitalPass: (show: boolean) => void;
  setEarthOrbitShellFilter: (filter: EarthOrbitShellFilter) => void;
  clearTransientTools: () => void;
}

const VALID_CAMERA_FILTERS = new Set<CameraFilterMode>([
  'true_rgb',
  'enhanced_contrast',
  'uv_365nm',
  'methane_889nm',
  'thermal_5um',
  'radar_sar',
]);

const VALID_THEMATIC_MODES = new Set<ThematicMapMode>([
  'natural',
  'hypsometric',
  'bouguer_gravity',
  'crust_subsurface_ice',
]);

const VALID_MARS_EPOCHS = new Set<MarsEpochMode>([
  'noachian',
  'hesperian',
  'amazonian',
  'ringed_future',
]);

const VALID_SOLAR_ERAS = new Set<SolarEvolutionEra>([
  'protoplanetary',
  'theia_impact',
  'grand_tack',
  'present',
  'red_giant',
]);

const VALID_SOLAR_CHANNELS = new Set<SolarChannelId>([
  'continuum_6173',
  'aia_171',
  'aia_193',
  'aia_304',
  'aia_131',
  'hmi_magnetogram',
]);

const VALID_SOLAR_PMODES = new Set<SolarHelioPMode>([
  'none',
  'l2_m2',
  'l6_m4',
  'l12_m8',
]);

const VALID_EARTH_ORBIT_FILTERS = new Set<EarthOrbitShellFilter>([
  'all',
  'iss',
  'hubble',
  'sso',
  'molniya',
  'geo',
]);

const INITIAL_GLOBAL_FLAGS = {
  j2000EpochEnabled: false,
  epochYear: 2026,
  epochMonth: 1,
  epochDay: 1,
  epochDayOfYear: 1,
  impactClickArmed: false,
  geodesicPickArmed: false,
  geodesicEndpoints: {} as Record<string, { start: GeodesicPointInput; end?: GeodesicPointInput }>,
  geodesicNextSlot: 'start' as 'start' | 'end',
  cameraFilter: 'true_rgb' as CameraFilterMode,
  thematicMapMode: 'natural' as ThematicMapMode,
  marsEpoch: 'amazonian' as MarsEpochMode,
  cutawayAngleDeg: 0 as 0 | 90 | 180,
  showGraticule: false,
  showAtlasPins: false,
  showGeodesicRuler: false,
  showMechanicsOverlay: false,
  showTectonics: false,
  showSeismicWaves: false,
  photometryTrueInverseSquare: false,
  earthTelescopeOpen: false,
  selectedAtmosphereAltitudeKm: 0,
  grandTourActive: false,
  solarEvolutionEra: 'present' as SolarEvolutionEra,
  compareSubMode: 'dual' as CompareSubMode,
  compareGroupPreset: 'eight_planets' as CompareGroupPreset,
  compareSelectedIds: ['earth', 'mars', 'jupiter', 'saturn'],
  solarChannel: 'continuum_6173' as SolarChannelId,
  solarCutawayAngleDeg: 0 as SolarCutawayAngle,
  solarHelioPMode: 'none' as SolarHelioPMode,
  solarCycleYear: null as number | null,
  parkerSpiralEnabled: false,
  solarWindSpeedKms: 450,
  hcsTiltDeg: 15,
  showEarthOrbitalPass: false,
  earthOrbitShellFilter: 'all' as EarthOrbitShellFilter,
};

function sanitizeOverride(
  bodyId: string,
  prev: PlanetSandboxOverride,
  partial: Partial<PlanetSandboxOverride>
): PlanetSandboxOverride {
  const threshold = clampNumber(
    partial.rocheRatioThreshold ?? prev.rocheRatioThreshold,
    SANDBOX_BOUNDS.rocheRatioThreshold[0],
    SANDBOX_BOUNDS.rocheRatioThreshold[1],
    computeRocheRatioThreshold(bodyId)
  );
  const rocheMoonScale = clampNumber(
    partial.rocheMoonScale ?? prev.rocheMoonScale,
    SANDBOX_BOUNDS.rocheMoonScale[0],
    SANDBOX_BOUNDS.rocheMoonScale[1],
    prev.rocheMoonScale
  );

  const hasMoonScaleChange = typeof partial.rocheMoonScale === 'number';
  const rocheDisintegrated =
    typeof partial.rocheDisintegrated === 'boolean' && !hasMoonScaleChange
      ? partial.rocheDisintegrated
      : rocheMoonScale < threshold;

  let rocheRingDensity: number;
  if (typeof partial.rocheRingDensity === 'number') {
    rocheRingDensity = clampNumber(
      partial.rocheRingDensity,
      SANDBOX_BOUNDS.rocheRingDensity[0],
      SANDBOX_BOUNDS.rocheRingDensity[1],
      prev.rocheRingDensity
    );
  } else if (hasMoonScaleChange) {
    if (rocheDisintegrated) {
      const span = Math.max(0.05, threshold - SANDBOX_BOUNDS.rocheMoonScale[0]);
      const rawDensity = (threshold - rocheMoonScale) / span;
      rocheRingDensity = clampNumber(rawDensity, 0.15, 1.0, 0.5);
    } else {
      rocheRingDensity = 0.0;
    }
  } else {
    rocheRingDensity = prev.rocheRingDensity;
  }

  return {
    albedo: clampNumber(partial.albedo ?? prev.albedo, SANDBOX_BOUNDS.albedo[0], SANDBOX_BOUNDS.albedo[1], prev.albedo),
    greenhouseFactor: clampNumber(
      partial.greenhouseFactor ?? prev.greenhouseFactor,
      SANDBOX_BOUNDS.greenhouseFactor[0],
      SANDBOX_BOUNDS.greenhouseFactor[1],
      prev.greenhouseFactor
    ),
    seaLevelKm: clampNumber(
      partial.seaLevelKm ?? prev.seaLevelKm,
      SANDBOX_BOUNDS.seaLevelKm[0],
      SANDBOX_BOUNDS.seaLevelKm[1],
      prev.seaLevelKm
    ),
    rotationRateScale: clampNumber(
      partial.rotationRateScale ?? prev.rotationRateScale,
      SANDBOX_BOUNDS.rotationRateScale[0],
      SANDBOX_BOUNDS.rotationRateScale[1],
      prev.rotationRateScale
    ),
    axialTiltDeg: clampNumber(
      partial.axialTiltDeg ?? prev.axialTiltDeg,
      SANDBOX_BOUNDS.axialTiltDeg[0],
      SANDBOX_BOUNDS.axialTiltDeg[1],
      prev.axialTiltDeg
    ),
    cloudPeel: clampNumber(
      partial.cloudPeel ?? prev.cloudPeel,
      SANDBOX_BOUNDS.cloudPeel[0],
      SANDBOX_BOUNDS.cloudPeel[1],
      prev.cloudPeel
    ),
    dustStormLevel: clampNumber(
      partial.dustStormLevel ?? prev.dustStormLevel,
      SANDBOX_BOUNDS.dustStormLevel[0],
      SANDBOX_BOUNDS.dustStormLevel[1],
      prev.dustStormLevel
    ),
    rocheMoonScale,
    rocheRingDensity,
    rocheDisintegrated,
    rocheRatioThreshold: threshold,
    eyeballSpinLocked:
      typeof partial.eyeballSpinLocked === 'boolean' ? partial.eyeballSpinLocked : prev.eyeballSpinLocked,
    magnetosphereShield:
      typeof partial.magnetosphereShield === 'boolean' ? partial.magnetosphereShield : prev.magnetosphereShield,
    orbitalDistanceScale: clampNumber(
      partial.orbitalDistanceScale ?? prev.orbitalDistanceScale,
      SANDBOX_BOUNDS.orbitalDistanceScale[0],
      SANDBOX_BOUNDS.orbitalDistanceScale[1],
      prev.orbitalDistanceScale
    ),
    impacts: Array.isArray(partial.impacts) ? partial.impacts.slice(-MAX_IMPACTS_PER_BODY) : prev.impacts,
  };
}

export const usePlanetSandboxStore = create<PlanetSandboxState>((set) => ({
  bodies: {},
  ...INITIAL_GLOBAL_FLAGS,

  setBodyOverride: (bodyId, partial) => {
    if (!isKnownSandboxBodyId(bodyId) || !partial || typeof partial !== 'object') return;
    set((state) => {
      const prev = state.bodies[bodyId] ?? getDefaultPlanetSandboxOverride(bodyId);
      const nextOverride = sanitizeOverride(bodyId, prev, partial);
      return {
        bodies: {
          ...state.bodies,
          [bodyId]: nextOverride,
        },
      };
    });
  },

  resetBodySandbox: (bodyId) => {
    if (!isKnownSandboxBodyId(bodyId)) return;
    set((state) => {
      const hasBody = Object.prototype.hasOwnProperty.call(state.bodies, bodyId);
      const hasGeo = Object.prototype.hasOwnProperty.call(state.geodesicEndpoints, bodyId);
      if (!hasBody && !hasGeo) {
        return state;
      }
      const nextBodies = hasBody ? { ...state.bodies } : state.bodies;
      if (hasBody) delete nextBodies[bodyId];
      const nextGeo = hasGeo ? { ...state.geodesicEndpoints } : state.geodesicEndpoints;
      if (hasGeo) delete nextGeo[bodyId];
      return {
        bodies: nextBodies,
        geodesicEndpoints: nextGeo,
        ...(hasGeo ? { geodesicNextSlot: 'start' as const } : {}),
      };
    });
  },

  resetAllSandboxes: () => {
    set({
      bodies: {},
      ...INITIAL_GLOBAL_FLAGS,
    });
  },

  recordImpact: (bodyId, impact) => {
    if (!isKnownSandboxBodyId(bodyId) || !impact) return;
    const craterDiameterKm = Number.isFinite(impact.craterDiameterKm) && impact.craterDiameterKm > 0
      ? impact.craterDiameterKm
      : 0.1;
    const energyMt = Number.isFinite(impact.energyMt) && impact.energyMt > 0 ? impact.energyMt : 0.01;
    const safeImpact: PlanetImpactRecord = {
      id: impact.id || `impact-${Date.now()}`,
      latDeg: clampNumber(impact.latDeg, -90, 90, 0),
      lonDeg: clampNumber(impact.lonDeg, -180, 180, 0),
      material: impact.material === 'ice' || impact.material === 'iron' ? impact.material : 'rock',
      diameterKm: clampNumber(impact.diameterKm, 0.005, 200, 1),
      velocityKms: clampNumber(impact.velocityKms, 1, 120, 20),
      craterDiameterKm,
      energyMt,
      timestampMs: Number.isFinite(impact.timestampMs) ? impact.timestampMs : Date.now(),
    };

    set((state) => {
      const prev = state.bodies[bodyId] ?? getDefaultPlanetSandboxOverride(bodyId);
      const nextImpacts = [...prev.impacts, safeImpact].slice(-MAX_IMPACTS_PER_BODY);
      return {
        bodies: {
          ...state.bodies,
          [bodyId]: {
            ...prev,
            impacts: nextImpacts,
          },
        },
      };
    });
  },

  setEpochState: (enabled, year, dayOfYear, month, day) => {
    set((state) => {
      const safeYear = Math.round(
        clampNumber(
          year ?? state.epochYear,
          SANDBOX_BOUNDS.epochYear[0],
          SANDBOX_BOUNDS.epochYear[1],
          state.epochYear
        )
      );
      const isLeap = (safeYear % 4 === 0 && safeYear % 100 !== 0) || safeYear % 400 === 0;
      const maxDoy = isLeap ? 366 : 365;

      let nextMonth = state.epochMonth;
      let nextDay = state.epochDay;
      let nextDoy = Math.min(maxDoy, state.epochDayOfYear);

      if (month !== undefined || day !== undefined) {
        nextMonth = Math.round(
          clampNumber(month ?? state.epochMonth, SANDBOX_BOUNDS.epochMonth[0], SANDBOX_BOUNDS.epochMonth[1], 1)
        );
        const daysInMonth = new Date(Date.UTC(safeYear, nextMonth, 0)).getUTCDate();
        nextDay = Math.round(
          clampNumber(day ?? state.epochDay, SANDBOX_BOUNDS.epochDay[0], daysInMonth, 1)
        );
        const utcMs = Date.UTC(safeYear, nextMonth - 1, nextDay);
        const jan1Ms = Date.UTC(safeYear, 0, 1);
        nextDoy = Math.max(1, Math.min(maxDoy, Math.round((utcMs - jan1Ms) / 86_400_000) + 1));
      } else if (dayOfYear !== undefined) {
        nextDoy = Math.round(
          clampNumber(dayOfYear, SANDBOX_BOUNDS.epochDayOfYear[0], maxDoy, 1)
        );
        const dt = new Date(Date.UTC(safeYear, 0, nextDoy));
        nextMonth = dt.getUTCMonth() + 1;
        nextDay = dt.getUTCDate();
      }

      return {
        j2000EpochEnabled: Boolean(enabled),
        epochYear: safeYear,
        epochMonth: nextMonth,
        epochDay: nextDay,
        epochDayOfYear: nextDoy,
      };
    });
  },

  setImpactClickArmed: (armed) =>
    set((state) => ({
      impactClickArmed: Boolean(armed),
      geodesicPickArmed: armed ? false : state.geodesicPickArmed,
    })),

  setGeodesicPickArmed: (armed) =>
    set((state) => ({
      geodesicPickArmed: Boolean(armed),
      impactClickArmed: armed ? false : state.impactClickArmed,
    })),

  pickGeodesicPoint: (bodyId, point) => {
    if (
      !isKnownSandboxBodyId(bodyId) ||
      !point ||
      typeof point.latDeg !== 'number' ||
      typeof point.lonDeg !== 'number' ||
      !Number.isFinite(point.latDeg) ||
      !Number.isFinite(point.lonDeg)
    ) {
      return;
    }
    const sanitized: GeodesicPointInput = {
      latDeg: Math.max(-90, Math.min(90, point.latDeg)),
      lonDeg: ((((point.lonDeg + 180) % 360) + 360) % 360) - 180,
      ...(typeof point.elevationKm === 'number' && Number.isFinite(point.elevationKm)
        ? { elevationKm: point.elevationKm }
        : {}),
    };
    set((state) => {
      const existing = state.geodesicEndpoints[bodyId];
      if (!existing || state.geodesicNextSlot === 'start') {
        return {
          geodesicEndpoints: {
            ...state.geodesicEndpoints,
            [bodyId]: existing?.end
              ? { start: sanitized, end: existing.end }
              : { start: sanitized },
          },
          geodesicNextSlot: 'end',
        };
      }
      return {
        geodesicEndpoints: {
          ...state.geodesicEndpoints,
          [bodyId]: { start: existing.start, end: sanitized },
        },
        geodesicNextSlot: 'start',
      };
    });
  },

  clearGeodesicEndpoints: (bodyId) => {
    if (!isKnownSandboxBodyId(bodyId)) return;
    set((state) => {
      if (!Object.prototype.hasOwnProperty.call(state.geodesicEndpoints, bodyId)) {
        return { geodesicNextSlot: 'start' };
      }
      const nextGeo = { ...state.geodesicEndpoints };
      delete nextGeo[bodyId];
      return { geodesicEndpoints: nextGeo, geodesicNextSlot: 'start' };
    });
  },

  setCameraFilter: (mode) => {
    if (!VALID_CAMERA_FILTERS.has(mode)) return;
    set({ cameraFilter: mode });
  },

  setThematicMapMode: (mode) => {
    if (!VALID_THEMATIC_MODES.has(mode)) return;
    set({ thematicMapMode: mode });
  },

  setMarsEpoch: (epoch) => {
    if (!VALID_MARS_EPOCHS.has(epoch)) return;
    set({ marsEpoch: epoch });
  },

  setCutawayAngleDeg: (angle) => {
    if (angle !== 0 && angle !== 90 && angle !== 180) return;
    set({ cutawayAngleDeg: angle });
  },

  setShowGraticule: (show) => set({ showGraticule: Boolean(show) }),
  setShowAtlasPins: (show) => set({ showAtlasPins: Boolean(show) }),
  setShowGeodesicRuler: (show) => set({ showGeodesicRuler: Boolean(show) }),
  setShowMechanicsOverlay: (show) => set({ showMechanicsOverlay: Boolean(show) }),
  setShowTectonics: (show) => set({ showTectonics: Boolean(show) }),
  setShowSeismicWaves: (show) => set({ showSeismicWaves: Boolean(show) }),
  setPhotometryTrueInverseSquare: (enabled) => set({ photometryTrueInverseSquare: Boolean(enabled) }),
  setEarthTelescopeOpen: (open) => set({ earthTelescopeOpen: Boolean(open) }),
  setSelectedAtmosphereAltitudeKm: (km) =>
    set({
      selectedAtmosphereAltitudeKm: clampNumber(
        km,
        SANDBOX_BOUNDS.selectedAtmosphereAltitudeKm[0],
        SANDBOX_BOUNDS.selectedAtmosphereAltitudeKm[1],
        0
      ),
    }),
  setGrandTourActive: (active) => set({ grandTourActive: Boolean(active) }),
  setSolarEvolutionEra: (era) => {
    if (!VALID_SOLAR_ERAS.has(era)) return;
    set({ solarEvolutionEra: era });
  },
  setCompareSubMode: (mode) => set({ compareSubMode: mode }),
  setCompareGroupPreset: (preset) => set({ compareGroupPreset: preset }),
  setCompareSelectedIds: (ids) =>
    set({
      compareSelectedIds: Array.isArray(ids)
        ? ids.filter((id) => isKnownSandboxBodyId(id)).slice(0, 64)
        : [],
    }),
  setSolarChannel: (channel) => {
    if (!VALID_SOLAR_CHANNELS.has(channel)) return;
    set({ solarChannel: channel });
  },
  setSolarCutawayAngleDeg: (angle) => {
    if (angle !== 0 && angle !== 90 && angle !== 180) return;
    set({ solarCutawayAngleDeg: angle });
  },
  setSolarHelioPMode: (mode) => {
    if (!VALID_SOLAR_PMODES.has(mode)) return;
    set({ solarHelioPMode: mode });
  },
  setSolarCycleYear: (year) => {
    if (year === null) {
      set({ solarCycleYear: null });
      return;
    }
    set({
      solarCycleYear: clampNumber(
        year,
        SANDBOX_BOUNDS.solarCycleYear[0],
        SANDBOX_BOUNDS.solarCycleYear[1],
        0
      ),
    });
  },
  setParkerSpiralEnabled: (enabled) => set({ parkerSpiralEnabled: Boolean(enabled) }),
  setSolarWindSpeedKms: (speed) =>
    set({
      solarWindSpeedKms: clampNumber(
        speed,
        SANDBOX_BOUNDS.solarWindSpeedKms[0],
        SANDBOX_BOUNDS.solarWindSpeedKms[1],
        450
      ),
    }),
  setHcsTiltDeg: (tiltDeg) =>
    set({
      hcsTiltDeg: clampNumber(
        tiltDeg,
        SANDBOX_BOUNDS.hcsTiltDeg[0],
        SANDBOX_BOUNDS.hcsTiltDeg[1],
        15
      ),
    }),
  setShowEarthOrbitalPass: (show) => set({ showEarthOrbitalPass: Boolean(show) }),
  setEarthOrbitShellFilter: (filter) => {
    if (!VALID_EARTH_ORBIT_FILTERS.has(filter)) return;
    set({ earthOrbitShellFilter: filter });
  },
  clearTransientTools: () =>
    set({
      impactClickArmed: false,
      geodesicPickArmed: false,
      earthTelescopeOpen: false,
      grandTourActive: false,
    }),
}));
