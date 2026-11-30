import React, { useMemo } from 'react';
import { X, Scale, Ruler, Weight, Thermometer, Clock, Layers } from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { getLocalizedBodyData } from '@/data/celestialData';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useTranslation } from '@/i18n';
import {
  CompareGroupPreset,
  CompareSubMode,
  usePlanetSandboxStore,
} from '@/stores/usePlanetSandboxStore';
import {
  getCompareCatalogBodies,
  getComparePresetBodyIds,
} from '@/scenes/Compare/CompareScene';
import { simulateGravityDrop100m } from '@/scenes/Compare/GravityDropArena';
import { computeBodyDensityBuoyancy } from '@/scenes/Compare/DensityTankView';
import { computeSpinTiltMetrics } from '@/scenes/Compare/SpinTiltTurntable';
import { getInteriorLayerSummary } from '@/scenes/Compare/SplitSphereComparator';
import { PlanetarySurvivalMatrix } from '@/ui/SolarSystem/PlanetarySurvivalMatrix';

const SUB_MODES: Array<{ id: CompareSubMode; labelEn: string; labelVi: string }> = [
  { id: 'dual', labelEn: 'Dual A/B', labelVi: 'Đôi A/B' },
  { id: 'lineup', labelEn: '35+ Lineup', labelVi: 'Xếp Hàng 35+' },
  { id: 'gravity_drop', labelEn: '100m Drop', labelVi: 'Thả Rơi 100m' },
  { id: 'spin_tilt', labelEn: 'Spin & Tilt', labelVi: 'Quay & Nghiêng' },
  { id: 'density_tank', labelEn: 'Density Tank', labelVi: 'Bể Tỷ Trọng' },
  { id: 'split_sphere', labelEn: 'Split Core', labelVi: 'Cắt Lõi Đôi' },
  { id: 'survival_matrix', labelEn: 'Survival Lab', labelVi: 'Cơ Sinh Học' },
];

const GROUP_PRESETS: Array<{ id: CompareGroupPreset; labelEn: string; labelVi: string }> = [
  { id: 'all_35', labelEn: 'All 35+ Bodies', labelVi: 'Toàn Hệ 35+' },
  { id: 'eight_planets', labelEn: '8 Planets', labelVi: '8 Hành Tinh' },
  { id: 'solid_worlds', labelEn: 'Solid Worlds Hierarchy', labelVi: 'Thứ Bậc Thế Giới Rắn' },
  { id: 'ocean_worlds', labelEn: 'Ocean Worlds', labelVi: 'Thế Giới Đại Dương' },
  { id: 'dwarf_and_asteroids', labelEn: 'Dwarfs & Asteroids', labelVi: 'Hành Tinh Lùn & Tiểu Hành Tinh' },
];

