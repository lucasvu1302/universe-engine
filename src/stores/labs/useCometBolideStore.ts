import { create } from 'zustand';
import {
  BOLIDE_PRESETS,
  normalizeCometBolideSubMode,
  type BolideComposition,
  type BolidePresetId,
  type CometBolideSubMode,
  type CometTargetId,
  type MeteorStreamId,
} from '@/simulation/cosmic/CometBolidePhysics';

function clampNumber(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export interface CometBolideStoreState {
  subMode: CometBolideSubMode;
  cometTargetId: CometTargetId;
  solarDistanceAu: number;
  philaeActive: boolean;
  philaeHarpoonsArmed: boolean;
  philaeElapsedS: number;
  meteorStreamId: MeteorStreamId;
  streamNodeOffsetDeg: number;
  streamFilamentDensity: number;
  bolidePresetId: BolidePresetId;
  bolideDiameterM: number;
  bolideVelocityKmS: number;
  bolideEntryAngleDeg: number;
  bolideComposition: BolideComposition;
  bolideObserverRangeKm: number;
  bolidePlaybackProgress: number;

  setSubMode: (mode: CometBolideSubMode | string) => void;
  setCometTargetId: (id: CometTargetId) => void;
  setSolarDistanceAu: (rAu: number) => void;
  triggerPhilaeDrop: () => void;
  resetPhilae: () => void;
  setPhilaeHarpoonsArmed: (armed: boolean) => void;
  setPhilaeElapsedS: (t: number) => void;
  setMeteorStreamId: (id: MeteorStreamId) => void;
  setStreamNodeOffsetDeg: (deg: number) => void;
  setStreamFilamentDensity: (density: number) => void;
  selectBolidePreset: (presetId: Exclude<BolidePresetId, 'custom'>) => void;
  setBolideParam: (
    patch: Partial<{
      bolideDiameterM: number;
      bolideVelocityKmS: number;
      bolideEntryAngleDeg: number;
      bolideComposition: BolideComposition;
      bolideObserverRangeKm: number;
    }>
  ) => void;
  setBolidePlaybackProgress: (p: number) => void;
  resetAll: () => void;
}

const INITIAL_STATE = {
  subMode: 'comet_nucleus' as CometBolideSubMode,
  cometTargetId: '67p' as CometTargetId,
  solarDistanceAu: 1.25,
  philaeActive: false,
  philaeHarpoonsArmed: false,
  philaeElapsedS: 0,
  meteorStreamId: 'perseids' as MeteorStreamId,
  streamNodeOffsetDeg: 0,
  streamFilamentDensity: 1.0,
  bolidePresetId: 'chelyabinsk' as BolidePresetId,
  bolideDiameterM: 20,
  bolideVelocityKmS: 19,
  bolideEntryAngleDeg: 18,
  bolideComposition: 'stony' as BolideComposition,
  bolideObserverRangeKm: 25,
  bolidePlaybackProgress: 0,
};

export const useCometBolideStore = create<CometBolideStoreState>((set) => ({
  ...INITIAL_STATE,
  setSubMode: (mode) => set({ subMode: normalizeCometBolideSubMode(mode) }),
  setCometTargetId: (cometTargetId) => set({ cometTargetId }),
  setSolarDistanceAu: (rAu) => set({ solarDistanceAu: clampNumber(rAu, 0.6, 4.0, 1.25) }),
  triggerPhilaeDrop: () => set({ philaeActive: true, philaeElapsedS: 0 }),
  resetPhilae: () => set({ philaeActive: false, philaeElapsedS: 0 }),
  setPhilaeHarpoonsArmed: (philaeHarpoonsArmed) => set({ philaeHarpoonsArmed }),
  setPhilaeElapsedS: (philaeElapsedS) => set({ philaeElapsedS }),
  setMeteorStreamId: (meteorStreamId) => set({ meteorStreamId }),
  setStreamNodeOffsetDeg: (deg) => set({ streamNodeOffsetDeg: clampNumber(deg, -5, 5, 0) }),
  setStreamFilamentDensity: (density) =>
    set({ streamFilamentDensity: clampNumber(density, 0.2, 5.0, 1.0) }),
  selectBolidePreset: (presetId) => {
    const p = BOLIDE_PRESETS[presetId];
    set({
      bolidePresetId: presetId,
      bolideDiameterM: p.diameterM,
      bolideVelocityKmS: p.velocityKmS,
      bolideEntryAngleDeg: p.entryAngleDeg,
      bolideComposition: p.composition,
      bolideObserverRangeKm: p.observerRangeKm ?? 25,
      bolidePlaybackProgress: 0,
    });
  },
  setBolideParam: (patch) => set({ ...patch, bolidePresetId: 'custom' }),
  setBolidePlaybackProgress: (bolidePlaybackProgress) =>
    set({ bolidePlaybackProgress: clampNumber(bolidePlaybackProgress, 0, 1, 0) }),
  resetAll: () => set({ ...INITIAL_STATE }),
}));
