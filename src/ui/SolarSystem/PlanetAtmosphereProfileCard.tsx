import React, { useMemo, useState } from 'react';
import { Cloud, Gauge, Thermometer, Wind } from 'lucide-react';
import { useTranslation } from '@/i18n';
import {
  ATMOSPHERE_MILESTONES,
  sampleAtmosphereProfile,
  sampleAtmosphereSeries,
} from '@/data/planetaryAtmosphereData';

export interface PlanetAtmosphereProfileCardProps {
  bodyId: string;
  initialAltitudeKm?: number;
  language?: 'vi' | 'en';
  onAltitudeChange?: (altitudeKm: number) => void;
}

const QUICK_ALTITUDES: ReadonlyArray<{
  id: string;
  altKm: number;
  vi: string;
  en: string;
}> = [
  { id: 'surface', altKm: 0, vi: 'Mặt đất (0 km)', en: 'Surface (0 km)' },
  { id: 'armstrong', altKm: 19.2, vi: 'Armstrong (0.0618 bar)', en: 'Armstrong (0.0618 bar)' },
  { id: 'ozone', altKm: 25, vi: 'Tầng Ozon (25 km)', en: 'Ozone (25 km)' },
  { id: 'venus54', altKm: 54, vi: 'Khí cầu 54 km', en: 'Aerostat 54 km' },
  { id: 'thermo', altKm: 300, vi: 'Tầng nhiệt (300 km)', en: 'Thermosphere (300 km)' },
];

