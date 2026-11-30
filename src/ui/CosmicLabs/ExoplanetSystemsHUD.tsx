import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Orbit, Pause, Play, Radio, Sparkles, X } from 'lucide-react';
import {
  EXOPLANET_SYSTEMS,
  EXOPLANET_SYSTEM_IDS,
  computeDopplerRadialVelocitySeries,
  computeSpectralLineShiftNm,
  computeTransitLightCurve,
  getExoplanetSystem,
  interpolateDopplerAtPhase,
  interpolateTransitAtPhase,
  type ExoplanetSystemId,
} from '@/data/exoplanetSystemsCatalog';
import { AudioManager } from '@/engine/audio/AudioManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useTranslation } from '@/i18n';
import { useAppStore } from '@/stores/useAppStore';

export interface ExoplanetSystemsHUDProps {
  systemId?: ExoplanetSystemId;
  onSelectSystem?: (id: ExoplanetSystemId) => void;
  onExit?: () => void;
  isVi?: boolean;
}

const SHORT_LABELS: Record<ExoplanetSystemId, { vi: string; en: string }> = {
  alpha_centauri: { vi: 'Alpha Centauri', en: 'Alpha Centauri' },
  j1407_system: { vi: 'J1407b (37 Vành)', en: 'J1407b (37 Rings)' },
  wasp_76: { vi: 'WASP-76b (Mưa Sắt)', en: 'WASP-76b (Iron Rain)' },
  kepler_186: { vi: 'Kepler-186 (5 Hành Tinh)', en: 'Kepler-186 (5 Planets)' },
  psr_b1257: { vi: 'PSR B1257+12 (Pulsar)', en: 'PSR B1257+12 (Pulsar)' },
};

function formatDeltaPm(deltaNm: number): string {
  const pm = deltaNm * 1000;
  const sign = pm >= 0 ? '+' : '';
  if (Math.abs(pm) >= 1) {
    return `${sign}${pm.toFixed(2)} pm`;
  }
  return `${sign}${(pm * 1000).toFixed(1)} fm`;
}

