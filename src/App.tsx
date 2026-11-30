import React, { Component, ErrorInfo, ReactNode, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import { useShallow } from 'zustand/react/shallow';

import { SimulationManager } from '@/simulation/core/SimulationManager';
import { SimulationEventBus } from '@/simulation/core/SimulationEventBus';
import { ScenarioType } from '@/simulation/core/types';
import {
  useAppStore,
  type ActiveCosmicLab,
  type ActiveSpaceGame,
  type AnyActiveSurface,
  type EarthObservatoryId,
  type ExoplanetSystemId,
  type SkyCoordGridMode,
} from '@/stores/useAppStore';
import { usePlanetSandboxStore, type SolarChannelId } from '@/stores/usePlanetSandboxStore';
import { WebXRManager, type RendererWithXR } from '@/engine/xr/WebXRManager';
import { AssetManager } from '@/engine/assets/AssetManager';
import { CameraController } from '@/engine/camera/CameraController';
import { CameraManager } from '@/engine/camera/CameraManager';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { PerformanceManager } from '@/engine/performance/PerformanceManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { SpatialSceneAudioDirector } from '@/engine/audio/SpatialSceneAudioDirector';
import { getGalaxyLandmarkById, type GalaxyLandmarkId } from '@/data/milkyWayAtlasData';
import { decodeCosmosHash } from '@/engine/share/CosmosUrlCodec';
import { CinematicDirector } from '@/engine/camera/CinematicDirector';
import { HarmonicesMundiSynth } from '@/engine/audio/HarmonicesMundiSynth';
import { AstroCopilot } from '@/engine/ai/AstroCopilot';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useI18nStore } from '@/i18n';
import { getCosmicLabEntry } from '@/scenes/CosmicLabs/cosmicLabRegistry';
import { getSpaceGameEntry } from '@/scenes/SpaceGames/spaceGameRegistry';

import { SolarSystemScene } from '@/scenes/SolarSystem/SolarSystemScene';
import { GalaxyScene } from '@/scenes/Galaxy/GalaxyScene';
import { StarField } from '@/entities/StarField/StarField';
import { ReEntryPlasma } from '@/entities/Atmosphere/ReEntryPlasma';
import { WebXRTabletopRig } from '@/entities/XR/WebXRTabletopRig';
import { SuperNav } from '@/ui/Core/SuperNav';
import { TimeControls } from '@/ui/Core/TimeControls';
import { SolarRadarHUD } from '@/ui/SolarSystem/SolarRadarHUD';
import { TargetHUD } from '@/ui/SolarSystem/TargetHUD';
import { FlightHUD } from '@/ui/Core/FlightHUD';
import { TourController } from '@/ui/Core/TourController';
import { CommandPalette } from '@/ui/Core/CommandPalette';
import { DevOverlay } from '@/ui/Core/DevOverlay';
import { CinematicOverlay } from '@/ui/Core/CinematicOverlay';
import { MobileZoomControls } from '@/ui/Core/MobileZoomControls';

const lazyExport = (
  loader: () => Promise<Record<string, unknown>>,
  name: string
) => React.lazy(async () => ({ default: (await loader())[name] as React.ComponentType }));

