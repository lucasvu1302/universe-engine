import React, { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { PerformanceManager } from '@/engine/performance/PerformanceManager';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { CameraManager } from '@/engine/camera/CameraManager';
import { useTranslation } from '@/i18n';

export interface DevOverlayProps {
  alwaysVisible?: boolean;
}

export const DevOverlay: React.FC<DevOverlayProps> = ({ alwaysVisible = false }) => {
  const { isVietnamese: isVi } = useTranslation();
  const isOpenStore = useAppStore((state) => state.isDevOverlayOpen);
  const toggleDev = useAppStore((state) => state.toggleDevOverlay);
  const quality = useAppStore((state) => state.graphicsQuality);
  const detectedGPUTier = useAppStore((state) => state.detectedGPUTier);
  const isOpen = alwaysVisible || isOpenStore;

  const [metrics, setMetrics] = useState({
    fps: 60,
    frameTimeMs: 16.7,
    p95FrameTimeMs: 16.7,
    refreshRate: 60,
    gpuTier: 2,
    activeQuality: 'MEDIUM',
    dpr: 1.0,
    drawCalls: 0,
    triangles: 0,
    texCacheSize: 0,
    texCacheHits: 0,
    texCacheMisses: 0,
    simTime: 0,
    camPos: '0, 0, 0',
  });

  // Global Shift + D listener (skips inputs, modifier combos, and already-handled events)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName) ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.repeat
      ) {
        return;
      }
      if (e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        toggleDev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleDev]);

  useEffect(() => {
    if (!isOpen) return;

    const syncMetrics = () => {
      const pm = PerformanceManager.getInstance();
      const clock = SimulationClock.getInstance();
      const cam = CameraManager.getInstance().camera;
      const snap = pm.getMetrics();
      const texStats = pm.getPbrCacheStats();

      const posStr = cam
        ? `${cam.position.x.toFixed(0)}, ${cam.position.y.toFixed(0)}, ${cam.position.z.toFixed(0)}`
        : '0, 0, 0';

      setMetrics({
        fps: snap.fps,
        frameTimeMs: Math.round(snap.frameTimeMs * 10) / 10,
        p95FrameTimeMs: Math.round(snap.p95FrameTimeMs * 10) / 10,
        refreshRate: snap.targetRefreshRate,
        gpuTier: snap.hardwareGpuTier,
        activeQuality: snap.activeQuality,
        dpr: pm.getDPR(quality, snap.hardwareGpuTier),
        drawCalls: snap.drawCalls,
        triangles: snap.triangles,
        texCacheSize: texStats.size,
        texCacheHits: texStats.hits,
        texCacheMisses: texStats.misses,
        simTime: Math.round(clock.simulationTime * 10) / 10,
        camPos: posStr,
      });
    };

    syncMetrics();
    const interval = setInterval(syncMetrics, 250);
    return () => clearInterval(interval);
  }, [isOpen, quality, detectedGPUTier]);

  if (!isOpen) return null;

  return (
    <div
      data-testid="dev-overlay"
      className="fixed top-16 left-4 z-50 pointer-events-none font-mono text-[11px]"
    >
      <div className="glass-panel-glow p-3.5 rounded-2xl border border-emerald-500/40 text-emerald-400 space-y-1.5 w-72 shadow-2xl">
        <div className="flex items-center space-x-2 border-b border-emerald-500/20 pb-1.5 font-bold">
          <Activity className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {isVi ? 'CHẨN ĐOÁN HIỆU NĂNG (SHIFT+D)' : 'DEV TELEMETRY (SHIFT+D)'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{isVi ? 'TỐC ĐỘ KHUNG:' : 'FRAME RATE:'}</span>
          <span className="text-white font-bold">
            {metrics.fps} FPS ({metrics.refreshRate}Hz)
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{isVi ? 'CHU KỲ TB / P95:' : 'FRAME AVG / P95:'}</span>
          <span data-testid="dev-p95-frame-time" className="text-white">
            {metrics.frameTimeMs.toFixed(1)} / {metrics.p95FrameTimeMs.toFixed(1)} ms
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{isVi ? 'MỨC CHẤT LƯỢNG:' : 'ACTIVE TIER:'}</span>
          <span data-testid="dev-active-tier" className="text-white">
            {metrics.activeQuality} (HW {metrics.gpuTier})
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{isVi ? 'TỶ LỆ DPR:' : 'DPR RENDER:'}</span>
          <span className="text-white">{metrics.dpr.toFixed(2)}x</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{isVi ? 'LỆNH VẼ (DRAW CALLS):' : 'DRAW CALLS:'}</span>
          <span data-testid="dev-draw-calls" className="text-white">
            {metrics.drawCalls}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{isVi ? 'TAM GIÁC (TRIANGLES):' : 'TRIANGLES:'}</span>
          <span data-testid="dev-triangles" className="text-white">
            {metrics.triangles.toLocaleString()}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{isVi ? 'CACHE TEXTURE PBR:' : 'PBR TEX CACHE:'}</span>
          <span data-testid="dev-tex-cache" className="text-white">
            {metrics.texCacheSize} ({metrics.texCacheHits}H/{metrics.texCacheMisses}M)
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{isVi ? 'ĐỒNG HỒ MÔ PHỎNG:' : 'SIM TIME:'}</span>
          <span className="text-white">{metrics.simTime}s</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{isVi ? 'TỌA ĐỘ CAMERA:' : 'CAM POS:'}</span>
          <span className="text-white text-[10px]">{metrics.camPos}</span>
        </div>
      </div>
    </div>
  );
};

export default DevOverlay;
