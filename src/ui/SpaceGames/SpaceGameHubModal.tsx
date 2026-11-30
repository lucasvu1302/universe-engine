import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  Anchor,
  Award,
  Box,
  Building2,
  Coins,
  Cpu,
  Flame,
  Gamepad2,
  Gauge,
  Navigation,
  Pickaxe,
  Play,
  Rocket,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { useAppStore, type ActiveSpaceGame } from '@/stores/useAppStore';
import {
  SPACE_GAME_LIST,
  type ActiveSpaceGameId,
} from '@/scenes/SpaceGames/spaceGameRegistry';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useTranslation } from '@/i18n';
import {
  COSMIC_PRESTIGE_MIN_SHARDS,
  COSMIC_TALENT_META,
  calculateClaimableShards,
  evaluateSpaceAchievements,
  getCosmicTalentCost,
  type SpaceAchievementCategory,
  type SpaceAchievementProgressInput,
} from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';
import {
  buildAllyDroneRig,
  buildAstronautRig,
  buildBossTitanRig,
  buildDefenseTowerRig,
  buildRealisticHumanRig,
  buildSpaceMechRig,
  disposeObjectTree,
} from '@/scenes/SpaceGames/shared/CharacterModels';

type ExtendedGameId = ActiveSpaceGameId;

const GAME_ICONS: Record<ActiveSpaceGameId, React.ReactNode> = {
  starlight_sanctuary: <Sparkles className="w-5 h-5" />,
  astro_survivor: <Flame className="w-5 h-5" />,
  jetpack_odyssey: <Rocket className="w-5 h-5" />,
  mech_arena: <Cpu className="w-5 h-5" />,
  exo_miner: <Pickaxe className="w-5 h-5" />,
  zero_g_rescue: <Anchor className="w-5 h-5" />,
  cosmic_bastion: <Shield className="w-5 h-5" />,
  starship_fleet: <Navigation className="w-5 h-5" />,
  orbital_racing: <Gauge className="w-5 h-5" />,
  mars_colony: <Building2 className="w-5 h-5" />,
};

type ArmoryUnitId = 'mech' | 'astronaut' | 'boss_titan' | 'railgun_tower' | 'striker_drone' | 'pilgrim';

const ARMORY_UNITS: Array<{
  id: ArmoryUnitId;
  nameVi: string;
  nameEn: string;
  roleVi: string;
  roleEn: string;
  statsVi: string;
  statsEn: string;
}> = [
  {
    id: 'mech',
    nameVi: 'Chiến Giáp Orbital MK-VIII',
    nameEn: 'Orbital Mech MK-VIII',
    roleVi: 'Đấu Trường Mech 3D',
    roleEn: 'Orbital Mech Arena 3D',
    statsVi: 'Cao 8m · Pháo Plasma & Siêu Pháo Railgun · Overdrive 2×',
    statsEn: '8m Chassis · Plasma Autocannon & Piercing Railgun · 2× Overdrive',
  },
  {
    id: 'astronaut',
    nameVi: 'Chiến Binh EVA Tinh Tú',
    nameEn: 'Astral EVA Vanguard',
    roleVi: 'Astro Survivor · Jetpack Odyssey · Zero-G',
    roleEn: 'Astro Survivor · Jetpack Odyssey · Zero-G',
    statsVi: 'Bộ đồ áp suất cao · Móc kéo từ trường · Jetpack đa trọng lực',
    statsEn: 'Pressurized EVA Suit · Magnetic Grapple · Multi-Gravity Jetpack',
  },
  {
    id: 'boss_titan',
    nameVi: 'Omega Titan Leviathan',
    nameEn: 'Omega Titan Leviathan',
    roleVi: 'Siêu Trùm Đợt 10',
    roleEn: 'Wave-10 Mega-Boss',
    statsVi: 'Giáp siêu nặng · Pháo kích đa vùng cảnh báo đỏ',
    statsEn: 'Heavy Carapace · Multi-Ring Red Artillery Telegraphs',
  },
  {
    id: 'railgun_tower',
    nameVi: 'Tháp Pháo Railgun Tiến Hóa',
    nameEn: 'Evolved Railgun Bastion',
    roleVi: 'Pháo Đài Vũ Trụ 3D',
    roleEn: 'Cosmic Bastion Defense 3D',
    statsVi: 'Tầm bắn cực xa · Cộng hưởng nguyên tố +25% lên mục tiêu chậm',
    statsEn: 'Extreme Range · +25% Elemental Resonance vs Slowed Targets',
  },
  {
    id: 'striker_drone',
    nameVi: 'Drone Chiến Đấu Striker',
    nameEn: 'Striker Combat Drone',
    roleVi: 'Phi Đội Hộ Vệ AI',
    roleEn: 'AI Drone Squadron',
    statsVi: 'Bắn tự động 0.45s · Ưu tiên mục tiêu áp sát Lõi',
    statsEn: '0.45s Auto-Fire Cadence · Targets Threat Closest to Core',
  },
  {
    id: 'pilgrim',
    nameVi: 'Hành Giả Ánh Sao',
    nameEn: 'Starlight Pilgrim',
    roleVi: 'Chùa Ánh Sao 3D',
    roleEn: 'Starlight Sanctuary 3D',
    statsVi: 'Tùy biến pháp phục, kiểu tóc, linh thú & nghi lễ thiền định',
    statsEn: 'Customizable Robes, Hairstyles, Spirit Pets & Meditation Poses',
  },
];

class ArmoryCanvasBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="h-full flex items-center justify-center text-xs text-slate-400 font-mono">
          3D WebGL Preview Unavailable
        </div>
      );
    }
    return this.props.children;
  }
}

const ArmoryUnitMesh: React.FC<{ unitId: ArmoryUnitId; yaw: number }> = ({ unitId, yaw }) => {
  const groupRef = useRef<THREE.Group>(null);
  const rigObj = useMemo(() => {
    if (unitId === 'mech') return buildSpaceMechRig('cobalt').root;
    if (unitId === 'astronaut') return buildAstronautRig('#38bdf8').root;
    if (unitId === 'boss_titan') return buildBossTitanRig().root;
    if (unitId === 'railgun_tower') {
      const t = buildDefenseTowerRig('railgun', 5);
      t.setEvolution('orbital_lance');
      return t.root;
    }
    if (unitId === 'striker_drone') return buildAllyDroneRig('striker').root;
    return buildRealisticHumanRig({ outfit: 'astral_robe', hair: 'topknot_zen', hasIncense: true }).root;
  }, [unitId]);

  useEffect(() => {
    return () => {
      disposeObjectTree(rigObj);
    };
  }, [rigObj]);

  useFrame((_, dt) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = yaw + performance.now() * 0.00035 + dt * 0;
    }
  });

  const scale = unitId === 'boss_titan' ? 0.55 : unitId === 'mech' ? 0.72 : unitId === 'striker_drone' ? 1.5 : 1.05;
  const posY = unitId === 'striker_drone' ? 0.2 : -1.1;

  return (
    <group ref={groupRef} position={[0, posY, 0]} scale={[scale, scale, scale]}>
      <primitive object={rigObj} />
    </group>
  );
};

