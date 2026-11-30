import React, { useEffect, useState } from 'react';
import { Clock, Play, Pause, X } from 'lucide-react';
import { useTranslation } from '@/i18n';
import {
  SOLAR_EVOLUTION_ERAS,
  SOLAR_EVOLUTION_ERA_IDS,
  evaluateSolarEvolutionEra,
  type SolarEvolutionEraId,
} from '@/scenes/SolarSystem/SolarEvolutionTimelineLayer';

export interface SolarEvolutionBarProps {
  visible?: boolean;
  activeEra?: SolarEvolutionEraId;
  onSelectEra?: (era: SolarEvolutionEraId) => void;
  onClose?: () => void;
}

const STEP_PLAYBACK_INTERVAL_MS = 2200; // ~0.45 Hz, well under 15 Hz HUD invariant

export const SolarEvolutionBar: React.FC<SolarEvolutionBarProps> = ({
  visible = true,
  activeEra,
  onSelectEra,
  onClose,
}) => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const [localEra, setLocalEra] = useState<SolarEvolutionEraId>(activeEra ?? 'present');
  const [isPlaying, setIsPlaying] = useState(false);

  const currentEra = activeEra ?? localEra;

  useEffect(() => {
    if (activeEra) {
      setLocalEra(activeEra);
    }
  }, [activeEra]);

  useEffect(() => {
    if (!visible || !isPlaying) return;
    const timer = setInterval(() => {
      setLocalEra((prev) => {
        const idx = SOLAR_EVOLUTION_ERA_IDS.indexOf(prev);
        const next = SOLAR_EVOLUTION_ERA_IDS[(idx + 1) % SOLAR_EVOLUTION_ERA_IDS.length];
        onSelectEra?.(next);
        return next;
      });
    }, STEP_PLAYBACK_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [visible, isPlaying, onSelectEra]);

  if (!visible) return null;

  const spec = evaluateSolarEvolutionEra(currentEra);

  const handleSelect = (id: SolarEvolutionEraId) => {
    setLocalEra(id);
    setIsPlaying(false);
    onSelectEra?.(id);
  };

  return (
    <div
      data-testid="solar-evolution-bar"
      className="glass-panel rounded-2xl border border-white/15 bg-slate-950/85 backdrop-blur-md px-3 py-2.5 text-xs text-slate-100 shadow-xl pointer-events-auto max-w-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-orange-400 shrink-0" />
          <span className="font-semibold tracking-wide">
            {isVi ? 'Tiến Hóa 4,6 Tỷ Năm Hệ Mặt Trời' : '4.6B-Year Solar System Evolution'}
          </span>
          <button
            type="button"
            data-testid="solar-evolution-play-btn"
            onClick={() => setIsPlaying((v) => !v)}
            aria-label={isPlaying ? (isVi ? 'Tạm dừng' : 'Pause') : isVi ? 'Phát qua 5 kỷ' : 'Play 5 eras'}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-500/20 border border-orange-400/50 text-orange-200 hover:bg-orange-500/30 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? (isVi ? 'Dừng' : 'Pause') : isVi ? 'Chạy kỷ' : 'Play'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-amber-300">
            {isVi ? spec.epochLabelVi : spec.epochLabelEn} · {spec.luminositySolar} L☉
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={isVi ? 'Đóng dòng thời gian tiến hóa' : 'Close solar evolution timeline'}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pt-2">
        {SOLAR_EVOLUTION_ERAS.map((era) => {
          const selected = era.id === currentEra;
          return (
            <button
              key={era.id}
              type="button"
              data-testid={`solar-era-${era.id}`}
              onClick={() => handleSelect(era.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] border transition-all cursor-pointer ${
                selected
                  ? 'bg-orange-500/25 border-orange-400/70 text-orange-100 font-semibold'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              {isVi ? era.labelVi : era.labelEn}
            </button>
          );
        })}
      </div>

      <p className="mt-2 text-[11px] text-slate-300 leading-relaxed">
        {isVi ? spec.summaryVi : spec.summaryEn}
      </p>
    </div>
  );
};
