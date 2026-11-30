import React, { useEffect, useRef } from 'react';
import { AudioWaveform, Pause, Play, Sparkles, VolumeX, X } from 'lucide-react';
import { AudioManager } from '@/engine/audio/AudioManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useTranslation } from '@/i18n';
import {
  DataSonificationSynth,
  SONIFICATION_SOURCES,
  evaluateSonificationStep,
} from '@/simulation/cosmic/DataSonificationEngine';
import { useAppStore } from '@/stores/useAppStore';

export const DataSonificationHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const open = useAppStore((s) => s.sonificationOpen);
  const source = useAppStore((s) => s.sonificationSource);
  const playing = useAppStore((s) => s.sonificationPlaying);
  const phase = useAppStore((s) => s.sonificationPhase);
  const soundEnabled = useAppStore((s) => s.soundEnabled);

  const setSource = useAppStore((s) => s.setSonificationSource);
  const setPlaying = useAppStore((s) => s.setSonificationPlaying);
  const setPhase = useAppStore((s) => s.setSonificationPhase);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const historyRef = useRef<number[][]>([]);

  const stepOutput = evaluateSonificationStep(source, phase);

  // Clean up audio when closed or paused
  useEffect(() => {
    if (!open || !playing) {
      DataSonificationSynth.getInstance().stop();
    }
    return () => {
      DataSonificationSynth.getInstance().stop();
    };
  }, [open, playing]);

  // Reset waterfall history on source change
  useEffect(() => {
    historyRef.current = [];
  }, [source]);

  // Throttled ~12.5 Hz (<= 15 Hz) loop updating phase (when playing), Web Audio synth & waterfall spectrum
  useEffect(() => {
    if (!open) return;

    const renderFrame = () => {
      const state = useAppStore.getState();
      const nextPhase = state.sonificationPlaying
        ? (state.sonificationPhase + 0.015) % 1.0
        : state.sonificationPhase;

      if (state.sonificationPlaying) {
        state.setSonificationPhase(nextPhase);
      }

      const synth = DataSonificationSynth.getInstance();
      const evaluated = state.sonificationPlaying
        ? synth.playStep(state.sonificationSource, nextPhase)
        : evaluateSonificationStep(state.sonificationSource, nextPhase);

      const bins = state.sonificationPlaying
        ? synth.sampleAnalyser32(evaluated.spectralBins32)
        : evaluated.spectralBins32;

      historyRef.current.push(bins);
      if (historyRef.current.length > 48) {
        historyRef.current.shift();
      }

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, 0, w, h);

      // Upper half: scrolling 32-band spectrogram waterfall
      const wfH = Math.floor(h * 0.6);
      const rows = historyRef.current;
      const rowH = Math.max(2, wfH / 48);
      const barW = w / 32;

      rows.forEach((rowBins, rIdx) => {
        const y = wfH - (rows.length - rIdx) * rowH;
        rowBins.forEach((val, bIdx) => {
          const intensity = Math.min(1, Math.max(0, val));
          const r = Math.round(30 + intensity * 220);
          const g = Math.round(70 + intensity * 165);
          const b = Math.round(160 + intensity * 95);
          ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
          ctx.fillRect(bIdx * barW, y, barW + 0.4, rowH + 0.4);
        });
      });

      // Lower half: live 32-bin equalizer bars
      const eqTop = wfH + 6;
      const eqH = h - eqTop - 4;
      bins.forEach((val, bIdx) => {
        const barH = Math.max(2, val * eqH);
        ctx.fillStyle = val > 0.65 ? '#fbbf24' : '#22d3ee';
        ctx.fillRect(bIdx * barW + 1, h - 4 - barH, Math.max(2, barW - 2), barH);
      });
    };

    renderFrame();
    const timer = window.setInterval(renderFrame, 80); // 12.5 Hz (<= 15 Hz)
    return () => window.clearInterval(timer);
  }, [open]);

  if (!open) return null;

  return (
    <aside
      data-testid="sonification-hud"
      aria-label={isVi ? 'Âm Thanh Hóa Dữ Liệu Vũ Trụ' : 'Astronomical Data Sonification Console'}
      className="fixed right-3 sm:right-4 top-20 z-30 w-[352px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-8.5rem)] overflow-y-auto glass-panel rounded-2xl border border-emerald-400/35 bg-slate-950/90 p-3.5 text-slate-100 shadow-2xl space-y-3 pointer-events-auto"
    >
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-emerald-300">
            <AudioWaveform className="w-3 h-3" />
            {isVi ? 'NASA/Chandra Sonification' : 'Data Sonification Console'}
          </span>
          <h2 className="mt-1 text-sm font-bold text-white leading-snug">
            {isVi ? 'Nghe & Quét Phổ Dữ Liệu Thiên Văn' : 'Astrophysical Audio & FFT Spectrum'}
          </h2>
        </div>
        <button
          type="button"
          data-testid="exit-sonification-btn"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            ModeOrchestrator.getInstance().toggleSonification(false);
          }}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 5 Astrophysical Sources */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
          {isVi ? '5 Nguồn Tín Hiệu Vật Lý Thiên Văn' : '5 Astrophysical Signal Sources'}
        </div>
        <div className="space-y-1">
          {SONIFICATION_SOURCES.map((src) => {
            const active = src.id === source;
            return (
              <button
                key={src.id}
                type="button"
                data-testid={`sonify-source-${src.id}`}
                onClick={() => {
                  AudioManager.getInstance().playUIClick();
                  setSource(src.id);
                }}
                className={`w-full rounded-xl border px-2.5 py-1.5 text-left transition flex items-center justify-between text-[11px] ${
                  active
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <span className="font-semibold truncate">{isVi ? src.nameVi : src.nameEn}</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-mono text-emerald-300">
                  {src.tag}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Playback & Phase Scrubber */}
      <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 space-y-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="sonify-play-btn"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              setPlaying(!playing);
            }}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 transition ${
              playing
                ? 'border-amber-400/60 bg-amber-500/25 text-amber-100'
                : 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/35'
            }`}
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? (isVi ? 'Dừng phát' : 'Pause') : isVi ? 'Phát âm thanh' : 'Play Signal'}</span>
          </button>

          <div className="ml-auto text-right font-mono text-[10px]">
            <div className="text-cyan-300 font-bold">{stepOutput.primaryFreqHz.toFixed(0)} Hz</div>
            <div className="text-slate-400">{Math.round(phase * 100)}% scan</div>
          </div>
        </div>

        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={phase}
          data-testid="sonify-phase-slider"
          onChange={(e) => setPhase(Number(e.target.value))}
          className="w-full accent-emerald-400 cursor-pointer"
        />

        {!soundEnabled && (
          <div className="flex items-center gap-1.5 text-[10px] text-amber-300 font-mono">
            <VolumeX className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isVi
                ? 'Đang tắt tiếng chung — Phổ thác nước 32 dải vẫn hoạt động.'
                : 'Global sound muted — 32-band waterfall spectrum stays active.'}
            </span>
          </div>
        )}
      </div>

      {/* 32-Band Waterfall Spectrogram */}
      <div className="rounded-xl border border-white/15 bg-slate-950 p-2 space-y-1.5">
        <canvas
          ref={canvasRef}
          width={300}
          height={138}
          data-testid="sonify-waterfall-canvas"
          className="w-full h-[132px] rounded-lg border border-white/10"
        />
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <Sparkles className="w-3 h-3" />
            {isVi ? stepOutput.labelVi : stepOutput.labelEn}
          </span>
          <span>32-band FFT · {stepOutput.harmonicFreqHz.toFixed(0)} Hz</span>
        </div>
      </div>
    </aside>
  );
};