// Lazy-loaded Simulation Scenarios, Compare, Surfaces, Modals & Overlay HUDs
const LaunchScene = lazyExport(() => import('@/scenes/Scenarios/Launch/LaunchScene'), 'LaunchScene');
const CockpitHUD = lazyExport(() => import('@/ui/Scenarios/CockpitHUD'), 'CockpitHUD');
const EarthHistoryScene = lazyExport(() => import('@/scenes/Scenarios/EarthHistory/EarthHistoryScene'), 'EarthHistoryScene');
const EarthTimelineHUD = lazyExport(() => import('@/ui/Scenarios/EarthTimelineHUD'), 'EarthTimelineHUD');
const CosmicEventScene = lazyExport(() => import('@/scenes/Scenarios/CosmicTimeline/CosmicEventScene'), 'CosmicEventScene');
const CosmicTimelineHUD = lazyExport(() => import('@/ui/Scenarios/CosmicTimelineHUD'), 'CosmicTimelineHUD');
const CosmicExtendedEraControlsHUD = lazyExport(() => import('@/ui/Scenarios/CosmicTimelineHUD'), 'CosmicExtendedEraControlsHUD');
const CompareScene = lazyExport(() => import('@/scenes/Compare/CompareScene'), 'CompareScene');
const CompareHUD = lazyExport(() => import('@/ui/SolarSystem/CompareHUD'), 'CompareHUD');
const MarsSurfaceScene = React.lazy(() => import('@/scenes/Surfaces/MarsSurfaceScene').then((m) => ({ default: m.MarsSurfaceScene })));
const MoonSurfaceScene = React.lazy(() => import('@/scenes/Surfaces/MoonSurfaceScene').then((m) => ({ default: m.MoonSurfaceScene })));
const ExtendedSurfacesScene = React.lazy(() => import('@/scenes/Surfaces/ExtendedSurfacesScene').then((m) => ({ default: m.ExtendedSurfacesScene })));
const ExtendedSurfaceHUD = React.lazy(() => import('@/ui/SolarSystem/ExtendedSurfaceHUD').then((m) => ({ default: m.ExtendedSurfaceHUD })));
const DeepSpaceFleetHUD = React.lazy(() => import('@/ui/SolarSystem/DeepSpaceFleetHUD').then((m) => ({ default: m.DeepSpaceFleetHUD })));
const MillersPlanetScene = React.lazy(() => import('@/scenes/CosmicLabs/CosmologyAndAstrophysics/MillersPlanetScene').then((m) => ({ default: m.MillersPlanetScene })));
const MillersHUD = React.lazy(() => import('@/ui/CosmicLabs/MillersHUD').then((m) => ({ default: m.MillersHUD })));
const EuropaSurfaceScene = React.lazy(() => import('@/scenes/Surfaces/EuropaSurfaceScene'));
const TitanSurfaceScene = React.lazy(() => import('@/scenes/Surfaces/TitanSurfaceScene'));
const PlanetaryEventSurfaceScene = React.lazy(() => import('@/scenes/EventSurface/PlanetaryEventSurfaceScene'));
const SurfaceHUD = React.lazy(() => import('@/ui/SolarSystem/SurfaceHUD').then((m) => ({ default: m.SurfaceHUD })));
const EventSurfaceHUD = React.lazy(() => import('@/ui/SolarSystem/EventSurfaceHUD').then((m) => ({ default: m.EventSurfaceHUD })));
const SolarStormHUD = lazyExport(() => import('@/ui/SolarSystem/SolarStormHUD'), 'SolarStormHUD');
const MissionPlannerHUD = lazyExport(() => import('@/ui/SolarSystem/MissionPlannerHUD'), 'MissionPlannerHUD');
const AlignmentObservatoryHUD = lazyExport(() => import('@/ui/SolarSystem/AlignmentObservatoryHUD'), 'AlignmentObservatoryHUD');
const MultiSpectralHUD = lazyExport(() => import('@/ui/CosmicLabs/MultiSpectralHUD'), 'MultiSpectralHUD');
const MultiSpectralComparatorLayer = lazyExport(() => import('@/ui/SolarSystem/MultiSpectralComparatorLayer'), 'MultiSpectralComparatorLayer');
const LightSpeedDsnHUD = lazyExport(() => import('@/ui/SolarSystem/LightSpeedDsnHUD'), 'LightSpeedDsnHUD');
const DataSonificationHUD = lazyExport(() => import('@/ui/SolarSystem/DataSonificationHUD'), 'DataSonificationHUD');
const SandboxToolbar = React.lazy(() => import('@/ui/SolarSystem/SandboxToolbar').then((m) => ({ default: m.SandboxToolbar })));
const TarsHologram = React.lazy(() => import('@/ui/Core/TarsHologram').then((m) => ({ default: m.TarsHologram })));
const SpaceGameHubModal = React.lazy(() => import('@/ui/SpaceGames/SpaceGameHubModal').then((m) => ({ default: m.SpaceGameHubModal })));
const ScaleExplorer = lazyExport(() => import('@/ui/Core/ScaleExplorer'), 'ScaleExplorer');
const PhotoModeModal = lazyExport(() => import('@/ui/Modals/PhotoModeModal'), 'PhotoModeModal');
const SettingsModal = lazyExport(() => import('@/ui/Modals/SettingsModal'), 'SettingsModal');
const WebXRSpatialHUD = React.lazy(() => import('@/ui/Core/WebXRSpatialHUD').then((m) => ({ default: m.WebXRSpatialHUD })));
const GalaxyAtlasHUD = React.lazy(() => import('@/ui/SolarSystem/GalaxyAtlasHUD').then((m) => ({ default: m.GalaxyAtlasHUD })));
const CosmicPassportModal = React.lazy(() => import('@/ui/Modals/CosmicPassportModal').then((m) => ({ default: m.CosmicPassportModal })));
const AstroStoryStudioModal = lazyExport(() => import('@/ui/Modals/AstroStoryStudioModal'), 'AstroStoryStudioModal');

const EXTENDED_SURFACE_SET = new Set<string>(['venus', 'io', 'enceladus', 'pluto', 'mercury', 'triton']);
const CORE_SURFACE_SET = new Set<string>(['mars', 'moon', 'europa', 'titan']);

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  state: { hasError: boolean; error: Error | null } = { hasError: false, error: null };
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Universe Engine React Boundary caught an error:', error, errorInfo);
  }
  render() {
    if (!this.state.hasError) return this.props.children;
    const isVi = useI18nStore.getState().language === 'vi';
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 text-white p-6">
        <div className="max-w-md p-6 rounded-2xl glass-panel-glow border border-red-500/40 text-center">
          <h2 className="text-xl font-bold text-red-400 mb-2">
            {isVi ? 'Động Cơ Đồ Họa Tạm Dừng' : 'Graphics Engine Halted'}
          </h2>
          <p className="text-sm text-slate-300 mb-4">
            {this.state.error?.message ||
              (isVi ? 'Lỗi không mong muốn trong ống dẫn WebGL.' : 'Unexpected WebGL pipeline error.')}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-sky-600 hover:bg-sky-500 rounded-lg text-sm font-semibold transition-all cursor-pointer"
          >
            {isVi ? 'Khởi Tạo Lại Động Cơ' : 'Re-initialize Engine'}
          </button>
        </div>
      </div>
    );
  }
}

const DEFAULT_HASH_CAM_POS: readonly [number, number, number] = [110, 35, 95];
const DEFAULT_HASH_CAM_TGT: readonly [number, number, number] = [0, 0, 0];

function tupleDiffers(a: readonly [number, number, number], b: readonly [number, number, number]): boolean {
  return Math.abs(a[0] - b[0]) > 1e-4 || Math.abs(a[1] - b[1]) > 1e-4 || Math.abs(a[2] - b[2]) > 1e-4;
}

