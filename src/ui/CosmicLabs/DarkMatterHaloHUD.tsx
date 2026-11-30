import React, { useEffect, useRef } from 'react';
import { Disc, X } from 'lucide-react';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { evaluateDarkMatterHalo } from '@/simulation/cosmic/DarkMatterHaloPhysics';
import { useAppStore } from '@/stores/useAppStore';
import { useTranslation } from '@/i18n';

export const DarkMatterHaloHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const activeLab = useAppStore((s) => s.activeCosmicLab);
  const radiusKpc = useAppStore((s) => s.dmRadiusKpc);
  const diskMass = useAppStore((s) => s.dmDiskMass10Solar);
  const haloVirial = useAppStore((s) => s.dmHaloVirial10Solar);
  const concentration = useAppStore((s) => s.dmConcentration);

  const setRadiusKpc = useAppStore((s) => s.setDmRadiusKpc);
  const setDiskMass = useAppStore((s) => s.setDmDiskMass10Solar);
  const setHaloVirial = useAppStore((s) => s.setDmHaloVirial10Solar);
  const setConcentration = useAppStore((s) => s.setDmConcentration);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dm = evaluateDarkMatterHalo(radiusKpc, diskMass, haloVirial, concentration);

  useEffect(() => {
    if (activeLab !== 'dark_matter_halo') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.fillRect(0, 0, w, h);

    const maxKms = 360;
    const toX = (r: number) => 12 + (r / 40) * (w - 24);
    const toY = (v: number) => h - 10 - Math.min(1, v / maxKms) * (h - 20);

    // Baryonic Keplerian decline curve (amber dashed)
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    dm.curveSamples.forEach((s, idx) => {
      const x = toX(s.radiusKpc);
      const y = toY(s.baryonicKms);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    // Total observed flat rotation curve with NFW Dark Halo (cyan solid)
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    dm.curveSamples.forEach((s, idx) => {
      const x = toX(s.radiusKpc);
      const y = toY(s.totalKms);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Vertical probe marker
    const px = toX(radiusKpc);
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px, 6);
    ctx.lineTo(px, h - 6);
    ctx.stroke();
  }, [activeLab, dm, radiusKpc]);

  if (activeLab !== 'dark_matter_halo') return null;

  return (
    <aside
      data-testid="cosmic-lab-hud-dark-matter"
      className="fixed right-3 sm:right-5 top-20 z-30 w-[calc(100vw-1.5rem)] sm:w-96 max-h-[calc(100vh-11rem)] overflow-y-auto rounded-2xl border border-violet-400/35 bg-slate-950/90 p-4 text-slate-100 shadow-2xl backdrop-blur-xl"
    >
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
            <Disc className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              {isVi ? 'Quầng Vật Chất Tối NFW & Đường Cong Quay' : 'Dark Matter Halo & Flat Rotation Curve'}
            </h2>
            <p className="text-[11px] text-violet-300/80">
              {isVi ? 'Hiệu ứng Vera Rubin · Quầng NFW' : 'Vera Rubin Flat Curve · NFW Profile'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => ModeOrchestrator.getInstance().exitCosmicLab()}
          aria-label={isVi ? 'Thoát phòng thí nghiệm Vật chất tối' : 'Exit Dark Matter Lab'}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <canvas
        ref={canvasRef}
        width={336}
        height={108}
        className="mt-3 w-full rounded-xl border border-white/10"
      />
      <div className="mt-1 flex justify-between text-[10px] text-slate-400">
        <span className="text-cyan-300">― {isVi ? 'Thực đo (Có Vật chất tối)' : 'Observed (Total)'}</span>
        <span className="text-amber-300">-- {isVi ? 'Kepler (Chỉ Vật chất thường)' : 'Baryonic Only'}</span>
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center text-xs">
        <div className="rounded-xl border border-white/10 bg-white/5 p-2">
          <div className="text-[10px] text-slate-400">v_obs</div>
          <div className="font-mono font-bold text-cyan-300">{dm.totalKms} km/s</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-2">
          <div className="text-[10px] text-slate-400">v_bary</div>
          <div className="font-mono font-bold text-amber-300">{dm.baryonicKms} km/s</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-2">
          <div className="text-[10px] text-slate-400">{isVi ? 'Tỷ trọng DM' : 'DM Share'}</div>
          <div className="font-mono font-bold text-violet-300">{Math.round(dm.darkHaloFraction * 100)}%</div>
        </div>
      </div>

      <div className="mt-3 space-y-2.5 text-xs">
        <div>
          <div className="mb-1 flex justify-between">
            <span>{isVi ? 'Bán kính đo R' : 'Probe Radius R'}</span>
            <span className="font-mono text-cyan-300">{radiusKpc.toFixed(1)} kpc</span>
          </div>
          <input
            type="range"
            min={2}
            max={40}
            step={1}
            value={radiusKpc}
            onChange={(e) => setRadiusKpc(parseFloat(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>
        <div>
          <div className="mb-1 flex justify-between">
            <span>{isVi ? 'Khối lượng Quầng Tối M_vir' : 'Dark Halo M_vir (×10¹⁰ M☉)'}</span>
            <span className="font-mono text-violet-300">{haloVirial.toFixed(0)}</span>
          </div>
          <input
            type="range"
            min={20}
            max={280}
            step={5}
            value={haloVirial}
            onChange={(e) => setHaloVirial(parseFloat(e.target.value))}
            className="w-full accent-violet-400"
          />
        </div>
        <div>
          <div className="mb-1 flex justify-between">
            <span>{isVi ? 'Khối lượng Đĩa Sao M_disk' : 'Stellar Disk Mass (×10¹⁰ M☉)'}</span>
            <span className="font-mono text-amber-300">{diskMass.toFixed(1)}</span>
          </div>
          <input
            type="range"
            min={1}
            max={16}
            step={0.5}
            value={diskMass}
            onChange={(e) => setDiskMass(parseFloat(e.target.value))}
            className="w-full accent-amber-400"
          />
        </div>
        <div>
          <div className="mb-1 flex justify-between">
            <span>{isVi ? 'Độ tập trung quầng c_NFW' : 'Halo Concentration c_NFW'}</span>
            <span className="font-mono text-slate-200">{concentration}</span>
          </div>
          <input
            type="range"
            min={4}
            max={22}
            step={1}
            value={concentration}
            onChange={(e) => setConcentration(parseFloat(e.target.value))}
            className="w-full accent-slate-300"
          />
        </div>
      </div>
    </aside>
  );
};
