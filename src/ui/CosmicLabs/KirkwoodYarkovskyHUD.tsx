import React, { useEffect, useRef } from 'react';
import { Flame, Orbit, X } from 'lucide-react';
import { KirkwoodResonanceId, KirkwoodViewMode, useAppStore } from '@/stores/useAppStore';
import {
  computeKirkwoodBeltDensity,
  evaluateKirkwoodYarkovsky,
  KIRKWOOD_GAPS,
} from '@/simulation/cosmic/LagrangeKirkwoodPhysics';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { CameraManager } from '@/engine/camera/CameraManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useTranslation } from '@/i18n';

const RES_OPTIONS: Array<{ id: KirkwoodResonanceId; label: string }> = [
  { id: 'none', label: '2.70 AU' },
  ...KIRKWOOD_GAPS.map((g) => ({ id: g.id as KirkwoodResonanceId, label: `${g.ratioLabel} (${g.semiMajorAU})` })),
];

export const KirkwoodYarkovskyHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const activeLab = useAppStore((s) => s.activeCosmicLab);
  const viewMode = useAppStore((s) => s.kirkwoodViewMode);
  const resonance = useAppStore((s) => s.kirkwoodResonance);
  const obliquityDeg = useAppStore((s) => s.kirkwoodObliquityDeg);
  const diameterKm = useAppStore((s) => s.kirkwoodDiameterKm);
  const yorpTorque = useAppStore((s) => s.kirkwoodYorpTorque);

  const setViewMode = useAppStore((s) => s.setKirkwoodViewMode);
  const setResonance = useAppStore((s) => s.setKirkwoodResonance);
  const setObliquityDeg = useAppStore((s) => s.setKirkwoodObliquityDeg);
  const setDiameterKm = useAppStore((s) => s.setKirkwoodDiameterKm);
  const setYorpTorque = useAppStore((s) => s.setKirkwoodYorpTorque);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (activeLab !== 'kirkwood_yarkovsky') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.fillRect(0, 0, w, h);

    // Draw Kirkwood asteroid belt density distribution (2.0 -> 3.5 AU)
    const bars = 64;
    for (let i = 0; i < bars; i++) {
      const a = 2.0 + (i / bars) * 1.5;
      const dens = computeKirkwoodBeltDensity(a);
      const bh = Math.max(2, dens * (h - 14));
      const x = (i / bars) * w;
      ctx.fillStyle = dens < 0.28 ? '#f43f5e' : '#38bdf8';
      ctx.fillRect(x, h - bh, Math.max(1.5, w / bars - 1), bh);
    }
  }, [activeLab, resonance]);

  if (activeLab !== 'kirkwood_yarkovsky') return null;

  const st = evaluateKirkwoodYarkovsky(resonance, obliquityDeg, diameterKm, yorpTorque);
  const audio = AudioManager.getInstance();

  const switchView = (mode: KirkwoodViewMode) => {
    audio.playUIClick();
    setViewMode(mode);
    CameraManager.getInstance().setCosmicLabSubView('kirkwood_yarkovsky', mode);
  };

  return (
    <div
      data-testid="kirkwood-yarkovsky-hud"
      className="fixed inset-0 pointer-events-none z-40 flex flex-col justify-between p-3 sm:p-5 select-none"
    >
      <div className="flex items-start justify-between gap-2 w-full">
        <div className="pointer-events-auto glass-panel-glow rounded-2xl border border-amber-400/35 px-3.5 py-2.5 max-w-lg min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300 flex items-center space-x-1.5">
            <Orbit className="w-3.5 h-3.5 shrink-0" />
            <span>{isVi ? 'CƠ HỌC TIỂU HÀNH TINH & BỨC XẠ NHIỆT' : 'ASTEROID RESONANCE & PHOTON RECOIL'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-0.5">
            <h2 className="text-xs sm:text-sm font-bold text-white">
              {isVi ? 'Khe Kirkwood, Yarkovsky & YORP' : 'Kirkwood Gaps, Yarkovsky & YORP'}
            </h2>
            {st.isSpinBarrierFission && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-orange-400/60 bg-orange-500/25 text-orange-200 font-bold">
                {isVi ? 'PHÂN TÁCH NHỊ PHÂN!' : 'BINARY FISSION!'}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          data-testid="exit-kirkwood-btn"
          onClick={() => {
            audio.playUIClick();
            ModeOrchestrator.getInstance().exitCosmicLab();
          }}
          className="pointer-events-auto flex items-center space-x-1.5 px-3.5 py-2 rounded-xl glass-panel-glow border border-white/15 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
          <span>{isVi ? 'Thoát' : 'Exit'}</span>
        </button>
      </div>

      <div
        onWheel={(e) => e.stopPropagation()}
        className="pointer-events-auto w-full max-w-3xl mx-auto glass-panel-glow rounded-2xl border border-amber-400/25 p-3 sm:p-4 space-y-2.5 shadow-2xl max-h-[44dvh] sm:max-h-none overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              data-testid="kirkwood-view-belt"
              onClick={() => switchView('belt_resonances')}
              className={`px-2.5 py-1 rounded-xl border text-[11px] font-semibold cursor-pointer ${
                viewMode === 'belt_resonances'
                  ? 'bg-sky-500/25 border-sky-400/60 text-sky-200'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              {isVi ? 'Vành Đai Kirkwood' : 'Kirkwood Belt Gaps'}
            </button>
            <button
              type="button"
              data-testid="kirkwood-view-thermal"
              onClick={() => switchView('thermal_asteroid')}
              className={`px-2.5 py-1 rounded-xl border text-[11px] font-semibold cursor-pointer flex items-center space-x-1 ${
                viewMode === 'thermal_asteroid'
                  ? 'bg-orange-500/25 border-orange-400/60 text-orange-200'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{isVi ? 'Cận Cảnh Yarkovsky / YORP' : 'Thermal Yarkovsky / YORP'}</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1">
            {RES_OPTIONS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  audio.playUIClick();
                  setResonance(r.id);
                }}
                className={`px-2 py-1 rounded-lg border text-[10px] font-mono cursor-pointer ${
                  resonance === r.id
                    ? 'bg-rose-500/25 border-rose-400/60 text-rose-200'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400">da/dt YARKOVSKY</div>
            <div className={`font-bold ${st.yarkovskyDriftAUPerMyr >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
              {st.yarkovskyDriftAUPerMyr >= 0 ? '+' : ''}
              {(st.yarkovskyDriftAUPerMyr * 1e4).toFixed(2)}×10⁻⁴ AU/Myr
            </div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400">{isVi ? 'CHU KỲ QUAY YORP' : 'YORP SPIN PERIOD'}</div>
            <div className={`font-bold ${st.isSpinBarrierFission ? 'text-orange-300' : 'text-cyan-300'}`}>
              {st.spinPeriodHours.toFixed(2)} h
            </div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400">{isVi ? 'BƠM LỆCH TÂM e' : 'RESONANCE ECC'}</div>
            <div className="font-bold text-amber-300">{st.eccentricityPump.toFixed(2)}</div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 px-2 py-1.5 flex items-center justify-center">
            <canvas ref={canvasRef} width={144} height={34} className="rounded w-full h-8" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[10.5px] font-mono">
          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span>{isVi ? 'Nghiêng Trục Quay' : 'Spin Obliquity'}</span>
              <span className="text-amber-300">{Math.round(obliquityDeg)}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={180}
              step={2}
              value={obliquityDeg}
              onChange={(e) => setObliquityDeg(parseFloat(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>
          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span>{isVi ? 'Đường Kính' : 'Diameter'}</span>
              <span className="text-sky-300">{diameterKm.toFixed(1)} km</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={10.0}
              step={0.2}
              value={diameterKm}
              onChange={(e) => setDiameterKm(parseFloat(e.target.value))}
              className="w-full accent-sky-400 cursor-pointer"
            />
          </div>
          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span>{isVi ? 'Mô-men YORP' : 'YORP Torque'}</span>
              <span className="text-orange-300">{Math.round(yorpTorque * 100)}%</span>
            </div>
            <input
              type="range"
              data-testid="kirkwood-yorp-slider"
              min={0}
              max={1}
              step={0.02}
              value={yorpTorque}
              onChange={(e) => setYorpTorque(parseFloat(e.target.value))}
              className="w-full accent-orange-400 cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
