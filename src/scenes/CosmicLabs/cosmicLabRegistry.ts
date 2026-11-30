import React from 'react';
import { create } from 'zustand';
import { CameraManager } from '@/engine/camera/CameraManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import {
  useAppStore,
  type ActiveCosmicLab,
  type CometBolideSubMode,
  type EdlScenarioId,
  type MegaHubCategory,
  type MultiMessengerModeInput,
  type SpacecraftSubModeInput,
} from '@/stores/useAppStore';
import { usePlanetSandboxStore } from '@/stores/usePlanetSandboxStore';

export type ActiveCosmicLabId = Exclude<ActiveCosmicLab, 'none'>;
export type CosmicLabCategory = Exclude<MegaHubCategory, 'all' | 'tools'>;

export interface CosmicLabShellProps {
  isVi: boolean;
  onExit: () => void;
}

export interface CosmicLabCameraPreset {
  position: readonly [number, number, number];
  target: readonly [number, number, number];
}

export interface CosmicLabEntry {
  id: ActiveCosmicLabId;
  category: CosmicLabCategory;
  commandId: string;
  commandCategoryKey: string;
  titleKey: string;
  subtitleKey: string;
  fallbackTitleVi?: string;
  fallbackTitleEn?: string;
  legacySubModes?: readonly string[];
  cameraPreset: CosmicLabCameraPreset;
  soundProfile: string;
  prefetch: () => void;
  SceneComponent: React.ComponentType<CosmicLabShellProps>;
  HudComponent: React.ComponentType<CosmicLabShellProps>;
  applySubMode?: (subMode: string) => void;
  enter?: () => void;
}

interface EarthObservatoryLocalState {
  utcHours: number | undefined;
  targetZenith: boolean;
  setUtcHours: (utcHours: number | undefined) => void;
  setTargetZenith: (targetZenith: boolean) => void;
}

export const useEarthObservatoryLocalState = create<EarthObservatoryLocalState>((set) => ({
  utcHours: undefined,
  targetZenith: true,
  setUtcHours: (utcHours) => set({ utcHours }),
  setTargetZenith: (targetZenith) => set({ targetZenith }),
}));

function lazyNamed<TProps = object>(
  loader: () => Promise<Record<string, unknown>>,
  exportName: string
): React.LazyExoticComponent<React.ComponentType<TProps>> {
  return React.lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] as React.ComponentType<TProps> };
  });
}

function makeSimpleEntry(config: {
  id: ActiveCosmicLabId;
  category: CosmicLabCategory;
  commandId?: string;
  commandCategoryKey?: string;
  titleKey: string;
  subtitleKey: string;
  fallbackTitleVi?: string;
  fallbackTitleEn?: string;
  legacySubModes?: readonly string[];
  cameraPreset: CosmicLabCameraPreset;
  soundProfile?: string;
  loadScene: () => Promise<{ default: React.ComponentType<CosmicLabShellProps> }>;
  loadHud: () => Promise<{ default: React.ComponentType<CosmicLabShellProps> }>;
  applySubMode?: (subMode: string) => void;
}): CosmicLabEntry {
  return {
    id: config.id,
    category: config.category,
    commandId: config.commandId ?? config.id,
    commandCategoryKey: config.commandCategoryKey ?? categoryToTabKey(config.category),
    titleKey: config.titleKey,
    subtitleKey: config.subtitleKey,
    fallbackTitleVi: config.fallbackTitleVi,
    fallbackTitleEn: config.fallbackTitleEn,
    legacySubModes: config.legacySubModes,
    cameraPreset: config.cameraPreset,
    soundProfile: config.soundProfile ?? config.id,
    prefetch: () => {
      void config.loadScene();
      void config.loadHud();
    },
    SceneComponent: React.lazy(config.loadScene),
    HudComponent: React.lazy(config.loadHud),
    applySubMode: config.applySubMode,
  };
}

function categoryToTabKey(category: CosmicLabCategory): string {
  switch (category) {
    case 'physics':
      return 'cosmic.tabPhysics';
    case 'surfaces':
      return 'cosmic.tabSurfaces';
    case 'planets':
      return 'cosmic.tabPlanets';
    case 'deep_space':
      return 'cosmic.tabDeepSpace';
  }
}

// ============================================================================
// 7 Parameterized Cosmic Labs: Lazy Components + Store-Connected Wrappers
// ============================================================================

const LazyExoplanetSystemsScene = lazyNamed<{ systemId?: string }>(
  () => import('@/scenes/CosmicLabs/CosmologyAndAstrophysics/ExoplanetSystemsScene') as Promise<Record<string, unknown>>,
  'ExoplanetSystemsScene'
);
const LazyExoplanetSystemsHUD = lazyNamed<{
  systemId?: string;
  onSelectSystem?: (id: never) => void;
  onExit?: () => void;
  isVi?: boolean;
}>(
  () => import('@/ui/CosmicLabs/ExoplanetSystemsHUD') as Promise<Record<string, unknown>>,
  'ExoplanetSystemsHUD'
);

const ExoplanetAtlasSceneShell: React.FC<CosmicLabShellProps> = () => {
  const systemId = useAppStore((s) => s.exoplanetSystemId);
  return React.createElement(LazyExoplanetSystemsScene, { systemId });
};

