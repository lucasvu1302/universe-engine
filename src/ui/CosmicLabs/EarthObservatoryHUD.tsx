import React, { useMemo, useState } from 'react';
import { Compass, Clock, MapPin, Orbit, Radio, Sparkles, X } from 'lucide-react';
import {
  EARTH_OBSERVATORY_SITES,
  EARTH_OBSERVATORY_SITE_LIST,
  getVisibleObservatorySkyTargets,
  type EarthObservatoryId,
  type ObservatorySkyCoordGridMode,
} from '@/scenes/CosmicLabs/SolarAndPlanetary/EarthObservatoryScene';
import {
  EARTH_ORBIT_SHELLS,
  computeJ2NodalPrecessionRateDegPerDay,
  type EarthOrbitShellFilter,
} from '@/entities/Planet/EarthOrbitalPassLayer';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useTranslation } from '@/i18n';

export interface EarthObservatoryHUDProps {
  observatoryId?: EarthObservatoryId;
  onSelectObservatory?: (id: EarthObservatoryId) => void;
  utcHours?: number;
  onChangeUtcHours?: (h: number) => void;
  orbitalShellFilter?: EarthOrbitShellFilter;
  onChangeShellFilter?: (f: EarthOrbitShellFilter) => void;
  skyCoordGridMode?: ObservatorySkyCoordGridMode;
  onChangeSkyCoordGridMode?: (m: ObservatorySkyCoordGridMode) => void;
  precessionYear?: number;
  onChangePrecessionYear?: (y: number) => void;
  showPrecessionTrail?: boolean;
  onTogglePrecessionTrail?: (v: boolean) => void;
  targetZenith?: boolean;
  onToggleTargetZenith?: (v: boolean) => void;
  onExit?: () => void;
  isVi?: boolean;
}

const SHELL_FILTERS: Array<{ id: EarthOrbitShellFilter; labelVi: string; labelEn: string }> = [
  { id: 'all', labelVi: 'Tất cả (5)', labelEn: 'All (5)' },
  { id: 'iss', labelVi: 'ISS 51.6°', labelEn: 'ISS 51.6°' },
  { id: 'hubble', labelVi: 'Hubble 28.5°', labelEn: 'Hubble 28.5°' },
  { id: 'sso', labelVi: 'SSO 97.9°', labelEn: 'SSO 97.9°' },
  { id: 'molniya', labelVi: 'Molniya 63.4°', labelEn: 'Molniya 63.4°' },
  { id: 'geo', labelVi: 'GEO 0°', labelEn: 'GEO 0°' },
];

const GRID_MODES: Array<{ id: ObservatorySkyCoordGridMode; labelVi: string; labelEn: string }> = [
  { id: 'off', labelVi: 'Tắt lưới', labelEn: 'Grid Off' },
  { id: 'equatorial', labelVi: 'Xích đạo', labelEn: 'Equatorial' },
  { id: 'ecliptic', labelVi: 'Hoàng đạo', labelEn: 'Ecliptic' },
  { id: 'galactic', labelVi: 'Ngân Hà', labelEn: 'Galactic' },
];

function formatCoord(latDeg: number, lonDeg: number): string {
  const latStr = `${Math.abs(latDeg).toFixed(2)}° ${latDeg >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lonDeg).toFixed(2)}° ${lonDeg >= 0 ? 'E' : 'W'}`;
  return `${latStr}, ${lonStr}`;
}

