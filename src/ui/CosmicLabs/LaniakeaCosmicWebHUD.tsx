import React, { useEffect, useRef } from 'react';
import { Compass, Layers, Radio, Sparkles, X } from 'lucide-react';
import { AudioManager } from '@/engine/audio/AudioManager';
import { CameraManager } from '@/engine/camera/CameraManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import {
  COSMIC_STRUCTURE_CATALOG,
  EXTRAGALACTIC_TIERS,
  LANIAKEA_TIER_META,
  type ExtragalacticScaleTier,
  evaluateCmbPowerSpectrum,
  evaluateCosmologyRedshift,
  redshiftZToSlider,
  sampleCmbPowerCurve,
  sliderToRedshiftZ,
} from '@/simulation/cosmic/CosmologyLabPhysics';
import { useAppStore } from '@/stores/useAppStore';
import { useTranslation } from '@/i18n';

const FEATURED_NODE_IDS = [
  'milky_way',
  'andromeda_m31',
  'great_attractor',
  'dipole_repeller',
  'bootes_void',
  'sloan_great_wall',
  'shapley_attractor',
  'cmb_last_scattering',
] as const;

export const LaniakeaCosmicWebHUD: React.FC = () => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const activeLab = useAppStore((s) => s.activeCosmicLab);
  const scaleTier = useAppStore((s) => s.laniakeaScaleTier);
  const selectedNodeId = useAppStore((s) => s.laniakeaSelectedNodeId);
  const redshiftSlider = useAppStore((s) => s.laniakeaRedshiftSlider);
  const hubbleH0 = useAppStore((s) => s.laniakeaHubbleH0);
  const cmbMultipole = useAppStore((s) => s.laniakeaCmbMultipole);
  const showFlow = useAppStore((s) => s.laniakeaShowFlow);
  const showCmb = useAppStore((s) => s.laniakeaShowCmb);

  const setScaleTier = useAppStore((s) => s.setLaniakeaScaleTier);
  const setSelectedNodeId = useAppStore((s) => s.setLaniakeaSelectedNodeId);
  const setRedshiftSlider = useAppStore((s) => s.setLaniakeaRedshiftSlider);
  const setHubbleH0 = useAppStore((s) => s.setLaniakeaHubbleH0);
  const setCmbMultipole = useAppStore((s) => s.setLaniakeaCmbMultipole);
  const setShowFlow = useAppStore((s) => s.setLaniakeaShowFlow);
  const setShowCmb = useAppStore((s) => s.setLaniakeaShowCmb);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const redshiftZ = sliderToRedshiftZ(redshiftSlider);
  const cosmo = evaluateCosmologyRedshift(redshiftZ, hubbleH0);
  const cmbSample = evaluateCmbPowerSpectrum(cmbMultipole);

  useEffect(() => {
    if (activeLab !== 'laniakea_cosmic_web') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.fillRect(0, 0, w, h);

    const curve = sampleCmbPowerCurve(68);
    const maxPower = 6200;
    const toX = (l: number) => 12 + (Math.min(1600, Math.max(2, l)) / 1600) * (w - 24);
    const toY = (p: number) => h - 10 - Math.min(1, p / maxPower) * (h - 20);

    // Subtle horizontal grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12, h - 10);
    ctx.lineTo(w - 12, h - 10);
    ctx.moveTo(12, toY(3000));
    ctx.lineTo(w - 12, toY(3000));
    ctx.stroke();

    // Planck TT acoustic power spectrum curve
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    curve.forEach((pt, idx) => {
      const x = toX(pt.multipoleL);
      const y = toY(pt.powerMicroK2);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Active multipole vertical marker & highlight dot
    const mx = toX(cmbMultipole);
    const my = toY(cmbSample.powerMicroK2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(mx, 6);
    ctx.lineTo(mx, h - 8);
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(mx, my, 4, 0, Math.PI * 2);
    ctx.fill();
  }, [activeLab, cmbMultipole, cmbSample.powerMicroK2]);

  if (activeLab !== 'laniakea_cosmic_web') return null;

  const audio = AudioManager.getInstance();
  const selectedNode =
    COSMIC_STRUCTURE_CATALOG.find((n) => n.id === selectedNodeId) ?? COSMIC_STRUCTURE_CATALOG[5];

  const handleSelectTier = (tier: ExtragalacticScaleTier, idx: number) => {
    audio.playCosmologyResonance(idx);
    setScaleTier(tier);
    CameraManager.getInstance().setCosmicLabSubView('laniakea_cosmic_web', tier);
  };

  return (
    <aside
      data-testid="cosmic-lab-hud-laniakea"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-x-2.5 bottom-2.5 sm:inset-x-auto sm:right-4 sm:top-16 sm:bottom-6 z-40 sm:w-[378px] max-h-[52dvh] sm:max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar rounded-2xl border border-amber-400/35 bg-slate-950/92 p-3.5 sm:p-4 text-slate-100 shadow-2xl backdrop-blur-xl pointer-events-auto"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
            <Compass className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white truncate">
              {isVi ? 'Siêu Đám Laniakea, Cosmic Web & CMB' : 'Laniakea Flow, Cosmic Web & CMB'}
            </h2>
            <p className="text-[11px] font-mono text-amber-300/85 truncate">
              {isVi
                ? '10²¹–10²⁶ m · Tọa độ Đồng Chuyển Động'
                : '10²¹–10²⁶ m · Comoving Cosmology'}
            </p>
          </div>
        </div>
        <button
          type="button"
          data-testid="exit-laniakea-btn"
          onClick={() => {
            audio.playUIClick();
            ModeOrchestrator.getInstance().exitCosmicLab();
          }}
          aria-label={isVi ? 'Thoát bản đồ ngoài thiên hà' : 'Exit Extragalactic Map'}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* 4 Extragalactic Scale Tiers */}
      <div className="mt-3 grid grid-cols-2 gap-1.5">
        {EXTRAGALACTIC_TIERS.map((tier, idx) => {
          const meta = LANIAKEA_TIER_META[tier];
          const active = tier === scaleTier;
          return (
            <button
              key={tier}
              type="button"
              data-testid={`laniakea-tier-${tier}`}
              onClick={() => handleSelectTier(tier, idx)}
              className={`rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer ${
                active
                  ? 'border-amber-400/70 bg-amber-500/20 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <div className="text-[11px] font-semibold leading-tight">
                {isVi ? meta.vi : meta.en}
              </div>
              <div className="text-[10px] font-mono text-amber-300/80">{meta.scaleTag}</div>
            </button>
          );
        })}
      </div>

      {/* Cosmic Landmarks Selector */}
      <div className="mt-2.5 flex flex-wrap gap-1">
        {FEATURED_NODE_IDS.map((id) => {
          const node = COSMIC_STRUCTURE_CATALOG.find((n) => n.id === id);
          if (!node) return null;
          const active = node.id === selectedNode.id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`laniakea-node-${id}`}
              onClick={() => {
                audio.playUIClick();
                setSelectedNodeId(id);
                setRedshiftSlider(redshiftZToSlider(node.redshiftZ));
              }}
              className={`rounded-lg border px-2 py-1 text-[10px] font-medium transition cursor-pointer ${
                active
                  ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {(isVi ? node.nameVi : node.nameEn).split('(')[0].trim()}
            </button>
          );
        })}
      </div>

      {/* Selected Structure Dossier */}
      <div className="mt-2.5 rounded-xl border border-white/10 bg-slate-900/75 p-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-white">
            {isVi ? selectedNode.nameVi : selectedNode.nameEn}
          </span>
          <span className="font-mono text-[10px] text-amber-300 shrink-0">
            10^{selectedNode.massSolarLog10.toFixed(1)} M☉
          </span>
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[10px] text-cyan-300">
          <span>
            d = {selectedNode.distanceMly.toLocaleString()} Mly
          </span>
          <span>
            v_pec = {selectedNode.peculiarVelocityKms >= 0 ? `+${selectedNode.peculiarVelocityKms}` : selectedNode.peculiarVelocityKms} km/s
          </span>
          <span>z = {selectedNode.redshiftZ}</span>
        </div>
        <p className="mt-1 text-[11px] leading-snug text-slate-300">
          {isVi ? selectedNode.summaryVi : selectedNode.summaryEn}
        </p>
      </div>

      {/* Redshift z Scrubber & Hubble Tension H0 Toggle */}
      <div className="mt-3 space-y-2 text-xs">
        <div>
          <div className="mb-1 flex items-center justify-between font-mono text-[11px]">
            <span className="text-slate-300">
              {isVi ? 'Dịch chuyển đỏ (Redshift z)' : 'Cosmological Redshift z'}
            </span>
            <span className="font-bold text-amber-300">z = {cosmo.redshiftZ}</span>
          </div>
          <input
            type="range"
            data-testid="laniakea-redshift-slider"
            min={0}
            max={1}
            step={0.01}
            value={redshiftSlider}
            onChange={(e) => setRedshiftSlider(parseFloat(e.target.value))}
            aria-label={isVi ? 'Thanh dịch chuyển đỏ z' : 'Redshift z slider'}
            className="w-full accent-amber-400 cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[10px] font-mono text-slate-400">
            {isVi ? 'Độ căng Hubble H₀' : 'Hubble Tension H₀'}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              data-testid="laniakea-h0-planck"
              onClick={() => {
                audio.playUIClick();
                setHubbleH0(67.4);
              }}
              className={`rounded-lg border px-2 py-0.5 font-mono text-[10px] cursor-pointer ${
                hubbleH0 === 67.4
                  ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200 font-bold'
                  : 'border-white/10 bg-white/5 text-slate-300'
              }`}
            >
              Planck 67.4
            </button>
            <button
              type="button"
              data-testid="laniakea-h0-shoes"
              onClick={() => {
                audio.playUIClick();
                setHubbleH0(73.0);
              }}
              className={`rounded-lg border px-2 py-0.5 font-mono text-[10px] cursor-pointer ${
                hubbleH0 === 73.0
                  ? 'border-rose-400/70 bg-rose-500/20 text-rose-200 font-bold'
                  : 'border-white/10 bg-white/5 text-slate-300'
              }`}
            >
              SH0ES 73.0
            </button>
          </div>
        </div>
      </div>

      {/* Live ΛCDM Telemetry Grid */}
      <div className="mt-2.5 grid grid-cols-2 gap-1.5 font-mono text-[11px]">
        <div className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5">
          <div className="text-[9.5px] text-slate-400">
            {isVi ? 'ĐỒNG CHUYỂN ĐỘNG' : 'COMOVING DIST'}
          </div>
          <div data-testid="laniakea-comoving-dist" className="font-bold text-sky-300">
            {cosmo.comovingDistanceGly.toFixed(2)} Gly · 10^{cosmo.log10ScaleMeters.toFixed(1)} m
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5">
          <div className="text-[9.5px] text-slate-400">
            {isVi ? 'NHÌN NGƯỢC THỜI GIAN' : 'LOOKBACK TIME'}
          </div>
          <div data-testid="laniakea-lookback-time" className="font-bold text-emerald-300">
            {cosmo.lookbackTimeGyr.toFixed(2)} Gyr
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5">
          <div className="text-[9.5px] text-slate-400">
            {isVi ? 'NHIỆT ĐỘ PHÔNG T(z)' : 'RELIC TEMP T(z)'}
          </div>
          <div data-testid="laniakea-cmb-temp" className="font-bold text-amber-300">
            {cosmo.cmbTemperatureAtZK.toLocaleString()} K
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5">
          <div className="text-[9.5px] text-slate-400">
            {isVi ? 'VẬN TỐC LÙI HUBBLE' : 'RECESSION v/c'}
          </div>
          <div data-testid="laniakea-recession-c" className="font-bold text-violet-300">
            {cosmo.recessionSpeedFractionC.toFixed(2)} × c
          </div>
        </div>
      </div>

      {/* Planck CMB Acoustic Power Spectrum */}
      <div className="mt-3 rounded-xl border border-white/10 bg-black/40 p-2">
        <div className="mb-1 flex items-center justify-between text-[10px] font-mono">
          <span className="flex items-center gap-1 text-amber-300 font-semibold">
            <Radio className="h-3 w-3" />
            {isVi ? 'PHỔ ÂM THANH PLANCK CMB (D_ℓ)' : 'PLANCK CMB POWER SPECTRUM'}
          </span>
          <span className="text-sky-300">
            ℓ={cmbSample.multipoleL} · {cmbSample.powerMicroK2} µK²
          </span>
        </div>
        <canvas
          ref={canvasRef}
          data-testid="laniakea-cmb-spectrum-canvas"
          width={332}
          height={82}
          className="w-full h-[82px] rounded-lg"
        />
        <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
          <span>{isVi ? cmbSample.regimeLabelVi : cmbSample.regimeLabelEn}</span>
          <span className="font-mono">{cmbSample.angularScaleDeg}°</span>
        </div>
        <input
          type="range"
          data-testid="laniakea-multipole-slider"
          min={2}
          max={1600}
          step={2}
          value={cmbMultipole}
          onChange={(e) => setCmbMultipole(parseInt(e.target.value, 10))}
          aria-label={isVi ? 'Đa cực phổ góc CMB' : 'CMB multipole l slider'}
          className="mt-1 w-full accent-sky-400 cursor-pointer"
        />
      </div>

      {/* Layer Toggles */}
      <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
        <button
          type="button"
          data-testid="laniakea-toggle-flow"
          onClick={() => {
            audio.playUIClick();
            setShowFlow(!showFlow);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl border py-1.5 font-medium cursor-pointer ${
            showFlow
              ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
              : 'border-white/10 bg-white/5 text-slate-400'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{isVi ? 'Dòng Chảy Laniakea' : 'Laniakea Flow'}</span>
        </button>
        <button
          type="button"
          data-testid="laniakea-toggle-cmb"
          onClick={() => {
            audio.playUIClick();
            setShowCmb(!showCmb);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl border py-1.5 font-medium cursor-pointer ${
            showCmb
              ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
              : 'border-white/10 bg-white/5 text-slate-400'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>{isVi ? 'Vỏ Cầu CMB 2.7K' : 'Planck CMB Dome'}</span>
        </button>
      </div>
    </aside>
  );
};
