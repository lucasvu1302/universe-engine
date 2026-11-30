import React from 'react';
import { Columns2, Eye, Layers, ScanSearch, Sparkles, X } from 'lucide-react';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { AudioManager } from '@/engine/audio/AudioManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useTranslation } from '@/i18n';
import { SPECTRAL_BANDS, type SpectralBand } from '@/simulation/cosmic/SpectralBandsPhysics';
import { type SpectralCompareMode, useAppStore } from '@/stores/useAppStore';

const COMPARE_MODES: ReadonlyArray<{ id: SpectralCompareMode; labelVi: string; labelEn: string }> = [
  { id: 'single', labelVi: 'Đơn dải', labelEn: 'Single' },
  { id: 'split', labelVi: 'Chia rèm', labelEn: 'Split Curtain' },
  { id: 'loupe', labelVi: 'Kính lúp', labelEn: 'Magnifier Loupe' },
];

export const MultiSpectralHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const scienceMode = useAppStore((s) => s.scienceMode);
  const spectralBand = useAppStore((s) => s.spectralBand);
  const secondaryBand = useAppStore((s) => s.secondarySpectralBand);
  const compareMode = useAppStore((s) => s.spectralCompareMode);
  const targetId = useAppStore((s) => s.targetId);

  const setSpectralBand = useAppStore((s) => s.setSpectralBand);
  const setSecondaryBand = useAppStore((s) => s.setSecondarySpectralBand);
  const setCompareMode = useAppStore((s) => s.setSpectralCompareMode);

  if (!scienceMode) return null;

  const activeMeta = SPECTRAL_BANDS.find((b) => b.id === spectralBand) ?? SPECTRAL_BANDS[0];
  const secondaryMeta = SPECTRAL_BANDS.find((b) => b.id === secondaryBand) ?? SPECTRAL_BANDS[3];
  const selectedBody = targetId ? CELESTIAL_BODIES[targetId] : null;

  return (
    <aside
      data-testid="multi-spectral-hud"
      aria-label={isVi ? 'Đài Quan Sát Đa Phổ EM' : 'Multi-Spectral EM Observatory'}
      className="fixed right-3 sm:right-4 top-20 z-30 w-[348px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-8.5rem)] overflow-y-auto glass-panel rounded-2xl border border-indigo-400/30 bg-slate-950/88 p-3.5 text-slate-100 shadow-2xl space-y-3 pointer-events-auto"
    >
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-400/35 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-indigo-200">
            <Sparkles className="w-3 h-3" />
            {isVi ? 'Đa Phổ Điện Từ EM' : 'EM Multi-Spectral'}
          </span>
          <h2 className="mt-1 text-sm font-bold text-white leading-snug">
            {isVi ? activeMeta.nameVi : activeMeta.nameEn}
          </h2>
          <p className="text-[11px] font-mono text-cyan-300">
            {activeMeta.wavelengthLabel} · {activeMeta.observatoryRef}
          </p>
        </div>
        <button
          type="button"
          data-testid="exit-science-mode-btn"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            ModeOrchestrator.getInstance().toggleScienceMode(false);
          }}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          title={isVi ? 'Thoát Đa Phổ' : 'Exit Multi-Spectral'}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Compact Pinned Target Card so Target context stays visible inside scienceMode */}
      {selectedBody && (
        <div
          data-testid="spectral-target-mini-card"
          className="rounded-xl border border-cyan-400/25 bg-cyan-950/35 px-2.5 py-2 flex items-center justify-between text-[11px]"
        >
          <div>
            <div className="text-[9px] font-mono uppercase text-cyan-300">
              {isVi ? 'Mục tiêu đang khóa' : 'Locked Target'}
            </div>
            <div className="font-bold text-white">{isVi ? selectedBody.name : selectedBody.displayName}</div>
          </div>
          <div className="text-right font-mono text-[10px] text-slate-300">
            <div>{selectedBody.meanTemperatureC}°C</div>
            <div>{selectedBody.orbitalDistanceAU} AU</div>
          </div>
        </div>
      )}

      {/* Comparator Mode Switcher */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Columns2 className="w-3.5 h-3.5 text-cyan-400" />
          {isVi ? 'Chế độ so sánh phổ' : 'Spectral Comparator Mode'}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {COMPARE_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              data-testid={`spectral-mode-${m.id}`}
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                setCompareMode(m.id);
              }}
              className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1 transition ${
                compareMode === m.id
                  ? 'border-cyan-400/60 bg-cyan-500/25 text-cyan-100'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {m.id === 'single' && <Eye className="w-3 h-3" />}
              {m.id === 'split' && <Layers className="w-3 h-3" />}
              {m.id === 'loupe' && <ScanSearch className="w-3 h-3" />}
              <span>{isVi ? m.labelVi : m.labelEn}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Primary Band Selector */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
          {isVi ? 'Dải phổ chính (Nền / Trái)' : 'Primary Band (Base / Left)'}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {SPECTRAL_BANDS.map((band, idx) => {
            const active = band.id === spectralBand;
            return (
              <button
                key={band.id}
                type="button"
                data-testid={`spectral-band-${band.id}`}
                onClick={() => {
                  setSpectralBand(band.id as SpectralBand);
                  AudioManager.getInstance().playSpectralShift(idx);
                }}
                className={`rounded-xl border px-2.5 py-2 text-left transition ${
                  active
                    ? 'border-cyan-400/65 bg-cyan-500/20 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <div className="text-[11px] font-semibold leading-tight">{isVi ? band.nameVi : band.nameEn}</div>
                <div className="text-[10px] font-mono text-slate-400 mt-0.5">{band.wavelengthLabel}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Secondary Band Selector when split or loupe is active */}
      {compareMode !== 'single' && (
        <div className="space-y-1.5 border-t border-white/10 pt-2.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300">
            {isVi
              ? compareMode === 'split'
                ? 'Dải phổ thứ hai (Bên phải rèm)'
                : 'Dải phổ thứ hai (Bên trong Kính lúp)'
              : compareMode === 'split'
              ? 'Secondary Band (Right of Curtain)'
              : 'Secondary Band (Inside Loupe)'}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {SPECTRAL_BANDS.map((band) => {
              const active = band.id === secondaryBand;
              return (
                <button
                  key={band.id}
                  type="button"
                  data-testid={`spectral-secondary-${band.id}`}
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    setSecondaryBand(band.id as SpectralBand);
                  }}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                    active
                      ? 'border-amber-400/70 bg-amber-500/25 text-amber-100'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {band.id.toUpperCase()}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            {isVi ? secondaryMeta.physicsSummaryVi : secondaryMeta.physicsSummaryEn}
          </p>
        </div>
      )}

      <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-[11px] text-slate-300 leading-relaxed">
        {isVi ? activeMeta.physicsSummaryVi : activeMeta.physicsSummaryEn}
      </div>
    </aside>
  );
};
