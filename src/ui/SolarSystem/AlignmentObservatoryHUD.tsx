import React, { useEffect, useState } from 'react';
import { Calendar, Compass, Flame, Play, RotateCcw, Sparkles, X } from 'lucide-react';
import { COMET_KEYS, PLANET_KEYS, getLocalizedBodyData } from '@/data/celestialData';
import { evaluateCometActivity, computeCometWorldPosition } from '@/data/cometCatalog';
import {
  AlignmentScanMode,
  EpochPresetId,
  evaluateLiveAlignment,
  resolveEpochPresetSimTime,
  scanNextAlignment,
  simTimeToAstronomicalDate,
} from '@/engine/ephemeris/AlignmentScanner';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { CameraManager } from '@/engine/camera/CameraManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useAppStore } from '@/stores/useAppStore';
import { useTranslation } from '@/i18n';
import * as THREE from 'three';

const _cometPosScratch = new THREE.Vector3();

const SCAN_BODIES = [...PLANET_KEYS, ...COMET_KEYS] as const;

const EPOCH_PRESETS: Array<{ id: EpochPresetId; vi: string; en: string }> = [
  { id: 'live_now', vi: 'Hôm Nay', en: 'Today' },
  { id: 'j2000', vi: 'J2000', en: 'J2000' },
  { id: 'voyager_1977', vi: 'Voyager 77', en: 'Voyager 77' },
  { id: 'great_conjunction_2020', vi: 'Mộc-Thổ 2020', en: 'Jup-Sat 2020' },
  { id: 'halley_perihelion', vi: 'Cận Nhật Halley', en: 'Halley Perihelion' },
];

const SCAN_MODES: Array<{ id: AlignmentScanMode; vi: string; en: string }> = [
  { id: 'opposition', vi: 'Xung Đối (0°)', en: 'Opposition (0°)' },
  { id: 'conjunction_solar', vi: 'Giao Hội (180°)', en: 'Conjunction (180°)' },
  { id: 'quadrature', vi: 'Vuông Pha (90°)', en: 'Quadrature (90°)' },
  { id: 'perihelion', vi: 'Cận Nhật Sao Chổi', en: 'Comet Perihelion' },
];

