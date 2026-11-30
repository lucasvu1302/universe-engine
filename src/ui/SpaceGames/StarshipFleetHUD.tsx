import React, { useEffect, useState } from 'react';
import { ArrowLeft, Crosshair, Flame, RotateCcw, Shield, Sparkles, Trophy } from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useTranslation } from '@/i18n';
import { MobileGameControls } from '@/ui/SpaceGames/MobileGameControls';
import { DesktopActionBar } from '@/ui/SpaceGames/DesktopActionBar';
import {
  starshipFleetChannel,
  type ShieldArcId,
  type StarshipFleetHudSnapshot,
} from '@/scenes/SpaceGames/engines/starshipFleetEngine';

const ARC_LABELS: Record<ShieldArcId, { vi: string; en: string }> = {
  fore: { vi: 'Mũi Tàu', en: 'FORE' },
  starboard: { vi: 'Mạn Phải', en: 'STBD' },
  aft: { vi: 'Đuôi Tàu', en: 'AFT' },
  port: { vi: 'Mạn Trái', en: 'PORT' },
};

export const StarshipFleetHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';
  const [snap, setSnap] = useState<StarshipFleetHudSnapshot>(() => starshipFleetChannel.getSnapshot());
  const bestScore = (useAppStore((s) => s.gameProgress) as unknown as { fleetBestScore?: number }).fleetBestScore ?? 0;

  useEffect(() => {
    const unsub = starshipFleetChannel.subscribeSnapshot(setSnap);
    setSnap(starshipFleetChannel.getSnapshot());
    return unsub;
  }, []);

  return (
    <div data-testid="starship-fleet-hud" className="fixed inset-0 z-30 pointer-events-none select-none">
      {/* Top Bar */}
      <div className="fixed top-2 inset-x-2 sm:top-4 sm:inset-x-4 flex flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="pointer-events-auto glass-panel-glow rounded-2xl px-3 py-2 flex flex-col gap-1.5 border border-sky-400/35 min-w-[210px]">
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
              <span className="text-[10px] font-mono uppercase tracking-wider text-sky-300 font-bold">
                STARSHIP FLEET
              </span>
            </div>

            <div className="space-y-0.5 text-[10px] font-mono">
              <div className="flex justify-between text-cyan-300">
                <span>{isVi ? 'KHIÊN' : 'SHIELD'} ({isVi ? ARC_LABELS[snap.shieldArc].vi : ARC_LABELS[snap.shieldArc].en})</span>
                <span>{snap.shield}/{snap.maxShield}</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-cyan-400" style={{ width: `${Math.round((snap.shield / Math.max(1, snap.maxShield)) * 100)}%` }} />
              </div>
              <div className="flex justify-between text-emerald-300 pt-0.5">
                <span>{isVi ? 'THÂN TÀU' : 'HULL'}</span>
                <span>{snap.hull}/{snap.maxHull}</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-emerald-400" style={{ width: `${Math.round((snap.hull / Math.max(1, snap.maxHull)) * 100)}%` }} />
              </div>
            </div>
          </div>

          <div className="pointer-events-auto glass-panel rounded-2xl px-3 py-2 flex items-center gap-3 border border-white/15 font-mono text-xs">
            <div>
              <span className="text-[9px] text-slate-400 block">{isVi ? 'ĐỢT' : 'WAVE'}</span>
              <span className="text-sm font-bold text-amber-300">#{snap.wave}</span>
            </div>
            <div>
              <span className="text-[9px] text-slate-400 block">{isVi ? 'ĐIỂM' : 'SCORE'}</span>
              <span className="text-sm font-bold text-white">{snap.score}</span>
            </div>
            <div>
              <span className="text-[9px] text-slate-400 block">{isVi ? 'PHI ĐỘI' : 'FIGHTERS'}</span>
              <span className="text-sm font-bold text-cyan-300">{snap.fightersActive}/{snap.maxFighters}</span>
            </div>
          </div>
        </div>

        {snap.bossHpRatio !== null && (
          <div className="self-center w-[min(360px,88vw)] glass-panel-glow border border-rose-500/50 rounded-xl px-3 py-1.5">
            <div className="flex justify-between text-[10px] font-mono text-rose-300 font-bold mb-1">
              <span className="flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" /> {isVi ? 'SOÁI HẠM DREADNOUGHT' : 'ENEMY DREADNOUGHT'}
              </span>
              <span>{Math.round(snap.bossHpRatio * 100)}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-rose-600 to-amber-400" style={{ width: `${Math.round(snap.bossHpRatio * 100)}%` }} />
            </div>
          </div>
        )}
      </div>

      <DesktopActionBar
        disabled={snap.phase !== 'playing'}
        moveHint={isVi ? 'WASD Lái Soái Hạm' : 'WASD Helm Carrier'}
        actions={[
          {
            id: 'torpedo',
            label: isVi ? 'Ngư Lôi' : 'Torpedoes',
            hotkey: 'Click / J',
            color: 'amber',
            mode: 'hold',
            readyRatio: snap.torpedoReadyRatio,
            highlight: snap.torpedoReadyRatio >= 1,
            onPressChange: (p) => {
              starshipFleetChannel.touchActions.torpedo = p;
            },
          },
          {
            id: 'squadron',
            label: isVi ? 'Triển Khai Phi Đội' : 'Deploy Fighters',
            hotkey: 'Space / E',
            color: 'cyan',
            mode: 'tap',
            readyRatio: snap.squadronReadyRatio,
            highlight: snap.squadronReadyRatio >= 1,
            onTap: () => starshipFleetChannel.dispatchCommand({ type: 'deploy_squadron' }),
          },
          {
            id: 'shield',
            label: isVi ? 'Xoay Khiên' : 'Trim Shield',
            hotkey: 'Q / R',
            color: 'violet',
            mode: 'tap',
            badge: isVi ? ARC_LABELS[snap.shieldArc].vi : ARC_LABELS[snap.shieldArc].en,
            onTap: () => starshipFleetChannel.dispatchCommand({ type: 'rotate_shield', dir: 1 }),
          },
        ]}
      />

      {snap.phase === 'game_over' && (
        <div
          data-testid="fleet-gameover-modal"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto"
        >
          <div className="glass-panel-glow rounded-3xl p-6 max-w-sm w-full text-center border border-rose-500/40 space-y-4">
            <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
            <h2 className="text-xl font-bold text-white">
              {isVi ? 'HẠM ĐỘI RÚT LUI' : 'FLEET ENGAGEMENT ENDED'}
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2.5 rounded-xl bg-white/5">
                <div className="text-slate-400">{isVi ? 'Điểm' : 'Score'}</div>
                <div className="text-lg font-bold text-white">{snap.score}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/5">
                <div className="text-slate-400">{isVi ? 'Kỷ lục' : 'Best'}</div>
                <div className="text-lg font-bold text-cyan-300">{Math.max(bestScore, snap.score)}</div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                data-testid="fleet-retry-btn"
                onClick={() => starshipFleetChannel.dispatchCommand({ type: 'restart' })}
                className="flex-1 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {isVi ? 'Xuất Kích Lại' : 'Relaunch'}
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

      <MobileGameControls
        disabled={snap.phase !== 'playing'}
        onMove={(x, y) => {
          starshipFleetChannel.touchMove.x = x;
          starshipFleetChannel.touchMove.y = y;
        }}
        actions={[
          {
            id: 'torpedo',
            label: isVi ? 'NGƯ LÔI' : 'TORP',
            color: 'amber',
            highlight: snap.torpedoReadyRatio >= 1,
            onPressChange: (p) => {
              starshipFleetChannel.touchActions.torpedo = p;
            },
          },
          {
            id: 'squadron',
            label: isVi ? 'PHI ĐỘI' : 'WING',
            color: 'cyan',
            highlight: snap.squadronReadyRatio >= 1,
            onPressChange: (p) => {
              if (p) starshipFleetChannel.dispatchCommand({ type: 'deploy_squadron' });
            },
          },
          {
            id: 'shield',
            label: isVi ? 'KHIÊN' : 'SHLD',
            sublabel: isVi ? ARC_LABELS[snap.shieldArc].vi : ARC_LABELS[snap.shieldArc].en,
            color: 'violet',
            onPressChange: (p) => {
              if (p) starshipFleetChannel.dispatchCommand({ type: 'rotate_shield', dir: 1 });
            },
          },
        ]}
      />
      <Shield className="hidden" />
      <Crosshair className="hidden" />
      <Sparkles className="hidden" />
    </div>
  );
};
