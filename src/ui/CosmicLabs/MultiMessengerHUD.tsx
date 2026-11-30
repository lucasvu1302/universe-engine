import React, { useEffect, useMemo, useRef } from 'react';
import { Activity, AlertTriangle, Radio, Sparkles, Waves, X } from 'lucide-react';
import { AudioManager } from '@/engine/audio/AudioManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useTranslation } from '@/i18n';
import {
  GW_DETECTORS,
  GW_EVENT_PRESETS,
  ICECUBE_DOMS_PER_STRING,
  ICECUBE_PRESETS,
  ICECUBE_STRING_COUNT,
  ICECUBE_TOTAL_DOMS,
  MULTI_MESSENGER_EHT_STATIONS,
  evaluateGwTriangulation,
  evaluateIceCubeEvent,
  evaluateMultiMessengerEht,
  normalizeMultiMessengerSubMode,
  type MultiMessengerEhtTargetId,
  type MultiMessengerModeInput,
  type MultiMessengerSubMode,
} from '@/simulation/cosmic/MultiMessengerPhysics';
import { useMultiMessengerStore } from '@/stores/labs/useMultiMessengerStore';
import { useAppStore } from '@/stores/useAppStore';

export interface MultiMessengerHUDProps {
  subMode?: MultiMessengerModeInput;
  onSelectSubMode?: (mode: MultiMessengerSubMode) => void;
  onExit?: () => void;
  isVi?: boolean;
}

const EHT_TARGETS: MultiMessengerEhtTargetId[] = ['M87*', 'Sgr A*'];

