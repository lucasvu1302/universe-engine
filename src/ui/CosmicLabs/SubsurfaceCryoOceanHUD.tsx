import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ChevronDown, ChevronUp, Compass, FlaskConical, Radar, Waves, X } from 'lucide-react';
import { AudioManager } from '@/engine/audio/AudioManager';
import { CameraManager } from '@/engine/camera/CameraManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useTranslation } from '@/i18n';
import {
  EXOPLANET_RETRIEVAL_TARGETS,
  EXOPLANET_TARGET_IDS,
  TRANSMISSION_MOLECULES,
  TRANSMISSION_MOLECULE_IDS,
  computeTransmissionRetrieval,
} from '@/simulation/cosmic/ExoplanetSpectraPhysics';
import {
  CRYO_OCEAN_WORLDS,
  CRYO_OCEAN_WORLD_IDS,
  simulateMassSpectrum,
  type BiosignaturePresetId,
  type CryoBioSubMode,
  type CryoOceanWorldId,
} from '@/simulation/cosmic/SubsurfaceOceanPhysics';
import { useCryoBioStore } from '@/stores/labs/useCryoBioStore';
import { useAppStore } from '@/stores/useAppStore';

export interface SubsurfaceCryoOceanHUDProps {
  forceOpen?: boolean;
  subMode?: CryoBioSubMode;
  onSelectSubMode?: (mode: CryoBioSubMode) => void;
  onExit?: () => void;
}

const PRESETS: ReadonlyArray<{ id: BiosignaturePresetId; testId: string; en: string; vi: string }> = [
  { id: 'abiotic', testId: 'cryo-preset-abiotic', en: 'Abiotic Alkanes', vi: 'Vô sinh (Ankan)' },
  {
    id: 'hydrothermal_plume',
    testId: 'cryo-preset-hydrothermal',
    en: 'Vent Plume (H₂+SiO₂)',
    vi: 'Cột phun (H₂+SiO₂)',
  },
  {
    id: 'biotic_enriched',
    testId: 'cryo-preset-biotic',
    en: 'Biotic (Gly+Ala)',
    vi: 'Sinh học (Gly+Ala)',
  },
];

