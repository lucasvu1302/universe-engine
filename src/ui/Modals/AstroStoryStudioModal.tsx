import React, { useMemo, useState } from 'react';
import { Check, Film, Play, Plus, Share2, Sparkles, Trash2, X } from 'lucide-react';
import { AudioManager } from '@/engine/audio/AudioManager';
import { CameraManager } from '@/engine/camera/CameraManager';
import { encodeCosmosHash, MAX_CUSTOM_TOUR_STOPS } from '@/engine/share/CosmosUrlCodec';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { useTranslation } from '@/i18n';
import { useAppStore } from '@/stores/useAppStore';

interface OptionalStoryStore {
  spacecraftInteriorMode?: string;
  edlMissionId?: string;
  cryoWorldId?: string;
  cryoBioSubMode?: string;
  multiMessengerMode?: string;
  cometBolideStage?: string;
}

function resolveActiveLabSubMode(activeLab: string, store: OptionalStoryStore): string | undefined {
  switch (activeLab) {
    case 'spacecraft_interiors':
      return store.spacecraftInteriorMode;
    case 'edl_descent':
      return store.edlMissionId;
    case 'subsurface_cryo_ocean':
      return store.cryoBioSubMode === 'jwst_transmission_retrieval'
        ? 'jwst_transmission_retrieval'
        : store.cryoWorldId;
    case 'multi_messenger':
      return store.multiMessengerMode;
    case 'comet_bolide':
      return store.cometBolideStage;
    default:
      return undefined;
  }
}