export const ExoplanetSystemsHUD: React.FC<ExoplanetSystemsHUDProps> = ({
  systemId,
  onSelectSystem,
  onExit,
  isVi: isViProp,
}) => {
  const { language } = useTranslation();
  const isVi = isViProp ?? language === 'vi';

  const [localSystemId, setLocalSystemId] = useState<ExoplanetSystemId>('alpha_centauri');
  const activeSystemId: ExoplanetSystemId =
    systemId && EXOPLANET_SYSTEMS[systemId] ? systemId : localSystemId;

  const [playing, setPlaying] = useState(true);
  const [phase01, setPhase01] = useState(0.28);

  const isTabHidden = useAppStore((s) => s.isTabHidden);
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  // <= 10 Hz throttled spectrograph phase sweep (strictly under 15 Hz INV3 limit)
  useEffect(() => {
    if (!playing || isTabHidden || reducedMotion) return;
    const id = window.setInterval(() => {
      setPhase01((prev) => {
        const next = prev + 0.008;
        return next >= 1 ? next - 1 : next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [playing, isTabHidden, reducedMotion]);

  const spec = getExoplanetSystem(activeSystemId);

  const rvSeries = useMemo(
    () => computeDopplerRadialVelocitySeries(activeSystemId, 96),
    [activeSystemId]
  );
  const transitSeries = useMemo(
    () => computeTransitLightCurve(activeSystemId, 161),
    [activeSystemId]
  );

  // Build SVG polylines & live marker coordinates
  const dopplerPlot = useMemo(() => {
    const w = 280;
    const h = 68;
    const padY = 8;
    const maxAbs = Math.max(1e-3, ...rvSeries.map((pt) => Math.abs(pt.rvMs)));
    const points = rvSeries
      .map((pt) => {
        const x = pt.phase * w;
        const y = h * 0.5 - (pt.rvMs / maxAbs) * (h * 0.5 - padY);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    const cur = interpolateDopplerAtPhase(rvSeries, phase01);
    const curX = cur.phase * w;
    const curY = h * 0.5 - (cur.rvMs / maxAbs) * (h * 0.5 - padY);
    return { w, h, points, maxAbs, cur, curX, curY };
  }, [rvSeries, phase01]);

  const transitPlot = useMemo(() => {
    const w = 280;
    const h = 68;
    const minFlux = Math.min(...transitSeries.map((pt) => pt.flux));
    const span = Math.max(0.004, 1.0 - minFlux);
    const points = transitSeries
      .map((pt) => {
        const x = (pt.phase + 0.5) * w;
        const normDrop = (1.0 - pt.flux) / span;
        const y = 10 + normDrop * (h - 18);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    const transitPhase = phase01 - 0.5;
    const cur = interpolateTransitAtPhase(transitSeries, transitPhase);
    const curX = (cur.phase + 0.5) * w;
    const curY = 10 + ((1.0 - cur.flux) / span) * (h - 18);
    return { w, h, points, minFlux, cur, curX, curY };
  }, [transitSeries, phase01]);

  const shift = computeSpectralLineShiftNm(dopplerPlot.cur.rvMs);

  const handleSelectSystem = (id: ExoplanetSystemId) => {
    AudioManager.getInstance().playUIClick();
    setLocalSystemId(id);
    onSelectSystem?.(id);
  };

  const handleExit = () => {
    AudioManager.getInstance().playUIClick();
    if (onExit) {
      onExit();
    } else {
      ModeOrchestrator.getInstance().exitCosmicLab();
    }
  };

  return (
    <div
      data-testid="exoplanet-systems-hud"
      className="fixed inset-0 pointer-events-none z-40 flex flex-col justify-between p-3 sm:p-5 select-none"
    >
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-2 w-full">
        <div className="pointer-events-auto glass-panel-glow rounded-2xl border border-cyan-400/35 px-3 sm:px-3.5 py-2 sm:py-2.5 max-w-xl min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 flex items-center space-x-1.5">
            <Orbit className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {isVi
                ? `ATLAS NGOẠI HÀNH TINH · ${spec.distanceLy} NĂM ÁNH SÁNG · ${spec.hostStar.spectralType}`
                : `EXOPLANET ATLAS · ${spec.distanceLy} LY · ${spec.hostStar.spectralType}`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-0.5">
            <span className="text-xs sm:text-sm font-bold text-white">
              {isVi ? spec.name.vi : spec.name.en}
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/45 text-cyan-200">
              {isVi ? spec.subtitle.vi : spec.subtitle.en}
            </span>
          </div>
        </div>

        <button
          type="button"
          data-testid="exoplanet-atlas-exit-btn"
          onClick={handleExit}
          className="pointer-events-auto flex items-center space-x-1.5 px-3 sm:px-3.5 py-2 rounded-xl glass-panel-glow border border-white/15 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
          <span>{isVi ? 'Thoát' : 'Exit'}</span>
        </button>
      </div>

      {/* Bottom Interactive Spectrograph Dock (mobile-safe max-h-[45dvh]) */}
      <div className="pointer-events-auto w-full max-w-4xl mx-auto glass-panel-glow rounded-2xl border border-cyan-400/25 p-2.5 sm:p-4 space-y-2.5 shadow-2xl max-h-[45dvh] sm:max-h-none overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar">
        {/* 5 Real System Switcher Pills + Play/Pause */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {EXOPLANET_SYSTEM_IDS.map((id) => {
              const active = id === activeSystemId;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`exoplanet-system-${id}`}
                  onClick={() => handleSelectSystem(id)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-all ${
                    active
                      ? 'bg-cyan-500/30 border-cyan-400/70 text-white shadow-sm'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {isVi ? SHORT_LABELS[id].vi : SHORT_LABELS[id].en}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              setPlaying((p) => !p);
            }}
            aria-label={
              playing
                ? isVi
                  ? 'Tạm dừng quét phổ'
                  : 'Pause spectrograph sweep'
                : isVi
                ? 'Tiếp tục quét phổ'
                : 'Resume spectrograph sweep'
            }
            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] font-mono text-white flex items-center space-x-1 cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? (isVi ? 'Tạm dừng' : 'Pause') : isVi ? 'Chạy' : 'Play'}</span>
          </button>
        </div>

        {/* Dual Spectrograph Plots: Doppler RV & Transit Light Curve */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Doppler Radial Velocity Plot */}
          <div className="rounded-xl bg-black/45 border border-white/10 p-2.5 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="text-violet-300 font-bold flex items-center space-x-1">
                <Radio className="w-3 h-3" />
                <span>{isVi ? 'PHỔ DOPPLER VẬN TỐC XUYÊN TÂM' : 'DOPPLER RADIAL VELOCITY'}</span>
              </span>
              <span className="text-amber-300 font-bold">
                {dopplerPlot.cur.rvMs >= 0 ? '+' : ''}
                {dopplerPlot.cur.rvMs.toFixed(2)} m/s
              </span>
            </div>

            <svg
              data-testid="exoplanet-doppler-chart"
              viewBox={`0 0 ${dopplerPlot.w} ${dopplerPlot.h}`}
              className="w-full h-[64px] rounded-lg bg-slate-950/75 block"
            >
              <line
                x1={0}
                y1={dopplerPlot.h * 0.5}
                x2={dopplerPlot.w}
                y2={dopplerPlot.h * 0.5}
                stroke="rgba(148,163,184,0.28)"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <polyline
                fill="none"
                stroke="#a78bfa"
                strokeWidth="2"
                points={dopplerPlot.points}
              />
              <circle
                cx={dopplerPlot.curX}
                cy={dopplerPlot.curY}
                r="4"
                fill={dopplerPlot.cur.rvMs >= 0 ? '#fb7185' : '#38bdf8'}
                stroke="#ffffff"
                strokeWidth="1.2"
              />
            </svg>

            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono text-slate-300">
              <span>
                Hα (656.28 nm):{' '}
                <strong className="text-rose-300">{formatDeltaPm(shift.hAlphaDeltaNm)}</strong>
              </span>
              <span>
                Na D (589.00/589.59 nm):{' '}
                <strong className="text-amber-200">{formatDeltaPm(shift.naD1DeltaNm)}</strong>
              </span>
            </div>
          </div>

          {/* Transit Light Curve Plot */}
          <div className="rounded-xl bg-black/45 border border-white/10 p-2.5 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="text-sky-300 font-bold flex items-center space-x-1">
                <Activity className="w-3 h-3" />
                <span>{isVi ? 'ĐƯỜNG CONG ÁNH SÁNG QUÁ CẢNH' : 'TRANSIT LIGHT CURVE'}</span>
              </span>
              <span className="text-emerald-300 font-bold">
                {(transitPlot.cur.flux * 100).toFixed(2)}% F₀
              </span>
            </div>

            <svg
              data-testid="exoplanet-transit-chart"
              viewBox={`0 0 ${transitPlot.w} ${transitPlot.h}`}
              className="w-full h-[64px] rounded-lg bg-slate-950/75 block"
            >
              <line
                x1={0}
                y1={10}
                x2={transitPlot.w}
                y2={10}
                stroke="rgba(148,163,184,0.22)"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <polyline
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.8"
                points={transitPlot.points}
              />
              <circle
                cx={transitPlot.curX}
                cy={transitPlot.curY}
                r="4"
                fill="#34d399"
                stroke="#ffffff"
                strokeWidth="1.2"
              />
            </svg>

            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono text-slate-300">
              <span>
                {activeSystemId === 'j1407_system'
                  ? isVi
                    ? '37 vành · Khe trăng 0,4 AU'
                    : '37 rings · 0.4 AU moon gap'
                  : isVi
                  ? `Cực tiểu ${(transitPlot.minFlux * 100).toFixed(2)}% F₀`
                  : `Min flux ${(transitPlot.minFlux * 100).toFixed(2)}% F₀`}
              </span>
              <span>
                {spec.hostStar.spinPeriodMs
                  ? `${spec.hostStar.spinPeriodMs.toFixed(2)} ms`
                  : spec.tidallyLocked && spec.daysideTempK
                  ? `${spec.daysideTempK} K`
                  : `${spec.planets.length} ${isVi ? 'hành tinh' : spec.planets.length === 1 ? 'planet' : 'planets'}`}
              </span>
            </div>
          </div>
        </div>

        {/* Planet Strip & Science Note */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] bg-white/5 border border-white/10 rounded-xl px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5 font-mono">
            {spec.planets.map((p) => (
              <span
                key={p.id}
                className={`px-2 py-0.5 rounded-md border text-[10px] ${
                  p.inHabitableZone
                    ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                    : 'bg-slate-900/60 border-white/10 text-slate-200'
                }`}
              >
                {p.name} · {p.orbitalPeriodDays}d · {p.semiMajorAxisAu} AU
              </span>
            ))}
          </div>
          <div className="text-[11px] text-slate-300 flex items-start space-x-1.5 max-w-md">
            <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0 mt-0.5" />
            <span>{isVi ? spec.scienceNotes.vi : spec.scienceNotes.en}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExoplanetSystemsHUD;
