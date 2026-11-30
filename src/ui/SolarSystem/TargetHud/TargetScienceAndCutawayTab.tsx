import React, { Suspense, useMemo } from 'react';
import {
  Activity,
  Calendar,
  ChevronDown,
  ChevronUp,
  Compass,
  FlaskConical,
  Globe2,
  Layers,
  MapPin,
  Orbit,
  Ruler,
  Sliders,
  Sparkles,
  Telescope,
  Volume2,
  Waves,
} from 'lucide-react';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { getPlanetaryEvents } from '@/data/planetaryEventsData';
import { getHeatFluxComparison } from '@/data/planetaryInteriorsData';
import { getLandmarksForBody } from '@/data/planetaryLandmarksData';
import { AudioManager } from '@/engine/audio/AudioManager';
import { PlanetaryAcousticSynth } from '@/engine/audio/PlanetaryAcousticSynth';
import { CameraManager } from '@/engine/camera/CameraManager';
import { PlanetaryGrandTourDirector } from '@/engine/camera/PlanetaryGrandTourDirector';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { getPrimeMeridianMeta } from '@/entities/Planet/PlanetaryGraticuleOverlay';
import {
  computeHillSphereRadii,
  computeRadiationDoseMSvPerDay,
  computeRocheLimits,
} from '@/entities/Planet/PlanetaryMechanicsOverlay';
import {
  computeGeodesicArcKm,
  GeodesicElevationProfileCard,
} from '@/entities/Planet/SurfaceGeodesicRuler';
import {
  POLE_STAR_MILESTONES,
  PRECESSION_MAX_YEAR,
  PRECESSION_MIN_YEAR,
  angularSeparationDeg,
  computeNorthCelestialPoleEquatorialJ2000,
  type SkyCoordGridMode,
} from '@/simulation/ephemeris/AxialPrecessionPhysics';
import { useAppStore } from '@/stores/useAppStore';
import {
  usePlanetSandboxStore,
  getDefaultPlanetSandboxOverride,
  type CameraFilterMode,
  type MarsEpochMode,
  type ThematicMapMode,
} from '@/stores/usePlanetSandboxStore';
import {
  AEROSTAT_PROBE_LABELS,
  SURFACE_LANDING_PRESETS,
  targetHudLocale,
  type NamedLandingSiteId,
} from './targetHudLocale';

const PlanetAtmosphereProfileCard = React.lazy(() =>
  import('@/ui/SolarSystem/PlanetAtmosphereProfileCard').then((m) => ({
    default: m.PlanetAtmosphereProfileCard,
  }))
);
const PlanetSpectrumCard = React.lazy(() =>
  import('@/ui/SolarSystem/PlanetSpectrumCard').then((m) => ({
    default: m.PlanetSpectrumCard,
  }))
);
const PlanetWhatIfPanel = React.lazy(() =>
  import('@/ui/SolarSystem/PlanetWhatIfPanel').then((m) => ({
    default: m.PlanetWhatIfPanel,
  }))
);

export interface TargetScienceAndCutawayTabProps {
  activeId: string;
  data: (typeof CELESTIAL_BODIES)[string];
  language: 'vi' | 'en';
  t: (key: string) => string;
  isConstellation: boolean;
  isBlackHole: boolean;
  isPulsar: boolean;
  bodyEvents: ReturnType<typeof getPlanetaryEvents>;
  solarTimeFormatted: string;
  isScienceOpen: boolean;
  onToggleScience: () => void;
  isAtlasOpen: boolean;
  onToggleAtlas: (next: boolean) => void;
  isWhatIfOpen: boolean;
  onToggleWhatIf: () => void;
  showAtmoProfile: boolean;
  onToggleAtmoProfile: () => void;
  showSpectrumCard: boolean;
  onToggleSpectrumCard: () => void;
  showWhatIfPanel: boolean;
  onToggleWhatIfPanel: () => void;
  showEpochBar: boolean;
  onToggleEpochBar: () => void;
  showEvolutionBar: boolean;
  onToggleEvolutionBar: () => void;
  acousticInfo: string;
  setAcousticInfo: (val: string) => void;
  selectedLandingSite: NamedLandingSiteId;
  setSelectedLandingSite: (id: NamedLandingSiteId) => void;
}