export const SubsurfaceCryoOceanHUD: React.FC<SubsurfaceCryoOceanHUDProps> = ({
  forceOpen = false,
  subMode: propSubMode,
  onSelectSubMode,
  onExit,
}) => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const activeCosmicLab = useAppStore((s) => s.activeCosmicLab as string);
  const storeWorldId = useAppStore(
    (s) => (s as unknown as { cryoWorldId?: CryoOceanWorldId }).cryoWorldId
  );
  const setStoreWorldId = useAppStore(
    (s) => (s as unknown as { setCryoWorldId?: (id: CryoOceanWorldId) => void }).setCryoWorldId
  );
  const storeSubMode = useAppStore(
    (s) => (s as unknown as { cryoBioSubMode?: CryoBioSubMode }).cryoBioSubMode
  );
  const setStoreSubMode = useAppStore(
    (s) => (s as unknown as { setCryoBioSubMode?: (mode: CryoBioSubMode) => void }).setCryoBioSubMode
  );

  const subMode = useCryoBioStore((s) => s.subMode);
  const worldId = useCryoBioStore((s) => s.worldId);
  const hydrobot = useCryoBioStore((s) => s.hydrobot);
  const biosignaturePreset = useCryoBioStore((s) => s.biosignaturePreset);
  const exoplanetId = useCryoBioStore((s) => s.exoplanetId);
  const activeMolecules = useCryoBioStore((s) => s.activeMolecules);

  const setSubMode = useCryoBioStore((s) => s.setSubMode);
  const setWorldId = useCryoBioStore((s) => s.setWorldId);
  const setTargetDepthKm = useCryoBioStore((s) => s.setTargetDepthKm);
  const setBiosignaturePreset = useCryoBioStore((s) => s.setBiosignaturePreset);
  const stepSimulation = useCryoBioStore((s) => s.stepSimulation);
  const diveToVent = useCryoBioStore((s) => s.diveToVent);
  const resetDive = useCryoBioStore((s) => s.resetDive);
  const setExoplanetId = useCryoBioStore((s) => s.setExoplanetId);
  const toggleMolecule = useCryoBioStore((s) => s.toggleMolecule);
  const loadPlanetTrueMolecules = useCryoBioStore((s) => s.loadPlanetTrueMolecules);
  const clearMolecules = useCryoBioStore((s) => s.clearMolecules);

  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (storeWorldId && CRYO_OCEAN_WORLD_IDS.includes(storeWorldId) && storeWorldId !== worldId) {
      setWorldId(storeWorldId);
    }
  }, [storeWorldId, worldId, setWorldId]);

  useEffect(() => {
    const nextExternal = propSubMode ?? storeSubMode;
    if (
      (nextExternal === 'cryo_ocean_dive' || nextExternal === 'jwst_transmission_retrieval') &&
      nextExternal !== subMode
    ) {
      setSubMode(nextExternal);
    }
  }, [propSubMode, storeSubMode, subMode, setSubMode]);

  const isVisible = forceOpen || activeCosmicLab === 'subsurface_cryo_ocean';

  const world = CRYO_OCEAN_WORLDS[worldId] ?? CRYO_OCEAN_WORLDS.europa;

  const massSpec = useMemo(
    () => simulateMassSpectrum(worldId, hydrobot.nearVent, biosignaturePreset),
    [worldId, hydrobot.nearVent, biosignaturePreset]
  );

  const retrieval = useMemo(
    () => computeTransmissionRetrieval(exoplanetId, activeMolecules),
    [exoplanetId, activeMolecules]
  );

  // SVG paths for JWST 0.6..12 um retrieval
  const spectrumSvg = useMemo(() => {
    const w = 316;
    const h = 112;
    const padX = 8;
    const padY = 12;
    const span = Math.max(180, retrieval.maxPpm - retrieval.minPpm);

    const toX = (wl: number) => padX + ((wl - 0.6) / 11.4) * (w - padX * 2);
    const toY = (ppm: number) => h - padY - ((ppm - retrieval.minPpm) / span) * (h - padY * 2);

    const modelPath = retrieval.bins
      .map((b, idx) => `${idx === 0 ? 'M' : 'L'}${toX(b.wavelengthUm).toFixed(1)},${toY(b.modelPpm).toFixed(1)}`)
      .join(' ');

    const miriSplitX = toX(5.3);

    return { w, h, modelPath, miriSplitX, toX, toY };
  }, [retrieval]);

  if (!isVisible) return null;

  const handleSelectWorld = (nextWorld: CryoOceanWorldId) => {
    AudioManager.getInstance().playUIClick();
    setWorldId(nextWorld);
    if (typeof setStoreWorldId === 'function') {
      setStoreWorldId(nextWorld);
    }
  };

  const handleSwitchSubMode = (nextSubMode: CryoBioSubMode) => {
    AudioManager.getInstance().playUIClick();
    setSubMode(nextSubMode);
    if (onSelectSubMode) {
      onSelectSubMode(nextSubMode);
    } else {
      if (typeof setStoreSubMode === 'function') {
        setStoreSubMode(nextSubMode);
      }
      CameraManager.getInstance().setCosmicLabSubView('subsurface_cryo_ocean', nextSubMode);
    }
  };

  return (
    <aside
      data-testid="subsurface-cryo-ocean-hud"
      aria-label={
        isVi
          ? 'Bảng điều khiển Đại dương Ngầm & Phổ Sinh học JWST'
          : 'Subsurface Cryo-Ocean & Exoplanet Retrieval HUD'
      }
      className="fixed inset-x-2.5 bottom-2.5 sm:inset-x-auto sm:right-4 sm:top-20 sm:bottom-auto z-30 sm:w-[404px] max-h-[44dvh] sm:max-h-[calc(100vh-7.5rem)] overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar rounded-2xl border border-cyan-400/35 bg-slate-950/92 p-3 sm:p-3.5 text-slate-100 shadow-2xl backdrop-blur-xl space-y-2.5 pointer-events-auto"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-cyan-300">
            <Waves className="w-3 h-3" />
            {isVi
              ? 'Thám hiểm Đại dương Băng · Sinh học Vũ trụ'
              : 'Cryo-Ocean Lab · Astrobiology'}
          </span>
          <h2 className="mt-1 text-sm font-bold text-white leading-snug truncate">
            {isVi ? 'Đại Dương Ngầm & Phổ Sinh Học' : 'Cryo-Oceans & Exoplanet Spectra'}
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Expand HUD' : 'Collapse HUD'}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition sm:hidden"
          >
            {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
          <button
            type="button"
            data-testid="exit-cryo-ocean-btn"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              if (onExit) onExit();
              else ModeOrchestrator.getInstance().exitCosmicLab();
            }}
            aria-label={isVi ? 'Đóng phòng thí nghiệm' : 'Exit Lab'}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Sub-mode switcher */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="cryo-submode-dive"
          onClick={() => handleSwitchSubMode('cryo_ocean_dive')}
          className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
            subMode === 'cryo_ocean_dive'
              ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100'
              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
          }`}
        >
          <Radar className="w-3.5 h-3.5" />
          <span>{isVi ? 'Lặn Đại dương Ngầm' : 'Cryo-Ocean Dive'}</span>
        </button>
        <button
          type="button"
          data-testid="cryo-submode-retrieval"
          onClick={() => handleSwitchSubMode('jwst_transmission_retrieval')}
          className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
            subMode === 'jwst_transmission_retrieval'
              ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
          }`}
        >
          <FlaskConical className="w-3.5 h-3.5" />
          <span>{isVi ? 'Truy xuất Phổ JWST' : 'JWST Retrieval'}</span>
        </button>
      </div>

      {!collapsed && subMode === 'cryo_ocean_dive' && (
        <div className="space-y-2.5 text-xs">
          {/* 3 Ocean Worlds */}
          <div className="grid grid-cols-3 gap-1">
            {CRYO_OCEAN_WORLD_IDS.map((wid) => {
              const spec = CRYO_OCEAN_WORLDS[wid];
              const active = worldId === wid;
              return (
                <button
                  key={wid}
                  type="button"
                  data-testid={`cryo-world-${wid}`}
                  onClick={() => handleSelectWorld(wid)}
                  className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {wid === 'europa' ? 'Europa' : wid === 'enceladus' ? 'Enceladus' : 'Titan'}
                  <span className="block text-[9px] font-mono text-slate-400">
                    {spec.iceShellKm}/{spec.oceanFloorKm} km
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-slate-300 leading-snug">
            {isVi ? world.plumeProfileVi : world.plumeProfileEn}
          </p>

          {/* Telemetry grid */}
          <div className="grid grid-cols-2 gap-1.5">
            <div className="rounded-xl border border-white/10 bg-white/5 p-2">
              <span className="block text-[10px] uppercase text-slate-400">
                {isVi ? 'Độ sâu / Pha' : 'Depth / Phase'}
              </span>
              <span className="font-mono text-xs font-bold text-cyan-200">
                {hydrobot.yDepthKm.toFixed(1)} km ·{' '}
                {hydrobot.phase === 'cryobot_melt'
                  ? isVi
                    ? 'Khoan băng'
                    : 'Cryobot Melt'
                  : hydrobot.phase === 'vent_sampling'
                    ? isVi
                      ? 'Lấy mẫu 350°C'
                      : 'Vent 350°C'
                    : isVi
                      ? 'Tuần tra AUV'
                      : 'Hydrobot AUV'}
              </span>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2">
              <span className="block text-[10px] uppercase text-slate-400">
                {isVi ? 'Áp suất / Độ mặn' : 'Pressure / Salinity'}
              </span>
              <span className="font-mono text-xs font-bold text-white">
                {hydrobot.pressureMPa.toFixed(1)} MPa · {hydrobot.salinityPsu} PSU
              </span>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2">
              <span className="block text-[10px] uppercase text-slate-400">
                {isVi ? 'Nhiệt miệng phun' : 'Vent Temp'}
              </span>
              <span
                data-testid="cryo-vent-temp"
                className={`font-mono text-xs font-bold ${
                  hydrobot.nearVent ? 'text-amber-300' : 'text-slate-200'
                }`}
              >
                {hydrobot.ventTempC.toFixed(0)} °C ({hydrobot.nearVent ? (isVi ? 'Kề miệng phun' : 'At Vent') : `${hydrobot.distanceToVentM.toFixed(1)} m`})
              </span>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2">
              <span className="block text-[10px] uppercase text-slate-400">
                {isVi ? 'Sonar Chủ động' : 'Active Sonar'}
              </span>
              <span className="font-mono text-xs font-bold text-emerald-300">
                {hydrobot.sonarDetectedVent
                  ? isVi
                    ? `Khóa mục tiêu (${hydrobot.distanceToVentM.toFixed(1)}m)`
                    : `Target Lock (${hydrobot.distanceToVentM.toFixed(1)}m)`
                  : isVi
                    ? 'Đang quét 45m'
                    : 'Sweeping 45m'}
              </span>
            </div>
          </div>

          {/* Depth Slider & Thruster / Dive Controls */}
          <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span>{isVi ? 'Độ sâu mục tiêu' : 'Target Depth'}</span>
              <span className="font-mono text-cyan-300">
                {hydrobot.targetDepthKm.toFixed(1)} / {world.oceanFloorKm} km
              </span>
            </div>
            <input
              type="range"
              data-testid="cryo-depth-slider"
              min={0}
              max={world.oceanFloorKm}
              step={0.5}
              value={hydrobot.targetDepthKm}
              onChange={(e) => setTargetDepthKm(parseFloat(e.target.value))}
              className="w-full accent-cyan-400"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="cryo-dive-vent-btn"
                onClick={() => {
                  AudioManager.getInstance().playUIClick();
                  diveToVent();
                }}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/30 transition"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>{isVi ? 'Lặn tới Miệng phun 350°C' : 'Dive to 350°C Vent'}</span>
              </button>
              <button
                type="button"
                data-testid="cryo-reset-btn"
                onClick={() => {
                  AudioManager.getInstance().playUIClick();
                  resetDive();
                }}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:bg-white/10 transition"
              >
                {isVi ? 'Đặt lại' : 'Reset'}
              </button>
            </div>
            {/* Touch-friendly WASD Thruster Pad */}
            <div className="flex items-center justify-between gap-1 pt-0.5 text-[10px] text-slate-400">
              <span>{isVi ? 'Đẩy AUV (WASD):' : 'AUV Thrusters (WASD):'}</span>
              <div className="flex items-center gap-1">
                {(['W', 'A', 'S', 'D'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      stepSimulation(
                        {
                          forward: key === 'W' ? 1 : key === 'S' ? -1 : 0,
                          strafe: key === 'D' ? 1 : key === 'A' ? -1 : 0,
                        },
                        0.25
                      );
                    }}
                    className="rounded border border-white/15 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-cyan-200 hover:bg-cyan-500/20"
                  >
                    {key}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Mass Spec Preset & 1..200 amu Chart */}
          <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white">
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                {isVi ? 'Phổ khối 1–200 amu' : '1–200 amu Mass Spec'}
              </span>
              <span className="font-mono text-[10px] text-emerald-300">
                EE {massSpec.enantiomericExcessPct.toFixed(0)}% ·{' '}
                {massSpec.bioticLikelihood > massSpec.abioticScore
                  ? isVi
                    ? 'Sinh học'
                    : 'Biotic'
                  : isVi
                    ? 'Vô sinh/Nhiệt'
                    : 'Abiotic/Vent'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-testid={p.testId}
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    setBiosignaturePreset(p.id);
                  }}
                  className={`rounded-lg border px-1.5 py-1 text-[10px] font-semibold transition ${
                    biosignaturePreset === p.id
                      ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {isVi ? p.vi : p.en}
                </button>
              ))}
            </div>

            <svg
              data-testid="mass-spec-chart"
              viewBox="0 0 316 86"
              className="w-full h-22 rounded-lg bg-slate-900/90 border border-white/10"
              role="img"
              aria-label="1 to 200 amu mass spectrum"
            >
              {massSpec.bins.map((bin) => {
                const x = 8 + ((bin.amu - 1) / 199) * 300;
                const barH = Math.max(1, bin.intensity * 62);
                const fill =
                  bin.category === 'biotic_amino'
                    ? '#10b981'
                    : bin.category === 'hydrothermal'
                      ? '#f59e0b'
                      : bin.category === 'abiotic_alkane'
                        ? '#fb7185'
                        : bin.category === 'volatile'
                          ? '#38bdf8'
                          : '#475569';
                return (
                  <line
                    key={bin.amu}
                    x1={x}
                    y1={76}
                    x2={x}
                    y2={76 - barH}
                    stroke={fill}
                    strokeWidth={bin.compound ? 1.8 : 0.9}
                  />
                );
              })}
              {/* Key Peak Callouts */}
              <text x={11} y={11} fontSize="7.5" fill="#f59e0b">H₂(2)</text>
              <text x={32} y={11} fontSize="7.5" fill="#38bdf8">CH₄(16)</text>
              <text x={67} y={11} fontSize="7.5" fill="#38bdf8">CO₂(44)</text>
              <text x={98} y={11} fontSize="7.5" fill="#f59e0b">SiO₂(60)</text>
              <text x={123} y={20} fontSize="7.5" fill="#10b981">Gly(75)</text>
              <text x={148} y={20} fontSize="7.5" fill="#10b981">Ala(89)</text>
              <text x={270} y={84} fontSize="7" fill="#94a3b8">200 amu</text>
            </svg>

            <div className="flex justify-between text-[10px] font-mono text-slate-300">
              <span>{isVi ? 'Điểm vô sinh' : 'Abiotic'}: {(massSpec.abioticScore * 100).toFixed(0)}%</span>
              <span className="text-emerald-300">
                {isVi ? 'Khả năng sinh học' : 'Biotic'}: {(massSpec.bioticLikelihood * 100).toFixed(0)}%
              </span>
            </div>
          </div>
        </div>
      )}

      {!collapsed && subMode === 'jwst_transmission_retrieval' && (
        <div className="space-y-2.5 text-xs">
          {/* 6 Exoplanets */}
          <div className="grid grid-cols-3 gap-1">
            {EXOPLANET_TARGET_IDS.map((pid) => {
              const target = EXOPLANET_RETRIEVAL_TARGETS[pid];
              const active = exoplanetId === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  data-testid={`exo-target-${pid}`}
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    setExoplanetId(pid);
                  }}
                  className={`rounded-lg border px-1.5 py-1 text-[10px] font-semibold truncate transition ${
                    active
                      ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {target.nameEn.split(' ')[0]}
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-slate-300 leading-snug">
            {isVi ? retrieval.planet.summaryVi : retrieval.planet.summaryEn}
          </p>

          {/* Goodness of fit Chi-Squared */}
          <div className="grid grid-cols-2 gap-1.5">
            <div className="rounded-xl border border-white/10 bg-white/5 p-2">
              <span className="block text-[10px] uppercase text-slate-400">
                {isVi ? 'Sai số χ² / χ² rút gọn' : 'Fit χ² / Reduced χ²'}
              </span>
              <span
                data-testid="retrieval-chisquared"
                className={`font-mono text-xs font-bold ${
                  retrieval.reducedChiSquared <= 2.0 ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {retrieval.chiSquared.toFixed(1)} ({retrieval.reducedChiSquared.toFixed(2)})
              </span>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2">
              <span className="block text-[10px] uppercase text-slate-400">
                {isVi ? 'Độ khớp mô hình' : 'Retrieval Match'}
              </span>
              <span className="font-mono text-xs font-bold text-cyan-200">
                {retrieval.fitQualityPct}% · {retrieval.activeMolecules.length}/9 {isVi ? 'khí' : 'gases'}
              </span>
            </div>
          </div>

          {/* 0.6..12 um JWST Spectrum SVG */}
          <div className="rounded-xl border border-white/10 bg-white/5 p-2 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
              <span>NIRSpec PRISM (0.6–5.3 µm)</span>
              <span>MIRI LRS (5.3–12 µm)</span>
            </div>
            <svg
              data-testid="jwst-spectrum-chart"
              viewBox={`0 0 ${spectrumSvg.w} ${spectrumSvg.h}`}
              className="w-full h-28 rounded-lg bg-slate-900/90 border border-white/10"
              role="img"
              aria-label="JWST 0.6 to 12 micron transmission spectrum"
            >
              {/* MIRI split divider at 5.3 um */}
              <line
                x1={spectrumSvg.miriSplitX}
                y1={6}
                x2={spectrumSvg.miriSplitX}
                y2={spectrumSvg.h - 6}
                stroke="#475569"
                strokeDasharray="3 3"
              />
              {/* Observed points */}
              {retrieval.bins
                .filter((_, idx) => idx % 2 === 0)
                .map((b) => (
                  <circle
                    key={b.wavelengthUm}
                    cx={spectrumSvg.toX(b.wavelengthUm)}
                    cy={spectrumSvg.toY(b.observedPpm)}
                    r={1.7}
                    fill="#94a3b8"
                    opacity={0.75}
                  />
                ))}
              {/* Active model retrieval curve */}
              <path d={spectrumSvg.modelPath} fill="none" stroke="#10b981" strokeWidth="1.8" />
              {/* Reference Wavelength Labels */}
              <text x={spectrumSvg.toX(3.4) - 10} y={11} fontSize="7.5" fill="#10b981">DMS 3.4</text>
              <text x={spectrumSvg.toX(4.3) - 6} y={20} fontSize="7.5" fill="#f43f5e">CO₂</text>
              <text x={spectrumSvg.toX(6.9) - 10} y={11} fontSize="7.5" fill="#10b981">DMS 6.9</text>
              <text x={spectrumSvg.toX(9.6) - 6} y={20} fontSize="7.5" fill="#a78bfa">O₃</text>
            </svg>
          </div>

          {/* 9 Molecule Toggle Chips */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>{isVi ? 'Bật/Tắt 9 phân tử truy xuất:' : 'Toggle 9 Retrieval Molecules:'}</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => loadPlanetTrueMolecules()}
                  className="text-emerald-300 hover:underline"
                >
                  {isVi ? 'Khớp chuẩn' : 'Best Fit'}
                </button>
                <button
                  type="button"
                  onClick={() => clearMolecules()}
                  className="text-slate-400 hover:underline"
                >
                  {isVi ? 'Xóa' : 'Clear'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
              {TRANSMISSION_MOLECULE_IDS.map((mol) => {
                const meta = TRANSMISSION_MOLECULES[mol];
                const active = activeMolecules.includes(mol);
                return (
                  <button
                    key={mol}
                    type="button"
                    data-testid={`mol-toggle-${mol}`}
                    onClick={() => {
                      AudioManager.getInstance().playUIClick();
                      toggleMolecule(mol);
                    }}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-mono font-semibold transition ${
                      active
                        ? 'border-emerald-400/70 bg-emerald-500/20 text-white'
                        : 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10'
                    }`}
                    style={active ? { borderColor: meta.colorHex } : undefined}
                  >
                    {meta.formula}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
