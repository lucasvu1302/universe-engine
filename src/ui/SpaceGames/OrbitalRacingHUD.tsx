import React, { useEffect, useState } from 'react';
import { ArrowLeft, Flag, Gauge, RotateCcw, Timer, Trophy, Zap } from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useTranslation } from '@/i18n';
import { MobileGameControls } from '@/ui/SpaceGames/MobileGameControls';
import { DesktopActionBar } from '@/ui/SpaceGames/DesktopActionBar';
import {
  orbitalRacingChannel,
  RACING_TRACKS,
  type OrbitalRacingHudSnapshot,
  type RacingTrackId,
} from '@/scenes/SpaceGames/engines/orbitalRacingEngine';

const TRACK_IDS: RacingTrackId[] = ['mars_valles', 'saturn_rings'];

export const OrbitalRacingHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';
  const [snap, setSnap] = useState<OrbitalRacingHudSnapshot>(() => orbitalRacingChannel.getSnapshot());
  const progress = useAppStore((s) => s.gameProgress) as unknown as {
    racingBestLap?: Record<string, number | null>;
  };
  const storedBestLap = progress.racingBestLap?.[snap.track] ?? null;

  useEffect(() => {
    const unsub = orbitalRacingChannel.subscribeSnapshot(setSnap);
    setSnap(orbitalRacingChannel.getSnapshot());
    return unsub;
  }, []);

  return (
    <div data-testid="orbital-racing-hud" className="fixed inset-0 z-30 pointer-events-none select-none">
      <div className="fixed top-2 inset-x-2 sm:top-4 sm:inset-x-4 flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto glass-panel-glow rounded-2xl px-3 py-2 flex flex-col gap-1.5 border border-amber-400/35 min-w-[215px]">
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
            <span className="text-[10px] font-mono uppercase tracking-wider text-amber-300 font-bold">
              ORBITAL RACING
            </span>
          </div>

          <div className="flex items-center justify-between font-mono text-xs">
            <span className="flex items-center gap-1 text-cyan-300 font-bold">
              <Gauge className="w-3.5 h-3.5" /> {snap.speedKmh} km/h
            </span>
            <span className="text-amber-300 font-bold">
              <Zap className="w-3 h-3 inline mr-0.5" /> {snap.boostCharge}%
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-cyan-400 to-amber-400" style={{ width: `${snap.boostCharge}%` }} />
          </div>
        </div>

        <div className="pointer-events-auto glass-panel rounded-2xl px-3 py-2 flex flex-col gap-1.5 border border-white/15">
          <div className="flex items-center gap-3 font-mono text-xs">
            <span className="flex items-center gap-1 text-white font-bold">
              <Flag className="w-3.5 h-3.5 text-emerald-400" />
              {isVi ? 'Vòng' : 'Lap'} {snap.lap}/{snap.totalLaps}
            </span>
            <span className="flex items-center gap-1 text-sky-300">
              <Timer className="w-3.5 h-3.5" /> {snap.totalElapsedSec.toFixed(1)}s
            </span>
            {storedBestLap !== null && (
              <span className="text-[10px] text-emerald-300">
                {isVi ? 'Vòng nhanh:' : 'Best Lap:'} {storedBestLap.toFixed(1)}s
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {TRACK_IDS.map((tid) => (
              <button
                key={tid}
                type="button"
                data-testid={`racing-track-${tid}`}
                onClick={() => orbitalRacingChannel.dispatchCommand({ type: 'switch_track', track: tid })}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
                  snap.track === tid ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-white/5 text-slate-300 hover:bg-white/15'
                }`}
              >
                {isVi ? RACING_TRACKS[tid].nameVi : RACING_TRACKS[tid].nameEn}
              </button>
            ))}
          </div>
        </div>
      </div>

      <DesktopActionBar
        disabled={snap.phase !== 'playing'}
        moveHint={isVi ? 'W Tăng tốc · A/D Lái' : 'W Throttle · A/D Steer'}
        actions={[
          {
            id: 'boost',
            label: isVi ? 'Tăng Áp Boost' : 'Turbo Boost',
            hotkey: 'Space / J',
            color: 'amber',
            mode: 'hold',
            readyRatio: snap.boostCharge / 100,
            highlight: snap.boostCharge >= 35,
            onPressChange: (p) => {
              orbitalRacingChannel.touchActions.boost = p;
            },
          },
          {
            id: 'drift',
            label: isVi ? 'Drift Cua Gắt' : 'Aero Drift',
            hotkey: 'Shift / K',
            color: 'cyan',
            mode: 'hold',
            active: snap.isDrifting,
            onPressChange: (p) => {
              orbitalRacingChannel.touchActions.drift = p;
            },
          },
        ]}
      />

      {snap.phase === 'finished' && (
        <div
          data-testid="racing-finish-modal"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto"
        >
          <div className="glass-panel-glow rounded-3xl p-6 max-w-sm w-full text-center border border-emerald-400/45 space-y-4">
            <Trophy className="w-11 h-11 text-amber-400 mx-auto" />
            <h2 className="text-xl font-bold text-white">
              {isVi ? 'HOÀN THÀNH ĐƯỜNG ĐUA!' : 'RACE COMPLETE!'}
            </h2>
            <div className="text-4xl font-black font-mono text-emerald-300">
              {isVi ? `HẠNG ${snap.rank}` : `RANK ${snap.rank}`}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2.5 rounded-xl bg-white/5">
                <div className="text-slate-400">{isVi ? 'Tổng giờ' : 'Total Time'}</div>
                <div className="text-lg font-bold text-white">{snap.totalElapsedSec.toFixed(2)}s</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/5">
                <div className="text-slate-400">{isVi ? 'Vòng nhanh nhất' : 'Best Lap'}</div>
                <div className="text-lg font-bold text-amber-300">
                  {snap.bestLapSec ? `${snap.bestLapSec.toFixed(2)}s` : '-'}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                data-testid="racing-retry-btn"
                onClick={() => orbitalRacingChannel.dispatchCommand({ type: 'restart' })}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {isVi ? 'Đua Lại' : 'Race Again'}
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
          orbitalRacingChannel.touchMove.x = x;
          orbitalRacingChannel.touchMove.y = y;
        }}
        actions={[
          {
            id: 'boost',
            label: 'BOOST',
            color: 'amber',
            highlight: snap.boostCharge >= 35,
            onPressChange: (p) => {
              orbitalRacingChannel.touchActions.boost = p;
            },
          },
          {
            id: 'drift',
            label: 'DRIFT',
            color: 'cyan',
            onPressChange: (p) => {
              orbitalRacingChannel.touchActions.drift = p;
            },
          },
        ]}
      />
    </div>
  );
};
