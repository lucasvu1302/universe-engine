import {
  ActiveCosmicLab,
  ActiveSpaceGame,
  AnyActiveSurface,
  type EarthObservatoryId,
  type ExoplanetSystemId,
  useAppStore,
} from '@/stores/useAppStore';
import { getCosmicLabEntry } from '@/scenes/CosmicLabs/cosmicLabRegistry';
import type { SpectralBand } from '@/simulation/cosmic/SpectralBandsPhysics';
import { SPECTRAL_BANDS } from '@/simulation/cosmic/SpectralBandsPhysics';
import { CameraManager } from '@/engine/camera/CameraManager';
import { CinematicDirector } from '@/engine/camera/CinematicDirector';
import { SimulationManager } from '@/simulation/core/SimulationManager';
import { SimulationEventBus } from '@/simulation/core/SimulationEventBus';
import { AudioManager } from '@/engine/audio/AudioManager';
import { getPlanetaryEventById } from '@/data/planetaryEventsData';
import { usePlanetSandboxStore } from '@/stores/usePlanetSandboxStore';

/**
 * Cross-system exclusive mode orchestrator.
 * Lives outside pure Zustand store `useAppStore` so there are zero circular imports
 * between Zustand, SimulationManager, CameraManager, and CinematicDirector.
 */
export class ModeOrchestrator {
  private static instance: ModeOrchestrator;
  private takeoffTimer: ReturnType<typeof setTimeout> | null = null;

  private constructor() {
    SimulationEventBus.getInstance().on('simulation:scenario_change', (sc) => {
      if (sc !== 'none') {
        this.cancelPendingTakeoff();
      }
    });
  }

  public static getInstance(): ModeOrchestrator {
    if (!ModeOrchestrator.instance) {
      ModeOrchestrator.instance = new ModeOrchestrator();
    }
    return ModeOrchestrator.instance;
  }

  public cancelPendingTakeoff(): void {
    if (this.takeoffTimer !== null) {
      clearTimeout(this.takeoffTimer);
      this.takeoffTimer = null;
    }
    if (useAppStore.getState().reEntryActive) {
      useAppStore.getState().setReEntryActive(false);
    }
  }

  private clearExclusiveSystems(options?: { preserveTour?: boolean }): void {
    this.cancelPendingTakeoff();

    const sim = SimulationManager.getInstance();
    if (sim.getActiveScenario() !== 'none') {
      sim.exitScenario();
    }

    const store = useAppStore.getState();
    if (store.cinemaMode) {
      CinematicDirector.getInstance().exitCinemaMode();
    }

    const preserveTour = Boolean(options?.preserveTour);

    usePlanetSandboxStore.getState().clearTransientTools();

    useAppStore.setState({
      compareMode: false,
      scaleExplorer: false,
      activeTour: preserveTour ? store.activeTour : false,
      photoMode: false,
      inExoSystem: false,
      activeSurface: 'none',
      activeEventSurfaceId: null,
      activeCosmicLab: 'none',
      activeSpaceGame: 'none',
      gameHubOpen: false,
      webXrOpen: false,
      cosmicPassportOpen: false,
      deepSpaceFleetOpen: false,
      povLockedProbeId: null,
      isSandboxOpen: false,
      isTarsOpen: false,
      solarStormActive: false,
      missionPlannerOpen: false,
      missionLaunching: false,
      alignmentObservatoryOpen: false,
      scienceMode: false,
      lightSpeedDsnOpen: false,
      dsnPhotonCamActive: false,
      sonificationOpen: false,
      storyStudioOpen: false,
      customTourActive: preserveTour ? store.customTourActive : false,
      planetariumTelescopeTarget: 'none',
      trappistViewMode: 'system',
      dysonMode: 'dyson_swarm',
      defenseLaunched: false,
      relativityTab: 'dilation_lensing',
      relativityDivePlaying: false,
      kesslerTriggered: false,
      kirkwoodViewMode: 'belt_resonances',
      reEntryActive: false,
      slingshotTabActive: false,
      galaxyAtlasSelectedId: null,
      webXrTabletopPreview: false,
    });

    const cam = CameraManager.getInstance();
    cam.exitGalaxyMode(false);
    cam.setFov(50);
  }

  public enterCosmicLab(lab: ActiveCosmicLab, options?: { preserveTour?: boolean }): void {
    const entry = getCosmicLabEntry(lab);
    if (!entry) {
      this.exitCosmicLab();
      return;
    }

    this.clearExclusiveSystems(options);
    useAppStore.setState({
      activeCosmicLab: entry.id,
      cameraMode: 'ORBIT',
    });
    useAppStore.getState().recordRecentExperience(entry.id);
    useAppStore.getState().recordPassportLab(entry.id);
    AudioManager.getInstance().playLabSoundscape(entry.soundProfile);
    CameraManager.getInstance().setCosmicLabMode(entry.id);
  }