export function applyCosmosHash(
  rawHash?: string,
  focusWhenReady?: (target: string, triesLeft: number) => void
): boolean {
  const hash = rawHash ?? (typeof window !== 'undefined' ? window.location.hash : '');
  if (!hash) return false;
  const decoded = decodeCosmosHash(hash);
  if (!decoded) return false;

  const store = useAppStore.getState();
  const orch = ModeOrchestrator.getInstance();
  const cam = CameraManager.getInstance();

  SimulationClock.getInstance().simulationTime = decoded.simTime;
  store.setTimeScale(decoded.timeScale);
  store.setSpectralBand(decoded.band);
  store.setCustomTourStops(decoded.stops);

  if (decoded.exoSystem) store.setExoplanetSystemId(decoded.exoSystem as ExoplanetSystemId);
  if (decoded.observatory) store.setEarthObservatoryId(decoded.observatory as EarthObservatoryId);
  if (decoded.skyGrid) store.setSkyCoordGridMode(decoded.skyGrid as SkyCoordGridMode);
  if (decoded.precessionYear !== undefined) store.setPrecessionYear(decoded.precessionYear);
  if (decoded.solarChannel) usePlanetSandboxStore.getState().setSolarChannel(decoded.solarChannel as SolarChannelId);
  if (decoded.epochYear !== undefined) usePlanetSandboxStore.getState().setEpochState(true, decoded.epochYear);

  const hasCustomCam =
    tupleDiffers(decoded.camPos, DEFAULT_HASH_CAM_POS) || tupleDiffers(decoded.camTgt, DEFAULT_HASH_CAM_TGT);

  if (decoded.surface && decoded.surface !== 'none') {
    orch.enterSurface(decoded.surface as AnyActiveSurface);
  } else if (decoded.lab && decoded.lab !== 'none') {
    if (decoded.subMode) orch.applyLabSubMode(decoded.lab, decoded.subMode);
    orch.enterCosmicLab(decoded.lab);
    if (decoded.subMode) cam.setCosmicLabSubView(decoded.lab, decoded.subMode);
  } else {
    if (store.activeCosmicLab !== 'none' || store.activeSurface !== 'none') {
      orch.exitAllModes();
    }
    if (decoded.targetId) {
      store.setTargetId(decoded.targetId);
      if (!hasCustomCam) {
        if (focusWhenReady) focusWhenReady(decoded.targetId, 45);
        else if (cam.camera) cam.focusPlanet(decoded.targetId);
      }
    }
  }

  if (hasCustomCam) cam.applyOrbitPose(decoded.camPos, decoded.camTgt);
  return true;
}

function handleEnterGalaxyLandmark(id: GalaxyLandmarkId): void {
  const lm = getGalaxyLandmarkById(id);
  if (!lm) return;
  const orch = ModeOrchestrator.getInstance();
  const store = useAppStore.getState();

  if (lm.actionType === 'exoplanet_atlas' && lm.exoplanetSystemId) {
    orch.enterExoplanetSystem(lm.exoplanetSystemId);
  } else if (lm.actionType === 'relativity_lab') {
    orch.enterCosmicLab('relativity_lab');
  } else if (lm.actionType === 'stellar_lab') {
    if (lm.id === 'crab_m1') store.setStellarNebulaId('crab');
    else if (lm.id === 'eagle_m16') store.setStellarNebulaId('pillars');
    store.setStellarLabTab('nebula');
    orch.enterCosmicLab('stellar_lab');
  } else if (lm.actionType === 'solar_system') {
    store.setTargetId('sun');
    CameraManager.getInstance().flyToSolarSystemOverview();
  } else if (lm.actionType === 'lock_view') {
    store.setGalaxyAtlasSelectedId(id);
    CameraManager.getInstance().flyToGalaxyLandmark(lm.scenePosition);
  }
}

const _spatialForwardScratch = new THREE.Vector3();
const _spatialUpScratch = new THREE.Vector3(0, 1, 0);
const _spatialPosTuple: [number, number, number] = [0, 0, 0];
const _spatialFwdTuple: [number, number, number] = [0, 0, -1];
const _spatialUpTuple: [number, number, number] = [0, 1, 0];

const EngineLoop: React.FC = () => {
  const timeScale = useAppStore((state) => state.timeScale);
  const targetId = useAppStore((state) => state.targetId);

  useFrame((state, delta) => {
    if (!state.scene.environment) {
      const envTex = AssetManager.getInstance().getSpaceEnvironment(state.gl);
      if (envTex) {
        state.scene.environment = envTex;
        state.scene.environmentIntensity = 0.92;
        if (typeof document !== 'undefined') {
          document.querySelector('main')?.setAttribute('data-cinema-ibl', 'ready');
        }
      }
    }
    const store = useAppStore.getState();
    state.gl.toneMappingExposure = store.photoMode ? store.photoExposure : 1.18;
    const pm = PerformanceManager.getInstance();
    pm.recordRendererInfo(state.gl);
    const smoothDt = SimulationClock.getInstance().advanceByDelta(delta);
    pm.recordFrame(performance.now());
    CinematicDirector.getInstance().update(smoothDt || delta);
    HarmonicesMundiSynth.getInstance().update(timeScale, targetId === 'blackhole');

    if (store.spatialAudioEnabled && store.soundEnabled) {
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      state.camera.getWorldDirection(_spatialForwardScratch);
      _spatialUpScratch.copy(state.camera.up).applyQuaternion(state.camera.quaternion).normalize();
      _spatialPosTuple[0] = state.camera.position.x;
      _spatialPosTuple[1] = state.camera.position.y;
      _spatialPosTuple[2] = state.camera.position.z;
      _spatialFwdTuple[0] = _spatialForwardScratch.x;
      _spatialFwdTuple[1] = _spatialForwardScratch.y;
      _spatialFwdTuple[2] = _spatialForwardScratch.z;
      _spatialUpTuple[0] = _spatialUpScratch.x;
      _spatialUpTuple[1] = _spatialUpScratch.y;
      _spatialUpTuple[2] = _spatialUpScratch.z;
      SpatialSceneAudioDirector.getInstance().updateFromCamera(
        _spatialPosTuple,
        _spatialFwdTuple,
        _spatialUpTuple,
        nowMs,
        true
      );
    }

    const screenshotCb = CameraManager.getInstance().consumeScreenshotCallback();
    if (screenshotCb) {
      state.gl.render(state.scene, state.camera);
      screenshotCb(state.gl.domElement.toDataURL('image/png'));
    }
  }, -2);

  return null;
};

