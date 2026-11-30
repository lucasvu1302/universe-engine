import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  BookmarkPlus,
  Check,
  Crosshair,
  Maximize2,
  Minimize2,
  Radio,
} from 'lucide-react';
import { useAppStore, type AnyActiveSurface } from '@/stores/useAppStore';
import { usePlanetSandboxStore } from '@/stores/usePlanetSandboxStore';
import { CELESTIAL_BODIES, getLocalizedBodyData } from '@/data/celestialData';
import { getPlanetaryEvents } from '@/data/planetaryEventsData';
import {
  computeLocalSolarTime,
  computeSubSolarLonDeg,
} from '@/entities/Planet/PlanetaryGraticuleOverlay';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import {
  computeHyperionChaoticTumble,
  computeMercurySpinState,
  computeMoonLibration,
} from '@/simulation/ephemeris/SpinResonancePhysics';
import {
  PlanetaryGrandTourDirector,
  GRAND_TOUR_STEPS,
} from '@/engine/camera/PlanetaryGrandTourDirector';
import { calendarToJulianDate } from '@/simulation/ephemeris/EphemerisJ2000Physics';
import { CameraManager } from '@/engine/camera/CameraManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useTranslation } from '@/i18n';
import { TargetOverviewTab } from './TargetHud/TargetOverviewTab';
import { TargetMissionsAndLabsTab } from './TargetHud/TargetMissionsAndLabsTab';
import { TargetScienceAndCutawayTab } from './TargetHud/TargetScienceAndCutawayTab';
import { targetHudLocale, type NamedLandingSiteId } from './TargetHud/targetHudLocale';

const CalendarEpochBar = React.lazy(() =>
  import('@/ui/SolarSystem/CalendarEpochBar').then((m) => ({ default: m.CalendarEpochBar }))
);
const SolarEvolutionBar = React.lazy(() =>
  import('@/ui/SolarSystem/SolarEvolutionBar').then((m) => ({ default: m.SolarEvolutionBar }))
);
const EarthTelescopeModal = React.lazy(() =>
  import('@/ui/Modals/EarthTelescopeModal').then((m) => ({ default: m.EarthTelescopeModal }))
);

const scratchEarth = new THREE.Vector3();
const scratchTarget = new THREE.Vector3();
const scratchSunLocal = new THREE.Vector3();
const scratchAxisX = new THREE.Vector3(1, 0, 0);
const scratchAxisY = new THREE.Vector3(0, 1, 0);
const scratchEuler = new THREE.Euler();

function computeLiveSolarTimeForBody(bodyId: string) {
  const body = CELESTIAL_BODIES[bodyId];
  if (!body) return computeLocalSolarTime(0, 15);

  const cam = CameraManager.getInstance();
  cam.getLiveBodyPosition(bodyId, scratchTarget);
  if (bodyId === 'sun' || scratchTarget.lengthSq() < 1e-6) {
    scratchSunLocal.set(1, 0, 0);
  } else {
    scratchSunLocal.copy(scratchTarget).negate().normalize();
  }

  const sandbox = usePlanetSandboxStore.getState();
  const override = sandbox.bodies[bodyId];
  const effectiveTiltDeg = override ? override.axialTiltDeg : body.axialTiltDeg;
  const tiltRad = THREE.MathUtils.degToRad(effectiveTiltDeg || 0);
  if (Math.abs(tiltRad) > 1e-6) {
    scratchSunLocal.applyAxisAngle(scratchAxisX, -tiltRad);
  }

  const simTime = SimulationClock.getInstance().simulationTime;
  const daysSinceJ2000 = (sandbox.epochYear - 2000) * 365.25 + simTime * 5.0;

  if (override?.eyeballSpinLocked) {
    const rotY = Math.atan2(-scratchTarget.x, -scratchTarget.z);
    scratchSunLocal.applyAxisAngle(scratchAxisY, -rotY);
  } else if (bodyId === 'mercury') {
    const spin = computeMercurySpinState(daysSinceJ2000, body.eccentricity);
    scratchSunLocal.applyAxisAngle(scratchAxisY, -spin.siderealRotationRad);
  } else if (bodyId === 'moon') {
    const lib = computeMoonLibration(daysSinceJ2000);
    const rotY = SimulationClock.calculateRotationAngle(body.rotationSpeed, simTime) + lib.longitudeRad;
    scratchEuler.set(-lib.latitudeRad, -rotY, 0, 'ZYX');
    scratchSunLocal.applyEuler(scratchEuler);
  } else if (bodyId === 'hyperion') {
    const tumble = computeHyperionChaoticTumble(daysSinceJ2000);
    scratchEuler.set(-tumble.pitchRad, -tumble.yawRad, -tumble.rollRad, 'ZYX');
    scratchSunLocal.applyEuler(scratchEuler);
  } else {
    const rotY = SimulationClock.calculateRotationAngle(
      body.rotationSpeed * (override?.rotationRateScale ?? 1.0),
      simTime
    );
    scratchSunLocal.applyAxisAngle(scratchAxisY, -rotY);
  }

  const subSolarLonDeg = computeSubSolarLonDeg(scratchSunLocal);
  return computeLocalSolarTime(0, subSolarLonDeg);
}

