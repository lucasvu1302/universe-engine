import React from 'react';
import { Orbit, Eye, EyeOff, X } from 'lucide-react';
import { LagrangeSubMode, useAppStore } from '@/stores/useAppStore';
import { evaluateLagrangeSystem, ROUTH_CRITICAL_MU } from '@/simulation/cosmic/LagrangeKirkwoodPhysics';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useTranslation } from '@/i18n';

const MU_PRESETS: Array<{ label: string; mu: number }> = [
  { label: 'Sun–Earth', mu: 0.00003 },
  { label: 'Sun–Jupiter', mu: 0.00095 },
  { label: 'Earth–Moon', mu: 0.01215 },
  { label: 'Chaos (>0.0385)', mu: 0.048 },
];

const SUB_MODES: Array<{ id: LagrangeSubMode; vi: string; en: string }> = [
  { id: 'trojan_tadpole', vi: 'Trojan L4/L5', en: 'Trojan L4/L5' },
  { id: 'halo_l2', vi: 'Halo JWST L2', en: 'JWST L2 Halo' },
  { id: 'horseshoe_swap', vi: 'Quỹ Đạo Móng Ngựa', en: 'Horseshoe Swap' },
];

export const LagrangeTrojanHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const activeLab = useAppStore((s) => s.activeCosmicLab);
  const mu = useAppStore((s) => s.lagrangeMu);
  const subMode = useAppStore((s) => s.lagrangeSubMode);
  const showPotential = useAppStore((s) => s.lagrangeShowPotential);

  const setMu = useAppStore((s) => s.setLagrangeMu);
  const setSubMode = useAppStore((s) => s.setLagrangeSubMode);
  const setShowPotential = useAppStore((s) => s.setLagrangeShowPotential);

  if (activeLab !== 'lagrange_trojans') return null;

  const sys = evaluateLagrangeSystem(mu);
  const audio = AudioManager.getInstance();

  return (
    <div
      data-testid="lagrange-trojan-hud"
      className="fixed inset-0 pointer-events-none z-40 flex flex-col justify-between p-3 sm:p-5 select-none"
    >
      <div className="flex items-start justify-between gap-2 w-full">
        <div className="pointer-events-auto glass-panel-glow rounded-2xl border border-emerald-400/35 px-3.5 py-2.5 max-w-lg min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 flex items-center space-x-1.5">
            <Orbit className="w-3.5 h-3.5 shrink-0" />
            <span>{isVi ? 'BÀI TOÁN 3 VẬT THỂ HẠN CHẾ' : 'RESTRICTED 3-BODY DYNAMICS'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-0.5">
            <h2 className="text-xs sm:text-sm font-bold text-white">
              {isVi ? 'Điểm Lagrange L1–L5 & Thiên Thạch Trojan' : 'Lagrange Points L1–L5 & Trojans'}
            </h2>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded-full border font-bold ${
                sys.trojanStable
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-rose-500/25 border-rose-400/60 text-rose-200'
              }`}
            >
              {sys.trojanStable
                ? isVi
                  ? 'ROUTH: ỔN ĐỊNH'
                  : 'ROUTH: STABLE'
                : isVi
                ? 'ROUTH: HỖN LOẠN'
                : 'ROUTH: CHAOTIC'}
            </span>
          </div>
        </div>

        <button
          type="button"
          data-testid="exit-lagrange-btn"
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
        className="pointer-events-auto w-full max-w-3xl mx-auto glass-panel-glow rounded-2xl border border-emerald-400/25 p-3 sm:p-4 space-y-2.5 shadow-2xl max-h-[44dvh] sm:max-h-none overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {SUB_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                data-testid={`lagrange-mode-${m.id}`}
                onClick={() => {
                  audio.playUIClick();
                  setSubMode(m.id);
                }}
                className={`px-2.5 py-1 rounded-xl border text-[11px] font-semibold cursor-pointer ${
                  subMode === m.id
                    ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                {isVi ? m.vi : m.en}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              audio.playUIClick();
              setShowPotential(!showPotential);
            }}
            className="px-2.5 py-1 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-[11px] text-sky-200 font-semibold flex items-center space-x-1.5 cursor-pointer"
          >
            {showPotential ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{isVi ? 'Lưới Thế Roche' : 'Roche Potential'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400">L1 (x/R)</div>
            <div className="font-bold text-amber-300">{sys.l1.x.toFixed(4)}</div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400">L2 (x/R)</div>
            <div className="font-bold text-amber-300">{sys.l2.x.toFixed(4)}</div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400">L3 (x/R)</div>
            <div className="font-bold text-amber-300">{sys.l3.x.toFixed(4)}</div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400">μ vs μ_crit</div>
            <div className="font-bold text-cyan-300">
              {sys.mu.toFixed(4)} / {ROUTH_CRITICAL_MU.toFixed(4)}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="flex-1">
            <div className="flex justify-between text-[10px] font-mono text-slate-300 mb-1">
              <span>{isVi ? 'TỶ SỐ KHỐI LƯỢNG μ = m₂/(m₁+m₂)' : 'MASS RATIO μ = m₂/(m₁+m₂)'}</span>
              <span className="text-emerald-300 font-bold">{sys.mu.toFixed(5)}</span>
            </div>
            <input
              type="range"
              data-testid="lagrange-mu-slider"
              min={0.0001}
              max={0.08}
              step={0.0005}
              value={mu}
              onChange={(e) => setMu(parseFloat(e.target.value))}
              className="w-full accent-emerald-400 cursor-pointer"
            />
          </div>
          <div className="flex flex-wrap gap-1 shrink-0">
            {MU_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  audio.playUIClick();
                  setMu(p.mu);
                }}
                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-mono text-slate-200 cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
