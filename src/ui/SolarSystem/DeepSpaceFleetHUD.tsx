import React, { useEffect, useMemo, useState } from 'react';
import { Radio, Crosshair, Zap, Sun, Flame, Eye, EyeOff, X, ChevronLeft, ChevronRight, Satellite } from 'lucide-react';
import {
  HISTORIC_PROBE_IDS,
  type HistoricProbeId,
  type HistoricProbeTelemetry,
  SpacecraftEphemeris,
} from '@/engine/ephemeris/SpacecraftEphemeris';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { CameraManager } from '@/engine/camera/CameraManager';
import { useAppStore } from '@/stores/useAppStore';
import { useTranslation } from '@/i18n';

export interface DeepSpaceFleetHUDProps {
  selectedProbeId?: HistoricProbeId | null;
  povLockedId?: HistoricProbeId | null;
  onSelectProbe?: (id: HistoricProbeId) => void;
  onLockPov?: (id: HistoricProbeId) => void;
  showTrails?: boolean;
  onToggleTrails?: () => void;
  onClose?: () => void;
}

export const DeepSpaceFleetHUD: React.FC<DeepSpaceFleetHUDProps> = ({
  selectedProbeId: externalSelectedId,
  povLockedId: externalPovId,
  onSelectProbe,
  onLockPov,
  showTrails = true,
  onToggleTrails,
  onClose,
}) => {
  const { isVietnamese: isVi } = useTranslation();
  const [internalSelectedId, setInternalSelectedId] = useState<HistoricProbeId>('parker_solar_probe');
  const [internalPovId, setInternalPovId] = useState<HistoricProbeId | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [tick, setTick] = useState(0);

  const selectedId = externalSelectedId ?? internalSelectedId;
  const povLockedId = externalPovId ?? internalPovId;

  // Throttle live telemetry polling to <= 4 Hz (250 ms)
  useEffect(() => {
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 10000);
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  const fleetTelemetry = useMemo<HistoricProbeTelemetry[]>(() => {
    void tick;
    const ephem = SpacecraftEphemeris.getInstance();
    const simTime = SimulationClock.getInstance().simulationTime;
    return HISTORIC_PROBE_IDS.map((id) => ephem.getHistoricProbeTelemetry(id, simTime));
  }, [tick]);

  const activeProbe =
    fleetTelemetry.find((p) => p.id === selectedId) ?? fleetTelemetry[0];

  const handleSelect = (id: HistoricProbeId) => {
    setInternalSelectedId(id);
    onSelectProbe?.(id);
  };

  const handlePovLock = (id: HistoricProbeId) => {
    setInternalSelectedId(id);
    setInternalPovId(id);
    if (onLockPov) {
      onLockPov(id);
      return;
    }
    // Safe fallback integration with CameraManager & app store
    useAppStore.getState().setTargetId(id);
    CameraManager.getInstance().focusPlanet(id);
  };

  if (collapsed) {
    return (
      <div
        data-testid="deep-space-fleet-hud"
        className="fixed right-3 top-20 z-30 pointer-events-auto"
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="glass-panel px-3 py-2 rounded-xl border border-cyan-500/30 bg-slate-950/85 backdrop-blur-md text-xs font-mono text-cyan-300 flex items-center gap-1.5 shadow-xl cursor-pointer hover:bg-slate-900"
        >
          <ChevronLeft className="w-4 h-4" />
          <Satellite className="w-3.5 h-3.5" />
          <span>{isVi ? 'Hạm Đội 7 Tàu' : '7-Probe Fleet'}</span>
        </button>
      </div>
    );
  }

  return (
    <aside
      data-testid="deep-space-fleet-hud"
      className="fixed right-2.5 sm:right-4 top-16 sm:top-20 z-30 w-[calc(100vw-20px)] max-w-[330px] max-h-[calc(100vh-140px)] flex flex-col glass-panel rounded-2xl border border-cyan-500/30 bg-slate-950/90 backdrop-blur-xl shadow-2xl pointer-events-auto font-mono text-slate-100 overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10 bg-slate-900/60">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400 shrink-0">
            <Radio className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold tracking-wider uppercase text-cyan-300 truncate">
              {isVi ? 'Mạng Lưới Tàu Thám Hiểm' : 'Deep Space Fleet (7)'}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {isVi ? 'Đo Lường RTG & Khóa Camera POV' : 'DSN Telemetry & POV Camera Lock'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {onToggleTrails && (
            <button
              type="button"
              data-testid="fleet-toggle-trails"
              onClick={onToggleTrails}
              className={`p-1.5 rounded-lg border text-[10px] cursor-pointer transition-colors ${
                showTrails
                  ? 'border-cyan-400/40 bg-cyan-500/20 text-cyan-300'
                  : 'border-white/10 bg-slate-800/70 text-slate-400'
              }`}
              title={isVi ? 'Hiện/Ẩn Quỹ Đạo Tàu' : 'Toggle Probe Trails'}
            >
              {showTrails ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
            title={isVi ? 'Thu gọn' : 'Collapse'}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          {onClose && (
            <button
              type="button"
              data-testid="fleet-hud-close"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
              title={isVi ? 'Đóng' : 'Close'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Probe Selector Pills */}
      <div className="p-2 grid grid-cols-1 gap-1.5 overflow-y-auto max-h-[250px] border-b border-white/10">
        {fleetTelemetry.map((probe) => {
          const isSel = probe.id === activeProbe.id;
          const isPov = probe.id === povLockedId;
          return (
            <div
              key={probe.id}
              data-testid={`fleet-card-${probe.id}`}
              onClick={() => handleSelect(probe.id)}
              className={`px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                isSel
                  ? 'border-cyan-400/50 bg-cyan-950/50 shadow-inner'
                  : 'border-white/5 bg-slate-900/50 hover:bg-slate-800/70'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: probe.accentColor }}
                  />
                  <span className="text-[11px] font-bold text-white truncate">
                    {isVi ? probe.nameVi : probe.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                  <span>{probe.distanceAU} AU</span>
                  <span>•</span>
                  <span className="text-emerald-300">{probe.speedKms} km/s</span>
                  <span>•</span>
                  <span className={probe.powerSource === 'RTG' ? 'text-amber-300' : 'text-sky-300'}>
                    {probe.powerSource} {probe.powerWatts}W
                  </span>
                </div>
              </div>

              <button
                type="button"
                data-testid={`fleet-pov-${probe.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handlePovLock(probe.id);
                }}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                  isPov
                    ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                    : 'bg-slate-800 hover:bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                }`}
                title={isVi ? 'Khóa góc nhìn POV vào tàu' : 'Lock POV camera to spacecraft'}
              >
                <Crosshair className="w-3 h-3" />
                <span>POV</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Selected Probe Deep Telemetry Detail */}
      <div className="p-3 bg-slate-950/60 space-y-2 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="font-bold text-white text-xs">
              {isVi ? activeProbe.nameVi : activeProbe.name}
            </div>
            <div className="text-[10px] text-cyan-300">
              {activeProbe.agency} • {activeProbe.launchYear} •{' '}
              {isVi ? activeProbe.targetRegionVi : activeProbe.targetRegion}
            </div>
          </div>
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold border border-emerald-500/30">
            {activeProbe.status}
          </span>
        </div>

        <p className="text-[10px] text-slate-300 font-sans leading-relaxed">
          {isVi ? activeProbe.descriptionVi : activeProbe.description}
        </p>

        {/* Power / RTG / Thermal Meter */}
        <div className="p-2 rounded-xl bg-slate-900/80 border border-white/10 space-y-1.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="flex items-center gap-1 text-slate-300">
              {activeProbe.powerSource === 'RTG' ? (
                <Flame className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-sky-400" />
              )}
              <span>
                {activeProbe.powerSource === 'RTG'
                  ? isVi
                    ? 'Lò Hạt Nhân Pu-238 RTG'
                    : 'Pu-238 RTG Output'
                  : isVi
                  ? 'Pin Mặt Trời'
                  : 'Solar Array Output'}
              </span>
            </span>
            <span className="font-bold text-white">
              {activeProbe.powerWatts} W ({activeProbe.powerHealthPct}%)
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                activeProbe.powerSource === 'RTG' ? 'bg-amber-400' : 'bg-sky-400'
              }`}
              style={{ width: `${activeProbe.powerHealthPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
            <span className="flex items-center gap-1">
              <Zap className="w-3 h-3 text-emerald-400" />
              {isVi ? 'Trễ Tín Hiệu DSN:' : 'One-Way Light:'}{' '}
              <strong className="text-slate-200">{activeProbe.signalDelayMin} min</strong>
            </span>
            {activeProbe.rtgTempC !== undefined && (
              <span>
                RTG: <strong className="text-amber-300">{activeProbe.rtgTempC}°C</strong>
              </span>
            )}
            {activeProbe.heatShieldTempC !== undefined && (
              <span>
                TPS: <strong className="text-orange-300">{activeProbe.heatShieldTempC}°C</strong>
              </span>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};

export default DeepSpaceFleetHUD;
