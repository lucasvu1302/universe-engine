import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Calendar, Compass, Orbit, Plus, Rocket, ShieldCheck, Sparkles, Trash2, Zap } from 'lucide-react';
import { AudioManager } from '@/engine/audio/AudioManager';
import {
  INTERSTELLAR_PRESETS,
  type InterstellarOrbitParams,
  type PorkchopDestination,
  computePorkchopGrid,
} from '@/engine/ephemeris/PorkchopKeplerPhysics';
import {
  MAX_SLINGSHOT_ALTITUDE_RP,
  MIN_SLINGSHOT_ALTITUDE_RP,
  SLINGSHOT_PRESETS,
  solveGravityAssistSequence,
  type SlingshotPresetId,
} from '@/engine/ephemeris/GravityAssistPhysics';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { useAppStore } from '@/stores/useAppStore';

export type PlannerTab = 'hohmann' | 'porkchop' | 'interstellar' | 'slingshot';

const PORKCHOP_DESTINATIONS: PorkchopDestination[] = ['mars', 'jupiter', 'saturn'];

export interface MissionPlannerExtendedTabsProps {
  isVi: boolean;
  children?: React.ReactNode;
  slingshotPresetId?: SlingshotPresetId;
  onChangeSlingshotPreset?: (id: SlingshotPresetId) => void;
  slingshotFlybyAltitudeRadii?: number;
  onChangeSlingshotAltitude?: (radii: number) => void;
}

