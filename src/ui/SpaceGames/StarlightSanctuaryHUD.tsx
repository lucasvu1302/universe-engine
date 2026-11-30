import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bell, Flame, Flower2, ScrollText, Shirt, Sparkles, X } from 'lucide-react';
import {
  useAppStore,
} from '@/stores/useAppStore';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useTranslation } from '@/i18n';
import { MobileGameControls } from '@/ui/SpaceGames/MobileGameControls';
import { DesktopActionBar } from '@/ui/SpaceGames/DesktopActionBar';
import {
  DAILY_PRACTICE_QUESTS,
  SANCTUARY_LOTUS_SHOP,
  SANCTUARY_TITLES,
  SANCTUARY_ZONES,
  starlightSanctuaryChannel,
  type StarlightSanctuaryHudSnapshot,
} from '@/scenes/SpaceGames/engines/starlightSanctuaryEngine';
import type {
  SanctuaryHairId,
  SanctuaryOutfitId,
  SanctuaryPetId,
} from '@/scenes/SpaceGames/shared/CharacterModels';

const OUTFITS: Array<{ id: SanctuaryOutfitId; vi: string; en: string }> = [
  { id: 'astral_robe', vi: 'Áo Tràng Tinh Tú', en: 'Astral Robe' },
  { id: 'lotus_tunic', vi: 'Pháp Phục Bạch Liên', en: 'White Lotus Tunic' },
  { id: 'commander_coat', vi: 'Áo Khoác Thiên Văn', en: 'Observatory Coat' },
  { id: 'eva_suit', vi: 'Đồ Du Hành EVA', en: 'Astral EVA Suit' },
];

const HAIRS: Array<{ id: SanctuaryHairId; vi: string; en: string }> = [
  { id: 'short_sleek', vi: 'Tóc Ngắn Gọn', en: 'Sleek Short' },
  { id: 'topknot_zen', vi: 'Búi Tóc Cổ Điển', en: 'Classic Topknot' },
  { id: 'long_flowing', vi: 'Tóc Dài Thướt Tha', en: 'Flowing Long' },
];

const PETS: Array<{ id: SanctuaryPetId; vi: string; en: string }> = [
  { id: 'lotus_spirit', vi: 'Linh Hoa Sen', en: 'Lotus Spirit' },
  { id: 'nebula_crane', vi: 'Hạc Tinh Vân', en: 'Nebula Crane' },
  { id: 'mini_tars', vi: 'TARS Đồng Hành', en: 'Mini TARS' },
  { id: 'none', vi: 'Ẩn Linh Thú', en: 'None' },
];

