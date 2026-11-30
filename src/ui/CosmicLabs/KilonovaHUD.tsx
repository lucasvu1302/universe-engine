import React from 'react';
import { Flame, X } from 'lucide-react';
import { AudioManager } from '@/engine/audio/AudioManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { evaluateKilonova } from '@/simulation/cosmic/CompactMergerJetPhysics';
import { useAppStore } from '@/stores/useAppStore';
import { useTranslation } from '@/i18n';

export const KilonovaHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const activeLab = useAppStore((s) => s.activeCosmicLab);
  const days = useAppStore((s) => s.kilonovaDays);
  const lanthanide = useAppStore((s) => s.kilonovaLanthanide);
  const ejectaSolar = useAppStore((s) => s.kilonovaEjectaSolar);

  const setDays = useAppStore((s) => s.setKilonovaDays);
  const setLanthanide = useAppStore((s) => s.setKilonovaLanthanide);
  const setEjectaSolar = useAppStore((s) => s.setKilonovaEjectaSolar);

  if (activeLab !== 'kilonova_rprocess') return null;

  const kn = evaluateKilonova(days, lanthanide, ejectaSolar);

  return (
    <aside
      data-testid="cosmic-lab-hud-kilonova"
      className="fixed right-3 sm:right-5 top-20 z-30 w-[calc(100vw-1.5rem)] sm:w-96 max-h-[calc(100vh-11rem)] overflow-y-auto rounded-2xl border border-amber-400/35 bg-slate-950/90 p-4 text-slate-100 shadow-2xl backdrop-blur-xl"
    >
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              {isVi ? 'Kilonova r-Process (GW170817)' : 'Kilonova & r-Process Alchemy'}
            </h2>
            <p className="text-[11px] text-amber-300/80">{kn.peakBand}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => ModeOrchestrator.getInstance().exitCosmicLab()}
          aria-label={isVi ? 'Thoát phòng thí nghiệm Kilonova' : 'Exit Kilonova Lab'}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
          <div className="text-[10px] uppercase text-slate-400">{isVi ? 'Nhiệt độ quang cầu' : 'Photosphere Temp'}</div>
          <div className="mt-0.5 font-mono text-base font-bold text-white">{kn.temperatureK.toLocaleString()} K</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
          <div className="text-[10px] uppercase text-slate-400">{isVi ? 'Độ sáng Bolometric' : 'Bolometric L'}</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-amber-300">
            {kn.bolometricLuminosityErgS.toExponential(2)} erg/s
          </div>
        </div>
        <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 p-2.5">
          <div className="text-[10px] uppercase text-amber-200">{isVi ? 'Vàng (Au) sinh ra' : 'Synthesized Gold'}</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-amber-300">
            {kn.rProcessGoldEarthMasses} M⊕
          </div>
        </div>
        <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/10 p-2.5">
          <div className="text-[10px] uppercase text-cyan-200">{isVi ? 'Bạch kim (Pt) sinh ra' : 'Synthesized Platinum'}</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-cyan-300">
            {kn.rProcessPlatinumEarthMasses} M⊕
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-3 text-xs">
        <div>
          <div className="mb-1 flex justify-between">
            <span>{isVi ? 'Thời gian sau hợp nhất' : 'Days Post-Merger'}</span>
            <span className="font-mono text-cyan-300">{days.toFixed(1)} d</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={12}
            step={0.1}
            value={days}
            onChange={(e) => setDays(parseFloat(e.target.value))}
            className="w-full accent-amber-400"
          />
        </div>

        <div>
          <div className="mb-1 flex justify-between">
            <span>{isVi ? 'Tỷ lệ Lanthanide (độ đục quang)' : 'Lanthanide Opacity Fraction'}</span>
            <span className="font-mono text-rose-300">{Math.round(lanthanide * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.05}
            max={1.0}
            step={0.05}
            value={lanthanide}
            onChange={(e) => setLanthanide(parseFloat(e.target.value))}
            className="w-full accent-rose-400"
          />
        </div>

        <div>
          <div className="mb-1 flex justify-between">
            <span>{isVi ? 'Khối lượng phóng thích' : 'Neutron Ejecta Mass'}</span>
            <span className="font-mono text-amber-300">{ejectaSolar.toFixed(3)} M☉</span>
          </div>
          <input
            type="range"
            min={0.01}
            max={0.12}
            step={0.005}
            value={ejectaSolar}
            onChange={(e) => setEjectaSolar(parseFloat(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setDays(0.2);
            AudioManager.getInstance().playKilonovaChirp();
          }}
          className="w-full rounded-xl bg-amber-500/20 px-3 py-2 font-medium text-amber-200 ring-1 ring-amber-400/40 hover:bg-amber-500/30"
        >
          {isVi ? 'Phát lại tín hiệu Chirp & Chớp sGRB' : 'Replay Merger Chirp & sGRB Flash'}
        </button>
      </div>
    </aside>
  );
};
