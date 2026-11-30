import { create } from 'zustand';
import type { SpectralBand } from '@/simulation/cosmic/SpectralBandsPhysics';
import {
  LANIAKEA_TIER_META,
  redshiftZToSlider,
  type ExtragalacticScaleTier,
} from '@/simulation/cosmic/CosmologyLabPhysics';
import type { InjectedOrbitInstance } from '@/engine/ephemeris/PorkchopKeplerPhysics';
import type { CosmosTourStopV1 } from '@/engine/share/CosmosUrlCodec';
import type { SonificationSourceId } from '@/simulation/cosmic/DataSonificationEngine';
import type {
  SanctuaryHairId,
  SanctuaryOutfitId,
  SanctuaryPetId,
  CosmicTalentKey,
  CosmicTalents,
  WorkshopGameKey,
} from '@/engine/progression/cosmicPrestigeMath';
import { HarmonicesMundiSynth, type HarmonicesScaleId } from '@/engine/audio/HarmonicesMundiSynth';
import {
  SPACE_GAMES_STORAGE_KEY,
  createDefaultSpaceGamesProgress,
  getMechUpgradeCost,
  getMinerUpgradeCost,
  useSpaceGamesStore,
  type ActiveSpaceGame,
  type GameRank,
  type GameResultPayload,
  type MechPaintId,
  type MechUpgradeKey,
  type MinerUpgradeKey,
  type OdysseyWorldId,
  type RacingTrackId,
  type SpaceGamesProgress,
} from './useSpaceGamesStore';
import { usePassportStore, type CosmicPassportTab } from './usePassportStore';

export {
  SPACE_GAMES_STORAGE_KEY,
  createDefaultSpaceGamesProgress,
  getMechUpgradeCost,
  getMinerUpgradeCost,
  type ActiveSpaceGame,
  type CosmicPassportTab,
  type GameRank,
  type GameResultPayload,
  type MechPaintId,
  type MechUpgradeKey,
  type MinerUpgradeKey,
  type OdysseyWorldId,
  type RacingTrackId,
  type SpaceGamesProgress,
};

import {
  DEFAULT_NEXT_GEN_LAB_MODE,
  type NextGenLabModeId,
} from '@/simulation/cosmic/AdvancedAstrophysicsEngine';
import type { ExtendedSurfaceId } from '@/scenes/Surfaces/ExtendedSurfacesScene';
import type { HistoricProbeId } from '@/engine/ephemeris/SpacecraftEphemeris';
import type { ExoplanetSystemId } from '@/data/exoplanetSystemsCatalog';
import type { EarthObservatoryId } from '@/scenes/CosmicLabs/SolarAndPlanetary/EarthObservatoryScene';
import type { SkyCoordGridMode } from '@/simulation/ephemeris/AxialPrecessionPhysics';
import type { GalaxyLandmarkId } from '@/data/milkyWayAtlasData';
import type { SlingshotPresetId } from '@/engine/ephemeris/GravityAssistPhysics';
import type {
  SpacecraftInteriorSubMode,
  SpacecraftSubModeInput,
} from '@/simulation/cosmic/SpacecraftInteriorPhysics';
import type { EdlScenarioId } from '@/simulation/cosmic/EdlDescentPhysics';
import type {
  CryoBioSubMode,
  CryoOceanWorldId,
} from '@/simulation/cosmic/SubsurfaceOceanPhysics';
import type {
  MultiMessengerModeInput,
  MultiMessengerSubMode,
} from '@/simulation/cosmic/MultiMessengerPhysics';
import type { CometBolideSubMode } from '@/simulation/cosmic/CometBolidePhysics';

export type {
  CosmicTalentKey,
  CosmicTalents,
  HarmonicesScaleId,
  WorkshopGameKey,
  NextGenLabModeId,
  ExtendedSurfaceId,
  HistoricProbeId,
  ExoplanetSystemId,
  EarthObservatoryId,
  SkyCoordGridMode,
  GalaxyLandmarkId,
  SlingshotPresetId,
  SpacecraftInteriorSubMode,
  SpacecraftSubModeInput,
  EdlScenarioId,
  CryoBioSubMode,
  CryoOceanWorldId,
  MultiMessengerModeInput,
  MultiMessengerSubMode,
  CometBolideSubMode,
};

const VALID_EXOPLANET_SYSTEM_IDS: ReadonlySet<ExoplanetSystemId> = new Set([
  'alpha_centauri',
  'j1407_system',
  'wasp_76',
  'kepler_186',
  'psr_b1257',
]);
const VALID_EARTH_OBSERVATORY_IDS: ReadonlySet<EarthObservatoryId> = new Set([
  'mauna_kea',
  'atacama_alma',
  'svalbard',
]);
const VALID_SKY_COORD_GRID_MODES: ReadonlySet<SkyCoordGridMode> = new Set([
  'off',
  'equatorial',
  'ecliptic',
  'galactic',
]);
const VALID_GALAXY_LANDMARK_IDS: ReadonlySet<GalaxyLandmarkId> = new Set([
  'sgr_a_star',
  'sol_system',
  'alpha_centauri',
  'j1407_system',
  'wasp_76',
  'kepler_186',
  'psr_b1257',
  'orion_m42',
  'crab_m1',
  'eagle_m16',
  'eta_carinae',
  'cygnus_x1',
  'omega_centauri',
  'hercules_m13',
]);
const VALID_SLINGSHOT_PRESET_IDS: ReadonlySet<SlingshotPresetId> = new Set([
  'voyager_2',
  'cassini_vvejga',
  'juice',
  'solar_oberth',
]);
const VALID_SPACECRAFT_SUB_MODES: ReadonlySet<string> = new Set([
  'iss_cupola',
  'jwst_tma',
  'jwst_optical_bench',
]);
const VALID_EDL_MISSION_IDS: ReadonlySet<EdlScenarioId> = new Set([
  'apollo_artemis_lunar',
  'mars_skycrane_edl',
  'titan_huygens_chute',
]);
const VALID_CRYO_BIO_SUB_MODES: ReadonlySet<CryoBioSubMode> = new Set([
  'cryo_ocean_dive',
  'jwst_transmission_retrieval',
]);
const VALID_CRYO_WORLD_IDS: ReadonlySet<CryoOceanWorldId> = new Set([
  'europa',
  'enceladus',
  'titan',
]);
const VALID_MULTI_MESSENGER_SUB_MODES: ReadonlySet<string> = new Set([
  'eht_vlbi',
  'eht_vlbi_synthesis',
  'gw_sky_triangulation',
  'icecube_neutrino',
]);
const VALID_COMET_BOLIDE_SUB_MODES: ReadonlySet<string> = new Set([
  'comet_nucleus',
  'nucleus_rosetta',
  'meteoroid_stream',
  'bolide_entry',
]);

export type CameraMode = 'ORBIT' | 'FREE_FLIGHT' | 'CINEMATIC' | 'FOCUSING' | 'TRANSITIONING' | 'GALAXY';
export type QualityTier = 'AUTO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';
export type ActiveSurface = 'none' | 'mars' | 'moon' | 'europa' | 'titan';
export type AnyActiveSurface = ActiveSurface | ExtendedSurfaceId;
export type ActiveCosmicLab =
  | 'none'
  | 'eclipse'
  | 'binary_merger'
  | 'stellar_lab'
  | 'planetarium'
  | 'nbody_sandbox'
  | 'mars_terraform'
  | 'planetary_cutaway'
  | 'planetary_defense'
  | 'trappist_exoplanets'
  | 'dyson_megastructure'
  | 'relativity_lab'
  | 'kessler_leo'
  | 'magnetar_frb'
  | 'lagrange_trojans'
  | 'kirkwood_yarkovsky'
  | 'heliosphere_voyager'
  | 'kilonova_rprocess'
  | 'quasar_agn_jet'
  | 'roche_tidal_rings'
  | 'dark_matter_halo'
  | 'laniakea_cosmic_web'
  | 'stellar_parallax_3d'
  | 'next_gen_astrophysics'
  | 'exoplanet_atlas'
  | 'earth_observatory'
  | 'spacecraft_interiors'
  | 'edl_descent'
  | 'subsurface_cryo_ocean'
  | 'multi_messenger'
  | 'comet_bolide';
export type SpectralCompareMode = 'single' | 'split' | 'loupe';
export type AlignmentScanMode = 'opposition' | 'conjunction_solar' | 'quadrature' | 'perihelion';
export type LagrangeSubMode = 'trojan_tadpole' | 'halo_l2' | 'horseshoe_swap';
export type KirkwoodViewMode = 'belt_resonances' | 'thermal_asteroid';
export type KirkwoodResonanceId = 'none' | '3:1' | '5:2' | '7:3' | '2:1';
export type MissionDestination = 'moon' | 'mars' | 'jupiter' | 'saturn';
export type EclipseViewMode = 'solar_ground' | 'solar_orbit' | 'lunar_blood';
export type StellarLabTab = 'nebula' | 'lifecycle';
export type StellarNebulaId = 'pillars' | 'crab';
export type MeteorShowerId = 'none' | 'perseids' | 'geminids';
export type TelescopeTargetId = 'none' | 'saturn' | 'jupiter' | 'orion_m42';
export type NBodyPresetId = 'trisolaris' | 'figure8' | 'binary_tatooine' | 'custom_solar';
export type CutawayBodyId = 'earth' | 'sun' | 'jupiter' | 'europa' | 'neutron_star';
export type DefenseMethodId = 'kinetic_dart' | 'gravity_tractor' | 'laser_ablation';
export type TrappistPlanetId = 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h';
export type TrappistViewMode = 'system' | 'surface_e';
export type DysonMode = 'dyson_swarm' | 'oneill_cylinder';
export type RelativityTab = 'dilation_lensing' | 'bh_dive';
export type MegaHubCategory = 'all' | 'physics' | 'surfaces' | 'planets' | 'deep_space' | 'tools';