function computeLightDelayText(bodyId: string, lang: 'vi' | 'en'): string {
  const copy = targetHudLocale[lang];
  if (bodyId === 'blackhole') return copy.lightDelayBlackhole;
  if (bodyId === 'pulsar') return copy.lightDelayPulsar;
  if (bodyId === 'earth') return '0.00 s (LEO)';
  if (bodyId === 'iss') return '0.0014 s (420 km)';
  if (bodyId === 'moon') return '1.28 s (0.0026 AU)';
  if (bodyId === 'jwst') return '5.0 s (0.01 AU · L2)';

  const body = CELESTIAL_BODIES[bodyId];
  if (!body) return '—';
  if (body.type === 'constellation') {
    return (
      (lang === 'vi' ? body.distanceLightYearsVi : body.distanceLightYearsEn) ??
      body.distanceLightYears ??
      (lang === 'vi' ? '65 – 1.344 năm a/s' : '65 – 1,344 ly')
    );
  }

  const cam = CameraManager.getInstance();
  cam.getLiveBodyPosition('earth', scratchEarth);
  cam.getLiveBodyPosition(bodyId, scratchTarget);

  let liveAU: number;
  if (body.type === 'spacecraft' && body.orbitalDistanceAU > 10) {
    liveAU = body.orbitalDistanceAU;
  } else if (body.id === 'sun') {
    liveAU = 1.0;
  } else {
    const earthAngle = Math.atan2(scratchEarth.z, scratchEarth.x);
    const hostBody =
      body.type === 'moon' && body.parentPlanetId
        ? CELESTIAL_BODIES[body.parentPlanetId] ?? body
        : body;
    const targetAngle = Math.atan2(scratchTarget.z, scratchTarget.x);
    let targetHelioAU: number;
    if (body.type === 'comet' && body.visualDistance > 0) {
      const rVis = Math.hypot(scratchTarget.x, scratchTarget.z);
      targetHelioAU = Math.max(0.25, (rVis / body.visualDistance) * 4.5);
    } else {
      targetHelioAU = Math.max(0.05, hostBody.orbitalDistanceAU);
    }
    const dxAU = Math.cos(targetAngle) * targetHelioAU - Math.cos(earthAngle) * 1.0;
    const dzAU = Math.sin(targetAngle) * targetHelioAU - Math.sin(earthAngle) * 1.0;
    liveAU = Math.max(0.01, Math.hypot(dxAU, dzAU));
  }
  const lightSeconds = liveAU * 499.005;

  if (lightSeconds < 90) {
    return `${lightSeconds.toFixed(1)} s (${liveAU.toFixed(2)} AU)`;
  }
  const lightMinutes = lightSeconds / 60;
  if (lightMinutes < 90) {
    return `${lightMinutes.toFixed(1)} ${copy.lightMinUnit} (${liveAU.toFixed(2)} AU)`;
  }
  const lightHours = lightMinutes / 60;
  return `${lightHours.toFixed(2)} ${copy.lightHrUnit} (${liveAU.toFixed(2)} AU)`;
}

