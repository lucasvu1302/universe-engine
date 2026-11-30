import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  Flame,
  Navigation,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AudioManager } from '@/engine/audio/AudioManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useTranslation } from '@/i18n';
import {
  EDL_SCENARIO_IDS,
  EDL_SCENARIOS,
  edlChannel,
  getEdlTargetSurface,
  type EdlControlMode,
  type EdlHudSnapshot,
  type EdlPhaseId,
  type EdlScenarioId,
  type EdlSurfaceTarget,
} from '@/simulation/cosmic/EdlDescentPhysics';
import { useAppStore } from '@/stores/useAppStore';

export interface EdlDescentHUDProps {
  scenarioId?: EdlScenarioId;
  onSelectScenario?: (scenarioId: EdlScenarioId) => void;
  onEnterSurface?: (surface: EdlSurfaceTarget) => void;
  onExit?: () => void;
}

const PHASE_LABELS: Record<EdlPhaseId, { en: string; vi: string }> = {
  entry_interface: { en: 'Entry Interface', vi: 'Xuyên Khí Quyển' },
  powered_descent: { en: 'Powered Descent', vi: 'Hạ Cánh Động Cơ' },
  supersonic_chute: { en: 'Supersonic Chute', vi: 'Dù Siêu Thanh' },
  trn_divert: { en: 'TRN Hazard Divert', vi: 'Radar TRN Né Đá' },
  skycrane_bridle: { en: 'Skycrane 20m Bridle', vi: 'Cẩu Skycrane 20m' },
  flyaway: { en: 'Skycrane Flyaway', vi: 'Tách Dây & Bay Thoát' },
  drogue_chute: { en: 'Drogue Stabilizer', vi: 'Dù Ổn Định' },
  main_chute: { en: 'Main Chute Descent', vi: 'Dù Chính Hạ Độ Cao' },
  touchdown: { en: 'Touchdown', vi: 'Chạm Đất' },
  crashed: { en: 'Impact Failure', vi: 'Va Chạm Thất Bại' },
};