export interface PlanetaryEventBurst {
  eventId: string;
  nonce: number;
  triggeredAt: number;
}

export interface SavedCameraBookmark {
  id: string;
  name: string;
  targetId: string | null;
  position: [number, number, number];
  target: [number, number, number];
  offset?: [number, number, number];
  createdAt: number;
}

const BOOKMARKS_STORAGE_KEY = 'universe_vip_bookmarks';
const MAX_SAVED_BOOKMARKS = 8;
export const RECENT_EXPERIENCES_STORAGE_KEY = 'universe_recent_experiences';
const MAX_RECENT_EXPERIENCES = 4;

function readRecentStorage(): string[] {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return [];
  }
  try {
    const raw = localStorage.getItem(RECENT_EXPERIENCES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_RECENT_EXPERIENCES);
  } catch {
    return [];
  }
}

function writeRecentStorage(items: string[]): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return;
  }
  try {
    localStorage.setItem(RECENT_EXPERIENCES_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function isTuple3(val: unknown): val is [number, number, number] {
  return (
    Array.isArray(val) &&
    val.length === 3 &&
    val.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

function syncReducedMotionDOM(enabled: boolean): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.reducedMotion = String(enabled);
  }
}

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    const prefers = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    syncReducedMotionDOM(prefers);
    return prefers;
  } catch {
    return false;
  }
}

function readBookmarksStorage(): SavedCameraBookmark[] {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return [];
  }
  try {
    const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SavedCameraBookmark => {
        if (!item || typeof item !== 'object') return false;
        const rec = item as Record<string, unknown>;
        return (
          typeof rec.id === 'string' &&
          typeof rec.name === 'string' &&
          (rec.targetId === null || typeof rec.targetId === 'string') &&
          isTuple3(rec.position) &&
          isTuple3(rec.target) &&
          (rec.offset === undefined || isTuple3(rec.offset))
        );
      })
      .slice(0, MAX_SAVED_BOOKMARKS);
  } catch {
    return [];
  }
}

function writeBookmarksStorage(bookmarks: SavedCameraBookmark[]): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return;
  }
  try {
    localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(bookmarks));
  } catch {
    // Ignore storage quota errors
  }
}

export interface AppState {
  // Navigation & Camera
  cameraMode: CameraMode;
  targetId: string | null;
  hoveredId: string | null;

  // Simulation Clock
  timeScale: number;
  isPaused: boolean;

  // Modes & Experiences
  activeTour: boolean;
  tourIndex: number;
  photoMode: boolean;
  photoExposure: number;
  scienceMode: boolean;
  compareMode: boolean;
  comparePlanetA: string;
  comparePlanetB: string;
  compareTrueSize: boolean;
  scaleExplorer: boolean;
  scaleStep: number;

  // Visuals & Settings
  graphicsQuality: QualityTier;
  detectedGPUTier: number;
  isTabHidden: boolean;
  showOrbits: boolean;
  showLabels: boolean;
  showStarMap: boolean;
  showRadar: boolean;
  savedBookmarks: SavedCameraBookmark[];
  soundEnabled: boolean;
  reducedMotion: boolean;

  // Modals & Panels
  isDevOverlayOpen: boolean;
  isCommandPaletteOpen: boolean;
  isSettingsOpen: boolean;

  // Cinema & Orbital Harmony (Phase 1)
  cinemaMode: boolean;
  cinemaShot: 'ORBITAL_DRIFT' | 'RING_SKI' | 'SLINGSHOT' | 'AUTO';
  harmonicesMundi: boolean;

  // Surface & Re-entry (Phase 2 & Cosmic Expansion: Mars, Moon, Europa, Titan + 6 Extended Worlds)
  activeSurface: AnyActiveSurface;
  reEntryActive: boolean;

  // Immersive Planetary Event Surface Stage (SPEC-010)
  activeEventSurfaceId: string | null;
  selectedLandingSiteId: string | null;
  aerostatBodyId: string | null;

  // Exosystem & Wormhole (Phase 3)
  inExoSystem: boolean;

  // Cosmic Observatory Expansion (Phase 5: 7 Offline Interactive Features)
  activeCosmicLab: ActiveCosmicLab;
  solarStormActive: boolean;
  solarStormIntensity: number;
  solarStormCmeNonce: number;
  missionPlannerOpen: boolean;
  missionDestination: MissionDestination;
  missionGravityAssist: boolean;
  missionLaunching: boolean;
  eclipseMode: EclipseViewMode;
  eclipsePhase: number;
  eclipsePlaying: boolean;
  mergerPlaying: boolean;
  mergerProgress: number;
  mergerNonce: number;
  stellarLabTab: StellarLabTab;
  stellarNebulaId: StellarNebulaId;
  stellarMassSolar: number;
  stellarAgeProgress: number;
  planetariumCityId: string;
  planetariumLatDeg: number;
  planetariumLonDeg: number;
  planetariumUtcHours: number;
  planetariumMeteorShower: MeteorShowerId;
  planetariumTelescopeTarget: TelescopeTargetId;

  // Wave 2 Observatory Mega-Hub & 8 Interactive Labs
  recentExperiences: string[];
  nbodyPreset: NBodyPresetId;
  nbodyPlaying: boolean;
  nbodyShowHabitable: boolean;
  nbodyShowRoche: boolean;
  nbodyLaunchSpeed: number;
  nbodySpawnNonce: number;
  nbodyResetNonce: number;
  terraformYears: number;
  terraformMirrors: boolean;
  terraformGhg: boolean;
  terraformComets: boolean;
  cutawayBody: CutawayBodyId;
  cutawayAngleDeg: number;
  cutawaySelectedLayer: number;
  defenseMethod: DefenseMethodId;
  defenseLeadDays: number;
  defenseLaunched: boolean;
  defenseResetNonce: number;
  trappistSelectedPlanet: TrappistPlanetId;
  trappistViewMode: TrappistViewMode;
  trappistPlaying: boolean;
  dysonMode: DysonMode;
  dysonCompletion: number;
  relativityTab: RelativityTab;
  relativityVelocityC: number;
  relativityRadiusRs: number;
  relativityLensOffset: number;
  relativityDiveProgress: number;
  relativityDivePlaying: boolean;
  kesslerCascadeLevel: number;
  kesslerTriggered: boolean;
  kesslerPlaying: boolean;

  // Wave 3 Niche Cosmic Phenomena & J2000 Alignment Time-Machine
  alignmentObservatoryOpen: boolean;
  alignmentPrimaryId: string;
  alignmentTargetId: string;
  alignmentScanMode: AlignmentScanMode;
  magnetarLogB: number;
  magnetarTwistDeg: number;
  magnetarDM: number;
  magnetarQuakeNonce: number;
  lagrangeMu: number;
  lagrangeSubMode: LagrangeSubMode;
  lagrangeShowPotential: boolean;
  kirkwoodViewMode: KirkwoodViewMode;
  kirkwoodResonance: KirkwoodResonanceId;
  kirkwoodObliquityDeg: number;
  kirkwoodDiameterKm: number;
  kirkwoodYorpTorque: number;
  heliosphereProbeAU: number;
  heliosphereSolarWindPressure: number;
  heliosphereInterstellarB: number;

  // Wave 4 Multi-Spectral Observatory & 4 Deep-Cosmos Interactive Labs
  spectralBand: SpectralBand;
  kilonovaDays: number;
  kilonovaLanthanide: number;
  kilonovaEjectaSolar: number;
  quasarBetaC: number;
  quasarViewingDeg: number;
  quasarMassBil: number;
  rochePrimaryDensity: number;
  rocheSatDensity: number;
  rocheOrbitRadii: number;
  dmRadiusKpc: number;
  dmDiskMass10Solar: number;
  dmHaloVirial10Solar: number;
  dmConcentration: number;

  // Wave 9 Extragalactic Laniakea, Cosmic Web & Planck CMB Horizon
  laniakeaScaleTier: ExtragalacticScaleTier;
  laniakeaSelectedNodeId: string;
  laniakeaRedshiftSlider: number;
  laniakeaHubbleH0: 67.4 | 73.0;
  laniakeaCmbMultipole: number;
  laniakeaShowFlow: boolean;
  laniakeaShowCmb: boolean;

  // Wave 10 Deep Astronomy & UI Suite (#2–#7)
  lightSpeedDsnOpen: boolean;
  dsnOriginId: 'sun' | 'earth';
  dsnTargetId: string;
  dsnPulsePlaying: boolean;
  dsnPulseWarp: 1 | 60 | 600;
  dsnPhotonCamActive: boolean;
  dsnPulseResetNonce: number;
  spectralCompareMode: SpectralCompareMode;
  secondarySpectralBand: SpectralBand;
  spectralSplitRatio: number;
  spectralLoupeNorm: [number, number];
  injectedOrbits: InjectedOrbitInstance[];
  parallaxConstellationId: string;
  parallaxOffsetPc: number;
  parallaxAnnualMotion: boolean;
  parallaxDepthMode: 'true' | 'sqrt';
  storyStudioOpen: boolean;
  customTourStops: CosmosTourStopV1[];
  customTourActive: boolean;
  sonificationOpen: boolean;
  sonificationSource: SonificationSourceId;
  sonificationPlaying: boolean;
  sonificationPhase: number;

