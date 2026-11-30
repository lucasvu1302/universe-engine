import React, { useEffect, useState } from 'react';
import { Camera, Pause, Play, Radio, RotateCcw, Satellite, Sparkles, X } from 'lucide-react';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { AudioManager } from '@/engine/audio/AudioManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { useTranslation } from '@/i18n';
import {
  DSN_ANTENNA_70M_GAIN_DBI,
  DSN_FREQ_GHZ,
  DSN_SPACECRAFT_EIRP_DBM,
  SPEED_OF_LIGHT_AU_PER_SEC,
  evaluateDsnLinkBudget,
  evaluateLightPulse,
} from '@/simulation/cosmic/LightSpeedDsnPhysics';
import { useAppStore } from '@/stores/useAppStore';

const DSN_TARGETS = ['earth', 'mars', 'jupiter', 'saturn', 'neptune', 'dwarf_pluto'] as const;
const WARP_OPTIONS: ReadonlyArray<1 | 60 | 600> = [1, 60, 600];

export const LightSpeedDsnHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const open = useAppStore((s) => s.lightSpeedDsnOpen);
  const originId = useAppStore((s) => s.dsnOriginId);
  const targetId = useAppStore((s) => s.dsnTargetId);
  const pulsePlaying = useAppStore((s) => s.dsnPulsePlaying);
  const pulseWarp = useAppStore((s) => s.dsnPulseWarp);
  const photonCamActive = useAppStore((s) => s.dsnPhotonCamActive);
  const resetNonce = useAppStore((s) => s.dsnPulseResetNonce);

  const setOriginId = useAppStore((s) => s.setDsnOriginId);
  const setTargetId = useAppStore((s) => s.setDsnTargetId);
  const setPulsePlaying = useAppStore((s) => s.setDsnPulsePlaying);
  const setPulseWarp = useAppStore((s) => s.setDsnPulseWarp);
  const setPhotonCamActive = useAppStore((s) => s.setDsnPhotonCamActive);
  const triggerPulseReset = useAppStore((s) => s.triggerDsnPulseReset);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [spinTick, setSpinTick] = useState(0);

  useEffect(() => {
    setElapsedSec(0);
  }, [resetNonce, originId, targetId]);

  useEffect(() => {
    if (!open) return;
    const targetAU = CELESTIAL_BODIES[targetId]?.orbitalDistanceAU ?? 1.524;
    const originAU = originId === 'earth' ? 1.0 : 0.0;
    const baselineAU = Math.max(0.05, Math.abs(targetAU - originAU));
    const maxWaveAU = Math.max(45, baselineAU * 1.6);
    let lastMs = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.25, Math.max(0, (now - lastMs) / 1000));
      lastMs = now;
      if (pulsePlaying) {
        setElapsedSec((prev) => {
          const next = prev + dt * pulseWarp;
          return next * SPEED_OF_LIGHT_AU_PER_SEC > maxWaveAU ? 0 : next;
        });
      }
      setSpinTick(SimulationClock.getInstance().simulationTime);
    }, 100);
    return () => window.clearInterval(timer);
  }, [open, pulsePlaying, pulseWarp, originId, targetId]);

  if (!open) return null;

  const targetBody = CELESTIAL_BODIES[targetId] ?? CELESTIAL_BODIES.mars;
  const originAU = originId === 'earth' ? 1.0 : 0.0;
  const targetAU = targetBody?.orbitalDistanceAU ?? 1.524;
  const baselineAU = Math.max(0.05, Math.abs(targetAU - originAU));

  const pulse = evaluateLightPulse(elapsedSec, baselineAU);
  const targetLon = ((targetBody?.initialPhase ?? 0) + spinTick * (targetBody?.orbitalSpeed ?? 0.5) * 0.1) % (Math.PI * 2);
  const earthSpin = (spinTick * 0.85) % (Math.PI * 2);
  const dsnBudget = evaluateDsnLinkBudget(Math.max(0.1, Math.abs(targetAU - 1.0)), targetLon, earthSpin);

  const labelForBody = (id: string) => {
    const b = CELESTIAL_BODIES[id];
    if (!b) return id;
    return isVi ? b.name : b.displayName || b.name;
  };

  return (
    <aside
      data-testid="lightspeed-dsn-hud"
      aria-label={isVi ? 'Bảng điều khiển Sóng Ánh Sáng 1c & DSN' : '1c Light-Speed Wavefront & DSN HUD'}
      className="fixed right-3 sm:right-4 top-20 z-30 w-[348px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-8.5rem)] overflow-y-auto glass-panel rounded-2xl border border-cyan-400/30 bg-slate-950/88 p-3.5 text-slate-100 shadow-2xl space-y-3 pointer-events-auto"
    >
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-cyan-300">
            <Radio className="w-3 h-3" />
            {isVi ? 'Vận tốc ánh sáng 1c · DSN 70m' : 'Speed of Light 1c · DSN 70m'}
          </span>
          <h2 className="mt-1 text-sm font-bold text-white leading-snug">
            {isVi ? 'Sóng Photon 1c & Liên Lạc Vũ Trụ Sâu' : '1c Wavefront & Deep Space Network'}
          </h2>
        </div>
        <button
          type="button"
          data-testid="exit-lightspeed-dsn-btn"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            ModeOrchestrator.getInstance().toggleLightSpeedDsn(false);
          }}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          title={isVi ? 'Đóng' : 'Close'}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Origin & Target */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-white/10 bg-white/5 p-2 space-y-1">
          <p className="text-[10px] font-mono uppercase text-slate-400">
            {isVi ? 'Nguồn phát' : 'Emitter Origin'}
          </p>
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              data-testid="dsn-origin-sun"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                setOriginId('sun');
              }}
              className={`rounded-lg px-2 py-1 text-[11px] font-semibold border transition ${
                originId === 'sun'
                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {isVi ? 'Mặt Trời' : 'Sun'}
            </button>
            <button
              type="button"
              data-testid="dsn-origin-earth"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                setOriginId('earth');
              }}
              className={`rounded-lg px-2 py-1 text-[11px] font-semibold border transition ${
                originId === 'earth'
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {isVi ? 'Trái Đất' : 'Earth'}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/5 p-2 space-y-1">
          <label htmlFor="dsn-target-select" className="block text-[10px] font-mono uppercase text-slate-400">
            {isVi ? 'Mục tiêu thu tín hiệu' : 'Target Receiver'}
          </label>
          <select
            id="dsn-target-select"
            data-testid="dsn-target-select"
            value={targetId}
            onChange={(e) => {
              AudioManager.getInstance().playUIClick();
              setTargetId(e.target.value);
            }}
            className="w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white outline-none focus:border-cyan-400"
          >
            {DSN_TARGETS.map((id) => (
              <option key={id} value={id}>
                {labelForBody(id)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Pulse Controls & Warp */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          data-testid="dsn-pulse-toggle-btn"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            setPulsePlaying(!pulsePlaying);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-100 hover:bg-cyan-500/30 transition"
        >
          {pulsePlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{pulsePlaying ? (isVi ? 'Tạm dừng' : 'Pause') : isVi ? 'Phát xung' : 'Emit'}</span>
        </button>

        <button
          type="button"
          data-testid="dsn-pulse-reset-btn"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            triggerPulseReset();
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/10 transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{isVi ? 'Phát lại' : 'Reset'}</span>
        </button>

        <button
          type="button"
          data-testid="dsn-photon-cam-btn"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            setPhotonCamActive(!photonCamActive);
          }}
          className={`ml-auto inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
            photonCamActive
              ? 'border-amber-400/60 bg-amber-500/25 text-amber-200'
              : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>{isVi ? 'Góc Photon' : 'Photon Cam'}</span>
        </button>
      </div>

      {/* Time Warp */}
      <div className="grid grid-cols-3 gap-1.5">
        {WARP_OPTIONS.map((w) => (
          <button
            key={w}
            type="button"
            data-testid={`dsn-warp-${w}`}
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              setPulseWarp(w);
            }}
            className={`rounded-lg border px-2 py-1 text-[11px] font-mono font-semibold transition ${
              pulseWarp === w
                ? 'border-cyan-400/60 bg-cyan-500/25 text-cyan-200'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {w}x c
          </button>
        ))}
      </div>

      {/* Live 1c Wavefront Readout */}
      <div className="rounded-xl border border-cyan-500/25 bg-cyan-950/35 p-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-300">{isVi ? 'Bán kính xung ánh sáng' : 'Wavefront Radius'}</span>
          <span data-testid="dsn-wave-au" className="font-mono font-bold text-cyan-300">
            {pulse.waveAU.toFixed(3)} AU ({pulse.elapsedSec.toFixed(1)} s)
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-300">{isVi ? 'Độ trễ 1 chiều / 2 chiều' : 'OWLT / RTLT'}</span>
          <span className="font-mono font-semibold text-amber-300">
            {dsnBudget.owltSec.toFixed(1)}s / {dsnBudget.rtltSec.toFixed(1)}s
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-300">{isVi ? 'Trạng thái tới đích' : 'Target Arrival'}</span>
          <span
            className={`font-mono font-semibold ${
              pulse.reachedTarget ? 'text-emerald-300' : 'text-sky-300'
            }`}
          >
            {pulse.reachedTarget
              ? isVi
                ? 'Đã chạm mục tiêu!'
                : 'Photon Arrived!'
              : `${Math.min(100, Math.round((pulse.waveAU / baselineAU) * 100))}%`}
          </span>
        </div>
      </div>

      {/* X-Band Link Budget */}
      <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-cyan-400" />
            {isVi ? 'Ngân sách liên kết X-Band' : 'X-Band Link Budget'} ({DSN_FREQ_GHZ} GHz)
          </span>
          <span>
            EIRP {DSN_SPACECRAFT_EIRP_DBM} / +{DSN_ANTENNA_70M_GAIN_DBI} dBi
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-lg bg-slate-900/75 p-1.5 border border-white/5">
            <div className="text-[9px] text-slate-400 font-mono">FSPL</div>
            <div className="text-xs font-mono font-bold text-rose-300">-{dsnBudget.fsplDb} dB</div>
          </div>
          <div className="rounded-lg bg-slate-900/75 p-1.5 border border-white/5">
            <div className="text-[9px] text-slate-400 font-mono">RX POWER</div>
            <div className="text-xs font-mono font-bold text-amber-300">{dsnBudget.rxPowerDbm} dBm</div>
          </div>
          <div className="rounded-lg bg-slate-900/75 p-1.5 border border-white/5">
            <div className="text-[9px] text-slate-400 font-mono">BITRATE</div>
            <div className="text-xs font-mono font-bold text-emerald-300">
              {dsnBudget.downlinkKbps >= 1000
                ? `${(dsnBudget.downlinkKbps / 1000).toFixed(1)} Mbps`
                : `${dsnBudget.downlinkKbps.toFixed(1)} kbps`}
            </div>
          </div>
        </div>
      </div>

      {/* 3-Station 70m Deep Space Network */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Satellite className="w-3.5 h-3.5 text-cyan-400" />
          {isVi ? '3 Tổ hợp Ăng-ten 70m DSN' : '3-Station 70m DSN Complexes'}
        </div>
        {dsnBudget.stations.map((st) => (
          <div
            key={st.id}
            data-testid={`dsn-station-${st.id}`}
            className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-[11px] transition ${
              st.isPrimaryLock
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100'
                : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            <div>
              <div className="font-semibold flex items-center gap-1.5">
                <span>{isVi ? st.nameVi : st.nameEn}</span>
                {st.isPrimaryLock && (
                  <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 text-[9px] font-mono font-bold text-emerald-300">
                    PRIMARY LOCK
                  </span>
                )}
              </div>
              <div className="text-[10px] font-mono text-slate-400">{st.dishLabel}</div>
            </div>
            <div className="text-right font-mono">
              <div className={st.inLineOfSight ? 'text-cyan-300 font-bold' : 'text-slate-500'}>
                EL {st.elevationDeg > 0 ? `+${st.elevationDeg}` : st.elevationDeg}°
              </div>
              <div className="text-[9px] text-slate-400">
                {st.inLineOfSight ? (isVi ? 'Trong tầm nhìn' : 'In LOS') : isVi ? 'Che khuất' : 'Occulted'}
              </div>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
};
