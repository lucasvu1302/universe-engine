import { create } from 'zustand';
import {
  GW_DETECTORS,
  ICECUBE_PRESETS,
  MULTI_MESSENGER_EHT_STATIONS,
  normalizeMultiMessengerSubMode,
  type GwDetectorId,
  type GwEventPresetId,
  type IceCubePresetId,
  type MultiMessengerEhtStationId,
  type MultiMessengerEhtTargetId,
  type MultiMessengerModeInput,
  type MultiMessengerSubMode,
} from '@/simulation/cosmic/MultiMessengerPhysics';

function clampNum(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

export interface MultiMessengerStoreState {
  subMode: MultiMessengerSubMode;
  ehtTarget: MultiMessengerEhtTargetId;
  activeStations: MultiMessengerEhtStationId[];
  ehtTrackHours: number;
  ehtUseClean: boolean;
  gwEvent: GwEventPresetId;
  gwDetectors: GwDetectorId[];
  iceCubePreset: IceCubePresetId;
  iceCubeEnergyTev: number;
  iceCubeZenithDeg: number;

  setSubMode: (mode: MultiMessengerModeInput) => void;
  setEhtTarget: (target: MultiMessengerEhtTargetId) => void;
  toggleEhtStation: (id: MultiMessengerEhtStationId) => void;
  setAllEhtStations: (enabled: boolean) => void;
  setEhtTrackHours: (hours: number) => void;
  setEhtUseClean: (useClean: boolean) => void;
  setGwEvent: (eventId: GwEventPresetId) => void;
  toggleGwDetector: (id: GwDetectorId) => void;
  setIceCubePreset: (presetId: IceCubePresetId) => void;
  setIceCubeEnergyTev: (energyTev: number) => void;
  setIceCubeZenithDeg: (zenithDeg: number) => void;
}

export const useMultiMessengerStore = create<MultiMessengerStoreState>((set) => ({
  subMode: 'eht_vlbi',
  ehtTarget: 'M87*',
  activeStations: MULTI_MESSENGER_EHT_STATIONS.map((s) => s.id),
  ehtTrackHours: 8,
  ehtUseClean: true,
  gwEvent: 'GW170817',
  gwDetectors: ['LIGO_H', 'LIGO_L', 'VIRGO'],
  iceCubePreset: 'TXS_0506_056',
  iceCubeEnergyTev: 290,
  iceCubeZenithDeg: 38,

  setSubMode: (mode) => set({ subMode: normalizeMultiMessengerSubMode(mode) }),
  setEhtTarget: (ehtTarget) => set({ ehtTarget }),
  toggleEhtStation: (id) =>
    set((state) => {
      const exists = state.activeStations.includes(id);
      const next = exists
        ? state.activeStations.filter((s) => s !== id)
        : MULTI_MESSENGER_EHT_STATIONS.filter(
            (s) => s.id === id || state.activeStations.includes(s.id)
          ).map((s) => s.id);
      return { activeStations: next };
    }),
  setAllEhtStations: (enabled) =>
    set({
      activeStations: enabled ? MULTI_MESSENGER_EHT_STATIONS.map((s) => s.id) : [],
    }),
  setEhtTrackHours: (hours) =>
    set({ ehtTrackHours: clampNum(hours, 0, 12, 8) }),
  setEhtUseClean: (ehtUseClean) => set({ ehtUseClean }),
  setGwEvent: (gwEvent) =>
    set((state) => ({
      gwEvent,
      gwDetectors:
        gwEvent === 'LISA_SMBH' && !state.gwDetectors.includes('LISA')
          ? [...state.gwDetectors, 'LISA']
          : state.gwDetectors,
    })),
  toggleGwDetector: (id) =>
    set((state) => ({
      gwDetectors: state.gwDetectors.includes(id)
        ? state.gwDetectors.filter((d) => d !== id)
        : GW_DETECTORS.filter(
            (d) => d.id === id || state.gwDetectors.includes(d.id)
          ).map((d) => d.id),
    })),
  setIceCubePreset: (iceCubePreset) => {
    const preset = ICECUBE_PRESETS.find((p) => p.id === iceCubePreset) ?? ICECUBE_PRESETS[0];
    set({
      iceCubePreset: preset.id,
      iceCubeEnergyTev: preset.energyTev,
      iceCubeZenithDeg: preset.zenithDeg,
    });
  },
  setIceCubeEnergyTev: (energy) =>
    set({ iceCubeEnergyTev: clampNum(energy, 1, 10000, 290) }),
  setIceCubeZenithDeg: (zenith) =>
    set({ iceCubeZenithDeg: clampNum(zenith, 0, 180, 38) }),
}));
