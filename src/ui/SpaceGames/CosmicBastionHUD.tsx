import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Coins,
  Crosshair,
  Flame,
  PlusCircle,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  Wrench,
  Zap,
} from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useTranslation } from '@/i18n';
import { DesktopActionBar } from '@/ui/SpaceGames/DesktopActionBar';
import { MobileGameControls } from '@/ui/SpaceGames/MobileGameControls';
import {
  BASTION_BARRIER_BUILD_COST,
  BASTION_BIOMES,
  BASTION_DRONE_MEDIC_COST,
  BASTION_DRONE_STRIKER_COST,
  BASTION_EVOLUTION_BRANCHES,
  BASTION_EVOLUTION_COST,
  BASTION_FORTIFICATION_UPGRADE_COST,
  BASTION_MINEFIELD_BUILD_COST,
  BASTION_TOWER_SPECS,
  BASTION_TOWER_TYPES,
  cosmicBastionChannel,
  getBastionStatUpgradeCost,
  type BastionBiomeId,
  type BastionEvolutionId,
  type BastionMutatorId,
  type BastionStatKey,
  type CosmicBastionHudSnapshot,
} from '@/scenes/SpaceGames/engines/cosmicBastionEngine';

const STAT_KEYS: BastionStatKey[] = ['heroWeapon', 'citadelArmor', 'orbitalPower', 'goldBoost'];

const BIOME_LABELS: Record<BastionBiomeId, { vi: string; en: string; activeClass: string }> = {
  star_citadel: {
    vi: 'Tinh Tú',
    en: 'Citadel',
    activeClass: 'border-cyan-400 bg-cyan-500/25 text-cyan-100',
  },
  mars_iron: {
    vi: 'Hỏa Tinh',
    en: 'Mars',
    activeClass: 'border-orange-400 bg-orange-500/25 text-orange-100',
  },
  europa_cryo: {
    vi: 'Europa',
    en: 'Europa',
    activeClass: 'border-sky-300 bg-sky-500/25 text-sky-100',
  },
  io_volcanic: {
    vi: 'Núi Lửa Io',
    en: 'Io Lava',
    activeClass: 'border-rose-400 bg-rose-500/25 text-rose-100',
  },
};

const MUTATOR_LABELS: Record<BastionMutatorId, { vi: string; en: string }> = {
  meteor_shower: { vi: 'Mưa Thiên Thạch (+25% Vàng)', en: 'Meteor Shower (+25% Gold)' },
  ion_tempest: { vi: 'Bão Ion (+25% Vàng)', en: 'Ion Tempest (+25% Gold)' },
  armored_legion: { vi: 'Quân Đoàn Giáp (+25% Vàng)', en: 'Armored Legion (+25% Gold)' },
  frenzy_swarm: { vi: 'Bầy Cuồng Nộ (+25% Vàng)', en: 'Frenzy Swarm (+25% Gold)' },
};

const EVOLUTION_LABELS: Record<BastionEvolutionId, { vi: string; en: string; bonus: string }> = {
  gatling: { vi: 'Gatling Xoay', en: 'Gatling', bonus: '-45% CD +2nd' },
  prism: { vi: 'Lăng Kính', en: 'Prism', bonus: '+45% DMG' },
  singularity: { vi: 'Hố Đen', en: 'Singularity', bonus: 'Pull + Slow' },
  napalm: { vi: 'Bom Napalm', en: 'Napalm', bonus: '+1.8m +40%' },
  stormlord: { vi: 'Bão Sét', en: 'Stormlord', bonus: '+3 Chain 65%' },
  arc_overload: { vi: 'Quá Tải Sét', en: 'Arc Overload', bonus: '+3% MaxHP' },
  hypervelocity: { vi: 'Siêu Thanh', en: 'Hypervelocity', bonus: '-35% CD +Boss' },
  orbital_lance: { vi: 'Thương Quỹ Đạo', en: 'Orbital Lance', bonus: '2.8m AoE' },
};

