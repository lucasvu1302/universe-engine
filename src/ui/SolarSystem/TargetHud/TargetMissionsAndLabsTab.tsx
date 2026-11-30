import React from 'react';
import {
  Activity,
  Atom,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  Film,
  Flame,
  Gamepad2,
  Globe2,
  Layers,
  Navigation,
  Radio,
  Rocket,
  Satellite,
  Sparkles,
  Telescope,
  Waves,
  Zap,
} from 'lucide-react';
import { CELESTIAL_BODIES, getLocalizedBodyData } from '@/data/celestialData';
import { getPlanetaryEvents } from '@/data/planetaryEventsData';
import { AudioManager } from '@/engine/audio/AudioManager';
import { CameraManager } from '@/engine/camera/CameraManager';
import { CinematicDirector } from '@/engine/camera/CinematicDirector';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { SimulationManager } from '@/simulation/core/SimulationManager';
import {
  SOLAR_CHANNELS,
  computeSolarCycleState,
  type SolarChannelId,
  type SolarCutawayAngle,
  type SolarHelioPMode,
} from '@/simulation/heliophysics/SolarHelioPhysics';
import {
  EARTH_ORBIT_SHELLS,
  type EarthOrbitShellFilter,
} from '@/entities/Planet/EarthOrbitalPassLayer';
import { useAppStore, type AnyActiveSurface } from '@/stores/useAppStore';
import { usePlanetSandboxStore } from '@/stores/usePlanetSandboxStore';
import { targetHudLocale } from './targetHudLocale';

export interface TargetMissionsAndLabsTabProps {
  data: (typeof CELESTIAL_BODIES)[string];
  localized: ReturnType<typeof getLocalizedBodyData>;
  language: 'vi' | 'en';
  t: (key: string) => string;
  isComet: boolean;
  surfaceTargetId: AnyActiveSurface;
  bodyEvents: ReturnType<typeof getPlanetaryEvents>;
  activeEvent: ReturnType<typeof getPlanetaryEvents>[number] | null;
  isEventsOpen: boolean;
  onToggleEvents: () => void;
  planetaryEventsEnabled: boolean;
  setPlanetaryEventsEnabled: (enabled: boolean) => void;
  planetaryEventIntensity: number;
  setPlanetaryEventIntensity: (val: number) => void;
  setSelectedPlanetaryEventId: (id: string | null) => void;
  triggerPlanetaryEventBurst: (id: string) => void;
  setInExoSystem: (val: boolean) => void;
  onSurfaceLanding: (surface: Exclude<AnyActiveSurface, 'none'>) => void;
}