const UniverseScene: React.FC<{ isVi: boolean; onExitCosmicLab: () => void }> = ({
  isVi,
  onExitCosmicLab,
}) => {
  const sc = useAppStore(
    useShallow((s) => ({
      cameraMode: s.cameraMode,
      compareMode: s.compareMode,
      activeSurface: s.activeSurface,
      activeEventSurfaceId: s.activeEventSurfaceId,
      activeCosmicLab: s.activeCosmicLab,
      activeSpaceGame: s.activeSpaceGame,
      inExoSystem: s.inExoSystem,
      reEntryActive: s.reEntryActive,
      galaxyAtlasSelectedId: s.galaxyAtlasSelectedId,
      webXrTabletopPreview: s.webXrTabletopPreview,
      webXrOpen: s.webXrOpen,
    }))
  );

  const [activeScenario, setActiveScenario] = useState<ScenarioType>(
    SimulationManager.getInstance().getActiveScenario()
  );

  useEffect(() => {
    return SimulationEventBus.getInstance().on('simulation:scenario_change', setActiveScenario);
  }, []);

  if (sc.compareMode) {
    return (
      <Suspense fallback={null}>
        <CompareScene />
      </Suspense>
    );
  }

  const galaxyGroupVisible = sc.cameraMode === 'GALAXY' || sc.cameraMode === 'TRANSITIONING';
  const activeCosmicLabEntry = getCosmicLabEntry(sc.activeCosmicLab);
  const activeSpaceGameEntry = getSpaceGameEntry(sc.activeSpaceGame);
  const LabSceneComponent = activeCosmicLabEntry?.SceneComponent;
  const GameSceneComponent = activeSpaceGameEntry?.SceneComponent;

  const handleFocusPlanet = (id: string) => {
    useAppStore.getState().setTargetId(id);
    if (id === 'blackhole') CameraManager.getInstance().flyToBlackHole();
    else if (id === 'pulsar') CameraManager.getInstance().flyToPulsar();
    else CameraManager.getInstance().focusPlanet(id);
  };

  return (
    <>
      <ReEntryPlasma active={sc.reEntryActive} />
      <Suspense fallback={null}>
        {sc.activeSurface === 'mars' && <MarsSurfaceScene visible />}
        {sc.activeSurface === 'moon' && <MoonSurfaceScene visible />}
        {sc.activeSurface === 'europa' && <EuropaSurfaceScene visible />}
        {sc.activeSurface === 'titan' && <TitanSurfaceScene visible />}
        {EXTENDED_SURFACE_SET.has(sc.activeSurface) && (
          <ExtendedSurfacesScene
            surfaceId={sc.activeSurface as 'venus' | 'io' | 'enceladus' | 'pluto' | 'mercury' | 'triton'}
            visible
          />
        )}
        {sc.activeEventSurfaceId !== null && <PlanetaryEventSurfaceScene />}

        {LabSceneComponent && <LabSceneComponent isVi={isVi} onExit={onExitCosmicLab} />}
        {GameSceneComponent && <GameSceneComponent />}

        {sc.inExoSystem && (
          <MillersPlanetScene visible={sc.inExoSystem} onExit={() => useAppStore.getState().setInExoSystem(false)} />
        )}

        {activeScenario === 'earth_launch' && <LaunchScene />}
        {activeScenario === 'earth_history' && <EarthHistoryScene />}
        {activeScenario === 'cosmic_history' && <CosmicEventScene />}
      </Suspense>

      {activeScenario === 'none' &&
        sc.activeSurface === 'none' &&
        sc.activeEventSurfaceId === null &&
        sc.activeCosmicLab === 'none' &&
        sc.activeSpaceGame === 'none' &&
        !sc.inExoSystem && (
          <>
            <StarField />
            <WebXRTabletopRig previewActive={sc.webXrTabletopPreview || sc.webXrOpen}>
              <SolarSystemScene
                omitStarField
                onSelectPlanet={(id) => useAppStore.getState().setTargetId(id)}
                onFocusPlanet={handleFocusPlanet}
                onEnterWormhole={() => {
                  AudioManager.getInstance().playWarpDrive();
                  ModeOrchestrator.getInstance().exitAllModes();
                  useAppStore.getState().setInExoSystem(true);
                }}
              />
              <group visible={galaxyGroupVisible}>
                <GalaxyScene
                  onEnterSolarSystem={() => {
                    useAppStore.getState().setTargetId('sun');
                    CameraManager.getInstance().flyToSolarSystemOverview();
                  }}
                  selectedLandmarkId={sc.galaxyAtlasSelectedId}
                  onSelectLandmark={(id) => useAppStore.getState().setGalaxyAtlasSelectedId(id)}
                  onEnterLandmark={handleEnterGalaxyLandmark}
                />
              </group>
            </WebXRTabletopRig>
          </>
        )}
    </>
  );
};

function handleEscapeShortcut(e: KeyboardEvent, isTextInput: boolean): void {
  const s = useAppStore.getState();
  const orch = ModeOrchestrator.getInstance();
  const halt = (fn: () => void) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    fn();
  };
  if (s.isCommandPaletteOpen) return halt(() => s.setCommandPaletteOpen(false));
  if (isTextInput) return;

  const modalClosers: Array<[boolean, () => void]> = [
    [s.webXrOpen, () => s.setWebXrOpen(false)],
    [s.cosmicPassportOpen, () => s.setCosmicPassportOpen(false)],
    [s.isSettingsOpen, () => s.setSettingsOpen(false)],
    [s.gameHubOpen, () => s.setGameHubOpen(false)],
    [s.scaleExplorer, () => s.setScaleExplorer(false)],
    [s.photoMode, () => s.setPhotoMode(false)],
    [s.isSandboxOpen, () => s.setSandboxOpen(false)],
    [s.isTarsOpen, () => s.setTarsOpen(false)],
    [s.activeSpaceGame !== 'none', () => orch.exitSpaceGame()],
  ];
  for (const [open, close] of modalClosers) {
    if (open) return halt(close);
  }

  if (s.compareMode) return s.setCompareMode(false);
  if (s.activeTour) return s.stopTour();
  if (s.planetariumTelescopeTarget !== 'none') {
    s.setPlanetariumTelescopeTarget('none');
    CameraManager.getInstance().setFov(50);
    return;
  }
  const subResetMap: Array<[boolean, () => void]> = [
    [s.activeCosmicLab === 'trappist_exoplanets' && s.trappistViewMode === 'surface_e', () => {
      s.setTrappistViewMode('system');
      CameraManager.getInstance().setCosmicLabSubView('trappist_exoplanets', 'system');
    }],
    [s.activeCosmicLab === 'relativity_lab' && s.relativityTab === 'bh_dive', () => {
      s.setRelativityDivePlaying(false);
      s.setRelativityTab('dilation_lensing');
      CameraManager.getInstance().setCosmicLabSubView('relativity_lab', 'dilation_lensing');
    }],
    [s.activeCosmicLab === 'kirkwood_yarkovsky' && s.kirkwoodViewMode === 'thermal_asteroid', () => {
      s.setKirkwoodViewMode('belt_resonances');
      CameraManager.getInstance().setCosmicLabSubView('kirkwood_yarkovsky', 'belt_resonances');
    }],
  ];
  for (const [cond, reset] of subResetMap) {
    if (cond) return reset();
  }
  if (s.activeEventSurfaceId !== null) return orch.exitEventSurface();
  if (s.activeCosmicLab !== 'none') return orch.exitCosmicLab();

  if (s.storyStudioOpen) return halt(() => s.setStoryStudioOpen(false));
  if (s.lightSpeedDsnOpen) return halt(() => orch.toggleLightSpeedDsn(false));
  if (s.sonificationOpen) return halt(() => orch.toggleSonification(false));
  if (s.deepSpaceFleetOpen) return halt(() => orch.toggleDeepSpaceFleet(false));
  if (s.solarStormActive) return orch.toggleSolarStorm(false);
  if (s.missionPlannerOpen) return orch.toggleMissionPlanner(false);
  if (s.alignmentObservatoryOpen) return orch.toggleAlignmentObservatory(false);
  if (s.scienceMode) return orch.toggleScienceMode(false);
  if (s.cinemaMode) CinematicDirector.getInstance().exitCinemaMode();
  if (s.activeSurface !== 'none') orch.startSurfaceTakeoff();
  if (s.inExoSystem) s.setInExoSystem(false);
}