export const AstroStoryStudioModal: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const open = useAppStore((s) => s.storyStudioOpen);
  const activeLab = useAppStore((s) => s.activeCosmicLab);
  const activeSurface = useAppStore((s) => s.activeSurface);
  const targetId = useAppStore((s) => s.targetId);
  const timeScale = useAppStore((s) => s.timeScale);
  const spectralBand = useAppStore((s) => s.spectralBand);
  const stops = useAppStore((s) => s.customTourStops);

  const spacecraftInteriorMode = useAppStore((s) => (s as unknown as OptionalStoryStore).spacecraftInteriorMode);
  const edlMissionId = useAppStore((s) => (s as unknown as OptionalStoryStore).edlMissionId);
  const cryoWorldId = useAppStore((s) => (s as unknown as OptionalStoryStore).cryoWorldId);
  const cryoBioSubMode = useAppStore((s) => (s as unknown as OptionalStoryStore).cryoBioSubMode);
  const multiMessengerMode = useAppStore((s) => (s as unknown as OptionalStoryStore).multiMessengerMode);
  const cometBolideStage = useAppStore((s) => (s as unknown as OptionalStoryStore).cometBolideStage);

  const activeSubMode = resolveActiveLabSubMode(activeLab, {
    spacecraftInteriorMode,
    edlMissionId,
    cryoWorldId,
    cryoBioSubMode,
    multiMessengerMode,
    cometBolideStage,
  });

  const setOpen = useAppStore((s) => s.setStoryStudioOpen);
  const addStop = useAppStore((s) => s.addCustomTourStop);
  const removeStop = useAppStore((s) => s.removeCustomTourStop);
  const startCustomTour = useAppStore((s) => s.startCustomTour);

  const [captionInput, setCaptionInput] = useState('');
  const [dwellSec, setDwellSec] = useState(5);
  const [copied, setCopied] = useState(false);

  const shareHash = useMemo(() => {
    if (!open) return '';
    const cam = CameraManager.getInstance();
    const camPos: [number, number, number] = cam.camera
      ? [cam.camera.position.x, cam.camera.position.y, cam.camera.position.z]
      : [110, 35, 95];
    const camTgt: [number, number, number] = [cam.target.x, cam.target.y, cam.target.z];
    return encodeCosmosHash({
      v: 1,
      lab: activeLab,
      surface: activeSurface !== 'none' ? activeSurface : undefined,
      subMode: activeSubMode,
      targetId,
      simTime: SimulationClock.getInstance().simulationTime,
      timeScale,
      band: spectralBand,
      camPos,
      camTgt,
      stops,
    });
  }, [open, activeLab, activeSurface, activeSubMode, targetId, timeScale, spectralBand, stops]);

  if (!open) return null;

  const handleAddStop = () => {
    AudioManager.getInstance().playUIClick();
    const defaultLabel =
      activeSurface !== 'none'
        ? `Surface: ${activeSurface}`
        : activeLab !== 'none'
        ? `Lab: ${activeLab}${activeSubMode ? ` (${activeSubMode})` : ''}`
        : targetId
        ? `Keyframe: ${targetId}`
        : 'Keyframe: sol';
    const clean = captionInput.trim() || defaultLabel;
    addStop({
      targetId,
      lab: activeLab,
      ...(activeSurface !== 'none' ? { surface: activeSurface } : {}),
      ...(activeSubMode ? { subMode: activeSubMode } : {}),
      simTime: Number(SimulationClock.getInstance().simulationTime.toFixed(2)),
      dwellSec,
      captionVi: clean,
      captionEn: clean,
    });
    setCaptionInput('');
  };

  const handleCopyHash = () => {
    AudioManager.getInstance().playUIClick();
    if (typeof window !== 'undefined' && typeof window.history?.replaceState === 'function') {
      window.history.replaceState(null, '', shareHash);
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(shareHash).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const currentSnapshotLabel =
    activeSurface !== 'none'
      ? `surface:${activeSurface}`
      : activeLab !== 'none'
      ? `${activeLab}${activeSubMode ? ` · ${activeSubMode}` : ''}`
      : targetId || 'sol';

  return (
    <div
      data-testid="astro-story-studio-modal"
      role="dialog"
      aria-modal="true"
      aria-label={isVi ? 'Xưởng Kịch Bản & Chia Sẻ Vũ Trụ' : 'Astro-Story Studio & URL Share'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-4 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-amber-400/35 bg-slate-950/95 p-5 text-slate-100 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider text-amber-300">
              <Film className="w-3 h-3" />
              {isVi ? 'Astro-Story Studio · Offline URL' : 'Astro-Story Studio · Zero-Backend'}
            </span>
            <h2 className="mt-1.5 text-base font-bold text-white">
              {isVi ? 'Đạo Diễn Tour Keyframe & Chia Sẻ #cosmos' : 'Keyframe Astro-Story & #cosmos Share'}
            </h2>
          </div>
          <button
            type="button"
            data-testid="close-story-studio-btn"
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              setOpen(false);
            }}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Add Keyframe Stop */}
        <div className="rounded-xl border border-white/10 bg-white/5 p-3 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-300 gap-2">
            <span className="truncate">
              {isVi ? 'Trạng thái hiện tại:' : 'Current Scene Snapshot:'}{' '}
              <strong className="font-mono text-cyan-300">{currentSnapshotLabel}</strong>
            </span>
            <span className="font-mono text-[11px] text-amber-300 shrink-0">
              {stops.length}/{MAX_CUSTOM_TOUR_STOPS} stops
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-2">
            <input
              type="text"
              value={captionInput}
              onChange={(e) => setCaptionInput(e.target.value)}
              placeholder={isVi ? 'Ghi chú khung cảnh (VD: Giao hội Sao Mộc)...' : 'Stop caption (e.g. Jupiter transit)...'}
              data-testid="studio-caption-input"
              className="rounded-xl border border-white/15 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-amber-400"
            />
            <label className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-slate-900 px-2.5 py-1.5 text-[11px] font-mono text-slate-300">
              <span>Dwell</span>
              <select
                value={dwellSec}
                onChange={(e) => setDwellSec(Number(e.target.value))}
                className="bg-transparent text-amber-300 font-bold outline-none"
              >
                <option value={3}>3s</option>
                <option value={5}>5s</option>
                <option value={8}>8s</option>
                <option value={12}>12s</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="studio-add-keyframe-btn"
              disabled={stops.length >= MAX_CUSTOM_TOUR_STOPS}
              onClick={handleAddStop}
              className="flex-1 rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-3 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-500/35 disabled:opacity-45 transition flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isVi ? 'Chụp & Thêm Keyframe' : 'Capture Keyframe Stop'}</span>
            </button>

            <button
              type="button"
              data-testid="studio-play-tour-btn"
              disabled={stops.length === 0}
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                startCustomTour();
              }}
              className="rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3.5 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-500/35 disabled:opacity-40 transition flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{isVi ? 'Phát Tour' : 'Play Tour'}</span>
            </button>
          </div>
        </div>

        {/* Stop List */}
        <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
          {stops.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-3">
              {isVi
                ? 'Chưa có keyframe nào. Di chuyển tới hành tinh hoặc lab bất kỳ rồi bấm "Chụp & Thêm Keyframe".'
                : 'No keyframe stops yet. Focus any body or lab and click "Capture Keyframe Stop".'}
            </p>
          ) : (
            stops.map((st, idx) => (
              <div
                key={`${idx}-${st.simTime}-${st.targetId ?? st.lab}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">
                    #{idx + 1} · {isVi ? st.captionVi : st.captionEn}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400">
                    {st.surface && st.surface !== 'none'
                      ? `surface:${st.surface}`
                      : st.lab !== 'none'
                      ? `${st.lab}${st.subMode ? `/${st.subMode}` : ''}`
                      : st.targetId || 'sol'}{' '}
                    · t={st.simTime} · {st.dwellSec}s
                  </div>
                </div>
                <button
                  type="button"
                  data-testid={`studio-remove-stop-${idx}`}
                  onClick={() => removeStop(idx)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-rose-300 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* #cosmos URL Hash Codec */}
        <div className="rounded-xl border border-amber-400/30 bg-amber-950/25 p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-amber-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {isVi ? 'Liên kết #cosmos=v1 (Offline 100%)' : 'Shareable #cosmos=v1 Hash (Zero Backend)'}
            </span>
            <span className="font-mono text-[10px] text-slate-400">{shareHash.length}/4096 chars</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareHash}
              data-testid="studio-hash-output"
              className="flex-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-[11px] font-mono text-cyan-300 outline-none"
            />
            <button
              type="button"
              data-testid="studio-copy-hash-btn"
              onClick={handleCopyHash}
              className="rounded-lg border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-100 hover:bg-amber-500/35 transition flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copied ? (isVi ? 'Đã chép!' : 'Copied!') : isVi ? 'Áp & Chép' : 'Apply & Copy'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
