import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Atom, Calculator, Compass, Sparkles, Telescope, X } from 'lucide-react';
import { AudioManager } from '@/engine/audio/AudioManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { useTranslation } from '@/i18n';
import {
  ARECIBO_HEIGHT,
  ARECIBO_WIDTH,
  DEFAULT_NEXT_GEN_LAB_MODE,
  EXOTIC_EXOPLANETS_12,
  EXOPLANET_SPECTRA_CATALOG,
  INTERSTELLAR_PROPULSION_CONCEPTS,
  NEARBY_STARS_20LY,
  NEXT_GEN_CATEGORIES,
  NEXT_GEN_LAB_MODES,
  evaluateAlcubierreWarp,
  evaluateAlmaProtoplanetary,
  evaluateBiosignatureSpectrum,
  evaluateCepheidLadder,
  evaluateCircumbinaryWorlds,
  evaluateCosmicRayShower,
  evaluateDrakeEquation,
  evaluateEarthSimilarityIndex,
  evaluateEhtVlbi,
  evaluateExoSkyFromStar,
  evaluateHawkingEvaporation,
  evaluateInterstellarPropulsion,
  evaluateJwstPsf,
  evaluateMicrolensingPaczynski,
  evaluatePenroseErgosphere,
  evaluateRelativisticStarbow,
  evaluateSolarCoreFusion,
  evaluateSpaceElevatorTether,
  generateAreciboBitmap,
  generateDeepFieldGalaxies,
  getNextGenModeMeta,
  sampleJwstPsfGrid,
  type BiosignatureTargetId,
  type EhtTargetId,
  type NextGenCategoryId,
  type NextGenLabModeId,
  type PropulsionConceptId,
} from '@/simulation/cosmic/AdvancedAstrophysicsEngine';
import { useNextGenLabStore } from '@/stores/labs/useNextGenLabStore';
import { useAppStore } from '@/stores/useAppStore';

export interface NextGenAstrophysicsHUDProps {
  mode?: NextGenLabModeId;
}

