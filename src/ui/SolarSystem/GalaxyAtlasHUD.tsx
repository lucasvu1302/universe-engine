import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  ExternalLink,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  GALACTIC_HABITABLE_ZONE,
  MILKY_WAY_LANDMARKS,
  MILKY_WAY_SPIRAL_ARMS,
  S2_ECCENTRICITY,
  S2_ORBITAL_PERIOD_YEARS,
  S2_REAL_PRECESSION_ARCMIN_PER_ORBIT,
  getGalaxyLandmarkById,
  type GalaxyLandmarkActionType,
  type GalaxyLandmarkCategory,
  type GalaxyLandmarkId,
  type GalaxyLandmarkSpec,
} from '@/data/milkyWayAtlasData';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useI18nStore } from '@/i18n';

export interface GalaxyAtlasHUDProps {
  selectedId?: GalaxyLandmarkId | null;
  onSelectLandmark?: (id: GalaxyLandmarkId | null) => void;
  onEnterTarget?: (id: GalaxyLandmarkId) => void;
  onLockView?: (id: GalaxyLandmarkId) => void;
  isVi?: boolean;
}

type FilterCategory = 'all' | GalaxyLandmarkCategory;

const CATEGORY_LABELS: Record<FilterCategory, { vi: string; en: string }> = {
  all: { vi: 'Tất cả (14)', en: 'All (14)' },
  exoplanet: { vi: 'Ngoại hành tinh (5)', en: 'Exoplanets (5)' },
  nebula: { vi: 'Tinh vân (3)', en: 'Nebulae (3)' },
  core: { vi: 'Tâm Ngân Hà', en: 'Core' },
  compact_star: { vi: 'Sao đặc / LBV', en: 'Compact / LBV' },
  cluster: { vi: 'Cụm sao cầu', en: 'Clusters' },
  solar_system: { vi: 'Hệ Mặt Trời', en: 'Solar System' },
};

function getActionLabel(actionType: GalaxyLandmarkActionType, isVi: boolean): string {
  switch (actionType) {
    case 'exoplanet_atlas':
      return isVi ? 'Vào Hệ Ngoại Hành Tinh →' : 'Enter Exoplanet System →';
    case 'relativity_lab':
      return isVi ? 'Mở Phòng Thí Nghiệm Tương Đối →' : 'Open Relativity Lab →';
    case 'stellar_lab':
      return isVi ? 'Mở Phòng Thí Nghiệm Tiến Hóa Sao →' : 'Open Stellar Lab →';
    case 'solar_system':
      return isVi ? 'Vào Hệ Mặt Trời →' : 'Enter Solar System →';
    case 'lock_view':
      return isVi ? 'Khóa Góc Nhìn & Thông Số' : 'Lock View & Telemetry';
  }
}

