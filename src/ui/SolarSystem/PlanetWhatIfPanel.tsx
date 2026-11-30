import React, { useMemo, useState } from 'react';
import { Flame, Waves, Eye, Zap, Shield, Disc, Volume2, RotateCcw, X } from 'lucide-react';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { useTranslation } from '@/i18n';
import {
  getDefaultPlanetSandboxOverride,
  ImpactMaterial,
  usePlanetSandboxStore,
} from '@/stores/usePlanetSandboxStore';
import { computePiGroupImpact } from '@/entities/Planet/PlanetaryImpactLayer';
import {
  computeAtmosphericSoundSpeedMs,
  PlanetaryAcousticSynth,
} from '@/engine/audio/PlanetaryAcousticSynth';

const STEFAN_BOLTZMANN = 5.670374419e-8;
const SOLAR_CONSTANT_1AU_WM2 = 1361;

export interface EquilibriumTempResult {
  equilibriumTempK: number;
  surfaceTempK: number;
  surfaceTempC: number;
  solarFluxWm2: number;
  absorbedFluxWm2: number;
  emittedFluxWm2: number;
  climateRegime: 'snowball' | 'temperate' | 'runaway_greenhouse';
}

/**
 * Pure Stefan-Boltzmann radiative equilibrium + greenhouse optical-depth model (P71).
 */
export function computeEquilibriumTempK(params: {
  orbitalDistanceAU?: number;
  albedo?: number;
  greenhouseFactor?: number;
  solarLuminosityScale?: number;
}): EquilibriumTempResult {
  const dAU = Math.max(0.05, Number.isFinite(params.orbitalDistanceAU) ? params.orbitalDistanceAU! : 1.0);
  const albedo = Math.min(0.98, Math.max(0.02, Number.isFinite(params.albedo) ? params.albedo! : 0.3));
  const greenhouse = Math.min(5.0, Math.max(0.0, Number.isFinite(params.greenhouseFactor) ? params.greenhouseFactor! : 1.0));
  const lum = Math.max(0.1, Number.isFinite(params.solarLuminosityScale) ? params.solarLuminosityScale! : 1.0);

  const solarFluxWm2 = (SOLAR_CONSTANT_1AU_WM2 * lum) / (dAU * dAU);
  const absorbedFluxWm2 = (solarFluxWm2 * (1 - albedo)) / 4;
  const equilibriumTempK = Math.pow(absorbedFluxWm2 / STEFAN_BOLTZMANN, 0.25);

  const tau = greenhouse * 0.85;
  const surfaceTempK = equilibriumTempK * Math.pow(1 + 0.75 * tau, 0.25);
  const surfaceTempC = surfaceTempK - 273.15;
  const emittedFluxWm2 = STEFAN_BOLTZMANN * Math.pow(surfaceTempK, 4);

  let climateRegime: EquilibriumTempResult['climateRegime'] = 'temperate';
  if (surfaceTempK < 255) {
    climateRegime = 'snowball';
  } else if (surfaceTempK > 373) {
    climateRegime = 'runaway_greenhouse';
  }

  return {
    equilibriumTempK: Number(equilibriumTempK.toFixed(2)),
    surfaceTempK: Number(surfaceTempK.toFixed(2)),
    surfaceTempC: Number(surfaceTempC.toFixed(2)),
    solarFluxWm2: Number(solarFluxWm2.toFixed(2)),
    absorbedFluxWm2: Number(absorbedFluxWm2.toFixed(2)),
    emittedFluxWm2: Number(emittedFluxWm2.toFixed(2)),
    climateRegime,
  };
}

export interface PlanetWhatIfPanelProps {
  bodyId: string;
  onClose?: () => void;
  compact?: boolean;
}

