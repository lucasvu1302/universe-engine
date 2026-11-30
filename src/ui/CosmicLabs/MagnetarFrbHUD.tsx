import React, { useEffect, useRef } from 'react';
import { Radio, X, Zap } from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { computeFrbArrivalDelayMs, evaluateMagnetarFrb } from '@/simulation/cosmic/MagnetarFrbPhysics';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useTranslation } from '@/i18n';

export const MagnetarFrbHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const activeLab = useAppStore((s) => s.activeCosmicLab);
  const logB = useAppStore((s) => s.magnetarLogB);
  const twistDeg = useAppStore((s) => s.magnetarTwistDeg);
  const dm = useAppStore((s) => s.magnetarDM);
  const quakeNonce = useAppStore((s) => s.magnetarQuakeNonce);

  const setLogB = useAppStore((s) => s.setMagnetarLogB);
  const setTwistDeg = useAppStore((s) => s.setMagnetarTwistDeg);
  const setDM = useAppStore((s) => s.setMagnetarDM);
  const triggerQuake = useAppStore((s) => s.triggerMagnetarQuake);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (activeLab !== 'magnetar_frb') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
    ctx.fillRect(0, 0, w, h);

    const maxDelay = computeFrbArrivalDelayMs(300, 2500);
    // Draw f^-2 dispersion waterfall curve from 1600 MHz (top) down to 300 MHz (bottom)
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#ec4899';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const freq = 1600 - frac * (1600 - 300);
      const delay = computeFrbArrivalDelayMs(freq, dm);
      const x = 14 + (delay / maxDelay) * (w - 28);
      const y = 8 + frac * (h - 16);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.fillText('1.6 GHz', 6, 13);
    ctx.fillText('0.3 GHz', 6, h - 5);
  }, [activeLab, dm, quakeNonce]);

  if (activeLab !== 'magnetar_frb') return null;

  const st = evaluateMagnetarFrb(logB, twistDeg, dm);
  const audio = AudioManager.getInstance();

  return (
    <div
      data-testid="magnetar-frb-hud"
      className="fixed inset-0 pointer-events-none z-40 flex flex-col justify-between p-3 sm:p-5 select-none"
    >
      <div className="flex items-start justify-between gap-2 w-full">
        <div className="pointer-events-auto glass-panel-glow rounded-2xl border border-cyan-400/35 px-3.5 py-2.5 max-w-lg min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 flex items-center space-x-1.5">
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span>{isVi ? 'VẬT LÝ SAO TỪ & CHỚP SÓNG VÔ TUYẾN' : 'EXTREME ASTROPHYSICS · MAGNETAR & FRB'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-0.5">
            <h2 className="text-xs sm:text-sm font-bold text-white">
              {isVi ? 'Sao Từ Siêu Trường & Phổ Tán Sắc FRB' : 'Magnetar Starquake & FRB Dispersion'}
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-200 font-bold">
              {st.schwingerRatio.toFixed(1)}× B_QED
            </span>
          </div>
        </div>

        <button
          type="button"
          data-testid="exit-magnetar-btn"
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
        className="pointer-events-auto w-full max-w-3xl mx-auto glass-panel-glow rounded-2xl border border-cyan-400/25 p-3 sm:p-4 space-y-3 shadow-2xl max-h-[44dvh] sm:max-h-none overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400">{isVi ? 'TỪ TRƯỜNG B' : 'MAGNETIC FIELD'}</div>
            <div className="font-bold text-cyan-300">10^{st.log10B.toFixed(2)} G</div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400">{isVi ? 'ĐỘ TRỄ TÁN SẮC' : 'SWEEP DELAY'}</div>
            <div className="font-bold text-fuchsia-300">{(st.sweepDelayMs / 1000).toFixed(2)} s</div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400">{isVi ? 'CÔNG SUẤT ALFVÉN' : 'ALFVÉN POWER'}</div>
            <div className="font-bold text-amber-300">{st.alfvenLuminosityErgS.toExponential(1)} erg/s</div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400">{isVi ? 'NĂNG LƯỢNG CHỚP' : 'FRB ENERGY'}</div>
            <div className="font-bold text-emerald-300">{st.burstEnergyErg.toExponential(1)} erg</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[10.5px] font-mono">
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>log₁₀(B)</span>
                <span className="text-cyan-300">{st.log10B.toFixed(2)} G</span>
              </div>
              <input
                type="range"
                data-testid="magnetar-b-slider"
                min={13.5}
                max={15.3}
                step={0.05}
                value={logB}
                onChange={(e) => setLogB(parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>{isVi ? 'Góc Xoắn Vỏ' : 'Crust Twist'}</span>
                <span className="text-rose-300">{Math.round(st.twistDeg)}°</span>
              </div>
              <input
                type="range"
                data-testid="magnetar-twist-slider"
                min={0}
                max={90}
                step={1}
                value={twistDeg}
                onChange={(e) => setTwistDeg(parseFloat(e.target.value))}
                className="w-full accent-rose-400 cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>DM (pc/cm³)</span>
                <span className="text-fuchsia-300">{Math.round(st.dispersionMeasure)}</span>
              </div>
              <input
                type="range"
                data-testid="magnetar-dm-slider"
                min={50}
                max={2500}
                step={25}
                value={dm}
                onChange={(e) => setDM(parseFloat(e.target.value))}
                className="w-full accent-fuchsia-400 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <canvas
              ref={canvasRef}
              width={180}
              height={58}
              className="rounded-xl border border-white/15 shrink-0 hidden sm:block"
            />
            <button
              type="button"
              data-testid="trigger-magnetar-quake-btn"
              onClick={() => {
                triggerQuake();
                audio.playFrbSweep(dm);
              }}
              className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-fuchsia-600 to-cyan-600 hover:from-fuchsia-500 hover:to-cyan-500 text-white text-xs font-bold flex items-center justify-center space-x-1.5 shadow-lg shadow-fuchsia-500/20 cursor-pointer"
            >
              <Zap className="w-4 h-4 shrink-0" />
              <span>{isVi ? 'Kích Nổ Động Vỏ FRB' : 'Trigger Starquake FRB'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