const ExoplanetAtlasHudShell: React.FC<CosmicLabShellProps> = ({ isVi, onExit }) => {
  const systemId = useAppStore((s) => s.exoplanetSystemId);
  const setExoplanetSystemId = useAppStore((s) => s.setExoplanetSystemId);
  return React.createElement(LazyExoplanetSystemsHUD, {
    systemId,
    onSelectSystem: setExoplanetSystemId as (id: never) => void,
    onExit,
    isVi,
  });
};

const LazyEarthObservatoryScene = lazyNamed<{
  observatoryId?: string;
  utcHours?: number;
  skyCoordGridMode?: string;
  precessionYear?: number;
  showPrecessionTrail?: boolean;
  targetZenith?: boolean;
}>(
  () => import('@/scenes/CosmicLabs/SolarAndPlanetary/EarthObservatoryScene') as Promise<Record<string, unknown>>,
  'EarthObservatoryScene'
);
const LazyEarthObservatoryHUD = lazyNamed<{
  observatoryId?: string;
  onSelectObservatory?: (id: never) => void;
  utcHours?: number;
  onChangeUtcHours?: (h: number) => void;
  orbitalShellFilter?: string;
  onChangeShellFilter?: (f: never) => void;
  skyCoordGridMode?: string;
  onChangeSkyCoordGridMode?: (m: never) => void;
  precessionYear?: number;
  onChangePrecessionYear?: (y: number) => void;
  showPrecessionTrail?: boolean;
  onTogglePrecessionTrail?: (v: boolean) => void;
  targetZenith?: boolean;
  onToggleTargetZenith?: (v: boolean) => void;
  onExit?: () => void;
  isVi?: boolean;
}>(
  () => import('@/ui/CosmicLabs/EarthObservatoryHUD') as Promise<Record<string, unknown>>,
  'EarthObservatoryHUD'
);

const EarthObservatorySceneShell: React.FC<CosmicLabShellProps> = () => {
  const observatoryId = useAppStore((s) => s.earthObservatoryId);
  const skyCoordGridMode = useAppStore((s) => s.skyCoordGridMode);
  const precessionYear = useAppStore((s) => s.precessionYear);
  const showPrecessionTrail = useAppStore((s) => s.showPrecessionTrail);
  const utcHours = useEarthObservatoryLocalState((s) => s.utcHours);
  const targetZenith = useEarthObservatoryLocalState((s) => s.targetZenith);
  return React.createElement(LazyEarthObservatoryScene, {
    observatoryId,
    utcHours,
    skyCoordGridMode,
    precessionYear,
    showPrecessionTrail,
    targetZenith,
  });
};

const EarthObservatoryHudShell: React.FC<CosmicLabShellProps> = ({ isVi, onExit }) => {
  const observatoryId = useAppStore((s) => s.earthObservatoryId);
  const setEarthObservatoryId = useAppStore((s) => s.setEarthObservatoryId);
  const skyCoordGridMode = useAppStore((s) => s.skyCoordGridMode);
  const setSkyCoordGridMode = useAppStore((s) => s.setSkyCoordGridMode);
  const precessionYear = useAppStore((s) => s.precessionYear);
  const setPrecessionYear = useAppStore((s) => s.setPrecessionYear);
  const showPrecessionTrail = useAppStore((s) => s.showPrecessionTrail);
  const setShowPrecessionTrail = useAppStore((s) => s.setShowPrecessionTrail);
  const earthOrbitShellFilter = usePlanetSandboxStore((s) => s.earthOrbitShellFilter);
  const setEarthOrbitShellFilter = usePlanetSandboxStore((s) => s.setEarthOrbitShellFilter);
  const utcHours = useEarthObservatoryLocalState((s) => s.utcHours);
  const setUtcHours = useEarthObservatoryLocalState((s) => s.setUtcHours);
  const targetZenith = useEarthObservatoryLocalState((s) => s.targetZenith);
  const setTargetZenith = useEarthObservatoryLocalState((s) => s.setTargetZenith);

  return React.createElement(LazyEarthObservatoryHUD, {
    observatoryId,
    onSelectObservatory: (id: never) => {
      setEarthObservatoryId(id);
      setUtcHours(undefined);
    },
    utcHours,
    onChangeUtcHours: setUtcHours,
    orbitalShellFilter: earthOrbitShellFilter,
    onChangeShellFilter: setEarthOrbitShellFilter as (f: never) => void,
    skyCoordGridMode,
    onChangeSkyCoordGridMode: setSkyCoordGridMode as (m: never) => void,
    precessionYear,
    onChangePrecessionYear: setPrecessionYear,
    showPrecessionTrail,
    onTogglePrecessionTrail: setShowPrecessionTrail,
    targetZenith,
    onToggleTargetZenith: setTargetZenith,
    onExit,
    isVi,
  });
};