export const NextGenAstrophysicsHUD: React.FC<NextGenAstrophysicsHUDProps> = ({ mode: propMode }) => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const appStoreMode = useAppStore(
    (s) => (s as unknown as { nextGenLabMode?: NextGenLabModeId }).nextGenLabMode
  );
  const setAppStoreMode = useAppStore(
    (s) => (s as unknown as { setNextGenLabMode?: (m: NextGenLabModeId) => void }).setNextGenLabMode
  );

  const localState = useNextGenLabStore();
  const activeMode: NextGenLabModeId = propMode ?? appStoreMode ?? localState.mode ?? DEFAULT_NEXT_GEN_LAB_MODE;
  const activeMeta = useMemo(() => getNextGenModeMeta(activeMode), [activeMode]);

  const [selectedCategory, setSelectedCategory] = useState<NextGenCategoryId>(activeMeta.category);
  const [esiExpanded, setEsiExpanded] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const areciboBitmap = useMemo(() => generateAreciboBitmap(), []);

  useEffect(() => {
    setSelectedCategory(activeMeta.category);
  }, [activeMeta.category]);

  const selectMode = (nextMode: NextGenLabModeId) => {
    AudioManager.getInstance().playUIClick();
    localState.setMode(nextMode);
    if (typeof setAppStoreMode === 'function') {
      setAppStoreMode(nextMode);
    }
  };

  // Precomputed live physics outputs for HUD + Canvas 2D graphs
  const psf = useMemo(
    () =>
      evaluateJwstPsf(
        localState.jwstWavelengthUm,
        localState.jwstTiltErrorNm,
        localState.jwstPistonMm
      ),
    [localState.jwstWavelengthUm, localState.jwstTiltErrorNm, localState.jwstPistonMm]
  );
  const bio = useMemo(
    () =>
      evaluateBiosignatureSpectrum(
        localState.bioTargetId,
        localState.bioCloudFraction,
        localState.bioTransits
      ),
    [localState.bioTargetId, localState.bioCloudFraction, localState.bioTransits]
  );
  const solar = useMemo(
    () => evaluateSolarCoreFusion(localState.solarCoreTempMK, localState.solarRadiusFrac),
    [localState.solarCoreTempMK, localState.solarRadiusFrac]
  );
  const eht = useMemo(
    () => evaluateEhtVlbi(localState.ehtTargetId, localState.ehtFreqGhz, localState.ehtStationCount),
    [localState.ehtTargetId, localState.ehtFreqGhz, localState.ehtStationCount]
  );
  const cosmicRay = useMemo(
    () => evaluateCosmicRayShower(localState.cosmicRayLogE, localState.cosmicRayZenithDeg),
    [localState.cosmicRayLogE, localState.cosmicRayZenithDeg]
  );
  const alma = useMemo(
    () => evaluateAlmaProtoplanetary(localState.almaPlanetMassMjup, localState.almaPlanetOrbitAu),
    [localState.almaPlanetMassMjup, localState.almaPlanetOrbitAu]
  );
  const cepheid = useMemo(
    () => evaluateCepheidLadder(localState.cepheidPeriodDays, localState.cepheidApparentMag),
    [localState.cepheidPeriodDays, localState.cepheidApparentMag]
  );
  const microlens = useMemo(
    () =>
      evaluateMicrolensingPaczynski(
        localState.microlensU0,
        localState.microlensTeDays,
        localState.microlensDayOffset
      ),
    [localState.microlensU0, localState.microlensTeDays, localState.microlensDayOffset]
  );
  const starbow = useMemo(
    () => evaluateRelativisticStarbow(localState.starbowBetaC),
    [localState.starbowBetaC]
  );
  const warp = useMemo(
    () => evaluateAlcubierreWarp(localState.warpVelocityC, localState.warpBubbleRadiusM, 12),
    [localState.warpVelocityC, localState.warpBubbleRadiusM]
  );
  const elevator = useMemo(
    () => evaluateSpaceElevatorTether(localState.elevatorSpeedKmh, localState.elevatorStrengthGpa),
    [localState.elevatorSpeedKmh, localState.elevatorStrengthGpa]
  );
  const propulsion = useMemo(
    () => evaluateInterstellarPropulsion(localState.propulsionConcept, localState.propulsionDistLy),
    [localState.propulsionConcept, localState.propulsionDistLy]
  );
  const penrose = useMemo(
    () => evaluatePenroseErgosphere(localState.kerrSpinA, localState.penroseSplitDeg),
    [localState.kerrSpinA, localState.penroseSplitDeg]
  );
  const hawking = useMemo(
    () => evaluateHawkingEvaporation(localState.hawkingLogMassKg),
    [localState.hawkingLogMassKg]
  );
  const circumbinary = useMemo(
    () =>
      evaluateCircumbinaryWorlds(
        localState.circumbinaryType,
        localState.circumbinarySepAu,
        0.32,
        localState.circumbinaryPlanetAu
      ),
    [localState.circumbinaryType, localState.circumbinarySepAu, localState.circumbinaryPlanetAu]
  );
  const exoSky = useMemo(
    () => evaluateExoSkyFromStar(localState.selectedStarId),
    [localState.selectedStarId]
  );
  const drake = useMemo(
    () =>
      evaluateDrakeEquation({
        rStar: 2.0,
        fp: 0.85,
        ne: 0.4,
        fl: localState.drakeFl,
        fi: localState.drakeFi,
        fc: localState.drakeFc,
        lYears: localState.drakeLYears,
      }),
    [localState.drakeFl, localState.drakeFi, localState.drakeFc, localState.drakeLYears]
  );
  const deepField = useMemo(
    () => generateDeepFieldGalaxies(260, localState.deepFieldMaxZ),
    [localState.deepFieldMaxZ]
  );
  const esi = useMemo(
    () =>
      evaluateEarthSimilarityIndex(
        localState.esiRadiusEarth,
        localState.esiDensityEarth,
        localState.esiEscapeVelEarth,
        localState.esiTempK
      ),
    [
      localState.esiRadiusEarth,
      localState.esiDensityEarth,
      localState.esiEscapeVelEarth,
      localState.esiTempK,
    ]
  );

  // Render inline 2D scientific <canvas> plot for the active mode
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.94)';
    ctx.fillRect(0, 0, w, h);

    if (activeMode === 'jwst_psf_optics') {
      const dim = 64;
      const grid = sampleJwstPsfGrid(dim, localState.jwstWavelengthUm, localState.jwstTiltErrorNm);
      const cellW = w / dim;
      const cellH = h / dim;
      for (let y = 0; y < dim; y++) {
        for (let x = 0; x < dim; x++) {
          const val = grid[y * dim + x];
          if (val < 0.03) continue;
          const r = Math.min(255, Math.round(val * 255));
          const g = Math.min(255, Math.round(Math.pow(val, 0.8) * 210));
          const b = Math.min(255, Math.round(val * 120 + (val > 0.7 ? 120 : 20)));
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(x * cellW, y * cellH, Math.ceil(cellW), Math.ceil(cellH));
        }
      }
    } else if (activeMode === 'exoplanet_biosignature') {
      const span = Math.max(80, bio.peakDepthPpm - bio.minDepthPpm + 120);
      const base = bio.minDepthPpm - 50;
      ctx.strokeStyle = 'rgba(148,163,184,0.18)';
      ctx.beginPath();
      ctx.moveTo(10, h - 14);
      ctx.lineTo(w - 10, h - 14);
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      bio.samples.forEach((pt, idx) => {
        const x = 10 + (idx / (bio.samples.length - 1)) * (w - 20);
        const y = h - 16 - ((pt.transitDepthPpm - base) / span) * (h - 28);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px monospace';
      ctx.fillText('0.6um', 10, h - 4);
      ctx.fillText('H2O   CH4   CO2  O3', w * 0.28, 12);
      ctx.fillText('5.3um', w - 42, h - 4);
    } else if (activeMode === 'eht_vlbi_array') {
      const cx = w * 0.5;
      const cy = h * 0.5;
      ctx.strokeStyle = 'rgba(148,163,184,0.18)';
      ctx.beginPath();
      ctx.arc(cx, cy, h * 0.42, 0, Math.PI * 2);
      ctx.moveTo(12, cy);
      ctx.lineTo(w - 12, cy);
      ctx.moveTo(cx, 8);
      ctx.lineTo(cx, h - 8);
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      for (const pt of eht.uvPoints) {
        const x = cx + (pt.uGlam / 13) * (h * 0.42);
        const y = cy - (pt.vGlam / 13) * (h * 0.42);
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText('(u,v) G-lambda', 8, 12);
    } else if (activeMode === 'microlensing_rogue') {
      const maxA = Math.max(1.5, microlens.peakMagnification * 1.05);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      microlens.curve.forEach((pt, idx) => {
        const x = 10 + (idx / (microlens.curve.length - 1)) * (w - 20);
        const y = h - 14 - ((pt.magnification - 1) / (maxA - 1)) * (h - 28);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      const normT = (microlens.dayOffset + 2.5 * microlens.einsteinTimeDays) / (5.0 * microlens.einsteinTimeDays);
      const mx = 10 + Math.max(0, Math.min(1, normT)) * (w - 20);
      const my = h - 14 - ((microlens.currentMagnification - 1) / (maxA - 1)) * (h - 28);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(mx, my, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (activeMode === 'seti_drake_arecibo') {
      // Draw crisp 23x73 Arecibo bitmap rotated horizontally or vertical centered
      const cell = Math.max(1.5, Math.min(w / ARECIBO_HEIGHT, (h - 8) / ARECIBO_WIDTH));
      const offsetX = (w - ARECIBO_HEIGHT * cell) * 0.5;
      const offsetY = (h - ARECIBO_WIDTH * cell) * 0.5;
      for (let y = 0; y < ARECIBO_HEIGHT; y++) {
        for (let x = 0; x < ARECIBO_WIDTH; x++) {
          if (!areciboBitmap[y * ARECIBO_WIDTH + x]) continue;
          ctx.fillStyle =
            y < 12 ? '#fbbf24' : y < 43 ? '#38bdf8' : y < 55 ? '#f43f5e' : y < 61 ? '#fde047' : '#a78bfa';
          ctx.fillRect(offsetX + y * cell, offsetY + x * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    } else if (activeMode === 'alma_protoplanetary') {
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      alma.dustRingProfile.forEach((sig, idx) => {
        const x = 10 + (idx / (alma.dustRingProfile.length - 1)) * (w - 20);
        const y = h - 14 - Math.min(1, sig / 1.4) * (h - 26);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px monospace';
      ctx.fillText('Sigma(r) Dust Profile (AU)', 8, 12);
    } else {
      // Generic scientific trend curve tailored per mode
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 48; i++) {
        const u = i / 47;
        let val = 0.5;
        if (activeMode === 'hawking_evaporation') {
          val = Math.pow(1 - u * 0.85, 2.2);
        } else if (activeMode === 'penrose_ergosphere') {
          val = 0.1 + 0.85 * Math.pow(u, 2.4);
        } else if (activeMode === 'relativistic_starbow') {
          val = Math.exp(-Math.pow((u - starbow.betaC) * 3.5, 2));
        } else {
          val = 0.25 + 0.55 * Math.sin(u * Math.PI * 1.5 + 0.3) * Math.sin(u * Math.PI * 1.5 + 0.3);
        }
        const x = 10 + u * (w - 20);
        const y = h - 14 - val * (h - 28);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText(`${activeMeta.featureCode} · ${activeMeta.subtitleEn.slice(0, 32)}`, 8, 12);
    }
  }, [activeMode, activeMeta, localState, bio, eht, microlens, areciboBitmap, alma, starbow.betaC]);

  const categoryModes = useMemo(
    () => NEXT_GEN_LAB_MODES.filter((m) => m.category === selectedCategory),
    [selectedCategory]
  );

  const activeStar = useMemo(
    () => NEARBY_STARS_20LY.find((s) => s.id === localState.selectedStarId) ?? NEARBY_STARS_20LY[0],
    [localState.selectedStarId]
  );
  const activeExotic = useMemo(
    () =>
      EXOTIC_EXOPLANETS_12.find((p) => p.id === localState.selectedExoticPlanetId) ??
      EXOTIC_EXOPLANETS_12[0],
    [localState.selectedExoticPlanetId]
  );

  return (
    <aside
      data-testid="next-gen-astrophysics-hud"
      aria-label={isVi ? 'Phòng thí nghiệm Vật lý Thiên văn Thế hệ mới' : 'Next-Gen Astrophysics Lab HUD'}
      className="fixed right-3 sm:right-4 top-20 z-30 w-[372px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-8.5rem)] overflow-y-auto glass-panel rounded-2xl border border-cyan-400/35 bg-slate-950/90 p-3.5 text-slate-100 shadow-2xl space-y-3 pointer-events-auto"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-cyan-200">
            <Telescope className="w-3 h-3" />
            {activeMeta.featureCode} · {isVi ? 'Thiên văn Thế hệ mới' : 'Next-Gen Astrophysics'}
          </span>
          <h2 className="mt-1 text-sm font-bold text-white leading-snug">
            {isVi ? activeMeta.titleVi : activeMeta.titleEn}
          </h2>
        </div>
        <button
          type="button"
          data-testid="exit-cosmic-lab-btn"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            ModeOrchestrator.getInstance().exitCosmicLab();
          }}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          title={isVi ? 'Thoát phòng thí nghiệm' : 'Exit Lab'}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Category Switcher */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-900/80 p-1 border border-white/10">
        {NEXT_GEN_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            data-testid={`nextgen-cat-${cat.id}`}
            onClick={() => {
              AudioManager.getInstance().playUIClick();
              setSelectedCategory(cat.id);
              const firstMode = NEXT_GEN_LAB_MODES.find((m) => m.category === cat.id);
              if (firstMode && activeMeta.category !== cat.id) {
                selectMode(firstMode.id);
              }
            }}
            className={`rounded-lg px-1.5 py-1 text-[10px] font-semibold transition ${
              selectedCategory === cat.id
                ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isVi ? cat.labelVi : cat.labelEn}
          </button>
        ))}
      </div>

      {/* Mode Switcher within Category */}
      <div className="flex flex-wrap gap-1">
        {categoryModes.map((m) => (
          <button
            key={m.id}
            type="button"
            data-testid={`nextgen-mode-${m.id}`}
            onClick={() => selectMode(m.id)}
            className={`rounded-lg border px-2 py-1 text-[10px] font-medium transition ${
              activeMode === m.id
                ? 'border-cyan-400/70 bg-cyan-500/20 text-white'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <span className="font-mono text-cyan-300 mr-1">{m.featureCode}</span>
            {isVi ? m.titleVi : m.titleEn}
          </button>
        ))}
      </div>

      {/* Inline 2D Scientific Canvas */}
      <div className="rounded-xl border border-white/10 bg-slate-950 p-1.5">
        <canvas
          ref={canvasRef}
          data-testid="nextgen-science-canvas"
          width={332}
          height={118}
          className="w-full h-[118px] rounded-lg block"
        />
      </div>

      {/* Mode-Specific Controls & Readouts */}
      <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 space-y-2 text-xs">
        {activeMode === 'jwst_psf_optics' && (
          <>
            <div className="flex justify-between">
              <span>{isVi ? 'Bước sóng quan sát' : 'Wavelength'}</span>
              <span className="font-mono text-amber-300">{psf.wavelengthUm} um</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={20.0}
              step={0.2}
              value={localState.jwstWavelengthUm}
              onChange={(e) => localState.setParam('jwstWavelengthUm', Number(e.target.value))}
              className="w-full accent-amber-400"
            />
            <div className="flex justify-between">
              <span>{isVi ? 'Sai lệch nghiêng gương' : 'Mirror Tilt Error'}</span>
              <span className="font-mono text-cyan-300">{psf.tiltErrorNm} nm</span>
            </div>
            <input
              type="range"
              min={0}
              max={320}
              step={2}
              value={localState.jwstTiltErrorNm}
              onChange={(e) => localState.setParam('jwstTiltErrorNm', Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300 pt-1">
              <span>Strehl: <strong className="text-emerald-300">{psf.strehlRatio}</strong></span>
              <span>Res: <strong className="text-cyan-300">{psf.angularResolutionArcsec}&quot;</strong></span>
            </div>
          </>
        )}

        {activeMode === 'exoplanet_biosignature' && (
          <>
            <select
              value={localState.bioTargetId}
              onChange={(e) => localState.setParam('bioTargetId', e.target.value as BiosignatureTargetId)}
              className="w-full rounded-lg bg-slate-900 border border-white/15 px-2 py-1 text-xs text-white"
            >
              {EXOPLANET_SPECTRA_CATALOG.map((p) => (
                <option key={p.id} value={p.id}>
                  {isVi ? p.nameVi : p.nameEn}
                </option>
              ))}
            </select>
            <div className="flex justify-between">
              <span>{isVi ? 'Độ che phủ mây' : 'Cloud Deck Fraction'}</span>
              <span className="font-mono text-cyan-300">{Math.round(localState.bioCloudFraction * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.85}
              step={0.05}
              value={localState.bioCloudFraction}
              onChange={(e) => localState.setParam('bioCloudFraction', Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>SNR: <strong className="text-emerald-300">{bio.detectionSigma} sigma</strong></span>
              <span>Bio Score: <strong className="text-amber-300">{bio.biosignatureScore}/100</strong></span>
            </div>
          </>
        )}

        {activeMode === 'solar_core_fusion' && (
          <>
            <div className="flex justify-between">
              <span>{isVi ? 'Nhiệt độ lõi Mặt Trời' : 'Core Temperature'}</span>
              <span className="font-mono text-amber-300">{solar.coreTempMK} MK</span>
            </div>
            <input
              type="range"
              min={11}
              max={23}
              step={0.1}
              value={localState.solarCoreTempMK}
              onChange={(e) => localState.setParam('solarCoreTempMK', Number(e.target.value))}
              className="w-full accent-amber-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Neutrino: <strong className="text-cyan-300">{solar.neutrinoEscapeSec} s</strong></span>
              <span>Photon: <strong className="text-amber-300">{solar.photonRandomWalkYears.toLocaleString()} yr</strong></span>
            </div>
          </>
        )}

        {activeMode === 'eht_vlbi_array' && (
          <>
            <div className="flex gap-1.5">
              {(['m87_star', 'sgr_a_star'] as EhtTargetId[]).map((tid) => (
                <button
                  key={tid}
                  type="button"
                  onClick={() => localState.setParam('ehtTargetId', tid)}
                  className={`flex-1 rounded-lg py-1 text-[11px] font-semibold border ${
                    localState.ehtTargetId === tid
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                      : 'border-white/10 bg-slate-900 text-slate-400'
                  }`}
                >
                  {tid === 'm87_star' ? 'M87*' : 'Sgr A*'}
                </button>
              ))}
            </div>
            <div className="flex justify-between">
              <span>{isVi ? 'Số đài VLBI hoạt động' : 'Active EHT Stations'}</span>
              <span className="font-mono text-emerald-300">{eht.activeStationCount}/8</span>
            </div>
            <input
              type="range"
              min={3}
              max={8}
              step={1}
              value={localState.ehtStationCount}
              onChange={(e) => localState.setParam('ehtStationCount', Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>{isVi ? 'Độ phân giải' : 'Beam'}: <strong className="text-cyan-300">{eht.angularResolutionUas} uas</strong></span>
              <span>Ring: <strong className="text-amber-300">{eht.ringDiameterUas} uas</strong></span>
            </div>
          </>
        )}

        {activeMode === 'cosmic_ray_shower' && (
          <>
            <div className="flex justify-between">
              <span>{isVi ? 'Năng lượng sơ cấp' : 'Primary Energy'}</span>
              <span className="font-mono text-cyan-300">10^{cosmicRay.log10EnergyEv} eV</span>
            </div>
            <input
              type="range"
              min={15.5}
              max={20.5}
              step={0.2}
              value={localState.cosmicRayLogE}
              onChange={(e) => localState.setParam('cosmicRayLogE', Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>X_max: <strong className="text-amber-300">{cosmicRay.xMaxGcm2} g/cm^2</strong></span>
              <span>Cherenkov: <strong className="text-cyan-300">{cosmicRay.cherenkovAngleDeg} deg</strong></span>
            </div>
          </>
        )}

        {activeMode === 'alma_protoplanetary' && (
          <>
            <div className="flex justify-between">
              <span>{isVi ? 'Khối lượng hành tinh' : 'Protoplanet Mass'}</span>
              <span className="font-mono text-amber-300">{alma.planetMassMjup} M_Jup</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={8.0}
              step={0.2}
              value={localState.almaPlanetMassMjup}
              onChange={(e) => localState.setParam('almaPlanetMassMjup', Number(e.target.value))}
              className="w-full accent-amber-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Hill R: <strong className="text-cyan-300">{alma.hillRadiusAu} AU</strong></span>
              <span>Gap: <strong className="text-amber-300">{alma.gapWidthAu} AU</strong></span>
            </div>
          </>
        )}

        {activeMode === 'cepheid_ladder' && (
          <>
            <div className="flex justify-between">
              <span>{isVi ? 'Chu kỳ biến quang Cepheid' : 'Cepheid Period'}</span>
              <span className="font-mono text-amber-300">{cepheid.periodDays} d</span>
            </div>
            <input
              type="range"
              min={3}
              max={85}
              step={1}
              value={localState.cepheidPeriodDays}
              onChange={(e) => localState.setParam('cepheidPeriodDays', Number(e.target.value))}
              className="w-full accent-amber-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>M_V: <strong className="text-cyan-300">{cepheid.absMagV}</strong></span>
              <span>D: <strong className="text-emerald-300">{cepheid.distanceMpc} Mpc</strong></span>
            </div>
          </>
        )}

        {activeMode === 'microlensing_rogue' && (
          <>
            <div className="flex justify-between">
              <span>{isVi ? 'Tham số va chạm u0' : 'Impact Parameter u0'}</span>
              <span className="font-mono text-emerald-300">{microlens.impactU0} theta_E</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={1.2}
              step={0.02}
              value={localState.microlensU0}
              onChange={(e) => localState.setParam('microlensU0', Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
            <div className="flex justify-between">
              <span>{isVi ? 'Thời điểm dịch chuyển' : 'Epoch Offset'}</span>
              <span className="font-mono text-cyan-300">{microlens.dayOffset} d</span>
            </div>
            <input
              type="range"
              min={-5}
              max={5}
              step={0.1}
              value={localState.microlensDayOffset}
              onChange={(e) => localState.setParam('microlensDayOffset', Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>A(t): <strong className="text-amber-300">{microlens.currentMagnification}x</strong></span>
              <span>Peak: <strong className="text-emerald-300">{microlens.peakMagnification}x</strong></span>
            </div>
          </>
        )}

        {activeMode === 'relativistic_starbow' && (
          <>
            <div className="flex justify-between">
              <span>{isVi ? 'Vận tốc tàu (beta = v/c)' : 'Relativistic Speed (v/c)'}</span>
              <span className="font-mono text-cyan-300">{starbow.betaC} c</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={0.9995}
              step={0.005}
              value={localState.starbowBetaC}
              onChange={(e) => localState.setParam('starbowBetaC', Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Gamma: <strong className="text-amber-300">{starbow.gamma}</strong></span>
              <span>Doppler+: <strong className="text-cyan-300">{starbow.forwardDoppler}x</strong></span>
              <span>Apex: <strong className="text-emerald-300">{starbow.aberratedApexHalfAngleDeg} deg</strong></span>
            </div>
          </>
        )}

        {activeMode === 'alcubierre_warp' && (
          <>
            <div className="flex justify-between">
              <span>{isVi ? 'Hệ số cong Alcubierre' : 'Effective Warp Factor'}</span>
              <span className="font-mono text-violet-300">{warp.warpVelocityC} c</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={20}
              step={0.5}
              value={localState.warpVelocityC}
              onChange={(e) => localState.setParam('warpVelocityC', Number(e.target.value))}
              className="w-full accent-violet-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>York |theta|: <strong className="text-cyan-300">{warp.peakYorkExpansion}</strong></span>
              <span>Proxima: <strong className="text-emerald-300">{warp.proximaVoyageDays} d</strong></span>
            </div>
          </>
        )}

        {activeMode === 'space_elevator_tether' && (
          <>
            <div className="flex justify-between">
              <span>{isVi ? 'Tốc độ cabin leo' : 'Climber Speed'}</span>
              <span className="font-mono text-cyan-300">{elevator.climberSpeedKmh} km/h</span>
            </div>
            <input
              type="range"
              min={80}
              max={1000}
              step={20}
              value={localState.elevatorSpeedKmh}
              onChange={(e) => localState.setParam('elevatorSpeedKmh', Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>GEO: <strong className="text-emerald-300">35,786 km</strong></span>
              <span>Coriolis: <strong className="text-amber-300">{elevator.lateralDeflectionDeg} deg</strong></span>
            </div>
          </>
        )}

        {activeMode === 'interstellar_propulsion' && (
          <>
            <select
              value={localState.propulsionConcept}
              onChange={(e) => localState.setParam('propulsionConcept', e.target.value as PropulsionConceptId)}
              className="w-full rounded-lg bg-slate-900 border border-white/15 px-2 py-1 text-xs text-white"
            >
              {INTERSTELLAR_PROPULSION_CONCEPTS.map((c) => (
                <option key={c.id} value={c.id}>
                  {isVi ? c.nameVi : c.nameEn}
                </option>
              ))}
            </select>
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>{isVi ? 'Giờ Trái Đất' : 'Earth Time'}: <strong className="text-cyan-300">{propulsion.earthTravelYears} yr</strong></span>
              <span>{isVi ? 'Giờ Tàu' : 'Ship Time'}: <strong className="text-emerald-300">{propulsion.shipProperYears} yr</strong></span>
            </div>
          </>
        )}

        {activeMode === 'penrose_ergosphere' && (
          <>
            <div className="flex justify-between">
              <span>{isVi ? 'Độ xoáy Kerr (a/M)' : 'Kerr Spin (a/M)'}</span>
              <span className="font-mono text-violet-300">{penrose.spinA}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={0.998}
              step={0.01}
              value={localState.kerrSpinA}
              onChange={(e) => localState.setParam('kerrSpinA', Number(e.target.value))}
              className="w-full accent-violet-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>r+: <strong className="text-cyan-300">{penrose.eventHorizonRg} Rg</strong></span>
              <span>Max Eff: <strong className="text-emerald-300">{penrose.maxExtractionEfficiencyPct}%</strong></span>
            </div>
          </>
        )}

        {activeMode === 'hawking_evaporation' && (
          <>
            <div className="flex justify-between">
              <span>{isVi ? 'Khối lượng lỗ đen (log10 kg)' : 'Mass (log10 kg)'}</span>
              <span className="font-mono text-amber-300">10^{hawking.massLog10Kg} kg</span>
            </div>
            <input
              type="range"
              min={5.0}
              max={24.0}
              step={0.2}
              value={localState.hawkingLogMassKg}
              onChange={(e) => localState.setParam('hawkingLogMassKg', Number(e.target.value))}
              className="w-full accent-amber-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>T_H: <strong className="text-cyan-300">{hawking.temperatureK.toExponential(2)} K</strong></span>
              <span>Stage: <strong className="text-rose-300">{hawking.stage}</strong></span>
            </div>
          </>
        )}

        {activeMode === 'circumbinary_worlds' && (
          <>
            <div className="flex gap-1.5">
              {(['p_type', 's_type'] as const).map((ot) => (
                <button
                  key={ot}
                  type="button"
                  onClick={() => localState.setParam('circumbinaryType', ot)}
                  className={`flex-1 rounded-lg py-1 text-[11px] font-semibold border ${
                    localState.circumbinaryType === ot
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/10 bg-slate-900 text-slate-400'
                  }`}
                >
                  {ot === 'p_type' ? 'P-Type (Tatooine)' : 'S-Type (Alpha Cen)'}
                </button>
              ))}
            </div>
            <div className="flex justify-between">
              <span>{isVi ? 'Quỹ đạo hành tinh' : 'Planet Orbit'}</span>
              <span className="font-mono text-cyan-300">{circumbinary.planetOrbitAu} AU</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={4.5}
              step={0.05}
              value={localState.circumbinaryPlanetAu}
              onChange={(e) => localState.setParam('circumbinaryPlanetAu', Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>a_crit: <strong className="text-amber-300">{circumbinary.criticalRadiusAu} AU</strong></span>
              <span>
                {circumbinary.dynamicallyStable
                  ? isVi ? 'Ổn định' : 'Stable'
                  : isVi ? 'Bị hất văng' : 'Ejected'}
              </span>
            </div>
          </>
        )}

        {(activeMode === 'nearby_stars_20ly' || activeMode === 'exo_sky_planetarium') && (
          <>
            <select
              data-testid="nextgen-star-select"
              value={localState.selectedStarId}
              onChange={(e) => localState.setParam('selectedStarId', e.target.value)}
              className="w-full rounded-lg bg-slate-900 border border-white/15 px-2 py-1 text-xs text-white"
            >
              {NEARBY_STARS_20LY.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.distLy} ly · {s.spectral})
                </option>
              ))}
            </select>
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Sol Mag: <strong className="text-amber-300">{exoSky.solApparentMag} mV</strong></span>
              <span>{isVi ? 'Khoảng cách' : 'Dist'}: <strong className="text-cyan-300">{activeStar.distLy} ly</strong></span>
            </div>
          </>
        )}

        {activeMode === 'exotic_exoplanets_12' && (
          <>
            <select
              data-testid="nextgen-exoplanet-select"
              value={localState.selectedExoticPlanetId}
              onChange={(e) => localState.loadEsiFromExoplanet(e.target.value)}
              className="w-full rounded-lg bg-slate-900 border border-white/15 px-2 py-1 text-xs text-white"
            >
              {EXOTIC_EXOPLANETS_12.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.distLy} ly)
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {isVi ? activeExotic.taglineVi : activeExotic.taglineEn}
            </p>
          </>
        )}

        {activeMode === 'seti_drake_arecibo' && (
          <>
            <div className="flex justify-between">
              <span>{isVi ? 'Tuổi thọ văn minh L' : 'Civilization Lifetime L'}</span>
              <span className="font-mono text-emerald-300">{localState.drakeLYears.toLocaleString()} yr</span>
            </div>
            <input
              type="range"
              min={100}
              max={100000}
              step={100}
              value={localState.drakeLYears}
              onChange={(e) => localState.setParam('drakeLYears', Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Drake N: <strong className="text-amber-300">{drake.nCivilizations}</strong></span>
              <span>Mean Sep: <strong className="text-cyan-300">{drake.meanSeparationLy.toLocaleString()} ly</strong></span>
            </div>
          </>
        )}

        {activeMode === 'deep_field_3d' && (
          <>
            <div className="flex justify-between">
              <span>{isVi ? 'Giới hạn Dịch chuyển đỏ z_max' : 'Max Redshift Horizon z'}</span>
              <span className="font-mono text-rose-300">z = {deepField.maxRedshiftZ}</span>
            </div>
            <input
              type="range"
              min={2.0}
              max={14.3}
              step={0.3}
              value={localState.deepFieldMaxZ}
              onChange={(e) => localState.setParam('deepFieldMaxZ', Number(e.target.value))}
              className="w-full accent-rose-400"
            />
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>{isVi ? 'Nhìn ngược' : 'Lookback'}: <strong className="text-amber-300">{deepField.oldestLookbackGyr} Gyr</strong></span>
              <span>{isVi ? 'Thiên hà z>8' : 'z>8 Galaxies'}: <strong className="text-rose-300">{deepField.highZCount}</strong></span>
            </div>
          </>
        )}
      </div>

      {/* F68: Interactive Earth Similarity Index (ESI) Habitability Calculator */}
      <div className="rounded-xl border border-emerald-400/25 bg-emerald-950/25 p-2.5 space-y-2">
        <button
          type="button"
          data-testid="nextgen-esi-toggle"
          onClick={() => {
            AudioManager.getInstance().playUIClick();
            setEsiExpanded((v) => !v);
          }}
          className="w-full flex items-center justify-between text-xs font-semibold text-emerald-200"
        >
          <span className="inline-flex items-center gap-1.5">
            <Calculator className="w-3.5 h-3.5 text-emerald-400" />
            F68 · {isVi ? 'Máy tính Chỉ số Tương đồng Trái Đất (ESI)' : 'Earth Similarity Index (ESI)'}
          </span>
          <span data-testid="nextgen-esi-score" className="font-mono font-bold text-white">
            {esi.esiGlobal.toFixed(3)} ({isVi ? esi.tierVi : esi.tierEn})
          </span>
        </button>

        {esiExpanded && (
          <div className="space-y-1.5 pt-1 text-[11px] text-slate-300">
            <div className="flex justify-between">
              <span>{isVi ? 'Bán kính (R_Earth)' : 'Radius (R_Earth)'}: {localState.esiRadiusEarth}</span>
              <span>{isVi ? 'Nhiệt độ (K)' : 'Surface T (K)'}: {localState.esiTempK} K</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={4.0}
              step={0.05}
              value={localState.esiRadiusEarth}
              onChange={(e) => localState.setParam('esiRadiusEarth', Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
            <input
              type="range"
              min={100}
              max={600}
              step={5}
              value={localState.esiTempK}
              onChange={(e) => localState.setParam('esiTempK', Number(e.target.value))}
              className="w-full accent-amber-400"
            />
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>ESI_int: {esi.esiInterior}</span>
              <span>ESI_surf: {esi.esiSurface}</span>
              <span className="inline-flex items-center gap-0.5 text-emerald-300">
                <Atom className="w-3 h-3" />{' '}
                {isVi
                  ? esi.esiGlobal >= 0.8
                    ? 'Khả sinh'
                    : 'Không giống Trái Đất'
                  : esi.esiGlobal >= 0.8
                  ? 'Habitable'
                  : 'Non-Earth'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Scientific Context Note */}
      <p className="text-[11px] leading-relaxed text-slate-300 flex items-start gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0 mt-0.5" />
        <span>{isVi ? activeMeta.summaryVi : activeMeta.summaryEn}</span>
      </p>
      <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
        <span className="inline-flex items-center gap-1">
          <Compass className="w-3 h-3" /> 20 Modes · F49–F70
        </span>
        <span>Offline Zero-API</span>
      </div>
    </aside>
  );
};
