import React, { useMemo } from 'react';
import {
  Camera,
  EyeOff,
  Lock,
  Pause,
  Play,
  Shield,
  Sparkles,
  Telescope,
  Unlock,
  X,
} from 'lucide-react';
import { AudioManager } from '@/engine/audio/AudioManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useTranslation } from '@/i18n';
import {
  CUPOLA_GROUND_TARGETS,
  CUPOLA_WINDOWS,
  JWST_INSTRUMENTS,
  JWST_INSTRUMENT_IDS,
  MAX_CUPOLA_FOCAL_MM,
  MIN_CUPOLA_FOCAL_MM,
  evaluateIssCupola,
  evaluateJwstTma,
  normalizeSpacecraftSubMode,
  type SpacecraftInteriorSubMode,
  type SpacecraftSubModeInput,
} from '@/simulation/cosmic/SpacecraftInteriorPhysics';
import { useSpacecraftInteriorStore } from '@/stores/labs/useSpacecraftInteriorStore';

export interface SpacecraftInteriorHUDProps {
  subMode?: SpacecraftSubModeInput;
  onSubModeChange?: (mode: SpacecraftInteriorSubMode) => void;
  onClose?: () => void;
  onExit?: () => void;
}

export const SpacecraftInteriorHUD: React.FC<SpacecraftInteriorHUDProps> = ({
  subMode: propSubMode,
  onSubModeChange,
  onClose,
  onExit,
}) => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const store = useSpacecraftInteriorStore();
  const activeSubMode: SpacecraftInteriorSubMode = propSubMode
    ? normalizeSpacecraftSubMode(propSubMode)
    : store.subMode;

  const cupola = useMemo(
    () =>
      evaluateIssCupola({
        orbitPhase: store.orbitPhase,
        focalMm: store.focalMm,
        shuttersClosed: store.shuttersClosed,
        targetId: store.targetId,
        canadarmJointsDeg: store.canadarmJointsDeg,
        grappleStatus: store.grappleStatus,
      }),
    [
      store.orbitPhase,
      store.focalMm,
      store.shuttersClosed,
      store.targetId,
      store.canadarmJointsDeg,
      store.grappleStatus,
    ]
  );

  const jwst = useMemo(
    () =>
      evaluateJwstTma({
        instrumentId: store.instrumentId,
        segments: store.segments,
        collectivePistonNm: store.collectivePistonNm,
        collectiveTipTiltUrad: store.collectiveTipTiltUrad,
        collectiveClockDeg: store.collectiveClockDeg,
        collectiveRadialMm: store.collectiveRadialMm,
      }),
    [
      store.instrumentId,
      store.segments,
      store.collectivePistonNm,
      store.collectiveTipTiltUrad,
      store.collectiveClockDeg,
      store.collectiveRadialMm,
    ]
  );

  const playClick = () => {
    try {
      AudioManager.getInstance().playUIClick();
    } catch {
      // Headless unit test safe fallback
    }
  };

  const handleSubModeSwitch = (nextMode: SpacecraftInteriorSubMode) => {
    playClick();
    store.setSubMode(nextMode);
    onSubModeChange?.(nextMode);
  };

  const handleExit = () => {
    playClick();
    if (onClose) {
      onClose();
    } else if (onExit) {
      onExit();
    } else {
      ModeOrchestrator.getInstance().exitCosmicLab();
    }
  };

  const latestSnapshot = store.snapshots[0] ?? null;

  return (
    <div
      data-testid="spacecraft-hud"
      className="fixed inset-0 pointer-events-none z-40 flex flex-col justify-between p-2.5 sm:p-5 select-none"
    >
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-2 w-full">
        <div className="pointer-events-auto glass-panel-glow rounded-2xl border border-sky-400/35 px-3 sm:px-4 py-2 sm:py-2.5 max-w-lg min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
            {activeSubMode === 'iss_cupola' ? (
              <Camera className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Telescope className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">
              {activeSubMode === 'iss_cupola'
                ? isVi
                  ? 'KHOANG QUAN SÁT ISS CUPOLA · 7 CỬA SỔ'
                  : 'ISS CUPOLA DOME · 7-WINDOW OBSERVATORY'
                : isVi
                ? 'BÀN QUANG HỌC JWST TMA · 18 GƯƠNG LỤC GIÁC'
                : 'JWST TMA BENCH · 18-HEX CO-PHASING'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-1">
            <button
              type="button"
              data-testid="submode-iss-cupola"
              onClick={() => handleSubModeSwitch('iss_cupola')}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                activeSubMode === 'iss_cupola'
                  ? 'bg-sky-500/25 border-sky-400/60 text-sky-100'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              {isVi ? 'ISS Cupola (LEO)' : 'ISS Cupola (LEO)'}
            </button>
            <button
              type="button"
              data-testid="submode-jwst-tma"
              onClick={() => handleSubModeSwitch('jwst_tma')}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                activeSubMode === 'jwst_tma'
                  ? 'bg-amber-500/25 border-amber-400/60 text-amber-100'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              {isVi ? 'Bàn Quang Học JWST' : 'JWST TMA Bench'}
            </button>
          </div>
        </div>

        <button
          type="button"
          data-testid="exit-spacecraft-btn"
          onClick={handleExit}
          className="pointer-events-auto flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl glass-panel-glow border border-white/15 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
          <span>{isVi ? 'Thoát' : 'Exit'}</span>
        </button>
      </div>

      {/* Bottom Interactive Dock */}
      <div className="pointer-events-auto w-full max-w-4xl mx-auto glass-panel-glow rounded-2xl border border-white/15 p-3 sm:p-4 space-y-2.5 shadow-2xl max-h-[45dvh] sm:max-h-none overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar">
        {activeSubMode === 'iss_cupola' ? (
          <>
            {/* LEO Groundtrack + Canadarm2 Telemetry Grid */}
            <div
              data-testid="cupola-groundtrack-readout"
              className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 font-mono text-[11px]"
            >
              <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
                <div className="text-[9px] text-slate-400">
                  {isVi ? 'QUỸ ĐẠO LEO' : 'LEO GROUNDTRACK'}
                </div>
                <div className="font-bold text-sky-300">
                  {cupola.inclinationDeg.toFixed(1)}° · {cupola.periodMin.toFixed(1)} min
                </div>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
                <div className="text-[9px] text-slate-400">
                  {isVi ? 'VĨ ĐỘ / KINH ĐỘ' : 'LAT / LON'}
                </div>
                <div className="font-bold text-slate-100">
                  {cupola.latitudeDeg.toFixed(1)}°, {cupola.longitudeDeg.toFixed(1)}°
                </div>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
                <div className="text-[9px] text-slate-400">
                  {isVi ? 'ÁNH SÁNG & CỰC QUANG' : 'TERMINATOR & AURORA'}
                </div>
                <div className="font-bold text-emerald-300">
                  {cupola.inDaylight ? (isVi ? 'Ban ngày' : 'Daylight') : isVi ? 'Đêm' : 'Night'} ·{' '}
                  {cupola.auroraOvalActive ? (isVi ? 'Cực quang' : 'Aurora') : 'Quiet'}
                </div>
              </div>
              <div
                data-testid="cupola-canadarm-readout"
                className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5"
              >
                <div className="text-[9px] text-slate-400">CANADARM2</div>
                <div className="font-bold text-amber-300 truncate">
                  {cupola.canadarm2.grappleStatus.toUpperCase()} · [{cupola.canadarm2.jointsDeg.join('°,')}°]
                </div>
              </div>
            </div>

            {/* 5 Ground Targets + Play/Pause Orbit */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="cupola-orbit-play-btn"
                onClick={() => {
                  playClick();
                  store.setAutoOrbit(!store.autoOrbit);
                }}
                className="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                {store.autoOrbit ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{store.autoOrbit ? (isVi ? 'Tạm dừng' : 'Pause') : isVi ? 'Bay quỹ đạo' : 'Orbit'}</span>
              </button>

              {CUPOLA_GROUND_TARGETS.map((tgt) => (
                <button
                  key={tgt.id}
                  type="button"
                  data-testid={`cupola-target-${tgt.id}`}
                  onClick={() => {
                    playClick();
                    store.selectGroundTarget(tgt.id);
                  }}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-medium cursor-pointer ${
                    store.targetId === tgt.id
                      ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {isVi ? tgt.nameVi : tgt.nameEn}
                </button>
              ))}
            </div>

            {/* 7-Window Meteoroid Shutters Control */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-slate-300 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-amber-300" />
                  {isVi
                    ? `CỬA CHỚP VI THIÊN THẠCH (${cupola.openWindowCount}/7 ĐANG MỞ)`
                    : `MICROMETEOROID SHUTTERS (${cupola.openWindowCount}/7 OPEN)`}
                </span>
                <button
                  type="button"
                  data-testid="cupola-shutter-toggle-all"
                  onClick={() => {
                    playClick();
                    store.toggleAllShutters();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-100 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {cupola.allShuttersClosed ? (
                    <>
                      <Unlock className="w-3 h-3" />
                      <span>{isVi ? 'Mở tất cả 7 cửa' : 'Open All 7'}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3 h-3" />
                      <span>{isVi ? 'Đóng tất cả 7 cửa' : 'Close All 7'}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-7 gap-1">
                {CUPOLA_WINDOWS.map((win, idx) => {
                  const isClosed = cupola.shuttersClosed[idx];
                  return (
                    <button
                      key={win.id}
                      type="button"
                      data-testid={`cupola-shutter-${idx}`}
                      onClick={() => {
                        playClick();
                        store.toggleShutter(idx);
                      }}
                      className={`px-1.5 py-1 rounded-lg border text-[10px] font-mono cursor-pointer truncate ${
                        isClosed
                          ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                          : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                      }`}
                    >
                      {win.kind === 'nadir' ? 'W7 Nadir' : `W${idx + 1}`}{' '}
                      {isClosed ? (isVi ? 'Đóng' : 'Shut') : isVi ? 'Mở' : 'Open'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Telephoto Focal Slider + Nadir Capture Button */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
              <div className="flex-1 min-w-0">
                <div className="flex justify-between text-[10px] font-mono text-slate-300 mb-1">
                  <span>{isVi ? 'TIÊU CỰ TELEPHOTO (24–400 MM)' : 'TELEPHOTO FOCAL LENGTH (24–400 MM)'}</span>
                  <span data-testid="cupola-fov-readout" className="text-sky-300 font-bold">
                    {cupola.fov.focalMm} mm · FOV {cupola.fov.horizontalFovDeg.toFixed(1)}° (
                    {cupola.fov.groundSwathKm} km)
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="cupola-focal-slider"
                  min={MIN_CUPOLA_FOCAL_MM}
                  max={MAX_CUPOLA_FOCAL_MM}
                  step={1}
                  value={store.focalMm}
                  onChange={(e) => store.setFocalMm(parseFloat(e.target.value))}
                  aria-label={isVi ? 'Tiêu cự ống kính Cupola' : 'Cupola telephoto focal length'}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>

              <button
                type="button"
                data-testid="cupola-capture-btn"
                disabled={!cupola.captureAllowed}
                onClick={() => {
                  playClick();
                  store.captureSnapshot();
                }}
                className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 ${
                  cupola.captureAllowed
                    ? 'bg-sky-500/30 hover:bg-sky-500/45 border-sky-400/60 text-white cursor-pointer'
                    : 'bg-slate-800/70 border-rose-400/40 text-rose-200/80 cursor-not-allowed opacity-75'
                }`}
              >
                {cupola.captureAllowed ? <Camera className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                <span>
                  {cupola.captureAllowed
                    ? isVi
                      ? 'Chụp Ảnh Trái Đất'
                      : 'Capture Nadir Photo'
                    : isVi
                    ? 'Khóa Chụp (Đóng 7 Cửa)'
                    : 'Capture Locked'}
                </span>
              </button>
            </div>

            {cupola.allShuttersClosed && (
              <div
                data-testid="cupola-capture-locked-badge"
                className="rounded-xl bg-rose-500/15 border border-rose-400/45 px-3 py-1.5 text-[11px] font-mono text-rose-200 flex items-center gap-2"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isVi
                    ? 'Cả 7 cửa chớp bảo vệ đều đóng — tầm nhìn Trái Đất bị che kín và nút chụp đã khóa.'
                    : 'All 7 meteoroid shutters closed — Earth view obstructed and photo capture locked.'}
                </span>
              </div>
            )}

            {latestSnapshot && !cupola.allShuttersClosed && (
              <div
                data-testid="cupola-last-snapshot"
                className="rounded-xl bg-emerald-500/10 border border-emerald-400/35 px-3 py-1.5 text-[10px] font-mono text-emerald-200 flex flex-wrap items-center justify-between gap-2"
              >
                <span>
                  {isVi ? 'ẢNH ĐÃ CHỤP' : 'SNAPSHOT'}: {latestSnapshot.focalMm} mm ({latestSnapshot.fovDeg}°)
                </span>
                <span>
                  {latestSnapshot.latitudeDeg}°, {latestSnapshot.longitudeDeg}° ·{' '}
                  {latestSnapshot.openWindowCount}/7 {isVi ? 'cửa mở' : 'open'}
                </span>
              </div>
            )}
          </>
        ) : (
          <>
            {/* JWST 4 Instruments + Strehl + Kapton 383->40->6.7K Thermal Telemetry */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {JWST_INSTRUMENT_IDS.map((instId) => {
                  const inst = JWST_INSTRUMENTS[instId];
                  const active = store.instrumentId === instId;
                  return (
                    <button
                      key={instId}
                      type="button"
                      data-testid={`jwst-instrument-${instId}`}
                      onClick={() => {
                        playClick();
                        store.setInstrumentId(instId);
                      }}
                      className={`px-2.5 py-1 rounded-xl border text-[11px] font-semibold cursor-pointer ${
                        active
                          ? 'bg-amber-500/25 border-amber-400/65 text-amber-100'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {inst.name} ({inst.operatingTempK} K)
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="jwst-autophase-btn"
                  onClick={() => {
                    playClick();
                    store.alignAllSegments();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-100 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{isVi ? 'Đồng pha chuẩn' : 'Co-Phase (0 nm)'}</span>
                </button>
                <button
                  type="button"
                  data-testid="jwst-perturb-btn"
                  onClick={() => {
                    playClick();
                    store.setSegmentPistonNm(0, 500);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-100 text-[10px] font-semibold cursor-pointer"
                >
                  {isVi ? 'Lệch gương S1 500 nm' : 'Perturb S1 500 nm'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2 font-mono text-[11px]">
              <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
                <div className="text-[9px] text-slate-400">
                  {isVi ? 'TỈ SỐ STREHL (TMA)' : 'TMA STREHL RATIO'}
                </div>
                <div
                  className={`font-bold ${
                    jwst.strehlRatio >= 0.9
                      ? 'text-emerald-300'
                      : jwst.strehlRatio < 0.45
                      ? 'text-rose-300'
                      : 'text-amber-300'
                  }`}
                >
                  S = <span data-testid="jwst-strehl-readout">{jwst.strehlRatio.toFixed(3)}</span> · RMS{' '}
                  {jwst.rmsWavefrontErrorNm.toFixed(0)} nm
                </div>
              </div>

              <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
                <div className="text-[9px] text-slate-400">
                  {isVi ? 'GRADIENT TẤM CHẮN KAPTON' : '5-LAYER KAPTON THERMAL'}
                </div>
                <div
                  data-testid="jwst-kapton-thermal-readout"
                  className="font-bold text-amber-200 truncate"
                >
                  {jwst.thermal.sunsideTempK} K → {jwst.thermal.coldsideMidTempK} K →{' '}
                  {jwst.thermal.miriCryocoolerTempK} K (MIRI)
                </div>
              </div>

              <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
                <div className="text-[9px] text-slate-400">
                  {isVi ? 'NHIỆT ĐỘ KÊNH ĐANG CHỌN' : 'ACTIVE DETECTOR'}
                </div>
                <div className="font-bold text-sky-300 truncate">
                  {jwst.instrument.name} · {jwst.thermal.activeInstrumentTempK} K ·{' '}
                  {jwst.instrument.bandUm[0]}–{jwst.instrument.bandUm[1]} µm
                </div>
              </div>
            </div>

            {/* 6-DOF Co-Phasing Sliders (Piston, Tip/Tilt, Clocking, Radial) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <div>
                <div className="flex justify-between text-[10px] font-mono text-slate-300 mb-1">
                  <span>{isVi ? 'PISTON (NM)' : 'PISTON (NM)'}</span>
                  <span className="text-amber-300 font-bold">{store.collectivePistonNm} nm</span>
                </div>
                <input
                  type="range"
                  data-testid="jwst-align-piston-slider"
                  min={0}
                  max={750}
                  step={5}
                  value={store.collectivePistonNm}
                  onChange={(e) => store.setCollectivePistonNm(parseFloat(e.target.value))}
                  aria-label={isVi ? 'Chỉnh Piston gương JWST' : 'JWST mirror piston alignment'}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-mono text-slate-300 mb-1">
                  <span>{isVi ? 'TIP / TILT (µRAD)' : 'TIP / TILT (µRAD)'}</span>
                  <span className="text-sky-300 font-bold">{store.collectiveTipTiltUrad} µrad</span>
                </div>
                <input
                  type="range"
                  data-testid="jwst-align-tiptilt-slider"
                  min={0}
                  max={20}
                  step={0.5}
                  value={store.collectiveTipTiltUrad}
                  onChange={(e) => store.setCollectiveTipTiltUrad(parseFloat(e.target.value))}
                  aria-label={isVi ? 'Chỉnh Tip/Tilt gương JWST' : 'JWST mirror tip-tilt alignment'}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-mono text-slate-300 mb-1">
                  <span>{isVi ? 'XOAY CLOCK (°)' : 'CLOCKING (°)'}</span>
                  <span className="text-purple-300 font-bold">{store.collectiveClockDeg.toFixed(1)}°</span>
                </div>
                <input
                  type="range"
                  data-testid="jwst-align-clock-slider"
                  min={0}
                  max={10}
                  step={0.5}
                  value={store.collectiveClockDeg}
                  onChange={(e) => store.setCollectiveClockDeg(parseFloat(e.target.value))}
                  aria-label={isVi ? 'Chỉnh góc xoay Clock gương JWST' : 'JWST mirror clocking alignment'}
                  className="w-full accent-purple-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-mono text-slate-300 mb-1">
                  <span>{isVi ? 'BÁN KÍNH (MM)' : 'RADIAL (MM)'}</span>
                  <span className="text-emerald-300 font-bold">{store.collectiveRadialMm.toFixed(1)} mm</span>
                </div>
                <input
                  type="range"
                  data-testid="jwst-align-radial-slider"
                  min={0}
                  max={6}
                  step={0.2}
                  value={store.collectiveRadialMm}
                  onChange={(e) => store.setCollectiveRadialMm(parseFloat(e.target.value))}
                  aria-label={isVi ? 'Chỉnh dịch chuyển bán kính gương JWST' : 'JWST mirror radial alignment'}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
