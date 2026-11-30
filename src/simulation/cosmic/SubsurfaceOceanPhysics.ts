/**
 * Pure deterministic physics for Waves 56-57:
 * Subsurface Cryo-Ocean Exploration (Europa, Enceladus, Titan) + 1..200 amu Mass Spectrometry.
 * Zero module-level THREE.Vector3/Matrix4/Color allocations, 100% offline.
 */

export type CryoBioSubMode = 'cryo_ocean_dive' | 'jwst_transmission_retrieval';

export type CryoOceanWorldId = 'europa' | 'enceladus' | 'titan';

export const CRYO_OCEAN_WORLD_IDS: ReadonlyArray<CryoOceanWorldId> = [
  'europa',
  'enceladus',
  'titan',
];

export type BiosignaturePresetId = 'abiotic' | 'hydrothermal_plume' | 'biotic_enriched';

export interface CryoOceanWorldSpec {
  id: CryoOceanWorldId;
  nameEn: string;
  nameVi: string;
  iceShellKm: number;
  oceanFloorKm: number;
  maxPressureMPa: number;
  salinityPsu: number;
  gravityMs2: number;
  surfaceTempK: number;
  oceanTempK: number;
  ventTempC: number;
  plumeProfileEn: string;
  plumeProfileVi: string;
  floorTypeEn: string;
  floorTypeVi: string;
  iceColorHex: string;
  waterColorHex: string;
  floorColorHex: string;
  ventColorHex: string;
  ventX: number;
  ventZ: number;
}

export const CRYO_OCEAN_WORLDS: Record<CryoOceanWorldId, CryoOceanWorldSpec> = {
  europa: {
    id: 'europa',
    nameEn: 'Europa',
    nameVi: 'Europa (Vệ tinh Sao Mộc)',
    iceShellKm: 20,
    oceanFloorKm: 120,
    maxPressureMPa: 158,
    salinityPsu: 38,
    gravityMs2: 1.315,
    surfaceTempK: 102,
    oceanTempK: 271,
    ventTempC: 350,
    plumeProfileEn: 'Jupiter-tide flexed silicate seafloor hydrothermal black smokers',
    plumeProfileVi: 'Miệng phun thủy nhiệt đáy đá silicat do lực thủy triều Sao Mộc',
    floorTypeEn: 'Silicate Seafloor Ridge',
    floorTypeVi: 'Sống núi Đáy biển Silicat',
    iceColorHex: '#bae6fd',
    waterColorHex: '#082f49',
    floorColorHex: '#1e293b',
    ventColorHex: '#c2410c',
    ventX: 8.5,
    ventZ: -7.5,
  },
  enceladus: {
    id: 'enceladus',
    nameEn: 'Enceladus',
    nameVi: 'Enceladus (Vằn Hổ Cực Nam)',
    iceShellKm: 5,
    oceanFloorKm: 45,
    maxPressureMPa: 5.1,
    salinityPsu: 20,
    gravityMs2: 0.113,
    surfaceTempK: 75,
    oceanTempK: 273,
    ventTempC: 350,
    plumeProfileEn: 'South Polar Tiger Stripe alkaline serpentinization vents (H2 + SiO2)',
    plumeProfileVi: 'Miệng phun kiềm Vằn Hổ Cực Nam giàu H2 và hạt nano SiO2',
    floorTypeEn: 'Alkaline Porous Core',
    floorTypeVi: 'Lõi xốp Kiềm Thủy nhiệt',
    iceColorHex: '#e0f2fe',
    waterColorHex: '#0c4a6e',
    floorColorHex: '#334155',
    ventColorHex: '#0284c7',
    ventX: -6.5,
    ventZ: -8.0,
  },
  titan: {
    id: 'titan',
    nameEn: 'Titan',
    nameVi: 'Titan (Đại dương Amoniac)',
    iceShellKm: 55,
    oceanFloorKm: 165,
    maxPressureMPa: 245,
    salinityPsu: 85,
    gravityMs2: 1.352,
    surfaceTempK: 94,
    oceanTempK: 256,
    ventTempC: 350,
    plumeProfileEn: 'High-pressure Ice VI mantle floor + ammonia-rich upper liquid ocean',
    plumeProfileVi: 'Đáy băng áp suất cao Ice VI + đại dương lỏng giàu amoniac tầng trên',
    floorTypeEn: 'High-Pressure Ice VI Mantle',
    floorTypeVi: 'Đáy Băng Áp suất cao Ice VI',
    iceColorHex: '#fed7aa',
    waterColorHex: '#172554',
    floorColorHex: '#1e1b4b',
    ventColorHex: '#b45309',
    ventX: 7.0,
    ventZ: 6.5,
  },
};

