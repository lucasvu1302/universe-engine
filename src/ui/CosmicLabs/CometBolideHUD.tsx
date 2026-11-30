import React, { useMemo } from 'react';
import { Flame, Orbit, Sparkles, Target, Volume2, X } from 'lucide-react';
import { AudioManager } from '@/engine/audio/AudioManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useTranslation } from '@/i18n';
import {
  BOLIDE_PRESETS,
  COMET_PRESETS,
  COMET_TARGET_IDS,
  METEOR_STREAM_IDS,
  METEOR_STREAM_SPECS,
  evaluatePhilaeAtTime,
  normalizeCometBolideSubMode,
  simulateBolideEntry,
  simulateCometNucleus,
  simulateMeteoroidStream,
  simulatePhilaeBounce,
  type BolideComposition,
  type CometBolideSubMode,
} from '@/simulation/cosmic/CometBolidePhysics';
import { useCometBolideStore } from '@/stores/labs/useCometBolideStore';

export interface CometBolideHUDProps {
  subMode?: CometBolideSubMode | 'nucleus_rosetta' | string;
  onSelectSubMode?: (mode: CometBolideSubMode) => void;
  onExit?: () => void;
  isVi?: boolean;
}

const SUB_MODE_LABELS: Record<CometBolideSubMode, { vi: string; en: string }> = {
  comet_nucleus: { vi: 'Nhân 67P & Philae', en: '67P Nucleus & Philae' },
  meteoroid_stream: { vi: 'Dải bụi Thiên thạch', en: 'Meteoroid Stream' },
  bolide_entry: { vi: 'Cầu lửa Bolide', en: 'Bolide Entry' },
};

