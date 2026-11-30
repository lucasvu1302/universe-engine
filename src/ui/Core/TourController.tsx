import React, { useEffect, useState } from 'react';
import { Play, Pause, SkipForward, SkipBack, X, Sparkles } from 'lucide-react';
import { TOUR_SEQUENCE, getLocalizedBodyData } from '@/data/celestialData';
import { AudioManager } from '@/engine/audio/AudioManager';
import { CameraManager } from '@/engine/camera/CameraManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { useTranslation } from '@/i18n';
import { useAppStore, type AnyActiveSurface } from '@/stores/useAppStore';

export const TourController: React.FC = () => {
  const { t, language } = useTranslation();
  const isVi = language === 'vi';

  const activeTour = useAppStore((state) => state.activeTour);
  const customTourActive = useAppStore((state) => state.customTourActive);
  const customTourStops = useAppStore((state) => state.customTourStops);
  const tourIndex = useAppStore((state) => state.tourIndex);
  const nextTourStep = useAppStore((state) => state.nextTourStep);
  const prevTourStep = useAppStore((state) => state.prevTourStep);
  const stopTour = useAppStore((state) => state.stopTour);
  const setTargetId = useAppStore((state) => state.setTargetId);

  const [isTourPaused, setIsTourPaused] = useState(false);

  const isCustomMode = customTourActive && customTourStops.length > 0;
  const totalSteps = isCustomMode ? customTourStops.length : TOUR_SEQUENCE.length;

  useEffect(() => {
    if (!activeTour) {
      setIsTourPaused(false);
      return;
    }

    if (tourIndex >= totalSteps) {
      stopTour();
      if (isCustomMode) {
        useAppStore.setState({ customTourActive: false });
      }
      CameraManager.getInstance().flyToSolarSystemOverview();
      return;
    }

    if (isCustomMode) {
      const stop = customTourStops[tourIndex];
      const orch = ModeOrchestrator.getInstance();
      SimulationClock.getInstance().simulationTime = stop.simTime;
      if (stop.surface && stop.surface !== 'none') {
        orch.enterSurface(stop.surface as AnyActiveSurface, { preserveTour: true });
      } else if (stop.lab && stop.lab !== 'none') {
        orch.applyLabSubMode(stop.lab, stop.subMode);
        orch.enterCosmicLab(stop.lab, { preserveTour: true });
        if (stop.subMode) {
          CameraManager.getInstance().setCosmicLabSubView(stop.lab, stop.subMode);
        }
      } else {
        const curState = useAppStore.getState();
        if (curState.activeCosmicLab !== 'none' || curState.activeSurface !== 'none') {
          orch.exitAllModes({ preserveTour: true });
        }
        if (stop.targetId) {
          setTargetId(stop.targetId);
          CameraManager.getInstance().focusPlanet(stop.targetId);
        }
      }

      if (isTourPaused) return;
      const timer = window.setTimeout(() => {
        nextTourStep();
      }, Math.max(2000, (stop.dwellSec || 5) * 1000));
      return () => window.clearTimeout(timer);
    }

    const currentPlanetKey = TOUR_SEQUENCE[tourIndex];
    setTargetId(currentPlanetKey);
    CameraManager.getInstance().focusPlanet(currentPlanetKey);

    if (isTourPaused) return;

    const timer = window.setTimeout(() => {
      nextTourStep();
    }, 6500);

    return () => window.clearTimeout(timer);
  }, [
    activeTour,
    tourIndex,
    isTourPaused,
    totalSteps,
    isCustomMode,
    customTourStops,
    nextTourStep,
    setTargetId,
    stopTour,
  ]);

  if (!activeTour) return null;

  const currentCustomStop = isCustomMode ? customTourStops[tourIndex] : null;
  const currentId = isCustomMode ? currentCustomStop?.targetId ?? 'sun' : TOUR_SEQUENCE[tourIndex];
  const data = currentId ? getLocalizedBodyData(currentId) : null;

  const title = isCustomMode
    ? (isVi ? currentCustomStop?.captionVi : currentCustomStop?.captionEn) ||
      currentCustomStop?.lab ||
      data?.name ||
      'Custom Stop'
    : data?.name || currentId;

  const subtitle = isCustomMode
    ? `${currentCustomStop?.lab && currentCustomStop.lab !== 'none' ? currentCustomStop.lab : currentId} · t=${currentCustomStop?.simTime ?? 0}`
    : data?.description || '';

  return (
    <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40 pointer-events-auto animate-fade-in">
      <div className="glass-panel rounded-2xl border border-cyan-500/30 p-4 shadow-2xl w-[320px] sm:w-[390px] bg-slate-900/90 backdrop-blur-xl">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2">
            <Sparkles className="w-4 h-4 text-cyan-400 animate-pulse" />
            <span className="text-xs font-mono uppercase tracking-wider text-cyan-300 font-bold">
              {isCustomMode ? (isVi ? 'Tour Kịch Bản' : 'Story Tour') : t('nav.tour')} ({tourIndex + 1}/{totalSteps})
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              stopTour();
              if (isCustomMode) {
                useAppStore.setState({ customTourActive: false });
              }
              CameraManager.getInstance().flyToSolarSystemOverview();
            }}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
            title={t('common.close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h3 className="text-base font-bold text-white mb-1">{title}</h3>
        <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed mb-3">{subtitle}</p>

        {/* Progress Bar */}
        <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden mb-3">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 to-indigo-400 transition-all duration-500"
            style={{ width: `${((tourIndex + 1) / Math.max(1, totalSteps)) * 100}%` }}
          />
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center space-x-3">
          <button
            type="button"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              prevTourStep();
            }}
            disabled={tourIndex === 0}
            className="p-2 rounded-full glass-panel hover:bg-white/10 text-slate-300 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              setIsTourPaused(!isTourPaused);
            }}
            className="p-2.5 rounded-full bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 hover:bg-cyan-500/30 transition-all cursor-pointer"
          >
            {isTourPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              nextTourStep();
            }}
            disabled={tourIndex >= totalSteps - 1}
            className="p-2 rounded-full glass-panel hover:bg-white/10 text-slate-300 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
