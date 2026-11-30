import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  X,
  Download,
  Sliders,
  Video,
  Square,
  Sparkles,
  Route,
  Plus,
  Play,
  Trash2,
  Maximize2,
} from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { CameraManager } from '@/engine/camera/CameraManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { simTimeToAstronomicalDate } from '@/engine/ephemeris/AlignmentScanner';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import {
  CanvasVideoRecorder,
  MAX_SPLINE_WAYPOINTS,
  MIN_SPLINE_WAYPOINTS,
  render4KAnnotatedCapture,
  sampleCameraSpline,
  type CameraWaypoint,
} from '@/engine/media/CanvasVideoRecorder';
import { useTranslation } from '@/i18n';

export const PhotoModeModal: React.FC = () => {
  const { t, language } = useTranslation();
  const isVi = language === 'vi';
  const isPhotoMode = useAppStore((state) => state.photoMode);
  const setPhotoMode = useAppStore((state) => state.setPhotoMode);
  const exposure = useAppStore((state) => state.photoExposure);
  const setExposure = useAppStore((state) => state.setPhotoExposure);
  const targetId = useAppStore((state) => state.targetId);

  const [fov, setFov] = useState(50);
  const [capture4K, setCapture4K] = useState(true);
  const [astroStamp, setAstroStamp] = useState(true);
  const [opticalFlare, setOpticalFlare] = useState(false);
  const [starTrail, setStarTrail] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordError, setRecordError] = useState<string | null>(null);

  const [waypoints, setWaypoints] = useState<CameraWaypoint[]>([]);
  const [isFlythroughPlaying, setIsFlythroughPlaying] = useState(false);
  const [showStudioDrawer, setShowStudioDrawer] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const recorderRef = useRef<CanvasVideoRecorder | null>(null);
  const flythroughRafRef = useRef<number>(0);

  if (!recorderRef.current) {
    recorderRef.current = new CanvasVideoRecorder();
  }

  useEffect(() => {
    if (!isPhotoMode) {
      setFov(50);
      setExposure(1.18);
      setIsFlythroughPlaying(false);
      if (flythroughRafRef.current) {
        cancelAnimationFrame(flythroughRafRef.current);
        flythroughRafRef.current = 0;
      }
      if (recorderRef.current?.getIsRecording()) {
        void recorderRef.current.stop();
      }
      setIsRecording(false);
      setRecordSeconds(0);
      if (useAppStore.getState().activeSpaceGame === 'none') {
        const cam = CameraManager.getInstance().camera;
        if (cam && cam.fov !== 50) {
          cam.fov = 50;
          cam.updateProjectionMatrix();
        }
      }
    }
  }, [isPhotoMode, setExposure]);

  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => {
      const elapsed = recorderRef.current?.getElapsedMs() ?? 0;
      setRecordSeconds(Math.floor(elapsed / 1000));
    }, 250);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      if (flythroughRafRef.current) {
        cancelAnimationFrame(flythroughRafRef.current);
      }
      recorderRef.current?.dispose();
    };
  }, []);

  if (!isPhotoMode) return null;

  const computeRaDec = (): { raHours: number; decDeg: number } => {
    const body = targetId ? CELESTIAL_BODIES[targetId] : undefined;
    if (body && typeof body.raHours === 'number' && typeof body.decDeg === 'number') {
      return { raHours: body.raHours, decDeg: body.decDeg };
    }
    const camMgr = CameraManager.getInstance();
    const pos = camMgr.camera?.position;
    if (!pos) return { raHours: 12.0, decDeg: 0 };
    const dx = camMgr.target.x - pos.x;
    const dy = camMgr.target.y - pos.y;
    const dz = camMgr.target.z - pos.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const raRad = Math.atan2(dz, dx);
    const raHours = (((raRad * 12) / Math.PI) + 24) % 24;
    const decDeg = (Math.asin(Math.max(-1, Math.min(1, dy / len))) * 180) / Math.PI;
    return { raHours, decDeg };
  };

  const handleFovChange = (val: number) => {
    setFov(val);
    const cam = CameraManager.getInstance().camera;
    if (cam) {
      cam.fov = val;
      cam.updateProjectionMatrix();
    }
  };

  const handleClose = () => {
    AudioManager.getInstance().playUIClick();
    setExposure(1.18);
    handleFovChange(50);
    setPhotoMode(false);
  };

  const triggerDownload = (dataUrl: string, filename: string) => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    link.click();
  };

  const handleCapture = () => {
    AudioManager.getInstance().playUIClick();
    CameraManager.getInstance().requestScreenshot((dataUrl) => {
      try {
        if (!capture4K && !astroStamp && !opticalFlare && !starTrail) {
          triggerDownload(dataUrl, `universe-engine-${Date.now()}.png`);
          return;
        }
        const canvasEl = document.querySelector('canvas');
        if (canvasEl instanceof HTMLCanvasElement && (capture4K || astroStamp || opticalFlare || starTrail)) {
          const { raHours, decDeg } = computeRaDec();
          const dateInfo = simTimeToAstronomicalDate(SimulationClock.getInstance().simulationTime);
          const bodyName = (targetId && CELESTIAL_BODIES[targetId]?.name) || 'Solar System';
          const annotated = render4KAnnotatedCapture(canvasEl, {
            bodyName,
            raHours,
            decDeg,
            isoDate: dateInfo.isoDate,
            exposure,
            fov,
            opticalFlare,
            starTrail,
            stampEnabled: astroStamp,
          });
          triggerDownload(
            annotated || dataUrl,
            `universe-engine-${capture4K ? '4k-' : ''}${Date.now()}.png`
          );
          return;
        }
        triggerDownload(dataUrl, `universe-engine-${Date.now()}.png`);
      } catch (err) {
        console.warn('Canvas export failed:', err);
      }
    });
  };

  const handleToggleRecord = async () => {
    AudioManager.getInstance().playUIClick();
    setRecordError(null);
    const recorder = recorderRef.current;
    if (!recorder) return;

    if (recorder.getIsRecording()) {
      const result = await recorder.stop();
      setIsRecording(false);
      setRecordSeconds(0);
      if (result) {
        recorder.downloadClip(result, `universe-engine-60fps-${Date.now()}.webm`);
      }
      return;
    }

    const canvasEl = document.querySelector('canvas');
    if (!(canvasEl instanceof HTMLCanvasElement) || !recorder.getIsSupported()) {
      setRecordError(
        isVi
          ? 'Trình duyệt không hỗ trợ captureStream / MediaRecorder WebM.'
          : 'WebM captureStream/MediaRecorder unsupported in this browser.'
      );
      return;
    }

    const started = recorder.start(canvasEl, {
      fps: 60,
      onError: (err) => {
        setRecordError(err.message);
        setIsRecording(false);
      },
    });
    if (started) {
      setIsRecording(true);
      setRecordSeconds(0);
    } else {
      setRecordError(isVi ? 'Không thể bắt đầu ghi hình.' : 'Could not start WebM recording.');
    }
  };

  const handleAddWaypoint = () => {
    AudioManager.getInstance().playUIClick();
    if (waypoints.length >= MAX_SPLINE_WAYPOINTS) return;
    const camMgr = CameraManager.getInstance();
    const pos = camMgr.camera?.position;
    const px = pos ? +pos.x.toFixed(2) : 110;
    const py = pos ? +pos.y.toFixed(2) : 35;
    const pz = pos ? +pos.z.toFixed(2) : 95;
    const tx = +camMgr.target.x.toFixed(2);
    const ty = +camMgr.target.y.toFixed(2);
    const tz = +camMgr.target.z.toFixed(2);

    setWaypoints((prev) => [
      ...prev,
      {
        id: `wp_${Date.now()}_${prev.length}`,
        label: `WP ${prev.length + 1}`,
        position: [px, py, pz],
        target: [tx, ty, tz],
      },
    ]);
  };

  const handleToggleFlythrough = () => {
    AudioManager.getInstance().playUIClick();
    if (isFlythroughPlaying) {
      setIsFlythroughPlaying(false);
      if (flythroughRafRef.current) {
        cancelAnimationFrame(flythroughRafRef.current);
        flythroughRafRef.current = 0;
      }
      return;
    }
    if (waypoints.length < MIN_SPLINE_WAYPOINTS) return;

    const camMgr = CameraManager.getInstance();
    const durationMs = Math.max(4000, waypoints.length * 1800);
    const startMs = performance.now();
    setIsFlythroughPlaying(true);

    const step = (now: number) => {
      const t = Math.min(1, (now - startMs) / durationMs);
      const sampled = sampleCameraSpline(waypoints, t);
      if (sampled && camMgr.camera) {
        camMgr.camera.position.copy(sampled.position);
        camMgr.target.copy(sampled.target);
        camMgr.camera.lookAt(sampled.target);
      }
      if (t < 1) {
        flythroughRafRef.current = requestAnimationFrame(step);
      } else {
        flythroughRafRef.current = 0;
        setIsFlythroughPlaying(false);
      }
    };
    flythroughRafRef.current = requestAnimationFrame(step);
  };

  const handleKeyDownTrap = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !dialogRef.current) return;
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const { raHours, decDeg } = computeRaDec();
  const simDate = simTimeToAstronomicalDate(SimulationClock.getInstance().simulationTime).isoDate;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-mode-dialog-title"
      onKeyDown={handleKeyDownTrap}
      className="fixed inset-0 z-50 pointer-events-none flex flex-col justify-between p-3 sm:p-6"
    >
      {/* Optical Lens Flare / Star-Trail Preview Overlay */}
      {(opticalFlare || starTrail) && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          {opticalFlare && (
            <>
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] opacity-55 bg-gradient-to-r from-transparent via-cyan-300 to-transparent blur-[1px]" />
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-10 opacity-20 bg-gradient-to-r from-transparent via-sky-400 to-transparent blur-xl" />
            </>
          )}
          {starTrail && (
            <div
              className="absolute inset-0 opacity-25"
              style={{
                background:
                  'repeating-conic-gradient(from 0deg at 50% 50%, rgba(186,230,253,0.12) 0deg 1.2deg, transparent 1.2deg 9deg)',
                maskImage: 'radial-gradient(circle at center, transparent 32%, black 85%)',
              }}
            />
          )}
        </div>
      )}

      {/* Top Header */}
      <div className="flex justify-between items-center pointer-events-auto gap-2">
        <div className="glass-panel px-3.5 py-1.5 rounded-full flex items-center space-x-2 text-rose-400 border border-rose-500/30">
          <Camera className="w-4 h-4" />
          <span id="photo-mode-dialog-title" className="text-xs font-mono font-bold tracking-wider uppercase">
            {t('photo.title')}
          </span>
          {isRecording && (
            <span className="ml-2 px-2 py-0.5 rounded-full bg-red-500/25 text-red-300 text-[10px] animate-pulse">
              REC 00:{String(recordSeconds).padStart(2, '0')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {astroStamp && (
            <div className="hidden md:flex items-center gap-2 glass-panel px-3 py-1 rounded-full text-[10px] font-mono text-sky-300 border border-white/10">
              <span>RA {raHours.toFixed(1)}h</span>
              <span>•</span>
              <span>Dec {decDeg >= 0 ? '+' : ''}{decDeg.toFixed(1)}°</span>
              <span>•</span>
              <span>{simDate}</span>
            </div>
          )}

          <button
            type="button"
            aria-label={t('common.close')}
            onClick={handleClose}
            className="p-2 rounded-full glass-panel hover:bg-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
            title={t('common.close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Floating Photo & Cinema Studio Controls */}
      <div className="flex flex-col items-center gap-2 pointer-events-auto">
        {showStudioDrawer && (
          <div className="glass-panel-glow p-3.5 rounded-2xl w-[min(42rem,calc(100vw-1.5rem))] border border-white/15 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="photo-4k-toggle"
                  onClick={() => setCapture4K((v) => !v)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-mono cursor-pointer ${
                    capture4K
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                      : 'bg-white/5 border-white/10 text-slate-300'
                  }`}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>4K UHD</span>
                </button>

                <button
                  type="button"
                  data-testid="photo-stamp-toggle"
                  onClick={() => setAstroStamp((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-mono cursor-pointer ${
                    astroStamp
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                      : 'bg-white/5 border-white/10 text-slate-300'
                  }`}
                >
                  RA/Dec Stamp
                </button>

                <button
                  type="button"
                  data-testid="photo-flare-toggle"
                  onClick={() => setOpticalFlare((v) => !v)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] cursor-pointer ${
                    opticalFlare
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                      : 'bg-white/5 border-white/10 text-slate-300'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Lóe Sáng' : 'Optical Flare'}</span>
                </button>

                <button
                  type="button"
                  data-testid="photo-trail-toggle"
                  onClick={() => setStarTrail((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] cursor-pointer ${
                    starTrail
                      ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
                      : 'bg-white/5 border-white/10 text-slate-300'
                  }`}
                >
                  {isVi ? 'Vệt Sao' : 'Star Trails'}
                </button>
              </div>
            </div>

            {/* 3-to-8 Waypoint Spline Camera Flythrough */}
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] text-slate-300">
                <Route className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  {isVi
                    ? `Đường Bay Spline (${waypoints.length}/${MAX_SPLINE_WAYPOINTS} điểm, tối thiểu ${MIN_SPLINE_WAYPOINTS})`
                    : `Spline Flythrough (${waypoints.length}/${MAX_SPLINE_WAYPOINTS} pts, min ${MIN_SPLINE_WAYPOINTS})`}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="photo-add-waypoint"
                  disabled={waypoints.length >= MAX_SPLINE_WAYPOINTS}
                  onClick={handleAddWaypoint}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-40 text-[11px] text-white cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isVi ? 'Thêm Điểm' : 'Add Point'}</span>
                </button>

                <button
                  type="button"
                  data-testid="photo-preview-flythrough"
                  disabled={waypoints.length < MIN_SPLINE_WAYPOINTS}
                  onClick={handleToggleFlythrough}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/40 hover:bg-emerald-500/35 disabled:opacity-40 text-[11px] text-emerald-200 cursor-pointer"
                >
                  {isFlythroughPlaying ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>{isFlythroughPlaying ? (isVi ? 'Dừng' : 'Stop') : (isVi ? 'Chạy Thử' : 'Preview')}</span>
                </button>

                {waypoints.length > 0 && (
                  <button
                    type="button"
                    aria-label={isVi ? 'Xóa điểm bay' : 'Clear waypoints'}
                    onClick={() => setWaypoints([])}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {recordError && (
              <div className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-2.5 py-1.5">
                {recordError}
              </div>
            )}
          </div>
        )}

        <div className="glass-panel-glow p-3 sm:p-4 rounded-2xl flex flex-wrap items-center justify-center gap-3 sm:gap-5 border border-white/15 max-w-[calc(100vw-1.5rem)]">
          <div className="flex items-center space-x-2.5">
            <Sliders className="w-4 h-4 text-sky-400" />
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-slate-400">
                <span>FOV</span>
                <span>{fov}°</span>
              </div>
              <input
                type="range"
                min={20}
                max={90}
                value={fov}
                onChange={(e) => handleFovChange(Number(e.target.value))}
                className="w-20 sm:w-28 accent-sky-400 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center space-x-2.5 sm:border-l border-white/10 sm:pl-4">
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-slate-400">
                <span>{isVi ? 'PHƠI SÁNG' : 'EXPOSURE'}</span>
                <span>{exposure.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.4}
                step={0.05}
                value={exposure}
                onChange={(e) => setExposure(Number(e.target.value))}
                className="w-20 sm:w-28 accent-amber-400 cursor-pointer"
              />
            </div>
          </div>

          <button
            type="button"
            data-testid="photo-studio-drawer-toggle"
            onClick={() => setShowStudioDrawer((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
              showStudioDrawer
                ? 'bg-sky-500/25 border-sky-400/50 text-sky-200'
                : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
            }`}
          >
            {isVi ? '4K & Quay' : '4K & Studio'}
          </button>

          <button
            type="button"
            data-testid="photo-record-webm-btn"
            onClick={() => void handleToggleRecord()}
            className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              isRecording
                ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse'
                : 'bg-white/10 hover:bg-white/20 text-slate-100 border border-white/15'
            }`}
          >
            {isRecording ? <Square className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5 text-rose-400" />}
            <span>{isRecording ? (isVi ? 'Dừng WebM' : 'Stop WebM') : 'REC 60fps'}</span>
          </button>

          <button
            type="button"
            onClick={handleCapture}
            className="flex items-center space-x-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-white font-bold text-xs shadow-lg shadow-rose-500/25 transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{capture4K ? `${t('photo.takePhoto')} 4K` : t('photo.takePhoto')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