export type DepthZoneId =
  | 'ice_crust'
  | 'upper_ocean'
  | 'abyssal_ocean'
  | 'hydrothermal_vent_zone'
  | 'ice_vi_floor';

export interface DepthProfileSample {
  worldId: CryoOceanWorldId;
  depthKm: number;
  zone: DepthZoneId;
  pressureMPa: number;
  temperatureK: number;
  temperatureC: number;
  salinityPsu: number;
  soundSpeedMs: number;
  meltProgress01: number;
}

function clampFinite(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function sampleDepthProfile(worldId: CryoOceanWorldId, rawDepthKm: number): DepthProfileSample {
  const world = CRYO_OCEAN_WORLDS[worldId] ?? CRYO_OCEAN_WORLDS.europa;
  const depthKm = clampFinite(rawDepthKm, 0, world.oceanFloorKm, 0);
  const depthRatio = depthKm / Math.max(1, world.oceanFloorKm);
  const meltProgress01 = clampFinite(depthKm / Math.max(0.5, world.iceShellKm), 0, 1, 0);

  let zone: DepthZoneId = 'upper_ocean';
  if (depthKm < world.iceShellKm) {
    zone = 'ice_crust';
  } else if (worldId === 'titan' && depthKm >= world.oceanFloorKm - 8) {
    zone = 'ice_vi_floor';
  } else if (depthKm >= world.oceanFloorKm * 0.84) {
    zone = 'hydrothermal_vent_zone';
  } else if (depthKm >= world.oceanFloorKm * 0.5) {
    zone = 'abyssal_ocean';
  }

  const pressureMPa = Number((depthRatio * world.maxPressureMPa).toFixed(2));

  let temperatureK = world.surfaceTempK;
  if (depthKm < world.iceShellKm) {
    const t = depthKm / Math.max(0.5, world.iceShellKm);
    temperatureK = world.surfaceTempK + (world.oceanTempK - world.surfaceTempK) * Math.pow(t, 0.85);
  } else {
    const oceanSpan = Math.max(1, world.oceanFloorKm - world.iceShellKm);
    const tOcean = (depthKm - world.iceShellKm) / oceanSpan;
    temperatureK = world.oceanTempK + tOcean * 6.5;
  }

  const salinityPsu = depthKm < world.iceShellKm ? Number((world.salinityPsu * 0.25).toFixed(1)) : world.salinityPsu;
  const soundSpeedMs = Math.round(1450 + pressureMPa * 1.45 + salinityPsu * 1.2);

  return {
    worldId: world.id,
    depthKm: Number(depthKm.toFixed(2)),
    zone,
    pressureMPa,
    temperatureK: Number(temperatureK.toFixed(1)),
    temperatureC: Number((temperatureK - 273.15).toFixed(1)),
    salinityPsu,
    soundSpeedMs,
    meltProgress01: Number(meltProgress01.toFixed(3)),
  };
}

export type HydrobotPhase = 'cryobot_melt' | 'hydrobot_cruise' | 'vent_sampling';

export interface HydrobotState {
  worldId: CryoOceanWorldId;
  phase: HydrobotPhase;
  xM: number;
  yDepthKm: number;
  zM: number;
  vxMs: number;
  vzMs: number;
  headingRad: number;
  targetDepthKm: number;
  depthSliderRatio: number;
  meltProgress01: number;
  sonarRangeM: number;
  sonarSweepAngleRad: number;
  sonarDetectedVent: boolean;
  distanceToVentM: number;
  nearVent: boolean;
  ventTempC: number;
  pressureMPa: number;
  ambientTempC: number;
  salinityPsu: number;
}

export interface HydrobotControlInput {
  forward?: number;
  strafe?: number;
  ascend?: number;
  descend?: number;
  targetDepthKm?: number;
}

export function getVentCoordinates(worldId: CryoOceanWorldId): { xM: number; zM: number; depthKm: number } {
  const world = CRYO_OCEAN_WORLDS[worldId] ?? CRYO_OCEAN_WORLDS.europa;
  return {
    xM: world.ventX,
    zM: world.ventZ,
    depthKm: world.oceanFloorKm - 2,
  };
}

function evaluateVentProximity(
  world: CryoOceanWorldSpec,
  xM: number,
  yDepthKm: number,
  zM: number
): { distanceToVentM: number; nearVent: boolean; sonarDetectedVent: boolean; ventTempC: number } {
  const horizDist = Math.hypot(xM - world.ventX, zM - world.ventZ);
  const depthGapKm = Math.max(0, world.oceanFloorKm - yDepthKm);
  const verticalEquivM = depthGapKm * 0.9;
  const distanceToVentM = Number(Math.hypot(horizDist, verticalEquivM).toFixed(2));
  const sonarRangeM = 45;
  const sonarDetectedVent = yDepthKm >= world.iceShellKm && distanceToVentM <= sonarRangeM;
  const nearVent = yDepthKm >= world.oceanFloorKm * 0.85 && horizDist <= 7.5;
  const heatFactor = Math.exp(-Math.pow(distanceToVentM / 7.2, 2));
  const ventTempC = nearVent
    ? world.ventTempC
    : Number(((world.oceanTempK - 273.15) + (world.ventTempC - (world.oceanTempK - 273.15)) * heatFactor).toFixed(1));

  return { distanceToVentM, nearVent, sonarDetectedVent, ventTempC };
}

export function createInitialHydrobotState(worldId: CryoOceanWorldId = 'europa'): HydrobotState {
  const world = CRYO_OCEAN_WORLDS[worldId] ?? CRYO_OCEAN_WORLDS.europa;
  const startDepthKm = Number((world.iceShellKm * 0.35).toFixed(2));
  const prof = sampleDepthProfile(world.id, startDepthKm);
  const ventEval = evaluateVentProximity(world, 0, startDepthKm, 0);

  return {
    worldId: world.id,
    phase: 'cryobot_melt',
    xM: 0,
    yDepthKm: startDepthKm,
    zM: 0,
    vxMs: 0,
    vzMs: 0,
    headingRad: 0,
    targetDepthKm: startDepthKm,
    depthSliderRatio: Number((startDepthKm / world.oceanFloorKm).toFixed(3)),
    meltProgress01: prof.meltProgress01,
    sonarRangeM: 45,
    sonarSweepAngleRad: 0,
    sonarDetectedVent: ventEval.sonarDetectedVent,
    distanceToVentM: ventEval.distanceToVentM,
    nearVent: ventEval.nearVent,
    ventTempC: ventEval.ventTempC,
    pressureMPa: prof.pressureMPa,
    ambientTempC: prof.temperatureC,
    salinityPsu: prof.salinityPsu,
  };
}

export function stepHydrobot(
  prev: HydrobotState,
  input: HydrobotControlInput,
  dtSec: number
): HydrobotState {
  const world = CRYO_OCEAN_WORLDS[prev.worldId] ?? CRYO_OCEAN_WORLDS.europa;
  const dt = clampFinite(dtSec, 0, 0.5, 0.016);
  const fwd = clampFinite(input.forward ?? 0, -1, 1, 0);
  const str = clampFinite(input.strafe ?? 0, -1, 1, 0);
  const asc = clampFinite(input.ascend ?? 0, 0, 1, 0);
  const desc = clampFinite(input.descend ?? 0, 0, 1, 0);

  let targetDepthKm =
    input.targetDepthKm !== undefined
      ? clampFinite(input.targetDepthKm, 0, world.oceanFloorKm, prev.targetDepthKm)
      : prev.targetDepthKm;

  const verticalCmd = desc - asc;
  if (Math.abs(verticalCmd) > 0.01) {
    const diveRateKmPerS = Math.max(4.5, world.oceanFloorKm * 0.14);
    targetDepthKm = clampFinite(
      prev.yDepthKm + verticalCmd * diveRateKmPerS * dt,
      0,
      world.oceanFloorKm,
      prev.yDepthKm
    );
  }

  const depthApproachRate = Math.max(8, world.oceanFloorKm * 0.28);
  const depthDiff = targetDepthKm - prev.yDepthKm;
  const maxStepKm = depthApproachRate * dt;
  const yDepthKm =
    Math.abs(depthDiff) <= maxStepKm
      ? targetDepthKm
      : prev.yDepthKm + Math.sign(depthDiff) * maxStepKm;

  const inIce = yDepthKm < world.iceShellKm;
  // While Cryobot is still inside the melt chimney shaft, horizontal freedom is confined
  const maxArenaM = inIce ? 0.6 : 26;
  const thrustAccel = inIce ? 1.5 : 14.0;
  const damping = Math.exp(-3.4 * dt);

  const vxMs = (prev.vxMs + str * thrustAccel * dt) * damping;
  const vzMs = (prev.vzMs - fwd * thrustAccel * dt) * damping;

  const xM = clampFinite(prev.xM + vxMs * dt, -maxArenaM, maxArenaM, prev.xM);
  const zM = clampFinite(prev.zM + vzMs * dt, -maxArenaM, maxArenaM, prev.zM);

  const speed = Math.hypot(vxMs, vzMs);
  const headingRad = speed > 0.15 ? Math.atan2(vxMs, -vzMs) : prev.headingRad;

  const prof = sampleDepthProfile(world.id, yDepthKm);
  const ventEval = evaluateVentProximity(world, xM, yDepthKm, zM);

  let phase: HydrobotPhase = 'hydrobot_cruise';
  if (yDepthKm < world.iceShellKm) {
    phase = 'cryobot_melt';
  } else if (ventEval.nearVent) {
    phase = 'vent_sampling';
  }

  return {
    ...prev,
    phase,
    xM: Number(xM.toFixed(3)),
    yDepthKm: Number(yDepthKm.toFixed(3)),
    zM: Number(zM.toFixed(3)),
    vxMs: Number(vxMs.toFixed(3)),
    vzMs: Number(vzMs.toFixed(3)),
    headingRad,
    targetDepthKm: Number(targetDepthKm.toFixed(2)),
    depthSliderRatio: Number((yDepthKm / world.oceanFloorKm).toFixed(3)),
    meltProgress01: prof.meltProgress01,
    sonarSweepAngleRad: (prev.sonarSweepAngleRad + dt * 2.4) % (Math.PI * 2),
    sonarDetectedVent: ventEval.sonarDetectedVent,
    distanceToVentM: ventEval.distanceToVentM,
    nearVent: ventEval.nearVent,
    ventTempC: ventEval.ventTempC,
    pressureMPa: prof.pressureMPa,
    ambientTempC: prof.temperatureC,
    salinityPsu: prof.salinityPsu,
  };
}

export function diveHydrobotToVent(prev: HydrobotState): HydrobotState {
  const world = CRYO_OCEAN_WORLDS[prev.worldId] ?? CRYO_OCEAN_WORLDS.europa;
  const ventX = world.ventX - 2.2;
  const ventZ = world.ventZ + 1.8;
  const depthKm = Number((world.oceanFloorKm - 2.5).toFixed(2));
  const prof = sampleDepthProfile(world.id, depthKm);
  const ventEval = evaluateVentProximity(world, ventX, depthKm, ventZ);

  return {
    ...prev,
    phase: 'vent_sampling',
    xM: ventX,
    yDepthKm: depthKm,
    zM: ventZ,
    vxMs: 0,
    vzMs: 0,
    headingRad: Math.atan2(world.ventX - ventX, -(world.ventZ - ventZ)),
    targetDepthKm: depthKm,
    depthSliderRatio: Number((depthKm / world.oceanFloorKm).toFixed(3)),
    meltProgress01: 1,
    sonarDetectedVent: true,
    distanceToVentM: ventEval.distanceToVentM,
    nearVent: true,
    ventTempC: world.ventTempC,
    pressureMPa: prof.pressureMPa,
    ambientTempC: prof.temperatureC,
    salinityPsu: prof.salinityPsu,
  };
}

export type MassPeakCategory =
  | 'background'
  | 'volatile'
  | 'hydrothermal'
  | 'abiotic_alkane'
  | 'biotic_amino';

export interface MassSpectrumBin {
  amu: number;
  intensity: number;
  compound?: string;
  category: MassPeakCategory;
}

export interface MassSpectrumResult {
  worldId: CryoOceanWorldId;
  nearVent: boolean;
  biosignaturePreset: BiosignaturePresetId;
  bins: MassSpectrumBin[];
  keyPeaks: {
    h2_2: number;
    ch4_16: number;
    h2o_18: number;
    co2_44: number;
    sio2_60: number;
    glycine_75: number;
    alanine_89: number;
  };
  abioticScore: number;
  bioticLikelihood: number;
  enantiomericExcessPct: number;
  classification: 'abiotic_fischer_tropsch' | 'active_hydrothermal' | 'biotic_biosignature_candidate';
}

const ALKANE_LADDER_AMUS: ReadonlyArray<{ amu: number; label: string; decayOrder: number }> = [
  { amu: 15, label: 'CH3+', decayOrder: 1 },
  { amu: 16, label: 'CH4', decayOrder: 1 },
  { amu: 29, label: 'C2H5+', decayOrder: 2 },
  { amu: 30, label: 'C2H6', decayOrder: 2 },
  { amu: 43, label: 'C3H7+', decayOrder: 3 },
  { amu: 44, label: 'C3H8/CO2', decayOrder: 3 },
  { amu: 57, label: 'C4H9+', decayOrder: 4 },
  { amu: 58, label: 'C4H10', decayOrder: 4 },
  { amu: 71, label: 'C5H11+', decayOrder: 5 },
  { amu: 72, label: 'C5H12', decayOrder: 5 },
  { amu: 85, label: 'C6H13+', decayOrder: 6 },
  { amu: 86, label: 'C6H14', decayOrder: 6 },
];

/**
 * 1..200 amu Quadrupole/Orbitrap Mass Spectrometer simulator.
 * Differentiates abiotic Fischer-Tropsch alkane ladders vs hydrothermal H2 (2 amu) + SiO2 (60 amu)
 * vs biotic amino acid enrichment (Glycine 75 amu, Alanine 89 amu).
 */
export function simulateMassSpectrum(
  worldId: CryoOceanWorldId,
  nearVent: boolean,
  biosignaturePreset: BiosignaturePresetId
): MassSpectrumResult {
  const world = CRYO_OCEAN_WORLDS[worldId] ?? CRYO_OCEAN_WORLDS.europa;
  const ventMult = nearVent ? 1.0 : 0.22;

  const bins: MassSpectrumBin[] = [];
  for (let amu = 1; amu <= 200; amu++) {
    // Low deterministic baseline electronic/fragment noise
    const noise = 0.008 + ((Math.sin(amu * 17.3 + world.salinityPsu) + 1) * 0.5) * 0.012;
    let intensity = noise;
    let compound: string | undefined;
    let category: MassPeakCategory = 'background';

    // Core ocean volatiles
    if (amu === 16) {
      intensity = worldId === 'titan' ? 0.82 : 0.52;
      compound = 'CH4';
      category = 'volatile';
    } else if (amu === 17) {
      intensity = worldId === 'titan' ? 0.58 : 0.24;
      compound = 'NH3 / OH+';
      category = 'volatile';
    } else if (amu === 18) {
      intensity = 0.78;
      compound = 'H2O';
      category = 'volatile';
    } else if (amu === 28) {
      intensity = worldId === 'titan' ? 0.64 : 0.34;
      compound = 'N2 / CO';
      category = 'volatile';
    } else if (amu === 44) {
      intensity = worldId === 'europa' ? 0.68 : 0.56;
      compound = 'CO2';
      category = 'volatile';
    }

    // Hydrothermal vent serpentinization & nanosilica plume markers
    if (amu === 2) {
      const h2Base = worldId === 'enceladus' ? 0.94 : 0.78;
      intensity = Math.max(intensity, (0.14 + h2Base * ventMult) * (biosignaturePreset === 'abiotic' && !nearVent ? 0.65 : 1.0));
      compound = 'H2';
      category = 'hydrothermal';
    } else if (amu === 34) {
      intensity = Math.max(intensity, 0.1 + 0.52 * ventMult);
      compound = 'H2S';
      category = 'hydrothermal';
    } else if (amu === 60) {
      const sio2Base = worldId === 'enceladus' ? 0.88 : 0.74;
      intensity = Math.max(intensity, 0.08 + sio2Base * ventMult);
      compound = 'SiO2';
      category = 'hydrothermal';
    }

    // Abiotic Fischer-Tropsch smooth hydrocarbon ladder
    const alkane = ALKANE_LADDER_AMUS.find((a) => a.amu === amu);
    if (alkane) {
      const ladderStrength =
        biosignaturePreset === 'abiotic'
          ? 0.85 * Math.exp(-0.34 * (alkane.decayOrder - 1))
          : 0.32 * Math.exp(-0.48 * (alkane.decayOrder - 1));
      if (ladderStrength > intensity) {
        intensity = ladderStrength;
        compound = alkane.label;
        category = 'abiotic_alkane';
      }
    }

    // Biotic enantiomeric amino-acid spikes (Glycine 75 amu, Alanine 89 amu)
    if (amu === 75) {
      const gly =
        biosignaturePreset === 'biotic_enriched'
          ? 0.78 + 0.18 * ventMult
          : biosignaturePreset === 'hydrothermal_plume'
            ? 0.22 + 0.12 * ventMult
            : 0.06;
      intensity = gly;
      compound = 'Glycine (C₂H₅NO₂)';
      category = biosignaturePreset === 'biotic_enriched' ? 'biotic_amino' : 'background';
    } else if (amu === 89) {
      const ala =
        biosignaturePreset === 'biotic_enriched'
          ? 0.72 + 0.19 * ventMult
          : biosignaturePreset === 'hydrothermal_plume'
            ? 0.18 + 0.1 * ventMult
            : 0.04;
      intensity = ala;
      compound = 'Alanine (C₃H₇NO₂)';
      category = biosignaturePreset === 'biotic_enriched' ? 'biotic_amino' : 'background';
    } else if (amu === 131 && biosignaturePreset === 'biotic_enriched') {
      intensity = 0.42 + 0.14 * ventMult;
      compound = 'Leucine / Isoleucine';
      category = 'biotic_amino';
    } else if (amu === 146 && biosignaturePreset === 'biotic_enriched') {
      intensity = 0.36 + 0.12 * ventMult;
      compound = 'Glutamine';
      category = 'biotic_amino';
    }

    bins.push({
      amu,
      intensity: Number(clampFinite(intensity, 0, 1, 0).toFixed(3)),
      compound,
      category,
    });
  }

  const getIntensity = (amu: number) => bins[amu - 1]?.intensity ?? 0;

  const h2_2 = getIntensity(2);
  const ch4_16 = getIntensity(16);
  const h2o_18 = getIntensity(18);
  const co2_44 = getIntensity(44);
  const sio2_60 = getIntensity(60);
  const glycine_75 = getIntensity(75);
  const alanine_89 = getIntensity(89);

  const abioticScore = Number(
    clampFinite(
      biosignaturePreset === 'abiotic'
        ? 0.86
        : biosignaturePreset === 'hydrothermal_plume'
          ? 0.58 - (nearVent ? 0.12 : 0)
          : 0.18,
      0.05,
      0.99,
      0.5
    ).toFixed(2)
  );

  const bioticLikelihood = Number(
    clampFinite(
      (glycine_75 * 0.45 + alanine_89 * 0.45 + (nearVent ? 0.14 : 0.02)) *
        (biosignaturePreset === 'biotic_enriched' ? 1.05 : 0.45),
      0.03,
      0.98,
      0.2
    ).toFixed(2)
  );

  const enantiomericExcessPct =
    biosignaturePreset === 'biotic_enriched'
      ? Number((74 + (nearVent ? 14 : 0)).toFixed(1))
      : biosignaturePreset === 'hydrothermal_plume'
        ? 12.5
        : 1.4;

  const classification: MassSpectrumResult['classification'] =
    bioticLikelihood >= 0.65
      ? 'biotic_biosignature_candidate'
      : nearVent || biosignaturePreset === 'hydrothermal_plume'
        ? 'active_hydrothermal'
        : 'abiotic_fischer_tropsch';

  return {
    worldId: world.id,
    nearVent,
    biosignaturePreset,
    bins,
    keyPeaks: {
      h2_2,
      ch4_16,
      h2o_18,
      co2_44,
      sio2_60,
      glycine_75,
      alanine_89,
    },
    abioticScore,
    bioticLikelihood,
    enantiomericExcessPct,
    classification,
  };
}