const LazySpacecraftInteriorScene = lazyNamed<{ subMode?: string }>(
  () => import('@/scenes/CosmicLabs/SpacecraftAndExploration/SpacecraftInteriorScene') as Promise<Record<string, unknown>>,
  'SpacecraftInteriorScene'
);
const LazySpacecraftInteriorHUD = lazyNamed<{
  subMode?: string;
  onSubModeChange?: (mode: never) => void;
  onExit?: () => void;
}>(
  () => import('@/ui/CosmicLabs/SpacecraftInteriorHUD') as Promise<Record<string, unknown>>,
  'SpacecraftInteriorHUD'
);

const SpacecraftInteriorsSceneShell: React.FC<CosmicLabShellProps> = () => {
  const subMode = useAppStore((s) => s.spacecraftSubMode);
  return React.createElement(LazySpacecraftInteriorScene, { subMode });
};

const SpacecraftInteriorsHudShell: React.FC<CosmicLabShellProps> = ({ onExit }) => {
  const subMode = useAppStore((s) => s.spacecraftSubMode);
  const setSpacecraftSubMode = useAppStore((s) => s.setSpacecraftSubMode);
  return React.createElement(LazySpacecraftInteriorHUD, {
    subMode,
    onSubModeChange: (mode: never) => {
      setSpacecraftSubMode(mode);
      CameraManager.getInstance().setCosmicLabSubView('spacecraft_interiors', mode);
    },
    onExit,
  });
};

const LazyEdlDescentScene = lazyNamed<{ scenarioId?: string }>(
  () => import('@/scenes/CosmicLabs/SolarAndPlanetary/EdlDescentScene') as Promise<Record<string, unknown>>,
  'EdlDescentScene'
);
const LazyEdlDescentHUD = lazyNamed<{
  scenarioId?: string;
  onSelectScenario?: (id: never) => void;
  onEnterSurface?: (surface: never) => void;
  onExit?: () => void;
}>(
  () => import('@/ui/CosmicLabs/EdlDescentHUD') as Promise<Record<string, unknown>>,
  'EdlDescentHUD'
);

const EdlDescentSceneShell: React.FC<CosmicLabShellProps> = () => {
  const scenarioId = useAppStore((s) => s.edlMissionId);
  return React.createElement(LazyEdlDescentScene, { scenarioId });
};

const EdlDescentHudShell: React.FC<CosmicLabShellProps> = ({ onExit }) => {
  const scenarioId = useAppStore((s) => s.edlMissionId);
  const setEdlMissionId = useAppStore((s) => s.setEdlMissionId);
  return React.createElement(LazyEdlDescentHUD, {
    scenarioId,
    onSelectScenario: setEdlMissionId as (id: never) => void,
    onEnterSurface: (surface: never) => ModeOrchestrator.getInstance().enterSurface(surface),
    onExit,
  });
};

const LazySubsurfaceCryoOceanScene = lazyNamed<{ subMode?: string; worldId?: string }>(
  () => import('@/scenes/CosmicLabs/SolarAndPlanetary/SubsurfaceCryoOceanScene') as Promise<Record<string, unknown>>,
  'SubsurfaceCryoOceanScene'
);
const LazySubsurfaceCryoOceanHUD = lazyNamed<{
  subMode?: string;
  onSelectSubMode?: (mode: never) => void;
  onExit?: () => void;
}>(
  () => import('@/ui/CosmicLabs/SubsurfaceCryoOceanHUD') as Promise<Record<string, unknown>>,
  'SubsurfaceCryoOceanHUD'
);

const SubsurfaceCryoOceanSceneShell: React.FC<CosmicLabShellProps> = () => {
  const subMode = useAppStore((s) => s.cryoBioSubMode);
  const worldId = useAppStore((s) => s.cryoWorldId);
  return React.createElement(LazySubsurfaceCryoOceanScene, { subMode, worldId });
};

const SubsurfaceCryoOceanHudShell: React.FC<CosmicLabShellProps> = ({ onExit }) => {
  const subMode = useAppStore((s) => s.cryoBioSubMode);
  const setCryoBioSubMode = useAppStore((s) => s.setCryoBioSubMode);
  return React.createElement(LazySubsurfaceCryoOceanHUD, {
    subMode,
    onSelectSubMode: (mode: never) => {
      setCryoBioSubMode(mode);
      CameraManager.getInstance().setCosmicLabSubView('subsurface_cryo_ocean', mode);
    },
    onExit,
  });
};

const LazyMultiMessengerScene = lazyNamed<{ subMode?: string }>(
  () => import('@/scenes/CosmicLabs/RelativisticAndCompact/MultiMessengerScene') as Promise<Record<string, unknown>>,
  'MultiMessengerScene'
);
const LazyMultiMessengerHUD = lazyNamed<{
  subMode?: string;
  onSelectSubMode?: (mode: never) => void;
  onExit?: () => void;
  isVi?: boolean;
}>(
  () => import('@/ui/CosmicLabs/MultiMessengerHUD') as Promise<Record<string, unknown>>,
  'MultiMessengerHUD'
);

const MultiMessengerSceneShell: React.FC<CosmicLabShellProps> = () => {
  const subMode = useAppStore((s) => s.multiMessengerSubMode);
  return React.createElement(LazyMultiMessengerScene, { subMode });
};

