import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Orbit,
  Ruler,
  Sparkles,
  Thermometer,
  Weight,
} from 'lucide-react';
import { CELESTIAL_BODIES, getLocalizedBodyData } from '@/data/celestialData';
import { AudioManager } from '@/engine/audio/AudioManager';
import { CameraManager } from '@/engine/camera/CameraManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useAppStore, type CameraMode } from '@/stores/useAppStore';
import { targetHudLocale } from './targetHudLocale';

export interface TargetOverviewTabProps {
  activeId: string;
  data: (typeof CELESTIAL_BODIES)[string];
  localized: ReturnType<typeof getLocalizedBodyData>;
  language: 'vi' | 'en';
  t: (key: string) => string;
  isConstellation: boolean;
  isBlackHole: boolean;
  isPulsar: boolean;
  isSpacecraft: boolean;
  isComet: boolean;
  isDossierOpen: boolean;
  onToggleDossier: () => void;
  setTargetId: (id: string | null) => void;
  setCameraMode: (mode: CameraMode) => void;
}

export const TargetOverviewTab: React.FC<TargetOverviewTabProps> = ({
  activeId,
  data,
  localized,
  language,
  t,
  isConstellation,
  isBlackHole,
  isPulsar,
  isSpacecraft,
  isComet,
  isDossierOpen,
  onToggleDossier,
  setTargetId,
  setCameraMode,
}) => {
  const copy = targetHudLocale[language];
  const earthGravityRatio = (data.gravityMs2 / 9.81).toFixed(2);

  return (
    <>
      {isConstellation ? (
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <div className="flex items-start space-x-2 bg-white/5 p-2 rounded-xl border border-white/5 col-span-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-[10px] text-slate-400 uppercase font-mono">{t('targetHud.brightestStar')}</p>
              <p className="text-xs font-semibold text-white leading-snug">{localized.brightestStar}</p>
            </div>
          </div>

          <div className="flex items-center space-x-2 bg-white/5 p-2 rounded-xl border border-white/5">
            <Ruler className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-mono">{t('targetHud.skyArea')}</p>
              <p className="text-xs font-semibold text-white">
                {data.skyAreaDeg2} {copy.deg2} {data.skyRank ? `(#${data.skyRank}/88)` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 bg-white/5 p-2 rounded-xl border border-white/5">
            <Orbit className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-mono">{t('targetHud.starDistance')}</p>
              <p className="text-xs font-semibold text-white">{localized.distanceLightYears}</p>
            </div>
          </div>

          <div className="flex items-start space-x-2 bg-white/5 p-2 rounded-xl border border-white/5 col-span-2">
            <Crosshair className="w-3.5 h-3.5 text-purple-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] text-slate-400 uppercase font-mono">{t('targetHud.deepSkyObjects')}</p>
              <p className="text-xs font-semibold text-white leading-snug">{localized.deepSkyObjects}</p>
            </div>
          </div>

          <div className="col-span-2">
            <button
              type="button"
              data-testid="constellation-open-parallax-btn"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                const cid = activeId && activeId.startsWith('constellation_') ? activeId : 'constellation_orion';
                useAppStore.getState().setParallaxConstellationId(cid);
                ModeOrchestrator.getInstance().enterCosmicLab('stellar_parallax_3d');
              }}
              className="w-full rounded-xl border border-indigo-400/40 bg-indigo-500/20 px-3 py-1.5 text-xs font-semibold text-indigo-100 hover:bg-indigo-500/35 transition flex items-center justify-center gap-1.5"
            >
              <Crosshair className="w-3.5 h-3.5 text-indigo-300" />
              <span>3D Hipparcos Parallax (0–250 pc)</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <div className="flex items-center space-x-2 bg-white/5 p-2 rounded-xl border border-white/5">
            <Ruler className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-mono">{t('targetHud.diameter')}</p>
              <p className="text-xs font-semibold text-white">
                {isSpacecraft && data.diameterKm < 1
                  ? `${Math.round(data.diameterKm * 1000)} m`
                  : `${data.diameterKm.toLocaleString()} km`}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 bg-white/5 p-2 rounded-xl border border-white/5">
            <Weight className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-mono">{t('targetHud.gravity')}</p>
              <p className="text-xs font-semibold text-white">
                {isBlackHole
                  ? t('targetHud.singularityInfinity')
                  : isPulsar
                  ? '2.0 × 10¹² m/s²'
                  : isSpacecraft
                  ? '0.00 m/s² (µg)'
                  : `${data.gravityMs2} m/s²`}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 bg-white/5 p-2 rounded-xl border border-white/5">
            <Thermometer className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-mono">{t('targetHud.meanTemp')}</p>
              <p className="text-xs font-semibold text-white">
                {isBlackHole ? t('targetHud.coreZeroK') : `${data.meanTemperatureC.toLocaleString()}°C`}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 bg-white/5 p-2 rounded-xl border border-white/5">
            <Orbit className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-mono">
                {data.type === 'moon' || isSpacecraft || isComet
                  ? t('targetHud.orbitPeriod')
                  : data.type === 'star'
                  ? copy.planetsLabel
                  : isPulsar
                  ? t('targetHud.pulsarPlanets')
                  : t('targetHud.knownMoons')}
              </p>
              <p className="text-xs font-semibold text-white">
                {data.id === 'iss'
                  ? copy.issOrbitPeriod
                  : isComet
                  ? `${Math.round(data.orbitalPeriodDays / 365.25)} ${copy.yearShort}`
                  : data.type === 'moon' || isSpacecraft
                  ? language === 'vi'
                    ? `${data.orbitalPeriodDays} ${copy.dayShort}`
                    : `${data.orbitalPeriodDays}${copy.dayShort}`
                  : isBlackHole
                  ? 'N/A'
                  : isPulsar
                  ? '3 (Draugr, ...)'
                  : data.moonsCount}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Expandable Deep Astrophysics or Constellation Mythology Dossier */}
      <div className="pt-0.5">
        <button
          type="button"
          data-testid="dossier-toggle"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            onToggleDossier();
          }}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-sky-300 transition-colors cursor-pointer"
        >
          <span>
            {isDossierOpen
              ? t('vip.hideDossier')
              : isConstellation
              ? t('targetHud.constellationDossier')
              : t('vip.deepDossier')}
          </span>
          {isDossierOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {isDossierOpen && (
          <div className="mt-2 p-2.5 rounded-xl bg-slate-950/65 border border-white/10 space-y-2.5 text-[11px]">
            {isConstellation ? (
              <>
                <div>
                  <span className="text-amber-300 block text-[10px] font-mono uppercase mb-0.5">
                    {t('targetHud.mythologyHeading')}
                  </span>
                  <p className="text-slate-200 leading-relaxed">
                    {language === 'vi' ? data.mythologyVi : data.mythologyEn}
                  </p>
                </div>
                <div className="pt-1.5 border-t border-white/10">
                  <span className="text-cyan-300 block text-[10px] font-mono uppercase mb-0.5">
                    {t('targetHud.bestSeasonHeading')}
                  </span>
                  <span className="text-white font-semibold">
                    {language === 'vi' ? data.bestSeasonVi : data.bestSeasonEn}
                  </span>
                </div>
                {data.neighborConstellations && data.neighborConstellations.length > 0 && (
                  <div className="pt-1.5 border-t border-white/10">
                    <p className="text-[10px] text-slate-400 font-mono mb-1.5">
                      {t('targetHud.neighborConstellationsHeading')}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {data.neighborConstellations.map((cid) => {
                        const cLoc = getLocalizedBodyData(cid);
                        return (
                          <button
                            key={cid}
                            type="button"
                            data-testid={`constellation-chip-${cid}`}
                            onClick={() => {
                              AudioManager.getInstance().playUIClick();
                              setTargetId(cid);
                              CameraManager.getInstance().focusConstellation(cid);
                            }}
                            className="px-2 py-0.5 rounded-full bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/35 text-[10px] text-amber-200 font-medium transition-colors cursor-pointer"
                          >
                            {cLoc.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-slate-400 block text-[10px] font-mono">{t('vip.mass')}</span>
                    <span className="text-white font-semibold">{data.massKg}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] font-mono">{t('vip.earthGravityRatio')}</span>
                    <span data-testid="dossier-gravity-ratio" className="text-amber-300 font-mono font-bold">
                      {isBlackHole ? '∞' : `${earthGravityRatio}× g`}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] font-mono">{t('vip.dayLength')}</span>
                    <span className="text-white font-semibold">{data.dayLengthHours} h</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] font-mono">{t('vip.axialTilt')}</span>
                    <span className="text-white font-semibold">{data.axialTiltDeg}°</span>
                  </div>
                </div>

                {data.moons && data.moons.length > 0 && (
                  <div className="pt-1.5 border-t border-white/10">
                    <p className="text-[10px] text-slate-400 font-mono mb-1.5">{t('vip.moonsHeading')}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {data.moons.map((moonId) => {
                        const moonLoc = getLocalizedBodyData(moonId);
                        return (
                          <button
                            key={moonId}
                            type="button"
                            data-testid={`moon-chip-${moonId}`}
                            onClick={() => {
                              AudioManager.getInstance().playUIClick();
                              setTargetId(moonId);
                              setCameraMode('ORBIT');
                              CameraManager.getInstance().focusPlanet(moonId);
                            }}
                            className="px-2 py-0.5 rounded-full bg-sky-500/15 hover:bg-sky-500/30 border border-sky-400/30 text-[10px] text-sky-200 font-medium transition-colors cursor-pointer"
                          >
                            {moonLoc.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
};