export const EdlDescentHUD: React.FC<EdlDescentHUDProps> = ({
  scenarioId: propScenarioId,
  onSelectScenario,
  onEnterSurface,
  onExit,
}) => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const storeScenarioId = useAppStore(
    (s) => (s as unknown as { edlMissionId?: EdlScenarioId }).edlMissionId
  );
  const setStoreScenarioId = useAppStore(
    (s) => (s as unknown as { setEdlMissionId?: (id: EdlScenarioId) => void }).setEdlMissionId
  );

  const [snap, setSnap] = useState<EdlHudSnapshot>(() => edlChannel.getSnapshot());

  useEffect(() => {
    const unsub = edlChannel.subscribeSnapshot(setSnap);
    setSnap(edlChannel.getSnapshot());
    return unsub;
  }, []);

  useEffect(() => {
    const extId = propScenarioId ?? storeScenarioId;
    if (extId && extId !== snap.scenarioId) {
      edlChannel.dispatchCommand({ type: 'set_scenario', scenarioId: extId });
    }
  }, [propScenarioId, storeScenarioId, snap.scenarioId]);

  const activeMeta = EDL_SCENARIOS[snap.scenarioId];
  const targetSurface = getEdlTargetSurface(snap.scenarioId);
  const phaseLabel = PHASE_LABELS[snap.phase] ?? PHASE_LABELS.powered_descent;

  const handleScenarioChange = (id: EdlScenarioId) => {
    AudioManager.getInstance().playUIClick();
    edlChannel.dispatchCommand({ type: 'set_scenario', scenarioId: id });
    onSelectScenario?.(id);
    if (typeof setStoreScenarioId === 'function') {
      setStoreScenarioId(id);
    }
  };

  const handleModeChange = (mode: EdlControlMode) => {
    AudioManager.getInstance().playUIClick();
    edlChannel.dispatchCommand({ type: 'set_mode', mode });
  };

  const handleEnterSurface = () => {
    if (snap.outcome !== 'landed_safe') return;
    AudioManager.getInstance().playUIClick();
    if (onEnterSurface) {
      onEnterSurface(targetSurface);
    } else {
      ModeOrchestrator.getInstance().enterSurface(targetSurface);
    }
  };

  const handleExit = () => {
    AudioManager.getInstance().playUIClick();
    if (onExit) {
      onExit();
    } else {
      ModeOrchestrator.getInstance().exitCosmicLab();
    }
  };

  const setTouchAxis = (x: number, y: number) => {
    edlChannel.touchMove.x = x;
    edlChannel.touchMove.y = y;
  };

  return (
    <aside
      data-testid="edl-hud"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-x-2.5 bottom-2.5 sm:inset-x-auto sm:right-4 sm:top-16 sm:bottom-auto z-40 sm:w-[384px] max-h-[46dvh] sm:max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar rounded-2xl border border-amber-400/35 bg-slate-950/92 p-3 sm:p-4 text-slate-100 shadow-2xl backdrop-blur-xl pointer-events-auto space-y-2.5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
            <Navigation className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-semibold text-white truncate">
              {isVi ? activeMeta.titleVi : activeMeta.titleEn}
            </h2>
            <p className="text-[10px] font-mono text-amber-300/85 truncate">
              {isVi ? activeMeta.summaryVi : activeMeta.summaryEn}
            </p>
          </div>
        </div>
        <button
          type="button"
          data-testid="edl-exit-btn"
          onClick={handleExit}
          aria-label={isVi ? 'Thoát phòng thí nghiệm đổ bộ' : 'Exit EDL Lab'}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scenario Tabs */}
      <div className="grid grid-cols-3 gap-1.5">
        {EDL_SCENARIO_IDS.map((id) => {
          const meta = EDL_SCENARIOS[id];
          const active = id === snap.scenarioId;
          return (
            <button
              key={id}
              type="button"
              data-testid={`edl-scenario-${id}`}
              onClick={() => handleScenarioChange(id)}
              className={`rounded-xl border px-2 py-1.5 text-center transition cursor-pointer ${
                active
                  ? 'border-amber-400/75 bg-amber-500/20 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <div className="text-[11px] font-semibold truncate">
                {isVi ? meta.bodyNameVi : meta.bodyNameEn}
              </div>
              <div className="text-[9px] font-mono text-amber-300/80">
                g={meta.gravityMs2}
              </div>
            </button>
          );
        })}
      </div>

      {/* Outcome & Phase Banner */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          <Compass className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
          <span data-testid="edl-telemetry-phase" className="font-mono text-[11px] text-cyan-200 truncate">
            {isVi ? phaseLabel.vi : phaseLabel.en}
          </span>
        </div>
        <span
          data-testid="edl-outcome-badge"
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide shrink-0 ${
            snap.outcome === 'landed_safe'
              ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
              : snap.outcome === 'crash_failed'
                ? 'bg-rose-500/25 text-rose-200 border border-rose-400/50'
                : 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
          }`}
        >
          {snap.outcome === 'landed_safe' && <ShieldCheck className="h-3 w-3" />}
          {snap.outcome === 'crash_failed' && <ShieldAlert className="h-3 w-3" />}
          {snap.outcome === 'landed_safe'
            ? isVi
              ? 'Hạ cánh an toàn'
              : 'Landed Safe'
            : snap.outcome === 'crash_failed'
              ? isVi
                ? 'Va chạm thất bại'
                : 'Crash Failed'
              : isVi
                ? 'Đang đổ bộ'
                : 'Descending'}
        </span>
      </div>

      {/* Telemetry Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
        <div className="rounded-xl border border-white/10 bg-white/5 p-2">
          <div className="text-[9px] uppercase text-slate-400">{isVi ? 'Độ cao' : 'Altitude'}</div>
          <div data-testid="edl-telemetry-alt" className="font-mono font-bold text-white">
            {snap.altM >= 1000 ? `${(snap.altM / 1000).toFixed(1)} km` : `${snap.altM.toFixed(1)} m`}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-2">
          <div className="text-[9px] uppercase text-slate-400">{isVi ? 'Tốc độ dọc' : 'Vert Vy'}</div>
          <div data-testid="edl-telemetry-vy" className="font-mono font-bold text-amber-300">
            {snap.vyMs.toFixed(1)} m/s
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-2">
          <div className="text-[9px] uppercase text-slate-400">{isVi ? 'Tốc độ ngang' : 'Lat Vx'}</div>
          <div data-testid="edl-telemetry-vx" className="font-mono font-bold text-cyan-300">
            {snap.lateralSpeedMs.toFixed(1)} m/s
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-2">
          <div className="text-[9px] uppercase text-slate-400">{isVi ? 'Nhiên liệu' : 'Fuel'}</div>
          <div data-testid="edl-telemetry-fuel" className="font-mono font-bold text-emerald-300">
            {activeMeta.hasEngine ? `${snap.fuelKg.toFixed(0)} kg` : isVi ? 'Dù' : 'Chute'}
          </div>
        </div>
      </div>

      {/* Autopilot vs Manual Control Toggle + Reset */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          data-testid="edl-mode-autopilot"
          onClick={() => handleModeChange('autopilot')}
          className={`flex-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
            snap.controlMode === 'autopilot'
              ? 'border-cyan-400/75 bg-cyan-500/20 text-cyan-100'
              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
          }`}
        >
          {isVi ? 'Tự lái (LQR/PD)' : 'Autopilot'}
        </button>
        <button
          type="button"
          data-testid="edl-mode-manual"
          onClick={() => handleModeChange('manual')}
          className={`flex-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
            snap.controlMode === 'manual'
              ? 'border-amber-400/75 bg-amber-500/20 text-amber-100'
              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
          }`}
        >
          {isVi ? 'Thủ công' : 'Manual'}
        </button>
        <button
          type="button"
          data-testid="edl-reset-btn"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            edlChannel.dispatchCommand({ type: 'reset' });
          }}
          aria-label={isVi ? 'Đặt lại đổ bộ' : 'Reset EDL'}
          className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/15 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Throttle Slider (10..100%) + Lateral Hazard Divert Controls */}
      <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 space-y-2 text-xs">
        <div>
          <div className="mb-1 flex justify-between text-[11px]">
            <span className="flex items-center gap-1 text-slate-300">
              <Flame className="h-3.5 w-3.5 text-amber-400" />
              {isVi ? 'Tay ga động cơ (10–100%)' : 'Engine Throttle (10–100%)'}
            </span>
            <span className="font-mono font-bold text-amber-300">
              {Math.round(snap.throttlePct)}%
            </span>
          </div>
          <input
            type="range"
            data-testid="edl-throttle-slider"
            min={10}
            max={100}
            step={1}
            value={Math.round(snap.throttlePct)}
            disabled={snap.controlMode !== 'manual' || !activeMeta.hasEngine}
            onChange={(e) =>
              edlChannel.dispatchCommand({
                type: 'set_throttle',
                throttlePct: Number(e.target.value),
              })
            }
            className="w-full accent-amber-400 cursor-pointer disabled:opacity-50"
          />
        </div>

        {/* Lateral RCS D-Pad + LZ Hazard Redesignation + Desktop Keyboard Guide */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="grid grid-cols-3 gap-1 w-28 shrink-0">
            <div />
            <button
              type="button"
              aria-label="RCS Forward"
              onPointerDown={() => setTouchAxis(0, -1)}
              onPointerUp={() => setTouchAxis(0, 0)}
              onPointerLeave={() => setTouchAxis(0, 0)}
              onClick={() => edlChannel.dispatchCommand({ type: 'nudge_lz', dx: 0, dz: -4 })}
              className="flex items-center justify-center rounded-lg border border-white/15 bg-slate-900 p-1.5 hover:bg-white/15 cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <div />
            <button
              type="button"
              aria-label="RCS Left"
              onPointerDown={() => setTouchAxis(-1, 0)}
              onPointerUp={() => setTouchAxis(0, 0)}
              onPointerLeave={() => setTouchAxis(0, 0)}
              onClick={() => edlChannel.dispatchCommand({ type: 'nudge_lz', dx: -4, dz: 0 })}
              className="flex items-center justify-center rounded-lg border border-white/15 bg-slate-900 p-1.5 hover:bg-white/15 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="RCS Burst"
              onClick={() => edlChannel.dispatchCommand({ type: 'rcs_burst' })}
              className="flex items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-500/20 p-1 text-[9px] font-bold text-cyan-200 hover:bg-cyan-500/35 cursor-pointer"
            >
              RCS
            </button>
            <button
              type="button"
              aria-label="RCS Right"
              onPointerDown={() => setTouchAxis(1, 0)}
              onPointerUp={() => setTouchAxis(0, 0)}
              onPointerLeave={() => setTouchAxis(0, 0)}
              onClick={() => edlChannel.dispatchCommand({ type: 'nudge_lz', dx: 4, dz: 0 })}
              className="flex items-center justify-center rounded-lg border border-white/15 bg-slate-900 p-1.5 hover:bg-white/15 cursor-pointer"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <div />
            <button
              type="button"
              aria-label="RCS Back"
              onPointerDown={() => setTouchAxis(0, 1)}
              onPointerUp={() => setTouchAxis(0, 0)}
              onPointerLeave={() => setTouchAxis(0, 0)}
              onClick={() => edlChannel.dispatchCommand({ type: 'nudge_lz', dx: 0, dz: 4 })}
              className="flex items-center justify-center rounded-lg border border-white/15 bg-slate-900 p-1.5 hover:bg-white/15 cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <div />
          </div>

          <div className="flex-1 text-[10px] leading-snug text-slate-300 space-y-1">
            <div>
              {isVi
                ? 'WASD / Phím mũi tên / Chạm: dời điểm đáp né hố đá. Space: xung RCS.'
                : 'WASD / Arrows / Touch: lateral hazard divert. Space: RCS burst.'}
            </div>
            <div className="font-mono text-cyan-300/90">
              {isVi ? 'Bãi đáp LZ:' : 'Target LZ:'} ({snap.targetLzXM.toFixed(0)},{' '}
              {snap.targetLzZM.toFixed(0)} m)
            </div>
          </div>
        </div>
      </div>

      {/* Post-Touchdown 1-Click Surface Handoff CTA (only on landed_safe) */}
      {snap.outcome === 'landed_safe' && (
        <button
          type="button"
          data-testid="edl-enter-surface-btn"
          onClick={handleEnterSurface}
          className="w-full rounded-xl border border-emerald-400/70 bg-emerald-500/25 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/35 transition cursor-pointer"
        >
          {isVi
            ? `Khám phá bề mặt ${activeMeta.bodyNameVi} ngay →`
            : `Enter ${activeMeta.bodyNameEn} Surface →`}
        </button>
      )}
    </aside>
  );
};
