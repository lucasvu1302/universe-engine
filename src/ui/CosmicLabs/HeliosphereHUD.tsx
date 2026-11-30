import React, { useEffect, useRef } from 'react';
import { Compass, X } from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { evaluateHeliosphereCrossing } from '@/simulation/cosmic/HeliospherePhysics';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useTranslation } from '@/i18n';

export const HeliosphereHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const activeLab = useAppStore((s) => s.activeCosmicLab);
  const probeAU = useAppStore((s) => s.heliosphereProbeAU);
  const pressure = useAppStore((s) => s.heliosphereSolarWindPressure);
  const ismB = useAppStore((s) => s.heliosphereInterstellarB);

  const setProbeAU = useAppStore((s) => s.setHeliosphereProbeAU);
  const setPressure = useAppStore((s) => s.setHeliosphereSolarWindPressure);
  const setIsmB = useAppStore((s) => s.setHeliosphereInterstellarB);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (activeLab !== 'heliosphere_voyager') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
    ctx.fillRect(0, 0, w, h);

    const st = evaluateHeliosphereCrossing(probeAU, pressure, ismB);
    const toX = (au: number) => 8 + ((au - 10) / 165) * (w - 16);

    // Draw Termination Shock & Heliopause boundary lines
    const tsX = toX(st.terminationShockAU);
    const hpX = toX(st.heliopauseAU);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(tsX, 4);
    ctx.lineTo(tsX, h - 4);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)';
    ctx.beginPath();
    ctx.moveTo(hpX, 4);
    ctx.lineTo(hpX, h - 4);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw Solar Wind Speed (cyan) & GCR Cosmic Ray Flux (rose) curves
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let au = 10; au <= 175; au += 3) {
      const sample = evaluateHeliosphereCrossing(au, pressure, ismB);
      const x = toX(au);
      const y = h - 6 - (sample.solarWindSpeedKms / 620) * (h - 14);
      if (au === 10) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let au = 10; au <= 175; au += 3) {
      const sample = evaluateHeliosphereCrossing(au, pressure, ismB);
      const x = toX(au);
      const y = h - 6 - sample.gcrFluxNorm * (h - 14);
      if (au === 10) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Live Voyager marker
    const vx = toX(probeAU);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(vx, h * 0.5, 4, 0, Math.PI * 2);
    ctx.fill();
  }, [activeLab, probeAU, pressure, ismB]);

  if (activeLab !== 'heliosphere_voyager') return null;

  const st = evaluateHeliosphereCrossing(probeAU, pressure, ismB);
  const audio = AudioManager.getInstance();

  const regionLabel =
    st.region === 'SUPERSONIC_SOLAR_WIND'
      ? isVi
        ? 'GIÓ MẶT TRỜI SIÊU THANH'
        : 'SUPERSONIC SOLAR WIND'
      : st.region === 'HELIOSHEATH'
      ? isVi
        ? 'VÙNG ĐỆM HELIOSHEATH'
        : 'HELIOSHEATH'
      : isVi
      ? 'KHÔNG GIAN LIÊN SAO'
      : 'INTERSTELLAR SPACE';

  return (
    <div
      data-testid="heliosphere-hud"
      className="fixed inset-0 pointer-events-none z-40 flex flex-col justify-between p-3 sm:p-5 select-none"
    >
      <div className="flex items-start justify-between gap-2 w-full">
        <div className="pointer-events-auto glass-panel-glow rounded-2xl border border-emerald-400/35 px-3.5 py-2.5 max-w-lg min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 flex items-center space-x-1.5">
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span>{isVi ? 'BIÊN GIỚI HỆ MẶT TRỜI · 10–175 AU' : 'OUTER HELIOSPHERE · 10–175 AU'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-0.5">
            <h2 className="text-xs sm:text-sm font-bold text-white">
              {isVi ? 'Nhật Quyển, Nhật Mãn & Hải Trình Voyager' : 'Heliosphere, Heliopause & Voyager'}
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-cyan-400/50 bg-cyan-500/20 text-cyan-200 font-bold">
              {regionLabel}
            </span>
          </div>
        </div>

        <button
          type="button"
          data-testid="exit-heliosphere-btn"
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
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400">TERMINATION / HELIOPAUSE</div>
            <div className="font-bold text-emerald-300">
              {st.terminationShockAU} / {st.heliopauseAU} AU
            </div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400">{isVi ? 'GIÓ MẶT TRỜI' : 'SOLAR WIND'}</div>
            <div className="font-bold text-sky-300">{st.solarWindSpeedKms} km/s</div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400">{isVi ? 'TIA VŨ TRỤ GCR' : 'COSMIC RAYS (GCR)'}</div>
            <div className="font-bold text-rose-300">{Math.round(st.gcrFluxNorm * 100)}%</div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5 flex items-center justify-center">
            <canvas ref={canvasRef} width={156} height={36} className="rounded w-full h-9" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[10.5px] font-mono">
          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span>{isVi ? 'Vị Trí Voyager' : 'Voyager Dist'}</span>
              <span className="text-amber-300 font-bold">{st.probeAU.toFixed(0)} AU</span>
            </div>
            <input
              type="range"
              data-testid="heliosphere-probe-slider"
              min={10}
              max={175}
              step={1}
              value={probeAU}
              onChange={(e) => setProbeAU(parseFloat(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>
          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span>{isVi ? 'Áp Suất Gió Mặt Trời' : 'Solar Wind P'}</span>
              <span className="text-sky-300">{pressure.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.0}
              step={0.05}
              value={pressure}
              onChange={(e) => setPressure(parseFloat(e.target.value))}
              className="w-full accent-sky-400 cursor-pointer"
            />
          </div>
          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span>{isVi ? 'Từ Trường Liên Sao' : 'ISM B-Field'}</span>
              <span className="text-rose-300">{ismB.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={2.0}
              step={0.05}
              value={ismB}
              onChange={(e) => setIsmB(parseFloat(e.target.value))}
              className="w-full accent-rose-400 cursor-pointer"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { label: isVi ? 'Cú Sốc Dừng' : 'Term. Shock', au: st.terminationShockAU },
            { label: isVi ? 'Nhật Mãn' : 'Heliopause', au: st.heliopauseAU },
            { label: 'Voyager 1 (165 AU)', au: 165 },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              onClick={() => {
                audio.playUIClick();
                setProbeAU(b.au);
              }}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-mono text-slate-200 cursor-pointer"
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
