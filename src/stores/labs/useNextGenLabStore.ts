import { create } from 'zustand';
import {
  DEFAULT_NEXT_GEN_LAB_MODE,
  EXOTIC_EXOPLANETS_12,
  type BiosignatureTargetId,
  type CircumbinaryOrbitType,
  type EhtTargetId,
  type NextGenLabModeId,
  type PropulsionConceptId,
} from '@/simulation/cosmic/AdvancedAstrophysicsEngine';

export interface NextGenLabStoreState {
  mode: NextGenLabModeId;
  // F49
  jwstWavelengthUm: number;
  jwstTiltErrorNm: number;
  jwstPistonMm: number;
  // F50
  bioTargetId: BiosignatureTargetId;
  bioCloudFraction: number;
  bioTransits: number;
  // F51
  solarCoreTempMK: number;
  solarRadiusFrac: number;
  // F52
  ehtTargetId: EhtTargetId;
  ehtFreqGhz: number;
  ehtStationCount: number;
  // F53
  cosmicRayLogE: number;
  cosmicRayZenithDeg: number;
  // F54
  almaPlanetMassMjup: number;
  almaPlanetOrbitAu: number;
  // F55
  cepheidPeriodDays: number;
  cepheidApparentMag: number;
  // F56
  microlensU0: number;
  microlensTeDays: number;
  microlensDayOffset: number;
  // F57
  starbowBetaC: number;
  // F58
  warpVelocityC: number;
  warpBubbleRadiusM: number;
  // F59
  elevatorSpeedKmh: number;
  elevatorStrengthGpa: number;
  // F60
  propulsionConcept: PropulsionConceptId;
  propulsionDistLy: number;
  // F61
  kerrSpinA: number;
  penroseSplitDeg: number;
  // F62
  hawkingLogMassKg: number;
  // F63
  circumbinaryType: CircumbinaryOrbitType;
  circumbinarySepAu: number;
  circumbinaryPlanetAu: number;
  // F64 & F66
  selectedStarId: string;
  // F65
  selectedExoticPlanetId: string;
  // F67 & F69
  drakeFl: number;
  drakeFi: number;
  drakeFc: number;
  drakeLYears: number;
  // F68 (ESI Calculator)
  esiRadiusEarth: number;
  esiDensityEarth: number;
  esiEscapeVelEarth: number;
  esiTempK: number;
  // F70
  deepFieldMaxZ: number;

  setMode: (mode: NextGenLabModeId) => void;
  setParam: <K extends keyof NextGenLabStoreState>(key: K, value: NextGenLabStoreState[K]) => void;
  loadEsiFromExoplanet: (planetId: string) => void;
}

export const useNextGenLabStore = create<NextGenLabStoreState>((set) => ({
  mode: DEFAULT_NEXT_GEN_LAB_MODE,
  jwstWavelengthUm: 2.0,
  jwstTiltErrorNm: 18,
  jwstPistonMm: 0.02,
  bioTargetId: 'trappist_1e',
  bioCloudFraction: 0.15,
  bioTransits: 6,
  solarCoreTempMK: 15.7,
  solarRadiusFrac: 0.25,
  ehtTargetId: 'm87_star',
  ehtFreqGhz: 230,
  ehtStationCount: 8,
  cosmicRayLogE: 20.0,
  cosmicRayZenithDeg: 22,
  almaPlanetMassMjup: 1.4,
  almaPlanetOrbitAu: 32,
  cepheidPeriodDays: 32.0,
  cepheidApparentMag: 24.4,
  microlensU0: 0.18,
  microlensTeDays: 2.4,
  microlensDayOffset: 0.0,
  starbowBetaC: 0.86,
  warpVelocityC: 4.0,
  warpBubbleRadiusM: 100,
  elevatorSpeedKmh: 280,
  elevatorStrengthGpa: 65,
  propulsionConcept: 'antimatter_pion',
  propulsionDistLy: 4.25,
  kerrSpinA: 0.94,
  penroseSplitDeg: 20,
  hawkingLogMassKg: 11.5,
  circumbinaryType: 'p_type',
  circumbinarySepAu: 0.35,
  circumbinaryPlanetAu: 1.25,
  selectedStarId: 'proxima_cen',
  selectedExoticPlanetId: 'j1407b',
  drakeFl: 0.25,
  drakeFi: 0.15,
  drakeFc: 0.2,
  drakeLYears: 5000,
  esiRadiusEarth: 0.92,
  esiDensityEarth: 0.89,
  esiEscapeVelEarth: 0.87,
  esiTempK: 251,
  deepFieldMaxZ: 12.0,

  setMode: (mode) => set({ mode }),
  setParam: (key, value) => set({ [key]: value } as Partial<NextGenLabStoreState>),
  loadEsiFromExoplanet: (planetId) => {
    const found = EXOTIC_EXOPLANETS_12.find((p) => p.id === planetId);
    if (!found) return;
    set({
      selectedExoticPlanetId: found.id,
      esiRadiusEarth: found.radiusEarth,
      esiDensityEarth: found.densityEarth,
      esiEscapeVelEarth: found.escapeVelEarth,
      esiTempK: found.surfaceTempK,
    });
  },
}));