export const MissionPlannerExtendedTabs: React.FC<MissionPlannerExtendedTabsProps> = ({
  isVi,
  children,
  slingshotPresetId,
  onChangeSlingshotPreset,
  slingshotFlybyAltitudeRadii,
  onChangeSlingshotAltitude,
}) => {
  const storeSlingshotPreset = useAppStore((s) => s.slingshotPresetId);
  const storeSetSlingshotPreset = useAppStore((s) => s.setSlingshotPresetId);
  const storeSlingshotAlt = useAppStore((s) => s.slingshotFlybyAltitudeRadii);
  const storeSetSlingshotAlt = useAppStore((s) => s.setSlingshotFlybyAltitudeRadii);
  const storeSlingshotTabActive = useAppStore((s) => s.slingshotTabActive);
  const storeSetSlingshotTabActive = useAppStore((s) => s.setSlingshotTabActive);

  const [tab, setTab] = useState<PlannerTab>(() =>
    storeSlingshotTabActive ? 'slingshot' : 'hohmann'
  );
  const [porkDest, setPorkDest] = useState<PorkchopDestination>('mars');
  const [epochBase, setEpochBase] = useState<number>(() => SimulationClock.getInstance().simulationTime);

  const [selectedPresetId, setSelectedPresetId] = useState<string>('oumuamua_1i');
  const [customPerihelion, setCustomPerihelion] = useState<number>(0.85);
  const [customEccentricity, setCustomEccentricity] = useState<number>(1.45);
  const [customInclination, setCustomInclination] = useState<number>(62.0);

  const activeSlingshotPreset = slingshotPresetId ?? storeSlingshotPreset;
  const activeSlingshotAlt = slingshotFlybyAltitudeRadii ?? storeSlingshotAlt;

  useEffect(() => {
    storeSetSlingshotTabActive(tab === 'slingshot');
  }, [tab, storeSetSlingshotTabActive]);

  useEffect(() => {
    return () => {
      useAppStore.getState().setSlingshotTabActive(false);
    };
  }, []);

  const slingshotSolution = useMemo(
    () => solveGravityAssistSequence(activeSlingshotPreset, activeSlingshotAlt),
    [activeSlingshotPreset, activeSlingshotAlt]
  );

  const injectedOrbits = useAppStore((s) => s.injectedOrbits);
  const injectCustomOrbit = useAppStore((s) => s.injectCustomOrbit);
  const clearInjectedOrbits = useAppStore((s) => s.clearInjectedOrbits);
  const setMissionDestination = useAppStore((s) => s.setMissionDestination);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const grid = useMemo(
    () => computePorkchopGrid(porkDest, epochBase, 22),
    [porkDest, epochBase]
  );

  useEffect(() => {
    if (tab !== 'porkchop') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, w, h);

    const n = grid.gridSize;
    const cellW = w / n;
    const cellH = h / n;
    const spanDv = Math.max(0.5, grid.maxDeltaVKms - grid.minDeltaVKms);

    let bestCol = 0;
    let bestRow = 0;
    let bestDv = Number.POSITIVE_INFINITY;

    grid.cells.forEach((cell, idx) => {
      const col = idx % n;
      const row = Math.floor(idx / n);
      const t = Math.min(1, Math.max(0, (cell.deltaVKms - grid.minDeltaVKms) / spanDv));
      // Cool emerald/cyan for lowest deltaV -> amber -> hot crimson for highest deltaV
      const r = Math.round(t < 0.5 ? 20 + t * 2 * 220 : 240);
      const g = Math.round(t < 0.5 ? 215 - t * 60 : 185 - (t - 0.5) * 2 * 145);
      const b = Math.round(t < 0.5 ? 200 - t * 2 * 150 : 40);
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(col * cellW, h - (row + 1) * cellH, cellW + 0.6, cellH + 0.6);

      if (cell.deltaVKms < bestDv) {
        bestDv = cell.deltaVKms;
        bestCol = col;
        bestRow = row;
      }
    });

    // Draw optimal transfer crosshair
    const optX = (bestCol + 0.5) * cellW;
    const optY = h - (bestRow + 0.5) * cellH;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(optX, optY, 5, 0, Math.PI * 2);
    ctx.moveTo(optX - 9, optY);
    ctx.lineTo(optX + 9, optY);
    ctx.moveTo(optX, optY - 9);
    ctx.lineTo(optX, optY + 9);
    ctx.stroke();
  }, [tab, grid]);

  const activePreset: InterstellarOrbitParams = useMemo(() => {
    const found = INTERSTELLAR_PRESETS.find((p) => p.id === selectedPresetId) ?? INTERSTELLAR_PRESETS[0];
    if (found.id !== 'custom_object') return found;
    return {
      ...found,
      perihelionAU: customPerihelion,
      eccentricity: customEccentricity,
      inclinationDeg: customInclination,
    };
  }, [selectedPresetId, customPerihelion, customEccentricity, customInclination]);

  const handleApplyOptimalWindow = () => {
    AudioManager.getInstance().playUIClick();
    // Mutates global SimulationClock ONLY when user clicks apply optimal window (R3)
    SimulationClock.getInstance().simulationTime = grid.optimalSimTime;
    setMissionDestination(porkDest);
  };

  const handleInject = () => {
    AudioManager.getInstance().playUIClick();
    injectCustomOrbit({
      ...activePreset,
      instanceId: `inj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      injectedAtSimTime: SimulationClock.getInstance().simulationTime,
    });
  };

  const handleSelectSlingshotPreset = (id: SlingshotPresetId) => {
    AudioManager.getInstance().playUIClick();
    if (onChangeSlingshotPreset) {
      onChangeSlingshotPreset(id);
    } else {
      storeSetSlingshotPreset(id);
    }
  };

  const handleChangeSlingshotAltitude = (radii: number) => {
    if (onChangeSlingshotAltitude) {
      onChangeSlingshotAltitude(radii);
    } else {
      storeSetSlingshotAlt(radii);
    }
  };

  return (
    <div className="space-y-2.5">
      {/* 4-Tab Switcher (2x2 grid on both desktop 338px and 390px mobile so labels never truncate) */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
        <button
          type="button"
          data-testid="planner-tab-hohmann"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            setTab('hohmann');
          }}
          className={`min-w-0 rounded-lg px-1.5 py-1 text-[10.5px] font-semibold transition flex items-center justify-center gap-1 ${
            tab === 'hohmann'
              ? 'bg-cyan-500/25 text-cyan-100 border border-cyan-400/50'
              : 'text-slate-300 hover:bg-white/10'
          }`}
        >
          <Rocket className="w-3 h-3 shrink-0" />
          <span className="truncate">Hohmann</span>
        </button>
        <button
          type="button"
          data-testid="planner-tab-porkchop"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            setEpochBase(SimulationClock.getInstance().simulationTime);
            setTab('porkchop');
          }}
          className={`min-w-0 rounded-lg px-1.5 py-1 text-[10.5px] font-semibold transition flex items-center justify-center gap-1 ${
            tab === 'porkchop'
              ? 'bg-amber-500/25 text-amber-100 border border-amber-400/50'
              : 'text-slate-300 hover:bg-white/10'
          }`}
        >
          <Calendar className="w-3 h-3 shrink-0" />
          <span className="truncate">Porkchop</span>
        </button>
        <button
          type="button"
          data-testid="planner-tab-interstellar"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            setTab('interstellar');
          }}
          className={`min-w-0 rounded-lg px-1.5 py-1 text-[10.5px] font-semibold transition flex items-center justify-center gap-1 ${
            tab === 'interstellar'
              ? 'bg-rose-500/25 text-rose-100 border border-rose-400/50'
              : 'text-slate-300 hover:bg-white/10'
          }`}
        >
          <Orbit className="w-3 h-3 shrink-0" />
          <span className="truncate">{isVi ? 'Parabol' : 'Kepler'}</span>
        </button>
        <button
          type="button"
          data-testid="planner-tab-slingshot"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            setTab('slingshot');
          }}
          className={`min-w-0 rounded-lg px-1.5 py-1 text-[10.5px] font-semibold transition flex items-center justify-center gap-1 ${
            tab === 'slingshot'
              ? 'bg-emerald-500/25 text-emerald-100 border border-emerald-400/50'
              : 'text-slate-300 hover:bg-white/10'
          }`}
        >
          <Zap className="w-3 h-3 shrink-0" />
          <span className="truncate">{isVi ? 'Bắn Ná' : 'Slingshot'}</span>
        </button>
      </div>

      {tab === 'hohmann' && <div className="space-y-3">{children}</div>}

      {tab === 'porkchop' && (
        <div data-testid="porkchop-panel" className="space-y-2.5">
          <div className="grid grid-cols-3 gap-1.5">
            {PORKCHOP_DESTINATIONS.map((dest) => (
              <button
                key={dest}
                type="button"
                data-testid={`porkchop-dest-${dest}`}
                onClick={() => {
                  AudioManager.getInstance().playUIClick();
                  setPorkDest(dest);
                }}
                className={`rounded-lg border px-2 py-1 text-[11px] font-semibold uppercase transition ${
                  porkDest === dest
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {dest}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-white/15 bg-slate-950/90 p-2 space-y-1.5">
            <canvas
              ref={canvasRef}
              width={280}
              height={165}
              data-testid="porkchop-canvas"
              className="w-full h-[150px] rounded-lg border border-white/10"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-400">
              <span>0d → +780d {isVi ? 'Khởi hành' : 'Departure'}</span>
              <span>TOF {grid.minTofDays}–{grid.maxTofDays}d</span>
            </div>
          </div>

          <div className="rounded-xl border border-amber-400/25 bg-amber-950/25 p-2.5 text-[11px] space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-300">{isVi ? 'Cửa sổ tối ưu (Δv min)' : 'Optimal Δv Window'}</span>
              <span className="font-mono font-bold text-emerald-300">{grid.minDeltaVKms} km/s</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-300">{isVi ? 'Ngày phóng / Thời gian bay' : 'Launch Offset / TOF'}</span>
              <span className="font-mono text-amber-200">
                +{grid.optimalDepOffsetDays}d · {grid.optimalTofDays}d
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-300">C₃ Energy</span>
              <span className="font-mono text-cyan-300">{grid.c3EnergyKm2S2} km²/s²</span>
            </div>
          </div>

          <button
            type="button"
            data-testid="porkchop-warp-optimal-btn"
            onClick={handleApplyOptimalWindow}
            className="w-full rounded-xl border border-amber-400/50 bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-100 hover:bg-amber-500/35 transition flex items-center justify-center gap-1.5"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>
              {isVi ? 'Chuyển Thời Gian Tới Cửa Sổ Tối Ưu' : 'Warp Clock to Optimal Launch Window'}
            </span>
          </button>
        </div>
      )}

      {tab === 'interstellar' && (
        <div data-testid="interstellar-panel" className="space-y-2.5">
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase text-slate-400">
              {isVi ? 'Thiên thể mẫu Kepler / Liên sao' : 'Kepler / Interstellar Presets'}
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {INTERSTELLAR_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`kepler-preset-${p.id}`}
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    setSelectedPresetId(p.id);
                  }}
                  className={`rounded-xl border px-2.5 py-1.5 text-left transition flex items-center justify-between text-[11px] ${
                    selectedPresetId === p.id
                      ? 'border-rose-400/60 bg-rose-500/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <span className="font-semibold">{isVi ? p.nameVi : p.nameEn}</span>
                  <span className="font-mono text-[10px] text-rose-200">
                    e={p.eccentricity} · q={p.perihelionAU} AU
                  </span>
                </button>
              ))}
            </div>
          </div>

          {selectedPresetId === 'custom_object' && (
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 space-y-2 text-[11px]">
              <label className="block space-y-0.5">
                <div className="flex justify-between font-mono text-slate-300">
                  <span>Perihelion q</span>
                  <span>{customPerihelion.toFixed(2)} AU</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={4.0}
                  step={0.05}
                  value={customPerihelion}
                  onChange={(e) => setCustomPerihelion(Number(e.target.value))}
                  className="w-full accent-rose-400"
                />
              </label>
              <label className="block space-y-0.5">
                <div className="flex justify-between font-mono text-slate-300">
                  <span>Eccentricity e (&lt;1 Elliptic, &gt;1 Hyperbolic)</span>
                  <span>{customEccentricity.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={3.8}
                  step={0.05}
                  value={customEccentricity}
                  onChange={(e) => setCustomEccentricity(Number(e.target.value))}
                  className="w-full accent-rose-400"
                />
              </label>
              <label className="block space-y-0.5">
                <div className="flex justify-between font-mono text-slate-300">
                  <span>Inclination i</span>
                  <span>{customInclination.toFixed(0)}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={175}
                  step={1}
                  value={customInclination}
                  onChange={(e) => setCustomInclination(Number(e.target.value))}
                  className="w-full accent-rose-400"
                />
              </label>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="inject-orbit-btn"
              disabled={injectedOrbits.length >= 5}
              onClick={handleInject}
              className="flex-1 rounded-xl border border-rose-400/50 bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-100 hover:bg-rose-500/35 disabled:opacity-45 transition flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {injectedOrbits.length >= 5
                  ? isVi
                    ? 'Đạt giới hạn 5 quỹ đạo'
                    : 'Max 5 Orbits Reached'
                  : isVi
                  ? 'Tiêm Quỹ Đạo Vào Hệ'
                  : 'Inject Into Solar System'}
              </span>
            </button>
            {injectedOrbits.length > 0 && (
              <button
                type="button"
                data-testid="clear-injected-orbits-btn"
                onClick={() => {
                  AudioManager.getInstance().playUIClick();
                  clearInjectedOrbits();
                }}
                className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-300 hover:bg-white/10 hover:text-rose-300 transition"
                title={isVi ? 'Xóa quỹ đạo đã tiêm' : 'Clear injected orbits'}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-2 space-y-1 text-[11px]">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-rose-300" />
                {isVi ? 'Quỹ đạo đang hoạt động' : 'Active Injected Orbits'}
              </span>
              <span data-testid="injected-orbit-count">{injectedOrbits.length}/5</span>
            </div>
            {injectedOrbits.length === 0 ? (
              <p className="text-slate-400 text-[10px]">
                {isVi
                  ? "Chưa có thiên thể nào được tiêm. Hãy chọn 1I/'Oumuamua hoặc 2I/Borisov."
                  : "No injected bodies yet. Try 1I/'Oumuamua or 2I/Borisov."}
              </p>
            ) : (
              injectedOrbits.map((o) => (
                <div
                  key={o.instanceId}
                  className="flex items-center justify-between rounded-lg bg-slate-900/75 px-2 py-1"
                >
                  <span className="font-semibold" style={{ color: o.colorHex }}>
                    {isVi ? o.nameVi : o.nameEn}
                  </span>
                  <span className="font-mono text-[10px] text-slate-300">
                    e={o.eccentricity.toFixed(2)} ({o.eccentricity >= 1 ? 'Hyp' : 'Ell'})
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'slingshot' && (
        <div data-testid="slingshot-panel" className="space-y-2.5">
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase text-slate-400">
              {isVi ? 'Chuỗi Bắn Ná Hấp Dẫn Đa Hành Tinh' : 'Multi-Planet Gravity Assist Presets'}
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {SLINGSHOT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`slingshot-preset-${preset.id}`}
                  onClick={() => handleSelectSlingshotPreset(preset.id)}
                  className={`rounded-xl border px-2.5 py-1.5 text-left transition ${
                    activeSlingshotPreset === preset.id
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="truncate">{isVi ? preset.nameVi : preset.nameEn}</span>
                    <span className="font-mono text-[10px] text-emerald-300 shrink-0">
                      {preset.epochLabel}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mt-0.5">
                    {isVi ? preset.subtitleVi : preset.subtitleEn}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Flyby Periapsis Slider */}
          <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between font-mono text-slate-200">
              <span>{isVi ? 'Cận điểm bay sượt (Rp)' : 'Flyby Periapsis (Rp)'}</span>
              <span className="font-bold text-cyan-300">
                {slingshotSolution.flybyAltitudeRadii.toFixed(2)} Rp
              </span>
            </div>
            <input
              type="range"
              data-testid="slingshot-altitude-slider"
              aria-label={isVi ? 'Cận điểm bay sượt' : 'Flyby periapsis radii'}
              min={MIN_SLINGSHOT_ALTITUDE_RP}
              max={MAX_SLINGSHOT_ALTITUDE_RP}
              step={0.05}
              value={activeSlingshotAlt}
              onChange={(e) => handleChangeSlingshotAltitude(Number(e.target.value))}
              className="w-full accent-emerald-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-400">
              <span>{MIN_SLINGSHOT_ALTITUDE_RP} Rp</span>
              <span>{isVi ? 'An toàn >= 1.05 Rp' : 'Safe >= 1.05 Rp'}</span>
              <span>{MAX_SLINGSHOT_ALTITUDE_RP} Rp</span>
            </div>
          </div>

          {/* Telemetry Readout */}
          <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
            <div className="rounded-xl border border-white/10 bg-slate-950/60 px-2.5 py-1.5">
              <div className="text-[10px] text-slate-400">
                {isVi ? 'GÓC BẺ HƯỚNG δ' : 'TURNING ANGLE δ'}
              </div>
              <div data-testid="slingshot-turn-angle" className="font-bold text-cyan-300">
                {slingshotSolution.primaryTurnAngleDeg.toFixed(1)}°
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/60 px-2.5 py-1.5">
              <div className="text-[10px] text-slate-400">
                {isVi ? 'Δv THU THÊM' : 'GRAVITY Δv GAIN'}
              </div>
              <div data-testid="slingshot-dv-gain" className="font-bold text-emerald-300">
                +{slingshotSolution.deltaVGainKms.toFixed(2)} km/s
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/60 px-2.5 py-1.5">
              <div className="text-[10px] text-slate-400">
                {isVi ? 'TỔNG Δv ĐẨY' : 'MISSION Δv'}
              </div>
              <div data-testid="slingshot-total-dv" className="font-bold text-amber-300">
                {slingshotSolution.totalDeltaVKms.toFixed(2)} km/s
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/60 px-2.5 py-1.5">
              <div className="text-[10px] text-slate-400">
                {isVi ? 'THỜI GIAN BAY' : 'TOTAL TOF'}
              </div>
              <div className="font-bold text-slate-200">
                {slingshotSolution.days} {isVi ? 'ngày' : 'd'}
              </div>
            </div>
          </div>

          {/* Encounter Breakdown */}
          <div className="rounded-xl border border-white/10 bg-white/5 p-2 space-y-1 text-[10.5px]">
            <div className="font-mono uppercase text-[10px] text-slate-400">
              {isVi ? 'Chi tiết từng điểm bay sượt' : 'Encounter Breakdown'}
            </div>
            {slingshotSolution.encounters.map((enc, idx) => (
              <div
                key={`${enc.bodyId}-${idx}`}
                className={`flex items-center justify-between rounded-lg px-2 py-1 ${
                  enc.collisionRisk
                    ? 'bg-rose-950/65 border border-rose-400/50 text-rose-200'
                    : 'bg-slate-900/75 text-slate-200'
                }`}
              >
                <span className="font-semibold">
                  {idx + 1}. {isVi ? enc.nameVi : enc.nameEn}
                </span>
                <span className="font-mono text-[10px]">
                  δ={enc.turnAngleDeg.toFixed(1)}° · +{enc.deltaVGainKms.toFixed(2)} km/s
                </span>
              </div>
            ))}
          </div>

          {/* Collision Warning & Launch Status */}
          {slingshotSolution.collisionWarning ? (
            <div className="space-y-1.5">
              <div
                data-testid="slingshot-collision-warning"
                className="rounded-xl border border-rose-400/60 bg-rose-950/75 px-2.5 py-2 text-[11px] text-rose-100 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  {isVi
                    ? slingshotSolution.collisionReasonVi
                    : slingshotSolution.collisionReasonEn}
                </span>
              </div>
              <button
                type="button"
                disabled
                data-testid="slingshot-launch-blocked"
                className="w-full rounded-xl border border-rose-400/40 bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-200 opacity-75 cursor-not-allowed flex items-center justify-center gap-1.5"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>
                  {isVi ? 'Đã Chặn Phóng — Nguy Cơ Va Chạm' : 'Launch Blocked — Collision Hazard'}
                </span>
              </button>
            </div>
          ) : (
            <div
              data-testid="slingshot-launch-ready"
              className="rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
              <span>
                {isVi
                  ? 'Hành lang bay sượt an toàn — Sẵn sàng phóng'
                  : 'Flyby Corridor Clear — Ready for Launch'}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