export const PlanetAtmosphereProfileCard: React.FC<PlanetAtmosphereProfileCardProps> = ({
  bodyId,
  initialAltitudeKm = 0,
  language,
  onAltitudeChange,
}) => {
  const { language: storeLang } = useTranslation();
  const activeLang = language ?? storeLang;
  const isVi = activeLang === 'vi';

  const [altitudeKm, setAltitudeKm] = useState<number>(initialAltitudeKm);

  const sample = useMemo(
    () => sampleAtmosphereProfile(bodyId, altitudeKm),
    [bodyId, altitudeKm]
  );

  const series = useMemo(() => sampleAtmosphereSeries(bodyId, 20), [bodyId]);

  const svgPoints = useMemo(() => {
    const temps = series.map((s) => s.tempK);
    const minT = Math.min(...temps);
    const maxT = Math.max(...temps, minT + 10);
    return series
      .map((s) => {
        const x = 18 + ((s.tempK - minT) / (maxT - minT)) * 224;
        const y = 112 - (s.altitudeKm / 600) * 100;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [series]);

  const cursorY = 112 - (sample.altitudeKm / 600) * 100;

  const handleAltitude = (next: number) => {
    setAltitudeKm(next);
    onAltitudeChange?.(next);
  };

  return (
    <section
      data-testid="atmosphere-profile-card"
      className="w-full max-w-full rounded-2xl border border-sky-400/30 bg-slate-950/90 p-3.5 text-slate-100 shadow-xl space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <Cloud className="w-4 h-4 text-sky-400 shrink-0" />
          <h3 className="text-xs sm:text-sm font-bold text-white truncate">
            {isVi
              ? 'Cắt dọc Khí quyển (0 – 600 km)'
              : 'Atmosphere Vertical Profile (0 – 600 km)'}
          </h3>
        </div>
        <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/35 text-sky-200">
          {sample.altitudeKm.toFixed(1)} km
        </span>
      </div>

      {/* Altitude Slider */}
      <div>
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-300 mb-1">
          <span>{isVi ? 'ĐỘ CAO ĐO ĐẠC' : 'ALTITUDE PROBE'}</span>
          <span className="text-amber-300 font-bold">{sample.altitudeKm.toFixed(1)} km / 600 km</span>
        </div>
        <input
          type="range"
          data-testid="atmosphere-altitude-slider"
          min={0}
          max={600}
          step={0.5}
          value={altitudeKm}
          onChange={(e) => handleAltitude(parseFloat(e.target.value))}
          aria-label={isVi ? 'Thanh kéo độ cao khí quyển' : 'Atmosphere altitude slider'}
          className="w-full accent-sky-400 cursor-pointer"
        />
        <div className="flex flex-wrap gap-1.5 mt-2">
          {QUICK_ALTITUDES.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => handleAltitude(q.altKm)}
              className={`px-2 py-1 rounded-lg border text-[10px] font-medium cursor-pointer transition ${
                Math.abs(altitudeKm - q.altKm) < 0.6
                  ? 'border-sky-400/70 bg-sky-500/25 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {isVi ? q.vi : q.en}
            </button>
          ))}
        </div>
      </div>

      {/* Profile Chart SVG */}
      <div className="rounded-xl bg-slate-900/80 border border-white/10 p-2">
        <svg viewBox="0 0 260 124" className="w-full h-28" role="img" aria-label="Atmosphere altitude-temperature curve">
          <line x1="18" y1="12" x2="18" y2="112" stroke="#475569" strokeWidth="1" />
          <line x1="18" y1="112" x2="246" y2="112" stroke="#475569" strokeWidth="1" />
          <polyline fill="none" stroke="#38bdf8" strokeWidth="2" points={svgPoints} />
          <line x1="18" y1={cursorY} x2="246" y2={cursorY} stroke="#fbbf24" strokeDasharray="3 3" strokeWidth="1.2" />
          <text x="22" y="20" fill="#94a3b8" fontSize="8">600 km</text>
          <text x="22" y="109" fill="#94a3b8" fontSize="8">0 km (1 bar ref)</text>
        </svg>
      </div>

      {/* Telemetry Readout */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
        <div className="rounded-xl bg-white/5 border border-white/10 p-2">
          <div className="flex items-center gap-1 text-[10px] font-mono text-slate-400">
            <Thermometer className="w-3 h-3 text-orange-400" />
            {isVi ? 'NHIỆT ĐỘ' : 'TEMPERATURE'}
          </div>
          <div className="font-mono font-bold text-orange-200 mt-0.5">
            {sample.tempK} K ({sample.tempC} °C)
          </div>
        </div>
        <div className="rounded-xl bg-white/5 border border-white/10 p-2">
          <div className="flex items-center gap-1 text-[10px] font-mono text-slate-400">
            <Gauge className="w-3 h-3 text-sky-400" />
            {isVi ? 'ÁP SUẤT' : 'PRESSURE'}
          </div>
          <div className="font-mono font-bold text-sky-200 mt-0.5">
            {sample.pressureBar} bar
          </div>
        </div>
        <div className="rounded-xl bg-white/5 border border-white/10 p-2">
          <div className="flex items-center gap-1 text-[10px] font-mono text-slate-400">
            <Wind className="w-3 h-3 text-emerald-400" />
            {isVi ? 'GIÓ / ÂM THANH' : 'WIND / SOUND'}
          </div>
          <div className="font-mono font-bold text-emerald-200 mt-0.5">
            {sample.windMs} / {sample.soundSpeedMs} m/s
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
        <span className="text-slate-300">
          <strong className="text-white">{isVi ? 'Tầng mây:' : 'Cloud Deck:'}</strong>{' '}
          {isVi ? sample.cloudDeckLabelVi : sample.cloudDeckLabelEn}
        </span>
        <span className="font-mono text-slate-400">{sample.densityKgM3} kg/m³</span>
      </div>

      {/* Survival & Balloon Milestones */}
      <div className="flex flex-wrap gap-1.5 text-[10px]">
        {ATMOSPHERE_MILESTONES.map((m) => (
          <span
            key={m.id}
            className="px-2 py-0.5 rounded-full border border-amber-400/25 bg-amber-500/10 text-amber-200"
          >
            {isVi ? m.labelVi : m.labelEn}
          </span>
        ))}
      </div>
    </section>
  );
};