const MultiMessengerHudShell: React.FC<CosmicLabShellProps> = ({ isVi, onExit }) => {
  const subMode = useAppStore((s) => s.multiMessengerSubMode);
  const setMultiMessengerSubMode = useAppStore((s) => s.setMultiMessengerSubMode);
  return React.createElement(LazyMultiMessengerHUD, {
    subMode,
    onSelectSubMode: (mode: never) => {
      setMultiMessengerSubMode(mode);
      CameraManager.getInstance().setCosmicLabSubView('multi_messenger', mode);
    },
    onExit,
    isVi,
  });
};

const LazyCometBolideScene = lazyNamed<{ subMode?: string }>(
  () => import('@/scenes/CosmicLabs/SpacecraftAndExploration/CometBolideScene') as Promise<Record<string, unknown>>,
  'CometBolideScene'
);
const LazyCometBolideHUD = lazyNamed<{
  subMode?: string;
  onSelectSubMode?: (mode: never) => void;
  onExit?: () => void;
  isVi?: boolean;
}>(
  () => import('@/ui/CosmicLabs/CometBolideHUD') as Promise<Record<string, unknown>>,
  'CometBolideHUD'
);

const CometBolideSceneShell: React.FC<CosmicLabShellProps> = () => {
  const subMode = useAppStore((s) => s.cometBolideSubMode);
  return React.createElement(LazyCometBolideScene, { subMode });
};

const CometBolideHudShell: React.FC<CosmicLabShellProps> = ({ isVi, onExit }) => {
  const subMode = useAppStore((s) => s.cometBolideSubMode);
  const setCometBolideSubMode = useAppStore((s) => s.setCometBolideSubMode);
  return React.createElement(LazyCometBolideHUD, {
    subMode,
    onSelectSubMode: (mode: never) => {
      setCometBolideSubMode(mode);
      CameraManager.getInstance().setCosmicLabSubView('comet_bolide', mode);
    },
    onExit,
    isVi,
  });
};

// ============================================================================
// Declarative 30-Lab Registry
// ============================================================================