  public applyLabSubMode(lab: ActiveCosmicLab, subMode?: string): void {
    if (!subMode) return;
    getCosmicLabEntry(lab)?.applySubMode?.(subMode);
  }

  public enterExoplanetSystem(systemId: ExoplanetSystemId): void {
    useAppStore.getState().setExoplanetSystemId(systemId);
    this.enterCosmicLab('exoplanet_atlas');
  }

  public enterEarthObservatory(siteId?: EarthObservatoryId): void {
    if (siteId) {
      useAppStore.getState().setEarthObservatoryId(siteId);
    }
    this.enterCosmicLab('earth_observatory');
  }

  public exitCosmicLab(): void {
    this.cancelPendingTakeoff();
    useAppStore.setState({
      activeCosmicLab: 'none',
      planetariumTelescopeTarget: 'none',
      trappistViewMode: 'system',
      dysonMode: 'dyson_swarm',
      defenseLaunched: false,
      relativityTab: 'dilation_lensing',
      relativityDivePlaying: false,
      kesslerTriggered: false,
      kirkwoodViewMode: 'belt_resonances',
      cameraMode: 'ORBIT',
    });
    useAppStore.getState().setLaniakeaScaleTier('laniakea_flow');
    const cam = CameraManager.getInstance();
    cam.setFov(50);
    cam.flyToSolarSystemOverview();
  }

  public enterSurface(surface: AnyActiveSurface, options?: { preserveTour?: boolean }): void {
    if (surface === 'none') {
      this.exitAllModes(options);
      return;
    }

    this.clearExclusiveSystems(options);
    useAppStore.setState({
      activeSurface: surface,
      cameraMode: 'ORBIT',
    });
    useAppStore
      .getState()
      .recordRecentExperience(surface === 'europa' || surface === 'titan' ? `land_${surface}` : 'land_surface');
    useAppStore.getState().recordPassportSurface(surface);
    CameraManager.getInstance().setSurfaceMode(surface);
  }

  public startSurfaceTakeoff(): void {
    this.cancelPendingTakeoff();
    useAppStore.getState().setReEntryActive(true);

    this.takeoffTimer = setTimeout(() => {
      this.takeoffTimer = null;
      const store = useAppStore.getState();
      if (
        !store.reEntryActive ||
        store.activeSurface === 'none' ||
        SimulationManager.getInstance().getActiveScenario() !== 'none'
      ) {
        return;
      }
      useAppStore.setState({
        activeSurface: 'none',
        reEntryActive: false,
        cameraMode: 'ORBIT',
      });
      CameraManager.getInstance().flyToSolarSystemOverview();
    }, 1800);
  }

  public toggleSolarStorm(force?: boolean): void {
    const store = useAppStore.getState();
    const next = force !== undefined ? force : !store.solarStormActive;

    if (!next) {
      useAppStore.setState({ solarStormActive: false });
      return;
    }

    this.clearExclusiveSystems();
    useAppStore.setState({
      solarStormActive: true,
      missionPlannerOpen: false,
      lightSpeedDsnOpen: false,
      sonificationOpen: false,
      cameraMode: 'ORBIT',
      targetId: 'earth',
    });
    AudioManager.getInstance().playSolarStormPulse();
    CameraManager.getInstance().focusPlanet('earth');
  }

  public toggleMissionPlanner(force?: boolean): void {
    const store = useAppStore.getState();
    const next = force !== undefined ? force : !store.missionPlannerOpen;

    if (!next) {
      useAppStore.setState({ missionPlannerOpen: false, missionLaunching: false, slingshotTabActive: false });
      return;
    }

    this.clearExclusiveSystems();
    useAppStore.setState({
      missionPlannerOpen: true,
      solarStormActive: false,
      alignmentObservatoryOpen: false,
      lightSpeedDsnOpen: false,
      sonificationOpen: false,
      cameraMode: 'ORBIT',
      targetId: 'sun',
    });
    CameraManager.getInstance().flyToSolarSystemOverview();
  }

  public toggleAlignmentObservatory(force?: boolean, presetTargetId?: string): void {
    const store = useAppStore.getState();
    const next = force !== undefined ? force : !store.alignmentObservatoryOpen;

    if (!next) {
      useAppStore.setState({ alignmentObservatoryOpen: false });
      return;
    }

    this.clearExclusiveSystems();
    useAppStore.setState({
      alignmentObservatoryOpen: true,
      alignmentTargetId: presetTargetId ?? store.alignmentTargetId,
      solarStormActive: false,
      missionPlannerOpen: false,
      lightSpeedDsnOpen: false,
      sonificationOpen: false,
      cameraMode: 'ORBIT',
      targetId: 'sun',
    });
    useAppStore.getState().recordRecentExperience('alignment_scanner');
    CameraManager.getInstance().flyToSolarSystemOverview();
  }

