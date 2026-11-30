import React, { useEffect, useState } from 'react';
import { MoveHorizontal, ScanSearch } from 'lucide-react';
import { useTranslation } from '@/i18n';
import { SPECTRAL_BANDS } from '@/simulation/cosmic/SpectralBandsPhysics';
import { useAppStore } from '@/stores/useAppStore';

export const MultiSpectralComparatorLayer: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const scienceMode = useAppStore((s) => s.scienceMode);
  const compareMode = useAppStore((s) => s.spectralCompareMode);
  const primaryBand = useAppStore((s) => s.spectralBand);
  const secondaryBand = useAppStore((s) => s.secondarySpectralBand);
  const splitRatio = useAppStore((s) => s.spectralSplitRatio);
  const loupeNorm = useAppStore((s) => s.spectralLoupeNorm);

  const setSplitRatio = useAppStore((s) => s.setSpectralSplitRatio);
  const setLoupeNorm = useAppStore((s) => s.setSpectralLoupeNorm);

  const [draggingSplit, setDraggingSplit] = useState(false);
  const [draggingLoupe, setDraggingLoupe] = useState(false);

  useEffect(() => {
    if (!draggingSplit && !draggingLoupe) return;

    const handleMove = (ev: PointerEvent) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      if (draggingSplit) {
        setSplitRatio(ev.clientX / w);
      } else if (draggingLoupe) {
        setLoupeNorm([ev.clientX / w, ev.clientY / h]);
      }
    };

    const handleUp = () => {
      setDraggingSplit(false);
      setDraggingLoupe(false);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [draggingSplit, draggingLoupe, setSplitRatio, setLoupeNorm]);

  if (!scienceMode || compareMode === 'single') return null;

  const pMeta = SPECTRAL_BANDS.find((b) => b.id === primaryBand) ?? SPECTRAL_BANDS[0];
  const sMeta = SPECTRAL_BANDS.find((b) => b.id === secondaryBand) ?? SPECTRAL_BANDS[3];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {compareMode === 'split' && (
        <div
          role="slider"
          tabIndex={0}
          aria-label={isVi ? 'Thanh kéo chia đôi phổ EM' : 'Multi-Spectral Split Curtain'}
          aria-valuemin={10}
          aria-valuemax={90}
          aria-valuenow={Math.round(splitRatio * 100)}
          data-testid="spectral-split-divider"
          onPointerDown={(e) => {
            e.stopPropagation();
            setDraggingSplit(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setSplitRatio(splitRatio - 0.05);
            if (e.key === 'ArrowRight') setSplitRatio(splitRatio + 0.05);
          }}
          style={{ left: `${splitRatio * 100}%` }}
          className="pointer-events-auto absolute top-0 bottom-0 -translate-x-1/2 w-5 flex items-center justify-center cursor-ew-resize group"
        >
          <div className="h-full w-0.5 bg-cyan-300/80 shadow-[0_0_12px_rgba(34,211,238,0.8)]" />
          <div className="absolute top-1/2 -translate-y-1/2 rounded-full border border-cyan-300 bg-slate-950/90 p-1.5 text-cyan-200 shadow-lg group-hover:scale-110 transition">
            <MoveHorizontal className="w-4 h-4" />
          </div>
          <div className="absolute top-20 right-4 rounded-lg border border-white/15 bg-slate-950/85 px-2 py-0.5 text-[10px] font-mono whitespace-nowrap text-slate-200">
            ◀ {isVi ? pMeta.nameVi : pMeta.nameEn}
          </div>
          <div className="absolute top-20 left-4 rounded-lg border border-cyan-400/35 bg-slate-950/85 px-2 py-0.5 text-[10px] font-mono whitespace-nowrap text-cyan-200">
            {isVi ? sMeta.nameVi : sMeta.nameEn} ▶
          </div>
        </div>
      )}

      {compareMode === 'loupe' && (
        <div
          data-testid="spectral-loupe-reticle"
          onPointerDown={(e) => {
            e.stopPropagation();
            setDraggingLoupe(true);
          }}
          style={{
            left: `${loupeNorm[0] * 100}%`,
            top: `${loupeNorm[1] * 100}%`,
            width: '29vh',
            height: '29vh',
          }}
          className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-300/90 shadow-[0_0_24px_rgba(251,191,36,0.35)] cursor-grab active:cursor-grabbing flex items-end justify-center pb-2"
        >
          <div className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-slate-950/88 px-2 py-0.5 text-[10px] font-mono text-amber-200">
            <ScanSearch className="w-3 h-3" />
            <span>{sMeta.wavelengthLabel}</span>
          </div>
        </div>
      )}
    </div>
  );
};