export const COSMIC_LAB_REGISTRY: Record<ActiveCosmicLabId, CosmicLabEntry> = {
  eclipse: makeSimpleEntry({
    id: 'eclipse',
    category: 'planets',
    commandId: 'eclipse-lab',
    commandCategoryKey: 'commandPalette.catExperience',
    titleKey: 'cosmic.eclipseTitle',
    subtitleKey: 'cosmic.eclipseSub',
    cameraPreset: { position: [0, 0.8, 22], target: [0, 0, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/SolarAndPlanetary/EclipseScene'),
    loadHud: () => import('@/ui/CosmicLabs/EclipseHUD').then((m) => ({ default: m.EclipseHUD })),
  }),
  binary_merger: makeSimpleEntry({
    id: 'binary_merger',
    category: 'physics',
    commandId: 'binary-merger',
    commandCategoryKey: 'commandPalette.catExperience',
    titleKey: 'cosmic.binaryMergerTitle',
    subtitleKey: 'cosmic.binaryMergerSub',
    cameraPreset: { position: [0, 14, 24], target: [0, 0, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/RelativisticAndCompact/BinaryBlackHoleScene'),
    loadHud: () => import('@/ui/CosmicLabs/BinaryMergerHUD').then((m) => ({ default: m.BinaryMergerHUD })),
  }),
  stellar_lab: makeSimpleEntry({
    id: 'stellar_lab',
    category: 'deep_space',
    commandId: 'stellar-lab',
    commandCategoryKey: 'commandPalette.catExperience',
    titleKey: 'cosmic.stellarLabTitle',
    subtitleKey: 'cosmic.stellarLabSub',
    cameraPreset: { position: [0, 3.2, 23], target: [0, 0, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/CosmologyAndAstrophysics/StellarLabScene'),
    loadHud: () => import('@/ui/CosmicLabs/StellarLabHUD').then((m) => ({ default: m.StellarLabHUD })),
  }),
  planetarium: makeSimpleEntry({
    id: 'planetarium',
    category: 'deep_space',
    commandCategoryKey: 'commandPalette.catExperience',
    titleKey: 'cosmic.planetariumTitle',
    subtitleKey: 'cosmic.planetariumSub',
    cameraPreset: { position: [0, 2.1, 0.0], target: [0, 2.55, -2.4] },
    loadScene: () => import('@/scenes/CosmicLabs/SolarAndPlanetary/PlanetariumScene'),
    loadHud: () => import('@/ui/CosmicLabs/PlanetariumHUD').then((m) => ({ default: m.PlanetariumHUD })),
  }),
  nbody_sandbox: makeSimpleEntry({
    id: 'nbody_sandbox',
    category: 'physics',
    titleKey: 'cosmic.nbodyTitle',
    subtitleKey: 'cosmic.nbodySub',
    cameraPreset: { position: [0, 12.5, 16.5], target: [0, 0, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/CosmologyAndAstrophysics/NBodySandboxScene').then((m) => ({ default: m.NBodySandboxScene })),
    loadHud: () => import('@/ui/CosmicLabs/NBodySandboxHUD').then((m) => ({ default: m.NBodySandboxHUD })),
  }),
  mars_terraform: makeSimpleEntry({
    id: 'mars_terraform',
    category: 'planets',
    titleKey: 'cosmic.marsTerraformTitle',
    subtitleKey: 'cosmic.marsTerraformSub',
    cameraPreset: { position: [0, 2.4, 15.8], target: [0, 0.2, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/SolarAndPlanetary/MarsTerraformScene').then((m) => ({ default: m.MarsTerraformScene })),
    loadHud: () => import('@/ui/CosmicLabs/MarsTerraformHUD').then((m) => ({ default: m.MarsTerraformHUD })),
  }),
  planetary_cutaway: makeSimpleEntry({
    id: 'planetary_cutaway',
    category: 'surfaces',
    titleKey: 'cosmic.cutawayTitle',
    subtitleKey: 'cosmic.cutawaySub',
    cameraPreset: { position: [9.4, 5.8, 15.2], target: [0, -0.55, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/SolarAndPlanetary/PlanetaryCutawayScene').then((m) => ({ default: m.PlanetaryCutawayScene })),
    loadHud: () => import('@/ui/CosmicLabs/PlanetaryCutawayHUD').then((m) => ({ default: m.PlanetaryCutawayHUD })),
  }),
  planetary_defense: makeSimpleEntry({
    id: 'planetary_defense',
    category: 'planets',
    titleKey: 'cosmic.defenseTitle',
    subtitleKey: 'cosmic.defenseSub',
    cameraPreset: { position: [2.2, 10.5, 22.0], target: [0, 0, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/SolarAndPlanetary/PlanetaryDefenseScene').then((m) => ({ default: m.PlanetaryDefenseScene })),
    loadHud: () => import('@/ui/CosmicLabs/PlanetaryDefenseHUD').then((m) => ({ default: m.PlanetaryDefenseHUD })),
  }),
  trappist_exoplanets: makeSimpleEntry({
    id: 'trappist_exoplanets',
    category: 'deep_space',
    titleKey: 'cosmic.trappistTitle',
    subtitleKey: 'cosmic.trappistSub',
    legacySubModes: ['system', 'surface_e'],
    cameraPreset: { position: [0, 13.0, 27.0], target: [0, -0.7, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/SolarAndPlanetary/TrappistSystemScene').then((m) => ({ default: m.TrappistSystemScene })),
    loadHud: () => import('@/ui/CosmicLabs/TrappistSystemHUD').then((m) => ({ default: m.TrappistSystemHUD })),
    applySubMode: (subMode) => {
      if (subMode === 'system' || subMode === 'surface_e') {
        useAppStore.getState().setTrappistViewMode(subMode);
      }
    },
  }),
  dyson_megastructure: makeSimpleEntry({
    id: 'dyson_megastructure',
    category: 'planets',
    titleKey: 'cosmic.dysonTitle',
    subtitleKey: 'cosmic.dysonSub',
    legacySubModes: ['dyson_swarm', 'oneill_cylinder'],
    cameraPreset: { position: [0, 8.2, 26.8], target: [0, -1.25, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/CosmologyAndAstrophysics/DysonMegastructureScene').then((m) => ({ default: m.DysonMegastructureScene })),
    loadHud: () => import('@/ui/CosmicLabs/DysonMegastructureHUD').then((m) => ({ default: m.DysonMegastructureHUD })),
    applySubMode: (subMode) => {
      if (subMode === 'dyson_swarm' || subMode === 'oneill_cylinder') {
        useAppStore.getState().setDysonMode(subMode);
      }
    },
  }),
  relativity_lab: makeSimpleEntry({
    id: 'relativity_lab',
    category: 'physics',
    titleKey: 'cosmic.relativityTitle',
    subtitleKey: 'cosmic.relativitySub',
    legacySubModes: ['dilation_lensing', 'bh_dive'],
    cameraPreset: { position: [0, 0.2, 18.5], target: [0, 0, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/RelativisticAndCompact/RelativityLabScene').then((m) => ({ default: m.RelativityLabScene })),
    loadHud: () => import('@/ui/CosmicLabs/RelativityLabHUD').then((m) => ({ default: m.RelativityLabHUD })),
    applySubMode: (subMode) => {
      if (subMode === 'dilation_lensing' || subMode === 'bh_dive') {
        useAppStore.getState().setRelativityTab(subMode);
      }
    },
  }),
  kessler_leo: makeSimpleEntry({
    id: 'kessler_leo',
    category: 'planets',
    titleKey: 'cosmic.kesslerTitle',
    subtitleKey: 'cosmic.kesslerSub',
    cameraPreset: { position: [0, 6.8, 20.6], target: [0, -0.85, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/SpacecraftAndExploration/KesslerOrbitalScene').then((m) => ({ default: m.KesslerOrbitalScene })),
    loadHud: () => import('@/ui/CosmicLabs/KesslerOrbitalHUD').then((m) => ({ default: m.KesslerOrbitalHUD })),
  }),
  magnetar_frb: makeSimpleEntry({
    id: 'magnetar_frb',
    category: 'physics',
    titleKey: 'cosmic.magnetarTitle',
    subtitleKey: 'cosmic.magnetarSub',
    cameraPreset: { position: [0, 7.5, 22.5], target: [0, 0, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/RelativisticAndCompact/MagnetarFrbScene').then((m) => ({ default: m.MagnetarFrbScene })),
    loadHud: () => import('@/ui/CosmicLabs/MagnetarFrbHUD').then((m) => ({ default: m.MagnetarFrbHUD })),
  }),
  lagrange_trojans: makeSimpleEntry({
    id: 'lagrange_trojans',
    category: 'physics',
    titleKey: 'cosmic.lagrangeTitle',
    subtitleKey: 'cosmic.lagrangeSub',
    cameraPreset: { position: [0, 15.5, 21.0], target: [0, -0.6, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/CosmologyAndAstrophysics/LagrangeTrojanScene').then((m) => ({ default: m.LagrangeTrojanScene })),
    loadHud: () => import('@/ui/CosmicLabs/LagrangeTrojanHUD').then((m) => ({ default: m.LagrangeTrojanHUD })),
  }),
  kirkwood_yarkovsky: makeSimpleEntry({
    id: 'kirkwood_yarkovsky',
    category: 'planets',
    titleKey: 'cosmic.kirkwoodTitle',
    subtitleKey: 'cosmic.kirkwoodSub',
    legacySubModes: ['belt_resonances', 'thermal_asteroid'],
    cameraPreset: { position: [0, 14.8, 22.5], target: [0, -0.5, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/CosmologyAndAstrophysics/KirkwoodYarkovskyScene').then((m) => ({ default: m.KirkwoodYarkovskyScene })),
    loadHud: () => import('@/ui/CosmicLabs/KirkwoodYarkovskyHUD').then((m) => ({ default: m.KirkwoodYarkovskyHUD })),
    applySubMode: (subMode) => {
      if (subMode === 'belt_resonances' || subMode === 'thermal_asteroid') {
        useAppStore.getState().setKirkwoodViewMode(subMode);
      }
    },
  }),
  heliosphere_voyager: makeSimpleEntry({
    id: 'heliosphere_voyager',
    category: 'deep_space',
    titleKey: 'cosmic.heliosphereTitle',
    subtitleKey: 'cosmic.heliosphereSub',
    cameraPreset: { position: [4.5, 11.5, 25.5], target: [-1.5, 0, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/CosmologyAndAstrophysics/HeliosphereScene').then((m) => ({ default: m.HeliosphereScene })),
    loadHud: () => import('@/ui/CosmicLabs/HeliosphereHUD').then((m) => ({ default: m.HeliosphereHUD })),
  }),
  kilonova_rprocess: makeSimpleEntry({
    id: 'kilonova_rprocess',
    category: 'physics',
    titleKey: 'cosmic.kilonovaTitle',
    subtitleKey: 'cosmic.kilonovaSub',
    cameraPreset: { position: [0, 8.2, 22.0], target: [0, 0, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/RelativisticAndCompact/KilonovaScene').then((m) => ({ default: m.KilonovaScene })),
    loadHud: () => import('@/ui/CosmicLabs/KilonovaHUD').then((m) => ({ default: m.KilonovaHUD })),
  }),
  quasar_agn_jet: makeSimpleEntry({
    id: 'quasar_agn_jet',
    category: 'deep_space',
    titleKey: 'cosmic.quasarJetTitle',
    subtitleKey: 'cosmic.quasarJetSub',
    cameraPreset: { position: [0, 7.0, 24.0], target: [0, 0, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/RelativisticAndCompact/QuasarJetScene').then((m) => ({ default: m.QuasarJetScene })),
    loadHud: () => import('@/ui/CosmicLabs/QuasarJetHUD').then((m) => ({ default: m.QuasarJetHUD })),
  }),
  roche_tidal_rings: makeSimpleEntry({
    id: 'roche_tidal_rings',
    category: 'planets',
    titleKey: 'cosmic.rocheTidalTitle',
    subtitleKey: 'cosmic.rocheTidalSub',
    cameraPreset: { position: [0, 10.5, 18.5], target: [0, -0.4, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/CosmologyAndAstrophysics/RocheTidalScene').then((m) => ({ default: m.RocheTidalScene })),
    loadHud: () => import('@/ui/CosmicLabs/RocheTidalHUD').then((m) => ({ default: m.RocheTidalHUD })),
  }),
  dark_matter_halo: makeSimpleEntry({
    id: 'dark_matter_halo',
    category: 'deep_space',
    titleKey: 'cosmic.darkMatterTitle',
    subtitleKey: 'cosmic.darkMatterSub',
    cameraPreset: { position: [0, 15.5, 24.5], target: [0, -0.6, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/CosmologyAndAstrophysics/DarkMatterHaloScene').then((m) => ({ default: m.DarkMatterHaloScene })),
    loadHud: () => import('@/ui/CosmicLabs/DarkMatterHaloHUD').then((m) => ({ default: m.DarkMatterHaloHUD })),
  }),
  laniakea_cosmic_web: makeSimpleEntry({
    id: 'laniakea_cosmic_web',
    category: 'deep_space',
    titleKey: 'cosmic.laniakeaTitle',
    subtitleKey: 'cosmic.laniakeaSub',
    cameraPreset: { position: [0, 11.5, 22.0], target: [0, 0, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/CosmologyAndAstrophysics/LaniakeaCosmicWebScene').then((m) => ({ default: m.LaniakeaCosmicWebScene })),
    loadHud: () => import('@/ui/CosmicLabs/LaniakeaCosmicWebHUD').then((m) => ({ default: m.LaniakeaCosmicWebHUD })),
  }),
  stellar_parallax_3d: makeSimpleEntry({
    id: 'stellar_parallax_3d',
    category: 'deep_space',
    titleKey: 'cosmic.stellarParallaxTitle',
    subtitleKey: 'cosmic.stellarParallaxSub',
    cameraPreset: { position: [0, 6.5, 22.0], target: [0, 0, 0] },
    loadScene: () => import('@/scenes/CosmicLabs/CosmologyAndAstrophysics/StellarParallaxScene').then((m) => ({ default: m.StellarParallaxScene })),
    loadHud: () => import('@/ui/CosmicLabs/StellarParallaxHUD').then((m) => ({ default: m.StellarParallaxHUD })),
  }),
  next_gen_astrophysics: makeSimpleEntry({
    id: 'next_gen_astrophysics',
    category: 'physics',
    commandId: 'next-gen-astrophysics',
    titleKey: '',
    subtitleKey: '',
    fallbackTitleVi: 'Phòng Thí Nghiệm Vũ Trụ Học Thế Hệ Mới (20 Lab)',
    fallbackTitleEn: 'Next-Gen Astrophysics Suite (20 Labs)',
    cameraPreset: { position: [0, 5.5, 16.0], target: [0, 0, 0] },
    loadScene: () =>
      import('@/scenes/CosmicLabs/CosmologyAndAstrophysics/NextGenAstrophysicsScene').then((m) => ({
        default: m.NextGenAstrophysicsScene as React.ComponentType<CosmicLabShellProps>,
      })),
    loadHud: () =>
      import('@/ui/CosmicLabs/NextGenAstrophysicsHUD').then((m) => ({
        default: m.NextGenAstrophysicsHUD as React.ComponentType<CosmicLabShellProps>,
      })),
  }),
  exoplanet_atlas: {
    id: 'exoplanet_atlas',
    category: 'deep_space',
    commandId: 'exoplanet_atlas',
    commandCategoryKey: 'cosmic.tabDeepSpace',
    titleKey: 'cosmic.exoplanetAtlasTitle',
    subtitleKey: 'cosmic.exoplanetAtlasSub',
    cameraPreset: { position: [0, 9.5, 22.0], target: [0, 0, 0] },
    soundProfile: 'exoplanet_atlas',
    prefetch: () => {
      void import('@/scenes/CosmicLabs/CosmologyAndAstrophysics/ExoplanetSystemsScene');
      void import('@/ui/CosmicLabs/ExoplanetSystemsHUD');
    },
    SceneComponent: ExoplanetAtlasSceneShell,
    HudComponent: ExoplanetAtlasHudShell,
    enter: () => ModeOrchestrator.getInstance().enterExoplanetSystem('alpha_centauri'),
  },
  earth_observatory: {
    id: 'earth_observatory',
    category: 'deep_space',
    commandId: 'earth_observatory',
    commandCategoryKey: 'cosmic.tabDeepSpace',
    titleKey: 'cosmic.earthObservatoryTitle',
    subtitleKey: 'cosmic.earthObservatorySub',
    cameraPreset: { position: [0, 4.2, 22.0], target: [0, 7.5, -12.0] },
    soundProfile: 'earth_observatory',
    prefetch: () => {
      void import('@/scenes/CosmicLabs/SolarAndPlanetary/EarthObservatoryScene');
      void import('@/ui/CosmicLabs/EarthObservatoryHUD');
    },
    SceneComponent: EarthObservatorySceneShell,
    HudComponent: EarthObservatoryHudShell,
    enter: () => ModeOrchestrator.getInstance().enterEarthObservatory(),
  },
  spacecraft_interiors: {
    id: 'spacecraft_interiors',
    category: 'planets',
    commandId: 'spacecraft_interiors',
    commandCategoryKey: 'cosmic.tabPlanets',
    titleKey: 'cosmic.spacecraftInteriorsTitle',
    subtitleKey: 'cosmic.spacecraftInteriorsSub',
    legacySubModes: ['iss_cupola', 'jwst_tma', 'jwst_optical_bench'],
    cameraPreset: { position: [4.5, 2.2, 6.2], target: [0, -0.5, -0.4] },
    soundProfile: 'spacecraft_interiors',
    prefetch: () => {
      void import('@/scenes/CosmicLabs/SpacecraftAndExploration/SpacecraftInteriorScene');
      void import('@/ui/CosmicLabs/SpacecraftInteriorHUD');
    },
    SceneComponent: SpacecraftInteriorsSceneShell,
    HudComponent: SpacecraftInteriorsHudShell,
    applySubMode: (subMode) => {
      useAppStore.getState().setSpacecraftSubMode(subMode as SpacecraftSubModeInput);
    },
  },
  edl_descent: {
    id: 'edl_descent',
    category: 'surfaces',
    commandId: 'edl_descent',
    commandCategoryKey: 'cosmic.tabSurfaces',
    titleKey: 'cosmic.edlDescentTitle',
    subtitleKey: 'cosmic.edlDescentSub',
    legacySubModes: ['apollo_artemis_lunar', 'mars_skycrane_edl', 'titan_huygens_chute'],
    cameraPreset: { position: [14.0, 14.0, 24.0], target: [0, 5.5, 0] },
    soundProfile: 'edl_descent',
    prefetch: () => {
      void import('@/scenes/CosmicLabs/SolarAndPlanetary/EdlDescentScene');
      void import('@/ui/CosmicLabs/EdlDescentHUD');
    },
    SceneComponent: EdlDescentSceneShell,
    HudComponent: EdlDescentHudShell,
    applySubMode: (subMode) => {
      useAppStore.getState().setEdlMissionId(subMode as EdlScenarioId);
    },
  },
  subsurface_cryo_ocean: {
    id: 'subsurface_cryo_ocean',
    category: 'surfaces',
    commandId: 'subsurface_cryo_ocean',
    commandCategoryKey: 'cosmic.tabSurfaces',
    titleKey: 'cosmic.subsurfaceCryoOceanTitle',
    subtitleKey: 'cosmic.subsurfaceCryoOceanSub',
    legacySubModes: ['europa', 'enceladus', 'titan', 'cryo_ocean_dive', 'jwst_transmission_retrieval'],
    cameraPreset: { position: [0, 3.2, 18.5], target: [0, 0.2, 0] },
    soundProfile: 'subsurface_cryo_ocean',
    prefetch: () => {
      void import('@/scenes/CosmicLabs/SolarAndPlanetary/SubsurfaceCryoOceanScene');
      void import('@/ui/CosmicLabs/SubsurfaceCryoOceanHUD');
    },
    SceneComponent: SubsurfaceCryoOceanSceneShell,
    HudComponent: SubsurfaceCryoOceanHudShell,
    applySubMode: (subMode) => {
      const store = useAppStore.getState();
      if (subMode === 'europa' || subMode === 'enceladus' || subMode === 'titan') {
        store.setCryoWorldId(subMode);
        store.setCryoBioSubMode('cryo_ocean_dive');
      } else if (subMode === 'cryo_ocean_dive' || subMode === 'jwst_transmission_retrieval') {
        store.setCryoBioSubMode(subMode);
      }
    },
  },
  multi_messenger: {
    id: 'multi_messenger',
    category: 'physics',
    commandId: 'multi_messenger',
    commandCategoryKey: 'cosmic.tabPhysics',
    titleKey: 'cosmic.multiMessengerTitle',
    subtitleKey: 'cosmic.multiMessengerSub',
    legacySubModes: ['eht_vlbi', 'eht_vlbi_synthesis', 'gw_sky_triangulation', 'icecube_neutrino'],
    cameraPreset: { position: [0, 5.2, 14.5], target: [0, 0, 0] },
    soundProfile: 'multi_messenger',
    prefetch: () => {
      void import('@/scenes/CosmicLabs/RelativisticAndCompact/MultiMessengerScene');
      void import('@/ui/CosmicLabs/MultiMessengerHUD');
    },
    SceneComponent: MultiMessengerSceneShell,
    HudComponent: MultiMessengerHudShell,
    applySubMode: (subMode) => {
      useAppStore.getState().setMultiMessengerSubMode(subMode as MultiMessengerModeInput);
    },
  },
  comet_bolide: {
    id: 'comet_bolide',
    category: 'deep_space',
    commandId: 'comet_bolide',
    commandCategoryKey: 'cosmic.tabDeepSpace',
    titleKey: 'cosmic.cometBolideTitle',
    subtitleKey: 'cosmic.cometBolideSub',
    legacySubModes: ['comet_nucleus', 'nucleus_rosetta', 'meteoroid_stream', 'bolide_entry'],
    cameraPreset: { position: [0, 4.5, 15.5], target: [0, 0, 0] },
    soundProfile: 'comet_bolide',
    prefetch: () => {
      void import('@/scenes/CosmicLabs/SpacecraftAndExploration/CometBolideScene');
      void import('@/ui/CosmicLabs/CometBolideHUD');
    },
    SceneComponent: CometBolideSceneShell,
    HudComponent: CometBolideHudShell,
    applySubMode: (subMode) => {
      useAppStore.getState().setCometBolideSubMode(subMode as CometBolideSubMode | 'nucleus_rosetta');
    },
  },
};

export const COSMIC_LAB_LIST: readonly CosmicLabEntry[] = Object.values(COSMIC_LAB_REGISTRY);
export const COSMIC_LAB_IDS: readonly ActiveCosmicLabId[] = Object.keys(
  COSMIC_LAB_REGISTRY
) as ActiveCosmicLabId[];

export function getCosmicLabEntry(lab: ActiveCosmicLab | string): CosmicLabEntry | null {
  if (!lab || lab === 'none') return null;
  return (COSMIC_LAB_REGISTRY as Record<string, CosmicLabEntry | undefined>)[lab] ?? null;
}

export function prefetchCosmicLabChunks(lab: ActiveCosmicLab | string): boolean {
  const entry = getCosmicLabEntry(lab);
  if (!entry) return false;
  entry.prefetch();
  return true;
}