export const StarlightSanctuaryHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const progress = useAppStore((s) => s.gameProgress);
  const setSanctuaryCustomization = useAppStore((s) => s.setSanctuaryCustomization);

  const [snap, setSnap] = useState<StarlightSanctuaryHudSnapshot>(() =>
    starlightSanctuaryChannel.getSnapshot()
  );
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [lotusShopOpen, setLotusShopOpen] = useState(false);

  useEffect(() => {
    const unsub = starlightSanctuaryChannel.subscribeSnapshot(setSnap);
    setSnap(starlightSanctuaryChannel.getSnapshot());
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.key === 'c' || e.key === 'C') {
        setWardrobeOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      unsub();
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const nearZone = snap.nearestZoneId
    ? SANCTUARY_ZONES.find((z) => z.id === snap.nearestZoneId) ?? null
    : null;

  const currentTitle =
    [...SANCTUARY_TITLES].reverse().find((t) => snap.merit >= t.minMerit) ?? SANCTUARY_TITLES[0];
  const infiniteTier = snap.merit >= 400 ? 1 + Math.floor((snap.merit - 400) / 100) : 0;
  const titleLabel =
    infiniteTier > 0
      ? isVi
        ? `${currentTitle.titleVi} · Tầng ${infiniteTier} (∞)`
        : `${currentTitle.titleEn} · Tier ${infiniteTier} (∞)`
      : isVi
      ? currentTitle.titleVi
      : currentTitle.titleEn;

  const handleInteractPrimary = () => {
    AudioManager.getInstance().playUIClick();
    if (nearZone) {
      starlightSanctuaryChannel.dispatchCommand({ type: 'station_action', action: nearZone.primaryAction });
    } else {
      starlightSanctuaryChannel.dispatchCommand({ type: 'station_action', action: 'toggle_meditate' });
    }
  };

  return (
    <div data-testid="starlight-sanctuary-hud" className="fixed inset-0 z-30 pointer-events-none select-none">
      {/* Top Bar: Exit + Merit/Lotus Status + Wardrobe Button */}
      <div className="fixed top-2 inset-x-2 sm:top-4 sm:inset-x-4 flex items-start justify-between gap-2">
        <div className="pointer-events-auto glass-panel-glow rounded-2xl px-3 py-2 flex flex-wrap items-center gap-2 sm:gap-3 border border-amber-400/35 max-w-[66%] sm:max-w-xl">
          <button
            type="button"
            data-testid="game-exit-btn"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              ModeOrchestrator.getInstance().exitSpaceGame();
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-100 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isVi ? 'Thoát' : 'Exit'}</span>
          </button>

          <div className="text-xs">
            <div className="font-bold text-amber-200 leading-tight">
              {isVi ? 'Chùa Ánh Sao 3D' : 'Starlight Sanctuary 3D'}
            </div>
            <div className="text-[10px] text-cyan-300">
              {titleLabel}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-2 py-0.5 text-amber-200">
              <Sparkles className="w-3 h-3" /> {snap.merit}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2 py-0.5 text-rose-200">
              <Flower2 className="w-3 h-3" /> {snap.lotusCount}
            </span>
          </div>
        </div>

        {/* Right Top: Daily Practice Quest Compact Card + Wardrobe & Lotus Shop Buttons */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="sanctuary-lotus-shop-btn"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                setLotusShopOpen((o) => !o);
                setWardrobeOpen(false);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-rose-950/90 px-3 py-2 text-xs font-semibold text-rose-200 border border-rose-400/40 hover:bg-rose-900/80 shadow-lg cursor-pointer"
            >
              <Flower2 className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tiệm Hoa Sen' : 'Lotus Shop'}</span>
            </button>
            <button
              type="button"
              data-testid="sanctuary-wardrobe-btn"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                setWardrobeOpen((o) => !o);
                setLotusShopOpen(false);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-slate-900/90 px-3 py-2 text-xs font-semibold text-amber-200 border border-amber-400/40 hover:bg-slate-800 shadow-lg cursor-pointer"
            >
              <Shirt className="w-3.5 h-3.5" />
              <span>{isVi ? 'Pháp Phục & Thú' : 'Avatar & Pet'}</span>
            </button>
          </div>

          <div className="hidden sm:block w-64 rounded-2xl bg-slate-950/85 border border-white/15 p-3 text-[11px] backdrop-blur-xl">
            <div className="font-semibold text-amber-300 mb-1.5">
              {isVi ? 'Nhiệm Vụ Tu Tập Hằng Ngày' : 'Daily Sanctuary Practice'}
            </div>
            <div className="space-y-1">
              {DAILY_PRACTICE_QUESTS.map((q) => {
                const done = snap.questProgress[q.id];
                return (
                  <div
                    key={q.id}
                    className={`flex items-center justify-between ${done ? 'text-emerald-300 line-through' : 'text-slate-300'}`}
                  >
                    <span className="truncate">{isVi ? q.labelVi : q.labelEn}</span>
                    <span className="ml-1 font-mono text-[10px]">+{q.rewardMerit}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Live Toast Notification Banner */}
      {(snap.toastVi || snap.toastEn) && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 pointer-events-none px-3 py-1.5 rounded-full bg-slate-950/85 border border-amber-400/35 text-xs text-amber-100 shadow-lg max-w-[90vw] truncate">
          {isVi ? snap.toastVi : snap.toastEn}
        </div>
      )}

      {/* Proximity Station Quick Action Dock + Sky Lantern Shortcut */}
      <div className="fixed bottom-24 lg:bottom-[4.65rem] left-1/2 -translate-x-1/2 pointer-events-auto flex flex-wrap items-center justify-center gap-2 px-3">
        <button
          type="button"
          data-testid="sanctuary-interact-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            handleInteractPrimary();
          }}
          className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-600 to-rose-600 px-4 py-2 text-xs font-bold text-white shadow-lg border border-amber-300/40 hover:brightness-110 cursor-pointer"
        >
          {nearZone?.primaryAction === 'ring_bell' ? (
            <Bell className="w-3.5 h-3.5" />
          ) : nearZone?.primaryAction === 'draw_oracle' ? (
            <ScrollText className="w-3.5 h-3.5" />
          ) : (
            <Flame className="w-3.5 h-3.5" />
          )}
          <span>
            {nearZone
              ? `${isVi ? nearZone.actionLabelVi : nearZone.actionLabelEn} (E)`
              : snap.isMeditating
              ? isVi
                ? 'Xả Thiền (E)'
                : 'Stand Up (E)'
              : isVi
              ? 'Ngồi Thiền Tại Chỗ (E)'
              : 'Meditate Here (E)'}
          </span>
        </button>

        {(nearZone?.id === 'lotus_pond' || nearZone?.id === 'oracle_pavilion') && (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              starlightSanctuaryChannel.dispatchCommand({ type: 'station_action', action: 'release_lantern' });
            }}
            className="flex items-center gap-1 rounded-full bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-200 border border-amber-400/40 hover:bg-amber-500/30 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isVi ? 'Thả Hoa Đăng (L)' : 'Release Lantern (L)'}</span>
          </button>
        )}
      </div>

      {/* Laptop / Desktop Clickable Ritual & Camera Action Bar */}
      <DesktopActionBar
        moveHint={isVi ? 'WASD / ↑↓←→ Đi · Kéo chuột xoay' : 'WASD Move · Drag Orbit'}
        actions={[
          {
            id: 'interact',
            label: isVi ? 'Nghi Lễ Trạm' : 'Station Ritual',
            hotkey: 'E',
            color: 'amber',
            mode: 'tap',
            highlight: Boolean(nearZone),
            onTap: handleInteractPrimary,
          },
          {
            id: 'meditate',
            label: snap.isMeditating ? (isVi ? 'Xả Thiền' : 'Stand') : isVi ? 'Ngồi Thiền' : 'Meditate',
            hotkey: 'T',
            color: 'emerald',
            mode: 'tap',
            active: snap.isMeditating,
            onTap: () => {
              AudioManager.getInstance().playUIClick();
              starlightSanctuaryChannel.dispatchCommand({ type: 'station_action', action: 'toggle_meditate' });
            },
          },
          {
            id: 'bow',
            label: isVi ? 'Chắp Tay Lễ' : 'Bow',
            hotkey: 'B',
            color: 'violet',
            mode: 'tap',
            active: snap.playerPose === 'bow',
            onTap: () => {
              AudioManager.getInstance().playUIClick();
              starlightSanctuaryChannel.dispatchCommand({ type: 'station_action', action: 'bow_salute' });
            },
          },
          {
            id: 'lantern',
            label: isVi ? 'Hoa Đăng' : 'Lantern',
            hotkey: 'L',
            color: 'rose',
            mode: 'tap',
            highlight: nearZone?.id === 'lotus_pond' || nearZone?.id === 'oracle_pavilion',
            onTap: () => {
              AudioManager.getInstance().playUIClick();
              starlightSanctuaryChannel.dispatchCommand({ type: 'station_action', action: 'release_lantern' });
            },
          },
          {
            id: 'cam_left',
            label: isVi ? 'Xoay Trái' : 'Cam L',
            hotkey: 'Q',
            color: 'cyan',
            mode: 'hold',
            onPressChange: (p) => {
              starlightSanctuaryChannel.touchActions.cam_left = p;
            },
          },
          {
            id: 'cam_right',
            label: isVi ? 'Xoay Phải' : 'Cam R',
            hotkey: 'R',
            color: 'cyan',
            mode: 'hold',
            onPressChange: (p) => {
              starlightSanctuaryChannel.touchActions.cam_right = p;
            },
          },
        ]}
      />

      {/* Oracle Slip Modal Card */}
      {snap.lastOracle && (
        <div
          data-testid="sanctuary-oracle-card"
          className="fixed inset-x-4 top-28 sm:left-1/2 sm:-translate-x-1/2 sm:w-96 pointer-events-auto rounded-2xl border border-amber-400/50 bg-slate-950/95 p-4 text-slate-100 shadow-2xl backdrop-blur-xl"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="text-xs font-bold text-amber-300">
              {isVi ? `Quẻ Xăm Số #${snap.lastOracle.id}` : `Cosmic Oracle Slip #${snap.lastOracle.id}`}
            </span>
            <button
              type="button"
              onClick={() => starlightSanctuaryChannel.dispatchCommand({ type: 'clear_oracle' })}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-2.5 text-sm font-bold text-white">
            {isVi ? snap.lastOracle.fortuneVi : snap.lastOracle.fortuneEn}
          </div>
          <p className="mt-1.5 text-xs italic text-amber-200/90">
            “{isVi ? snap.lastOracle.verseVi : snap.lastOracle.verseEn}”
          </p>
          <p className="mt-2 text-xs text-slate-300">
            {isVi ? snap.lastOracle.adviceVi : snap.lastOracle.adviceEn}
          </p>
        </div>
      )}

      {/* Lotus Shop Blessings & Water Lanterns Drawer */}
      {lotusShopOpen && (
        <div
          data-testid="sanctuary-lotus-shop-modal"
          className="fixed right-3 top-16 sm:right-5 sm:top-20 z-40 w-[calc(100vw-1.5rem)] sm:w-80 pointer-events-auto rounded-2xl border border-rose-400/45 bg-slate-950/95 p-4 text-xs text-slate-100 shadow-2xl backdrop-blur-xl space-y-2.5"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="font-bold text-rose-300 flex items-center gap-1.5">
              <Flower2 className="w-4 h-4" />
              {isVi ? 'Tiệm Phước Lành Hoa Sen' : 'Lotus Shop Blessings'}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-rose-200 font-bold">{snap.lotusCount} 🌸</span>
              <button
                type="button"
                onClick={() => setLotusShopOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="space-y-2 max-h-[55dvh] overflow-y-auto vip-scrollbar">
            {SANCTUARY_LOTUS_SHOP.map((item) => {
              const storeUnlocked = (progress as unknown as { sanctuaryUnlockedItems?: string[] }).sanctuaryUnlockedItems ?? [];
              const unlocked = snap.unlockedItems.includes(item.id) || storeUnlocked.includes(item.id);
              const canBuy = !unlocked && snap.lotusCount >= item.costLotus;
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-2.5 space-y-1 ${
                    unlocked ? 'border-emerald-400/40 bg-emerald-500/10' : 'border-white/10 bg-white/5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">{isVi ? item.nameVi : item.nameEn}</span>
                    {unlocked ? (
                      <span className="text-[10px] font-mono text-emerald-300 font-bold">
                        {isVi ? 'ĐÃ MỞ' : 'OWNED'}
                      </span>
                    ) : (
                      <button
                        type="button"
                        data-testid={`sanctuary-buy-${item.id}`}
                        disabled={!canBuy}
                        onClick={() => {
                          const buyFn = (useAppStore.getState() as unknown as {
                            purchaseSanctuaryLotusItem?: (id: string, cost: number) => boolean;
                          }).purchaseSanctuaryLotusItem;
                          if (buyFn) buyFn(item.id, item.costLotus);
                          starlightSanctuaryChannel.dispatchCommand({ type: 'unlock_lotus_item', itemId: item.id });
                        }}
                        className="px-2 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-40 text-white font-mono text-[10px] font-bold cursor-pointer shrink-0"
                      >
                        {item.costLotus} 🌸
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300">{isVi ? item.descVi : item.descEn}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Character Outfit, Hairstyle & Spirit Pet Wardrobe Drawer */}
      {wardrobeOpen && (
        <div
          data-testid="sanctuary-wardrobe-modal"
          className="fixed right-3 top-16 sm:right-5 sm:top-20 z-40 w-[calc(100vw-1.5rem)] sm:w-80 pointer-events-auto rounded-2xl border border-amber-400/40 bg-slate-950/95 p-4 text-xs text-slate-100 shadow-2xl backdrop-blur-xl space-y-3"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="font-bold text-amber-300">
              {isVi ? 'Tùy Chỉnh Nhân Vật 3D' : 'Customize 3D Avatar'}
            </span>
            <button
              type="button"
              onClick={() => setWardrobeOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <div className="mb-1 text-[11px] font-semibold text-slate-300">
              {isVi ? 'Trang Phục' : 'Outfit'}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {OUTFITS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  data-testid={`outfit-${o.id}`}
                  onClick={() => setSanctuaryCustomization({ outfit: o.id })}
                  className={`rounded-lg border px-2 py-1.5 text-left transition cursor-pointer ${
                    progress.sanctuaryOutfit === o.id
                      ? 'border-amber-400 bg-amber-500/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {isVi ? o.vi : o.en}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 text-[11px] font-semibold text-slate-300">
              {isVi ? 'Kiểu Tóc' : 'Hairstyle'}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {HAIRS.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setSanctuaryCustomization({ hair: h.id })}
                  className={`rounded-lg border px-2 py-1.5 text-center transition cursor-pointer ${
                    progress.sanctuaryHair === h.id
                      ? 'border-cyan-400 bg-cyan-500/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {isVi ? h.vi : h.en}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 text-[11px] font-semibold text-slate-300">
              {isVi ? 'Linh Thú Đồng Hành' : 'Spirit Companion'}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {PETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSanctuaryCustomization({ pet: p.id })}
                  className={`rounded-lg border px-2 py-1.5 text-left transition cursor-pointer ${
                    progress.sanctuaryPet === p.id
                      ? 'border-rose-400 bg-rose-500/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {isVi ? p.vi : p.en}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Dual-Thumb Mobile Virtual Joystick + Action Buttons */}
      <MobileGameControls
        onMove={(x, y) => {
          starlightSanctuaryChannel.touchMove.x = x;
          starlightSanctuaryChannel.touchMove.y = y;
        }}
        actions={[
          {
            id: 'meditate',
            label: isVi ? 'NGHI LỄ' : 'ACT',
            color: 'amber',
            highlight: Boolean(nearZone),
            onPressChange: (pressed) => {
              if (pressed) handleInteractPrimary();
            },
          },
          {
            id: 'bow',
            label: isVi ? 'ĐẢNH LỄ' : 'BOW',
            color: 'violet',
            onPressChange: (pressed) => {
              if (pressed) {
                starlightSanctuaryChannel.dispatchCommand({ type: 'station_action', action: 'bow_salute' });
              }
            },
          },
        ]}
      />
    </div>
  );
};