export default function App() {
  const st = useAppStore(
    useShallow((s) => ({
      cameraMode: s.cameraMode,
      compareMode: s.compareMode,
      activeTour: s.activeTour,
      customTourActive: s.customTourActive,
      photoMode: s.photoMode,
      cinemaMode: s.cinemaMode,
      quality: s.graphicsQuality,
      detectedGPUTier: s.detectedGPUTier,
      isTabHidden: s.isTabHidden,
      activeSurface: s.activeSurface,
      activeEventSurfaceId: s.activeEventSurfaceId,
      activeCosmicLab: s.activeCosmicLab,
      activeSpaceGame: s.activeSpaceGame,
      solarStormActive: s.solarStormActive,
      missionPlannerOpen: s.missionPlannerOpen,
      alignmentObservatoryOpen: s.alignmentObservatoryOpen,
      scienceMode: s.scienceMode,
      lightSpeedDsnOpen: s.lightSpeedDsnOpen,
      sonificationOpen: s.sonificationOpen,
      deepSpaceFleetOpen: s.deepSpaceFleetOpen,
      showProbeTrails: s.showProbeTrails,
      selectedProbeId: s.selectedProbeId,
      povLockedProbeId: s.povLockedProbeId,
      inExoSystem: s.inExoSystem,
      isSandboxOpen: s.isSandboxOpen,
      isTarsOpen: s.isTarsOpen,
      isSettingsOpen: s.isSettingsOpen,
      gameHubOpen: s.gameHubOpen,
      scaleExplorer: s.scaleExplorer,
      storyStudioOpen: s.storyStudioOpen,
      webXrOpen: s.webXrOpen,
      cosmicPassportOpen: s.cosmicPassportOpen,
      cosmicPassportTab: s.cosmicPassportTab,
      targetId: s.targetId,
      galaxyAtlasSelectedId: s.galaxyAtlasSelectedId,
      webXrTabletopPreview: s.webXrTabletopPreview,
    }))
  );

  const [activeScenario, setActiveScenario] = useState<ScenarioType>(
    SimulationManager.getInstance().getActiveScenario()
  );
  const [webglContextLost, setWebglContextLost] = useState(false);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const canvasCleanupRef = useRef<(() => void) | null>(null);
  const lastModalFocusRef = useRef<HTMLElement | null>(null);
  const wasModalOpenRef = useRef(false);

  const anyModalOpen =
    st.isSettingsOpen || st.gameHubOpen || st.scaleExplorer || st.photoMode || st.storyStudioOpen || st.webXrOpen || st.cosmicPassportOpen;
  useEffect(() => {
    if (anyModalOpen && !wasModalOpenRef.current) {
      lastModalFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    } else if (!anyModalOpen && wasModalOpenRef.current) {
      const prev = lastModalFocusRef.current;
      lastModalFocusRef.current = null;
      if (prev && prev.isConnected) queueMicrotask(() => prev.focus({ preventScroll: true }));
    }
    wasModalOpenRef.current = anyModalOpen;
  }, [anyModalOpen]);

  const handleCanvasCreated = useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    rendererRef.current = gl;
    PerformanceManager.getInstance().markBootReady();
    canvasCleanupRef.current?.();
    const el = gl.domElement;
    const onLost = (e: Event) => { e.preventDefault(); setWebglContextLost(true); };
    const onRestored = () => setWebglContextLost(false);
    el.addEventListener('webglcontextlost', onLost);
    el.addEventListener('webglcontextrestored', onRestored);
    canvasCleanupRef.current = () => {
      el.removeEventListener('webglcontextlost', onLost);
      el.removeEventListener('webglcontextrestored', onRestored);
    };
  }, []);

  useEffect(() => {
    if (st.targetId) useAppStore.getState().recordDiscoveredBody(st.targetId);
  }, [st.targetId]);

  useEffect(() => {
    if (import.meta.env.PROD && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const onLoad = () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); };
      if (document.readyState === 'complete') onLoad();
      else {
        window.addEventListener('load', onLoad, { once: true });
        return () => window.removeEventListener('load', onLoad);
      }
    }
    return undefined;
  }, []);

  useEffect(() => () => { canvasCleanupRef.current?.(); canvasCleanupRef.current = null; }, []);
  useEffect(() => SimulationEventBus.getInstance().on('simulation:scenario_change', setActiveScenario), []);

  const pm = PerformanceManager.getInstance();
  const [, setAdaptiveQualityTick] = useState(0);
  useEffect(() => pm.subscribe(() => setAdaptiveQualityTick((n) => n + 1)), [pm]);
  const profile = pm.getQualityProfile(st.quality, st.detectedGPUTier);

  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.dataset.quality = profile.resolvedTier;
  }, [profile.resolvedTier]);

  useEffect(() => {
    if (st.activeSurface !== 'none') CameraManager.getInstance().setSurfaceMode(st.activeSurface);
  }, [st.activeSurface]);

  useEffect(() => {
    if (st.inExoSystem) CameraManager.getInstance().setExoSystemMode(true);
  }, [st.inExoSystem]);

  const prevTabletopPreviewRef = useRef(false);
  useEffect(() => {
    const prev = prevTabletopPreviewRef.current;
    prevTabletopPreviewRef.current = st.webXrTabletopPreview;
    if (prev === st.webXrTabletopPreview) return;
    const xrStatus = WebXRManager.getInstance().getStatus();
    if (xrStatus.activeMode === 'immersive-ar' && xrStatus.isActive) return;
    CameraManager.getInstance().setTabletopPreviewMode(st.webXrTabletopPreview, xrStatus.tabletopElevationM);
  }, [st.webXrTabletopPreview]);

  useEffect(() => {
    AstroCopilot.getInstance().setCommandListener((cmd) => {
      const store = useAppStore.getState();
      const cam = CameraManager.getInstance();
      const orch = ModeOrchestrator.getInstance();
      if (cmd.type === 'NAVIGATE' && cmd.payload) {
        orch.exitAllModes();
        store.setTargetId(cmd.payload);
        if (cmd.payload === 'blackhole') cam.flyToBlackHole();
        else cam.focusPlanet(cmd.payload);
      } else if (cmd.type === 'COMPARE' && cmd.payload) {
        const [a, b] = cmd.payload.split(',');
        if (a && b) {
          orch.exitAllModes();
          store.setComparePlanets(a.trim(), b.trim());
          store.setCompareMode(true);
          cam.flyToCompareView();
        }
      } else if (cmd.type === 'LAUNCH_LAB' && cmd.payload) {
        orch.enterCosmicLab(cmd.payload as ActiveCosmicLab);
      } else if (cmd.type === 'LAUNCH_SURFACE' && cmd.payload) {
        orch.enterSurface(cmd.payload as AnyActiveSurface);
      } else if (cmd.type === 'LAUNCH_GAME' && cmd.payload) {
        orch.enterSpaceGame(cmd.payload as Exclude<ActiveSpaceGame, 'none'>);
      } else if (cmd.type === 'OPEN_PASSPORT') {
        const tab = cmd.payload === 'almanac' || cmd.payload === 'quiz' ? cmd.payload : 'passport';
        store.setCosmicPassportOpen(true, tab);
      } else if (cmd.type === 'OPEN_WEBXR') {
        store.setWebXrOpen(true);
      } else if (cmd.type === 'TOGGLE_NIGHT_VISION') {
        store.setNightVisionRed(!store.nightVisionRed);
      } else if (cmd.type === 'CINEMA') {
        orch.exitAllModes();
        CinematicDirector.getInstance().enterCinemaMode('AUTO');
      } else if (cmd.type === 'MUSIC') {
        HarmonicesMundiSynth.getInstance().toggle();
        store.toggleHarmonicesMundi();
      } else if (cmd.type === 'GALAXY') {
        orch.exitAllModes();
        cam.flyToGalaxyView();
      } else if (cmd.type === 'PULSAR') {
        orch.exitAllModes();
        store.setTargetId('pulsar');
        cam.flyToPulsar();
      }
    });
  }, []);

  useEffect(() => {
    let pendingRaf = 0;
    const cancelPendingFocus = () => {
      if (pendingRaf) { window.cancelAnimationFrame(pendingRaf); pendingRaf = 0; }
    };
    const focusOnceCameraReady = (target: string, triesLeft: number) => {
      const cam = CameraManager.getInstance();
      if (cam.camera) { cam.focusPlanet(target); return; }
      if (triesLeft > 0) pendingRaf = window.requestAnimationFrame(() => focusOnceCameraReady(target, triesLeft - 1));
    };
    const handleHashChange = () => {
      if (typeof window === 'undefined') return;
      cancelPendingFocus();
      applyCosmosHash(window.location.hash, focusOnceCameraReady);
    };
    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => { cancelPendingFocus(); window.removeEventListener('hashchange', handleHashChange); };
  }, []);

  useEffect(() => () => ModeOrchestrator.getInstance().cancelPendingTakeoff(), []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLInputElement | null;
      const isTextInput = Boolean(
        targetEl && (['TEXTAREA', 'SELECT'].includes(targetEl.tagName) || (targetEl.tagName === 'INPUT' && targetEl.type !== 'range'))
      );

      if (e.key === 'Escape') { handleEscapeShortcut(e, isTextInput); return; }
      if (isTextInput || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;

      const s = useAppStore.getState();
      if (s.activeSpaceGame !== 'none' || s.gameHubOpen) return;

      const key = e.key.toLowerCase();
      const canEnterSolarOverlay =
        SimulationManager.getInstance().getActiveScenario() === 'none' &&
        s.activeSurface === 'none' &&
        s.activeCosmicLab === 'none';

      if (key === 'c') {
        e.preventDefault();
        const director = CinematicDirector.getInstance();
        if (s.cinemaMode) director.exitCinemaMode();
        else { ModeOrchestrator.getInstance().exitAllModes(); director.enterCinemaMode('AUTO'); }
      } else if (key === 't') { e.preventDefault(); s.setTarsOpen(!s.isTarsOpen); }
      else if (key === 'b') { e.preventDefault(); s.setSandboxOpen(!s.isSandboxOpen); }
      else if (key === 'm') { e.preventDefault(); s.toggleStarMap(); }
      else if (key === 'r' && s.cameraMode !== 'FREE_FLIGHT') { e.preventDefault(); s.toggleRadar(); }
      else if (key === 'l' && canEnterSolarOverlay) { e.preventDefault(); ModeOrchestrator.getInstance().toggleAlignmentObservatory(); }
      else if (key === 'v' && canEnterSolarOverlay) { e.preventDefault(); ModeOrchestrator.getInstance().toggleScienceMode(); }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleExitCosmicLab = useCallback(() => ModeOrchestrator.getInstance().exitCosmicLab(), []);
  const handleTakeoff = () => ModeOrchestrator.getInstance().startSurfaceTakeoff();

  const { activeSurface, activeSpaceGame, cameraMode } = st;
  const isStandaloneView =
    activeSurface !== 'none' ||
    st.activeEventSurfaceId !== null ||
    st.activeCosmicLab !== 'none' ||
    activeSpaceGame !== 'none' ||
    st.inExoSystem;
  const shadowsActive = activeSurface !== 'none' || activeSpaceGame !== 'none';
  const isVi = useI18nStore((s) => s.language) === 'vi';
  const showBaseSolarHud = activeScenario === 'none' && !st.photoMode && !st.cinemaMode && !isStandaloneView;
  const showSolarRightDock =
    showBaseSolarHud && cameraMode !== 'GALAXY' && cameraMode !== 'FREE_FLIGHT' && !st.compareMode && !st.activeTour;

  const activeCosmicLabEntry = getCosmicLabEntry(st.activeCosmicLab);
  const activeSpaceGameEntry = getSpaceGameEntry(st.activeSpaceGame);
  const LabHudComponent = activeCosmicLabEntry?.HudComponent;
  const GameHudComponent = activeSpaceGameEntry?.HudComponent;
  const storeActions = useAppStore.getState();

  return (
    <ErrorBoundary>
      <main className="relative w-screen h-[100dvh] overflow-hidden overscroll-none bg-[#020204]">
        <Canvas
          shadows={shadowsActive}
          frameloop={st.isTabHidden ? 'never' : 'always'}
          onCreated={handleCanvasCreated}
          gl={{
            antialias: false,
            stencil: false,
            powerPreference: 'high-performance',
            alpha: false,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.18,
          }}
          dpr={profile.dpr}
          camera={{ position: [110, 35, 95], fov: 50, near: 0.1, far: 80000 }}
          className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
        >
          <Suspense fallback={null}>
            <EngineLoop />
            <UniverseScene isVi={isVi} onExitCosmicLab={handleExitCosmicLab} />
            <CameraController />
            {profile.enablePostProcessing && profile.enableBloom && (
              <EffectComposer multisampling={profile.resolvedTier === 'HIGH' || profile.resolvedTier === 'ULTRA' ? 4 : 0}>
                <Bloom luminanceThreshold={0.78} luminanceSmoothing={0.3} intensity={1.15} mipmapBlur />
              </EffectComposer>
            )}
          </Suspense>
        </Canvas>

        {/* Zero-FBO CSS Vignette across all quality tiers (O15) */}
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-10"
          style={{ background: 'radial-gradient(circle at center, transparent 52%, rgba(0, 0, 0, 0.72) 100%)' }}
        />

        {webglContextLost && (
          <div
            role="alert"
            data-testid="webgl-context-lost-banner"
            className="fixed inset-x-4 top-16 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[min(460px,calc(100vw-2rem))] z-[90] glass-panel-glow border border-amber-400/50 rounded-2xl p-4 flex items-center justify-between gap-3 pointer-events-auto shadow-2xl"
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-amber-300">
                {isVi ? 'Mất Kết Nối Ngữ Cảnh WebGL' : 'WebGL Context Interrupted'}
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                {isVi ? 'GPU đang khôi phục bộ nhớ đồ họa. Bạn có thể chờ hoặc tải lại.' : 'GPU is restoring graphics memory. Wait a moment or reload.'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-3 py-1.5 rounded-xl bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-xs font-semibold text-amber-100 shrink-0 cursor-pointer"
            >
              {isVi ? 'Tải Lại' : 'Reload'}
            </button>
          </div>
        )}

        <Suspense fallback={null}>
          {activeScenario === 'earth_launch' && <CockpitHUD />}
          {activeScenario === 'earth_history' && <EarthTimelineHUD />}
          {activeScenario === 'cosmic_history' && (<><CosmicTimelineHUD /><CosmicExtendedEraControlsHUD /></>)}
        </Suspense>

        {showBaseSolarHud && <SuperNav />}
        <MobileZoomControls scenarioActive={activeScenario !== 'none'} />
        {showBaseSolarHud && !st.activeTour && !st.compareMode && !st.solarStormActive && !st.missionPlannerOpen && !st.alignmentObservatoryOpen && !st.scienceMode && !st.lightSpeedDsnOpen && !st.sonificationOpen && !st.deepSpaceFleetOpen && st.cameraMode !== 'GALAXY' && st.cameraMode !== 'FREE_FLIGHT' && <SolarRadarHUD />}
        {showBaseSolarHud && !st.activeTour && st.cameraMode !== 'FREE_FLIGHT' && <TimeControls />}
        {showSolarRightDock && !st.solarStormActive && !st.missionPlannerOpen && !st.alignmentObservatoryOpen && !st.scienceMode && !st.lightSpeedDsnOpen && !st.sonificationOpen && !st.deepSpaceFleetOpen && <TargetHUD />}
        {showBaseSolarHud && <FlightHUD />}
        {activeScenario === 'none' && !st.cinemaMode && (!isStandaloneView || (st.customTourActive && (st.activeCosmicLab !== 'none' || st.activeSurface !== 'none'))) && <TourController />}

        <Suspense fallback={null}>
          {activeScenario === 'none' && !st.cinemaMode && !isStandaloneView && st.compareMode && <CompareHUD />}
          {st.scienceMode && <MultiSpectralComparatorLayer />}

          {showSolarRightDock && !st.lightSpeedDsnOpen && !st.sonificationOpen && !st.deepSpaceFleetOpen && st.solarStormActive && <SolarStormHUD />}
          {showSolarRightDock && !st.lightSpeedDsnOpen && !st.sonificationOpen && !st.deepSpaceFleetOpen && st.missionPlannerOpen && <MissionPlannerHUD />}
          {showSolarRightDock && !st.lightSpeedDsnOpen && !st.sonificationOpen && !st.deepSpaceFleetOpen && st.alignmentObservatoryOpen && <AlignmentObservatoryHUD />}
          {showSolarRightDock && !st.lightSpeedDsnOpen && !st.sonificationOpen && !st.deepSpaceFleetOpen && st.scienceMode && <MultiSpectralHUD />}
          {showSolarRightDock && !st.deepSpaceFleetOpen && st.lightSpeedDsnOpen && <LightSpeedDsnHUD />}
          {showSolarRightDock && !st.deepSpaceFleetOpen && st.sonificationOpen && <DataSonificationHUD />}
          {showSolarRightDock && st.deepSpaceFleetOpen && (
            <DeepSpaceFleetHUD
              selectedProbeId={st.selectedProbeId}
              povLockedId={st.povLockedProbeId}
              showTrails={st.showProbeTrails}
              onSelectProbe={(id) => { storeActions.setSelectedProbeId(id); storeActions.setTargetId(id); }}
              onLockPov={(id) => {
                storeActions.setSelectedProbeId(id);
                storeActions.setPovLockedProbeId(id);
                storeActions.setTargetId(id);
                CameraManager.getInstance().focusPlanet(id);
              }}
              onToggleTrails={() => storeActions.setShowProbeTrails(!st.showProbeTrails)}
              onClose={() => ModeOrchestrator.getInstance().toggleDeepSpaceFleet(false)}
            />
          )}

          {LabHudComponent && <LabHudComponent isVi={isVi} onExit={handleExitCosmicLab} />}

          {showBaseSolarHud && st.cameraMode === 'GALAXY' && (
            <GalaxyAtlasHUD
              selectedId={st.galaxyAtlasSelectedId}
              onSelectLandmark={(id) => storeActions.setGalaxyAtlasSelectedId(id)}
              onEnterTarget={handleEnterGalaxyLandmark}
              onLockView={(id) => {
                const lm = getGalaxyLandmarkById(id);
                if (lm) { storeActions.setGalaxyAtlasSelectedId(id); CameraManager.getInstance().flyToGalaxyLandmark(lm.scenePosition); }
              }}
              isVi={isVi}
            />
          )}
          {st.storyStudioOpen && <AstroStoryStudioModal />}
        </Suspense>

        {showBaseSolarHud && st.cameraMode === 'GALAXY' && (
          <div className="fixed bottom-16 max-[429px]:bottom-12 sm:bottom-20 left-1/2 -translate-x-1/2 z-40 pointer-events-auto">
            <button
              type="button"
              data-testid="galaxy-zoom-laniakea-btn"
              onClick={() => {
                AudioManager.getInstance().playCosmologyResonance(1);
                storeActions.setLaniakeaScaleTier('laniakea_flow');
                ModeOrchestrator.getInstance().enterCosmicLab('laniakea_cosmic_web');
              }}
              className="glass-panel-glow flex items-center gap-2 rounded-2xl border border-amber-400/50 bg-slate-950/90 px-4 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 shadow-xl cursor-pointer whitespace-nowrap"
            >
              <span>{isVi ? 'Mở Rộng Ngoài Ngân Hà: Siêu Đám Laniakea & CMB →' : 'Zoom Beyond Milky Way: Laniakea & CMB →'}</span>
            </button>
          </div>
        )}

        <Suspense fallback={null}>
          {GameHudComponent && <GameHudComponent />}
          {st.gameHubOpen && <SpaceGameHubModal />}
          {CORE_SURFACE_SET.has(st.activeSurface) && (
            <SurfaceHUD location={st.activeSurface as 'mars' | 'moon' | 'europa' | 'titan'} onTakeoff={handleTakeoff} />
          )}
          {EXTENDED_SURFACE_SET.has(st.activeSurface) && (
            <ExtendedSurfaceHUD surfaceId={st.activeSurface as 'venus' | 'io' | 'enceladus' | 'pluto' | 'mercury' | 'triton'} onTakeoff={handleTakeoff} />
          )}
          {st.activeEventSurfaceId !== null && activeScenario === 'none' && !st.compareMode && (
            <EventSurfaceHUD scenarioActive={activeScenario !== 'none'} />
          )}
          {st.inExoSystem && <MillersHUD onExit={() => storeActions.setInExoSystem(false)} />}
        </Suspense>

        <CinematicOverlay />

        <Suspense fallback={null}>
          {st.isSandboxOpen && (
            <SandboxToolbar
              isOpen={st.isSandboxOpen}
              onClose={() => storeActions.setSandboxOpen(false)}
              onTriggerMeteor={() => storeActions.setActiveMeteor(true)}
              onTriggerTidal={() => storeActions.setActiveTidal(true)}
              onTriggerSupernova={() => storeActions.setActiveSupernova(true)}
            />
          )}
          {st.isTarsOpen && <TarsHologram isOpen={st.isTarsOpen} onClose={() => storeActions.setTarsOpen(false)} />}
        </Suspense>

        <CommandPalette />
        <Suspense fallback={null}>
          {st.scaleExplorer && <ScaleExplorer />}
          {st.photoMode && <PhotoModeModal />}
          {st.isSettingsOpen && <SettingsModal />}
          {st.webXrOpen && (
            <WebXRSpatialHUD
              isOpen={st.webXrOpen}
              onClose={() => storeActions.setWebXrOpen(false)}
              renderer={(rendererRef.current as unknown as RendererWithXR | null) ?? undefined}
              tabletopPreview={st.webXrTabletopPreview}
              onToggleTabletopPreview={storeActions.setWebXrTabletopPreview}
            />
          )}
          {st.cosmicPassportOpen && (
            <CosmicPassportModal
              isOpen={st.cosmicPassportOpen}
              onClose={() => storeActions.setCosmicPassportOpen(false)}
              initialTab={st.cosmicPassportTab}
            />
          )}
        </Suspense>
        <DevOverlay />
      </main>
    </ErrorBoundary>
  );
}