  // Sandbox & Cataclysms (Phase 4)
  isSandboxOpen: boolean;
  activeMeteor: boolean;
  activeTidal: boolean;
  activeSupernova: boolean;

  // AI TARS Copilot (Phase 4)
  isTarsOpen: boolean;

  // Live Planetary Surface & Atmospheric Events (SPEC-009)
  planetaryEventsEnabled: boolean;
  planetaryEventIntensity: number;
  selectedPlanetaryEventId: string | null;
  planetaryEventBurst: PlanetaryEventBurst | null;

  // Space Game Hub (10 3D Space Games — Waves 5-26)
  activeSpaceGame: ActiveSpaceGame;
  gameHubOpen: boolean;
  gameProgress: SpaceGamesProgress;

  // Next-Gen Astrophysics & XR/Media/Passport (Waves 18-26)
  nextGenLabMode: NextGenLabModeId;
  webXrOpen: boolean;
  cosmicPassportOpen: boolean;
  cosmicPassportTab: 'passport' | 'almanac' | 'quiz';
  nightVisionRed: boolean;
  discoveredBodies: string[];
  harmonicesScale: HarmonicesScaleId;

  // Deep Space Fleet, Trojan/Kuiper & Magnetospheres (Waves 14-17)
  deepSpaceFleetOpen: boolean;
  showProbeTrails: boolean;
  selectedProbeId: HistoricProbeId | null;
  povLockedProbeId: HistoricProbeId | null;
  showTrojanKuiper: boolean;
  showMagnetospheres: boolean;

  // Waves 40..51: Exoplanet Atlas, Earth Observatories, Sky Precession, Galaxy Atlas, Slingshot, WebXR Tabletop & Spatial Audio
  exoplanetSystemId: ExoplanetSystemId;
  earthObservatoryId: EarthObservatoryId;
  skyCoordGridMode: SkyCoordGridMode;
  precessionYear: number;
  showPrecessionTrail: boolean;
  galaxyAtlasSelectedId: GalaxyLandmarkId | null;
  slingshotPresetId: SlingshotPresetId;
  slingshotFlybyAltitudeRadii: number;
  slingshotTabActive: boolean;
  webXrTabletopPreview: boolean;
  spatialAudioEnabled: boolean;

  // Waves 52..63: Spacecraft Interiors, EDL Descent, Cryo-Ocean & Biosignatures, Multi-Messenger, Comet & Bolide, Passport Badges
  spacecraftSubMode: SpacecraftInteriorSubMode;
  spacecraftInteriorMode: SpacecraftInteriorSubMode;
  edlMissionId: EdlScenarioId;
  cryoBioSubMode: CryoBioSubMode;
  cryoWorldId: CryoOceanWorldId;
  multiMessengerSubMode: MultiMessengerSubMode;
  multiMessengerMode: MultiMessengerSubMode;
  cometBolideSubMode: CometBolideSubMode;
  cometBolideStage: CometBolideSubMode;
  passportBadges: string[];

  // Actions
  setCameraMode: (mode: CameraMode) => void;
  setTargetId: (id: string | null) => void;
  setHoveredId: (id: string | null) => void;
  setTimeScale: (scale: number) => void;
  togglePause: () => void;

  startTour: () => void;
  stopTour: () => void;
  nextTourStep: () => void;
  prevTourStep: () => void;

  setPhotoMode: (enabled: boolean) => void;
  setPhotoExposure: (exposure: number) => void;
  setScienceMode: (enabled: boolean) => void;
  setCompareMode: (enabled: boolean) => void;
  setComparePlanets: (a: string, b: string) => void;
  toggleCompareTrueSize: () => void;

  setScaleExplorer: (enabled: boolean) => void;
  setScaleStep: (step: number) => void;

  setGraphicsQuality: (quality: QualityTier) => void;
  setDetectedGPUTier: (tier: number) => void;
  setTabHidden: (hidden: boolean) => void;
  toggleOrbits: () => void;
  toggleLabels: () => void;
  toggleStarMap: () => void;
  toggleRadar: () => void;
  loadCameraBookmarks: () => SavedCameraBookmark[];
  saveCameraBookmark: (input: {
    name: string;
    targetId: string | null;
    position: [number, number, number];
    target: [number, number, number];
    offset?: [number, number, number];
  }) => void;
  removeCameraBookmark: (id: string) => void;
  toggleSound: () => void;
  toggleReducedMotion: () => void;

  toggleDevOverlay: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;

  setCinemaMode: (enabled: boolean) => void;
  setCinemaShot: (shot: 'ORBITAL_DRIFT' | 'RING_SKI' | 'SLINGSHOT' | 'AUTO') => void;
  toggleHarmonicesMundi: () => void;

  setActiveSurface: (surf: AnyActiveSurface) => void;
  setReEntryActive: (active: boolean) => void;
  setActiveEventSurfaceId: (id: string | null) => void;
  setSelectedLandingSiteId: (id: string | null) => void;
  setAerostatBodyId: (id: string | null) => void;
  setInExoSystem: (inExo: boolean) => void;
  setSandboxOpen: (open: boolean) => void;
  setActiveMeteor: (active: boolean) => void;
  setActiveTidal: (active: boolean) => void;
  setActiveSupernova: (active: boolean) => void;
  setTarsOpen: (open: boolean) => void;

  // Cosmic Observatory Expansion Actions
  setActiveCosmicLab: (lab: ActiveCosmicLab) => void;
  setSolarStormActive: (active: boolean) => void;
  setSolarStormIntensity: (intensity: number) => void;
  triggerSolarStormCme: () => void;
  setMissionPlannerOpen: (open: boolean) => void;
  setMissionDestination: (dest: MissionDestination) => void;
  setMissionGravityAssist: (enabled: boolean) => void;
  setMissionLaunching: (launching: boolean) => void;
  setEclipseMode: (mode: EclipseViewMode) => void;
  setEclipsePhase: (phase: number) => void;
  setEclipsePlaying: (playing: boolean) => void;
  setMergerPlaying: (playing: boolean) => void;
  setMergerProgress: (progress: number) => void;
  replayMerger: () => void;
  setStellarLabTab: (tab: StellarLabTab) => void;
  setStellarNebulaId: (id: StellarNebulaId) => void;
  setStellarMassSolar: (mass: number) => void;
  setStellarAgeProgress: (progress: number) => void;
  setPlanetariumLocation: (cityId: string, latDeg: number, lonDeg: number) => void;
  setPlanetariumUtcHours: (hours: number) => void;
  setPlanetariumMeteorShower: (shower: MeteorShowerId) => void;
  setPlanetariumTelescopeTarget: (target: TelescopeTargetId) => void;

  // Wave 2 Observatory Mega-Hub & 8 Interactive Labs Actions
  loadRecentExperiences: () => string[];
  recordRecentExperience: (id: string) => void;
  setNBodyPreset: (preset: NBodyPresetId) => void;
  setNBodyPlaying: (playing: boolean) => void;
  setNBodyShowHabitable: (show: boolean) => void;
  setNBodyShowRoche: (show: boolean) => void;
  setNBodyLaunchSpeed: (speed: number) => void;
  triggerNBodySpawn: () => void;
  resetNBody: () => void;
  setTerraformYears: (years: number) => void;
  setTerraformMirrors: (enabled: boolean) => void;
  setTerraformGhg: (enabled: boolean) => void;
  setTerraformComets: (enabled: boolean) => void;
  setCutawayBody: (body: CutawayBodyId) => void;
  setCutawayAngleDeg: (deg: number) => void;
  setCutawaySelectedLayer: (idx: number) => void;
  setDefenseMethod: (method: DefenseMethodId) => void;
  setDefenseLeadDays: (days: number) => void;
  setDefenseLaunched: (launched: boolean) => void;
  resetDefense: () => void;
  setTrappistSelectedPlanet: (planet: TrappistPlanetId) => void;
  setTrappistViewMode: (mode: TrappistViewMode) => void;
  setTrappistPlaying: (playing: boolean) => void;
  setDysonMode: (mode: DysonMode) => void;
  setDysonCompletion: (completion: number) => void;
  setRelativityTab: (tab: RelativityTab) => void;
  setRelativityVelocityC: (v: number) => void;
  setRelativityRadiusRs: (r: number) => void;
  setRelativityLensOffset: (offset: number) => void;
  setRelativityDiveProgress: (progress: number) => void;
  setRelativityDivePlaying: (playing: boolean) => void;
  setKesslerCascadeLevel: (level: number) => void;
  setKesslerTriggered: (triggered: boolean) => void;
  setKesslerPlaying: (playing: boolean) => void;

  // Wave 3 Niche Cosmic Phenomena & Alignment Actions
  setAlignmentObservatoryOpen: (open: boolean) => void;
  setAlignmentPrimaryId: (id: string) => void;
  setAlignmentTargetId: (id: string) => void;
  setAlignmentScanMode: (mode: AlignmentScanMode) => void;
  setMagnetarLogB: (logB: number) => void;
  setMagnetarTwistDeg: (deg: number) => void;
  setMagnetarDM: (dm: number) => void;
  triggerMagnetarQuake: () => void;
  setLagrangeMu: (mu: number) => void;
  setLagrangeSubMode: (mode: LagrangeSubMode) => void;
  setLagrangeShowPotential: (show: boolean) => void;
  setKirkwoodViewMode: (mode: KirkwoodViewMode) => void;
  setKirkwoodResonance: (res: KirkwoodResonanceId) => void;
  setKirkwoodObliquityDeg: (deg: number) => void;
  setKirkwoodDiameterKm: (km: number) => void;
  setKirkwoodYorpTorque: (torque: number) => void;
  setHeliosphereProbeAU: (au: number) => void;
  setHeliosphereSolarWindPressure: (p: number) => void;
  setHeliosphereInterstellarB: (b: number) => void;