function formatHoursMinutes(hours: number): string {
  const wrapped = ((hours % 24) + 24) % 24;
  const h = Math.floor(wrapped);
  const m = Math.round((wrapped - h) * 60) % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

export const EarthObservatoryHUD: React.FC<EarthObservatoryHUDProps> = ({
  observatoryId,
  onSelectObservatory,
  utcHours,
  onChangeUtcHours,
  orbitalShellFilter,
  onChangeShellFilter,
  skyCoordGridMode,
  onChangeSkyCoordGridMode,
  precessionYear,
  onChangePrecessionYear,
  showPrecessionTrail,
  onTogglePrecessionTrail,
  targetZenith,
  onToggleTargetZenith,
  onExit,
  isVi: isViProp,
}) => {
  const { language } = useTranslation();
  const isVi = isViProp ?? language === 'vi';

  const [internalSite, setInternalSite] = useState<EarthObservatoryId>('atacama_alma');
  const [internalUtc, setInternalUtc] = useState<number>(
    EARTH_OBSERVATORY_SITES.atacama_alma.defaultUtcHours
  );
  const [internalShell, setInternalShell] = useState<EarthOrbitShellFilter>('all');
  const [internalGrid, setInternalGrid] = useState<ObservatorySkyCoordGridMode>('off');
  const [internalPrecYear, setInternalPrecYear] = useState<number>(2000);
  const [internalPrecTrail, setInternalPrecTrail] = useState<boolean>(false);
  const [internalZenith, setInternalZenith] = useState<boolean>(true);

  const activeSiteId = observatoryId ?? internalSite;
  const site = EARTH_OBSERVATORY_SITES[activeSiteId] ?? EARTH_OBSERVATORY_SITES.atacama_alma;
  const activeUtc = utcHours ?? internalUtc;
  const activeShell = orbitalShellFilter ?? internalShell;
  const activeGrid = skyCoordGridMode ?? internalGrid;
  const activePrecYear = precessionYear ?? internalPrecYear;
  const activePrecTrail = showPrecessionTrail ?? internalPrecTrail;
  const activeZenith = targetZenith ?? internalZenith;

  const skySummary = useMemo(
    () => getVisibleObservatorySkyTargets(activeSiteId, activeUtc, undefined, activePrecYear),
    [activeSiteId, activeUtc, activePrecYear]
  );

  const activeShellReadout = useMemo(() => {
    const matching =
      activeShell === 'all'
        ? EARTH_ORBIT_SHELLS
        : EARTH_ORBIT_SHELLS.filter((s) => s.id === activeShell);
    return matching.map((s) => ({
      ...s,
      j2Rate: computeJ2NodalPrecessionRateDegPerDay(
        s.semiMajorKm,
        s.eccentricity,
        s.inclinationDeg
      ),
    }));
  }, [activeShell]);

  const audio = AudioManager.getInstance();

  const handleSelectSite = (id: EarthObservatoryId) => {
    audio.playUIClick();
    if (onSelectObservatory) {
      onSelectObservatory(id);
    } else {
      setInternalSite(id);
      if (utcHours === undefined) {
        setInternalUtc(EARTH_OBSERVATORY_SITES[id].defaultUtcHours);
      }
    }
  };

  const handleUtcChange = (nextUtc: number) => {
    if (onChangeUtcHours) {
      onChangeUtcHours(nextUtc);
    } else {
      setInternalUtc(nextUtc);
    }
  };

  const handleShellFilter = (filter: EarthOrbitShellFilter) => {
    audio.playUIClick();
    if (onChangeShellFilter) {
      onChangeShellFilter(filter);
    } else {
      setInternalShell(filter);
    }
  };

  const handleGridMode = (mode: ObservatorySkyCoordGridMode) => {
    audio.playUIClick();
    if (onChangeSkyCoordGridMode) {
      onChangeSkyCoordGridMode(mode);
    } else {
      setInternalGrid(mode);
    }
  };

  const handleNightZenithPreset = () => {
    audio.playUIClick();
    handleUtcChange(site.defaultUtcHours);
    if (onToggleTargetZenith) {
      onToggleTargetZenith(true);
    } else {
      setInternalZenith(true);
    }
  };

  const handleExit = () => {
    audio.playUIClick();
    if (onExit) {
      onExit();
    } else {
      ModeOrchestrator.getInstance().exitCosmicLab();
    }
  };

  const polarisAlt = skySummary.polaris.altitudeDeg;
  const polarisBelowHorizon = polarisAlt <= 0;

  return (
    <div
      data-testid="earth-observatory-hud"
      className="fixed inset-0 pointer-events-none z-40 flex flex-col justify-between p-3 sm:p-5 select-none"
    >
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-2 w-full">
        <div className="pointer-events-auto glass-panel-glow rounded-2xl border border-emerald-400/35 px-3 sm:px-3.5 py-2 sm:py-2.5 max-w-lg min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 flex items-center space-x-1.5">
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {isVi
                ? 'ĐÀI QUAN SÁT TRÁI ĐẤT & QUỸ ĐẠO VỆ TINH J2'
                : 'EARTH OBSERVATORIES & J2 ORBITAL PASS'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-mono mt-1">
            <span className="text-white font-bold">
              {isVi ? site.nameVi : site.nameEn}
            </span>
            <span className="text-sky-300">{formatCoord(site.latDeg, site.lonDeg)}</span>
            <span className="text-slate-300">{site.elevationM} m</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono mt-1">
            <span className="text-amber-300">
              LST: {formatHoursMinutes(skySummary.lstHours)}
            </span>
            <span
              data-testid="observatory-polaris-status"
              className={polarisBelowHorizon ? 'text-rose-300' : 'text-cyan-300'}
            >
              Polaris: {polarisAlt > 0 ? `+${polarisAlt.toFixed(1)}°` : `${polarisAlt.toFixed(1)}°`}{' '}
              {polarisBelowHorizon
                ? isVi
                  ? '(Dưới chân trời)'
                  : '(Below horizon)'
                : isVi
                ? '(Trên chân trời)'
                : '(Above horizon)'}
            </span>
          </div>
        </div>

        <button
          type="button"
          data-testid="earth-observatory-exit-btn"
          onClick={handleExit}
          className="pointer-events-auto flex items-center space-x-1.5 px-3 sm:px-3.5 py-2 rounded-xl glass-panel-glow border border-white/15 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
          <span>{isVi ? 'Thoát' : 'Exit'}</span>
        </button>
      </div>

      {/* Bottom Interactive Dock (Mobile 390x844 safe: max-h-[45dvh]) */}
      <div className="pointer-events-auto w-full max-w-4xl mx-auto glass-panel-glow rounded-2xl border border-emerald-400/25 p-2.5 sm:p-4 space-y-2 shadow-2xl max-h-[45dvh] sm:max-h-none overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar">
        {/* Row 1: 3 Observatory Sites + UTC Slider + Night Zenith Preset */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5 sm:pb-0">
            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            {EARTH_OBSERVATORY_SITE_LIST.map((s) => (
              <button
                key={s.id}
                type="button"
                data-testid={`observatory-site-${s.id}`}
                onClick={() => handleSelectSite(s.id)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer shrink-0 whitespace-nowrap ${
                  activeSiteId === s.id
                    ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                {isVi ? s.nameVi : s.nameEn}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 min-w-[190px]">
            <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <input
              type="range"
              data-testid="observatory-utc-slider"
              min={0}
              max={23.75}
              step={0.25}
              value={activeUtc}
              onChange={(e) => handleUtcChange(parseFloat(e.target.value))}
              aria-label={isVi ? 'Giờ UTC tại đài quan sát' : 'Observatory UTC hour'}
              className="flex-1 sm:w-28 accent-amber-400 cursor-pointer"
            />
            <span className="font-mono text-[11px] text-amber-300 w-16 text-right shrink-0">
              {formatHoursMinutes(activeUtc)}
            </span>
            <button
              type="button"
              data-testid="observatory-night-zenith-btn"
              onClick={handleNightZenithPreset}
              className={`px-2 py-1 rounded-lg border text-[10px] font-mono cursor-pointer shrink-0 whitespace-nowrap ${
                activeZenith
                  ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-200'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              {isVi ? 'Đêm · Thiên đỉnh' : 'Night · Zenith'}
            </button>
          </div>
        </div>

        {/* Row 2: Visible Sky Targets (above horizon > 0° only) & Sky Grid / Precession */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div
            data-testid="observatory-visible-targets"
            className="flex items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5 sm:pb-0"
          >
            <span className="text-[10px] font-mono text-slate-400 flex items-center space-x-1 shrink-0">
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>{isVi ? 'MỤC TIÊU TRÊN TRỜI:' : 'VISIBLE SKY:'}</span>
            </span>
            {skySummary.visibleTargets.map((target) => (
              <span
                key={target.id}
                className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] font-mono text-slate-200 shrink-0 whitespace-nowrap"
              >
                {isVi ? target.nameVi : target.nameEn} · {target.altitudeDeg.toFixed(0)}°
              </span>
            ))}
          </div>

          <div className="flex items-center gap-1 flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap shrink-0">
            <Compass className="w-3 h-3 text-sky-400 shrink-0" />
            {GRID_MODES.map((gm) => (
              <button
                key={gm.id}
                type="button"
                data-testid={`observatory-grid-${gm.id}`}
                onClick={() => handleGridMode(gm.id)}
                className={`px-1.5 py-0.5 rounded border text-[10px] font-mono cursor-pointer shrink-0 whitespace-nowrap ${
                  activeGrid === gm.id
                    ? 'bg-sky-500/25 border-sky-400/60 text-sky-200'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                {isVi ? gm.labelVi : gm.labelEn}
              </button>
            ))}
            {onChangePrecessionYear && (
              <input
                type="range"
                data-testid="observatory-precession-slider"
                min={-13000}
                max={15000}
                step={200}
                value={activePrecYear}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (onChangePrecessionYear) onChangePrecessionYear(v);
                  else setInternalPrecYear(v);
                }}
                aria-label={isVi ? 'Năm tuế sai' : 'Precession year'}
                className="w-20 accent-violet-400 cursor-pointer"
              />
            )}
            {onTogglePrecessionTrail && (
              <button
                type="button"
                onClick={() => {
                  const next = !activePrecTrail;
                  if (onTogglePrecessionTrail) onTogglePrecessionTrail(next);
                  else setInternalPrecTrail(next);
                }}
                className={`px-1.5 py-0.5 rounded border text-[10px] font-mono cursor-pointer shrink-0 ${
                  activePrecTrail
                    ? 'bg-violet-500/25 border-violet-400/60 text-violet-200'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                {isVi ? 'Quỹ tích cực' : 'Pole Trail'}
              </button>
            )}
          </div>
        </div>

        {/* Row 3: 5 Earth Orbital Shells + J2 Nodal Precession Readout */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex items-center gap-1 flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5 sm:pb-0">
            <span className="text-[10px] font-mono text-slate-400 flex items-center space-x-1 mr-1 shrink-0">
              <Orbit className="w-3 h-3 text-cyan-400" />
              <span>{isVi ? 'QUỸ ĐẠO J2:' : 'ORBIT PASS:'}</span>
            </span>
            {SHELL_FILTERS.map((sf) => (
              <button
                key={sf.id}
                type="button"
                data-testid={`orbit-shell-filter-${sf.id}`}
                onClick={() => handleShellFilter(sf.id)}
                className={`px-2 py-1 rounded-lg border text-[10px] font-mono cursor-pointer shrink-0 whitespace-nowrap ${
                  activeShell === sf.id
                    ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-100'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                {isVi ? sf.labelVi : sf.labelEn}
              </button>
            ))}
          </div>

          <div className="text-[10px] font-mono text-slate-300 truncate">
            {activeShellReadout.length === 1
              ? `ΔΩ/dt = ${activeShellReadout[0].j2Rate >= 0 ? '+' : ''}${activeShellReadout[0].j2Rate.toFixed(2)}°/d · ${activeShellReadout[0].altitudeKm} km`
              : isVi
              ? `${site.instrumentVi}`
              : `${site.instrumentEn}`}
          </div>
        </div>
      </div>
    </div>
  );
};

export default EarthObservatoryHUD;