export const GalaxyAtlasHUD: React.FC<GalaxyAtlasHUDProps> = ({
  selectedId,
  onSelectLandmark,
  onEnterTarget,
  onLockView,
  isVi: isViProp,
}) => {
  const storeLang = useI18nStore((s) => s.language);
  const isVi = isViProp !== undefined ? isViProp : storeLang === 'vi';

  const [internalSelectedId, setInternalSelectedId] = useState<GalaxyLandmarkId | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<FilterCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsed, setCollapsed] = useState(false);

  const activeSelectedId = selectedId !== undefined ? selectedId : internalSelectedId;
  const selectedLandmark: GalaxyLandmarkSpec | null = useMemo(
    () => (activeSelectedId ? getGalaxyLandmarkById(activeSelectedId) : null),
    [activeSelectedId]
  );

  const filteredLandmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MILKY_WAY_LANDMARKS.filter((lm) => {
      if (categoryFilter !== 'all' && lm.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        lm.nameEn.toLowerCase().includes(q) ||
        lm.nameVi.toLowerCase().includes(q) ||
        lm.id.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, searchQuery]);

  const handleSelect = (id: GalaxyLandmarkId) => {
    AudioManager.getInstance().playUIClick();
    if (selectedId === undefined) {
      setInternalSelectedId(id);
    }
    onSelectLandmark?.(id);
  };

  const handleCtaClick = () => {
    if (!selectedLandmark) return;
    AudioManager.getInstance().playUIClick();
    if (selectedLandmark.actionType === 'lock_view') {
      if (onLockView) {
        onLockView(selectedLandmark.id);
      } else {
        onEnterTarget?.(selectedLandmark.id);
      }
    } else {
      onEnterTarget?.(selectedLandmark.id);
    }
  };

  const isInHabitableZone =
    selectedLandmark !== null &&
    selectedLandmark.galactocentricKpc >= GALACTIC_HABITABLE_ZONE.innerKpc &&
    selectedLandmark.galactocentricKpc <= GALACTIC_HABITABLE_ZONE.outerKpc;

  return (
    <aside
      data-testid="galaxy-atlas-hud"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-x-2.5 bottom-24 max-[429px]:bottom-24 sm:inset-x-auto sm:right-4 sm:top-16 sm:bottom-auto z-40 sm:w-[372px] max-h-[30dvh] sm:max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar rounded-2xl border border-sky-400/35 bg-slate-950/92 p-3 sm:p-3.5 text-slate-100 shadow-2xl backdrop-blur-xl pointer-events-auto"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300">
            <Compass className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-semibold text-white truncate">
              {isVi ? 'Bản Đồ Thiên Hà — 14 Mốc Ngân Hà' : 'Milky Way Atlas — 14 Landmarks'}
            </h2>
            <p className="text-[10px] font-mono text-emerald-300/90 truncate">
              {isVi
                ? `Vành ở được ${GALACTIC_HABITABLE_ZONE.innerKpc}–${GALACTIC_HABITABLE_ZONE.outerKpc} kpc · 4 nhánh xoắn ốc`
                : `Habitable Zone ${GALACTIC_HABITABLE_ZONE.innerKpc}–${GALACTIC_HABITABLE_ZONE.outerKpc} kpc · 4 Spiral Arms`}
            </p>
          </div>
        </div>
        <button
          type="button"
          data-testid="galaxy-atlas-collapse-btn"
          aria-label={
            collapsed
              ? isVi
                ? 'Mở rộng bản đồ Ngân Hà'
                : 'Expand Milky Way Atlas'
              : isVi
                ? 'Thu gọn bản đồ Ngân Hà'
                : 'Collapse Milky Way Atlas'
          }
          onClick={() => setCollapsed((v) => !v)}
          className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
        >
          {collapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      {!collapsed && (
        <>
          {/* 4 Spiral Arms Overview Badges */}
          <div className="mt-2 flex flex-wrap gap-1">
            {MILKY_WAY_SPIRAL_ARMS.map((arm) => (
              <span
                key={arm.id}
                className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9.5px] font-mono text-slate-300"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: arm.colorHex }}
                />
                <span>{isVi ? arm.nameVi : arm.nameEn}</span>
              </span>
            ))}
          </div>

          {/* Search & Category Filter */}
          <div className="mt-2 space-y-1.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                data-testid="galaxy-atlas-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isVi ? 'Tìm mốc Ngân Hà (M42, Sgr A*, Alpha...)': 'Filter 14 landmarks (M42, Sgr A*, Alpha...)'}
                aria-label={isVi ? 'Tìm kiếm mốc Ngân Hà' : 'Search Milky Way landmarks'}
                className="w-full rounded-lg border border-white/10 bg-slate-900/80 py-1 pl-7 pr-2 text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {(Object.keys(CATEGORY_LABELS) as FilterCategory[]).map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`galaxy-filter-${cat}`}
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition cursor-pointer ${
                      active
                        ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {isVi ? CATEGORY_LABELS[cat].vi : CATEGORY_LABELS[cat].en}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Landmark Telemetry Dossier */}
          {selectedLandmark ? (
            <div
              data-testid="galaxy-atlas-dossier"
              className="mt-2.5 rounded-xl border border-sky-400/35 bg-slate-900/85 p-2.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: selectedLandmark.colorHex }}
                    />
                    <span className="font-semibold text-white truncate">
                      {isVi ? selectedLandmark.nameVi : selectedLandmark.nameEn}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                    {selectedLandmark.spectralOrClass} · {selectedLandmark.massOrScale}
                  </div>
                </div>
                {selectedLandmark.localRingMagnified && (
                  <span className="shrink-0 rounded-md border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[9px] text-cyan-200">
                    {isVi ? 'Vành Cục Bộ' : 'Local Ring'}
                  </span>
                )}
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1">
                  <div className="text-[9px] text-slate-400">
                    {isVi ? 'KHOẢNG CÁCH' : 'DISTANCE'}
                  </div>
                  <div data-testid="galaxy-atlas-distance" className="font-bold text-sky-300">
                    {selectedLandmark.distanceFromSunLy} ly
                  </div>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1">
                  <div className="text-[9px] text-slate-400">
                    {isVi ? 'BÁN KÍNH TÂM NGÂN HÀ' : 'GALACTOCENTRIC R'}
                  </div>
                  <div data-testid="galaxy-atlas-galactocentric" className="font-bold text-emerald-300">
                    {selectedLandmark.galactocentricKpc.toFixed(3)} kpc
                    {isInHabitableZone ? (isVi ? ' · Vùng ở được' : ' · GHZ') : ''}
                  </div>
                </div>
              </div>

              <div className="mt-1.5 font-mono text-[10px] text-amber-200/90">
                l = {selectedLandmark.galacticLonDeg.toFixed(2)}° · b ={' '}
                {selectedLandmark.galacticLatDeg >= 0 ? '+' : ''}
                {selectedLandmark.galacticLatDeg.toFixed(2)}°
              </div>

              <p className="mt-1 text-[11px] leading-snug text-slate-300">
                {isVi ? selectedLandmark.summaryVi : selectedLandmark.summaryEn}
              </p>

              {/* S2 Relativistic Precession Panel for Sagittarius A* */}
              {selectedLandmark.id === 'sgr_a_star' && (
                <div
                  data-testid="galaxy-atlas-s2-panel"
                  className="mt-2 rounded-lg border border-amber-400/35 bg-amber-500/10 p-2 font-mono text-[10px] text-amber-100"
                >
                  <div className="flex items-center gap-1 font-semibold text-amber-300">
                    <Sparkles className="h-3 w-3" />
                    <span>
                      {isVi
                        ? 'Quỹ Đạo Sao S2 — Tiến Động Schwarzschild'
                        : 'Star S2 — Schwarzschild Precession'}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[9.5px]">
                    <span>
                      P = {S2_ORBITAL_PERIOD_YEARS} {isVi ? 'năm' : 'yr'}
                    </span>
                    <span>e = {S2_ECCENTRICITY}</span>
                    <span>
                      Δω = +{S2_REAL_PRECESSION_ARCMIN_PER_ORBIT}′/
                      {isVi ? 'vòng' : 'orbit'}
                    </span>
                  </div>
                </div>
              )}

              <button
                type="button"
                data-testid="galaxy-atlas-enter-btn"
                onClick={handleCtaClick}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-400/60 bg-sky-500/25 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-500/40 cursor-pointer"
              >
                {selectedLandmark.actionType === 'lock_view' ? (
                  <Crosshair className="h-3.5 w-3.5" />
                ) : (
                  <ExternalLink className="h-3.5 w-3.5" />
                )}
                <span>{getActionLabel(selectedLandmark.actionType, isVi)}</span>
              </button>
            </div>
          ) : (
            <div className="mt-2 rounded-xl border border-white/10 bg-slate-900/60 px-2.5 py-1.5 text-[11px] text-slate-300">
              {isVi
                ? 'Chọn một trong 14 mốc trên bản đồ 3D hoặc danh sách dưới đây để xem tọa độ thiên hà và mở phòng thí nghiệm.'
                : 'Select any of the 14 landmarks in 3D space or from the directory below to inspect coordinates and launch its lab.'}
            </div>
          )}

          {/* 14-Landmark Directory List */}
          <div className="mt-2 grid grid-cols-1 gap-1 max-h-36 overflow-y-auto pr-0.5 vip-scrollbar">
            {filteredLandmarks.map((lm) => {
              const active = lm.id === activeSelectedId;
              return (
                <button
                  key={lm.id}
                  type="button"
                  data-testid={`galaxy-landmark-btn-${lm.id}`}
                  onClick={() => handleSelect(lm.id)}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1 text-left text-[11px] transition cursor-pointer ${
                    active
                      ? 'border-sky-400/70 bg-sky-500/20 text-white font-semibold'
                      : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: lm.colorHex }}
                    />
                    <span className="truncate">{isVi ? lm.nameVi : lm.nameEn}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-slate-400">
                    {lm.distanceFromSunLy === 0 ? '0 ly' : `${lm.distanceFromSunLy} ly`}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </aside>
  );
};