  // Wave 4 Actions
  setSpectralBand: (band: SpectralBand) => void;
  setKilonovaDays: (days: number) => void;
  setKilonovaLanthanide: (frac: number) => void;
  setKilonovaEjectaSolar: (mass: number) => void;
  setQuasarBetaC: (beta: number) => void;
  setQuasarViewingDeg: (deg: number) => void;
  setQuasarMassBil: (mass: number) => void;
  setRochePrimaryDensity: (rho: number) => void;
  setRocheSatDensity: (rho: number) => void;
  setRocheOrbitRadii: (r: number) => void;
  setDmRadiusKpc: (r: number) => void;
  setDmDiskMass10Solar: (m: number) => void;
  setDmHaloVirial10Solar: (m: number) => void;
  setDmConcentration: (c: number) => void;

  // Wave 9 Actions
  setLaniakeaScaleTier: (tier: ExtragalacticScaleTier) => void;
  setLaniakeaSelectedNodeId: (id: string) => void;
  setLaniakeaRedshiftSlider: (val: number) => void;
  setLaniakeaHubbleH0: (h0: 67.4 | 73.0) => void;
  setLaniakeaCmbMultipole: (l: number) => void;
  setLaniakeaShowFlow: (show: boolean) => void;
  setLaniakeaShowCmb: (show: boolean) => void;

  // Wave 10 Actions
  setLightSpeedDsnOpen: (open: boolean) => void;
  setDsnOriginId: (origin: 'sun' | 'earth') => void;
  setDsnTargetId: (id: string) => void;
  setDsnPulsePlaying: (playing: boolean) => void;
  setDsnPulseWarp: (warp: 1 | 60 | 600) => void;
  setDsnPhotonCamActive: (active: boolean) => void;
  triggerDsnPulseReset: () => void;
  setSpectralCompareMode: (mode: SpectralCompareMode) => void;
  setSecondarySpectralBand: (band: SpectralBand) => void;
  setSpectralSplitRatio: (ratio: number) => void;
  setSpectralLoupeNorm: (pos: [number, number]) => void;
  injectCustomOrbit: (item: InjectedOrbitInstance) => boolean;
  clearInjectedOrbits: () => void;
  setParallaxConstellationId: (id: string) => void;
  setParallaxOffsetPc: (pc: number) => void;
  setParallaxAnnualMotion: (enabled: boolean) => void;
  setParallaxDepthMode: (mode: 'true' | 'sqrt') => void;
  setStoryStudioOpen: (open: boolean) => void;
  setCustomTourStops: (stops: CosmosTourStopV1[]) => void;
  addCustomTourStop: (stop: CosmosTourStopV1) => boolean;
  removeCustomTourStop: (index: number) => void;
  startCustomTour: () => void;
  setSonificationOpen: (open: boolean) => void;
  setSonificationSource: (src: SonificationSourceId) => void;
  setSonificationPlaying: (playing: boolean) => void;
  setSonificationPhase: (phase: number) => void;

  // Live Planetary Surface & Atmospheric Events Actions
  setPlanetaryEventsEnabled: (enabled: boolean) => void;
  setPlanetaryEventIntensity: (intensity: number) => void;
  setSelectedPlanetaryEventId: (eventId: string | null) => void;
  triggerPlanetaryEventBurst: (eventId: string) => void;

  // Space Game Hub Actions
  setActiveSpaceGame: (game: ActiveSpaceGame) => void;
  setGameHubOpen: (open: boolean) => void;
  loadSpaceGamesProgress: () => SpaceGamesProgress;
  recordGameResult: (game: Exclude<ActiveSpaceGame, 'none'>, payload: GameResultPayload) => void;
  purchaseMechUpgrade: (key: MechUpgradeKey) => boolean;
  purchaseMinerUpgrade: (key: MinerUpgradeKey) => boolean;
  setMechPaint: (paint: MechPaintId) => void;
  setSanctuaryCustomization: (patch: { outfit?: SanctuaryOutfitId; hair?: SanctuaryHairId; pet?: SanctuaryPetId }) => void;
  performCosmicPrestige: () => boolean;
  purchaseCosmicTalent: (key: CosmicTalentKey) => boolean;
  purchaseWorkshopUpgrade: (game: WorkshopGameKey, key: string) => boolean;
  purchaseSanctuaryLotusItem: (itemId: string, costLotus: number) => boolean;
  resetGameProgress: () => void;

  // Next-Gen Astrophysics & XR/Media/Passport Actions
  setNextGenLabMode: (mode: NextGenLabModeId) => void;
  setWebXrOpen: (open: boolean) => void;
  setCosmicPassportOpen: (open: boolean, tab?: 'passport' | 'almanac' | 'quiz') => void;
  setNightVisionRed: (enabled: boolean) => void;
  recordDiscoveredBody: (id: string) => void;
  setHarmonicesScale: (scale: HarmonicesScaleId) => void;

  // Deep Space Fleet, Trojan/Kuiper & Magnetospheres Actions
  setDeepSpaceFleetOpen: (open: boolean) => void;
  setShowProbeTrails: (show: boolean) => void;
  setSelectedProbeId: (id: HistoricProbeId | null) => void;
  setPovLockedProbeId: (id: HistoricProbeId | null) => void;
  toggleTrojanKuiper: () => void;
  toggleMagnetospheres: () => void;

  // Waves 40..51 Actions
  setExoplanetSystemId: (id: ExoplanetSystemId) => void;
  setEarthObservatoryId: (id: EarthObservatoryId) => void;
  setSkyCoordGridMode: (mode: SkyCoordGridMode) => void;
  setPrecessionYear: (year: number) => void;
  setShowPrecessionTrail: (show: boolean) => void;
  setGalaxyAtlasSelectedId: (id: GalaxyLandmarkId | null) => void;
  setSlingshotPresetId: (id: SlingshotPresetId) => void;
  setSlingshotFlybyAltitudeRadii: (radii: number) => void;
  setSlingshotTabActive: (active: boolean) => void;
  setWebXrTabletopPreview: (enabled: boolean) => void;
  setSpatialAudioEnabled: (enabled: boolean) => void;

