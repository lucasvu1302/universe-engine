import React, { useEffect, useState } from 'react';
import { ArrowLeft, CloudLightning, Hammer, RotateCcw, Sun, Trophy, Users, Wrench, Zap } from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useTranslation } from '@/i18n';
import { MobileGameControls } from '@/ui/SpaceGames/MobileGameControls';
import { DesktopActionBar } from '@/ui/SpaceGames/DesktopActionBar';
import {
  COLONY_STRUCTURES,
  marsColonyChannel,
  type ColonyStructureType,
  type MarsColonyHudSnapshot,
} from '@/scenes/SpaceGames/engines/marsColonyEngine';

const STRUCTURE_ORDER: ColonyStructureType[] = ['bio_dome', 'solar_array', 'ice_drill', 'fusion_reactor'];

export const MarsColonyHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';
  const [snap, setSnap] = useState<MarsColonyHudSnapshot>(() => marsColonyChannel.getSnapshot());
  const bestSol = (useAppStore((s) => s.gameProgress) as unknown as { colonyBestSol?: number }).colonyBestSol ?? 0;

  useEffect(() => {
    const unsub = marsColonyChannel.subscribeSnapshot(setSnap);
    setSnap(marsColonyChannel.getSnapshot());
    return unsub;
  }, []);

  return (
    <div data-testid="mars-colony-hud" className="fixed inset-0 z-30 pointer-events-none select-none">
      {/* Top Bar */}
      <div className="fixed top-2 inset-x-2 sm:top-4 sm:inset-x-4 flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto glass-panel-glow rounded-2xl px-3 py-2 flex flex-col gap-1.5 border border-orange-400/35 min-w-[220px]">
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
            <span className="text-[10px] font-mono uppercase tracking-wider text-orange-300 font-bold">
              MARS COLONY · SOL {snap.sol}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[10px] font-mono">
            <span className="text-amber-300 font-bold">{isVi ? 'Hợp kim:' : 'Alloy:'} {snap.alloy}</span>
            <span className="text-sky-300 font-bold">{isVi ? 'Băng:' : 'Ice:'} {snap.ice}</span>
            <span className={snap.powerBalance >= 0 ? 'text-emerald-300 font-bold' : 'text-rose-400 font-bold'}>
              <Zap className="w-3 h-3 inline" /> {snap.powerBalance >= 0 ? `+${snap.powerBalance}` : snap.powerBalance}kW
            </span>
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-emerald-300 flex items-center gap-1">
              <Users className="w-3 h-3" /> {snap.population} · O₂ {snap.oxygen}%
            </span>
            <span className={snap.stormActive ? 'text-rose-300 font-bold animate-pulse' : 'text-slate-300'}>
              {snap.stormActive ? (
                <><CloudLightning className="w-3 h-3 inline mr-0.5" /> {isVi ? 'BÃO BỤI!' : 'DUST STORM!'}</>
              ) : (
                <><Sun className="w-3 h-3 inline mr-0.5" /> {snap.stormCountdown}s</>
              )}
            </span>
          </div>
        </div>

        {/* Right: Pad Builder Panel */}
        <div className="pointer-events-auto glass-panel rounded-2xl px-3 py-2 border border-white/15 space-y-1.5 max-w-[54vw] sm:max-w-xs">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
            <span>{isVi ? `Bãi #${snap.selectedPadId + 1}` : `Pad #${snap.selectedPadId + 1}`}</span>
            <span>{isVi ? `Rover: ${snap.roverCount}/3` : `Rovers: ${snap.roverCount}/3`}</span>
          </div>
          <div className="grid grid-cols-2 gap-1">
            {STRUCTURE_ORDER.map((stType) => {
              const spec = COLONY_STRUCTURES[stType];
              const canBuild = snap.selectedStructure === null || snap.selectedStructure === stType;
              const cost =
                snap.selectedStructure === stType
                  ? Math.round(spec.costAlloy * (0.75 + snap.selectedLevel * 0.45))
                  : spec.costAlloy;
              return (
                <button
                  key={stType}
                  type="button"
                  data-testid={`colony-build-${stType}`}
                  disabled={!canBuild || snap.alloy < cost}
                  onClick={() =>
                    marsColonyChannel.dispatchCommand({
                      type: 'build',
                      padId: snap.selectedPadId,
                      structure: stType,
                    })
                  }
                  className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-left text-[10px] cursor-pointer"
                >
                  <div className="font-bold text-white truncate">{isVi ? spec.nameVi : spec.nameEn}</div>
                  <div className="font-mono text-amber-300">{cost} Alloy</div>
                </button>
              );
            })}
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              data-testid="colony-rover-btn"
              disabled={snap.roverCount >= 3 || snap.alloy < 55}
              onClick={() => marsColonyChannel.dispatchCommand({ type: 'dispatch_rover' })}
              className="flex-1 px-2 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 disabled:opacity-40 text-sky-200 text-[10px] font-bold cursor-pointer"
            >
              +Rover (55)
            </button>
            <button
              type="button"
              data-testid="colony-repair-btn"
              disabled={snap.alloy < 25}
              onClick={() => marsColonyChannel.dispatchCommand({ type: 'repair_all' })}
              className="flex-1 px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 disabled:opacity-40 text-emerald-200 text-[10px] font-bold cursor-pointer"
            >
              {isVi ? 'Sửa (25)' : 'Repair (25)'}
            </button>
          </div>
        </div>
      </div>

      <DesktopActionBar
        disabled={snap.phase !== 'playing'}
        moveHint={isVi ? 'WASD Di chuyển con trỏ bãi' : 'WASD Move Pad Cursor'}
        actions={[
          {
            id: 'bio_dome',
            label: isVi ? 'Vòm Sinh Quyển' : 'Bio-Dome',
            hotkey: '1',
            color: 'emerald',
            mode: 'tap',
            onTap: () => marsColonyChannel.dispatchCommand({ type: 'build', padId: snap.selectedPadId, structure: 'bio_dome' }),
          },
          {
            id: 'solar_array',
            label: isVi ? 'Pin Mặt Trời' : 'Solar',
            hotkey: '2',
            color: 'cyan',
            mode: 'tap',
            onTap: () => marsColonyChannel.dispatchCommand({ type: 'build', padId: snap.selectedPadId, structure: 'solar_array' }),
          },
          {
            id: 'ice_drill',
            label: isVi ? 'Khoan Băng' : 'Ice Drill',
            hotkey: '3',
            color: 'amber',
            mode: 'tap',
            onTap: () => marsColonyChannel.dispatchCommand({ type: 'build', padId: snap.selectedPadId, structure: 'ice_drill' }),
          },
          {
            id: 'fusion_reactor',
            label: isVi ? 'Lò Nhiệt Hạch' : 'Fusion',
            hotkey: '4',
            color: 'violet',
            mode: 'tap',
            onTap: () => marsColonyChannel.dispatchCommand({ type: 'build', padId: snap.selectedPadId, structure: 'fusion_reactor' }),
          },
        ]}
      />

      {snap.phase === 'game_over' && (
        <div
          data-testid="colony-gameover-modal"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto"
        >
          <div className="glass-panel-glow rounded-3xl p-6 max-w-sm w-full text-center border border-rose-500/40 space-y-4">
            <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
            <h2 className="text-xl font-bold text-white">
              {isVi ? 'CĂN CỨ CẠN DƯỠNG KHÍ' : 'COLONY LIFE SUPPORT LOST'}
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2.5 rounded-xl bg-white/5">
                <div className="text-slate-400">Sol</div>
                <div className="text-lg font-bold text-white">{snap.sol}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/5">
                <div className="text-slate-400">{isVi ? 'Kỷ lục Sol' : 'Best Sol'}</div>
                <div className="text-lg font-bold text-amber-300">{Math.max(bestSol, snap.sol)}</div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                data-testid="colony-retry-btn"
                onClick={() => marsColonyChannel.dispatchCommand({ type: 'restart' })}
                className="flex-1 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {isVi ? 'Xây Lại' : 'Rebuild'}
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
          marsColonyChannel.touchMove.x = x;
          marsColonyChannel.touchMove.y = y;
        }}
        actions={[
          {
            id: 'dome',
            label: 'DOME',
            color: 'emerald',
            onPressChange: (p) => {
              if (p) marsColonyChannel.dispatchCommand({ type: 'build', padId: snap.selectedPadId, structure: 'bio_dome' });
            },
          },
          {
            id: 'solar',
            label: 'SOLAR',
            color: 'cyan',
            onPressChange: (p) => {
              if (p) marsColonyChannel.dispatchCommand({ type: 'build', padId: snap.selectedPadId, structure: 'solar_array' });
            },
          },
          {
            id: 'repair',
            label: isVi ? 'SỬA' : 'FIX',
            color: 'amber',
            onPressChange: (p) => {
              if (p) marsColonyChannel.dispatchCommand({ type: 'repair_all' });
            },
          },
        ]}
      />
      <Hammer className="hidden" />
      <Wrench className="hidden" />
    </div>
  );
};