export const MultiMessengerHUD: React.FC<MultiMessengerHUDProps> = ({
  subMode: propSubMode,
  onSelectSubMode,
  onExit,
  isVi: isViProp,
}) => {
  const { language } = useTranslation();
  const isVi = isViProp ?? language === 'vi';

  const appStoreMode = useAppStore(
    (s) => (s as unknown as { multiMessengerMode?: MultiMessengerModeInput }).multiMessengerMode
  );
  const setAppStoreMode = useAppStore(
    (s) =>
      (s as unknown as { setMultiMessengerMode?: (m: MultiMessengerModeInput) => void })
        .setMultiMessengerMode
  );

  const store = useMultiMessengerStore();
  const activeSubMode = normalizeMultiMessengerSubMode(
    propSubMode ?? appStoreMode ?? store.subMode
  );

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const ehtResult = useMemo(
    () =>
      evaluateMultiMessengerEht({
        targetId: store.ehtTarget,
        activeStations: store.activeStations,
        trackHours: store.ehtTrackHours,
        useClean: store.ehtUseClean,
      }),
    [store.ehtTarget, store.activeStations, store.ehtTrackHours, store.ehtUseClean]
  );

  const gwResult = useMemo(
    () => evaluateGwTriangulation(store.gwDetectors, store.gwEvent),
    [store.gwDetectors, store.gwEvent]
  );

  const iceCubeResult = useMemo(
    () =>
      evaluateIceCubeEvent(
        store.iceCubePreset,
        store.iceCubeEnergyTev,
        store.iceCubeZenithDeg
      ),
    [store.iceCubePreset, store.iceCubeEnergyTev, store.iceCubeZenithDeg]
  );

  // Render 64x64 CLEAN/dirty map + EVPA linear-polarization ticks on canvas
  useEffect(() => {
    if (activeSubMode !== 'eht_vlbi') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = ehtResult.gridSize;
    ctx.clearRect(0, 0, size, size);

    if (!ehtResult.hasValidInterferometry) {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(8, 8);
      ctx.lineTo(size - 8, size - 8);
      ctx.moveTo(size - 8, 8);
      ctx.lineTo(8, size - 8);
      ctx.stroke();
      return;
    }

    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    const pixels = ehtResult.useClean ? ehtResult.cleanImage : ehtResult.dirtyImage;

    for (let i = 0; i < pixels.length; i++) {
      const v = Math.max(0, Math.min(1, pixels[i]));
      // AFMH / EHT amber-gold colormap
      const r = Math.round(Math.min(255, Math.pow(v, 0.68) * 255));
      const g = Math.round(Math.min(255, Math.pow(v, 1.35) * 215));
      const b = Math.round(Math.min(255, Math.pow(v, 2.4) * 110 + 12));
      data[i * 4 + 0] = r;
      data[i * 4 + 1] = g;
      data[i * 4 + 2] = b;
      data[i * 4 + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);

    // Overlay EVPA linear polarization ticks
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
    ctx.lineWidth = 0.8;
    for (const tick of ehtResult.evpaTicks) {
      const halfLen = 1.6 + tick.polFrac * 4.5;
      const dx = Math.cos(tick.angleRad) * halfLen;
      const dy = Math.sin(tick.angleRad) * halfLen;
      ctx.beginPath();
      ctx.moveTo(tick.col - dx, tick.row - dy);
      ctx.lineTo(tick.col + dx, tick.row + dy);
      ctx.stroke();
    }
  }, [activeSubMode, ehtResult]);

  const handleSelectTab = (mode: MultiMessengerSubMode) => {
    AudioManager.getInstance().playUIClick();
    store.setSubMode(mode);
    onSelectSubMode?.(mode);
    if (typeof setAppStoreMode === 'function') {
      setAppStoreMode(mode === 'eht_vlbi' ? 'eht_vlbi_synthesis' : mode);
    }
  };

  const handleExit = () => {
    AudioManager.getInstance().playUIClick();
    if (onExit) {
      onExit();
    } else {
      ModeOrchestrator.getInstance().exitCosmicLab();
    }
  };

  return (
    <aside
      data-testid="multimessenger-hud"
      aria-label={isVi ? 'Phòng thí nghiệm Đa Sứ Giả Vũ Trụ' : 'Multi-Messenger Astrophysics HUD'}
      className="fixed inset-x-2.5 bottom-2.5 sm:inset-x-auto sm:right-4 sm:top-20 sm:bottom-auto z-30 sm:w-[388px] max-h-[44dvh] sm:max-h-[calc(100dvh-7.5rem)] overflow-y-auto overscroll-contain touch-pan-y glass-panel rounded-2xl border border-cyan-400/35 bg-slate-950/90 p-3.5 text-slate-100 shadow-2xl space-y-3 pointer-events-auto vip-scrollbar"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-cyan-200">
            <Radio className="w-3 h-3 shrink-0" />
            <span>{isVi ? 'ĐA SỨ GIẢ VŨ TRỤ' : 'MULTI-MESSENGER LAB'}</span>
          </span>
          <h2 className="mt-1 text-sm font-bold text-white leading-snug truncate">
            {activeSubMode === 'eht_vlbi'
              ? isVi
                ? 'Giao thoa kế EHT VLBI (9 Đĩa)'
                : 'EHT VLBI Aperture Synthesis (9 Dishes)'
              : activeSubMode === 'gw_sky_triangulation'
                ? isVi
                  ? 'Định vị Sóng Hấp Dẫn GW'
                  : 'GW Sky Triangulation Network'
                : isVi
                  ? 'Đài Neutrino IceCube (5.160 DOM)'
                  : 'IceCube Neutrino Array (5,160 DOMs)'}
          </h2>
        </div>
        <button
          type="button"
          data-testid="multimessenger-exit-btn"
          onClick={handleExit}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition cursor-pointer shrink-0"
          title={isVi ? 'Thoát phòng thí nghiệm' : 'Exit Lab'}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 3 Sub-Mode Tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-900/80 p-1 border border-white/10">
        <button
          type="button"
          data-testid="mm-tab-eht"
          onClick={() => handleSelectTab('eht_vlbi')}
          className={`rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition cursor-pointer ${
            activeSubMode === 'eht_vlbi'
              ? 'bg-amber-500/25 text-amber-200 border border-amber-400/45'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          EHT VLBI
        </button>
        <button
          type="button"
          data-testid="mm-tab-gw"
          onClick={() => handleSelectTab('gw_sky_triangulation')}
          className={`rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition cursor-pointer ${
            activeSubMode === 'gw_sky_triangulation'
              ? 'bg-purple-500/25 text-purple-200 border border-purple-400/45'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          {isVi ? 'Định vị GW' : 'GW Sky'}
        </button>
        <button
          type="button"
          data-testid="mm-tab-icecube"
          onClick={() => handleSelectTab('icecube_neutrino')}
          className={`rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition cursor-pointer ${
            activeSubMode === 'icecube_neutrino'
              ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/45'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          IceCube
        </button>
      </div>

      {/* Sub-mode 1: EHT VLBI */}
      {activeSubMode === 'eht_vlbi' && (
        <div className="space-y-2.5 text-xs">
          {/* Target & CLEAN Toggle */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1">
              {EHT_TARGETS.map((tgt) => (
                <button
                  key={tgt}
                  type="button"
                  data-testid={`eht-target-${tgt === 'M87*' ? 'm87' : 'sgra'}`}
                  onClick={() => {
                    AudioManager.getInstance().playUIClick();
                    store.setEhtTarget(tgt);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    store.ehtTarget === tgt
                      ? 'bg-amber-500/25 border-amber-400/50 text-amber-100'
                      : 'bg-slate-900/70 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {tgt}
                </button>
              ))}
            </div>
            <button
              type="button"
              data-testid="eht-clean-toggle"
              onClick={() => {
                AudioManager.getInstance().playUIClick();
                store.setEhtUseClean(!store.ehtUseClean);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer ${
                store.ehtUseClean
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-slate-900/70 border-white/10 text-slate-300'
              }`}
            >
              {store.ehtUseClean ? 'CLEAN ON' : 'DIRTY'}
            </button>
          </div>

          {/* Earth-rotation Hour-Angle Track */}
          <label className="block space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>{isVi ? 'Quỹ đạo quay Trái Đất' : 'Earth-Rotation Track'}</span>
              <span className="font-mono text-amber-300">{store.ehtTrackHours.toFixed(1)} h</span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={0.5}
              value={store.ehtTrackHours}
              onChange={(e) => store.setEhtTrackHours(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>

          {/* 9 Station Toggles */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-slate-300">
                {isVi ? '9 Đài VLBI Milimet' : '9 Millimeter VLBI Stations'}
              </span>
              <div className="flex gap-1.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => store.setAllEhtStations(true)}
                  className="text-cyan-300 hover:underline cursor-pointer"
                >
                  {isVi ? 'Bật hết' : 'All 9'}
                </button>
                <span className="text-slate-600">/</span>
                <button
                  type="button"
                  onClick={() => store.setAllEhtStations(false)}
                  className="text-slate-400 hover:underline cursor-pointer"
                >
                  {isVi ? 'Tắt hết' : 'Clear'}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {MULTI_MESSENGER_EHT_STATIONS.map((st) => {
                const active = store.activeStations.includes(st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    data-testid={`eht-station-${st.id}`}
                    onClick={() => {
                      AudioManager.getInstance().playUIClick();
                      store.toggleEhtStation(st.id);
                    }}
                    title={`${st.name} (${st.location}, SEFD ${st.sefdJy} Jy)`}
                    className={`px-2 py-1 rounded-lg border text-[10px] font-mono text-left transition cursor-pointer ${
                      active
                        ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-100'
                        : 'bg-slate-900/60 border-white/10 text-slate-500 line-through'
                    }`}
                  >
                    <div className="font-bold">{st.id}</div>
                    <div className="text-[9px] opacity-75 truncate">{st.diameterM}m</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 64x64 CLEAN Canvas + Telemetry */}
          <div className="flex items-center gap-3 rounded-xl bg-slate-900/80 border border-white/10 p-2.5">
            <canvas
              ref={canvasRef}
              width={64}
              height={64}
              data-testid="eht-clean-canvas"
              className="w-28 h-28 rounded-lg border border-amber-400/35 bg-slate-950 shrink-0 [image-rendering:pixelated]"
            />
            <div className="min-w-0 flex-1 space-y-1 text-[11px] font-mono">
              <div data-testid="eht-baseline-count" className="text-white font-semibold">
                {isVi ? 'Đường cơ sở: ' : 'Baselines: '}
                <span className={ehtResult.hasValidInterferometry ? 'text-cyan-300' : 'text-rose-400'}>
                  {ehtResult.baselineCount}
                </span>
                <span className="text-slate-400"> ({ehtResult.activeStationCount}/9)</span>
              </div>
              <div className="text-slate-300">
                {isVi ? 'Phân giải B-N: ' : 'N-S Beam: '}
                <span className="text-amber-300">
                  {ehtResult.hasValidInterferometry ? `${ehtResult.northSouthResolutionUas} µas` : '—'}
                </span>
              </div>
              <div className="text-slate-300">
                {isVi ? 'Phân giải Đ-T: ' : 'E-W Beam: '}
                <span className="text-amber-300">
                  {ehtResult.hasValidInterferometry ? `${ehtResult.eastWestResolutionUas} µas` : '—'}
                </span>
              </div>
              <div className="text-slate-300">
                {isVi ? 'Phủ (u,v): ' : '(u,v) Cover: '}
                <span className="text-emerald-300">
                  {Math.round(ehtResult.uvCoverageScore * 100)}%
                </span>
              </div>
              <div className="text-slate-400 text-[10px]">
                EVPA: {ehtResult.evpaTicks.length} {isVi ? 'véc-tơ' : 'ticks'}
              </div>
            </div>
          </div>

          {!ehtResult.hasValidInterferometry && (
            <div
              data-testid="eht-insufficient-baseline-warning"
              className="flex items-start gap-2 rounded-xl border border-rose-500/45 bg-rose-950/50 p-2.5 text-[11px] text-rose-200"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>
                {isVi
                  ? 'Thiếu đường cơ sở giao thoa (cần ít nhất 2 trạm đĩa để tổng hợp ảnh).'
                  : ehtResult.insufficientBaselineReason}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Sub-mode 2: GW Sky Triangulation */}
      {activeSubMode === 'gw_sky_triangulation' && (
        <div className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-1">
            {GW_EVENT_PRESETS.map((ev) => (
              <button
                key={ev.id}
                type="button"
                data-testid={`gw-event-${ev.id}`}
                onClick={() => {
                  AudioManager.getInstance().playUIClick();
                  store.setGwEvent(ev.id);
                }}
                className={`px-2 py-1.5 rounded-lg border text-left text-[10px] cursor-pointer ${
                  store.gwEvent === ev.id
                    ? 'bg-purple-500/25 border-purple-400/50 text-purple-100'
                    : 'bg-slate-900/70 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <div className="font-bold">{ev.name}</div>
                <div className="text-[9px] opacity-80">{ev.distanceMpc} Mpc</div>
              </button>
            ))}
          </div>

          <div>
            <div className="text-[11px] text-slate-300 mb-1">
              {isVi ? 'Mạng Máy Dò Sóng Hấp Dẫn' : 'Gravitational-Wave Detector Network'}
            </div>
            <div className="grid grid-cols-3 gap-1">
              {GW_DETECTORS.map((det) => {
                const active = store.gwDetectors.includes(det.id);
                return (
                  <button
                    key={det.id}
                    type="button"
                    data-testid={`gw-detector-${det.id}`}
                    onClick={() => {
                      AudioManager.getInstance().playUIClick();
                      store.toggleGwDetector(det.id);
                    }}
                    className={`px-2 py-1 rounded-lg border text-[10px] font-mono cursor-pointer ${
                      active
                        ? 'bg-purple-500/20 border-purple-400/50 text-purple-100'
                        : 'bg-slate-900/60 border-white/10 text-slate-500'
                    }`}
                  >
                    {det.id}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl bg-slate-900/80 border border-white/10 p-2.5 space-y-1.5 text-[11px]">
            <div className="flex justify-between font-mono">
              <span className="text-slate-300">
                {isVi ? 'Vùng tin cậy 90%:' : '90% Sky Area:'}
              </span>
              <span data-testid="gw-sky-area" className="font-bold text-purple-300">
                {gwResult.isLocalized
                  ? `${gwResult.skyAreaDeg2} deg²`
                  : isVi
                    ? 'Chưa định vị (<2 trạm)'
                    : `Unlocalized (${gwResult.skyAreaDeg2} deg²)`}
              </span>
            </div>
            <div className="flex justify-between font-mono text-[10px] text-slate-400">
              <span>{isVi ? 'Loại sự kiện:' : 'Classification:'}</span>
              <span className="text-slate-200">
                {isVi ? gwResult.event.typeVi : gwResult.event.typeEn}
              </span>
            </div>

            {gwResult.toaPairs.length > 0 && (
              <div className="pt-1 border-t border-white/10 space-y-0.5 max-h-24 overflow-y-auto font-mono text-[10px]">
                {gwResult.toaPairs.map((pair) => (
                  <div
                    key={`${pair.detectorA}-${pair.detectorB}`}
                    className="flex justify-between text-slate-300"
                  >
                    <span>
                      {pair.detectorA} ↔ {pair.detectorB}
                    </span>
                    <span className="text-cyan-300">
                      Δt = {pair.deltaTimeMs >= 0 ? '+' : ''}
                      {pair.deltaTimeMs} ms
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {gwResult.counterpartGalaxy && (
            <div
              data-testid="gw-ngc4993-card"
              className="rounded-xl border border-amber-400/40 bg-amber-950/35 p-2.5 text-[11px] space-y-0.5"
            >
              <div className="flex items-center gap-1.5 font-semibold text-amber-200">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {isVi ? 'Đối Tác Điện Từ: ' : 'EM Counterpart: '}
                  {gwResult.counterpartGalaxy}
                </span>
              </div>
              <div className="text-slate-300 text-[10px]">
                {gwResult.counterpartType} · {gwResult.distanceMpc} Mpc ·{' '}
                {isVi ? 'Tin cậy:' : 'Match:'} {Math.round(gwResult.emMatchConfidence * 100)}%
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-mode 3: IceCube Neutrino Observatory */}
      {activeSubMode === 'icecube_neutrino' && (
        <div className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-1">
            {ICECUBE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                data-testid={`icecube-preset-${p.id}`}
                onClick={() => {
                  AudioManager.getInstance().playUIClick();
                  store.setIceCubePreset(p.id);
                }}
                className={`px-2 py-1.5 rounded-lg border text-left text-[10px] cursor-pointer ${
                  store.iceCubePreset === p.id
                    ? 'bg-cyan-500/25 border-cyan-400/50 text-cyan-100'
                    : 'bg-slate-900/70 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <div className="font-bold truncate">{p.sourceName}</div>
                <div className="text-[9px] opacity-80">
                  {p.topology === 'muon_track' ? 'Muon Track' : 'Cascade'} · {p.energyTev} TeV
                </div>
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[11px] text-slate-300">
                <span>{isVi ? 'Năng lượng Neutrino' : 'Neutrino Energy'}</span>
                <span className="font-mono text-cyan-300">
                  {iceCubeResult.reconstructedEnergyTev} TeV ({iceCubeResult.reconstructedEnergyPev} PeV)
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={3000}
                step={5}
                value={store.iceCubeEnergyTev}
                onChange={(e) => store.setIceCubeEnergyTev(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[11px] text-slate-300">
                <span>{isVi ? 'Góc thiên đỉnh' : 'Zenith Angle'}</span>
                <span className="font-mono text-cyan-300">{iceCubeResult.zenithDeg}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={180}
                step={1}
                value={store.iceCubeZenithDeg}
                onChange={(e) => store.setIceCubeZenithDeg(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </label>
          </div>

          <div className="rounded-xl bg-slate-900/80 border border-white/10 p-2.5 space-y-1 text-[11px] font-mono">
            <div data-testid="icecube-dom-count" className="flex justify-between">
              <span className="text-slate-300">{isVi ? 'Mạng cảm biến:' : 'DOM Lattice:'}</span>
              <span className="text-cyan-300 font-bold">
                {ICECUBE_TOTAL_DOMS.toLocaleString('en-US')} ({ICECUBE_STRING_COUNT}×{ICECUBE_DOMS_PER_STRING})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-300">{isVi ? 'Hình thái:' : 'Topology:'}</span>
              <span className="text-amber-300 flex items-center gap-1">
                {iceCubeResult.topology === 'muon_track' ? (
                  <Activity className="w-3 h-3" />
                ) : (
                  <Waves className="w-3 h-3" />
                )}
                {iceCubeResult.topology === 'muon_track'
                  ? isVi
                    ? 'Vệt Muon'
                    : 'Muon Track'
                  : isVi
                    ? 'Mưa Hạt Cầu'
                    : 'Spherical Cascade'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-300">{isVi ? 'DOM kích hoạt:' : 'Triggered DOMs:'}</span>
              <span className="text-emerald-300">{iceCubeResult.triggeredDomCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-300">{isVi ? 'Góc Cherenkov:' : 'Cherenkov Cone:'}</span>
              <span className="text-cyan-200">{iceCubeResult.cherenkovAngleDeg}° (n=1.32)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-300">{isVi ? 'Sai số góc:' : 'Angular Error:'}</span>
              <span className="text-slate-200">±{iceCubeResult.angularUncertaintyDeg}°</span>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
