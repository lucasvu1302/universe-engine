import React from 'react';
import { Radio, X } from 'lucide-react';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { evaluateQuasarJet } from '@/simulation/cosmic/CompactMergerJetPhysics';
import { useAppStore } from '@/stores/useAppStore';
import { useTranslation } from '@/i18n';

export const QuasarJetHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const activeLab = useAppStore((s) => s.activeCosmicLab);
  const betaC = useAppStore((s) => s.quasarBetaC);
  const viewingDeg = useAppStore((s) => s.quasarViewingDeg);
  const massBil = useAppStore((s) => s.quasarMassBil);

  const setBetaC = useAppStore((s) => s.setQuasarBetaC);
  const setViewingDeg = useAppStore((s) => s.setQuasarViewingDeg);
  const setMassBil = useAppStore((s) => s.setQuasarMassBil);

  if (activeLab !== 'quasar_agn_jet') return null;

  const jet = evaluateQuasarJet(betaC, viewingDeg, massBil);

  return (
    <aside
      data-testid="cosmic-lab-hud-quasar"
      className="fixed right-3 sm:right-5 top-20 z-30 w-[calc(100vw-1.5rem)] sm:w-96 max-h-[calc(100vh-11rem)] overflow-y-auto rounded-2xl border border-sky-400/35 bg-slate-950/90 p-4 text-slate-100 shadow-2xl backdrop-blur-xl"
    >
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300">
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              {isVi ? 'Tia Quasar AGN & Khuếch Đại Doppler' : 'Quasar AGN Jet & Doppler Beaming'}
            </h2>
            <p className="text-[11px] text-sky-300/80">
              {isVi ? 'Phân loại:' : 'Class:'} {jet.classification}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => ModeOrchestrator.getInstance().exitCosmicLab()}
          aria-label={isVi ? 'Thoát phòng thí nghiệm Quasar' : 'Exit Quasar Lab'}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
          <div className="text-[10px] uppercase text-slate-400">{isVi ? 'Vận tốc biểu kiến' : 'Apparent β_app'}</div>
          <div className="mt-0.5 font-mono text-base font-bold text-cyan-300">{jet.apparentBetaC} c</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
          <div className="text-[10px] uppercase text-slate-400">{isVi ? 'Hệ số Lorentz γ' : 'Lorentz Factor γ'}</div>
          <div className="mt-0.5 font-mono text-base font-bold text-white">{jet.lorentzGamma}</div>
        </div>
        <div className="col-span-2 rounded-xl border border-sky-400/25 bg-sky-500/10 p-2.5">
          <div className="text-[10px] uppercase text-sky-200">
            {isVi ? 'Tỷ lệ sáng Tia thuận / Tia nghịch' : 'Approaching / Counter-Jet Flux Ratio'}
          </div>
          <div className="mt-0.5 font-mono text-sm font-bold text-white">
            {jet.fluxBoostRatio.toLocaleString()} ×
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-3 text-xs">
        <div>
          <div className="mb-1 flex justify-between">
            <span>{isVi ? 'Vận tốc tia thực (v/c)' : 'Intrinsic Jet Speed (β)'}</span>
            <span className="font-mono text-cyan-300">{betaC.toFixed(3)} c</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={0.996}
            step={0.002}
            value={betaC}
            onChange={(e) => setBetaC(parseFloat(e.target.value))}
            className="w-full accent-sky-400"
          />
        </div>

        <div>
          <div className="mb-1 flex justify-between">
            <span>{isVi ? 'Góc nhìn θ tới Trái Đất' : 'Observer Viewing Angle θ'}</span>
            <span className="font-mono text-amber-300">{viewingDeg.toFixed(1)}°</span>
          </div>
          <input
            type="range"
            min={1}
            max={85}
            step={0.5}
            value={viewingDeg}
            onChange={(e) => setViewingDeg(parseFloat(e.target.value))}
            className="w-full accent-amber-400"
          />
        </div>

        <div>
          <div className="mb-1 flex justify-between">
            <span>{isVi ? 'Khối lượng Hố Đen AGN' : 'SMBH Mass (Billion M☉)'}</span>
            <span className="font-mono text-white">{massBil.toFixed(1)}×10⁹ M☉</span>
          </div>
          <input
            type="range"
            min={0.2}
            max={20}
            step={0.2}
            value={massBil}
            onChange={(e) => setMassBil(parseFloat(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>
      </div>
    </aside>
  );
};
