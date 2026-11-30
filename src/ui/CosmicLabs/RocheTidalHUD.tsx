import React from 'react';
import { Orbit, X } from 'lucide-react';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { evaluateRocheTidal } from '@/simulation/cosmic/CompactMergerJetPhysics';
import { useAppStore } from '@/stores/useAppStore';
import { useTranslation } from '@/i18n';

export const RocheTidalHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const activeLab = useAppStore((s) => s.activeCosmicLab);
  const rhoPrimary = useAppStore((s) => s.rochePrimaryDensity);
  const rhoSat = useAppStore((s) => s.rocheSatDensity);
  const orbitRadii = useAppStore((s) => s.rocheOrbitRadii);

  const setRhoPrimary = useAppStore((s) => s.setRochePrimaryDensity);
  const setRhoSat = useAppStore((s) => s.setRocheSatDensity);
  const setOrbitRadii = useAppStore((s) => s.setRocheOrbitRadii);

  if (activeLab !== 'roche_tidal_rings') return null;

  const roche = evaluateRocheTidal(rhoPrimary, rhoSat, orbitRadii);

  const statusLabelVi: Record<typeof roche.status, string> = {
    'Intact Moon': 'Vệ tinh nguyên vẹn',
    'Tidal Deformation': 'Biến dạng thủy triều mạnh',
    'Catastrophic Ring Disruption': 'Xé toạc thành vành đai mảnh vỡ!',
  };

  return (
    <aside
      data-testid="cosmic-lab-hud-roche"
      className="fixed right-3 sm:right-5 top-20 z-30 w-[calc(100vw-1.5rem)] sm:w-96 max-h-[calc(100vh-11rem)] overflow-y-auto rounded-2xl border border-rose-400/35 bg-slate-950/90 p-4 text-slate-100 shadow-2xl backdrop-blur-xl"
    >
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300">
            <Orbit className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              {isVi ? 'Giới Hạn Roche & Vành Đai Hành Tinh' : 'Roche Limit & Planetary Ring Formation'}
            </h2>
            <p className="text-[11px] text-rose-300/90">
              {isVi ? statusLabelVi[roche.status] : roche.status}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => ModeOrchestrator.getInstance().exitCosmicLab()}
          aria-label={isVi ? 'Thoát phòng thí nghiệm Roche' : 'Exit Roche Lab'}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
          <div className="text-[10px] uppercase text-slate-400">{isVi ? 'Bán kính Roche lỏng' : 'Fluid Roche Limit'}</div>
          <div className="mt-0.5 font-mono text-base font-bold text-rose-300">{roche.rocheLimitRadii} R_p</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
          <div className="text-[10px] uppercase text-slate-400">{isVi ? 'Hệ số d / d_Roche' : 'Stability d / d_Roche'}</div>
          <div className="mt-0.5 font-mono text-base font-bold text-white">{roche.disruptionRatio}×</div>
        </div>
      </div>

      <div className="mt-3 space-y-3 text-xs">
        <div>
          <div className="mb-1 flex justify-between">
            <span>{isVi ? 'Khoảng cách quỹ đạo (R_p)' : 'Moon Orbital Distance (R_p)'}</span>
            <span className="font-mono text-cyan-300">{orbitRadii.toFixed(2)} R_p</span>
          </div>
          <input
            type="range"
            min={1.25}
            max={4.0}
            step={0.05}
            value={orbitRadii}
            onChange={(e) => setOrbitRadii(parseFloat(e.target.value))}
            className="w-full accent-rose-400"
          />
        </div>

        <div>
          <div className="mb-1 flex justify-between">
            <span>{isVi ? 'Mật độ hành tinh chủ' : 'Primary Density ρ_p'}</span>
            <span className="font-mono text-amber-300">{rhoPrimary} kg/m³</span>
          </div>
          <input
            type="range"
            min={550}
            max={5500}
            step={50}
            value={rhoPrimary}
            onChange={(e) => setRhoPrimary(parseFloat(e.target.value))}
            className="w-full accent-amber-400"
          />
        </div>

        <div>
          <div className="mb-1 flex justify-between">
            <span>{isVi ? 'Mật độ vệ tinh băng/đá' : 'Satellite Density ρ_s'}</span>
            <span className="font-mono text-sky-300">{rhoSat} kg/m³</span>
          </div>
          <input
            type="range"
            min={450}
            max={3800}
            step={50}
            value={rhoSat}
            onChange={(e) => setRhoSat(parseFloat(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>
      </div>
    </aside>
  );
};