  // Waves 52..63 Actions
  setSpacecraftSubMode: (mode: SpacecraftSubModeInput) => void;
  setSpacecraftInteriorMode: (mode: SpacecraftSubModeInput) => void;
  setEdlMissionId: (id: EdlScenarioId) => void;
  setCryoBioSubMode: (mode: CryoBioSubMode) => void;
  setCryoWorldId: (id: CryoOceanWorldId) => void;
  setMultiMessengerSubMode: (mode: MultiMessengerModeInput) => void;
  setMultiMessengerMode: (mode: MultiMessengerModeInput) => void;
  setCometBolideSubMode: (mode: CometBolideSubMode | 'nucleus_rosetta') => void;
  setCometBolideStage: (mode: CometBolideSubMode | 'nucleus_rosetta') => void;
  recordPassportBadge: (badgeId: string) => void;
  recordPassportLab: (labId: string) => void;
  recordPassportSurface: (surfaceId: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  cameraMode: 'ORBIT',
  targetId: 'earth',
  hoveredId: null,

  timeScale: 1.0,
  isPaused: false,

  activeTour: false,
  tourIndex: 0,
  photoMode: false,
  photoExposure: 1.18,
  scienceMode: false,
  compareMode: false,
  comparePlanetA: 'earth',
  comparePlanetB: 'jupiter',
  compareTrueSize: false,
  scaleExplorer: false,
  scaleStep: 0,

  graphicsQuality: 'AUTO',
  detectedGPUTier: 2,
  isTabHidden: false,
  showOrbits: true,
  showLabels: true,
  showStarMap: true,
  showRadar: true,
  savedBookmarks: readBookmarksStorage(),
  soundEnabled: false,
  reducedMotion: getInitialReducedMotion(),

  isDevOverlayOpen: false,
  isCommandPaletteOpen: false,
  isSettingsOpen: false,

  cinemaMode: false,
  cinemaShot: 'AUTO',
  harmonicesMundi: false,

  activeSurface: 'none',
  reEntryActive: false,
  activeEventSurfaceId: null,
  selectedLandingSiteId: null,
  aerostatBodyId: null,
  inExoSystem: false,
  activeCosmicLab: 'none',
  solarStormActive: false,
  solarStormIntensity: 0.72,
  solarStormCmeNonce: 0,
  missionPlannerOpen: false,
  missionDestination: 'mars',
  missionGravityAssist: false,
  missionLaunching: false,
  eclipseMode: 'solar_ground',
  eclipsePhase: 0.5,
  eclipsePlaying: false,
  mergerPlaying: true,
  mergerProgress: 0.35,
  mergerNonce: 0,
  stellarLabTab: 'nebula',
  stellarNebulaId: 'pillars',
  stellarMassSolar: 1.0,
  stellarAgeProgress: 0.45,
  planetariumCityId: 'hanoi',
  planetariumLatDeg: 21.0285,
  planetariumLonDeg: 105.8542,
  planetariumUtcHours: 14.0,
  planetariumMeteorShower: 'perseids',
  planetariumTelescopeTarget: 'none',
  recentExperiences: readRecentStorage(),
  nbodyPreset: 'trisolaris',
  nbodyPlaying: true,
  nbodyShowHabitable: true,
  nbodyShowRoche: true,
  nbodyLaunchSpeed: 1.0,
  nbodySpawnNonce: 0,
  nbodyResetNonce: 0,
  terraformYears: 380,
  terraformMirrors: true,
  terraformGhg: true,
  terraformComets: true,
  cutawayBody: 'earth',
  cutawayAngleDeg: 95,
  cutawaySelectedLayer: 0,
  defenseMethod: 'kinetic_dart',
  defenseLeadDays: 180,
  defenseLaunched: false,
  defenseResetNonce: 0,
  trappistSelectedPlanet: 'e',
  trappistViewMode: 'system',
  trappistPlaying: true,
  dysonMode: 'dyson_swarm',
  dysonCompletion: 0.48,
  relativityTab: 'dilation_lensing',
  relativityVelocityC: 0.85,
  relativityRadiusRs: 3.5,
  relativityLensOffset: 0.14,
  relativityDiveProgress: 0.25,
  relativityDivePlaying: false,
  kesslerCascadeLevel: 0.28,
  kesslerTriggered: false,
  kesslerPlaying: true,
  alignmentObservatoryOpen: false,
  alignmentPrimaryId: 'earth',
  alignmentTargetId: 'mars',
  alignmentScanMode: 'opposition',
  magnetarLogB: 14.8,
  magnetarTwistDeg: 42,
  magnetarDM: 520,
  magnetarQuakeNonce: 0,
  lagrangeMu: 0.001,
  lagrangeSubMode: 'trojan_tadpole',
  lagrangeShowPotential: true,
  kirkwoodViewMode: 'belt_resonances',
  kirkwoodResonance: '3:1',
  kirkwoodObliquityDeg: 35,
  kirkwoodDiameterKm: 2.0,
  kirkwoodYorpTorque: 0.45,
  heliosphereProbeAU: 132,
  heliosphereSolarWindPressure: 1.0,
  heliosphereInterstellarB: 0.5,
  spectralBand: 'visible',
  kilonovaDays: 1.2,
  kilonovaLanthanide: 0.45,
  kilonovaEjectaSolar: 0.05,
  quasarBetaC: 0.985,
  quasarViewingDeg: 6.5,
  quasarMassBil: 2.5,
  rochePrimaryDensity: 687,
  rocheSatDensity: 930,
  rocheOrbitRadii: 2.05,
  dmRadiusKpc: 24,
  dmDiskMass10Solar: 6.0,
  dmHaloVirial10Solar: 120.0,
  dmConcentration: 11,
  laniakeaScaleTier: 'laniakea_flow',
  laniakeaSelectedNodeId: 'great_attractor',
  laniakeaRedshiftSlider: 0.08,
  laniakeaHubbleH0: 67.4,
  laniakeaCmbMultipole: 220,
  laniakeaShowFlow: true,
  laniakeaShowCmb: true,
  lightSpeedDsnOpen: false,
  dsnOriginId: 'sun',
  dsnTargetId: 'mars',
  dsnPulsePlaying: true,
  dsnPulseWarp: 60,
  dsnPhotonCamActive: false,
  dsnPulseResetNonce: 0,
  spectralCompareMode: 'single',
  secondarySpectralBand: 'xray',
  spectralSplitRatio: 0.5,
  spectralLoupeNorm: [0.5, 0.5],
  injectedOrbits: [],
  parallaxConstellationId: 'constellation_orion',
  parallaxOffsetPc: 0,
  parallaxAnnualMotion: false,
  parallaxDepthMode: 'sqrt',
  storyStudioOpen: false,
  customTourStops: [],
  customTourActive: false,
  sonificationOpen: false,
  sonificationSource: 'saturn_rings',
  sonificationPlaying: false,
  sonificationPhase: 0.2,
  isSandboxOpen: false,
  activeMeteor: false,
  activeTidal: false,
  activeSupernova: false,
  isTarsOpen: false,
  planetaryEventsEnabled: true,
  planetaryEventIntensity: 1.0,
  selectedPlanetaryEventId: null,
  planetaryEventBurst: null,
  activeSpaceGame: useSpaceGamesStore.getState().activeSpaceGame,
  gameHubOpen: useSpaceGamesStore.getState().gameHubOpen,
  gameProgress: useSpaceGamesStore.getState().gameProgress,
  nextGenLabMode: DEFAULT_NEXT_GEN_LAB_MODE,
  webXrOpen: false,
  cosmicPassportOpen: usePassportStore.getState().cosmicPassportOpen,
  cosmicPassportTab: usePassportStore.getState().cosmicPassportTab,
  nightVisionRed: usePassportStore.getState().nightVisionRed,
  discoveredBodies: usePassportStore.getState().discoveredBodies,
  harmonicesScale: 'pentatonic',
  deepSpaceFleetOpen: false,
  showProbeTrails: true,
  selectedProbeId: 'parker_solar_probe',
  povLockedProbeId: null,
  showTrojanKuiper: true,
  showMagnetospheres: true,

  exoplanetSystemId: 'alpha_centauri',
  earthObservatoryId: 'mauna_kea',
  skyCoordGridMode: 'off',
  precessionYear: 2000,
  showPrecessionTrail: false,
  galaxyAtlasSelectedId: null,
  slingshotPresetId: 'voyager_2',
  slingshotFlybyAltitudeRadii: 4.0,
  slingshotTabActive: false,
  webXrTabletopPreview: false,
  spatialAudioEnabled: false,

  spacecraftSubMode: 'iss_cupola',
  spacecraftInteriorMode: 'iss_cupola',
  edlMissionId: 'apollo_artemis_lunar',
  cryoBioSubMode: 'cryo_ocean_dive',
  cryoWorldId: 'europa',
  multiMessengerSubMode: 'eht_vlbi',
  multiMessengerMode: 'eht_vlbi',
  cometBolideSubMode: 'comet_nucleus',
  cometBolideStage: 'comet_nucleus',
  passportBadges: usePassportStore.getState().passportBadges,

  setCameraMode: (mode) => set({ cameraMode: mode }),
  setTargetId: (id) => set({ targetId: id }),
  setHoveredId: (id) => set({ hoveredId: id }),
  setTimeScale: (scale) => set({ timeScale: scale }),
  togglePause: () => set((state) => ({ isPaused: !state.isPaused })),

  startTour: () => set({ activeTour: true, tourIndex: 0, cameraMode: 'CINEMATIC' }),
  stopTour: () => set({ activeTour: false, cameraMode: 'ORBIT' }),
  nextTourStep: () => set((state) => ({ tourIndex: state.tourIndex + 1 })),
  prevTourStep: () => set((state) => ({ tourIndex: Math.max(0, state.tourIndex - 1) })),

  setPhotoMode: (enabled) => set({ photoMode: enabled }),
  setPhotoExposure: (exposure) => set({ photoExposure: exposure }),
  setScienceMode: (enabled) => set({ scienceMode: enabled }),
  setCompareMode: (enabled) => set({ compareMode: enabled }),
  setComparePlanets: (a, b) => set({ comparePlanetA: a, comparePlanetB: b }),
  toggleCompareTrueSize: () => set((state) => ({ compareTrueSize: !state.compareTrueSize })),

  setScaleExplorer: (enabled) => set({ scaleExplorer: enabled, scaleStep: 0 }),
  setScaleStep: (step) => set({ scaleStep: step }),

  setGraphicsQuality: (quality) => set({ graphicsQuality: quality }),
  setDetectedGPUTier: (tier) => set({ detectedGPUTier: tier }),
  setTabHidden: (hidden) => set({ isTabHidden: hidden }),
  toggleOrbits: () => set((state) => ({ showOrbits: !state.showOrbits })),
  toggleLabels: () => set((state) => ({ showLabels: !state.showLabels })),
  toggleStarMap: () => set((state) => ({ showStarMap: !state.showStarMap })),
  toggleRadar: () => set((state) => ({ showRadar: !state.showRadar })),
  loadCameraBookmarks: () => {
    const loaded = readBookmarksStorage();
    set({ savedBookmarks: loaded });
    return loaded;
  },
  saveCameraBookmark: (input) =>
    set((state) => {
      const entry: SavedCameraBookmark = {
        id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: input.name.trim() || 'VIP View',
        targetId: input.targetId,
        position: input.position,
        target: input.target,
        offset: input.offset,
        createdAt: Date.now(),
      };
      const next = [entry, ...state.savedBookmarks].slice(0, MAX_SAVED_BOOKMARKS);
      writeBookmarksStorage(next);
      return { savedBookmarks: next };
    }),
  removeCameraBookmark: (id) =>
    set((state) => {
      const next = state.savedBookmarks.filter((b) => b.id !== id);
      writeBookmarksStorage(next);
      return { savedBookmarks: next };
    }),
  toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
  toggleReducedMotion: () =>
    set((state) => {
      const next = !state.reducedMotion;
      syncReducedMotionDOM(next);
      return { reducedMotion: next };
    }),

  toggleDevOverlay: () => set((state) => ({ isDevOverlayOpen: !state.isDevOverlayOpen })),
  setCommandPaletteOpen: (open) => set({ isCommandPaletteOpen: open }),
  setSettingsOpen: (open) => set({ isSettingsOpen: open }),

  setCinemaMode: (enabled) => set({ cinemaMode: enabled }),
  setCinemaShot: (shot) => set({ cinemaShot: shot }),
  toggleHarmonicesMundi: () => set((state) => ({ harmonicesMundi: !state.harmonicesMundi })),

  setActiveSurface: (surf) => set({ activeSurface: surf }),
  setReEntryActive: (active) => set({ reEntryActive: active }),
  setActiveEventSurfaceId: (id) => set({ activeEventSurfaceId: id }),
  setInExoSystem: (inExo) => set({ inExoSystem: inExo }),
  setSandboxOpen: (open) => set({ isSandboxOpen: open }),
  setActiveMeteor: (active) => set({ activeMeteor: active }),
  setActiveTidal: (active) => set({ activeTidal: active }),
  setActiveSupernova: (active) => set({ activeSupernova: active }),
  setTarsOpen: (open) => set({ isTarsOpen: open }),

  setActiveCosmicLab: (lab) => set({ activeCosmicLab: lab }),
  setSolarStormActive: (active) => set({ solarStormActive: active }),
  setSolarStormIntensity: (intensity) =>
    set({ solarStormIntensity: Number.isFinite(intensity) ? Math.max(0.2, Math.min(1.0, intensity)) : 0.6 }),
  triggerSolarStormCme: () => set((state) => ({ solarStormCmeNonce: state.solarStormCmeNonce + 1 })),
  setMissionPlannerOpen: (open) => set({ missionPlannerOpen: open }),
  setMissionDestination: (dest) =>
    set((state) => ({
      missionDestination: dest,
      missionGravityAssist: dest === 'jupiter' || dest === 'saturn' ? state.missionGravityAssist : false,
      missionLaunching: false,
    })),
  setMissionGravityAssist: (enabled) => set({ missionGravityAssist: enabled }),
  setMissionLaunching: (launching) => set({ missionLaunching: launching }),
  setEclipseMode: (mode) => set({ eclipseMode: mode }),
  setEclipsePhase: (phase) =>
    set({ eclipsePhase: Number.isFinite(phase) ? Math.max(0, Math.min(1, phase)) : 0.5 }),
  setEclipsePlaying: (playing) => set({ eclipsePlaying: playing }),
  setMergerPlaying: (playing) => set({ mergerPlaying: playing }),
  setMergerProgress: (progress) =>
    set({ mergerProgress: Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0 }),
  replayMerger: () =>
    set((state) => ({ mergerProgress: 0, mergerPlaying: true, mergerNonce: state.mergerNonce + 1 })),
  setStellarLabTab: (tab) => set({ stellarLabTab: tab }),
  setStellarNebulaId: (id) => set({ stellarNebulaId: id }),
  setStellarMassSolar: (mass) =>
    set({ stellarMassSolar: Number.isFinite(mass) ? Math.max(0.5, Math.min(40, mass)) : 1.0 }),
  setStellarAgeProgress: (progress) =>
    set({ stellarAgeProgress: Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0.45 }),
  setPlanetariumLocation: (cityId, latDeg, lonDeg) =>
    set({
      planetariumCityId: cityId,
      planetariumLatDeg: Number.isFinite(latDeg) ? Math.max(-90, Math.min(90, latDeg)) : 21.0285,
      planetariumLonDeg: Number.isFinite(lonDeg) ? lonDeg : 105.8542,
    }),
  setPlanetariumUtcHours: (hours) =>
    set({ planetariumUtcHours: Number.isFinite(hours) ? ((hours % 24) + 24) % 24 : 14 }),
  setPlanetariumMeteorShower: (shower) => set({ planetariumMeteorShower: shower }),
  setPlanetariumTelescopeTarget: (target) => set({ planetariumTelescopeTarget: target }),

  // Wave 2 Observatory Mega-Hub & 8 Interactive Labs Actions
  loadRecentExperiences: () => {
    const loaded = readRecentStorage();
    set({ recentExperiences: loaded });
    return loaded;
  },
  recordRecentExperience: (id) =>
    set((state) => {
      const clean = id.trim();
      if (!clean) return state;
      const next = [clean, ...state.recentExperiences.filter((x) => x !== clean)].slice(
        0,
        MAX_RECENT_EXPERIENCES
      );
      writeRecentStorage(next);
      return { recentExperiences: next };
    }),
  setNBodyPreset: (preset) =>
    set((state) => ({ nbodyPreset: preset, nbodyResetNonce: state.nbodyResetNonce + 1 })),
  setNBodyPlaying: (playing) => set({ nbodyPlaying: playing }),
  setNBodyShowHabitable: (show) => set({ nbodyShowHabitable: show }),
  setNBodyShowRoche: (show) => set({ nbodyShowRoche: show }),
  setNBodyLaunchSpeed: (speed) =>
    set({ nbodyLaunchSpeed: Number.isFinite(speed) ? Math.max(0.6, Math.min(1.5, speed)) : 1.0 }),
  triggerNBodySpawn: () => set((state) => ({ nbodySpawnNonce: state.nbodySpawnNonce + 1 })),
  resetNBody: () => set((state) => ({ nbodyResetNonce: state.nbodyResetNonce + 1 })),
  setTerraformYears: (years) =>
    set({ terraformYears: Number.isFinite(years) ? Math.max(0, Math.min(1000, years)) : 0 }),
  setTerraformMirrors: (enabled) => set({ terraformMirrors: enabled }),
  setTerraformGhg: (enabled) => set({ terraformGhg: enabled }),
  setTerraformComets: (enabled) => set({ terraformComets: enabled }),
  setCutawayBody: (body) => set({ cutawayBody: body, cutawaySelectedLayer: 0 }),
  setCutawayAngleDeg: (deg) =>
    set({ cutawayAngleDeg: Number.isFinite(deg) ? Math.max(0, Math.min(180, deg)) : 95 }),
  setCutawaySelectedLayer: (idx) =>
    set({ cutawaySelectedLayer: Number.isFinite(idx) ? Math.max(0, Math.floor(idx)) : 0 }),
  setDefenseMethod: (method) => set({ defenseMethod: method, defenseLaunched: false }),
  setDefenseLeadDays: (days) =>
    set({ defenseLeadDays: Number.isFinite(days) ? Math.max(10, Math.min(365, days)) : 180 }),
  setDefenseLaunched: (launched) => set({ defenseLaunched: launched }),
  resetDefense: () =>
    set((state) => ({ defenseLaunched: false, defenseResetNonce: state.defenseResetNonce + 1 })),
  setTrappistSelectedPlanet: (planet) => set({ trappistSelectedPlanet: planet }),
  setTrappistViewMode: (mode) => set({ trappistViewMode: mode }),
  setTrappistPlaying: (playing) => set({ trappistPlaying: playing }),
  setDysonMode: (mode) => set({ dysonMode: mode }),
  setDysonCompletion: (completion) =>
    set({ dysonCompletion: Number.isFinite(completion) ? Math.max(0, Math.min(1, completion)) : 0.48 }),
  setRelativityTab: (tab) => set({ relativityTab: tab }),
  setRelativityVelocityC: (v) =>
    set({ relativityVelocityC: Number.isFinite(v) ? Math.max(0, Math.min(0.9999, v)) : 0.85 }),
  setRelativityRadiusRs: (r) =>
    set({ relativityRadiusRs: Number.isFinite(r) ? Math.max(1.01, Math.min(20, r)) : 3.5 }),
  setRelativityLensOffset: (offset) =>
    set({ relativityLensOffset: Number.isFinite(offset) ? Math.max(-1.5, Math.min(1.5, offset)) : 0.14 }),
  setRelativityDiveProgress: (progress) =>
    set({ relativityDiveProgress: Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0.25 }),
  setRelativityDivePlaying: (playing) => set({ relativityDivePlaying: playing }),
  setKesslerCascadeLevel: (level) =>
    set({ kesslerCascadeLevel: Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0.28 }),
  setKesslerTriggered: (triggered) => set({ kesslerTriggered: triggered }),
  setKesslerPlaying: (playing) => set({ kesslerPlaying: playing }),
  setAlignmentObservatoryOpen: (open) => set({ alignmentObservatoryOpen: open }),
  setAlignmentPrimaryId: (id) => set({ alignmentPrimaryId: id }),
  setAlignmentTargetId: (id) => set({ alignmentTargetId: id }),
  setAlignmentScanMode: (mode) => set({ alignmentScanMode: mode }),
  setMagnetarLogB: (logB) =>
    set({ magnetarLogB: Number.isFinite(logB) ? Math.max(13.5, Math.min(15.3, logB)) : 14.8 }),
  setMagnetarTwistDeg: (deg) =>
    set({ magnetarTwistDeg: Number.isFinite(deg) ? Math.max(0, Math.min(90, deg)) : 42 }),
  setMagnetarDM: (dm) =>
    set({ magnetarDM: Number.isFinite(dm) ? Math.max(50, Math.min(2500, dm)) : 520 }),
  triggerMagnetarQuake: () => set((state) => ({ magnetarQuakeNonce: state.magnetarQuakeNonce + 1 })),
  setLagrangeMu: (mu) =>
    set({ lagrangeMu: Number.isFinite(mu) ? Math.max(0.00001, Math.min(0.25, mu)) : 0.001 }),
  setLagrangeSubMode: (mode) => set({ lagrangeSubMode: mode }),
  setLagrangeShowPotential: (show) => set({ lagrangeShowPotential: show }),
  setKirkwoodViewMode: (mode) => set({ kirkwoodViewMode: mode }),
  setKirkwoodResonance: (res) => set({ kirkwoodResonance: res }),
  setKirkwoodObliquityDeg: (deg) =>
    set({ kirkwoodObliquityDeg: Number.isFinite(deg) ? Math.max(0, Math.min(180, deg)) : 35 }),
  setKirkwoodDiameterKm: (km) =>
    set({ kirkwoodDiameterKm: Number.isFinite(km) ? Math.max(0.2, Math.min(12, km)) : 2.0 }),
  setKirkwoodYorpTorque: (torque) =>
    set({ kirkwoodYorpTorque: Number.isFinite(torque) ? Math.max(0, Math.min(1, torque)) : 0.45 }),
  setHeliosphereProbeAU: (au) =>
    set({ heliosphereProbeAU: Number.isFinite(au) ? Math.max(10, Math.min(175, au)) : 132 }),
  setHeliosphereSolarWindPressure: (p) =>
    set({ heliosphereSolarWindPressure: Number.isFinite(p) ? Math.max(0.4, Math.min(2.0, p)) : 1.0 }),
  setHeliosphereInterstellarB: (b) =>
    set({ heliosphereInterstellarB: Number.isFinite(b) ? Math.max(0.2, Math.min(2.0, b)) : 0.5 }),
  setSpectralBand: (band) => set({ spectralBand: band }),
  setKilonovaDays: (days) =>
    set({ kilonovaDays: Number.isFinite(days) ? Math.max(0.1, Math.min(14, days)) : 1.2 }),
  setKilonovaLanthanide: (frac) =>
    set({ kilonovaLanthanide: Number.isFinite(frac) ? Math.max(0.05, Math.min(1.0, frac)) : 0.45 }),
  setKilonovaEjectaSolar: (mass) =>
    set({ kilonovaEjectaSolar: Number.isFinite(mass) ? Math.max(0.01, Math.min(0.15, mass)) : 0.05 }),
  setQuasarBetaC: (beta) =>
    set({ quasarBetaC: Number.isFinite(beta) ? Math.max(0.5, Math.min(0.998, beta)) : 0.985 }),
  setQuasarViewingDeg: (deg) =>
    set({ quasarViewingDeg: Number.isFinite(deg) ? Math.max(1, Math.min(85, deg)) : 6.5 }),
  setQuasarMassBil: (mass) =>
    set({ quasarMassBil: Number.isFinite(mass) ? Math.max(0.1, Math.min(40, mass)) : 2.5 }),
  setRochePrimaryDensity: (rho) =>
    set({ rochePrimaryDensity: Number.isFinite(rho) ? Math.max(500, Math.min(5500, rho)) : 687 }),
  setRocheSatDensity: (rho) =>
    set({ rocheSatDensity: Number.isFinite(rho) ? Math.max(400, Math.min(4000, rho)) : 930 }),
  setRocheOrbitRadii: (r) =>
    set({ rocheOrbitRadii: Number.isFinite(r) ? Math.max(1.2, Math.min(4.2, r)) : 2.05 }),
  setDmRadiusKpc: (r) =>
    set({ dmRadiusKpc: Number.isFinite(r) ? Math.max(2, Math.min(40, r)) : 24 }),
  setDmDiskMass10Solar: (m) =>
    set({ dmDiskMass10Solar: Number.isFinite(m) ? Math.max(1, Math.min(18, m)) : 6.0 }),
  setDmHaloVirial10Solar: (m) =>
    set({ dmHaloVirial10Solar: Number.isFinite(m) ? Math.max(20, Math.min(300, m)) : 120 }),
  setDmConcentration: (c) =>
    set({ dmConcentration: Number.isFinite(c) ? Math.max(4, Math.min(22, c)) : 11 }),
  setLaniakeaScaleTier: (tier) => {
    const meta = LANIAKEA_TIER_META[tier];
    set({
      laniakeaScaleTier: tier,
      laniakeaSelectedNodeId: meta.defaultNodeId,
      laniakeaRedshiftSlider: redshiftZToSlider(meta.defaultZ),
    });
  },
  setLaniakeaSelectedNodeId: (id) => set({ laniakeaSelectedNodeId: id }),
  setLaniakeaRedshiftSlider: (val) =>
    set({ laniakeaRedshiftSlider: Number.isFinite(val) ? Math.max(0, Math.min(1, val)) : 0.08 }),
  setLaniakeaHubbleH0: (h0) => set({ laniakeaHubbleH0: h0 }),
  setLaniakeaCmbMultipole: (l) =>
    set({ laniakeaCmbMultipole: Number.isFinite(l) ? Math.max(2, Math.min(2000, Math.round(l))) : 220 }),
  setLaniakeaShowFlow: (show) => set({ laniakeaShowFlow: show }),
  setLaniakeaShowCmb: (show) => set({ laniakeaShowCmb: show }),
  setLightSpeedDsnOpen: (open) => set({ lightSpeedDsnOpen: open }),
  setDsnOriginId: (origin) => set({ dsnOriginId: origin }),
  setDsnTargetId: (id) => set({ dsnTargetId: id }),
  setDsnPulsePlaying: (playing) => set({ dsnPulsePlaying: playing }),
  setDsnPulseWarp: (warp) => set({ dsnPulseWarp: warp }),
  setDsnPhotonCamActive: (active) => set({ dsnPhotonCamActive: active }),
  triggerDsnPulseReset: () => set((s) => ({ dsnPulseResetNonce: s.dsnPulseResetNonce + 1, dsnPulsePlaying: true })),
  setSpectralCompareMode: (mode) => set({ spectralCompareMode: mode }),
  setSecondarySpectralBand: (band) => set({ secondarySpectralBand: band }),
  setSpectralSplitRatio: (ratio) =>
    set({ spectralSplitRatio: Number.isFinite(ratio) ? Math.max(0.1, Math.min(0.9, ratio)) : 0.5 }),
  setSpectralLoupeNorm: (pos) =>
    set({
      spectralLoupeNorm: [
        Number.isFinite(pos[0]) ? Math.max(0.05, Math.min(0.95, pos[0])) : 0.5,
        Number.isFinite(pos[1]) ? Math.max(0.05, Math.min(0.95, pos[1])) : 0.5,
      ],
    }),
  injectCustomOrbit: (item) => {
    let added = false;
    set((state) => {
      if (state.injectedOrbits.length >= 5) return state;
      added = true;
      return { injectedOrbits: [...state.injectedOrbits, item] };
    });
    return added;
  },
  clearInjectedOrbits: () => set({ injectedOrbits: [] }),
  setParallaxConstellationId: (id) => set({ parallaxConstellationId: id }),
  setParallaxOffsetPc: (pc) =>
    set({ parallaxOffsetPc: Number.isFinite(pc) ? Math.max(0, Math.min(250, pc)) : 0 }),
  setParallaxAnnualMotion: (enabled) => set({ parallaxAnnualMotion: enabled }),
  setParallaxDepthMode: (mode) => set({ parallaxDepthMode: mode }),
  setStoryStudioOpen: (open) => set({ storyStudioOpen: open }),
  setCustomTourStops: (stops) => set({ customTourStops: stops.slice(0, 16) }),
  addCustomTourStop: (stop) => {
    let added = false;
    set((state) => {
      if (state.customTourStops.length >= 16) return state;
      added = true;
      return { customTourStops: [...state.customTourStops, stop] };
    });
    return added;
  },
  removeCustomTourStop: (index) =>
    set((state) => ({ customTourStops: state.customTourStops.filter((_, i) => i !== index) })),
  startCustomTour: () =>
    set((state) =>
      state.customTourStops.length > 0
        ? { activeTour: true, customTourActive: true, tourIndex: 0, storyStudioOpen: false, cameraMode: 'CINEMATIC' }
        : state
    ),
  setSonificationOpen: (open) => set({ sonificationOpen: open }),
  setSonificationSource: (src) => set({ sonificationSource: src }),
  setSonificationPlaying: (playing) => set({ sonificationPlaying: playing }),
  setSonificationPhase: (phase) =>
    set({ sonificationPhase: Number.isFinite(phase) ? Math.max(0, Math.min(1, phase)) : 0 }),
  setPlanetaryEventsEnabled: (enabled) => set({ planetaryEventsEnabled: enabled }),
  setPlanetaryEventIntensity: (intensity) =>
    set({
      planetaryEventIntensity: Number.isFinite(intensity)
        ? Math.max(0.6, Math.min(1.6, intensity))
        : 1.0,
    }),
  setSelectedPlanetaryEventId: (eventId) => set({ selectedPlanetaryEventId: eventId }),
  triggerPlanetaryEventBurst: (eventId) =>
    set((state) => ({
      planetaryEventBurst: {
        eventId,
        nonce: (state.planetaryEventBurst?.nonce ?? 0) + 1,
        triggeredAt: typeof performance !== 'undefined' ? performance.now() : Date.now(),
      },
    })),

  setActiveSpaceGame: (game) => useSpaceGamesStore.getState().setActiveSpaceGame(game),
  setGameHubOpen: (open) => useSpaceGamesStore.getState().setGameHubOpen(open),
  loadSpaceGamesProgress: () => useSpaceGamesStore.getState().loadSpaceGamesProgress(),
  recordGameResult: (game, payload) => useSpaceGamesStore.getState().recordGameResult(game, payload),
  purchaseMechUpgrade: (key) => useSpaceGamesStore.getState().purchaseMechUpgrade(key),
  purchaseMinerUpgrade: (key) => useSpaceGamesStore.getState().purchaseMinerUpgrade(key),
  setMechPaint: (paint) => useSpaceGamesStore.getState().setMechPaint(paint),
  setSanctuaryCustomization: (patch) => useSpaceGamesStore.getState().setSanctuaryCustomization(patch),
  performCosmicPrestige: () => useSpaceGamesStore.getState().performCosmicPrestige(),
  purchaseCosmicTalent: (key) => useSpaceGamesStore.getState().purchaseCosmicTalent(key),
  purchaseWorkshopUpgrade: (game, key) => useSpaceGamesStore.getState().purchaseWorkshopUpgrade(game, key),
  purchaseSanctuaryLotusItem: (itemId, costLotus) =>
    useSpaceGamesStore.getState().purchaseSanctuaryLotusItem(itemId, costLotus),
  resetGameProgress: () => useSpaceGamesStore.getState().resetGameProgress(),
  setNextGenLabMode: (mode) => set({ nextGenLabMode: mode }),
  setWebXrOpen: (open) => set({ webXrOpen: open }),
  setCosmicPassportOpen: (open, tab) => usePassportStore.getState().setCosmicPassportOpen(open, tab),
  setNightVisionRed: (enabled) => usePassportStore.getState().setNightVisionRed(enabled),
  recordDiscoveredBody: (id) => usePassportStore.getState().recordDiscoveredBody(id),
  setHarmonicesScale: (scale) => {
    HarmonicesMundiSynth.getInstance().setScale(scale);
    set({ harmonicesScale: scale });
  },
  setDeepSpaceFleetOpen: (open) => set({ deepSpaceFleetOpen: open }),
  setShowProbeTrails: (show) => set({ showProbeTrails: show }),
  setSelectedProbeId: (id) => set({ selectedProbeId: id }),
  setPovLockedProbeId: (id) => set({ povLockedProbeId: id }),
  toggleTrojanKuiper: () => set((s) => ({ showTrojanKuiper: !s.showTrojanKuiper })),
  toggleMagnetospheres: () => set((s) => ({ showMagnetospheres: !s.showMagnetospheres })),
  setSelectedLandingSiteId: (id) => set({ selectedLandingSiteId: id }),
  setAerostatBodyId: (id) => set({ aerostatBodyId: id }),

  setExoplanetSystemId: (id) => {
    if (!VALID_EXOPLANET_SYSTEM_IDS.has(id)) return;
    set({ exoplanetSystemId: id });
  },
  setEarthObservatoryId: (id) => {
    if (!VALID_EARTH_OBSERVATORY_IDS.has(id)) return;
    set({ earthObservatoryId: id });
  },
  setSkyCoordGridMode: (mode) => {
    if (!VALID_SKY_COORD_GRID_MODES.has(mode)) return;
    set({ skyCoordGridMode: mode });
  },
  setPrecessionYear: (year) =>
    set({
      precessionYear: Number.isFinite(year) ? Math.max(-13000, Math.min(15000, Math.round(year))) : 2000,
    }),
  setShowPrecessionTrail: (show) => set({ showPrecessionTrail: Boolean(show) }),
  setGalaxyAtlasSelectedId: (id) => {
    if (id !== null && !VALID_GALAXY_LANDMARK_IDS.has(id)) return;
    set({ galaxyAtlasSelectedId: id });
  },
  setSlingshotPresetId: (id) => {
    if (!VALID_SLINGSHOT_PRESET_IDS.has(id)) return;
    set({ slingshotPresetId: id });
  },
  setSlingshotFlybyAltitudeRadii: (radii) =>
    set({
      slingshotFlybyAltitudeRadii: Number.isFinite(radii) ? Math.max(0.8, Math.min(25.0, radii)) : 4.0,
    }),
  setSlingshotTabActive: (active) => set({ slingshotTabActive: Boolean(active) }),
  setWebXrTabletopPreview: (enabled) => set({ webXrTabletopPreview: Boolean(enabled) }),
  setSpatialAudioEnabled: (enabled) => set({ spatialAudioEnabled: Boolean(enabled) }),

  setSpacecraftSubMode: (mode) => {
    if (!VALID_SPACECRAFT_SUB_MODES.has(mode)) return;
    const normalized: SpacecraftInteriorSubMode =
      mode === 'jwst_tma' || mode === 'jwst_optical_bench' ? 'jwst_tma' : 'iss_cupola';
    set({ spacecraftSubMode: normalized, spacecraftInteriorMode: normalized });
  },
  setSpacecraftInteriorMode: (mode) => {
    if (!VALID_SPACECRAFT_SUB_MODES.has(mode)) return;
    const normalized: SpacecraftInteriorSubMode =
      mode === 'jwst_tma' || mode === 'jwst_optical_bench' ? 'jwst_tma' : 'iss_cupola';
    set({ spacecraftSubMode: normalized, spacecraftInteriorMode: normalized });
  },
  setEdlMissionId: (id) => {
    if (!VALID_EDL_MISSION_IDS.has(id)) return;
    set({ edlMissionId: id });
  },
  setCryoBioSubMode: (mode) => {
    if (!VALID_CRYO_BIO_SUB_MODES.has(mode)) return;
    set({ cryoBioSubMode: mode });
  },
  setCryoWorldId: (id) => {
    if (!VALID_CRYO_WORLD_IDS.has(id)) return;
    set({ cryoWorldId: id });
  },
  setMultiMessengerSubMode: (mode) => {
    if (!VALID_MULTI_MESSENGER_SUB_MODES.has(mode)) return;
    const normalized: MultiMessengerSubMode =
      mode === 'gw_sky_triangulation'
        ? 'gw_sky_triangulation'
        : mode === 'icecube_neutrino'
        ? 'icecube_neutrino'
        : 'eht_vlbi';
    set({ multiMessengerSubMode: normalized, multiMessengerMode: normalized });
  },
  setMultiMessengerMode: (mode) => {
    if (!VALID_MULTI_MESSENGER_SUB_MODES.has(mode)) return;
    const normalized: MultiMessengerSubMode =
      mode === 'gw_sky_triangulation'
        ? 'gw_sky_triangulation'
        : mode === 'icecube_neutrino'
        ? 'icecube_neutrino'
        : 'eht_vlbi';
    set({ multiMessengerSubMode: normalized, multiMessengerMode: normalized });
  },
  setCometBolideSubMode: (mode) => {
    if (!VALID_COMET_BOLIDE_SUB_MODES.has(mode)) return;
    const normalized: CometBolideSubMode =
      mode === 'meteoroid_stream'
        ? 'meteoroid_stream'
        : mode === 'bolide_entry'
        ? 'bolide_entry'
        : 'comet_nucleus';
    set({ cometBolideSubMode: normalized, cometBolideStage: normalized });
  },
  setCometBolideStage: (mode) => {
    if (!VALID_COMET_BOLIDE_SUB_MODES.has(mode)) return;
    const normalized: CometBolideSubMode =
      mode === 'meteoroid_stream'
        ? 'meteoroid_stream'
        : mode === 'bolide_entry'
        ? 'bolide_entry'
        : 'comet_nucleus';
    set({ cometBolideSubMode: normalized, cometBolideStage: normalized });
  },
  recordPassportBadge: (badgeId) => usePassportStore.getState().recordPassportBadge(badgeId),
  recordPassportLab: (labId) => usePassportStore.getState().recordPassportLab(labId),
  recordPassportSurface: (surfaceId) => usePassportStore.getState().recordPassportSurface(surfaceId),
}));

