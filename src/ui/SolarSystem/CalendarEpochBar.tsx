import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Sparkles, X } from 'lucide-react';
import { useTranslation } from '@/i18n';
import {
  HISTORIC_EPOCH_PRESETS,
  MAX_CALENDAR_YEAR,
  MIN_CALENDAR_YEAR,
  calendarToJulianDate,
  getHistoricEpochPreset,
  julianDateToCalendar,
  type HistoricEpochPresetId,
} from '@/simulation/ephemeris/EphemerisJ2000Physics';

export interface CalendarEpochChangePayload {
  enabled: boolean;
  julianDate: number;
  year: number;
  month: number;
  day: number;
  dayOfYear: number;
  presetId?: HistoricEpochPresetId;
}

export interface CalendarEpochBarProps {
  visible?: boolean;
  enabled?: boolean;
  year?: number;
  month?: number;
  day?: number;
  julianDate?: number;
  autoAdvance?: boolean;
  onToggleEnabled?: (enabled: boolean) => void;
  onEpochChange?: (payload: CalendarEpochChangePayload) => void;
  onClose?: () => void;
}

const HUD_SYNC_INTERVAL_MS = 80; // <= 12.5 Hz (strictly <= 15 Hz HUD invariant)

export const CalendarEpochBar: React.FC<CalendarEpochBarProps> = ({
  visible = true,
  enabled,
  year,
  month = 1,
  day = 1,
  julianDate,
  autoAdvance = false,
  onToggleEnabled,
  onEpochChange,
  onClose,
}) => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const initialJd =
    typeof julianDate === 'number' && Number.isFinite(julianDate)
      ? julianDate
      : calendarToJulianDate(year ?? 2000, month, day, 12);

  const [localEnabled, setLocalEnabled] = useState<boolean>(enabled ?? true);
  const [localJd, setLocalJd] = useState<number>(initialJd);
  const [activePreset, setActivePreset] = useState<HistoricEpochPresetId | undefined>(undefined);
  const jdRef = useRef(initialJd);

  const effectiveEnabled = enabled ?? localEnabled;

  useEffect(() => {
    if (typeof julianDate === 'number' && Number.isFinite(julianDate)) {
      jdRef.current = julianDate;
      setLocalJd(julianDate);
    } else if (typeof year === 'number' && Number.isFinite(year)) {
      const nextJd = calendarToJulianDate(year, month, day, 12);
      jdRef.current = nextJd;
      setLocalJd(nextJd);
    }
  }, [julianDate, year, month, day]);

  useEffect(() => {
    if (!visible || !autoAdvance || !effectiveEnabled) return;
    const timer = setInterval(() => {
      jdRef.current += 0.25;
      setLocalJd(jdRef.current);
    }, HUD_SYNC_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [visible, autoAdvance, effectiveEnabled]);

  if (!visible) return null;

  const cal = julianDateToCalendar(localJd);

  const emitChange = (nextJd: number, nextEnabled: boolean, presetId?: HistoricEpochPresetId) => {
    const info = julianDateToCalendar(nextJd);
    jdRef.current = info.julianDate;
    setLocalJd(info.julianDate);
    setActivePreset(presetId);
    onEpochChange?.({
      enabled: nextEnabled,
      julianDate: info.julianDate,
      year: info.year,
      month: info.month,
      day: info.day,
      dayOfYear: info.dayOfYear,
      presetId,
    });
  };

  const handleToggle = () => {
    const next = !effectiveEnabled;
    setLocalEnabled(next);
    onToggleEnabled?.(next);
    emitChange(cal.julianDate, next, activePreset);
  };

  const handleYearSlider = (nextYearRaw: number) => {
    const nextJd = calendarToJulianDate(nextYearRaw, cal.month, cal.day, 12);
    emitChange(nextJd, effectiveEnabled);
  };

  const handleDateInput = (iso: string) => {
    const parts = iso.split('-').map((n) => Number.parseInt(n, 10));
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return;
    const nextJd = calendarToJulianDate(parts[0], parts[1], parts[2], 12);
    emitChange(nextJd, effectiveEnabled);
  };

  const handlePresetClick = (presetId: HistoricEpochPresetId) => {
    const preset = getHistoricEpochPreset(presetId);
    setLocalEnabled(true);
    onToggleEnabled?.(true);
    emitChange(preset.julianDate, true, presetId);
  };

  return (
    <div
      data-testid="calendar-epoch-bar"
      className="glass-panel rounded-2xl border border-white/15 bg-slate-950/85 backdrop-blur-md px-3 py-2.5 text-xs text-slate-100 shadow-xl pointer-events-auto max-w-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="font-semibold tracking-wide text-slate-100">
            {isVi ? 'Lịch Thiên Văn J2000 (1900–2100)' : 'J2000 Ephemeris Calendar (1900–2100)'}
          </span>
          <button
            type="button"
            data-testid="j2000-epoch-toggle"
            onClick={handleToggle}
            className={`px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
              effectiveEnabled
                ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
                : 'bg-white/5 border-white/15 text-slate-400 hover:text-white'
            }`}
          >
            {effectiveEnabled
              ? isVi
                ? 'J2000 Thực: BẬT'
                : 'J2000 Live: ON'
              : isVi
                ? 'J2000 Thực: TẮT'
                : 'J2000 Live: OFF'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span data-testid="epoch-jd-readout" className="font-mono text-[11px] text-sky-300">
            JD {cal.julianDate.toFixed(2)} · {cal.isoDate}
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={isVi ? 'Đóng thanh lịch J2000' : 'Close J2000 calendar bar'}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-2">
        <label className="flex items-center gap-2 text-[11px] text-slate-300">
          <span>{isVi ? 'Năm' : 'Year'}</span>
          <input
            type="range"
            data-testid="epoch-year-slider"
            min={MIN_CALENDAR_YEAR}
            max={MAX_CALENDAR_YEAR}
            step={1}
            value={cal.year}
            onChange={(e) => handleYearSlider(Number(e.target.value))}
            className="w-28 sm:w-40 accent-amber-400 cursor-pointer"
          />
          <span className="font-mono w-10 text-right text-amber-200">{cal.year}</span>
        </label>

        <input
          type="date"
          data-testid="epoch-date-input"
          aria-label={isVi ? 'Chọn ngày lịch' : 'Select calendar date'}
          min={`${MIN_CALENDAR_YEAR}-01-01`}
          max={`${MAX_CALENDAR_YEAR}-12-31`}
          value={cal.isoDate}
          onChange={(e) => handleDateInput(e.target.value)}
          className="px-2 py-0.5 rounded-md bg-slate-900/90 border border-white/15 text-[11px] font-mono text-slate-100"
        />

        <div className="flex flex-wrap items-center gap-1">
          {HISTORIC_EPOCH_PRESETS.map((preset) => {
            const selected = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`epoch-preset-${preset.id}`}
                title={isVi ? preset.descriptionVi : preset.descriptionEn}
                onClick={() => handlePresetClick(preset.id)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] border transition-all cursor-pointer ${
                  selected
                    ? 'bg-sky-500/25 border-sky-400/60 text-sky-200 font-semibold'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <Sparkles className="w-2.5 h-2.5 text-amber-300" />
                <span>{isVi ? preset.labelVi : preset.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
