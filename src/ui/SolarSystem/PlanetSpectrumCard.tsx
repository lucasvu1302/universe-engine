import React, { useMemo, useState } from 'react';
import { Activity, Layers } from 'lucide-react';
import { useTranslation } from '@/i18n';
import {
  getPlanetarySpectrum,
  sampleSpectrumCurve,
  type SpectralAbsorptionBand,
} from '@/data/planetarySpectraData';

export interface PlanetSpectrumCardProps {
  bodyId: string;
  showEarthOverlay?: boolean;
  language?: 'vi' | 'en';
}

const WAVELENGTH_SAMPLES = [
  0.3, 0.45, 0.59, 0.76, 0.89, 1.2, 1.4, 1.65, 2.0, 2.3, 2.7, 3.3, 4.1, 4.3, 5.0, 6.3, 7.7, 9.6, 10.5, 12.5, 15.0,
];

function buildPolyline(targetId: string): string {
  return WAVELENGTH_SAMPLES.map((w) => {
    const x = 16 + ((Math.log10(w) - Math.log10(0.3)) / (Math.log10(15.0) - Math.log10(0.3))) * 228;
    const y = 104 - sampleSpectrumCurve(targetId, w) * 86;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

export const PlanetSpectrumCard: React.FC<PlanetSpectrumCardProps> = ({
  bodyId,
  showEarthOverlay = true,
  language,
}) => {
  const { language: storeLang } = useTranslation();
  const isVi = (language ?? storeLang) === 'vi';

  const [earthOverlay, setEarthOverlay] = useState<boolean>(showEarthOverlay);
  const [selectedBand, setSelectedBand] = useState<SpectralAbsorptionBand | null>(null);

  const profile = useMemo(() => getPlanetarySpectrum(bodyId), [bodyId]);
  const primaryPoints = useMemo(() => buildPolyline(bodyId), [bodyId]);
  const earthPoints = useMemo(() => buildPolyline('earth'), []);

  return (
    <section
      data-testid="planet-spectrum-card"
      className="w-full max-w-full rounded-2xl border border-violet-400/30 bg-slate-950/90 p-3.5 text-slate-100 shadow-xl space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <Activity className="w-4 h-4 text-violet-400 shrink-0" />
          <h3 className="text-xs sm:text-sm font-bold text-white truncate">
            {isVi
              ? `Phổ Kế Phân Tử (0.3 – 15 µm) · ${profile.nameVi}`
              : `Molecular Spectroscopy (0.3 – 15 µm) · ${profile.nameEn}`}
          </h3>
        </div>
        <button
          type="button"
          data-testid="spectrum-earth-overlay-toggle"
          onClick={() => setEarthOverlay((v) => !v)}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
            earthOverlay
              ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
          }`}
        >
          <Layers className="w-3 h-3" />
          {isVi ? 'Chồng phổ Trái Đất' : 'Earth Overlay'}
        </button>
      </div>

      {/* Spectrum SVG */}
      <div className="rounded-xl bg-slate-900/85 border border-white/10 p-2">
        <svg viewBox="0 0 260 118" className="w-full h-28" role="img" aria-label="0.3 to 15 micron planetary spectrum">
          <line x1="16" y1="14" x2="16" y2="104" stroke="#475569" strokeWidth="1" />
          <line x1="16" y1="104" x2="246" y2="104" stroke="#475569" strokeWidth="1" />
          {earthOverlay && bodyId !== 'earth' && (
            <polyline
              fill="none"
              stroke="#34d399"
              strokeWidth="1.4"
              strokeDasharray="3 3"
              opacity="0.7"
              points={earthPoints}
            />
          )}
          <polyline fill="none" stroke="#c084fc" strokeWidth="2.2" points={primaryPoints} />
          <text x="16" y="114" fill="#94a3b8" fontSize="8">0.3 µm</text>
          <text x="115" y="114" fill="#94a3b8" fontSize="8">2.5 µm</text>
          <text x="220" y="114" fill="#94a3b8" fontSize="8">15 µm</text>
        </svg>
      </div>

      {/* Absorption Band Badges */}
      <div className="flex flex-wrap gap-1.5">
        {profile.bands.map((band, idx) => (
          <button
            key={`${band.species}-${idx}`}
            type="button"
            onClick={() => setSelectedBand(band)}
            className={`px-2 py-0.5 rounded-full border text-[10px] font-mono cursor-pointer transition ${
              selectedBand === band
                ? 'border-violet-400 bg-violet-500/30 text-white'
                : 'border-white/15 bg-white/5 text-violet-200 hover:bg-white/10'
            }`}
          >
            {band.species} @ {band.wavelengthUm}µm
          </button>
        ))}
      </div>

      <p className="text-[11px] text-slate-300">
        {selectedBand
          ? `${selectedBand.species}: ${isVi ? selectedBand.labelVi : selectedBand.labelEn}`
          : isVi
          ? profile.summaryVi
          : profile.summaryEn}
      </p>
    </section>
  );
};