export const TargetHUD: React.FC = () => {
  const { t, language } = useTranslation();
  const copy = targetHudLocale[language];

  const targetId = useAppStore((state) => state.targetId);
  const hoveredId = useAppStore((state) => state.hoveredId);
  const isTabHidden = useAppStore((state) => state.isTabHidden);
  const setTargetId = useAppStore((state) => state.setTargetId);
  const setCameraMode = useAppStore((state) => state.setCameraMode);
  const setInExoSystem = useAppStore((state) => state.setInExoSystem);
  const saveCameraBookmark = useAppStore((state) => state.saveCameraBookmark);
  const planetaryEventsEnabled = useAppStore((state) => state.planetaryEventsEnabled);
  const planetaryEventIntensity = useAppStore((state) => state.planetaryEventIntensity);
  const selectedPlanetaryEventId = useAppStore((state) => state.selectedPlanetaryEventId);
  const activeEventSurfaceId = useAppStore((state) => state.activeEventSurfaceId);
  const setPlanetaryEventsEnabled = useAppStore((state) => state.setPlanetaryEventsEnabled);
  const setPlanetaryEventIntensity = useAppStore((state) => state.setPlanetaryEventIntensity);
  const setSelectedPlanetaryEventId = useAppStore((state) => state.setSelectedPlanetaryEventId);
  const triggerPlanetaryEventBurst = useAppStore((state) => state.triggerPlanetaryEventBurst);

  const activeId = targetId || hoveredId;
  const [isDossierOpen, setIsDossierOpen] = useState(false);
  const [isEventsOpen, setIsEventsOpen] = useState<boolean>(
    () => typeof window === 'undefined' || window.innerWidth >= 640
  );
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [isScienceOpen, setIsScienceOpen] = useState(false);
  const [isAtlasOpen, setIsAtlasOpen] = useState(false);
  const [isWhatIfOpen, setIsWhatIfOpen] = useState(false);
  const [showAtmoProfile, setShowAtmoProfile] = useState(false);
  const [showSpectrumCard, setShowSpectrumCard] = useState(false);
  const [showWhatIfPanel, setShowWhatIfPanel] = useState(false);
  const [showEpochBar, setShowEpochBar] = useState(false);
  const [showEvolutionBar, setShowEvolutionBar] = useState(false);
  const [acousticInfo, setAcousticInfo] = useState<string>('');
  const [selectedLandingSite, setSelectedLandingSite] = useState<NamedLandingSiteId>('jezero');
  const [grandTourTick, setGrandTourTick] = useState(0);
  const [solarTimeSample, setSolarTimeSample] = useState(() =>
    activeId ? computeLiveSolarTimeForBody(activeId) : computeLocalSolarTime(0, 15)
  );
  const [lightDelayText, setLightDelayText] = useState<string>(() =>
    activeId ? computeLightDelayText(activeId, language) : '—'
  );

  const j2000EpochEnabled = usePlanetSandboxStore((s) => s.j2000EpochEnabled);
  const epochYear = usePlanetSandboxStore((s) => s.epochYear);
  const epochMonth = usePlanetSandboxStore((s) => s.epochMonth);
  const epochDay = usePlanetSandboxStore((s) => s.epochDay);
  const setEpochState = usePlanetSandboxStore((s) => s.setEpochState);
  const earthTelescopeOpen = usePlanetSandboxStore((s) => s.earthTelescopeOpen);
  const setEarthTelescopeOpen = usePlanetSandboxStore((s) => s.setEarthTelescopeOpen);
  const solarEvolutionEra = usePlanetSandboxStore((s) => s.solarEvolutionEra);
  const setSolarEvolutionEra = usePlanetSandboxStore((s) => s.setSolarEvolutionEra);
  const grandTourActive = usePlanetSandboxStore((s) => s.grandTourActive);

  const scrollRef = useRef<HTMLDivElement>(null);
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!grandTourActive) return;
    let lastUpdate = 0;
    return PlanetaryGrandTourDirector.getInstance().subscribe((step) => {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now - lastUpdate < 80) return;
      lastUpdate = now;
      if (useAppStore.getState().targetId !== step.bodyId) {
        useAppStore.getState().setTargetId(step.bodyId);
      }
      setGrandTourTick((n) => n + 1);
    });
  }, [grandTourActive]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
    const isConst = Boolean(activeId && activeId.startsWith('constellation_'));
    if (isConst && typeof window !== 'undefined' && window.innerWidth >= 640) {
      setIsDossierOpen(true);
    }
    if (typeof window !== 'undefined') {
      setIsEventsOpen(window.innerWidth >= 640);
    }
  }, [activeId]);

  useEffect(() => {
    if (!activeEventSurfaceId || activeEventSurfaceId === 'none') {
      const appState = useAppStore.getState();
      if (appState.selectedLandingSiteId !== null) {
        appState.setSelectedLandingSiteId(null);
      }
      if (appState.aerostatBodyId !== null) {
        appState.setAerostatBodyId(null);
      }
    }
  }, [activeEventSurfaceId]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!activeId || isTabHidden) return;
    setLightDelayText(computeLightDelayText(activeId, language));
    setSolarTimeSample(computeLiveSolarTimeForBody(activeId));
    const timer = setInterval(() => {
      setLightDelayText(computeLightDelayText(activeId, language));
      setSolarTimeSample(computeLiveSolarTimeForBody(activeId));
    }, 250);
    return () => clearInterval(timer);
  }, [activeId, language, isTabHidden]);

  const activeData = activeId ? CELESTIAL_BODIES[activeId] : undefined;

  const grandTourStep = useMemo(() => {
    void grandTourTick;
    return PlanetaryGrandTourDirector.getInstance().getCurrentStep();
  }, [grandTourTick]);

  const grandTourInTransit = useMemo(() => {
    void grandTourTick;
    return PlanetaryGrandTourDirector.getInstance().isInTransit();
  }, [grandTourTick]);

  const portalOverlays = (
    <Suspense fallback={null}>
      {showEpochBar && (
        <div className="fixed top-28 sm:top-14 left-1/2 -translate-x-1/2 z-[42] w-[min(640px,calc(100vw-1rem))] pointer-events-auto">
          <CalendarEpochBar
            visible={showEpochBar}
            enabled={j2000EpochEnabled}
            year={epochYear}
            month={epochMonth}
            day={epochDay}
            julianDate={calendarToJulianDate(epochYear, epochMonth, epochDay, 12)}
            onToggleEnabled={(enabled) => setEpochState(enabled)}
            onEpochChange={(payload) => {
              setEpochState(payload.enabled, payload.year, payload.dayOfYear, payload.month, payload.day);
            }}
            onClose={() => setShowEpochBar(false)}
          />
        </div>
      )}

      {showEvolutionBar && (
        <div className="fixed top-28 sm:top-14 left-1/2 -translate-x-1/2 z-[42] w-[min(660px,calc(100vw-1rem))] pointer-events-auto">
          <SolarEvolutionBar
            visible={showEvolutionBar}
            activeEra={solarEvolutionEra}
            onSelectEra={(era) => setSolarEvolutionEra(era)}
            onClose={() => setShowEvolutionBar(false)}
          />
        </div>
      )}

      {grandTourActive && (
        <div
          data-testid="grand-tour-banner"
          className="fixed top-28 sm:top-auto sm:bottom-5 left-1/2 -translate-x-1/2 z-[42] w-[min(460px,calc(100vw-1rem))] glass-panel-glow rounded-2xl border border-amber-400/40 bg-slate-950/90 px-3.5 py-2.5 text-xs text-slate-100 shadow-2xl pointer-events-auto space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-bold text-amber-300 truncate">
                {language === 'vi' ? grandTourStep.titleVi : grandTourStep.titleEn}
              </span>
              {grandTourInTransit && (
                <span
                  data-testid="grand-tour-transit-pill"
                  className="shrink-0 px-1.5 py-0.5 rounded-full bg-sky-500/25 border border-sky-400/45 text-[9.5px] font-mono text-sky-200 animate-pulse"
                >
                  {t('planetScience.grandTourTransit')}
                </span>
              )}
            </div>
            <span className="text-[10px] font-mono text-slate-400 shrink-0">
              {PlanetaryGrandTourDirector.getInstance().getCurrentIndex() + 1} / {GRAND_TOUR_STEPS.length}
            </span>
          </div>
          <p className="text-[11px] text-slate-300 line-clamp-2">
            {language === 'vi' ? grandTourStep.narrationVi : grandTourStep.narrationEn}
          </p>
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => PlanetaryGrandTourDirector.getInstance().prevStop()}
              className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-semibold cursor-pointer"
            >
              {copy.prev}
            </button>
            <button
              type="button"
              onClick={() => PlanetaryGrandTourDirector.getInstance().nextStop()}
              className="px-2 py-0.5 rounded-lg bg-sky-500/25 hover:bg-sky-500/40 border border-sky-400/40 text-[10px] font-semibold cursor-pointer"
            >
              {copy.next}
            </button>
            <button
              type="button"
              onClick={() => PlanetaryGrandTourDirector.getInstance().stopTour()}
              className="px-2 py-0.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/40 text-[10px] font-semibold cursor-pointer"
            >
              {copy.stop}
            </button>
          </div>
        </div>
      )}

      {earthTelescopeOpen && (
        <EarthTelescopeModal
          isOpen={earthTelescopeOpen}
          onClose={() => setEarthTelescopeOpen(false)}
          initialTargetId={activeId && activeId !== 'earth' ? activeId : 'venus'}
          language={language}
        />
      )}
    </Suspense>
  );

  if (!activeId || !activeData) return portalOverlays;

  const data = activeData;
  const localized = getLocalizedBodyData(activeId);
  const hoveredPreview =
    hoveredId && hoveredId !== activeId && CELESTIAL_BODIES[hoveredId]
      ? getLocalizedBodyData(hoveredId)
      : null;

  const handleFocus = () => {
    AudioManager.getInstance().playUIClick();
    if (data.id === 'blackhole') {
      CameraManager.getInstance().flyToBlackHole();
    } else if (data.id === 'pulsar') {
      CameraManager.getInstance().flyToPulsar();
    } else {
      CameraManager.getInstance().focusPlanet(data.id);
    }
  };

  const handleSaveBookmark = () => {
    AudioManager.getInstance().playUIClick();
    const payload = CameraManager.getInstance().captureBookmarkPayload(localized.name, data.id);
    saveCameraBookmark(payload);
    setJustSaved(true);
    if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => {
      setJustSaved(false);
      savedTimerRef.current = null;
    }, 1400);
  };

  const handleSurfaceLanding = (surface: Exclude<AnyActiveSurface, 'none'>) => {
    AudioManager.getInstance().playWarpDrive();
    ModeOrchestrator.getInstance().enterSurface(surface);
  };

  const isBlackHole = data.type === 'black_hole';
  const isPulsar = data.type === 'pulsar';
  const isSpacecraft = data.type === 'spacecraft';
  const isConstellation = data.type === 'constellation';
  const isComet = data.type === 'comet';
  const surfaceTargetId: AnyActiveSurface =
    data.id === 'mars' ||
    data.id === 'moon' ||
    data.id === 'europa' ||
    data.id === 'titan' ||
    data.id === 'venus' ||
    data.id === 'io' ||
    data.id === 'enceladus' ||
    data.id === 'mercury' ||
    data.id === 'triton'
      ? data.id
      : data.id === 'dwarf_pluto'
      ? 'pluto'
      : 'none';
  const bodyEvents = getPlanetaryEvents(data.id);
  const activeEvent =
    bodyEvents.find((ev) => ev.id === selectedPlanetaryEventId) ?? bodyEvents[0] ?? null;

  return (
    <>
      {portalOverlays}
      <div
        data-testid="target-hud-panel"
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className="fixed bottom-2.5 max-[429px]:bottom-1.5 inset-x-2.5 max-[429px]:inset-x-2 pb-[env(safe-area-inset-bottom)] sm:pb-0 sm:inset-x-auto sm:bottom-4 sm:right-4 z-40 sm:w-[356px] pointer-events-auto"
      >
        <div
          ref={scrollRef}
          data-testid="target-hud-scroll"
          onWheel={(e) => e.stopPropagation()}
          className={`vip-card-sheen rounded-2xl border-t-2 max-h-[30dvh] sm:max-h-[calc(100dvh-5.25rem)] overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar ${
            isBlackHole
              ? 'glass-panel border border-orange-500/40 shadow-orange-500/15 shadow-2xl'
              : isPulsar
              ? 'glass-panel border border-cyan-500/40 shadow-cyan-500/15 shadow-2xl'
              : isConstellation
              ? 'glass-panel-glow border border-amber-400/35 shadow-amber-500/10 shadow-2xl'
              : 'glass-panel-glow'
          }`}
          style={{ borderTopColor: data.color }}
        >
          <div
            data-testid="target-hud-header"
            className={`sticky top-0 z-10 bg-[#070d1c] shadow-[0_6px_16px_rgba(0,0,0,0.55)] px-3.5 sm:px-4 pt-3 sm:pt-3.5 space-y-1.5 ${
              isCollapsed ? 'pb-3 sm:pb-3.5' : 'pb-2 border-b border-white/15'
            }`}
          >
            {hoveredPreview && (
              <div className="flex items-center justify-between px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-[10px] text-slate-300">
                <span className="truncate">
                  {copy.pointing}{' '}
                  <strong className="text-sky-300">{hoveredPreview.displayName}</strong>
                </span>
                <span className="font-mono text-slate-400 ml-2 shrink-0">{hoveredPreview.type}</span>
              </div>
            )}

            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
                    style={{ backgroundColor: data.color, boxShadow: `0 0 10px ${data.color}` }}
                  />
                  <h2 className="text-sm sm:text-[15px] font-bold text-white tracking-wide leading-tight truncate">
                    {localized.displayName}
                  </h2>
                  <span
                    className={`text-[9.5px] px-1.5 py-0.5 rounded-full border uppercase tracking-wider font-mono whitespace-nowrap shrink-0 ${
                      isBlackHole
                        ? 'bg-orange-500/20 text-orange-400 border-orange-500/40'
                        : isPulsar
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                        : isConstellation
                        ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                        : 'bg-sky-500/20 text-sky-300 border-sky-500/30'
                    }`}
                  >
                    {localized.type}
                  </span>
                </div>
                <p className="text-[10.5px] text-slate-400 mt-0.5 truncate">
                  {isBlackHole
                    ? t('targetHud.supermassiveSingularity')
                    : isPulsar
                    ? t('targetHud.neutronStar')
                    : isConstellation
                    ? (language === 'vi' ? data.hemisphereVi : data.hemisphereEn) || ''
                    : data.type === 'moon' && data.parentPlanetId
                    ? `${t('targetHud.naturalSatelliteOf')} ${getLocalizedBodyData(data.parentPlanetId)?.name || 'Planet'}`
                    : data.orbitalDistanceAU > 0
                    ? `${data.orbitalDistanceAU} AU (${(data.orbitalDistanceAU * 149.6).toFixed(1)}M km)`
                    : t('targetHud.solarCenter')}
                </p>
              </div>

              <div className="flex items-center space-x-1 shrink-0">
                <button
                  type="button"
                  data-testid="save-bookmark-btn"
                  aria-label={t('vip.saveView')}
                  onClick={handleSaveBookmark}
                  className="p-1.5 rounded-lg border bg-white/5 hover:bg-white/15 text-amber-300 border-amber-400/30 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                  title={t('vip.saveView')}
                >
                  {justSaved ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  aria-label={t('targetHud.focusTarget')}
                  onClick={handleFocus}
                  className={`p-1.5 rounded-lg border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                    isBlackHole
                      ? 'bg-orange-500/20 hover:bg-orange-500/40 text-orange-300 border-orange-500/40'
                      : isPulsar
                      ? 'bg-cyan-500/20 hover:bg-cyan-500/40 text-cyan-300 border-cyan-500/40'
                      : 'bg-sky-500/20 hover:bg-sky-500/40 text-sky-300 border-sky-500/30'
                  }`}
                  title={t('targetHud.focusTarget')}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  data-testid="target-hud-collapse-btn"
                  aria-label={isCollapsed ? copy.expandCard : copy.minimizeCard}
                  aria-expanded={!isCollapsed}
                  onClick={() => setIsCollapsed(!isCollapsed)}
                  className="p-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                  title={isCollapsed ? copy.expandCard : copy.minimizeCard}
                >
                  {isCollapsed ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div
              data-testid="light-delay-readout"
              className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl bg-sky-950/40 border border-sky-400/20 text-[11px]"
            >
              <span className="flex items-center space-x-1.5 text-slate-300">
                <Radio className="w-3.5 h-3.5 text-cyan-400" />
                <span>{t('vip.lightDelay')}:</span>
              </span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-semibold text-cyan-300">{lightDelayText}</span>
                <button
                  type="button"
                  data-testid="target-open-dsn-btn"
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    ModeOrchestrator.getInstance().toggleLightSpeedDsn(true, targetId ?? 'mars');
                  }}
                  className="rounded-md border border-cyan-400/40 bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-mono font-bold text-cyan-200 hover:bg-cyan-500/35 transition"
                  title="1c Wavefront & DSN"
                >
                  1c / DSN
                </button>
              </div>
            </div>
          </div>

          {!isCollapsed && (
            <div data-testid="target-hud-body" className="px-3.5 sm:px-4 pt-2 pb-3.5 space-y-2">
              <p className={`text-xs text-slate-300 leading-relaxed ${isConstellation ? '' : 'line-clamp-3'}`}>
                {localized.description}
              </p>

              <TargetOverviewTab
                activeId={activeId}
                data={data}
                localized={localized}
                language={language}
                t={t}
                isConstellation={isConstellation}
                isBlackHole={isBlackHole}
                isPulsar={isPulsar}
                isSpacecraft={isSpacecraft}
                isComet={isComet}
                isDossierOpen={isDossierOpen}
                onToggleDossier={() => setIsDossierOpen((v) => !v)}
                setTargetId={setTargetId}
                setCameraMode={setCameraMode}
              />

              <TargetMissionsAndLabsTab
                data={data}
                localized={localized}
                language={language}
                t={t}
                isComet={isComet}
                surfaceTargetId={surfaceTargetId}
                bodyEvents={bodyEvents}
                activeEvent={activeEvent}
                isEventsOpen={isEventsOpen}
                onToggleEvents={() => setIsEventsOpen((prev) => !prev)}
                planetaryEventsEnabled={planetaryEventsEnabled}
                setPlanetaryEventsEnabled={setPlanetaryEventsEnabled}
                planetaryEventIntensity={planetaryEventIntensity}
                setPlanetaryEventIntensity={setPlanetaryEventIntensity}
                setSelectedPlanetaryEventId={setSelectedPlanetaryEventId}
                triggerPlanetaryEventBurst={triggerPlanetaryEventBurst}
                setInExoSystem={setInExoSystem}
                onSurfaceLanding={handleSurfaceLanding}
              />

              <TargetScienceAndCutawayTab
                activeId={activeId}
                data={data}
                language={language}
                t={t}
                isConstellation={isConstellation}
                isBlackHole={isBlackHole}
                isPulsar={isPulsar}
                bodyEvents={bodyEvents}
                solarTimeFormatted={solarTimeSample.formatted}
                isScienceOpen={isScienceOpen}
                onToggleScience={() => setIsScienceOpen((v) => !v)}
                isAtlasOpen={isAtlasOpen}
                onToggleAtlas={(next) => setIsAtlasOpen(next)}
                isWhatIfOpen={isWhatIfOpen}
                onToggleWhatIf={() => setIsWhatIfOpen((v) => !v)}
                showAtmoProfile={showAtmoProfile}
                onToggleAtmoProfile={() => setShowAtmoProfile((v) => !v)}
                showSpectrumCard={showSpectrumCard}
                onToggleSpectrumCard={() => setShowSpectrumCard((v) => !v)}
                showWhatIfPanel={showWhatIfPanel}
                onToggleWhatIfPanel={() => setShowWhatIfPanel((v) => !v)}
                showEpochBar={showEpochBar}
                onToggleEpochBar={() => {
                  const next = !showEpochBar;
                  setShowEpochBar(next);
                  if (next && !j2000EpochEnabled) {
                    setEpochState(true, epochYear);
                  }
                }}
                showEvolutionBar={showEvolutionBar}
                onToggleEvolutionBar={() => setShowEvolutionBar((v) => !v)}
                acousticInfo={acousticInfo}
                setAcousticInfo={setAcousticInfo}
                selectedLandingSite={selectedLandingSite}
                setSelectedLandingSite={setSelectedLandingSite}
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
};