export const TargetScienceAndCutawayTab: React.FC<TargetScienceAndCutawayTabProps> = ({
  activeId,
  data,
  language,
  t,
  isConstellation,
  isBlackHole,
  isPulsar,
  bodyEvents,
  solarTimeFormatted,
  isScienceOpen,
  onToggleScience,
  isAtlasOpen,
  onToggleAtlas,
  isWhatIfOpen,
  onToggleWhatIf,
  showAtmoProfile,
  onToggleAtmoProfile,
  showSpectrumCard,
  onToggleSpectrumCard,
  showWhatIfPanel,
  onToggleWhatIfPanel,
  showEpochBar,
  onToggleEpochBar,
  showEvolutionBar,
  onToggleEvolutionBar,
  acousticInfo,
  setAcousticInfo,
  selectedLandingSite,
  setSelectedLandingSite,
}) => {
  const copy = targetHudLocale[language];

  const skyCoordGridMode = useAppStore((s) => s.skyCoordGridMode);
  const setSkyCoordGridMode = useAppStore((s) => s.setSkyCoordGridMode);
  const precessionYear = useAppStore((s) => s.precessionYear);
  const setPrecessionYear = useAppStore((s) => s.setPrecessionYear);
  const showPrecessionTrail = useAppStore((s) => s.showPrecessionTrail);
  const setShowPrecessionTrail = useAppStore((s) => s.setShowPrecessionTrail);

  const cameraFilter = usePlanetSandboxStore((s) => s.cameraFilter);
  const setCameraFilter = usePlanetSandboxStore((s) => s.setCameraFilter);
  const thematicMapMode = usePlanetSandboxStore((s) => s.thematicMapMode);
  const setThematicMapMode = usePlanetSandboxStore((s) => s.setThematicMapMode);
  const marsEpoch = usePlanetSandboxStore((s) => s.marsEpoch);
  const setMarsEpoch = usePlanetSandboxStore((s) => s.setMarsEpoch);
  const cutawayAngleDeg = usePlanetSandboxStore((s) => s.cutawayAngleDeg);
  const setCutawayAngleDeg = usePlanetSandboxStore((s) => s.setCutawayAngleDeg);
  const showSeismicWaves = usePlanetSandboxStore((s) => s.showSeismicWaves);
  const setShowSeismicWaves = usePlanetSandboxStore((s) => s.setShowSeismicWaves);
  const showAtlasPins = usePlanetSandboxStore((s) => s.showAtlasPins);
  const setShowAtlasPins = usePlanetSandboxStore((s) => s.setShowAtlasPins);
  const showGraticule = usePlanetSandboxStore((s) => s.showGraticule);
  const setShowGraticule = usePlanetSandboxStore((s) => s.setShowGraticule);
  const showGeodesicRuler = usePlanetSandboxStore((s) => s.showGeodesicRuler);
  const setShowGeodesicRuler = usePlanetSandboxStore((s) => s.setShowGeodesicRuler);
  const geodesicPickArmed = usePlanetSandboxStore((s) => s.geodesicPickArmed);
  const setGeodesicPickArmed = usePlanetSandboxStore((s) => s.setGeodesicPickArmed);
  const clearGeodesicEndpoints = usePlanetSandboxStore((s) => s.clearGeodesicEndpoints);
  const geodesicEndpointsForActive = usePlanetSandboxStore((s) => s.geodesicEndpoints[activeId]);
  const showMechanicsOverlay = usePlanetSandboxStore((s) => s.showMechanicsOverlay);
  const setShowMechanicsOverlay = usePlanetSandboxStore((s) => s.setShowMechanicsOverlay);
  const showTectonics = usePlanetSandboxStore((s) => s.showTectonics);
  const setShowTectonics = usePlanetSandboxStore((s) => s.setShowTectonics);
  const photometryTrueInverseSquare = usePlanetSandboxStore((s) => s.photometryTrueInverseSquare);
  const setPhotometryTrueInverseSquare = usePlanetSandboxStore((s) => s.setPhotometryTrueInverseSquare);
  const setEarthTelescopeOpen = usePlanetSandboxStore((s) => s.setEarthTelescopeOpen);
  const grandTourActive = usePlanetSandboxStore((s) => s.grandTourActive);
  const setBodyOverride = usePlanetSandboxStore((s) => s.setBodyOverride);
  const bodyOverride = usePlanetSandboxStore((s) => s.bodies[activeId]);

  const activeLandmarks = useMemo(() => getLandmarksForBody(activeId).slice(0, 6), [activeId]);
  const geodesicEndpointsResolved = useMemo(() => {
    const fallbackStart = activeLandmarks[0]
      ? {
          latDeg: activeLandmarks[0].latDeg,
          lonDeg: activeLandmarks[0].lonDeg,
          elevationKm: activeLandmarks[0].elevationKm,
          label: language === 'vi' ? activeLandmarks[0].nameVi : activeLandmarks[0].nameEn,
        }
      : { latDeg: 18.65, lonDeg: -133.8, label: 'Point A' };
    const fallbackEnd = activeLandmarks[1]
      ? {
          latDeg: activeLandmarks[1].latDeg,
          lonDeg: activeLandmarks[1].lonDeg,
          elevationKm: activeLandmarks[1].elevationKm,
          label: language === 'vi' ? activeLandmarks[1].nameVi : activeLandmarks[1].nameEn,
        }
      : { latDeg: -13.9, lonDeg: -59.2, label: 'Point B' };

    const start = geodesicEndpointsForActive?.start
      ? {
          ...geodesicEndpointsForActive.start,
          label: `${geodesicEndpointsForActive.start.latDeg.toFixed(1)}°, ${geodesicEndpointsForActive.start.lonDeg.toFixed(1)}°`,
        }
      : fallbackStart;
    const end = geodesicEndpointsForActive?.end
      ? {
          ...geodesicEndpointsForActive.end,
          label: `${geodesicEndpointsForActive.end.latDeg.toFixed(1)}°, ${geodesicEndpointsForActive.end.lonDeg.toFixed(1)}°`,
        }
      : fallbackEnd;

    return { start, end };
  }, [activeLandmarks, geodesicEndpointsForActive, language]);

  const geodesicCardArc = useMemo(() => {
    const radiusKm = data.diameterKm ? data.diameterKm * 0.5 : 3389.5;
    return computeGeodesicArcKm(
      activeId,
      radiusKm,
      geodesicEndpointsResolved.start,
      geodesicEndpointsResolved.end
    );
  }, [activeId, data.diameterKm, geodesicEndpointsResolved]);

  const geodesicSummary =
    geodesicEndpointsForActive || activeLandmarks.length >= 2 || showGeodesicRuler
      ? geodesicCardArc
      : null;

  const currentOverride = bodyOverride ?? getDefaultPlanetSandboxOverride(data.id);
  const heatFlux = getHeatFluxComparison(data.id);
  const aerostatCfg = AEROSTAT_PROBE_LABELS[data.id] ?? null;
  const primeMeta = getPrimeMeridianMeta(data.id);
  const hillMetrics = computeHillSphereRadii(data.id);
  const rocheMetrics = computeRocheLimits(data.id);
  const radDose = computeRadiationDoseMSvPerDay(data.id, data.id === 'jupiter' ? 5.9 : 1.6);
  const ncpPos = computeNorthCelestialPoleEquatorialJ2000(precessionYear);
  const nearestPoleStar = POLE_STAR_MILESTONES.reduce(
    (best, item) => {
      const dist = angularSeparationDeg(ncpPos.raHours, ncpPos.decDeg, item.raHours, item.decDeg);
      return dist < best.dist ? { item, dist } : best;
    },
    { item: POLE_STAR_MILESTONES[1], dist: Number.POSITIVE_INFINITY }
  );

  return (
    <>
      {/* Sky Coordinate Grids, 25,772y Axial Precession & Messier Telescope */}
      {(data.id === 'earth' || isConstellation) && (
        <section
          data-testid="sky-controls-panel"
          className="p-2.5 rounded-xl bg-slate-950/75 border border-sky-400/30 space-y-2 text-[10.5px]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-sky-300 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>{t('planetScience.skyControlsTitle')}</span>
            </span>
          </div>

          <div className="space-y-1">
            <div className="text-[9.5px] font-mono text-slate-400">{t('planetScience.skyCoordGridLabel')}</div>
            <div className="grid grid-cols-4 gap-1">
              {(['off', 'equatorial', 'ecliptic', 'galactic'] as SkyCoordGridMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  data-testid={`sky-coord-grid-${mode}`}
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    setSkyCoordGridMode(mode);
                  }}
                  className={`py-1 px-1 rounded-lg border text-[9.5px] font-medium capitalize truncate cursor-pointer ${
                    skyCoordGridMode === mode
                      ? 'bg-sky-500/25 border-sky-400/65 text-sky-100 font-bold'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-0.5">
            <div className="flex items-center justify-between text-[9.5px] text-slate-300">
              <span>{t('planetScience.precessionYearLabel')}</span>
              <span className="font-mono text-amber-300">
                {precessionYear} · {nearestPoleStar.item.id.toUpperCase()} ({nearestPoleStar.dist.toFixed(1)}°)
              </span>
            </div>
            <input
              type="range"
              data-testid="precession-year-slider"
              aria-label={t('planetScience.precessionYearLabel')}
              min={PRECESSION_MIN_YEAR}
              max={PRECESSION_MAX_YEAR}
              step={100}
              value={precessionYear}
              onChange={(e) => setPrecessionYear(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="precession-trail-toggle"
              aria-pressed={showPrecessionTrail}
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                setShowPrecessionTrail(!showPrecessionTrail);
              }}
              className={`px-2 py-1 rounded-lg border text-[10px] font-semibold truncate cursor-pointer ${
                showPrecessionTrail
                  ? 'bg-amber-500/25 border-amber-400/60 text-amber-100'
                  : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
              }`}
            >
              {t('planetScience.precessionTrailToggle')}
            </button>

            <button
              type="button"
              data-testid={isScienceOpen && !isConstellation ? 'sky-telescope-btn' : 'planet-telescope-btn'}
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                setEarthTelescopeOpen(true);
              }}
              className="px-2 py-1 rounded-lg border bg-cyan-500/15 hover:bg-cyan-500/30 border-cyan-400/40 text-cyan-200 text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Telescope className="w-3 h-3 shrink-0" />
              <span className="truncate">{t('planetScience.earthTelescope')}</span>
            </button>
          </div>
        </section>
      )}

      {/* Accordion 1: Planetary Science, Optics & Interior Cutaway */}
      {!isConstellation && !isBlackHole && !isPulsar && (
        <section className="pt-1.5 border-t border-white/10 space-y-1.5">
          <button
            type="button"
            data-testid="planet-science-toggle"
            aria-expanded={isScienceOpen}
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              onToggleScience();
            }}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-cyan-200 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <FlaskConical className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">{t('planetScience.scienceSectionTitle')}</span>
            </span>
            {isScienceOpen ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
          </button>

          {isScienceOpen && (
            <div className="p-2 rounded-xl bg-slate-950/70 border border-white/10 space-y-2 text-[10.5px]">
              <div>
                <div className="flex items-center justify-between text-[10px] text-slate-300 mb-0.5">
                  <span>{t('planetScience.cloudPeel')}</span>
                  <span className="font-mono text-amber-300">{Math.round(currentOverride.cloudPeel * 100)}%</span>
                </div>
                <input
                  type="range"
                  data-testid="planet-cloud-peel-slider"
                  aria-label={t('planetScience.cloudPeel')}
                  min={0}
                  max={1}
                  step={0.02}
                  value={currentOverride.cloudPeel}
                  onChange={(e) => setBodyOverride(data.id, { cloudPeel: Number(e.target.value) })}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <label className="block">
                  <span className="text-[9.5px] text-slate-400 block mb-0.5">{t('planetScience.cameraFilter')}</span>
                  <select
                    data-testid="planet-camera-filter-select"
                    value={cameraFilter}
                    onChange={(e) => setCameraFilter(e.target.value as CameraFilterMode)}
                    className="w-full rounded-lg bg-slate-900 border border-white/15 px-1.5 py-1 text-[10px] text-white"
                  >
                    <option value="true_rgb">True RGB</option>
                    <option value="enhanced_contrast">JunoCam</option>
                    <option value="uv_365nm">UV 365 nm</option>
                    <option value="methane_889nm">CH4 889 nm</option>
                    <option value="thermal_5um">Thermal 5 um</option>
                    <option value="radar_sar">Magellan SAR</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[9.5px] text-slate-400 block mb-0.5">{t('planetScience.thematicMap')}</span>
                  <select
                    data-testid="planet-thematic-map-select"
                    value={thematicMapMode}
                    onChange={(e) => setThematicMapMode(e.target.value as ThematicMapMode)}
                    className="w-full rounded-lg bg-slate-900 border border-white/15 px-1.5 py-1 text-[10px] text-white"
                  >
                    <option value="natural">Natural</option>
                    <option value="hypsometric">Hypsometric (km)</option>
                    <option value="bouguer_gravity">Bouguer (mGal)</option>
                    <option value="crust_subsurface_ice">Crust / Ice</option>
                  </select>
                </label>
              </div>

              {data.id === 'mars' && (
                <label className="block">
                  <span className="text-[9.5px] text-slate-400 block mb-0.5">{t('planetScience.marsEpoch')}</span>
                  <select
                    data-testid="planet-mars-epoch-select"
                    value={marsEpoch}
                    onChange={(e) => setMarsEpoch(e.target.value as MarsEpochMode)}
                    className="w-full rounded-lg bg-slate-900 border border-white/15 px-1.5 py-1 text-[10px] text-white"
                  >
                    <option value="noachian">Noachian (3.8 Ga Ocean)</option>
                    <option value="hesperian">Hesperian (3.2 Ga)</option>
                    <option value="amazonian">Amazonian (Present)</option>
                    <option value="ringed_future">Ringed Future (Phobos)</option>
                  </select>
                </label>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="planet-cutaway-btn"
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    const next = cutawayAngleDeg === 0 ? 90 : cutawayAngleDeg === 90 ? 180 : 0;
                    setCutawayAngleDeg(next);
                  }}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    cutawayAngleDeg > 0
                      ? 'bg-orange-500/25 border-orange-400/60 text-orange-200'
                      : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Layers className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    {t('planetScience.cutawayToggle')} ({cutawayAngleDeg}°)
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="planet-seismic-toggle"
                  aria-pressed={showSeismicWaves}
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    setShowSeismicWaves(!showSeismicWaves);
                  }}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    showSeismicWaves
                      ? 'bg-rose-500/25 border-rose-400/60 text-rose-200'
                      : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Activity className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t('planetScience.seismicToggle')}</span>
                </button>

                <button
                  type="button"
                  data-testid="planet-atmosphere-card"
                  aria-expanded={showAtmoProfile}
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    onToggleAtmoProfile();
                  }}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    showAtmoProfile
                      ? 'bg-sky-500/25 border-sky-400/60 text-sky-200'
                      : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Waves className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t('planetScience.atmosphereProfile')}</span>
                </button>

                <button
                  type="button"
                  data-testid="planet-spectrum-toggle"
                  aria-expanded={showSpectrumCard}
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    onToggleSpectrumCard();
                  }}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    showSpectrumCard
                      ? 'bg-violet-500/25 border-violet-400/60 text-violet-200'
                      : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t('planetScience.molecularSpectrum')}</span>
                </button>

                <button
                  type="button"
                  data-testid="planet-telescope-btn"
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    setEarthTelescopeOpen(true);
                  }}
                  className="px-2 py-1 rounded-lg border bg-cyan-500/15 hover:bg-cyan-500/30 border-cyan-400/40 text-cyan-200 text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Telescope className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t('planetScience.earthTelescope')}</span>
                </button>

                <button
                  type="button"
                  data-testid="planet-mechanics-toggle"
                  aria-pressed={showMechanicsOverlay}
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    setShowMechanicsOverlay(!showMechanicsOverlay);
                  }}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    showMechanicsOverlay
                      ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
                      : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Orbit className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t('planetScience.radiationMechanics')}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                <span className="text-[9.5px] text-slate-400">{t('planetScience.phaseLockLabel')}:</span>
                <div className="flex items-center gap-1">
                  {[0, 90, 165].map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      data-testid={`planet-phase-lock-${deg}`}
                      onClick={() => {
                        AudioManager.getInstance().playUIClick();
                        CameraManager.getInstance().lockPhaseAngleDeg(data.id, deg);
                      }}
                      className="px-1.5 py-0.5 rounded-md bg-white/10 hover:bg-sky-500/30 border border-white/15 text-[9.5px] font-mono text-sky-200 cursor-pointer"
                    >
                      {deg}°
                    </button>
                  ))}
                  <button
                    type="button"
                    data-testid="planet-photometry-btn"
                    aria-pressed={photometryTrueInverseSquare}
                    onClick={() => setPhotometryTrueInverseSquare(!photometryTrueInverseSquare)}
                    className={`px-1.5 py-0.5 rounded-md border text-[9.5px] font-mono cursor-pointer ${
                      photometryTrueInverseSquare
                        ? 'bg-amber-500/25 border-amber-400/50 text-amber-200'
                        : 'bg-white/5 border-white/10 text-slate-300'
                    }`}
                  >
                    1/r²
                  </button>
                </div>
              </div>

              {data.id === 'earth' && (
                <button
                  type="button"
                  data-testid="planet-tectonics-toggle"
                  aria-pressed={showTectonics}
                  onClick={() => setShowTectonics(!showTectonics)}
                  className={`w-full px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                    showTectonics
                      ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                      : 'bg-white/5 border-white/10 text-slate-200'
                  }`}
                >
                  {t('planetScience.earthTectonics')}
                </button>
              )}

              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-black/30 p-1.5 text-[9.5px] font-mono text-slate-300">
                <div>
                  Heat Out/In: <strong className="text-amber-300">{heatFlux.internalToSolarRatio.toFixed(2)}×</strong>
                </div>
                <div>
                  Rad: <strong className="text-rose-300">{radDose.toFixed(2)} mSv/d</strong>
                </div>
                <div>
                  Hill: <strong className="text-cyan-300">{hillMetrics.hillRadiusPlanetRadii} R</strong>
                </div>
                <div>
                  Roche: <strong className="text-emerald-300">{rocheMetrics.fluidRocheRadii} R</strong>
                </div>
              </div>

              {aerostatCfg && (
                <button
                  type="button"
                  data-testid="planet-aerostat-probe-btn"
                  onClick={() => {
                    AudioManager.getInstance().playWarpDrive();
                    useAppStore.getState().setSelectedLandingSiteId(null);
                    useAppStore.getState().setAerostatBodyId(data.id);
                    const evId = bodyEvents[0]?.id ?? 'jupiter_great_red_spot';
                    ModeOrchestrator.getInstance().enterEventSurface(evId);
                  }}
                  className="w-full py-1.5 px-2 rounded-lg bg-gradient-to-r from-amber-600/85 to-orange-600/85 hover:from-amber-500 hover:to-orange-500 border border-amber-300/40 text-white text-[10px] font-bold cursor-pointer"
                >
                  {language === 'vi' ? aerostatCfg.probeNameVi : aerostatCfg.probeNameEn}
                </button>
              )}

              <Suspense fallback={null}>
                {showAtmoProfile && <PlanetAtmosphereProfileCard bodyId={data.id} language={language} />}
                {showSpectrumCard && <PlanetSpectrumCard bodyId={data.id} language={language} />}
              </Suspense>
            </div>
          )}
        </section>
      )}

      {/* Accordion 2: IAU Planetary Atlas, Graticule, Geodesic Ruler & Surface 2.0 */}
      {!isConstellation && !isBlackHole && !isPulsar && (
        <section className="pt-1 border-t border-white/10 space-y-1.5">
          <button
            type="button"
            data-testid="planet-atlas-toggle"
            aria-expanded={isAtlasOpen}
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              const next = !isAtlasOpen;
              onToggleAtlas(next);
              setShowAtlasPins(next);
            }}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-emerald-200 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">{t('planetScience.atlasSectionTitle')}</span>
            </span>
            {isAtlasOpen ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
          </button>

          {isAtlasOpen && (
            <div className="p-2 rounded-xl bg-slate-950/70 border border-white/10 space-y-2 text-[10.5px]">
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  data-testid="planet-atlas-pins-toggle"
                  aria-pressed={showAtlasPins}
                  onClick={() => setShowAtlasPins(!showAtlasPins)}
                  className={`px-1.5 py-1 rounded-lg border text-[9.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    showAtlasPins
                      ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                      : 'bg-white/5 border-white/10 text-slate-200'
                  }`}
                >
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t('planetScience.atlasPins')}</span>
                </button>

                <button
                  type="button"
                  data-testid="planet-graticule-toggle"
                  aria-pressed={showGraticule}
                  onClick={() => setShowGraticule(!showGraticule)}
                  className={`px-1.5 py-1 rounded-lg border text-[9.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    showGraticule
                      ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                      : 'bg-white/5 border-white/10 text-slate-200'
                  }`}
                >
                  <Globe2 className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t('planetScience.graticule')}</span>
                </button>

                <button
                  type="button"
                  data-testid="planet-ruler-toggle"
                  aria-pressed={showGeodesicRuler}
                  onClick={() => setShowGeodesicRuler(!showGeodesicRuler)}
                  className={`px-1.5 py-1 rounded-lg border text-[9.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    showGeodesicRuler
                      ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-200'
                      : 'bg-white/5 border-white/10 text-slate-200'
                  }`}
                >
                  <Ruler className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t('planetScience.geodesicRuler')}</span>
                </button>
              </div>

              <div className="rounded-lg bg-black/30 p-1.5 text-[9.5px] font-mono text-slate-300 space-y-0.5">
                <div className="truncate">{language === 'vi' ? primeMeta.featureVi : primeMeta.featureEn}</div>
                <div>
                  LST: <strong className="text-sky-300">{solarTimeFormatted}</strong>
                  {geodesicSummary && (
                    <>
                      {' · '}Arc:{' '}
                      <strong className="text-emerald-300">
                        {Math.round(geodesicSummary.distanceKm).toLocaleString()} km
                      </strong>
                    </>
                  )}
                </div>
              </div>

              {showGeodesicRuler && geodesicCardArc && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="planet-ruler-pick-btn"
                      aria-pressed={geodesicPickArmed}
                      onClick={() => {
                        AudioManager.getInstance().playUIClick();
                        setGeodesicPickArmed(!geodesicPickArmed);
                      }}
                      className={`flex-1 px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer transition-colors ${
                        geodesicPickArmed
                          ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                          : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      {geodesicPickArmed ? t('planetScience.pickRulerActive') : t('planetScience.pickRulerPoints')}
                    </button>
                    <button
                      type="button"
                      data-testid="planet-ruler-reset-btn"
                      onClick={() => {
                        AudioManager.getInstance().playUIClick();
                        clearGeodesicEndpoints(data.id);
                        setGeodesicPickArmed(false);
                      }}
                      className="px-2 py-1 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-[10px] font-semibold text-slate-300 cursor-pointer"
                    >
                      {t('planetScience.resetRuler')}
                    </button>
                  </div>
                  <GeodesicElevationProfileCard
                    arc={geodesicCardArc}
                    language={language}
                    startLabel={geodesicEndpointsResolved.start.label}
                    endLabel={geodesicEndpointsResolved.end.label}
                  />
                </div>
              )}

              {activeLandmarks.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {activeLandmarks.map((lm) => (
                    <button
                      key={lm.id}
                      type="button"
                      onClick={() => {
                        AudioManager.getInstance().playUIClick();
                        CameraManager.getInstance().focusLatLonOnBody(data.id, lm.latDeg, lm.lonDeg);
                      }}
                      className="px-2 py-0.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-400/35 text-[9.5px] text-emerald-200 cursor-pointer"
                    >
                      {language === 'vi' ? lm.nameVi : lm.nameEn}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <select
                  data-testid="planet-landing-site-select"
                  aria-label={t('planetScience.landingSite')}
                  value={selectedLandingSite}
                  onChange={(e) => setSelectedLandingSite(e.target.value as NamedLandingSiteId)}
                  className="flex-1 min-w-0 rounded-lg bg-slate-900 border border-white/15 px-1.5 py-1 text-[10px] text-white"
                >
                  {SURFACE_LANDING_PRESETS.map((site) => (
                    <option key={site.id} value={site.id}>
                      {language === 'vi' ? site.nameVi : site.nameEn}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  data-testid="planet-landing-site-go-btn"
                  onClick={() => {
                    const site =
                      SURFACE_LANDING_PRESETS.find((s) => s.id === selectedLandingSite) ?? SURFACE_LANDING_PRESETS[0];
                    AudioManager.getInstance().playWarpDrive();
                    useAppStore.getState().setAerostatBodyId(null);
                    useAppStore.getState().setSelectedLandingSiteId(site.id);
                    ModeOrchestrator.getInstance().enterEventSurface(site.fallbackEventId);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-[10px] font-bold text-amber-200 shrink-0 cursor-pointer"
                >
                  {copy.landShort}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Accordion 3: What-If Lab, Acoustics, J2000 Calendar, 4.6B Evolution & Grand Tour */}
      {!isConstellation && !isBlackHole && !isPulsar && (
        <section className="pt-1 border-t border-white/10 space-y-1.5">
          <button
            type="button"
            data-testid="planet-whatif-toggle"
            aria-expanded={isWhatIfOpen}
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              onToggleWhatIf();
            }}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-amber-200 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <Sliders className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">{t('planetScience.whatIfSectionTitle')}</span>
            </span>
            {isWhatIfOpen ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
          </button>

          {isWhatIfOpen && (
            <div className="p-2 rounded-xl bg-slate-950/70 border border-white/10 space-y-2 text-[10.5px]">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="planet-whatif-panel-btn"
                  aria-expanded={showWhatIfPanel}
                  onClick={onToggleWhatIfPanel}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                    showWhatIfPanel
                      ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
                      : 'bg-white/5 border-white/10 text-slate-200'
                  }`}
                >
                  {t('planetScience.whatIfLab')}
                </button>

                <button
                  type="button"
                  data-testid="planet-acoustic-btn"
                  onClick={() => {
                    const res = PlanetaryAcousticSynth.getInstance().playPlanetAtmosphere(data.id);
                    setAcousticInfo(
                      res.played
                        ? `${res.soundSpeedMs} m/s (${res.voicePitchRatio}x)`
                        : `${res.soundSpeedMs} m/s (${res.reason})`
                    );
                  }}
                  className="px-2 py-1 rounded-lg border bg-sky-500/15 hover:bg-sky-500/30 border-sky-400/40 text-sky-200 text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Volume2 className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t('planetScience.acousticSynth')}</span>
                </button>

                <button
                  type="button"
                  data-testid="planet-j2000-epoch-btn"
                  aria-pressed={showEpochBar}
                  onClick={onToggleEpochBar}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    showEpochBar
                      ? 'bg-indigo-500/25 border-indigo-400/60 text-indigo-200'
                      : 'bg-white/5 border-white/10 text-slate-200'
                  }`}
                >
                  <Calendar className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t('planetScience.j2000EpochBar')}</span>
                </button>

                <button
                  type="button"
                  data-testid="planet-evolution-btn"
                  aria-pressed={showEvolutionBar}
                  onClick={onToggleEvolutionBar}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    showEvolutionBar
                      ? 'bg-orange-500/25 border-orange-400/60 text-orange-200'
                      : 'bg-white/5 border-white/10 text-slate-200'
                  }`}
                >
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t('planetScience.solarEvolutionBar')}</span>
                </button>
              </div>

              <button
                type="button"
                data-testid="planet-grand-tour-btn"
                aria-pressed={grandTourActive}
                onClick={() => {
                  AudioManager.getInstance().playUIClick();
                  const director = PlanetaryGrandTourDirector.getInstance();
                  if (grandTourActive) {
                    director.stopTour();
                  } else {
                    director.startTour(0);
                  }
                }}
                className={`w-full py-1.5 px-2.5 rounded-lg border text-[10.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  grandTourActive
                    ? 'bg-rose-500/25 border-rose-400/60 text-rose-200'
                    : 'bg-gradient-to-r from-amber-600/80 to-sky-600/80 border-amber-400/40 text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5 shrink-0" />
                <span>{t('planetScience.grandTour')}</span>
              </button>

              {acousticInfo && (
                <div className="text-[9.5px] font-mono text-cyan-300 bg-black/30 rounded-md px-2 py-1">
                  {acousticInfo}
                </div>
              )}

              <Suspense fallback={null}>
                {showWhatIfPanel && <PlanetWhatIfPanel bodyId={data.id} compact />}
              </Suspense>
            </div>
          )}
        </section>
      )}
    </>
  );
};
