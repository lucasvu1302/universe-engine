import { create } from 'zustand';
import {
  EXOPLANET_RETRIEVAL_TARGETS,
  type ExoplanetTargetId,
  type TransmissionMoleculeId,
} from '@/simulation/cosmic/ExoplanetSpectraPhysics';
import {
  createInitialHydrobotState,
  diveHydrobotToVent,
  stepHydrobot,
  type BiosignaturePresetId,
  type CryoBioSubMode,
  type CryoOceanWorldId,
  type HydrobotControlInput,
  type HydrobotState,
} from '@/simulation/cosmic/SubsurfaceOceanPhysics';

export interface CryoBioStoreState {
  subMode: CryoBioSubMode;
  worldId: CryoOceanWorldId;
  hydrobot: HydrobotState;
  biosignaturePreset: BiosignaturePresetId;
  exoplanetId: ExoplanetTargetId;
  activeMolecules: TransmissionMoleculeId[];

  setSubMode: (subMode: CryoBioSubMode) => void;
  setWorldId: (worldId: CryoOceanWorldId) => void;
  setTargetDepthKm: (depthKm: number) => void;
  setBiosignaturePreset: (preset: BiosignaturePresetId) => void;
  stepSimulation: (input: HydrobotControlInput, dtSec: number) => void;
  diveToVent: () => void;
  resetDive: (worldId?: CryoOceanWorldId) => void;
  setExoplanetId: (planetId: ExoplanetTargetId) => void;
  toggleMolecule: (mol: TransmissionMoleculeId) => void;
  loadPlanetTrueMolecules: (planetId?: ExoplanetTargetId) => void;
  clearMolecules: () => void;
}

export const useCryoBioStore = create<CryoBioStoreState>((set, get) => ({
  subMode: 'cryo_ocean_dive',
  worldId: 'europa',
  hydrobot: createInitialHydrobotState('europa'),
  biosignaturePreset: 'hydrothermal_plume',
  exoplanetId: 'k2_18b',
  activeMolecules: [...EXOPLANET_RETRIEVAL_TARGETS.k2_18b.trueMolecules],

  setSubMode: (subMode) => set({ subMode }),
  setWorldId: (worldId) =>
    set({
      worldId,
      hydrobot: createInitialHydrobotState(worldId),
    }),
  setTargetDepthKm: (depthKm) =>
    set((s) => ({
      hydrobot: stepHydrobot(s.hydrobot, { targetDepthKm: depthKm }, 0.25),
    })),
  setBiosignaturePreset: (biosignaturePreset) => set({ biosignaturePreset }),
  stepSimulation: (input, dtSec) =>
    set((s) => ({
      hydrobot: stepHydrobot(s.hydrobot, input, dtSec),
    })),
  diveToVent: () =>
    set((s) => ({
      hydrobot: diveHydrobotToVent(s.hydrobot),
    })),
  resetDive: (nextWorldId) => {
    const wid = nextWorldId ?? get().worldId;
    set({
      worldId: wid,
      hydrobot: createInitialHydrobotState(wid),
    });
  },
  setExoplanetId: (exoplanetId) =>
    set({
      exoplanetId,
      activeMolecules: [...(EXOPLANET_RETRIEVAL_TARGETS[exoplanetId]?.trueMolecules ?? ['H2O', 'CH4', 'CO2'])],
    }),
  toggleMolecule: (mol) =>
    set((s) => {
      const exists = s.activeMolecules.includes(mol);
      return {
        activeMolecules: exists
          ? s.activeMolecules.filter((m) => m !== mol)
          : [...s.activeMolecules, mol],
      };
    }),
  loadPlanetTrueMolecules: (planetId) => {
    const pid = planetId ?? get().exoplanetId;
    set({
      activeMolecules: [...(EXOPLANET_RETRIEVAL_TARGETS[pid]?.trueMolecules ?? ['H2O'])],
    });
  },
  clearMolecules: () => set({ activeMolecules: [] }),
}));
