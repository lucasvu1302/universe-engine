import React, { useMemo } from 'react';
import { Compass, Orbit, Sparkles, X } from 'lucide-react';
import { CONSTELLATION_SPECS } from '@/data/starCatalog';
import { AudioManager } from '@/engine/audio/AudioManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useTranslation } from '@/i18n';
import { computeConstellation3DPositions } from '@/simulation/cosmic/StellarParallaxPhysics';
import { useAppStore } from '@/stores/useAppStore';

export const StellarParallaxHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const constellationId = useAppStore((s) => s.parallaxConstellationId);
  const offsetPc = useAppStore((s) => s.parallaxOffsetPc);
  const annualMotion = useAppStore((s) => s.parallaxAnnualMotion);
  const depthMode = useAppStore((s) => s.parallaxDepthMode);

  const setConstellationId = useAppStore((s) => s.setParallaxConstellationId);
  const setOffsetPc = useAppStore((s) => s.setParallaxOffsetPc);
  const setAnnualMotion = useAppStore((s) => s.setParallaxAnnualMotion);
  const setDepthMode = useAppStore((s) => s.setParallaxDepthMode);

  const layout = useMemo(
    () => computeConstellation3DPositions(constellationId, offsetPc, 0, depthMode),
    [constellationId, offsetPc, depthMode]
  );

  const sortedByDist = useMemo(
    () => [...layout.stars].sort((a, b) => a.distancePc - b.distancePc),
    [layout.stars]
  );

  const nearest = sortedByDist[0];
  const farthest = sortedByDist[sortedByDist.length - 1];

  return (
    <aside
      data-testid="stellar-parallax-hud"
      aria-label={isVi ? 'Thị sai 3D Chòm Sao Hipparcos' : '3D Hipparcos Star Parallax HUD'}
      className="fixed right-3 sm:right-4 top-20 z-30 w-[352px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-8.5rem)] overflow-y-auto glass-panel rounded-2xl border border-indigo-400/35 bg-slate-950/88 p-3.5 text-slate-100 shadow-2xl space-y-3 pointer-events-auto"
    >
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-400/35 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-indigo-200">
            <Compass className="w-3 h-3" />
            {isVi ? 'Hipparcos · Thị sai 3D' : 'Hipparcos · 3D Parallax'}
          </span>
          <h2 className="mt-1 text-sm font-bold text-white leading-snug">
            {isVi ? layout.labelVi : layout.labelEn}
          </h2>
        </div>
        <button
          type="button"
          data-testid="exit-cosmic-lab-btn"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            ModeOrchestrator.getInstance().exitCosmicLab();
          }}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          title={isVi ? 'Thoát phòng thí nghiệm' : 'Exit Lab'}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Constellation Selector */}
      <div className="space-y-1">
        <label htmlFor="parallax-constellation-select" className="text-[10px] font-mono uppercase text-slate-400">
          {isVi ? 'Chọn chòm sao IAU (8 chòm)' : 'Select IAU Constellation (8)'}
        </label>
        <select
          id="parallax-constellation-select"
          data-testid="parallax-constellation-select"
          value={constellationId}
          onChange={(e) => {
            AudioManager.getInstance().playUIClick();
            setConstellationId(e.target.value);
          }}
          className="w-full rounded-xl border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white outline-none focus:border-indigo-400"
        >
          {CONSTELLATION_SPECS.map((c) => (
            <option key={c.id} value={c.id}>
              {isVi ? c.labelVi : c.labelEn}
            </option>
          ))}
        </select>
      </div>

      {/* Observer Lateral Displacement Slider (0..250 pc) */}
      <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300 font-medium">
            {isVi ? 'Dịch chuyển quan sát khỏi Mặt Trời' : 'Observer Lateral Shift'}
          </span>
          <span data-testid="parallax-offset-readout" className="font-mono font-bold text-cyan-300">
            {offsetPc} pc ({Math.round(offsetPc * 3.26156)} ly)
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={250}
          step={1}
          value={offsetPc}
          data-testid="parallax-offset-slider"
          onChange={(e) => setOffsetPc(Number(e.target.value))}
          className="w-full accent-indigo-400 cursor-pointer"
        />
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            data-testid="parallax-annual-btn"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              setAnnualMotion(!annualMotion);
            }}
            className={`flex-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
              annualMotion
                ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {isVi ? 'Thị sai năm (2 AU)' : 'Annual 2 AU Drift'}
          </button>
          <button
            type="button"
            data-testid="parallax-depth-btn"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              setDepthMode(depthMode === 'sqrt' ? 'true' : 'sqrt');
            }}
            className="flex-1 rounded-lg border border-indigo-400/40 bg-indigo-500/15 px-2 py-1 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-500/25 transition"
          >
            {depthMode === 'sqrt'
              ? isVi
                ? 'Tỉ lệ Căn bậc 2'
                : 'Sqrt Depth'
              : isVi
              ? 'Tỉ lệ Tuyến tính'
              : 'True Linear pc'}
          </button>
        </div>
      </div>

      {/* Hipparcos Parallax Metrics */}
      <div
        data-testid="parallax-stats-card"
        className="rounded-xl border border-indigo-500/25 bg-indigo-950/35 p-2.5 space-y-1.5 text-[11px]"
      >
        <div className="flex items-center justify-between text-slate-300">
          <span className="inline-flex items-center gap-1">
            <Orbit className="w-3.5 h-3.5 text-cyan-400" />
            {isVi ? 'Dải chiều sâu thực (pc)' : 'True Depth Span (pc)'}
          </span>
          <span className="font-mono font-bold text-white">
            {layout.minDistPc} – {layout.maxDistPc} pc
          </span>
        </div>
        {nearest && (
          <div className="flex items-center justify-between text-slate-300">
            <span>{isVi ? 'Ngôi sao gần nhất' : 'Nearest Star'}</span>
            <span className="font-mono text-emerald-300">
              {nearest.distancePc} pc · p = {nearest.parallaxMas} mas
            </span>
          </div>
        )}
        {farthest && (
          <div className="flex items-center justify-between text-slate-300">
            <span>{isVi ? 'Ngôi sao xa nhất' : 'Farthest Star'}</span>
            <span className="font-mono text-amber-300">
              {farthest.distancePc} pc · p = {farthest.parallaxMas} mas
            </span>
          </div>
        )}
      </div>

      <p className="text-[11px] leading-relaxed text-slate-300 flex items-start gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-indigo-300 shrink-0 mt-0.5" />
        <span>
          {isVi
            ? 'Khi rời Mặt Trời sang phương vuông góc (tới 250 pc), các ngôi sao tiền cảnh trượt nhanh qua bầu trời trong khi sao nền xa giữ nguyên vị trí, phá vỡ hoàn toàn hình dạng chòm sao 2D.'
            : 'Departing Sol laterally up to 250 pc reveals true radial depth: foreground stars sweep rapidly across background stars, breaking the illusory 2D constellation figure.'}
        </span>
      </p>
    </aside>
  );
};
