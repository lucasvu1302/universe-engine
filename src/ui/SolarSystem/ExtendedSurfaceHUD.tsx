import React, { useEffect, useState } from 'react';
import {
  ArrowUpCircle,
  Compass,
  Gauge,
  Scan,
  Sun,
  Thermometer,
  Wind,
  Car,
  Plane,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useTranslation } from '@/i18n';
import {
  type RockLaserSample,
  type SurfaceVehicleMode,
  setSurfaceVehicleTouchLift,
  setSurfaceVehicleTouchMove,
  triggerSurfaceVehicleLaserScan,
} from '@/entities/Surfaces/SurfaceExplorerVehicle';
import {
  EXTENDED_SURFACE_META,
  type ExtendedSurfaceId,
  getExtendedSurfaceBridgeSample,
  setExtendedSurfaceSolarElevation,
  setExtendedSurfaceVehicleMode,
  subscribeExtendedSurfaceBridge,
} from '@/scenes/Surfaces/ExtendedSurfacesScene';

export interface ExtendedSurfaceHUDProps {
  surfaceId: ExtendedSurfaceId;
  onTakeoff: () => void;
  vehicleMode?: SurfaceVehicleMode;
  onChangeVehicleMode?: (mode: SurfaceVehicleMode) => void;
}

export const ExtendedSurfaceHUD: React.FC<ExtendedSurfaceHUDProps> = ({
  surfaceId,
  onTakeoff,
  vehicleMode: externalMode,
  onChangeVehicleMode,
}) => {
  const { isVietnamese: isVi } = useTranslation();
  const meta = EXTENDED_SURFACE_META[surfaceId];

  const [internalMode, setInternalMode] = useState<SurfaceVehicleMode>(meta.defaultVehicle);
  const activeMode = externalMode ?? internalMode;
  const [sunDeg, setSunDeg] = useState<number>(28);
  const [autoSun, setAutoSun] = useState<boolean>(true);
  const [lastSample, setLastSample] = useState<RockLaserSample | null>(null);

  useEffect(() => {
    setInternalMode(meta.defaultVehicle);
  }, [meta.defaultVehicle, surfaceId]);

  useEffect(() => {
    const syncSample = () => {
      const sample = getExtendedSurfaceBridgeSample();
      if (sample && sample.worldId === surfaceId) {
        setLastSample(sample);
      }
    };
    return subscribeExtendedSurfaceBridge(syncSample);
  }, [surfaceId]);

  const handleModeSwitch = (mode: SurfaceVehicleMode) => {
    setInternalMode(mode);
    setExtendedSurfaceVehicleMode(mode);
    onChangeVehicleMode?.(mode);
  };

  const handleSunSlider = (val: number) => {
    setAutoSun(false);
    setSunDeg(val);
    setExtendedSurfaceSolarElevation(val);
  };

  const handleToggleAutoSun = () => {
    const next = !autoSun;
    setAutoSun(next);
    setExtendedSurfaceSolarElevation(next ? null : sunDeg);
  };

  const handleLaserScan = () => {
    triggerSurfaceVehicleLaserScan();
    setLastSample({
      worldId: surfaceId,
      x: 0,
      z: 0,
      elevationM: 0,
      elements:
        surfaceId === 'io'
          ? ['S₈ 44%', 'SO₂ 22%', 'MgO 19%']
          : surfaceId === 'enceladus'
          ? ['H₂O 91%', 'NaCl 4%', 'NH₃ 2%']
          : ['SiO₂ 46%', 'FeO 14%', 'N₂/CH₄'],
      mineralName: isVi ? 'Mẫu Quang Phổ Laser LIBS' : 'LIBS Spectroscopy Core Sample',
      mineralNameVi: 'Mẫu Quang Phổ Laser LIBS',
      albedo: 0.42,
      surfaceTempC: meta.tempC,
      hardnessMpa: 48,
      timestamp: Date.now(),
    });
  };

  return (
    <div
      data-testid={`extended-surface-hud-${surfaceId}`}
      className="fixed inset-0 pointer-events-none z-40 flex flex-col justify-between p-3 sm:p-4 md:p-6 select-none font-mono"
    >
      {/* Top Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto bg-black/75 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/15 flex items-center gap-2.5 shadow-xl min-w-0">
          <div className={`w-3 h-3 rounded-full animate-pulse shrink-0 ${meta.dotClass}`} />
          <div className="min-w-0">
            <div className="text-[10px] sm:text-xs text-slate-400 truncate">
              {isVi ? meta.titleVi : meta.title}
            </div>
            <div className="text-xs sm:text-sm font-bold text-white truncate">
              {isVi ? meta.subtitleVi : meta.subtitle}
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {/* Rover vs Rotorcraft Mode Switch */}
          <div className="flex items-center bg-slate-950/85 border border-white/15 rounded-xl p-0.5">
            <button
              type="button"
              data-testid="surface-mode-rover"
              onClick={() => handleModeSwitch('rover')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                activeMode === 'rover'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Car className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xe Tự Hành' : 'Rover'}</span>
            </button>
            <button
              type="button"
              data-testid="surface-mode-rotorcraft"
              onClick={() => handleModeSwitch('rotorcraft')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                activeMode === 'rotorcraft'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Plane className="w-3.5 h-3.5" />
              <span>{isVi ? 'Trực Thăng' : 'Rotorcraft'}</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="surface-takeoff-btn"
            onClick={() => {
              AudioManager.getInstance().playWarpDrive();
              onTakeoff();
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/85 hover:bg-sky-500 text-white text-xs font-semibold shadow-lg border border-sky-400/40 cursor-pointer"
          >
            <ArrowUpCircle className="w-4 h-4" />
            <span>{isVi ? 'Cất Cánh' : 'Ascend'}</span>
          </button>
        </div>
      </div>

      {/* Middle Right: Diurnal Solar Control & Rock-Laser Spectroscopy */}
      <div className="flex flex-col items-end gap-2 my-auto">
        <div className="pointer-events-auto bg-slate-950/85 backdrop-blur-md p-2.5 rounded-2xl border border-white/15 w-52 space-y-2 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1 text-amber-300 font-bold">
              <Sun className="w-3.5 h-3.5" />
              <span>{isVi ? 'Góc Mặt Trời' : 'Solar Diurnal'}</span>
            </span>
            <button
              type="button"
              onClick={handleToggleAutoSun}
              className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer ${
                autoSun ? 'bg-amber-500/30 text-amber-200' : 'bg-slate-800 text-slate-400'
              }`}
            >
              {autoSun ? 'AUTO' : `${sunDeg}°`}
            </button>
          </div>
          <input
            type="range"
            min={-10}
            max={65}
            value={sunDeg}
            onChange={(e) => handleSunSlider(Number(e.target.value))}
            aria-label={isVi ? 'Góc chiếu sáng Mặt Trời' : 'Solar elevation angle'}
            className="w-full accent-amber-400 h-1 bg-slate-800 rounded cursor-pointer"
          />
          <button
            type="button"
            data-testid="surface-laser-scan-btn"
            onClick={handleLaserScan}
            className="w-full py-1.5 px-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Scan className="w-3.5 h-3.5" />
            <span>{isVi ? 'Quét Laser Đá (F)' : 'Rock-Laser Scan (F)'}</span>
          </button>
          {lastSample && (
            <div className="p-1.5 rounded-lg bg-slate-900/90 border border-cyan-500/20 text-[10px] space-y-0.5">
              <div className="text-cyan-300 font-bold">{lastSample.mineralName}</div>
              <div className="text-slate-300">{lastSample.elements.join(' • ')}</div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Mobile Touch Pad + Environmental Telemetry */}
      <div className="flex flex-wrap items-end justify-between gap-2.5">
        <div className="pointer-events-auto bg-black/75 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/10 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <span className="flex items-center gap-1 text-slate-300">
            <Wind className="w-3.5 h-3.5 text-amber-400" />
            <strong className="text-white">{isVi ? meta.pressureLabelVi : meta.pressureLabel}</strong>
          </span>
          <span className="flex items-center gap-1 text-slate-300">
            <Thermometer className="w-3.5 h-3.5 text-rose-400" />
            <strong className="text-white">{meta.tempC} °C</strong>
          </span>
          <span className="flex items-center gap-1 text-slate-300">
            <Compass className="w-3.5 h-3.5 text-emerald-400" />
            <strong className="text-white">{meta.gravityG} g</strong>
          </span>
          <span className="flex items-center gap-1 text-slate-300">
            <Gauge className="w-3.5 h-3.5 text-sky-400" />
            <strong className="text-white">WASD / Touch</strong>
          </span>
        </div>

        {/* Touch D-Pad + Lift Controls */}
        <div className="pointer-events-auto flex items-center gap-2 bg-slate-950/80 backdrop-blur-md p-2 rounded-2xl border border-white/10">
          <div className="grid grid-cols-3 gap-1 w-24">
            <div />
            <button
              type="button"
              aria-label="Forward"
              onPointerDown={() => setSurfaceVehicleTouchMove(0, -1)}
              onPointerUp={() => setSurfaceVehicleTouchMove(0, 0)}
              onPointerLeave={() => setSurfaceVehicleTouchMove(0, 0)}
              className="p-1.5 rounded bg-slate-800 active:bg-cyan-500 text-white flex justify-center cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <div />
            <button
              type="button"
              aria-label="Left"
              onPointerDown={() => setSurfaceVehicleTouchMove(-1, 0)}
              onPointerUp={() => setSurfaceVehicleTouchMove(0, 0)}
              onPointerLeave={() => setSurfaceVehicleTouchMove(0, 0)}
              className="p-1.5 rounded bg-slate-800 active:bg-cyan-500 text-white flex justify-center cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Backward"
              onPointerDown={() => setSurfaceVehicleTouchMove(0, 1)}
              onPointerUp={() => setSurfaceVehicleTouchMove(0, 0)}
              onPointerLeave={() => setSurfaceVehicleTouchMove(0, 0)}
              className="p-1.5 rounded bg-slate-800 active:bg-cyan-500 text-white flex justify-center cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Right"
              onPointerDown={() => setSurfaceVehicleTouchMove(1, 0)}
              onPointerUp={() => setSurfaceVehicleTouchMove(0, 0)}
              onPointerLeave={() => setSurfaceVehicleTouchMove(0, 0)}
              className="p-1.5 rounded bg-slate-800 active:bg-cyan-500 text-white flex justify-center cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {activeMode === 'rotorcraft' && (
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onPointerDown={() => setSurfaceVehicleTouchLift(1)}
                onPointerUp={() => setSurfaceVehicleTouchLift(0)}
                onPointerLeave={() => setSurfaceVehicleTouchLift(0)}
                className="px-2 py-1 rounded bg-amber-500/30 border border-amber-400/50 text-[10px] font-bold text-amber-200 cursor-pointer"
              >
                LIFT+
              </button>
              <button
                type="button"
                onPointerDown={() => setSurfaceVehicleTouchLift(-1)}
                onPointerUp={() => setSurfaceVehicleTouchLift(0)}
                onPointerLeave={() => setSurfaceVehicleTouchLift(0)}
                className="px-2 py-1 rounded bg-slate-800 border border-white/15 text-[10px] font-bold text-slate-300 cursor-pointer"
              >
                DESC-
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ExtendedSurfaceHUD;