// Bidirectional Zustand synchronization between useAppStore and domain stores (R4)
let syncingSpaceGames = false;
useSpaceGamesStore.subscribe((state, prev) => {
  if (syncingSpaceGames) return;
  if (
    state.activeSpaceGame === prev.activeSpaceGame &&
    state.gameHubOpen === prev.gameHubOpen &&
    state.gameProgress === prev.gameProgress
  ) {
    return;
  }
  syncingSpaceGames = true;
  try {
    useAppStore.setState({
      activeSpaceGame: state.activeSpaceGame,
      gameHubOpen: state.gameHubOpen,
      gameProgress: state.gameProgress,
    });
  } finally {
    syncingSpaceGames = false;
  }
});

useAppStore.subscribe((state, prev) => {
  if (syncingSpaceGames) return;
  if (
    state.activeSpaceGame === prev.activeSpaceGame &&
    state.gameHubOpen === prev.gameHubOpen &&
    state.gameProgress === prev.gameProgress
  ) {
    return;
  }
  syncingSpaceGames = true;
  try {
    useSpaceGamesStore.setState({
      activeSpaceGame: state.activeSpaceGame,
      gameHubOpen: state.gameHubOpen,
      gameProgress: state.gameProgress,
    });
  } finally {
    syncingSpaceGames = false;
  }
});