export const AlignmentObservatoryHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const open = useAppStore((s) => s.alignmentObservatoryOpen);
  const primaryId = useAppStore((s) => s.alignmentPrimaryId);
  const targetId = useAppStore((s) => s.alignmentTargetId);
  const scanMode = useAppStore((s) => s.alignmentScanMode);
  const isTabHidden = useAppStore((s) => s.isTabHidden);
  const setPrimaryId = useAppStore((s) => s.setAlignmentPrimaryId);
  const setTargetId = useAppStore((s) => s.setAlignmentTargetId);
  const setScanMode = useAppStore((s) => s.setAlignmentScanMode);

  const [simTime, setSimTime] = useState(() => SimulationClock.getInstance().simulationTime);
  const [scanStatus, setScanStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!open || isTabHidden) return;
    setSimTime(SimulationClock.getInstance().simulationTime);
    const timer = setInterval(() => {
      setSimTime(SimulationClock.getInstance().simulationTime);
    }, 150);
    return () => clearInterval(timer);
  }, [open, isTabHidden]);

  if (!open) return null;

  const audio = AudioManager.getInstance();
  const dateInfo = simTimeToAstronomicalDate(simTime);
  const metrics = evaluateLiveAlignment(primaryId, targetId, simTime);
  const isCometTarget = targetId.startsWith('comet_');
  const cometAct = isCometTarget
    ? evaluateCometActivity(computeCometWorldPosition(targetId, simTime, _cometPosScratch).length(), targetId)
    : null;

  const applyEpoch = (preset: EpochPresetId) => {
    audio.playAlignmentLock();
    const t = resolveEpochPresetSimTime(preset, SimulationClock.getInstance().simulationTime);
    SimulationClock.getInstance().simulationTime = t;
    setSimTime(t);
    setScanStatus(null);
    if (preset === 'halley_perihelion') {
      setTargetId('comet_halley');
      setScanMode('perihelion');
      useAppStore.getState().setTargetId('comet_halley');
      CameraManager.getInstance().focusPlanet('comet_halley');
    }
  };

  const handleScanAndWarp = () => {
    const curT = SimulationClock.getInstance().simulationTime;
    const res = scanNextAlignment({
      primaryId,
      targetId,
      mode: scanMode,
      startSimTime: curT,
    });
    if (!res.valid) {
      setScanStatus(isVi ? 'Không tìm thấy cấu hình hợp lệ trong 120 năm.' : 'No matching alignment within 120 yr.');
      return;
    }
    audio.playAlignmentLock();
    SimulationClock.getInstance().simulationTime = res.foundSimTime;
    setSimTime(res.foundSimTime);
    setScanStatus(
      isVi
        ? `Khóa mốc ${res.isoDate} (+${res.deltaDays.toLocaleString('vi-VN')} ngày)`
        : `Locked ${res.isoDate} (+${res.deltaDays.toLocaleString('en-US')} d)`
    );
    if (scanMode === 'perihelion' || isCometTarget) {
      useAppStore.getState().setTargetId(targetId);
      CameraManager.getInstance().focusPlanet(targetId);
    }
  };

  return (
    <aside
      data-testid="alignment-observatory-hud"
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-x-2.5 bottom-2.5 sm:inset-x-auto sm:right-4 sm:top-16 sm:bottom-20 z-40 sm:w-[346px] max-h-[46dvh] sm:max-h-none pointer-events-auto flex flex-col justify-start overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar"
    >
      <div className="glass-panel-glow rounded-2xl border border-amber-400/35 p-3.5 sm:p-4 shadow-2xl space-y-3 text-slate-100">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
          <div className="min-w-0">
            <div className="flex items-center space-x-1.5 text-[10px] font-mono uppercase tracking-wider text-amber-300">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>{isVi ? 'CỖ MÁY THỜI GIAN J2000' : 'J2000 EPHEMERIS TIME-MACHINE'}</span>
            </div>
            <h2 className="text-sm font-bold text-white leading-snug mt-0.5">
              {isVi ? 'Lịch Thiên Văn & Quét Giao Hội' : 'Calendar & Planetary Alignment'}
            </h2>
          </div>
          <button
            type="button"
            data-testid="exit-alignment-btn"
            onClick={() => {
              audio.playUIClick();
              ModeOrchestrator.getInstance().toggleAlignmentObservatory(false);
            }}
            aria-label={isVi ? 'Đóng Lịch Thiên Văn' : 'Close Alignment Scanner'}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Date & Julian Day Readout */}
        <div className="rounded-xl bg-slate-950/65 border border-amber-400/25 px-3 py-2 flex items-center justify-between font-mono">
          <div>
            <div className="text-[9.5px] text-slate-400">{isVi ? 'NGÀY UTC HIỆN TẠI' : 'ACTIVE UTC DATE'}</div>
            <div data-testid="alignment-iso-date" className="text-sm font-bold text-amber-300">
              {dateInfo.isoDate}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[9.5px] text-slate-400">JULIAN DAY</div>
            <div className="text-xs font-semibold text-cyan-300">JD {dateInfo.julianDay.toFixed(1)}</div>
          </div>
        </div>

        {/* Epoch Quick Presets */}
        <div className="flex flex-wrap gap-1">
          {EPOCH_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              data-testid={`epoch-preset-${p.id}`}
              onClick={() => applyEpoch(p.id)}
              className="px-2 py-1 rounded-lg bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/45 text-[10px] font-semibold text-slate-200 hover:text-amber-200 cursor-pointer transition-colors"
            >
              {isVi ? p.vi : p.en}
            </button>
          ))}
        </div>

        {/* Primary & Target Selectors */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-slate-400 block">
              {isVi ? 'MỐC QUAN SÁT' : 'OBSERVER'}
            </span>
            <select
              data-testid="alignment-primary-select"
              value={primaryId}
              onChange={(e) => setPrimaryId(e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg bg-slate-900/90 border border-white/15 text-xs text-white focus:outline-none focus:border-sky-400"
            >
              {PLANET_KEYS.map((id) => (
                <option key={id} value={id}>
                  {getLocalizedBodyData(id).name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-slate-400 block">
              {isVi ? 'MỤC TIÊU QUÉT' : 'TARGET BODY'}
            </span>
            <select
              data-testid="alignment-target-select"
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg bg-slate-900/90 border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
            >
              {SCAN_BODIES.map((id) => (
                <option key={id} value={id}>
                  {getLocalizedBodyData(id).name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Scan Mode Pills */}
        <div className="grid grid-cols-2 gap-1.5">
          {SCAN_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              data-testid={`alignment-mode-${m.id}`}
              onClick={() => {
                audio.playUIClick();
                setScanMode(m.id);
              }}
              className={`px-2 py-1.5 rounded-xl border text-[10.5px] font-semibold transition-all cursor-pointer ${
                scanMode === m.id
                  ? 'bg-sky-500/25 border-sky-400/60 text-sky-200'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              {isVi ? m.vi : m.en}
            </button>
          ))}
        </div>

        {/* Live Telemetry */}
        <div className="grid grid-cols-2 gap-2 font-mono text-xs">
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9.5px] text-slate-400">{isVi ? 'GÓC PHA Δλ' : 'PHASE ANGLE Δλ'}</div>
            <div className="text-sm font-bold text-amber-300">
              {metrics.valid ? `${metrics.phaseAngleDeg.toFixed(1)}°` : '—'}
            </div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9.5px] text-slate-400">{isVi ? 'KHOẢNG CÁCH' : 'SEPARATION'}</div>
            <div className="text-sm font-bold text-cyan-300">
              {metrics.valid ? `${metrics.separationAU.toFixed(2)} AU` : '—'}
            </div>
          </div>
          {cometAct && (
            <div className="col-span-2 rounded-xl bg-cyan-500/10 border border-cyan-400/30 px-2.5 py-1.5 flex items-center justify-between">
              <span className="text-[10px] text-cyan-200 flex items-center space-x-1">
                <Flame className="w-3.5 h-3.5 text-cyan-300" />
                <span>{isVi ? 'Hoạt Động Thăng Hoa Coma' : 'Coma Outgassing Activity'}</span>
              </span>
              <span className="font-bold text-cyan-300">{Math.round(cometAct.activity * 100)}%</span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="scan-alignment-btn"
            onClick={handleScanAndWarp}
            className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500/85 to-sky-500/85 hover:from-amber-500 hover:to-sky-500 text-white text-xs font-bold flex items-center justify-center space-x-1.5 shadow-lg shadow-amber-500/20 cursor-pointer transition-all"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>{isVi ? 'Quét & Tua Tới Sự Kiện' : 'Scan & Warp to Event'}</span>
          </button>
          <button
            type="button"
            onClick={() => applyEpoch('j2000')}
            aria-label={isVi ? 'Đặt lại J2000' : 'Reset to J2000'}
            title={isVi ? 'Đặt lại J2000' : 'Reset to J2000'}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-slate-300 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {scanStatus && (
          <div
            data-testid="alignment-scan-status"
            className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-mono text-emerald-200 flex items-center space-x-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{scanStatus}</span>
          </div>
        )}

        <p className="text-[10.5px] text-slate-400 leading-relaxed flex items-start space-x-1.5">
          <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
          <span>
            {isVi
              ? 'Xung đối (0°) mở cửa sổ phóng Hohmann và cho ảnh quan sát sáng nhất; Cận nhật kéo sao chổi sát Mặt Trời bung đuôi kép cực đại.'
              : 'Opposition (0°) aligns launch windows & peak brightness; Perihelion plunges comets past the Sun to maximize twin tails.'}
          </span>
        </p>
      </div>
    </aside>
  );
};
