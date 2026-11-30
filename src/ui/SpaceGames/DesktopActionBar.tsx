import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface DesktopActionConfig {
  id: string;
  label: string;
  hotkey: string;
  color?: 'cyan' | 'amber' | 'rose' | 'emerald' | 'violet';
  /** Hold mode triggers onPressChange(true/false) while held; tap mode calls onTap on click. */
  mode?: 'hold' | 'tap';
  /** Cooldown/charge ratio 0..1 shown as a crisp progress meter inside the button. */
  readyRatio?: number;
  badge?: string;
  disabled?: boolean;
  highlight?: boolean;
  active?: boolean;
  onPressChange?: (pressed: boolean) => void;
  onTap?: () => void;
}

export interface DesktopActionBarProps {
  actions: DesktopActionConfig[];
  moveHint?: string;
  disabled?: boolean;
}

const COLOR_STYLES: Record<NonNullable<DesktopActionConfig['color']>, string> = {
  cyan: 'border-cyan-400/50 bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-100',
  amber: 'border-amber-400/50 bg-amber-500/20 hover:bg-amber-500/35 text-amber-100',
  rose: 'border-rose-400/50 bg-rose-500/20 hover:bg-rose-500/35 text-rose-100',
  emerald: 'border-emerald-400/50 bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-100',
  violet: 'border-violet-400/50 bg-violet-500/20 hover:bg-violet-500/35 text-violet-100',
};

const BAR_COLORS: Record<NonNullable<DesktopActionConfig['color']>, string> = {
  cyan: 'bg-cyan-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
  emerald: 'bg-emerald-400',
  violet: 'bg-violet-400',
};

/**
 * Clickable & holdable laptop/desktop action dock mounted across all 6 3D games.
 * Keeps `lg:flex hidden` so phones/tablets keep MobileGameControls while laptop players
 * get real clickable skill/weapon/ritual buttons paired with keyboard badges.
 */
export const DesktopActionBar: React.FC<DesktopActionBarProps> = ({
  actions,
  moveHint,
  disabled = false,
}) => {
  const heldPointersRef = useRef<Map<string, number>>(new Map());
  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  const [pressedIds, setPressedIds] = useState<Record<string, boolean>>({});

  const releaseAllHeld = useCallback(() => {
    if (heldPointersRef.current.size > 0) {
      heldPointersRef.current.clear();
    }
    setPressedIds((prev) => (Object.keys(prev).length === 0 ? prev : {}));
    for (const act of actionsRef.current) {
      if (act.mode !== 'tap') {
        act.onPressChange?.(false);
      }
    }
  }, []);

  useEffect(() => {
    if (disabled) {
      releaseAllHeld();
    }
  }, [disabled, releaseAllHeld]);

  useEffect(() => {
    for (const act of actions) {
      if (act.disabled && heldPointersRef.current.has(act.id)) {
        heldPointersRef.current.delete(act.id);
        setPressedIds((prev) => (prev[act.id] ? { ...prev, [act.id]: false } : prev));
        act.onPressChange?.(false);
      }
    }
  }, [actions]);

  useEffect(() => {
    const onBlur = () => releaseAllHeld();
    const onVis = () => {
      if (document.hidden) releaseAllHeld();
    };
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVis);
      releaseAllHeld();
    };
  }, [releaseAllHeld]);

  const setHoldState = (action: DesktopActionConfig, pressed: boolean, pointerId?: number) => {
    if (action.mode === 'tap') return;
    if (pressed) {
      if (disabled || action.disabled) return;
      if (pointerId !== undefined) {
        heldPointersRef.current.set(action.id, pointerId);
      }
      setPressedIds((prev) => (prev[action.id] ? prev : { ...prev, [action.id]: true }));
      action.onPressChange?.(true);
    } else {
      if (
        pointerId !== undefined &&
        heldPointersRef.current.has(action.id) &&
        heldPointersRef.current.get(action.id) !== pointerId
      ) {
        return;
      }
      heldPointersRef.current.delete(action.id);
      setPressedIds((prev) => (!prev[action.id] ? prev : { ...prev, [action.id]: false }));
      action.onPressChange?.(false);
    }
  };

  return (
    <div
      data-testid="desktop-action-bar"
      className="hidden lg:flex fixed bottom-3 left-1/2 -translate-x-1/2 z-40 pointer-events-auto items-center gap-2 rounded-2xl bg-slate-950/88 border border-white/15 px-3 py-2 shadow-2xl backdrop-blur-xl select-none"
    >
      {moveHint && (
        <div className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[11px] font-mono text-slate-300 whitespace-nowrap">
          {moveHint}
        </div>
      )}

      <div className="flex items-center gap-1.5">
        {actions.map((action) => {
          const colorKey = action.color ?? 'cyan';
          const isPressed = Boolean(pressedIds[action.id]) || Boolean(action.active);
          const isTap = action.mode === 'tap';
          const ratio =
            typeof action.readyRatio === 'number'
              ? Math.max(0, Math.min(1, action.readyRatio))
              : null;

          return (
            <button
              key={action.id}
              type="button"
              data-testid={`desktop-action-${action.id}`}
              disabled={disabled || action.disabled}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                if (disabled || action.disabled) return;
                if (isTap) {
                  action.onTap?.();
                }
              }}
              onPointerDown={(e) => {
                if (isTap) return;
                e.stopPropagation();
                if (disabled || action.disabled) return;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // jsdom fallback
                }
                setHoldState(action, true, e.pointerId);
              }}
              onPointerUp={(e) => {
                e.currentTarget.blur();
                if (!isTap) setHoldState(action, false, e.pointerId);
              }}
              onPointerCancel={(e) => {
                if (!isTap) setHoldState(action, false, e.pointerId);
              }}
              onLostPointerCapture={(e) => {
                if (!isTap) setHoldState(action, false, e.pointerId);
              }}
              onPointerLeave={(e) => {
                if (!isTap && heldPointersRef.current.get(action.id) === e.pointerId) {
                  setHoldState(action, false, e.pointerId);
                }
              }}
              className={`relative overflow-hidden min-w-[92px] px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                COLOR_STYLES[colorKey]
              } ${isPressed ? 'scale-95 brightness-125 ring-2 ring-white/70' : ''} ${
                action.highlight ? 'ring-2 ring-amber-300/90 shadow-lg shadow-amber-500/20' : ''
              } ${disabled || action.disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
            >
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <kbd className="whitespace-nowrap shrink-0 px-1.5 py-0.5 rounded bg-slate-950/75 border border-white/20 text-[10px] font-mono font-bold text-white">
                  {action.hotkey}
                </kbd>
                <span className="text-xs font-bold whitespace-nowrap">{action.label}</span>
              </div>
              {action.badge && (
                <span className="text-[10px] font-mono opacity-85 leading-none">{action.badge}</span>
              )}
              {ratio !== null && (
                <div className="absolute inset-x-0 bottom-0 h-1 bg-slate-900/80">
                  <div
                    className={`h-full transition-all duration-75 ${BAR_COLORS[colorKey]}`}
                    style={{ width: `${Math.round(ratio * 100)}%` }}
                  />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