let syncingPassport = false;
usePassportStore.subscribe((state, prev) => {
  if (syncingPassport) return;
  if (
    state.cosmicPassportOpen === prev.cosmicPassportOpen &&
    state.cosmicPassportTab === prev.cosmicPassportTab &&
    state.nightVisionRed === prev.nightVisionRed &&
    state.discoveredBodies === prev.discoveredBodies &&
    state.passportBadges === prev.passportBadges
  ) {
    return;
  }
  syncingPassport = true;
  try {
    useAppStore.setState({
      cosmicPassportOpen: state.cosmicPassportOpen,
      cosmicPassportTab: state.cosmicPassportTab,
      nightVisionRed: state.nightVisionRed,
      discoveredBodies: state.discoveredBodies,
      passportBadges: state.passportBadges,
    });
  } finally {
    syncingPassport = false;
  }
});

useAppStore.subscribe((state, prev) => {
  if (syncingPassport) return;
  if (
    state.cosmicPassportOpen === prev.cosmicPassportOpen &&
    state.cosmicPassportTab === prev.cosmicPassportTab &&
    state.nightVisionRed === prev.nightVisionRed &&
    state.discoveredBodies === prev.discoveredBodies &&
    state.passportBadges === prev.passportBadges
  ) {
    return;
  }
  syncingPassport = true;
  try {
    usePassportStore.setState({
      cosmicPassportOpen: state.cosmicPassportOpen,
      cosmicPassportTab: state.cosmicPassportTab,
      nightVisionRed: state.nightVisionRed,
      discoveredBodies: state.discoveredBodies,
      passportBadges: state.passportBadges,
    });
  } finally {
    syncingPassport = false;
  }
});