  public toggleScienceMode(force?: boolean, band?: SpectralBand): void {
    const store = useAppStore.getState();
    const next = force !== undefined ? force : !store.scienceMode;

    if (!next) {
      useAppStore.setState({ scienceMode: false, spectralCompareMode: 'single' });
      return;
    }

    const chosenBand = band ?? store.spectralBand;
    this.clearExclusiveSystems();
    useAppStore.setState({
      scienceMode: true,
      spectralBand: chosenBand,
      solarStormActive: false,
      missionPlannerOpen: false,
      alignmentObservatoryOpen: false,
      lightSpeedDsnOpen: false,
      sonificationOpen: false,
      deepSpaceFleetOpen: false,
      cameraMode: 'ORBIT',
    });
    useAppStore.getState().recordRecentExperience('multi_spectral');
    const bandIdx = SPECTRAL_BANDS.findIndex((b) => b.id === chosenBand);
    AudioManager.getInstance().playSpectralShift(bandIdx >= 0 ? bandIdx : 0);
  }

  public toggleLightSpeedDsn(force?: boolean, presetTargetId?: string): void {
    const store = useAppStore.getState();
    const next = force !== undefined ? force : !store.lightSpeedDsnOpen;
    if (!next) {
      useAppStore.setState({ lightSpeedDsnOpen: false, dsnPhotonCamActive: false });
      return;
    }
    this.clearExclusiveSystems();
    const cleanTarget =
      presetTargetId && !presetTargetId.startsWith('constellation_') && presetTargetId !== 'sun'
        ? presetTargetId
        : store.dsnTargetId;
    useAppStore.setState({
      lightSpeedDsnOpen: true,
      dsnTargetId: cleanTarget,
      dsnPulsePlaying: true,
      cameraMode: 'ORBIT',
      targetId: 'sun',
    });
    useAppStore.getState().recordRecentExperience('lightspeed_dsn');
    CameraManager.getInstance().flyToSolarSystemOverview();
  }

  public toggleSonification(force?: boolean): void {
    const store = useAppStore.getState();
    const next = force !== undefined ? force : !store.sonificationOpen;
    if (!next) {
      useAppStore.setState({ sonificationOpen: false, sonificationPlaying: false });
      return;
    }
    this.clearExclusiveSystems();
    useAppStore.setState({
      sonificationOpen: true,
      cameraMode: 'ORBIT',
    });
    useAppStore.getState().recordRecentExperience('data_sonification');
  }

  public toggleDeepSpaceFleet(force?: boolean): void {
    const store = useAppStore.getState();
    const next = force !== undefined ? force : !store.deepSpaceFleetOpen;
    if (!next) {
      useAppStore.setState({ deepSpaceFleetOpen: false, povLockedProbeId: null });
      return;
    }
    this.clearExclusiveSystems();
    useAppStore.setState({
      deepSpaceFleetOpen: true,
      cameraMode: 'ORBIT',
    });
    useAppStore.getState().recordRecentExperience('deep_space_fleet');
    CameraManager.getInstance().flyToSolarSystemOverview();
  }

  public enterEventSurface(eventId: string): void {
    const ev = getPlanetaryEventById(eventId);
    if (!ev) return;

    this.clearExclusiveSystems();
    useAppStore.setState({
      activeEventSurfaceId: ev.id,
      selectedPlanetaryEventId: ev.id,
      planetaryEventsEnabled: true,
      targetId: ev.bodyId,
      cameraMode: 'ORBIT',
    });
    CameraManager.getInstance().setEventSurfaceMode(ev.id);
  }

  public exitEventSurface(): void {
    const activeId = useAppStore.getState().activeEventSurfaceId;
    if (!activeId) return;

    const ev = getPlanetaryEventById(activeId);
    this.cancelPendingTakeoff();
    useAppStore.setState({
      activeEventSurfaceId: null,
      cameraMode: 'ORBIT',
    });
    const cam = CameraManager.getInstance();
    cam.setFov(50);
    if (ev) {
      cam.focusPlanet(ev.bodyId);
    } else {
      cam.flyToSolarSystemOverview();
    }
  }

  public enterSpaceGame(game: Exclude<ActiveSpaceGame, 'none'>): void {
    this.clearExclusiveSystems();
    useAppStore.setState({
      activeSpaceGame: game,
      gameHubOpen: false,
      cameraMode: 'ORBIT',
    });
    useAppStore.getState().recordRecentExperience(`game_${game}`);
    CameraManager.getInstance().setSpaceGameMode(game);
  }

  public exitSpaceGame(): void {
    this.cancelPendingTakeoff();
    useAppStore.setState({
      activeSpaceGame: 'none',
      gameHubOpen: false,
      cameraMode: 'ORBIT',
    });
    const cam = CameraManager.getInstance();
    if (cam.camera) {
      cam.camera.up.set(0, 1, 0);
    }
    cam.clearOrbitInertia();
    cam.setFov(50);
    cam.flyToSolarSystemOverview();
  }

  public exitAllModes(options?: { preserveTour?: boolean }): void {
    this.clearExclusiveSystems(options);
    useAppStore.setState({ cameraMode: 'ORBIT' });
  }
}