export const CometBolideHUD: React.FC<CometBolideHUDProps> = ({
  subMode: propSubMode,
  onSelectSubMode,
  onExit,
  isVi: isViProp,
}) => {
  const { language } = useTranslation();
  const isVi = isViProp ?? language === 'vi';

  const storeSubMode = useCometBolideStore((s) => s.subMode);
  const activeSubMode = propSubMode ? normalizeCometBolideSubMode(propSubMode) : storeSubMode;

  const cometTargetId = useCometBolideStore((s) => s.cometTargetId);
  const solarDistanceAu = useCometBolideStore((s) => s.solarDistanceAu);
  const philaeActive = useCometBolideStore((s) => s.philaeActive);
  const philaeHarpoonsArmed = useCometBolideStore((s) => s.philaeHarpoonsArmed);
  const philaeElapsedS = useCometBolideStore((s) => s.philaeElapsedS);

  const meteorStreamId = useCometBolideStore((s) => s.meteorStreamId);
  const streamNodeOffsetDeg = useCometBolideStore((s) => s.streamNodeOffsetDeg);
  const streamFilamentDensity = useCometBolideStore((s) => s.streamFilamentDensity);

  const bolidePresetId = useCometBolideStore((s) => s.bolidePresetId);
  const bolideDiameterM = useCometBolideStore((s) => s.bolideDiameterM);
  const bolideVelocityKmS = useCometBolideStore((s) => s.bolideVelocityKmS);
  const bolideEntryAngleDeg = useCometBolideStore((s) => s.bolideEntryAngleDeg);
  const bolideComposition = useCometBolideStore((s) => s.bolideComposition);
  const bolideObserverRangeKm = useCometBolideStore((s) => s.bolideObserverRangeKm);

  const setSubMode = useCometBolideStore((s) => s.setSubMode);
  const setCometTargetId = useCometBolideStore((s) => s.setCometTargetId);
  const setSolarDistanceAu = useCometBolideStore((s) => s.setSolarDistanceAu);
  const triggerPhilaeDrop = useCometBolideStore((s) => s.triggerPhilaeDrop);
  const resetPhilae = useCometBolideStore((s) => s.resetPhilae);
  const setPhilaeHarpoonsArmed = useCometBolideStore((s) => s.setPhilaeHarpoonsArmed);
  const setMeteorStreamId = useCometBolideStore((s) => s.setMeteorStreamId);
  const setStreamNodeOffsetDeg = useCometBolideStore((s) => s.setStreamNodeOffsetDeg);
  const setStreamFilamentDensity = useCometBolideStore((s) => s.setStreamFilamentDensity);
  const selectBolidePreset = useCometBolideStore((s) => s.selectBolidePreset);
  const setBolideParam = useCometBolideStore((s) => s.setBolideParam);

  const cometPreset = COMET_PRESETS[cometTargetId];
  const cometSim = useMemo(
    () => simulateCometNucleus(cometTargetId, solarDistanceAu, 15),
    [cometTargetId, solarDistanceAu]
  );
  const philaeSim = useMemo(
    () => simulatePhilaeBounce(philaeHarpoonsArmed),
    [philaeHarpoonsArmed]
  );
  const philaeLive = useMemo(
    () => evaluatePhilaeAtTime(philaeSim, philaeElapsedS),
    [philaeSim, philaeElapsedS]
  );

  const streamSim = useMemo(
    () => simulateMeteoroidStream(meteorStreamId, streamNodeOffsetDeg, streamFilamentDensity),
    [meteorStreamId, streamNodeOffsetDeg, streamFilamentDensity]
  );

  const bolideSim = useMemo(
    () =>
      simulateBolideEntry({
        diameterM: bolideDiameterM,
        velocityKmS: bolideVelocityKmS,
        entryAngleDeg: bolideEntryAngleDeg,
        composition: bolideComposition,
        observerRangeKm: bolideObserverRangeKm,
      }),
    [bolideDiameterM, bolideVelocityKmS, bolideEntryAngleDeg, bolideComposition, bolideObserverRangeKm]
  );

  // SVG Light-Curve (M_v vs time) and Altitude Profile (120 -> 0 km energy deposition)
  const bolideCharts = useMemo(() => {
    const w = 260;
    const h = 62;
    const samples = bolideSim.samples;
    if (samples.length < 2) {
      return { w, h, magPoints: '', depPoints: '', maxDep: 1 };
    }
    const maxTime = Math.max(0.5, samples[samples.length - 1].timeS);
    const maxDep = Math.max(1, ...samples.map((s) => s.energyDepositionKtPerKm));

    const magPoints = samples
      .map((s) => {
        const x = (s.timeS / maxTime) * w;
        // Brighter M_v (e.g. -27) plots higher near y = 6, dim (+2) plots near y = h - 6
        const norm = Math.max(0, Math.min(1, (2 - s.visualMagnitudeMv) / 32));
        const y = h - 6 - norm * (h - 12);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    const depPoints = samples
      .map((s) => {
        // X = 120 -> 0 km left-to-right, Y = energy deposition kt/km
        const x = ((120 - s.altitudeKm) / 120) * w;
        const y = h - 6 - (s.energyDepositionKtPerKm / maxDep) * (h - 12);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    return { w, h, magPoints, depPoints, maxDep };
  }, [bolideSim]);

  const handleSelectMode = (mode: CometBolideSubMode) => {
    AudioManager.getInstance().playUIClick();
    setSubMode(mode);
    onSelectSubMode?.(mode);
  };

  const handleExit = () => {
    AudioManager.getInstance().playUIClick();
    if (onExit) onExit();
    else ModeOrchestrator.getInstance().exitCosmicLab();
  };

  return (
    <div
      data-testid="comet-bolide-hud"
      className="fixed inset-0 pointer-events-none z-40 flex flex-col justify-between p-2.5 sm:p-5 select-none"
    >
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-2 w-full">
        <div className="pointer-events-auto glass-panel-glow rounded-2xl border border-amber-400/35 bg-slate-950/88 px-3 sm:px-4 py-2 max-w-xl min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {isVi
                ? 'SAO CHỔI 67P · DẢI BỤI THIÊN THẠCH · CẦU LỬA BOLIDE'
                : 'COMET 67P · METEOROID STREAMS · BOLIDE ENTRY'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-0.5">
            <span className="text-xs sm:text-sm font-bold text-white">
              {isVi ? SUB_MODE_LABELS[activeSubMode].vi : SUB_MODE_LABELS[activeSubMode].en}
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200">
              {activeSubMode === 'comet_nucleus'
                ? `${solarDistanceAu.toFixed(2)} AU`
                : activeSubMode === 'meteoroid_stream'
                ? `ZHR ${streamSim.zhrPerHour.toFixed(0)}/hr`
                : `${bolideSim.airburstAltitudeKm.toFixed(1)} km`}
            </span>
          </div>
        </div>

        <button
          type="button"
          data-testid="cb-exit-btn"
          onClick={handleExit}
          className="pointer-events-auto flex items-center gap-1.5 px-3 py-2 rounded-xl glass-panel-glow border border-white/15 bg-slate-950/80 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
          <span>{isVi ? 'Thoát' : 'Exit'}</span>
        </button>
      </div>

      {/* Bottom Interactive Control Dock (mobile-safe max-h-[43dvh] so 390x844 never overlaps nav/zoom/timeline) */}
      <div className="pointer-events-auto w-full max-w-4xl mx-auto glass-panel-glow rounded-2xl border border-amber-400/25 bg-slate-950/90 p-2.5 sm:p-4 space-y-2.5 shadow-2xl max-h-[43dvh] sm:max-h-[54vh] overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar text-slate-100">
        {/* 3 Sub-Mode Tabs */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            data-testid="cb-tab-nucleus"
            onClick={() => handleSelectMode('comet_nucleus')}
            className={`px-2 py-1.5 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
              activeSubMode === 'comet_nucleus'
                ? 'bg-cyan-500/25 border-cyan-400/70 text-white'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            {isVi ? SUB_MODE_LABELS.comet_nucleus.vi : SUB_MODE_LABELS.comet_nucleus.en}
          </button>
          <button
            type="button"
            data-testid="cb-tab-stream"
            onClick={() => handleSelectMode('meteoroid_stream')}
            className={`px-2 py-1.5 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
              activeSubMode === 'meteoroid_stream'
                ? 'bg-violet-500/25 border-violet-400/70 text-white'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            {isVi ? SUB_MODE_LABELS.meteoroid_stream.vi : SUB_MODE_LABELS.meteoroid_stream.en}
          </button>
          <button
            type="button"
            data-testid="cb-tab-bolide"
            onClick={() => handleSelectMode('bolide_entry')}
            className={`px-2 py-1.5 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
              activeSubMode === 'bolide_entry'
                ? 'bg-amber-500/25 border-amber-400/70 text-white'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            {isVi ? SUB_MODE_LABELS.bolide_entry.vi : SUB_MODE_LABELS.bolide_entry.en}
          </button>
        </div>

        {/* Sub-Mode 1: Comet Nucleus */}
        {activeSubMode === 'comet_nucleus' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {COMET_TARGET_IDS.map((id) => {
                const spec = COMET_PRESETS[id];
                const active = id === cometTargetId;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`cb-comet-preset-${id}`}
                    onClick={() => {
                      AudioManager.getInstance().playUIClick();
                      setCometTargetId(id);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      active
                        ? 'bg-cyan-500/30 border-cyan-400/70 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {spec.designation}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Heliocentric distance + Marsden telemetry */}
              <div className="rounded-xl bg-black/45 border border-white/10 p-2.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">
                    {isVi ? 'Khoảng cách Mặt Trời r (AU)' : 'Heliocentric Distance r (AU)'}
                  </span>
                  <span data-testid="cb-solar-distance-readout" className="font-mono font-bold text-cyan-300">
                    {solarDistanceAu.toFixed(2)} AU ({cometSim.surfaceTempK} K)
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={4.0}
                  step={0.05}
                  value={solarDistanceAu}
                  data-testid="cb-solar-distance-slider"
                  onChange={(e) => setSolarDistanceAu(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono text-slate-300">
                  <div>
                    {isVi ? 'Thăng hoa khí:' : 'Outgassing:'}{' '}
                    <strong className="text-sky-300">{cometSim.gasProductionKgPerSec} kg/s</strong>
                  </div>
                  <div>
                    {isVi ? 'Đuôi Coma:' : 'Coma Radius:'}{' '}
                    <strong className="text-emerald-300">{cometSim.comaRadiusKm} km</strong>
                  </div>
                  <div>
                    {isVi ? 'Mô-men Marsden:' : 'Marsden Torque:'}{' '}
                    <strong className="text-amber-300">{cometSim.marsdenTorqueNm} N·m</strong>
                  </div>
                  <div>
                    {isVi ? 'Lệch chu kỳ ΔP:' : 'Period Shift ΔP:'}{' '}
                    <strong className="text-rose-300">
                      {cometSim.periodShiftSecPerOrbit >= 0 ? '+' : ''}
                      {cometSim.periodShiftSecPerOrbit} s
                    </strong>
                  </div>
                </div>
              </div>

              {/* Philae 3-Bounce Lander Controls */}
              <div className="rounded-xl bg-black/45 border border-white/10 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase text-amber-300 font-bold flex items-center gap-1">
                    <Target className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Tàu đổ bộ Philae (3 cú nảy)' : 'Philae Lander (3-Bounce)'}</span>
                  </span>
                  <button
                    type="button"
                    data-testid="cb-philae-harpoon-toggle"
                    onClick={() => {
                      AudioManager.getInstance().playUIClick();
                      setPhilaeHarpoonsArmed(!philaeHarpoonsArmed);
                    }}
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-mono cursor-pointer ${
                      philaeHarpoonsArmed
                        ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                        : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                    }`}
                  >
                    {philaeHarpoonsArmed
                      ? isVi
                        ? 'Lao móc: Bật'
                        : 'Harpoons: Armed'
                      : isVi
                      ? 'Lao móc: Hỏng'
                      : 'Harpoons: Failed'}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="cb-philae-drop-btn"
                    onClick={() => {
                      AudioManager.getInstance().playUIClick();
                      triggerPhilaeDrop();
                    }}
                    className="flex-1 rounded-lg bg-amber-500/25 hover:bg-amber-500/35 border border-amber-400/60 px-2.5 py-1.5 text-xs font-bold text-amber-100 cursor-pointer transition"
                  >
                    {isVi ? 'Thả tàu Philae' : 'Drop Philae Lander'}
                  </button>
                  {philaeActive && (
                    <button
                      type="button"
                      onClick={() => {
                        AudioManager.getInstance().playUIClick();
                        resetPhilae();
                      }}
                      className="rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 px-2.5 py-1.5 text-xs text-slate-200 cursor-pointer"
                    >
                      {isVi ? 'Đặt lại' : 'Reset'}
                    </button>
                  )}
                </div>

                <div className="text-[10px] font-mono text-slate-300 flex flex-wrap justify-between gap-1">
                  <span>
                    {isVi ? 'Trạng thái:' : 'Status:'}{' '}
                    <strong className="text-amber-200">
                      {philaeActive
                        ? `${isVi ? 'Cú nảy' : 'Hop'} #${philaeLive.bounceIndex} · ${philaeLive.siteName} (${philaeLive.altitudeM} m)`
                        : isVi
                        ? 'Sẵn sàng trên Rosetta'
                        : 'Armed on Rosetta'}
                    </strong>
                  </span>
                  <span>{isVi ? cometPreset.name.vi : cometPreset.name.en}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sub-Mode 2: Meteoroid Stream */}
        {activeSubMode === 'meteoroid_stream' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {METEOR_STREAM_IDS.map((id) => {
                const spec = METEOR_STREAM_SPECS[id];
                const active = id === meteorStreamId;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`cb-stream-${id}`}
                    onClick={() => {
                      AudioManager.getInstance().playUIClick();
                      setMeteorStreamId(id);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      active
                        ? 'bg-violet-500/30 border-violet-400/70 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {isVi ? spec.name.vi : spec.name.en}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-black/45 border border-white/10 p-2.5 space-y-2">
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-300">
                      {isVi ? 'Độ lệch nút quỹ đạo (°)' : 'Earth-Stream Node Offset (deg)'}
                    </span>
                    <span className="font-mono text-violet-300">
                      {streamNodeOffsetDeg >= 0 ? '+' : ''}
                      {streamNodeOffsetDeg.toFixed(1)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-5}
                    max={5}
                    step={0.1}
                    value={streamNodeOffsetDeg}
                    data-testid="cb-stream-node-slider"
                    onChange={(e) => setStreamNodeOffsetDeg(Number(e.target.value))}
                    className="w-full accent-violet-400 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-300">
                      {isVi ? 'Mật độ dải bụi' : 'Dust Filament Density'}
                    </span>
                    <span className="font-mono text-cyan-300">{streamFilamentDensity.toFixed(1)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={5.0}
                    step={0.1}
                    value={streamFilamentDensity}
                    data-testid="cb-stream-density-slider"
                    onChange={(e) => setStreamFilamentDensity(Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-black/45 border border-white/10 p-2.5 flex flex-col justify-between text-[11px] font-mono">
                <div className="flex items-center justify-between text-violet-300 font-bold">
                  <span className="flex items-center gap-1">
                    <Orbit className="w-3.5 h-3.5" />
                    <span>{isVi ? 'THÔNG SỐ TÂM ĐIỂM' : 'APPARENT RADIANT'}</span>
                  </span>
                  <span>λ☉ {streamSim.solarLongitudeDeg}°</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-slate-200 my-1">
                  <div>
                    RA: <strong className="text-cyan-300">{streamSim.radiantRaDeg}°</strong>
                  </div>
                  <div>
                    Dec: <strong className="text-cyan-300">{streamSim.radiantDecDeg}°</strong>
                  </div>
                  <div>
                    v∞: <strong className="text-amber-300">{streamSim.vInfKmS} km/s</strong>
                  </div>
                  <div>
                    v_geo: <strong className="text-amber-200">{streamSim.vGeoKmS} km/s</strong>
                  </div>
                </div>
                <div className="rounded-lg bg-violet-500/15 border border-violet-400/35 px-2.5 py-1 flex items-center justify-between">
                  <span className="text-violet-200">{isVi ? 'Cường độ ZHR:' : 'Outburst ZHR:'}</span>
                  <strong data-testid="cb-stream-zhr" className="text-sm text-white">
                    {streamSim.zhrPerHour} hr⁻¹
                  </strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sub-Mode 3: Bolide Atmospheric Entry */}
        {activeSubMode === 'bolide_entry' && (
          <div className="space-y-2.5">
            {/* Presets + Composition */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap gap-1.5">
                {(['chelyabinsk', 'tunguska', 'barringer_iron'] as const).map((presetKey) => {
                  const p = BOLIDE_PRESETS[presetKey];
                  const active = bolidePresetId === presetKey;
                  return (
                    <button
                      key={presetKey}
                      type="button"
                      data-testid={`cb-bolide-preset-${presetKey}`}
                      onClick={() => {
                        AudioManager.getInstance().playUIClick();
                        selectBolidePreset(presetKey);
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        active
                          ? 'bg-amber-500/30 border-amber-400/70 text-white'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {isVi ? p.name.vi : p.name.en}
                    </button>
                  );
                })}
              </div>

              <select
                aria-label={isVi ? 'Thành phần cầu lửa' : 'Bolide Composition'}
                data-testid="cb-bolide-composition"
                value={bolideComposition}
                onChange={(e) =>
                  setBolideParam({ bolideComposition: e.target.value as BolideComposition })
                }
                className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-[11px] font-mono text-white"
              >
                <option value="stony">{isVi ? 'Đá (3300 kg/m³)' : 'Stony (3300 kg/m³)'}</option>
                <option value="iron">{isVi ? 'Sắt (7800 kg/m³)' : 'Iron (7800 kg/m³)'}</option>
                <option value="carbonaceous">
                  {isVi ? 'Cacbon (1700 kg/m³)' : 'Carbonaceous (1700 kg/m³)'}
                </option>
              </select>
            </div>

            {/* Sliders */}
            <div className="grid grid-cols-3 gap-2 text-[10px] font-mono">
              <label className="rounded-lg bg-black/35 border border-white/10 p-1.5 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">{isVi ? 'Đường kính' : 'Diam'}</span>
                  <span className="text-amber-300">{bolideDiameterM} m</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={100}
                  step={1}
                  value={bolideDiameterM}
                  onChange={(e) => setBolideParam({ bolideDiameterM: Number(e.target.value) })}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </label>

              <label className="rounded-lg bg-black/35 border border-white/10 p-1.5 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">{isVi ? 'Vận tốc' : 'Speed'}</span>
                  <span className="text-cyan-300">{bolideVelocityKmS} km/s</span>
                </div>
                <input
                  type="range"
                  min={11}
                  max={72}
                  step={0.5}
                  value={bolideVelocityKmS}
                  onChange={(e) => setBolideParam({ bolideVelocityKmS: Number(e.target.value) })}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="rounded-lg bg-black/35 border border-white/10 p-1.5 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">{isVi ? 'Góc nhập' : 'Angle'}</span>
                  <span className="text-emerald-300">{bolideEntryAngleDeg}°</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={85}
                  step={1}
                  value={bolideEntryAngleDeg}
                  onChange={(e) => setBolideParam({ bolideEntryAngleDeg: Number(e.target.value) })}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
              </label>
            </div>

            {/* Dual Live Charts: M_v Light Curve & 120->0 km Altitude/Overpressure Profile */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-black/45 border border-white/10 p-2 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-amber-300 font-bold flex items-center gap-1">
                    <Flame className="w-3 h-3" />
                    <span>{isVi ? 'ĐƯỜNG CONG ÁNH SÁNG M_v' : 'OPTICAL LIGHT CURVE M_v'}</span>
                  </span>
                  <span className="text-white font-bold">
                    {bolideSim.peakMagnitudeMv} mag · {bolideSim.totalYieldKt} kt
                  </span>
                </div>
                <svg
                  data-testid="cb-bolide-lightcurve-chart"
                  viewBox={`0 0 ${bolideCharts.w} ${bolideCharts.h}`}
                  className="w-full h-[56px] rounded-lg bg-slate-950/80 block"
                >
                  <polyline
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="2"
                    points={bolideCharts.magPoints}
                  />
                </svg>
                <div className="flex justify-between text-[10px] font-mono text-slate-300">
                  <span>
                    {isVi ? 'Độ cao nổ:' : 'Airburst Alt:'}{' '}
                    <strong data-testid="cb-airburst-alt" className="text-amber-300">
                      {bolideSim.airburstAltitudeKm.toFixed(1)} km
                    </strong>
                  </span>
                  <span>
                    {bolideSim.groundImpact
                      ? isVi
                        ? 'Va chạm mặt đất'
                        : 'Ground Impact'
                      : isVi
                      ? 'Nổ trên không'
                      : 'Stratospheric Airburst'}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-black/45 border border-white/10 p-2 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-rose-300 font-bold flex items-center gap-1">
                    <Volume2 className="w-3 h-3" />
                    <span>{isVi ? 'HỒ SƠ 120→0 km & ÁP SUẤT NỔ' : '120→0 km PROFILE & BLAST'}</span>
                  </span>
                  <span className="text-rose-200 font-bold">
                    {(bolideSim.peakOverpressurePa / 1000).toFixed(2)} kPa
                  </span>
                </div>
                <svg
                  data-testid="cb-bolide-altitude-chart"
                  viewBox={`0 0 ${bolideCharts.w} ${bolideCharts.h}`}
                  className="w-full h-[56px] rounded-lg bg-slate-950/80 block"
                >
                  <polyline
                    fill="none"
                    stroke="#fb7185"
                    strokeWidth="2"
                    points={bolideCharts.depPoints}
                  />
                </svg>
                <div className="flex justify-between text-[10px] font-mono text-slate-300">
                  <span>
                    {isVi ? 'Trễ hạ âm:' : 'Blast Delay:'}{' '}
                    <strong className="text-rose-300">+{bolideSim.acousticDelayS} s</strong>
                  </span>
                  <span>
                    {isVi ? 'Bán kính vỡ kính:' : 'Window Radius:'}{' '}
                    <strong className="text-cyan-300">{bolideSim.windowBreakRadiusKm} km</strong>
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CometBolideHUD;