export const SpaceGameHubModal: React.FC = () => {
  const { t, language } = useTranslation();
  const isVi = language === 'vi';

  const isOpen = useAppStore((s) => s.gameHubOpen);
  const setGameHubOpen = useAppStore((s) => s.setGameHubOpen);
  const progress = useAppStore((s) => s.gameProgress);
  const performCosmicPrestige = useAppStore((s) => s.performCosmicPrestige);
  const purchaseCosmicTalent = useAppStore((s) => s.purchaseCosmicTalent);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const [showAchievements, setShowAchievements] = useState(false);
  const [achCategory, setAchCategory] = useState<SpaceAchievementCategory>('all');
  const [armoryOpen, setArmoryOpen] = useState(false);
  const [selectedArmoryUnit, setSelectedArmoryUnit] = useState<ArmoryUnitId>('mech');
  const [armoryYaw, setArmoryYaw] = useState(0.4);
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });

  useEffect(() => {
    if (!isOpen) return;
    closeBtnRef.current?.focus();
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleTabTrap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const focusables = dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    dialog.addEventListener('keydown', handleTabTrap);
    return () => dialog.removeEventListener('keydown', handleTabTrap);
  }, [isOpen]);

  useEffect(() => {
    if (!armoryOpen) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setArmoryOpen(false);
    };
    window.addEventListener('keydown', onEscape, true);
    return () => window.removeEventListener('keydown', onEscape, true);
  }, [armoryOpen]);

  const achSummary = useMemo(
    () => evaluateSpaceAchievements(progress as unknown as SpaceAchievementProgressInput),
    [progress]
  );

  if (!isOpen) return null;

  const handleLaunch = (id: ExtendedGameId) => {
    AudioManager.getInstance().playUIClick();
    ModeOrchestrator.getInstance().enterSpaceGame(id as Exclude<ActiveSpaceGame, 'none'>);
  };

  const extProgress = progress as unknown as {
    rescueBestSector?: number;
    fleetBestWave?: number;
    fleetBestScore?: number;
    racingBestLap?: Record<string, number | null>;
    racingBestRank?: Record<string, string | null>;
    colonyBestSol?: number;
    colonyBestPopulation?: number;
  };

  const renderStatPill = (id: ExtendedGameId) => {
    if (id === 'astro_survivor') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-sky-300">
          <Trophy className="w-3 h-3" />
          {isVi ? 'Kỷ lục:' : 'Best:'} {progress.survivorBestScore} · W{progress.survivorBestWave}
        </span>
      );
    }
    if (id === 'jetpack_odyssey') {
      const worldOrder = ['enceladus', 'mars', 'venus', 'moon', 'titan', 'io'] as const;
      let bestTime: number | null = null;
      let bestRank: string | null = null;
      const times = progress.odysseyBestTime as Record<string, number | null>;
      const ranks = progress.odysseyBestRank as Record<string, string | null>;
      for (const w of worldOrder) {
        const wt = times[w] ?? null;
        if (wt !== null && (bestTime === null || wt < bestTime)) {
          bestTime = wt;
          bestRank = ranks[w] ?? null;
        }
      }
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-300">
          <Sparkles className="w-3 h-3" />
          {bestTime !== null
            ? `${bestTime.toFixed(1)}s (${bestRank ?? '-'})`
            : isVi ? '6 Thế Giới · 0.11g–0.90g' : '6 Worlds · 0.11g–0.90g'}
        </span>
      );
    }
    if (id === 'mech_arena') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-300">
          <Coins className="w-3 h-3" />
          {progress.mechCredits} CR · LV.{progress.mechUpgrades.armor}/{progress.mechUpgrades.weapon}/{progress.mechUpgrades.booster}
        </span>
      );
    }
    if (id === 'exo_miner') {
      const tLv = progress.minerUpgrades.turrets;
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-300">
          <Coins className="w-3 h-3" />
          {progress.minerCredits} CR ·{' '}
          {tLv <= 3
            ? `${tLv}/3 ${isVi ? 'Tháp Pháo' : 'Turrets'}`
            : `3 ${isVi ? 'Tháp' : 'Turrets'} · LV.${tLv}`}
        </span>
      );
    }
    if (id === 'cosmic_bastion') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-cyan-300">
          <Trophy className="w-3 h-3" />
          {progress.bastionBestWave > 0
            ? `${isVi ? 'Đợt' : 'Wave'} ${progress.bastionBestWave} · ${progress.bastionTotalKills} ${isVi ? 'Quái' : 'Kills'}`
            : isVi ? '4 Quần Xã · 8 Ô · Vô Hạn ∞' : '4 Biomes · 8 Pads · Endless ∞'}
        </span>
      );
    }
    if (id === 'starlight_sanctuary') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-200">
          <Sparkles className="w-3 h-3" />
          {isVi ? 'Công đức:' : 'Merit:'} {progress.sanctuaryMerit} · {progress.sanctuaryLotus}{' '}
          {isVi ? 'Hoa Sen' : 'Lotus'}
        </span>
      );
    }
    if (id === 'starship_fleet') {
      const bw = extProgress.fleetBestWave ?? 0;
      const bs = extProgress.fleetBestScore ?? 0;
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-indigo-300">
          <Trophy className="w-3 h-3" />
          {bw > 0
            ? `${isVi ? 'Đợt' : 'Wave'} ${bw} · ${bs}`
            : isVi ? '4 Tiêm Kích · Khiên 4 Hướng' : '4 Fighters · 4-Arc Shields'}
        </span>
      );
    }
    if (id === 'orbital_racing') {
      const laps = extProgress.racingBestLap ?? {};
      const validLaps = Object.values(laps).filter((x): x is number => x !== null && x !== undefined);
      const fastest = validLaps.length > 0 ? Math.min(...validLaps) : null;
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-orange-300">
          <Gauge className="w-3 h-3" />
          {fastest !== null
            ? `${isVi ? 'Vòng nhanh:' : 'Best Lap:'} ${fastest.toFixed(1)}s`
            : isVi ? 'Mars & Saturn · 3 Vòng' : 'Mars & Saturn · 3 Laps'}
        </span>
      );
    }
    if (id === 'mars_colony') {
      const sol = extProgress.colonyBestSol ?? 0;
      const pop = extProgress.colonyBestPopulation ?? 0;
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-rose-300">
          <Building2 className="w-3 h-3" />
          {sol > 0
            ? `Sol ${sol} · ${pop} ${isVi ? 'Cư dân' : 'Pop'}`
            : isVi ? '10 Bãi · Bão Bụi Toàn Cầu' : '10 Pads · Global Dust Storms'}
        </span>
      );
    }
    const bestSec = extProgress.rescueBestSector ?? 1;
    return (
      <span data-testid="hub-rescue-sector-pill" className="inline-flex items-center gap-1 text-[10px] font-mono text-violet-300">
        <Trophy className="w-3 h-3" />
        {progress.rescueBestRank
          ? `${isVi ? 'Hạng' : 'Rank'} ${progress.rescueBestRank} · S${bestSec} · ${progress.rescueBestScore}`
          : isVi ? `Khu Vực S${bestSec} · 4 Lõi · 120s` : `Best S${bestSec} · 4 Cores · 120s`}
      </span>
    );
  };

  const filteredAchievements =
    achCategory === 'all'
      ? achSummary.items
      : achSummary.items.filter((item) => item.category === achCategory);

  const selectedArmoryMeta = ARMORY_UNITS.find((u) => u.id === selectedArmoryUnit) ?? ARMORY_UNITS[0];

  return (
    <div
      data-testid="space-game-hub-backdrop"
      onClick={() => setGameHubOpen(false)}
      className="fixed inset-0 z-[55] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 pointer-events-auto"
    >
      <div
        ref={dialogRef}
        data-testid="space-game-hub-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="space-game-hub-title"
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="glass-panel-glow vip-card-sheen w-full max-w-5xl max-h-[90dvh] overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar rounded-3xl border border-cyan-400/40 p-4 sm:p-6 space-y-4 shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-2xl bg-gradient-to-br from-cyan-500/25 to-violet-500/25 border border-cyan-400/40 text-cyan-300 shrink-0">
              <Gamepad2 className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 id="space-game-hub-title" className="text-sm sm:text-xl font-bold text-white tracking-wide leading-snug">
                {t('games.hubTitle')}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300">
                {isVi
                  ? '10 trò chơi 3D hành động, chiến thuật, đua tốc độ & xây dựng thuộc địa hoàn toàn ngoại tuyến'
                  : '10 offline 3D action, fleet tactics, anti-grav racing, colony builder & sanctuary games'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="hub-achievements-btn"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                setShowAchievements((v) => !v);
              }}
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                showAchievements
                  ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                  : 'border-amber-400/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>{achSummary.unlockedCount}/50</span>
            </button>
            <button
              type="button"
              data-testid="hub-armory-btn"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                setArmoryOpen(true);
              }}
              className="px-2.5 py-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 hover:bg-cyan-500/30 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Box className="w-3.5 h-3.5" />
              <span>{isVi ? 'Kho 3D' : '3D Armory'}</span>
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              data-testid="space-game-hub-close"
              aria-label={isVi ? 'Đóng Trung Tâm Trò Chơi' : 'Close Space Game Hub'}
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                setGameHubOpen(false);
              }}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Cosmic Prestige & 4-Branch Talent Tree */}
        {(() => {
          const claimable = calculateClaimableShards(progress);
          const canPrestige = claimable >= COSMIC_PRESTIGE_MIN_SHARDS;
          return (
            <div
              data-testid="hub-prestige-panel"
              className="rounded-2xl bg-gradient-to-r from-indigo-950/75 via-slate-900/85 to-violet-950/75 border border-violet-400/35 p-3 sm:p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs sm:text-sm font-bold text-violet-200 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                      {t('games.prestigeTitle')}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/35 text-amber-200">
                      {t('games.prestigeShardsLabel')}: {progress.cosmicShards}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-violet-500/20 border border-violet-400/35 text-violet-200">
                      {t('games.prestigeCountLabel')}: {progress.prestigeCount}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">{t('games.prestigeSub')}</p>
                </div>

                <button
                  type="button"
                  data-testid="hub-prestige-btn"
                  disabled={!canPrestige}
                  onClick={() => {
                    if (performCosmicPrestige()) {
                      AudioManager.getInstance().playLevelUp();
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shrink-0 ${
                    canPrestige
                      ? 'bg-gradient-to-r from-amber-400 to-violet-400 hover:from-amber-300 hover:to-violet-300 text-slate-950 shadow-md shadow-amber-500/20 cursor-pointer'
                      : 'bg-slate-800/80 border border-white/10 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {t('games.prestigeBtn')} (+{claimable})
                  </span>
                  {!canPrestige && (
                    <span className="text-[10px] font-mono opacity-80">
                      · {t('games.prestigeMinNotice')}
                    </span>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                {COSMIC_TALENT_META.map((talent) => {
                  const lv = progress.cosmicTalents[talent.key] ?? 0;
                  const cost = getCosmicTalentCost(lv);
                  const canBuy = progress.cosmicShards >= cost;
                  return (
                    <button
                      key={talent.key}
                      type="button"
                      data-testid={`hub-talent-${talent.key}`}
                      disabled={!canBuy}
                      onClick={() => {
                        if (purchaseCosmicTalent(talent.key)) {
                          AudioManager.getInstance().playUIClick();
                        }
                      }}
                      className={`text-left rounded-xl border px-2.5 py-2 transition-all ${talent.accentClass} ${
                        canBuy ? 'cursor-pointer' : 'opacity-65 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold truncate">{t(talent.titleKey)}</span>
                        <span className="text-[10px] font-mono font-semibold shrink-0">LV.{lv}</span>
                      </div>
                      <div className="flex items-center justify-between gap-1 mt-0.5 text-[10px] opacity-90">
                        <span className="truncate">{t(talent.descKey)}</span>
                        <span className="font-mono font-bold shrink-0">{cost}✦</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* F81: 50-Achievement Tracker Panel */}
        {showAchievements && (
          <div
            data-testid="hub-achievements-panel"
            className="rounded-2xl bg-slate-900/90 border border-amber-400/35 p-3 sm:p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-300" />
                <span className="text-xs sm:text-sm font-bold text-white">
                  {isVi ? `Bảng Thành Tựu Vũ Trụ (${achSummary.unlockedCount}/50)` : `Cosmic Achievements (${achSummary.unlockedCount}/50)`}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {(['all', 'combat', 'exploration', 'colony', 'mastery'] as SpaceAchievementCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setAchCategory(cat)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
                      achCategory === cat ? 'bg-amber-400 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    {cat.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto vip-scrollbar pr-1">
              {filteredAchievements.map((ach) => (
                <div
                  key={ach.id}
                  className={`rounded-xl border p-2 text-[11px] ${
                    ach.unlocked ? 'border-emerald-400/45 bg-emerald-500/10' : 'border-white/10 bg-white/5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-white truncate">{isVi ? ach.titleVi : ach.titleEn}</span>
                    <span className={`font-mono text-[10px] shrink-0 ${ach.unlocked ? 'text-emerald-300' : 'text-slate-400'}`}>
                      {ach.current}/{ach.target}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300 truncate">{isVi ? ach.descVi : ach.descEn}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 10 Character-Driven 3D Game Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {SPACE_GAME_LIST.map((card) => (
            <div
              key={card.id}
              className={`rounded-2xl bg-slate-900/75 border p-4 flex flex-col justify-between gap-3 transition-all ${card.accentBorder}`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className={`p-2 rounded-xl ${card.iconBg}`}>{GAME_ICONS[card.id]}</div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold ${card.badgeBg}`}>
                    {isVi ? card.genreVi : card.genreEn}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    {card.titleKey ? t(card.titleKey) : isVi ? card.titleVi : card.titleEn}
                  </h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {isVi ? card.subVi : card.subEn}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  {renderStatPill(card.id)}
                </div>
                <button
                  type="button"
                  data-testid={`launch-game-${card.id}`}
                  onMouseEnter={() => card.prefetch()}
                  onFocus={() => card.prefetch()}
                  onClick={() => handleLaunch(card.id)}
                  className="w-full py-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-cyan-500/20 transition-all cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-slate-950" />
                  <span>{t('games.playNow')}</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Footer Info Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] text-slate-400 font-mono">
          <span>{isVi ? '100% Ngoại tuyến · Lưu kỷ lục tự động' : '100% Offline · Auto Local Save'}</span>
          <span>{isVi ? 'Desktop: WASD + Chuột · Mobile: Tay Cầm Ảo 2 Ngón' : 'Desktop: WASD + Mouse · Mobile: Dual-Thumb Pad'}</span>
        </div>
      </div>

      {/* F82: 3D Armory Showcase Inspector Modal */}
      {armoryOpen && (
        <div
          data-testid="hub-armory-modal"
          onClick={(e) => {
            e.stopPropagation();
            setArmoryOpen(false);
          }}
          className="fixed inset-0 z-[65] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel-glow rounded-3xl border border-cyan-400/45 max-w-2xl w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2">
                <Box className="w-5 h-5 text-cyan-300" />
                <h3 className="text-base font-bold text-white">
                  {isVi ? 'Kho Trưng Bày Mô Hình 3D' : '3D Armory Showcase'}
                </h3>
              </div>
              <button
                type="button"
                data-testid="hub-armory-close"
                onClick={() => setArmoryOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {ARMORY_UNITS.map((unit) => (
                <button
                  key={unit.id}
                  type="button"
                  data-testid={`armory-unit-${unit.id}`}
                  onClick={() => setSelectedArmoryUnit(unit.id)}
                  className={`px-2.5 py-1.5 rounded-xl border text-left text-[11px] cursor-pointer transition ${
                    selectedArmoryUnit === unit.id
                      ? 'border-cyan-400 bg-cyan-500/20 text-white font-bold'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="truncate">{isVi ? unit.nameVi : unit.nameEn}</div>
                </button>
              ))}
            </div>

            <div
              className="h-64 rounded-2xl border border-white/10 bg-slate-950/90 overflow-hidden relative cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => {
                dragRef.current = { active: true, lastX: e.clientX };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current.active) return;
                const dx = e.clientX - dragRef.current.lastX;
                dragRef.current.lastX = e.clientX;
                setArmoryYaw((y) => y + dx * 0.015);
              }}
              onPointerUp={() => {
                dragRef.current.active = false;
              }}
              onPointerLeave={() => {
                dragRef.current.active = false;
              }}
            >
              <ArmoryCanvasBoundary>
                <Canvas camera={{ position: [0, 1.3, 4.4], fov: 42 }}>
                  <ambientLight intensity={0.85} />
                  <directionalLight position={[4, 6, 5]} intensity={1.8} color="#f8fafc" />
                  <directionalLight position={[-4, 3, -4]} intensity={0.7} color="#38bdf8" />
                  <ArmoryUnitMesh unitId={selectedArmoryUnit} yaw={armoryYaw} />
                </Canvas>
              </ArmoryCanvasBoundary>
              <div className="absolute bottom-2 right-3 text-[10px] font-mono text-slate-400 pointer-events-none">
                {isVi ? 'Kéo để xoay 360°' : 'Drag to rotate 360°'}
              </div>
            </div>

            <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs space-y-1">
              <div className="font-bold text-cyan-200">{isVi ? selectedArmoryMeta.nameVi : selectedArmoryMeta.nameEn}</div>
              <div className="text-[11px] text-amber-300 font-mono">{isVi ? selectedArmoryMeta.roleVi : selectedArmoryMeta.roleEn}</div>
              <div className="text-slate-300">{isVi ? selectedArmoryMeta.statsVi : selectedArmoryMeta.statsEn}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