export const CosmicBastionHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';
  const bestWave = useAppStore((s) => s.gameProgress.bastionBestWave);
  const bestScore = useAppStore((s) => s.gameProgress.bastionBestScore);
  const [snap, setSnap] = useState<CosmicBastionHudSnapshot>(() => cosmicBastionChannel.getSnapshot());
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<'towers' | 'forts'>('towers');
  const [selectedFortSlot, setSelectedFortSlot] = useState(0);

  useEffect(() => {
    const unsub = cosmicBastionChannel.subscribeSnapshot(setSnap);
    setSnap(cosmicBastionChannel.getSnapshot());
    return unsub;
  }, []);

  useEffect(() => {
    cosmicBastionChannel.dispatchCommand({ type: 'set_paused', paused: workshopOpen });
  }, [workshopOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
      const st = useAppStore.getState();
      if (st.isCommandPaletteOpen || st.isSettingsOpen || st.gameHubOpen) return;
      if ((e.key === 'b' || e.key === 'B') && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) {
        setWorkshopOpen((v) => !v);
      } else if (e.key === 'Escape' && workshopOpen) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setWorkshopOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [workshopOpen]);

  const activePad = snap.pads[snap.selectedPadId] ?? snap.pads[0];
  const activeFort = snap.fortifications[selectedFortSlot] ?? snap.fortifications[0];
  const evoBranches = activePad?.towerType ? BASTION_EVOLUTION_BRANCHES[activePad.towerType] : null;

  return (
    <div data-testid="cosmic-bastion-hud" className="fixed inset-0 z-30 pointer-events-none select-none">
      {/* Top Bar + Boss HP Bar */}
      <div className="fixed top-2 inset-x-2 sm:top-4 sm:inset-x-4 flex flex-col gap-1.5">
        <div className="flex flex-wrap items-start justify-between gap-1.5 sm:gap-2">
          {/* Left: Exit + Citadel Core HP + Biome Selector + Active Mutator */}
          <div className="flex flex-col items-start gap-1.5 max-w-full">
            <div className="pointer-events-auto glass-panel-glow rounded-2xl px-2.5 sm:px-3 py-1.5 sm:py-2 flex flex-col gap-1 sm:min-w-[235px] border border-cyan-400/35">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="game-exit-btn"
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    ModeOrchestrator.getInstance().exitSpaceGame();
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Thoát' : 'Exit'}</span>
                </button>
                <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 font-bold">
                  {isVi ? 'PHÁO ĐÀI TINH TÚ ∞' : 'COSMIC BASTION ∞'}
                </span>
              </div>

              <div className="space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono">
                  <span className="text-sky-300 flex items-center gap-1">
                    <Shield className="w-3 h-3" /> {isVi ? 'LÕI PHÁO ĐÀI' : 'CITADEL CORE'}
                  </span>
                  <span className="text-white font-bold">
                    {snap.citadelHp}/{snap.citadelMaxHp}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${
                      snap.citadelHp / Math.max(1, snap.citadelMaxHp) < 0.3
                        ? 'bg-rose-500'
                        : 'bg-gradient-to-r from-cyan-400 to-emerald-400'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, (snap.citadelHp / Math.max(1, snap.citadelMaxHp)) * 100))}%` }}
                  />
                </div>
              </div>
            </div>

            {/* 4 Biome Selector Pills & Active Mutator Pill */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-1">
              {BASTION_BIOMES.map((bId) => {
                const meta = BIOME_LABELS[bId];
                const isSelected = snap.biome === bId;
                return (
                  <button
                    key={bId}
                    type="button"
                    data-testid={`bastion-biome-${bId}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      AudioManager.getInstance().playUIClick();
                      cosmicBastionChannel.dispatchCommand({ type: 'switch_biome', biome: bId });
                    }}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border transition-colors cursor-pointer ${
                      isSelected
                        ? meta.activeClass
                        : 'border-white/15 bg-slate-900/75 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    {isVi ? meta.vi : meta.en}
                  </button>
                );
              })}

              {snap.activeMutator !== null && (
                <span
                  data-testid="bastion-mutator-badge"
                  className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border border-amber-400/50 bg-amber-500/20 text-amber-200 flex items-center gap-1"
                >
                  <Zap className="w-3 h-3 text-amber-300" />
                  {isVi ? MUTATOR_LABELS[snap.activeMutator].vi : MUTATOR_LABELS[snap.activeMutator].en}
                </span>
              )}
            </div>
          </div>

          {/* Right: Wave + Gold + Kills + Infinite Workshop Button + In-Flow Tactical Tower Dock */}
          <div className="flex flex-col items-end gap-2">
            <div className="pointer-events-auto glass-panel rounded-2xl px-2.5 sm:px-3 py-1.5 sm:py-2 flex items-center gap-2.5 sm:gap-3 border border-white/15">
              <div className="text-xs font-mono">
                <span className="text-[9px] text-slate-400 block">{isVi ? 'ĐỢT ∞' : 'WAVE ∞'}</span>
                <span className="text-sm font-bold text-white">{snap.wave}</span>
              </div>
              <div className="text-xs font-mono">
                <span className="text-[9px] text-amber-300 flex items-center gap-0.5">
                  <Coins className="w-3 h-3" /> {isVi ? 'VÀNG' : 'GOLD'}
                </span>
                <span data-testid="bastion-gold-readout" className="text-sm font-bold text-amber-300">
                  {snap.gold}
                </span>
              </div>
              <div className="hidden sm:block text-xs font-mono">
                <span className="text-[9px] text-rose-300 block">{isVi ? 'HẠ' : 'KILLS'}</span>
                <span className="text-sm font-bold text-rose-200">{snap.kills}</span>
              </div>
              <button
                type="button"
                data-testid="bastion-workshop-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setWorkshopOpen((v) => !v);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>{isVi ? 'Xưởng Đồ [B]' : 'Upgrades [B]'}</span>
              </button>
            </div>

            {/* Tactical Tower, Fortification & AI Drone Dock — in-flow so it never overlaps top bar on mobile */}
            {snap.phase === 'playing' && (
              <div
                data-testid="bastion-tower-panel"
                className="w-[min(266px,78vw)] pointer-events-auto glass-panel-glow rounded-2xl p-2.5 border border-cyan-400/30 space-y-2 max-h-[38dvh] sm:max-h-[54dvh] overflow-y-auto vip-scrollbar"
              >
                {/* Compact Tab Toggle */}
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-slate-900/75 border border-white/10">
                  <button
                    type="button"
                    data-testid="bastion-tab-towers"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setPanelTab('towers');
                    }}
                    className={`py-1 rounded-lg text-[10px] font-mono font-bold cursor-pointer ${
                      panelTab === 'towers'
                        ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {isVi ? 'Tháp (P1–P8)' : 'Towers (P1–P8)'}
                  </button>
                  <button
                    type="button"
                    data-testid="bastion-tab-forts"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setPanelTab('forts');
                    }}
                    className={`py-1 rounded-lg text-[10px] font-mono font-bold cursor-pointer ${
                      panelTab === 'forts'
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {isVi ? 'Công Sự & Drone' : 'Forts & Drones'}
                  </button>
                </div>

                {panelTab === 'towers' ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-cyan-300 font-bold uppercase tracking-wider">
                        {isVi ? 'Ô Tháp Phòng Thủ' : 'Defense Pads'}
                      </span>
                      <button
                        type="button"
                        onClick={() => cosmicBastionChannel.dispatchCommand({ type: 'select_pad', padId: snap.nearestPadId })}
                        className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/35 cursor-pointer"
                      >
                        {isVi ? `Gần nhất (${snap.pads[snap.nearestPadId]?.label})` : `Nearest (${snap.pads[snap.nearestPadId]?.label})`}
                      </button>
                    </div>

                    <div className="grid grid-cols-4 gap-1">
                      {snap.pads.map((pad) => (
                        <button
                          key={pad.id}
                          type="button"
                          data-testid={`bastion-pad-${pad.id}`}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            cosmicBastionChannel.dispatchCommand({ type: 'select_pad', padId: pad.id });
                          }}
                          className={`px-1.5 py-1 rounded-lg text-[10px] font-mono font-bold border cursor-pointer ${
                            pad.id === snap.selectedPadId
                              ? 'border-amber-400 bg-amber-500/25 text-white'
                              : pad.towerType
                              ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/15'
                          }`}
                        >
                          {pad.label}
                          {pad.towerType ? `·${pad.level}${pad.evolution ? '★' : ''}` : ''}
                        </button>
                      ))}
                    </div>

                    {activePad && activePad.towerType === null ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        {BASTION_TOWER_TYPES.map((tType, idx) => {
                          const spec = BASTION_TOWER_SPECS[tType];
                          const affordable = snap.gold >= spec.cost;
                          return (
                            <button
                              key={tType}
                              type="button"
                              data-testid={`bastion-build-${tType}`}
                              disabled={!affordable}
                              onClick={(e) => {
                                e.currentTarget.blur();
                                cosmicBastionChannel.dispatchCommand({
                                  type: 'build_tower',
                                  padId: activePad.id,
                                  towerType: tType,
                                });
                              }}
                              className="p-1.5 rounded-xl bg-white/5 hover:bg-white/15 disabled:opacity-40 border border-white/10 text-left cursor-pointer space-y-0.5"
                            >
                              <div className="flex items-center justify-between text-[10px] font-bold text-white">
                                <span className="truncate">{isVi ? spec.nameVi.replace('Tháp ', '').replace('Pháo ', '') : spec.nameEn.split(' ')[0]}</span>
                                <span className="font-mono text-slate-400">[{idx + 1}]</span>
                              </div>
                              <div className="text-[9px] text-slate-300 truncate">{isVi ? spec.roleVi : spec.roleEn}</div>
                              <div className="text-[10px] font-mono text-amber-300 font-bold">{spec.cost}g</div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      activePad &&
                      activePad.towerType !== null && (
                        <div className="space-y-1.5 pt-0.5">
                          <div className="flex items-center justify-between text-xs font-bold text-white">
                            <span>
                              {activePad.label}:{' '}
                              {isVi
                                ? BASTION_TOWER_SPECS[activePad.towerType].nameVi
                                : BASTION_TOWER_SPECS[activePad.towerType].nameEn}
                            </span>
                            <span className="font-mono text-cyan-300">LV.{activePad.level} ∞</span>
                          </div>

                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              data-testid="bastion-upgrade-tower-btn"
                              disabled={snap.gold < activePad.upgradeCost}
                              onClick={(e) => {
                                e.currentTarget.blur();
                                cosmicBastionChannel.dispatchCommand({ type: 'upgrade_tower', padId: activePad.id });
                              }}
                              className="flex-1 py-1.5 px-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <PlusCircle className="w-3.5 h-3.5" />
                              <span>
                                {isVi ? `Nâng (${activePad.upgradeCost}g) [U]` : `Upgrade (${activePad.upgradeCost}g) [U]`}
                              </span>
                            </button>
                            <button
                              type="button"
                              data-testid="bastion-sell-tower-btn"
                              onClick={(e) => {
                                e.currentTarget.blur();
                                cosmicBastionChannel.dispatchCommand({ type: 'sell_tower', padId: activePad.id });
                              }}
                              className="px-2 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-400/35 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>+{activePad.sellRefund}g</span>
                            </button>
                          </div>

                          {/* Evolution Branches at LV.5+ */}
                          {activePad.evolution !== null ? (
                            <div
                              data-testid="bastion-evolved-badge"
                              className="px-2 py-1 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/45 text-fuchsia-200 text-[10px] font-mono font-bold flex items-center justify-between"
                            >
                              <span className="flex items-center gap-1">
                                <Sparkles className="w-3 h-3 text-fuchsia-300" />
                                {isVi ? EVOLUTION_LABELS[activePad.evolution].vi : EVOLUTION_LABELS[activePad.evolution].en}
                              </span>
                              <span className="text-fuchsia-300">{EVOLUTION_LABELS[activePad.evolution].bonus}</span>
                            </div>
                          ) : (
                            activePad.level >= 5 &&
                            evoBranches && (
                              <div className="space-y-1 pt-0.5">
                                <div className="text-[10px] font-mono text-fuchsia-300 font-bold flex items-center gap-1">
                                  <Sparkles className="w-3 h-3" />
                                  {isVi ? `Tiến Hóa (${BASTION_EVOLUTION_COST}g)` : `Evolve (${BASTION_EVOLUTION_COST}g)`}
                                </div>
                                <div className="grid grid-cols-2 gap-1">
                                  {evoBranches.map((branchId) => {
                                    const evoMeta = EVOLUTION_LABELS[branchId];
                                    return (
                                      <button
                                        key={branchId}
                                        type="button"
                                        data-testid={`bastion-evolve-${branchId}`}
                                        disabled={snap.gold < BASTION_EVOLUTION_COST}
                                        onClick={(e) => {
                                          e.currentTarget.blur();
                                          cosmicBastionChannel.dispatchCommand({
                                            type: 'evolve_tower',
                                            padId: activePad.id,
                                            branch: branchId,
                                          });
                                        }}
                                        className="p-1.5 rounded-xl bg-fuchsia-500/15 hover:bg-fuchsia-500/30 disabled:opacity-40 border border-fuchsia-400/45 text-left cursor-pointer"
                                      >
                                        <div className="text-[10px] font-bold text-fuchsia-100 truncate">
                                          {isVi ? evoMeta.vi : evoMeta.en}
                                        </div>
                                        <div className="text-[9px] font-mono text-fuchsia-300">
                                          {evoMeta.bonus} · {BASTION_EVOLUTION_COST}g
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      )
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {/* G1 - G4 Fortifications */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-emerald-300 font-bold uppercase tracking-wider">
                          {isVi ? 'Công Sự G1–G4' : 'Fortifications G1–G4'}
                        </span>
                        {activeFort?.kind === 'barrier' && (
                          <span className="text-cyan-200">{activeFort.hp}/{activeFort.maxHp} HP</span>
                        )}
                        {activeFort?.kind === 'minefield' && (
                          <span className="text-amber-300">
                            {activeFort.charges} {isVi ? 'mìn' : 'mines'}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-4 gap-1">
                        {snap.fortifications.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            data-testid={`bastion-fort-slot-${f.id}`}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              setSelectedFortSlot(f.id);
                            }}
                            className={`px-1.5 py-1 rounded-lg text-[10px] font-mono font-bold border cursor-pointer ${
                              f.id === selectedFortSlot
                                ? 'border-amber-400 bg-amber-500/25 text-white'
                                : f.kind
                                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/15'
                            }`}
                          >
                            {f.label}
                            {f.kind === 'barrier' ? `·B${f.level}` : f.kind === 'minefield' ? `·M${f.charges}` : ''}
                          </button>
                        ))}
                      </div>

                      {activeFort && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            data-testid={`bastion-fort-${selectedFortSlot}-barrier`}
                            disabled={
                              activeFort.kind === 'minefield' ||
                              snap.gold <
                                (activeFort.kind === 'barrier'
                                  ? BASTION_FORTIFICATION_UPGRADE_COST
                                  : BASTION_BARRIER_BUILD_COST)
                            }
                            onClick={(e) => {
                              e.currentTarget.blur();
                              cosmicBastionChannel.dispatchCommand({
                                type: 'build_fort',
                                slotId: selectedFortSlot,
                                kind: 'barrier',
                              });
                            }}
                            className="p-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/30 disabled:opacity-40 border border-cyan-400/35 text-left cursor-pointer"
                          >
                            <div className="text-[10px] font-bold text-white">
                              {activeFort.kind === 'barrier'
                                ? isVi ? `Nâng Chắn Lv.${activeFort.level + 1}` : `Up Barrier Lv.${activeFort.level + 1}`
                                : isVi ? 'Rào Chắn Laser' : 'Laser Barrier'}
                            </div>
                            <div className="text-[9px] font-mono text-amber-300 font-bold">
                              {activeFort.kind === 'barrier'
                                ? BASTION_FORTIFICATION_UPGRADE_COST
                                : BASTION_BARRIER_BUILD_COST}
                              g
                            </div>
                          </button>

                          <button
                            type="button"
                            data-testid={`bastion-fort-${selectedFortSlot}-minefield`}
                            disabled={
                              activeFort.kind === 'barrier' ||
                              snap.gold <
                                (activeFort.kind === 'minefield'
                                  ? BASTION_FORTIFICATION_UPGRADE_COST
                                  : BASTION_MINEFIELD_BUILD_COST)
                            }
                            onClick={(e) => {
                              e.currentTarget.blur();
                              cosmicBastionChannel.dispatchCommand({
                                type: 'build_fort',
                                slotId: selectedFortSlot,
                                kind: 'minefield',
                              });
                            }}
                            className="p-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/30 disabled:opacity-40 border border-amber-400/35 text-left cursor-pointer"
                          >
                            <div className="text-[10px] font-bold text-white">
                              {activeFort.kind === 'minefield'
                                ? isVi ? 'Nạp +2 Mìn' : '+2 Mines'
                                : isVi ? 'Bãi Mìn Từ' : 'Minefield'}
                            </div>
                            <div className="text-[9px] font-mono text-amber-300 font-bold">
                              {activeFort.kind === 'minefield'
                                ? BASTION_FORTIFICATION_UPGRADE_COST
                                : BASTION_MINEFIELD_BUILD_COST}
                              g
                            </div>
                          </button>
                        </div>
                      )}

                      {activeFort && activeFort.kind !== null && (
                        <button
                          type="button"
                          data-testid={`bastion-fort-${selectedFortSlot}-clear`}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            cosmicBastionChannel.dispatchCommand({ type: 'clear_fort', slotId: selectedFortSlot });
                          }}
                          className="w-full py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-400/35 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>
                            {isVi ? `Dọn Công Sự (+${activeFort.clearRefund}g)` : `Clear (+${activeFort.clearRefund}g)`}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* AI Drone Squadron (max 3) */}
                    <div className="pt-1.5 border-t border-white/10 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-cyan-300 font-bold flex items-center gap-1">
                          <Bot className="w-3 h-3" />
                          {isVi ? `Phi Đội Drone (${snap.drones.length}/3)` : `AI Drones (${snap.drones.length}/3)`}
                        </span>
                        <span className="text-amber-300 font-bold">LV.{snap.droneLevel}</span>
                      </div>

                      <div className="flex items-center gap-1">
                        {[0, 1, 2].map((idx) => {
                          const d = snap.drones[idx];
                          return (
                            <span
                              key={`drone-slot-${idx}`}
                              className={`flex-1 py-0.5 rounded text-center text-[10px] font-mono font-bold border ${
                                d
                                  ? d.role === 'striker'
                                    ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                                    : 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                                  : 'border-white/10 bg-white/5 text-slate-500'
                              }`}
                            >
                              {d ? (d.role === 'striker' ? 'S' : 'M') : '—'}
                            </span>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          data-testid="bastion-recruit-striker"
                          disabled={snap.drones.length >= 3 || snap.gold < BASTION_DRONE_STRIKER_COST}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            cosmicBastionChannel.dispatchCommand({ type: 'recruit_drone', role: 'striker' });
                          }}
                          className="p-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/30 disabled:opacity-40 border border-cyan-400/40 text-left cursor-pointer"
                        >
                          <div className="text-[10px] font-bold text-cyan-100">
                            {isVi ? 'Drone Xung [S]' : 'Striker [S]'}
                          </div>
                          <div className="text-[9px] font-mono text-amber-300 font-bold">{BASTION_DRONE_STRIKER_COST}g</div>
                        </button>

                        <button
                          type="button"
                          data-testid="bastion-recruit-medic"
                          disabled={snap.drones.length >= 3 || snap.gold < BASTION_DRONE_MEDIC_COST}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            cosmicBastionChannel.dispatchCommand({ type: 'recruit_drone', role: 'medic' });
                          }}
                          className="p-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/30 disabled:opacity-40 border border-emerald-400/40 text-left cursor-pointer"
                        >
                          <div className="text-[10px] font-bold text-emerald-100">
                            {isVi ? 'Drone Sửa [M]' : 'Medic [M]'}
                          </div>
                          <div className="text-[9px] font-mono text-amber-300 font-bold">{BASTION_DRONE_MEDIC_COST}g</div>
                        </button>
                      </div>

                      <button
                        type="button"
                        data-testid="bastion-upgrade-drones"
                        disabled={snap.gold < snap.droneUpgradeCost}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          cosmicBastionChannel.dispatchCommand({ type: 'upgrade_drones' });
                        }}
                        className="w-full py-1 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <PlusCircle className="w-3 h-3" />
                        <span>
                          {isVi
                            ? `Nâng Phi Đội LV.${snap.droneLevel + 1} (${snap.droneUpgradeCost}g)`
                            : `Upgrade Squad LV.${snap.droneLevel + 1} (${snap.droneUpgradeCost}g)`}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Boss Titan HP Bar */}
        {snap.bossHpRatio !== null && (
          <div className="self-center w-[min(360px,88vw)] glass-panel-glow border border-rose-500/50 rounded-xl px-3 py-1.5">
            <div className="flex justify-between text-[10px] font-mono text-rose-300 font-bold mb-1">
              <span className="flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-rose-400" /> BOSS OVERLORD TITAN
              </span>
              <span>{Math.round(snap.bossHpRatio * 100)}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-rose-600 to-amber-400"
                style={{ width: `${Math.round(snap.bossHpRatio * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Infinite Commander & Citadel Upgrade Workshop Drawer (B) */}
      {workshopOpen && (
        <div
          data-testid="bastion-workshop-modal"
          onClick={() => setWorkshopOpen(false)}
          className="fixed inset-0 z-[60] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel-glow rounded-3xl p-5 max-w-md w-full max-h-[88dvh] overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar border border-amber-400/45 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-400" />
                {isVi ? 'Xưởng Nâng Cấp Vô Hạn' : 'Infinite Bastion Workshop'}
              </h3>
              <span className="text-xs font-mono text-amber-300 font-bold">{snap.gold}g</span>
            </div>

            <div className="space-y-2">
              {STAT_KEYS.map((stat) => {
                const lv = snap.upgrades[stat] ?? 1;
                const cost = getBastionStatUpgradeCost(stat, lv);
                const label =
                  stat === 'heroWeapon'
                    ? isVi ? 'Súng Xung Chỉ Huy (+32% Sát thương)' : 'Commander Rifle (+32% DMG)'
                    : stat === 'citadelArmor'
                    ? isVi ? 'Giáp Pháo Đài (+150 HP & Hồi 25%)' : 'Citadel Core Armor (+150 HP)'
                    : stat === 'orbitalPower'
                    ? isVi ? 'Hỏa Lực EMP & Pháo Quỹ Đạo' : 'EMP & Orbital Strike Power'
                    : isVi ? 'Lõi Khai Thác Vàng (+18% Vàng)' : 'Gold Harvester Boost (+18% Gold)';
                return (
                  <div
                    key={stat}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{label}</div>
                      <div className="text-[10px] font-mono text-cyan-300">LV.{lv} → LV.{lv + 1} (∞)</div>
                    </div>
                    <button
                      type="button"
                      data-testid={`bastion-stat-${stat}`}
                      disabled={snap.gold < cost}
                      onClick={() => cosmicBastionChannel.dispatchCommand({ type: 'upgrade_stat', stat })}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold font-mono cursor-pointer"
                    >
                      {cost}g
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setWorkshopOpen(false)}
              className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
            >
              {isVi ? 'Đóng Xưởng' : 'Close Workshop'}
            </button>
          </div>
        </div>
      )}

      {/* Laptop / Desktop Clickable & Holdable Action Bar */}
      <DesktopActionBar
        disabled={workshopOpen || snap.phase !== 'playing'}
        moveHint={isVi ? 'WASD Di chuyển · 1-4 Xây · U Nâng tháp' : 'WASD Move · 1-4 Build · U Upgrade'}
        actions={[
          {
            id: 'fire',
            label: isVi ? 'Bắn Súng' : 'Pulse Rifle',
            hotkey: 'Click / J',
            color: 'cyan',
            mode: 'hold',
            onPressChange: (p) => {
              cosmicBastionChannel.touchActions.fire = p;
            },
          },
          {
            id: 'emp',
            label: isVi ? 'Xung EMP' : 'EMP Blast',
            hotkey: 'Q',
            color: 'violet',
            mode: 'hold',
            readyRatio: snap.empReadyRatio,
            badge: `${Math.round(snap.empReadyRatio * 100)}%`,
            highlight: snap.empReadyRatio >= 1,
            onPressChange: (p) => {
              cosmicBastionChannel.touchActions.emp = p;
            },
          },
          {
            id: 'orbital',
            label: isVi ? 'Pháo Quỹ Đạo' : 'Orbital Strike',
            hotkey: 'R',
            color: 'amber',
            mode: 'hold',
            readyRatio: snap.orbitalReadyRatio,
            badge: `${Math.round(snap.orbitalReadyRatio * 100)}%`,
            highlight: snap.orbitalReadyRatio >= 1,
            onPressChange: (p) => {
              cosmicBastionChannel.touchActions.orbital = p;
            },
          },
          {
            id: 'next_wave',
            label: isVi ? 'Gọi Đợt +Vàng' : 'Next Wave +Gold',
            hotkey: 'N',
            color: 'emerald',
            mode: 'tap',
            disabled: snap.waveInProgress,
            onTap: () => cosmicBastionChannel.dispatchCommand({ type: 'call_wave' }),
          },
          {
            id: 'workshop',
            label: isVi ? 'Xưởng Vô Hạn' : 'Upgrades',
            hotkey: 'B',
            color: 'amber',
            mode: 'tap',
            onTap: () => setWorkshopOpen((v) => !v),
          },
        ]}
      />

      {/* Game Over Modal */}
      {snap.phase === 'game_over' && (
        <div
          data-testid="bastion-gameover-modal"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto"
        >
          <div className="glass-panel-glow rounded-3xl p-6 max-w-sm w-full text-center border border-rose-500/45 space-y-4">
            {snap.wave >= 5 ? (
              <Trophy className="w-11 h-11 text-amber-400 mx-auto" />
            ) : (
              <Crosshair className="w-11 h-11 text-rose-400 mx-auto" />
            )}
            <h2 className="text-xl font-bold text-white">
              {isVi ? 'PHÁO ĐÀI THẤT THỦ' : 'CITADEL BREACHED'}
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2.5 rounded-xl bg-white/5">
                <div className="text-slate-400">{isVi ? 'Đợt đạt' : 'Wave Reached'}</div>
                <div className="text-lg font-bold text-amber-300">
                  {snap.wave} ({isVi ? 'Kỷ lục' : 'Best'}: {Math.max(bestWave, snap.wave)})
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/5">
                <div className="text-slate-400">{isVi ? 'Điểm / Quái' : 'Score / Kills'}</div>
                <div className="text-lg font-bold text-cyan-300">
                  {Math.max(bestScore, snap.score)} · {snap.kills}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                data-testid="bastion-retry-btn"
                onClick={() => cosmicBastionChannel.dispatchCommand({ type: 'restart' })}
                className="flex-1 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {isVi ? 'Chơi Lại' : 'Play Again'}
              </button>
              <button
                type="button"
                onClick={() => ModeOrchestrator.getInstance().exitSpaceGame()}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 font-semibold text-sm cursor-pointer"
              >
                {isVi ? 'Thoát' : 'Exit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Virtual Gamepad */}
      <MobileGameControls
        disabled={workshopOpen || snap.phase !== 'playing'}
        onMove={(x, y) => {
          cosmicBastionChannel.touchMove.x = x;
          cosmicBastionChannel.touchMove.y = y;
        }}
        actions={[
          {
            id: 'emp',
            label: 'EMP',
            sublabel: `${Math.round(snap.empReadyRatio * 100)}%`,
            color: 'violet',
            highlight: snap.empReadyRatio >= 1,
            onPressChange: (p) => {
              cosmicBastionChannel.touchActions.emp = p;
            },
          },
          {
            id: 'orbital',
            label: isVi ? 'QUỸ ĐẠO' : 'STRIKE',
            sublabel: `${Math.round(snap.orbitalReadyRatio * 100)}%`,
            color: 'amber',
            highlight: snap.orbitalReadyRatio >= 1,
            onPressChange: (p) => {
              cosmicBastionChannel.touchActions.orbital = p;
            },
          },
          {
            id: 'fire',
            label: isVi ? 'BẮN' : 'FIRE',
            color: 'cyan',
            onPressChange: (p) => {
              cosmicBastionChannel.touchActions.fire = p;
            },
          },
        ]}
      />
    </div>
  );
};
