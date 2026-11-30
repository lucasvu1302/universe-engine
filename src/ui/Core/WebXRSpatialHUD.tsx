import React, { useEffect, useState } from 'react';
import { Glasses, Box, Hand, Compass, Sliders, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  WebXRManager,
  MIN_AR_TABLETOP_SCALE,
  MAX_AR_TABLETOP_SCALE,
  type WebXRSupportStatus,
  type RendererWithXR,
} from '@/engine/xr/WebXRManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useAppStore } from '@/stores/useAppStore';
import { useTranslation } from '@/i18n';

export interface WebXRSpatialHUDProps {
  isOpen?: boolean;
  onClose?: () => void;
  renderer?: RendererWithXR;
  tabletopPreview?: boolean;
  onToggleTabletopPreview?: (enabled: boolean) => void;
}

interface OptionalStoreXR {
  webXrOpen?: boolean;
  setWebXrOpen?: (open: boolean) => void;
  webXrTabletopPreview?: boolean;
  setWebXrTabletopPreview?: (enabled: boolean) => void;
}

export const WebXRSpatialHUD: React.FC<WebXRSpatialHUDProps> = ({
  isOpen,
  onClose,
  renderer,
  tabletopPreview,
  onToggleTabletopPreview,
}) => {
  const { language } = useTranslation();
  const isVi = language === 'vi';
  const storeOpen = useAppStore((s) => (s as unknown as OptionalStoreXR).webXrOpen);
  const storeSetOpen = useAppStore((s) => (s as unknown as OptionalStoreXR).setWebXrOpen);
  const storePreview = useAppStore((s) => (s as unknown as OptionalStoreXR).webXrTabletopPreview);
  const storeSetPreview = useAppStore((s) => (s as unknown as OptionalStoreXR).setWebXrTabletopPreview);

  const visible = isOpen ?? storeOpen ?? true;

  const xrManager = WebXRManager.getInstance();
  const [status, setStatus] = useState<WebXRSupportStatus>(() => xrManager.getStatus());
  const [localPreview, setLocalPreview] = useState(false);

  const isTabletopPreviewActive = tabletopPreview ?? storePreview ?? localPreview;

  useEffect(() => {
    const unsub = xrManager.subscribe(setStatus);
    void xrManager.refreshSupport();
    return unsub;
  }, [xrManager]);

  if (!visible) return null;

  const handleClose = () => {
    AudioManager.getInstance().playUIClick();
    if (onClose) {
      onClose();
    } else {
      storeSetOpen?.(false);
    }
  };

  const handleEnterVR = async () => {
    AudioManager.getInstance().playUIClick();
    await xrManager.enterVR(renderer);
  };

  const handleEnterAR = async () => {
    AudioManager.getInstance().playUIClick();
    await xrManager.enterAR(renderer);
  };

  const handleToggleTabletopPreview = () => {
    AudioManager.getInstance().playUIClick();
    const next = !isTabletopPreviewActive;
    if (onToggleTabletopPreview) {
      onToggleTabletopPreview(next);
    } else if (storeSetPreview) {
      storeSetPreview(next);
    } else {
      setLocalPreview(next);
    }
  };

  const auInMeters = (status.tabletopScale * 30).toFixed(2);

  return (
    <div
      data-testid="webxr-spatial-hud"
      role="dialog"
      aria-modal="true"
      aria-label={isVi ? 'Điều Khiển Không Gian WebXR' : 'WebXR Spatial Control'}
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-sm"
    >
      <div className="glass-panel-glow w-[min(32rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto vip-scrollbar rounded-3xl p-4 sm:p-5 text-white border border-sky-400/35 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center">
              <Glasses className="w-4 h-4 text-sky-300" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-wide text-sky-200">
                {isVi ? 'Không Gian WebXR (VR & AR Để Bàn)' : 'WebXR Spatial Mode (VR & Tabletop AR)'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isVi ? 'Apple Vision Pro • Meta Quest • Kính AR Di Động' : 'Apple Vision Pro • Meta Quest • Mobile AR'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={isVi ? 'Đóng' : 'Close'}
            onClick={handleClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Device Capability Status */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase text-slate-400">immersive-vr</span>
              {status.vrSupported ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              )}
            </div>
            <div className="font-semibold text-slate-100">
              {status.vrSupported
                ? isVi ? 'Sẵn sàng VR' : 'VR Ready'
                : isVi ? 'Chưa phát hiện kính VR' : 'No VR Headset'}
            </div>
          </div>

          <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase text-slate-400">immersive-ar</span>
              {status.arSupported ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              )}
            </div>
            <div className="font-semibold text-slate-100">
              {status.arSupported
                ? isVi ? 'Sẵn sàng AR Để Bàn' : 'AR Tabletop Ready'
                : isVi ? 'Chưa hỗ trợ Passthrough' : 'No AR Passthrough'}
            </div>
          </div>
        </div>

        {/* Launch Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            data-testid="webxr-enter-vr"
            onClick={() => void handleEnterVR()}
            className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              status.activeMode === 'immersive-vr'
                ? 'bg-rose-500 hover:bg-rose-600 text-white'
                : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
            }`}
          >
            <Glasses className="w-4 h-4" />
            <span>
              {status.activeMode === 'immersive-vr'
                ? isVi ? 'Thoát Phiên VR' : 'Exit VR Session'
                : isVi ? 'Vào Chế Độ VR 360°' : 'Enter Immersive VR'}
            </span>
          </button>

          <button
            type="button"
            data-testid="webxr-enter-ar"
            onClick={() => void handleEnterAR()}
            className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              status.activeMode === 'immersive-ar'
                ? 'bg-rose-500 hover:bg-rose-600 text-white'
                : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
            }`}
          >
            <Box className="w-4 h-4" />
            <span>
              {status.activeMode === 'immersive-ar'
                ? isVi ? 'Thoát AR Để Bàn' : 'Exit Tabletop AR'
                : isVi ? 'Đặt Hệ Mặt Trời Lên Bàn (AR)' : 'Launch Tabletop AR'}
            </span>
          </button>
        </div>

        {/* Tabletop AR Scaling Controls */}
        <div className="rounded-2xl bg-slate-950/60 border border-white/10 p-3.5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
              <Sliders className="w-3.5 h-3.5" />
              {isVi ? 'Tỷ Lệ Mô Hình Hệ Mặt Trời Để Bàn (AR)' : 'AR Tabletop Solar System Scale'}
            </span>
            <span className="font-mono text-[11px] text-slate-300">
              {(status.tabletopScale * 1000).toFixed(1)}‰ (~{auInMeters}m / AU)
            </span>
          </div>

          <input
            type="range"
            aria-label={isVi ? 'Tỷ lệ AR để bàn' : 'Tabletop AR scale'}
            min={MIN_AR_TABLETOP_SCALE}
            max={MAX_AR_TABLETOP_SCALE}
            step={0.001}
            value={status.tabletopScale}
            onChange={(e) => xrManager.setTabletopScale(Number(e.target.value))}
            className="w-full accent-emerald-400 cursor-pointer"
          />

          <div className="flex items-center justify-between text-[11px] text-slate-300">
            <span>{isVi ? 'Độ cao mặt bàn (local-floor)' : 'Tabletop Elevation (local-floor)'}</span>
            <span className="font-mono">{status.tabletopElevationM.toFixed(2)} m</span>
          </div>
          <input
            type="range"
            aria-label={isVi ? 'Độ cao bàn AR' : 'Tabletop elevation'}
            min={0.3}
            max={1.8}
            step={0.05}
            value={status.tabletopElevationM}
            onChange={(e) => xrManager.setTabletopElevationM(Number(e.target.value))}
            className="w-full accent-sky-400 cursor-pointer"
          />

          <button
            type="button"
            data-testid="webxr-tabletop-preview-toggle"
            aria-pressed={isTabletopPreviewActive}
            onClick={handleToggleTabletopPreview}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
              isTabletopPreviewActive
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
            }`}
          >
            <span className="flex items-center gap-2">
              <Box className="w-3.5 h-3.5 text-emerald-300" />
              <span>
                {isVi ? 'Xem Thử Sa Bàn Desktop (Không Cần Kính XR)' : 'Desktop Tabletop Preview (No XR Headset)'}
              </span>
            </span>
            <span className="font-mono text-[10px]">
              {isTabletopPreviewActive ? (isVi ? 'BẬT' : 'ON') : (isVi ? 'TẮT' : 'OFF')}
            </span>
          </button>
        </div>

        {/* Controller & Hand Tracking Hints */}
        <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2 text-[11px] text-slate-300">
          <div className="font-semibold text-sky-300 flex items-center gap-1.5">
            <Hand className="w-3.5 h-3.5" />
            {isVi ? 'Hướng Dẫn Tay Cầm & Cử Chỉ Không Gian' : 'Headset & Spatial Controller Hints'}
          </div>
          <ul className="space-y-1 text-slate-300/90 leading-relaxed">
            <li className="flex items-start gap-1.5">
              <Compass className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
              <span>
                {isVi
                  ? 'Meta Quest Touch: Cần gạt trái bay tự do, cò bóp (Trigger) chọn hành tinh, nút Grip xoay mô hình.'
                  : 'Meta Quest Touch: Left thumbstick flies, Trigger selects celestial bodies, Grip rotates the tabletop.'}
              </span>
            </li>
            <li className="flex items-start gap-1.5">
              <Hand className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
              <span>
                {isVi
                  ? 'Apple Vision Pro / Hand-Tracking: Nhìn và chụm ngón trỏ-cái để chọn thiên thể; chụm hai tay kéo giãn để thu phóng AR.'
                  : 'Apple Vision Pro / Hand-Tracking: Gaze + pinch to inspect worlds; two-hand pinch to resize AR tabletop scale.'}
              </span>
            </li>
          </ul>
        </div>

        {status.lastError && (
          <div className="rounded-xl bg-amber-500/15 border border-amber-400/35 px-3 py-2 text-[11px] text-amber-200">
            {status.lastError}
          </div>
        )}
      </div>
    </div>
  );
};

export default WebXRSpatialHUD;