export const PlanetWhatIfPanel: React.FC<PlanetWhatIfPanelProps> = ({
  bodyId,
  onClose,
  compact = false,
}) => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const override = usePlanetSandboxStore((s) => s.bodies[bodyId]);
  const setBodyOverride = usePlanetSandboxStore((s) => s.setBodyOverride);
  const resetBodySandbox = usePlanetSandboxStore((s) => s.resetBodySandbox);
  const recordImpact = usePlanetSandboxStore((s) => s.recordImpact);
  const impactClickArmed = usePlanetSandboxStore((s) => s.impactClickArmed);
  const setImpactClickArmed = usePlanetSandboxStore((s) => s.setImpactClickArmed);

  const current = override ?? getDefaultPlanetSandboxOverride(bodyId);
  const body = CELESTIAL_BODIES[bodyId];
  const baseAU = Math.max(0.2, body?.orbitalDistanceAU || 1.0);

  const [impactMaterial, setImpactMaterial] = useState<ImpactMaterial>('rock');
  const [impactDiamKm, setImpactDiamKm] = useState<number>(10);
  const [impactVelKms, setImpactVelKms] = useState<number>(20);
  const [acousticNote, setAcousticNote] = useState<string>('');

  const climate = useMemo(
    () =>
      computeEquilibriumTempK({
        orbitalDistanceAU: baseAU * current.orbitalDistanceScale,
        albedo: current.albedo,
        greenhouseFactor: current.greenhouseFactor,
      }),
    [baseAU, current.orbitalDistanceScale, current.albedo, current.greenhouseFactor]
  );

  const soundSpeedMs = useMemo(() => computeAtmosphericSoundSpeedMs(bodyId), [bodyId]);
  const lastImpact = current.impacts[current.impacts.length - 1];

  const handleTestImpact = () => {
    const res = computePiGroupImpact({
      bodyId,
      material: impactMaterial,
      diameterKm: impactDiamKm,
      velocityKms: impactVelKms,
    });
    recordImpact(bodyId, {
      id: `sim-${Date.now()}`,
      latDeg: (Math.random() - 0.5) * 90,
      lonDeg: (Math.random() - 0.5) * 180,
      material: impactMaterial,
      diameterKm: impactDiamKm,
      velocityKms: impactVelKms,
      craterDiameterKm: res.craterDiameterKm,
      energyMt: res.energyMt,
      timestampMs: Date.now(),
    });
  };

  const handlePlayAcoustics = () => {
    const res = PlanetaryAcousticSynth.getInstance().playPlanetAtmosphere(bodyId);
    if (!res.played) {
      setAcousticNote(
        res.reason === 'muted'
          ? isVi
            ? 'Âm thanh đang tắt'
            : 'Audio muted'
          : res.reason === 'vacuum'
            ? isVi
              ? 'Chân không (0 m/s)'
              : 'Vacuum (0 m/s)'
            : isVi
              ? 'Web Audio không khả dụng'
              : 'Audio unavailable'
      );
    } else {
      setAcousticNote(`${res.soundSpeedMs} m/s (${res.voicePitchRatio}x)`);
    }
  };

  return (
    <div
      data-testid="planet-what-if-panel"
      className={`glass-panel-glow rounded-2xl border border-cyan-500/35 text-xs text-slate-100 space-y-3 overflow-y-auto ${
        compact ? 'p-3 max-h-[56vh]' : 'p-4 max-h-[72vh]'
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
        <div className="flex items-center gap-2 font-mono font-bold text-cyan-300 uppercase tracking-wider">
          <Flame className="w-4 h-4" />
          <span>{isVi ? 'Phòng Thí Nghiệm What-If' : 'What-If Physics Sandbox'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => resetBodySandbox(bodyId)}
            className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-mono flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{isVi ? 'Đặt lại' : 'Reset'}</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={isVi ? 'Đóng' : 'Close'}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* P71: Radiative Equilibrium & Greenhouse */}
      <div className="bg-white/5 rounded-xl p-2.5 space-y-2 border border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-amber-300 uppercase">
            {isVi ? 'Cân Bằng Nhiệt Stefan-Boltzmann' : 'Stefan-Boltzmann Climate'}
          </span>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200">
            {climate.surfaceTempK} K ({climate.surfaceTempC}°C) · {climate.climateRegime}
          </span>
        </div>

        <label className="block space-y-1">
          <div className="flex justify-between text-[11px] text-slate-300">
            <span>{isVi ? 'Khoảng cách AU (×)' : 'Orbital AU Scale'}</span>
            <span className="font-mono">{(baseAU * current.orbitalDistanceScale).toFixed(2)} AU</span>
          </div>
          <input
            type="range"
            min={0.2}
            max={5.0}
            step={0.05}
            value={current.orbitalDistanceScale}
            onChange={(e) => setBodyOverride(bodyId, { orbitalDistanceScale: Number(e.target.value) })}
            className="w-full accent-cyan-400"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="block space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Albedo</span>
              <span className="font-mono">{current.albedo.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.02}
              max={0.98}
              step={0.01}
              value={current.albedo}
              onChange={(e) => setBodyOverride(bodyId, { albedo: Number(e.target.value) })}
              className="w-full accent-sky-400"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>{isVi ? 'Nhà kính CO₂/H₂O' : 'Greenhouse Factor'}</span>
              <span className="font-mono">{current.greenhouseFactor.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={5}
              step={0.05}
              value={current.greenhouseFactor}
              onChange={(e) => setBodyOverride(bodyId, { greenhouseFactor: Number(e.target.value) })}
              className="w-full accent-rose-400"
            />
          </label>
        </div>
      </div>

      {/* P72 + P73: Sea Level + Spin / Axial Tilt / Eyeball Lock */}
      <div className="bg-white/5 rounded-xl p-2.5 space-y-2 border border-white/10">
        <label className="block space-y-1">
          <div className="flex justify-between text-[11px] text-slate-300">
            <span className="flex items-center gap-1">
              <Waves className="w-3.5 h-3.5 text-sky-400" />
              {isVi ? 'Mực Nước Đại Dương (km)' : 'Ocean Sea Level (km)'}
            </span>
            <span className="font-mono">{current.seaLevelKm.toFixed(1)} km</span>
          </div>
          <input
            type="range"
            min={-11}
            max={10}
            step={0.5}
            value={current.seaLevelKm}
            onChange={(e) => setBodyOverride(bodyId, { seaLevelKm: Number(e.target.value) })}
            className="w-full accent-sky-400"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="block space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>{isVi ? 'Tốc độ tự quay (×)' : 'Spin Rate Scale'}</span>
              <span className="font-mono">{current.rotationRateScale.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={-4}
              max={4}
              step={0.1}
              value={current.rotationRateScale}
              onChange={(e) => setBodyOverride(bodyId, { rotationRateScale: Number(e.target.value) })}
              className="w-full accent-emerald-400"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>{isVi ? 'Độ nghiêng trục' : 'Axial Tilt'}</span>
              <span className="font-mono">{current.axialTiltDeg.toFixed(1)}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={180}
              step={0.5}
              value={current.axialTiltDeg}
              onChange={(e) => setBodyOverride(bodyId, { axialTiltDeg: Number(e.target.value) })}
              className="w-full accent-purple-400"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() =>
              setBodyOverride(bodyId, {
                eyeballSpinLocked: !current.eyeballSpinLocked,
                rotationRateScale: !current.eyeballSpinLocked ? 0.05 : 1.0,
              })
            }
            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono flex items-center gap-1 cursor-pointer ${
              current.eyeballSpinLocked
                ? 'bg-indigo-500 text-white'
                : 'bg-white/10 text-slate-300 hover:bg-white/20'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{isVi ? 'Khóa Thủy Triều (Eyeball)' : 'Eyeball Spin Lock (1:1)'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setBodyOverride(bodyId, { magnetosphereShield: !current.magnetosphereShield })
            }
            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono flex items-center gap-1 cursor-pointer ${
              current.magnetosphereShield
                ? 'bg-emerald-600 text-white'
                : 'bg-white/10 text-slate-300 hover:bg-white/20'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{isVi ? 'Lá Chắn Từ Quyển L1' : 'L1 Magnetosphere Shield'}</span>
          </button>
        </div>
      </div>

      {/* P74: Pi-Group Impactor */}
      <div className="bg-white/5 rounded-xl p-2.5 space-y-2 border border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-orange-300 uppercase flex items-center gap-1">
            <Zap className="w-3.5 h-3.5" />
            {isVi ? 'Bắn Thiên Thạch (Pi-Group)' : 'Pi-Group Asteroid Impact'}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="whatif-arm-click-impact"
              onClick={() => setImpactClickArmed(!impactClickArmed)}
              className={`px-2 py-1 rounded-lg font-mono text-[11px] cursor-pointer ${
                impactClickArmed
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              {impactClickArmed
                ? isVi
                  ? 'Nhấp Mặt Cầu: BẬT'
                  : 'Click-to-Impact: ON'
                : isVi
                  ? 'Nhấp Mặt Cầu: TẮT'
                  : 'Click-to-Impact: OFF'}
            </button>
            <button
              type="button"
              onClick={handleTestImpact}
              className="px-2.5 py-1 rounded-lg bg-orange-500/80 hover:bg-orange-500 text-white font-mono text-[11px] cursor-pointer"
            >
              {isVi ? 'Kích Va Chạm' : 'Launch Impactor'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-[11px]">
          <select
            value={impactMaterial}
            onChange={(e) => setImpactMaterial(e.target.value as ImpactMaterial)}
            className="bg-slate-900/90 border border-white/20 rounded-lg px-2 py-1 text-white"
          >
            <option value="ice">{isVi ? 'Băng' : 'Ice'}</option>
            <option value="rock">{isVi ? 'Đá' : 'Rock'}</option>
            <option value="iron">{isVi ? 'Sắt' : 'Iron'}</option>
          </select>
          <input
            type="number"
            min={0.02}
            max={50}
            step={0.5}
            value={impactDiamKm}
            onChange={(e) => setImpactDiamKm(Math.max(0.02, Number(e.target.value) || 1))}
            className="bg-slate-900/90 border border-white/20 rounded-lg px-2 py-1 text-white font-mono"
            aria-label="Impactor diameter km"
          />
          <input
            type="number"
            min={11}
            max={72}
            step={1}
            value={impactVelKms}
            onChange={(e) => setImpactVelKms(Math.max(11, Number(e.target.value) || 20))}
            className="bg-slate-900/90 border border-white/20 rounded-lg px-2 py-1 text-white font-mono"
            aria-label="Impactor velocity km/s"
          />
        </div>

        {lastImpact && (
          <div className="text-[11px] font-mono text-orange-200">
            {isVi ? 'Hố gần nhất:' : 'Latest crater:'} {lastImpact.craterDiameterKm} km ·{' '}
            {lastImpact.energyMt.toLocaleString()} Mt
          </div>
        )}
      </div>

      {/* P76 + P77: Roche Limit & Acoustics */}
      <div className="bg-white/5 rounded-xl p-2.5 space-y-2 border border-white/10">
        <label className="block space-y-1">
          <div className="flex justify-between text-[11px] text-slate-300">
            <span className="flex items-center gap-1">
              <Disc className="w-3.5 h-3.5 text-indigo-300" />
              {isVi ? 'Quỹ Đạo Vệ Tinh / Giới Hạn Roche' : 'Moon Orbit / Roche Limit'}
            </span>
            <span className="font-mono">
              {current.rocheMoonScale.toFixed(2)}×{' '}
              {current.rocheDisintegrated ? (isVi ? '(VỠ THÀNH VÀNH)' : '(RING FORMED)') : ''}
            </span>
          </div>
          <input
            type="range"
            min={0.4}
            max={2.0}
            step={0.02}
            value={current.rocheMoonScale}
            onChange={(e) => setBodyOverride(bodyId, { rocheMoonScale: Number(e.target.value) })}
            className="w-full accent-indigo-400"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="text-[11px] font-mono text-slate-300">
            {isVi ? 'Âm tốc khí quyển:' : 'Sound speed:'} {soundSpeedMs} m/s
            {acousticNote ? ` · ${acousticNote}` : ''}
          </div>
          <button
            type="button"
            onClick={handlePlayAcoustics}
            className="px-2.5 py-1 rounded-lg bg-cyan-600/80 hover:bg-cyan-500 text-white font-mono text-[11px] flex items-center gap-1 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{isVi ? 'Nghe Khí Quyển' : 'Play Atmosphere'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