export const TargetMissionsAndLabsTab: React.FC<TargetMissionsAndLabsTabProps> = ({
  data,
  localized,
  language,
  t,
  isComet,
  surfaceTargetId,
  bodyEvents,
  activeEvent,
  isEventsOpen,
  onToggleEvents,
  planetaryEventsEnabled,
  setPlanetaryEventsEnabled,
  planetaryEventIntensity,
  setPlanetaryEventIntensity,
  setSelectedPlanetaryEventId,
  triggerPlanetaryEventBurst,
  setInExoSystem,
  onSurfaceLanding,
}) => {
  const copy = targetHudLocale[language];

  const epochYear = usePlanetSandboxStore((s) => s.epochYear);
  const solarChannel = usePlanetSandboxStore((s) => s.solarChannel);
  const setSolarChannel = usePlanetSandboxStore((s) => s.setSolarChannel);
  const solarCutawayAngleDeg = usePlanetSandboxStore((s) => s.solarCutawayAngleDeg);
  const setSolarCutawayAngleDeg = usePlanetSandboxStore((s) => s.setSolarCutawayAngleDeg);
  const solarHelioPMode = usePlanetSandboxStore((s) => s.solarHelioPMode);
  const setSolarHelioPMode = usePlanetSandboxStore((s) => s.setSolarHelioPMode);
  const solarCycleYear = usePlanetSandboxStore((s) => s.solarCycleYear);
  const setSolarCycleYear = usePlanetSandboxStore((s) => s.setSolarCycleYear);
  const parkerSpiralEnabled = usePlanetSandboxStore((s) => s.parkerSpiralEnabled);
  const setParkerSpiralEnabled = usePlanetSandboxStore((s) => s.setParkerSpiralEnabled);
  const solarWindSpeedKms = usePlanetSandboxStore((s) => s.solarWindSpeedKms);
  const setSolarWindSpeedKms = usePlanetSandboxStore((s) => s.setSolarWindSpeedKms);
  const hcsTiltDeg = usePlanetSandboxStore((s) => s.hcsTiltDeg);
  const setHcsTiltDeg = usePlanetSandboxStore((s) => s.setHcsTiltDeg);
  const showEarthOrbitalPass = usePlanetSandboxStore((s) => s.showEarthOrbitalPass);
  const setShowEarthOrbitalPass = usePlanetSandboxStore((s) => s.setShowEarthOrbitalPass);
  const earthOrbitShellFilter = usePlanetSandboxStore((s) => s.earthOrbitShellFilter);
  const setEarthOrbitShellFilter = usePlanetSandboxStore((s) => s.setEarthOrbitShellFilter);

  const solarCycleSummary = computeSolarCycleState({ epochYear, solarCycleYear });

  return (
    <>
      {data.id === 'earth' && (
        <div className="grid grid-cols-1 gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              ModeOrchestrator.getInstance().exitAllModes();
              SimulationManager.getInstance().startScenario('earth_history');
            }}
            className="py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-lg shadow-emerald-500/20 border border-emerald-400/40 transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-100 shrink-0" />
            <span>{t('vip.quickEarthHistory')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              ModeOrchestrator.getInstance().exitAllModes();
              SimulationManager.getInstance().startScenario('earth_launch');
            }}
            className="py-2 px-3 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-500 hover:from-sky-500 hover:to-indigo-400 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-lg shadow-sky-500/20 border border-sky-400/40 transition-all cursor-pointer"
          >
            <Rocket className="w-3.5 h-3.5 text-sky-100 shrink-0" />
            <span>{t('vip.quickLaunchRocket')}</span>
          </button>
          <button
            type="button"
            data-testid="quick-action-solar-storm"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              ModeOrchestrator.getInstance().toggleSolarStorm(true);
            }}
            className="py-2 px-3 rounded-xl bg-gradient-to-r from-teal-600 via-emerald-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-lg shadow-emerald-500/20 border border-emerald-400/40 transition-all cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5 text-emerald-100 shrink-0" />
            <span>{t('cosmic.solarStormTitle')}</span>
          </button>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="quick-action-kessler"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                ModeOrchestrator.getInstance().enterCosmicLab('kessler_leo');
              }}
              className="py-1.5 px-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 text-[11px] font-bold flex items-center justify-center space-x-1.5 transition-all cursor-pointer"
            >
              <Satellite className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{copy.kesslerLeo}</span>
            </button>
            <button
              type="button"
              data-testid="quick-action-cutaway-earth"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                useAppStore.getState().setCutawayBody('earth');
                ModeOrchestrator.getInstance().enterCosmicLab('planetary_cutaway');
              }}
              className="py-1.5 px-2.5 rounded-xl bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/40 text-orange-200 text-[11px] font-bold flex items-center justify-center space-x-1.5 transition-all cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{copy.interiorCutaway}</span>
            </button>
          </div>

          {/* Earth Orbital Pass & 3 Ground Observatories Launch */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="show-earth-orbital-pass-toggle"
              aria-pressed={showEarthOrbitalPass}
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                setShowEarthOrbitalPass(!showEarthOrbitalPass);
              }}
              className={`py-1.5 px-2 rounded-xl border text-[10.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                showEarthOrbitalPass
                  ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-100'
                  : 'bg-white/5 hover:bg-white/10 border-white/15 text-slate-200'
              }`}
            >
              <Satellite className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('planetScience.earthOrbitalPassToggle')}</span>
            </button>
            <button
              type="button"
              data-testid="earth-observatory-launch-btn"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                ModeOrchestrator.getInstance().enterEarthObservatory();
              }}
              className="py-1.5 px-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/45 text-indigo-200 text-[10.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer"
            >
              <Telescope className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('planetScience.earthObservatoryLaunch')}</span>
            </button>
          </div>

          {showEarthOrbitalPass && (
            <div className="flex flex-wrap gap-1">
              {(['all', ...EARTH_ORBIT_SHELLS.map((s) => s.id)] as EarthOrbitShellFilter[]).map((shellId) => (
                <button
                  key={shellId}
                  type="button"
                  data-testid={`earth-orbit-shell-${shellId}`}
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    setEarthOrbitShellFilter(shellId);
                  }}
                  className={`px-1.5 py-0.5 rounded-md border text-[9.5px] font-mono uppercase cursor-pointer ${
                    earthOrbitShellFilter === shellId
                      ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-100 font-bold'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {shellId}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            data-testid="target-launch-spacecraft-interiors"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              useAppStore.getState().setSpacecraftSubMode('iss_cupola');
              ModeOrchestrator.getInstance().enterCosmicLab('spacecraft_interiors');
            }}
            className="w-full py-1.5 px-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/45 text-sky-100 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Satellite className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span className="truncate">{copy.enterSpacecraftInteriors}</span>
          </button>
        </div>
      )}

      {data.id === 'iss' && (
        <button
          type="button"
          data-testid="target-launch-iss-cupola"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            useAppStore.getState().setSpacecraftSubMode('iss_cupola');
            ModeOrchestrator.getInstance().enterCosmicLab('spacecraft_interiors');
          }}
          className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-500 hover:from-sky-500 hover:to-cyan-400 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-sky-500/20 border border-sky-400/45 transition-all cursor-pointer"
        >
          <Satellite className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{copy.openIssCupola}</span>
        </button>
      )}

      {data.id === 'jwst' && (
        <button
          type="button"
          data-testid="target-launch-jwst-tma"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            useAppStore.getState().setSpacecraftSubMode('jwst_optical_bench');
            ModeOrchestrator.getInstance().enterCosmicLab('spacecraft_interiors');
          }}
          className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-600 to-yellow-500 hover:from-amber-500 hover:to-yellow-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/20 border border-amber-300/50 transition-all cursor-pointer"
        >
          <Telescope className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{copy.openJwstTma}</span>
        </button>
      )}

      {surfaceTargetId !== 'none' && (
        <div className="grid grid-cols-1 gap-1.5">
          <button
            type="button"
            data-testid="quick-action-land"
            onClick={() => onSurfaceLanding(surfaceTargetId)}
            className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-600 via-orange-600 to-amber-500 hover:from-amber-500 hover:to-orange-400 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-lg shadow-orange-500/25 border border-amber-400/40 transition-all cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5 text-amber-100" />
            <span>
              {surfaceTargetId === 'mars'
                ? t('vip.quickLandMars')
                : surfaceTargetId === 'moon'
                ? t('vip.quickLandMoon')
                : surfaceTargetId === 'europa'
                ? t('cosmic.landEuropaTitle')
                : surfaceTargetId === 'titan'
                ? t('cosmic.landTitanTitle')
                : `${copy.landOnPrefix} ${localized.name}`}
            </span>
          </button>
          {data.id === 'mars' && (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="quick-action-terraform-mars"
                onClick={() => {
                  AudioManager.getInstance().playUIClick();
                  ModeOrchestrator.getInstance().enterCosmicLab('mars_terraform');
                }}
                className="w-full py-2 px-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-[11px] font-bold flex items-center justify-center space-x-1.5 shadow-lg shadow-emerald-500/20 border border-emerald-400/40 transition-all cursor-pointer"
              >
                <Globe2 className="w-3.5 h-3.5 text-emerald-100 shrink-0" />
                <span className="truncate">{t('cosmic.marsTerraformTitle')}</span>
              </button>
              <button
                type="button"
                data-testid="target-bridge-mars-colony"
                onClick={() => {
                  AudioManager.getInstance().playUIClick();
                  ModeOrchestrator.getInstance().enterSpaceGame('mars_colony');
                }}
                className="w-full py-2 px-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-white text-[11px] font-bold flex items-center justify-center space-x-1.5 shadow-lg shadow-orange-500/20 border border-amber-400/40 transition-all cursor-pointer"
              >
                <Gamepad2 className="w-3.5 h-3.5 text-amber-100 shrink-0" />
                <span className="truncate">{copy.marsColony}</span>
              </button>
            </div>
          )}
          {(data.id === 'moon' || data.id === 'mars' || data.id === 'titan') && (
            <button
              type="button"
              data-testid="target-launch-edl-descent"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                const missionId =
                  data.id === 'moon'
                    ? 'apollo_artemis_lunar'
                    : data.id === 'mars'
                    ? 'mars_skycrane_edl'
                    : 'titan_huygens_chute';
                useAppStore.getState().setEdlMissionId(missionId);
                ModeOrchestrator.getInstance().enterCosmicLab('edl_descent');
              }}
              className="w-full py-1.5 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-100 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Rocket className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">
                {data.id === 'moon'
                  ? copy.edlMoon
                  : data.id === 'mars'
                  ? copy.edlMars
                  : copy.edlTitan}
              </span>
            </button>
          )}
          {(data.id === 'europa' || data.id === 'enceladus' || data.id === 'titan') && (
            <button
              type="button"
              data-testid="target-launch-cryo-ocean"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                const world = data.id as 'europa' | 'enceladus' | 'titan';
                useAppStore.getState().setCryoWorldId(world);
                useAppStore.getState().setCryoBioSubMode('cryo_ocean_dive');
                ModeOrchestrator.getInstance().enterCosmicLab('subsurface_cryo_ocean');
              }}
              className="w-full py-1.5 px-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-cyan-100 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Waves className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span className="truncate">{copy.cryoOceanLaunch}</span>
            </button>
          )}
        </div>
      )}

      {/* Planet -> 3D Space Game Bridge */}
      {(data.id === 'saturn' ||
        data.id === 'europa' ||
        data.id === 'enceladus' ||
        data.id === 'io' ||
        data.id === 'earth' ||
        data.id === 'iss' ||
        data.id === 'moon') && (
        <button
          type="button"
          data-testid={`target-bridge-game-${data.id}`}
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            const targetGame =
              data.id === 'saturn'
                ? 'orbital_racing'
                : data.id === 'europa' || data.id === 'enceladus' || data.id === 'io'
                ? 'jetpack_odyssey'
                : data.id === 'iss'
                ? 'zero_g_rescue'
                : 'starship_fleet';
            ModeOrchestrator.getInstance().enterSpaceGame(targetGame);
          }}
          className="w-full py-1.5 px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/35 text-cyan-200 text-[11px] font-bold flex items-center justify-center space-x-1.5 transition-all cursor-pointer"
        >
          <Gamepad2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <span className="truncate">
            {data.id === 'saturn'
              ? copy.gameSaturn
              : data.id === 'europa' || data.id === 'enceladus' || data.id === 'io'
              ? copy.gameIceMoon
              : data.id === 'iss'
              ? copy.gameIss
              : copy.gameEarth}
          </span>
        </button>
      )}

      {data.id === 'saturn' && (
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              ModeOrchestrator.getInstance().exitAllModes();
              CinematicDirector.getInstance().enterCinemaMode('RING_SKI');
            }}
            className="py-2 px-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-yellow-500 hover:from-amber-500 hover:to-yellow-400 text-slate-950 text-[11px] font-bold flex items-center justify-center space-x-1.5 border border-amber-300/50 transition-all cursor-pointer"
          >
            <Film className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t('vip.quickRingSki')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              AudioManager.getInstance().playWarpDrive();
              ModeOrchestrator.getInstance().exitAllModes();
              setInExoSystem(true);
            }}
            className="py-2 px-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-[11px] font-bold flex items-center justify-center space-x-1.5 border border-cyan-400/40 transition-all cursor-pointer"
          >
            <Waves className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t('vip.quickWormhole')}</span>
          </button>
        </div>
      )}

      {data.id === 'jupiter' && (
        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              ModeOrchestrator.getInstance().exitAllModes();
              CinematicDirector.getInstance().enterCinemaMode('SLINGSHOT');
            }}
            className="py-1.5 px-2 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-500 hover:from-indigo-500 hover:to-purple-400 text-white text-[10.5px] font-bold flex items-center justify-center space-x-1 shadow-lg shadow-purple-500/20 border border-purple-400/40 transition-all cursor-pointer"
          >
            <Film className="w-3 h-3 text-purple-200 shrink-0" />
            <span className="truncate">{t('vip.quickSlingshot')}</span>
          </button>
          <button
            type="button"
            data-testid="quick-action-cutaway-jupiter"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              useAppStore.getState().setCutawayBody('jupiter');
              ModeOrchestrator.getInstance().enterCosmicLab('planetary_cutaway');
            }}
            className="py-1.5 px-2 rounded-xl bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/40 text-orange-200 text-[10.5px] font-bold flex items-center justify-center space-x-1 transition-all cursor-pointer"
          >
            <Layers className="w-3 h-3 shrink-0" />
            <span className="truncate">{copy.jupiterCutaway}</span>
          </button>
        </div>
      )}

      {data.id === 'sun' && (
        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="quick-action-dyson"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                useAppStore.getState().setDysonMode('dyson_swarm');
                ModeOrchestrator.getInstance().enterCosmicLab('dyson_megastructure');
              }}
              className="py-2 px-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-200 text-[11px] font-bold flex items-center justify-center space-x-1.5 transition-all cursor-pointer"
            >
              <Atom className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{copy.dysonSwarm}</span>
            </button>
            <button
              type="button"
              data-testid="quick-action-cutaway-sun"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                useAppStore.getState().setCutawayBody('sun');
                ModeOrchestrator.getInstance().enterCosmicLab('planetary_cutaway');
              }}
              className="py-2 px-2.5 rounded-xl bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/45 text-orange-200 text-[11px] font-bold flex items-center justify-center space-x-1.5 transition-all cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{copy.solarCutaway}</span>
            </button>
          </div>

          {/* Sun Heliophysics (6 SDO/HMI channels, 22y Hale Cycle, 4-zone Cutaway, P-modes) & Parker Spiral */}
          <div
            data-testid="sun-heliophysics-panel"
            className="p-2.5 rounded-xl bg-slate-950/75 border border-amber-400/30 space-y-2 text-[10.5px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-amber-300 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{t('planetScience.solarHelioPanelTitle')}</span>
              </span>
              <span className="font-mono text-[9.5px] text-amber-200">
                {solarCycleSummary.halePolaritySign > 0 ? '+B (N+)' : '−B (N−)'}
              </span>
            </div>

            <div className="space-y-1">
              <div className="text-[9.5px] font-mono text-slate-400">{t('planetScience.solarChannelLabel')}</div>
              <div className="grid grid-cols-2 gap-1">
                {SOLAR_CHANNELS.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    data-testid={`solar-channel-${ch.id}`}
                    onClick={() => {
                      AudioManager.getInstance().playUIClick();
                      setSolarChannel(ch.id as SolarChannelId);
                    }}
                    className={`px-2 py-1 rounded-lg border text-left text-[9.5px] font-medium truncate transition cursor-pointer ${
                      solarChannel === ch.id
                        ? 'bg-amber-500/25 border-amber-400/65 text-amber-100 font-bold'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {language === 'vi' ? ch.labelVi : ch.labelEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[9.5px] text-slate-300">
                <span>{t('planetScience.solarCycleLabel')}</span>
                <span className="font-mono text-amber-300">
                  {solarCycleSummary.cyclePhase22Yr.toFixed(1)} yr
                  {solarCycleYear === null ? ' (Auto)' : ''}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="range"
                  data-testid="solar-cycle-year-slider"
                  aria-label={t('planetScience.solarCycleLabel')}
                  min={0}
                  max={22}
                  step={0.5}
                  value={solarCycleYear ?? solarCycleSummary.cyclePhase22Yr}
                  onChange={(e) => setSolarCycleYear(Number(e.target.value))}
                  className="flex-1 accent-amber-400 cursor-pointer"
                />
                {solarCycleYear !== null && (
                  <button
                    type="button"
                    onClick={() => setSolarCycleYear(null)}
                    className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-mono text-slate-200 cursor-pointer"
                  >
                    Auto
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[9.5px] font-mono text-slate-400">{t('planetScience.solarCutawayLabel')}</div>
              <div className="grid grid-cols-3 gap-1">
                {([0, 90, 180] as SolarCutawayAngle[]).map((ang) => (
                  <button
                    key={ang}
                    type="button"
                    data-testid={`solar-cutaway-${ang}-btn`}
                    onClick={() => {
                      AudioManager.getInstance().playUIClick();
                      setSolarCutawayAngleDeg(ang);
                    }}
                    className={`py-1 rounded-lg border text-[10px] font-mono font-bold cursor-pointer ${
                      solarCutawayAngleDeg === ang
                        ? 'bg-orange-500/25 border-orange-400/65 text-orange-100'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {ang}°
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[9.5px] font-mono text-slate-400">{t('planetScience.solarPModeLabel')}</div>
              <div className="grid grid-cols-4 gap-1">
                {(['none', 'l2_m2', 'l6_m4', 'l12_m8'] as SolarHelioPMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    data-testid={`solar-pmode-${mode}`}
                    onClick={() => {
                      AudioManager.getInstance().playUIClick();
                      setSolarHelioPMode(mode);
                    }}
                    className={`py-1 rounded-lg border text-[9.5px] font-mono cursor-pointer ${
                      solarHelioPMode === mode
                        ? 'bg-sky-500/25 border-sky-400/65 text-sky-100 font-bold'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {mode === 'none' ? 'Off' : mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-1 border-t border-white/10 space-y-1.5">
              <button
                type="button"
                data-testid="parker-spiral-toggle"
                aria-pressed={parkerSpiralEnabled}
                onClick={() => {
                  AudioManager.getInstance().playUIClick();
                  setParkerSpiralEnabled(!parkerSpiralEnabled);
                }}
                className={`w-full py-1.5 px-2.5 rounded-lg border text-[10px] font-bold flex items-center justify-between cursor-pointer ${
                  parkerSpiralEnabled
                    ? 'bg-cyan-500/25 border-cyan-400/65 text-cyan-100'
                    : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                }`}
              >
                <span>{t('planetScience.parkerSpiralToggle')}</span>
                <span className="font-mono">{parkerSpiralEnabled ? copy.onLabel : copy.offLabel}</span>
              </button>

              <div>
                <div className="flex justify-between text-[9.5px] text-slate-300">
                  <span>{t('planetScience.solarWindSpeedLabel')}</span>
                  <span className="font-mono text-cyan-300">{solarWindSpeedKms} km/s</span>
                </div>
                <input
                  type="range"
                  data-testid="solar-wind-speed-slider"
                  aria-label={t('planetScience.solarWindSpeedLabel')}
                  min={300}
                  max={900}
                  step={25}
                  value={solarWindSpeedKms}
                  onChange={(e) => setSolarWindSpeedKms(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[9.5px] text-slate-300">
                  <span>{t('planetScience.hcsTiltLabel')}</span>
                  <span className="font-mono text-amber-300">{hcsTiltDeg}°</span>
                </div>
                <input
                  type="range"
                  data-testid="hcs-tilt-slider"
                  aria-label={t('planetScience.hcsTiltLabel')}
                  min={7}
                  max={65}
                  step={1}
                  value={hcsTiltDeg}
                  onChange={(e) => setHcsTiltDeg(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {data.id === 'blackhole' && (
        <div className="grid grid-cols-1 gap-1.5">
          <button
            type="button"
            data-testid="quick-action-relativity"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              useAppStore.getState().setRelativityTab('dilation_lensing');
              ModeOrchestrator.getInstance().enterCosmicLab('relativity_lab');
            }}
            className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-lg shadow-violet-500/25 border border-violet-400/40 transition-all cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-violet-100 shrink-0" />
            <span>{t('cosmic.relativityTitle')}</span>
          </button>
          <button
            type="button"
            data-testid="target-launch-multi-messenger"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              useAppStore.getState().setMultiMessengerSubMode('eht_vlbi');
              ModeOrchestrator.getInstance().enterCosmicLab('multi_messenger');
            }}
            className="w-full py-1.5 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-100 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate">{copy.multiMessengerBlackhole}</span>
          </button>
        </div>
      )}

      {(isComet || data.type === 'asteroid') && (
        <div className="grid grid-cols-1 gap-1.5">
          {isComet && (
            <button
              type="button"
              data-testid="quick-action-comet-perihelion"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                useAppStore.getState().setAlignmentScanMode('perihelion');
                ModeOrchestrator.getInstance().toggleAlignmentObservatory(true, data.id);
              }}
              className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-cyan-600 to-amber-500 hover:from-cyan-500 hover:to-amber-400 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-lg shadow-cyan-500/20 border border-cyan-300/40 transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{copy.cometPerihelion}</span>
            </button>
          )}
          <button
            type="button"
            data-testid="target-launch-comet-bolide"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              useAppStore
                .getState()
                .setCometBolideSubMode(data.type === 'asteroid' ? 'bolide_entry' : 'comet_nucleus');
              ModeOrchestrator.getInstance().enterCosmicLab('comet_bolide');
            }}
            className="w-full py-1.5 px-3 rounded-xl bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/45 text-orange-100 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5 text-orange-300 shrink-0" />
            <span className="truncate">
              {data.type === 'asteroid' ? copy.cometBolideAsteroid : copy.cometBolideComet}
            </span>
          </button>
        </div>
      )}

      {data.id === 'pulsar' && (
        <div className="grid grid-cols-1 gap-1.5">
          <button
            type="button"
            data-testid="quick-action-magnetar"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              ModeOrchestrator.getInstance().enterCosmicLab('magnetar_frb');
            }}
            className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-fuchsia-600 to-cyan-600 hover:from-fuchsia-500 hover:to-cyan-500 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-lg shadow-fuchsia-500/20 border border-fuchsia-400/40 transition-all cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>{t('cosmic.magnetarTitle')}</span>
          </button>
          <button
            type="button"
            data-testid="target-launch-multi-messenger"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              useAppStore.getState().setMultiMessengerSubMode('gw_sky_triangulation');
              ModeOrchestrator.getInstance().enterCosmicLab('multi_messenger');
            }}
            className="w-full py-1.5 px-3 rounded-xl bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/45 text-purple-100 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5 text-purple-300 shrink-0" />
            <span className="truncate">{copy.multiMessengerPulsar}</span>
          </button>
        </div>
      )}

      {(data.id === 'voyager1' || data.id === 'voyager2') && (
        <button
          type="button"
          data-testid="quick-action-heliosphere"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            ModeOrchestrator.getInstance().enterCosmicLab('heliosphere_voyager');
          }}
          className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-sky-600 hover:from-emerald-500 hover:to-sky-500 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-lg shadow-emerald-500/20 border border-emerald-400/40 transition-all cursor-pointer"
        >
          <Radio className="w-3.5 h-3.5 shrink-0" />
          <span>{t('cosmic.heliosphereTitle')}</span>
        </button>
      )}

      {data.type === 'dwarf_planet' && (
        <button
          type="button"
          data-testid="quick-action-multispectral"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            ModeOrchestrator.getInstance().toggleScienceMode(true, 'infrared');
          }}
          className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-cyan-600 to-amber-600 hover:from-cyan-500 hover:to-amber-500 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-lg shadow-cyan-500/20 border border-cyan-400/40 transition-all cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>{t('cosmic.multiSpectralTitle')}</span>
        </button>
      )}

      {/* Live Planetary Surface & Atmospheric Events Panel */}
      {bodyEvents.length > 0 && activeEvent && (
        <section data-testid="planetary-events-section" className="pt-1.5 border-t border-white/10 space-y-1.5">
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              data-testid="planetary-events-toggle"
              aria-expanded={isEventsOpen}
              aria-controls="planetary-events-panel-body"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                onToggleEvents();
              }}
              className="flex-1 min-w-0 flex items-center justify-between px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              <span className="flex items-center space-x-1.5 min-w-0">
                <Activity className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{copy.liveSurfaceEvents}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 shrink-0">
                  {bodyEvents.length}
                </span>
              </span>
              {isEventsOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
              )}
            </button>

            <button
              type="button"
              data-testid="planetary-events-active-toggle"
              aria-pressed={planetaryEventsEnabled}
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                setPlanetaryEventsEnabled(!planetaryEventsEnabled);
              }}
              className={`px-2 py-1 rounded-xl text-[10px] font-bold font-mono border transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                planetaryEventsEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                  : 'bg-slate-800/70 text-slate-400 border-white/10'
              }`}
            >
              {planetaryEventsEnabled ? copy.onLabel : copy.offLabel}
            </button>
          </div>

          {isEventsOpen && (
            <div id="planetary-events-panel-body" className="space-y-1.5">
              <div className="flex flex-col gap-1">
                {bodyEvents.map((ev) => {
                  const isActive = ev.id === activeEvent.id;
                  const isSurfaceRecommended = ev.recommendedView === 'surface';
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      data-testid={`planetary-event-chip-${ev.id}`}
                      aria-pressed={isActive}
                      onClick={() => {
                        if (!useAppStore.getState().planetaryEventsEnabled) {
                          setPlanetaryEventsEnabled(true);
                        }
                        setSelectedPlanetaryEventId(ev.id);
                        if (isSurfaceRecommended) {
                          AudioManager.getInstance().playWarpDrive();
                          useAppStore.getState().setSelectedLandingSiteId(null);
                          useAppStore.getState().setAerostatBodyId(null);
                          ModeOrchestrator.getInstance().enterEventSurface(ev.id);
                        } else {
                          AudioManager.getInstance().playUIClick();
                          CameraManager.getInstance().focusPlanetHotspot(data.id, ev.latDeg, ev.lonDeg, {
                            frameMode: ev.frameMode,
                            superRotation: ev.superRotation,
                            archetype: ev.archetype,
                          });
                        }
                      }}
                      className={`w-full justify-between px-2 py-1 rounded-lg text-[10px] font-medium flex items-center gap-1.5 border transition-all cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                        isActive
                          ? 'bg-sky-500/25 text-white border-sky-400/60 shadow-sm shadow-sky-500/20'
                          : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10'
                      }`}
                    >
                      <span className="flex items-center space-x-1.5 min-w-0">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: ev.primaryColor,
                            boxShadow: `0 0 6px ${ev.primaryColor}`,
                          }}
                        />
                        <span className="truncate">{language === 'vi' ? ev.titleVi : ev.titleEn}</span>
                      </span>
                      <span
                        data-testid={`planetary-event-view-badge-${ev.id}`}
                        className={`shrink-0 px-1.5 py-0.5 rounded-full text-[9px] font-semibold border whitespace-nowrap ${
                          isSurfaceRecommended
                            ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35'
                            : 'bg-sky-500/15 text-sky-200 border-sky-400/30'
                        }`}
                      >
                        {isSurfaceRecommended ? copy.surfaceBadge : copy.orbitalBadge}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="p-1.5 rounded-xl bg-black/35 border border-white/10 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[11px] font-bold text-white leading-snug min-w-0">
                    {language === 'vi' ? activeEvent.titleVi : activeEvent.titleEn}
                  </h3>
                  <span className="text-[9.5px] font-mono text-sky-300 bg-sky-500/15 border border-sky-400/30 px-1.5 py-0.5 rounded-md shrink-0 whitespace-nowrap">
                    {language === 'vi' ? activeEvent.metricValueVi : activeEvent.metricValueEn}
                  </span>
                </div>
                <p className="text-[10.5px] text-slate-300 leading-snug">
                  {language === 'vi' ? activeEvent.summaryVi : activeEvent.summaryEn}
                </p>
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                  <span>{language === 'vi' ? activeEvent.metricLabelVi : activeEvent.metricLabelEn}</span>
                  <span>
                    {`${Math.abs(activeEvent.latDeg).toFixed(0)}°${activeEvent.latDeg >= 0 ? 'N' : 'S'} · ${Math.abs(
                      activeEvent.lonDeg
                    ).toFixed(0)}°${activeEvent.lonDeg >= 0 ? 'E' : 'W'}`}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    data-testid="planetary-event-focus-btn"
                    onClick={() => {
                      if (!useAppStore.getState().planetaryEventsEnabled) {
                        setPlanetaryEventsEnabled(true);
                      }
                      setSelectedPlanetaryEventId(activeEvent.id);
                      AudioManager.getInstance().playUIClick();
                      CameraManager.getInstance().focusPlanetHotspot(data.id, activeEvent.latDeg, activeEvent.lonDeg, {
                        frameMode: activeEvent.frameMode,
                        superRotation: activeEvent.superRotation,
                        archetype: activeEvent.archetype,
                      });
                    }}
                    className="py-1.5 px-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 text-[10.5px] font-bold flex items-center justify-center space-x-1 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                  >
                    <Crosshair className="w-3 h-3 shrink-0" />
                    <span className="truncate">{copy.focusHotspot}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="planetary-event-burst-btn"
                    onClick={() => {
                      if (!useAppStore.getState().planetaryEventsEnabled) {
                        setPlanetaryEventsEnabled(true);
                      }
                      setSelectedPlanetaryEventId(activeEvent.id);
                      triggerPlanetaryEventBurst(activeEvent.id);
                      AudioManager.getInstance().playPlanetaryEventCue(activeEvent.archetype);
                      const cam = CameraManager.getInstance();
                      if (
                        !cam.isViewingHotspot(data.id, activeEvent.latDeg, activeEvent.lonDeg, {
                          frameMode: activeEvent.frameMode,
                          superRotation: activeEvent.superRotation,
                          archetype: activeEvent.archetype,
                        })
                      ) {
                        cam.focusPlanetHotspot(data.id, activeEvent.latDeg, activeEvent.lonDeg, {
                          frameMode: activeEvent.frameMode,
                          superRotation: activeEvent.superRotation,
                          archetype: activeEvent.archetype,
                        });
                      }
                    }}
                    className="py-1.5 px-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-200 text-[10.5px] font-bold flex items-center justify-center space-x-1 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                  >
                    <Zap className="w-3 h-3 shrink-0" />
                    <span className="truncate">{copy.triggerSurge}</span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="planetary-event-dive-btn"
                  onClick={() => {
                    AudioManager.getInstance().playWarpDrive();
                    useAppStore.getState().setSelectedLandingSiteId(null);
                    useAppStore.getState().setAerostatBodyId(null);
                    ModeOrchestrator.getInstance().enterEventSurface(activeEvent.id);
                  }}
                  className="w-full py-1.5 px-2.5 rounded-lg bg-gradient-to-r from-emerald-600/85 via-cyan-600/85 to-sky-600/85 hover:from-emerald-500 hover:to-sky-500 border border-cyan-300/45 text-white text-[10.5px] font-bold flex items-center justify-center space-x-1.5 shadow-md shadow-cyan-500/15 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70"
                >
                  <Eye className="w-3.5 h-3.5 shrink-0 text-cyan-100" />
                  <span className="truncate">{copy.diveSurfaceStage}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-1.5 text-[10px]">
                <span className="text-slate-400 font-medium shrink-0">{copy.intensityLabel}</span>
                <div className="grid grid-cols-3 gap-1 flex-1 max-w-[196px]">
                  {(
                    [
                      { id: 'low', val: 0.6, label: copy.intensityLow },
                      { id: 'normal', val: 1.0, label: copy.intensityStd },
                      { id: 'extreme', val: 1.6, label: copy.intensityMax },
                    ] as const
                  ).map((preset) => {
                    const selected = Math.abs(planetaryEventIntensity - preset.val) < 0.05;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`planetary-event-intensity-${preset.id}`}
                        aria-pressed={selected}
                        onClick={() => {
                          AudioManager.getInstance().playUIClick();
                          setPlanetaryEventIntensity(preset.val);
                        }}
                        className={`py-1 px-1.5 rounded-md font-semibold border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                          selected
                            ? 'bg-sky-500/25 text-sky-200 border-sky-400/50'
                            : 'bg-white/5 hover:bg-white/10 text-slate-400 border-white/10'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </>
  );
};