export const CompareHUD: React.FC = () => {
  const { t, language } = useTranslation();
  const isVi = language === 'vi';
  const compareMode = useAppStore((state) => state.compareMode);
  const setCompareMode = useAppStore((state) => state.setCompareMode);
  const planetAId = useAppStore((state) => state.comparePlanetA);
  const planetBId = useAppStore((state) => state.comparePlanetB);
  const setComparePlanets = useAppStore((state) => state.setComparePlanets);
  const trueSize = useAppStore((state) => state.compareTrueSize);
  const toggleTrueSize = useAppStore((state) => state.toggleCompareTrueSize);

  const subMode = usePlanetSandboxStore((s) => s.compareSubMode);
  const setSubMode = usePlanetSandboxStore((s) => s.setCompareSubMode);
  const groupPreset = usePlanetSandboxStore((s) => s.compareGroupPreset);
  const setGroupPreset = usePlanetSandboxStore((s) => s.setCompareGroupPreset);

  const catalog = useMemo(() => getCompareCatalogBodies(), []);
  const catalogById = useMemo(() => new Map(catalog.map((c) => [c.id, c])), [catalog]);
  const presetIds = useMemo(() => getComparePresetBodyIds(groupPreset), [groupPreset]);

  if (!compareMode) return null;

  const entryA = catalogById.get(planetAId) ?? catalogById.get('earth')!;
  const entryB = catalogById.get(planetBId) ?? catalogById.get('jupiter')!;
  const dataA = entryA.raw ? getLocalizedBodyData(entryA.id) : {
    displayName: isVi ? entryA.nameVi : entryA.nameEn,
    diameterKm: entryA.diameterKm,
    gravityMs2: entryA.gravityMs2,
    dayLengthHours: entryA.dayLengthHours,
    meanTemperatureC: entryA.meanTemperatureC,
  };
  const dataB = entryB.raw ? getLocalizedBodyData(entryB.id) : {
    displayName: isVi ? entryB.nameVi : entryB.nameEn,
    diameterKm: entryB.diameterKm,
    gravityMs2: entryB.gravityMs2,
    dayLengthHours: entryB.dayLengthHours,
    meanTemperatureC: entryB.meanTemperatureC,
  };

  const dropA = subMode === 'gravity_drop' ? simulateGravityDrop100m(planetAId, 100) : null;
  const dropB = subMode === 'gravity_drop' ? simulateGravityDrop100m(planetBId, 100) : null;
  const tankA = subMode === 'density_tank' ? computeBodyDensityBuoyancy(planetAId) : null;
  const tankB = subMode === 'density_tank' ? computeBodyDensityBuoyancy(planetBId) : null;
  const spinA = subMode === 'spin_tilt' ? computeSpinTiltMetrics(planetAId) : null;
  const spinB = subMode === 'spin_tilt' ? computeSpinTiltMetrics(planetBId) : null;
  const coreA = subMode === 'split_sphere' ? getInteriorLayerSummary(planetAId) : null;
  const coreB = subMode === 'split_sphere' ? getInteriorLayerSummary(planetBId) : null;

  return (
    <div className="fixed inset-x-0 bottom-4 sm:bottom-6 z-40 flex justify-center px-3 sm:px-4 pointer-events-none">
      <div className="glass-panel-glow w-full max-w-3xl max-h-[76vh] overflow-y-auto p-3.5 sm:p-5 rounded-3xl border border-indigo-500/40 pointer-events-auto space-y-3 shadow-2xl">
        {/* Header & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div className="flex items-center space-x-2 text-indigo-400">
            <Scale className="w-5 h-5 shrink-0" />
            <span className="text-xs font-mono font-bold tracking-wider uppercase">
              {isVi ? `CÔNG CỤ SO SÁNH 3.0 (${catalog.length} THIÊN THỂ)` : `COMPARE 3.0 (${catalog.length} BODIES)`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                toggleTrueSize();
              }}
              className={`px-3 py-1 rounded-full text-xs font-mono transition-all cursor-pointer ${
                trueSize
                  ? 'bg-indigo-500 text-white font-bold shadow-md shadow-indigo-500/30'
                  : 'bg-white/10 text-slate-300 hover:bg-white/20'
              }`}
            >
              {trueSize
                ? (isVi ? 'TỶ LỆ THỰC TẾ: BẬT' : 'TRUE SCALE: ACTIVE')
                : (isVi ? 'TỶ LỆ TRỰC QUAN' : 'VISUAL SCALE')}
            </button>

            <button
              type="button"
              aria-label={t('common.close')}
              title={t('common.close')}
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                setCompareMode(false);
              }}
              className="p-1 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Compare 3.0 Sub-Mode Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {SUB_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                setSubMode(m.id);
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-mono transition-all cursor-pointer ${
                subMode === m.id
                  ? 'bg-cyan-500 text-slate-950 font-bold'
                  : 'bg-white/10 text-slate-300 hover:bg-white/20'
              }`}
            >
              {isVi ? m.labelVi : m.labelEn}
            </button>
          ))}
        </div>

        {/* Group Preset Bar for Lineup / Spin / Survival */}
        {(subMode === 'lineup' || subMode === 'spin_tilt' || subMode === 'survival_matrix') && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10px] font-mono text-slate-400 uppercase flex items-center gap-1 mr-1">
              <Layers className="w-3 h-3 text-cyan-400" />
              {isVi ? 'Nhóm:' : 'Preset:'}
            </span>
            {GROUP_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  AudioManager.getInstance().playUIClick();
                  setGroupPreset(p.id);
                }}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-mono cursor-pointer ${
                  groupPreset === p.id
                    ? 'bg-indigo-500/80 text-white font-semibold'
                    : 'bg-white/5 text-slate-300 hover:bg-white/15'
                }`}
              >
                {isVi ? p.labelVi : p.labelEn}
              </button>
            ))}
          </div>
        )}

        {/* Planet Selectors (35+ bodies) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5">
          <div>
            <label className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block mb-1">
              {isVi ? 'Thiên Thể A' : 'Body A'}
            </label>
            <select
              value={planetAId}
              onChange={(e) => {
                AudioManager.getInstance().playUIClick();
                setComparePlanets(e.target.value, planetBId);
              }}
              className="w-full bg-slate-900/90 text-white text-xs rounded-xl p-2 border border-white/20 outline-none"
            >
              {catalog.map((item) => (
                <option key={item.id} value={item.id}>
                  {isVi ? item.nameVi : item.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block mb-1">
              {isVi ? 'Thiên Thể B' : 'Body B'}
            </label>
            <select
              value={planetBId}
              onChange={(e) => {
                AudioManager.getInstance().playUIClick();
                setComparePlanets(planetAId, e.target.value);
              }}
              className="w-full bg-slate-900/90 text-white text-xs rounded-xl p-2 border border-white/20 outline-none"
            >
              {catalog.map((item) => (
                <option key={item.id} value={item.id}>
                  {isVi ? item.nameVi : item.nameEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mode-Specific Readouts */}
        {subMode === 'survival_matrix' ? (
          <PlanetarySurvivalMatrix bodyIds={presetIds.slice(0, 9)} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
            {/* Metrics for A */}
            <div className="bg-white/5 p-3 rounded-2xl space-y-1.5 border border-white/5 font-mono">
              <div className="text-sm font-bold text-sky-400 font-sans">{dataA.displayName}</div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center text-slate-400"><Ruler className="w-3 h-3 mr-1 text-sky-400" /> {t('targetHud.diameter')}:</span>
                <span className="text-white">{dataA.diameterKm.toLocaleString()} km</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center text-slate-400"><Weight className="w-3 h-3 mr-1 text-amber-400" /> {t('targetHud.gravity')}:</span>
                <span className="text-white">{dataA.gravityMs2} m/s²</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center text-slate-400"><Clock className="w-3 h-3 mr-1 text-emerald-400" /> {isVi ? 'Chu kỳ quay' : 'Day'}:</span>
                <span className="text-white">{dataA.dayLengthHours}h</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center text-slate-400"><Thermometer className="w-3 h-3 mr-1 text-rose-400" /> {t('targetHud.meanTemp')}:</span>
                <span className="text-white">{dataA.meanTemperatureC}°C</span>
              </div>
              {dropA && (
                <div className="pt-1 border-t border-white/10 text-[11px] text-cyan-200">
                  100m: {isVi ? 'Tạ' : 'Iron'} {dropA.ballTimeS}s · {isVi ? 'Lông vũ' : 'Feather'} {dropA.featherTimeS}s
                </div>
              )}
              {tankA && (
                <div className="pt-1 border-t border-white/10 text-[11px] text-cyan-200">
                  {tankA.densityGcm3} g/cm³ · {tankA.floats ? (isVi ? 'Nổi trên nước' : 'Floats') : (isVi ? 'Chìm xuống đáy' : 'Sinks')}
                </div>
              )}
              {spinA && (
                <div className="pt-1 border-t border-white/10 text-[11px] text-cyan-200">
                  {isVi ? 'Nghiêng' : 'Tilt'}: {spinA.axialTiltDeg}° · {spinA.retrograde ? (isVi ? 'Quay ngược' : 'Retrograde') : (isVi ? 'Thuận chiều' : 'Prograde')}
                </div>
              )}
              {coreA && (
                <div className="pt-1 border-t border-white/10 text-[11px] text-cyan-200">
                  {coreA.layers.map((l) => (isVi ? l.labelVi : l.labelEn)).join(' · ')}
                </div>
              )}
            </div>

            {/* Metrics for B */}
            <div className="bg-white/5 p-3 rounded-2xl space-y-1.5 border border-white/5 font-mono">
              <div className="text-sm font-bold text-amber-400 font-sans">{dataB.displayName}</div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center text-slate-400"><Ruler className="w-3 h-3 mr-1 text-sky-400" /> {t('targetHud.diameter')}:</span>
                <span className="text-white">{dataB.diameterKm.toLocaleString()} km</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center text-slate-400"><Weight className="w-3 h-3 mr-1 text-amber-400" /> {t('targetHud.gravity')}:</span>
                <span className="text-white">{dataB.gravityMs2} m/s²</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center text-slate-400"><Clock className="w-3 h-3 mr-1 text-emerald-400" /> {isVi ? 'Chu kỳ quay' : 'Day'}:</span>
                <span className="text-white">{dataB.dayLengthHours}h</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center text-slate-400"><Thermometer className="w-3 h-3 mr-1 text-rose-400" /> {t('targetHud.meanTemp')}:</span>
                <span className="text-white">{dataB.meanTemperatureC}°C</span>
              </div>
              {dropB && (
                <div className="pt-1 border-t border-white/10 text-[11px] text-amber-200">
                  100m: {isVi ? 'Tạ' : 'Iron'} {dropB.ballTimeS}s · {isVi ? 'Lông vũ' : 'Feather'} {dropB.featherTimeS}s
                </div>
              )}
              {tankB && (
                <div className="pt-1 border-t border-white/10 text-[11px] text-amber-200">
                  {tankB.densityGcm3} g/cm³ · {tankB.floats ? (isVi ? 'Nổi trên nước' : 'Floats') : (isVi ? 'Chìm xuống đáy' : 'Sinks')}
                </div>
              )}
              {spinB && (
                <div className="pt-1 border-t border-white/10 text-[11px] text-amber-200">
                  {isVi ? 'Nghiêng' : 'Tilt'}: {spinB.axialTiltDeg}° · {spinB.retrograde ? (isVi ? 'Quay ngược' : 'Retrograde') : (isVi ? 'Thuận chiều' : 'Prograde')}
                </div>
              )}
              {coreB && (
                <div className="pt-1 border-t border-white/10 text-[11px] text-amber-200">
                  {coreB.layers.map((l) => (isVi ? l.labelVi : l.labelEn)).join(' · ')}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
