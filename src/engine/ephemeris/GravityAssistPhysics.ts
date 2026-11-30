/**
 * Analytical patched-conic multi-planet Gravity Assist Slingshot solver (Wave 49 / R7).
 * Pure deterministic TypeScript, zero runtime network calls, zero Three.js heap allocations.
 */

export type SlingshotPresetId = 'voyager_2' | 'cassini_vvejga' | 'juice' | 'solar_oberth';

export interface SlingshotPresetMeta {
  id: SlingshotPresetId;
  nameVi: string;
  nameEn: string;
  subtitleVi: string;
  subtitleEn: string;
  epochLabel: string;
  sequence: string[];
  launchDeltaVKms: number;
  baseVInfKms: number;
  colorHex: string;
}

export interface GravityAssistEncounter {
  bodyId: string;
  nameVi: string;
  nameEn: string;
  periapsisRadii: number;
  periapsisKm: number;
  vInfinityKms: number;
  turnAngleDeg: number;
  deltaVGainKms: number;
  collisionRisk: boolean;
  ringHazard: boolean;
  position: [number, number, number];
}

export interface GravityAssistLeg {
  fromId: string;
  toId: string;
  points: Array<[number, number, number]>;
  turnAngleDeg: number;
  deltaVKms: number;
  flightDays: number;
  vInfinityKms: number;
}

export interface GravityAssistSolution {
  presetId: SlingshotPresetId;
  flybyAltitudeRadii: number;
  sequence: string[];
  encounters: GravityAssistEncounter[];
  legs: GravityAssistLeg[];
  primaryTurnAngleDeg: number;
  deltaVGainKms: number;
  totalDeltaVKms: number;
  days: number;
  collisionWarning: boolean;
  launchAllowed: boolean;
  collisionReasonVi: string | null;
  collisionReasonEn: string | null;
}

const AU_KM = 1.495978707e8;
const MU_SUN_KM3_S2 = 1.3271244e11;
const SECONDS_PER_DAY = 86400;

export const MIN_SLINGSHOT_ALTITUDE_RP = 0.8;
export const MAX_SLINGSHOT_ALTITUDE_RP = 25.0;
export const SAFE_PERIAPSIS_MIN_RP = 1.05;

interface AstroBodyMeta {
  nameVi: string;
  nameEn: string;
  muKm3S2: number;
  radiusKm: number;
  orbitAU: number;
  visualDistance: number;
  ringZoneRp: [number, number] | null;
}

const BODY_ASTRO_META: Record<string, AstroBodyMeta> = {
  sun: {
    nameVi: 'Mặt Trời',
    nameEn: 'Sun',
    muKm3S2: MU_SUN_KM3_S2,
    radiusKm: 696340,
    orbitAU: 0.05,
    visualDistance: 22,
    ringZoneRp: null,
  },
  venus: {
    nameVi: 'Sao Kim',
    nameEn: 'Venus',
    muKm3S2: 3.24859e5,
    radiusKm: 6051.8,
    orbitAU: 0.723,
    visualDistance: 48,
    ringZoneRp: null,
  },
  earth: {
    nameVi: 'Trái Đất',
    nameEn: 'Earth',
    muKm3S2: 3.986004418e5,
    radiusKm: 6371.0,
    orbitAU: 1.0,
    visualDistance: 68,
    ringZoneRp: null,
  },
  jupiter: {
    nameVi: 'Sao Mộc',
    nameEn: 'Jupiter',
    muKm3S2: 1.26686534e8,
    radiusKm: 71492,
    orbitAU: 5.204,
    visualDistance: 140,
    ringZoneRp: [1.25, 1.85],
  },
  saturn: {
    nameVi: 'Sao Thổ',
    nameEn: 'Saturn',
    muKm3S2: 3.7931187e7,
    radiusKm: 60268,
    orbitAU: 9.582,
    visualDistance: 190,
    ringZoneRp: [1.24, 2.27],
  },
  uranus: {
    nameVi: 'Sao Thiên Vương',
    nameEn: 'Uranus',
    muKm3S2: 5.793939e6,
    radiusKm: 25559,
    orbitAU: 19.22,
    visualDistance: 240,
    ringZoneRp: [1.5, 2.05],
  },
  neptune: {
    nameVi: 'Sao Hải Vương',
    nameEn: 'Neptune',
    muKm3S2: 6.836529e6,
    radiusKm: 24764,
    orbitAU: 30.05,
    visualDistance: 290,
    ringZoneRp: [1.6, 2.55],
  },
};

export const SLINGSHOT_PRESETS: ReadonlyArray<SlingshotPresetMeta> = [
  {
    id: 'voyager_2',
    nameVi: 'Voyager 2 — Grand Tour',
    nameEn: 'Voyager 2 — Grand Tour',
    subtitleVi: 'Trái Đất → Mộc → Thổ → Thiên Vương → Hải Vương',
    subtitleEn: 'Earth → Jupiter → Saturn → Uranus → Neptune',
    epochLabel: 'J2000 · Grand Tour',
    sequence: ['earth', 'jupiter', 'saturn', 'uranus', 'neptune'],
    launchDeltaVKms: 10.2,
    baseVInfKms: 10.6,
    colorHex: '#22d3ee',
  },
  {
    id: 'cassini_vvejga',
    nameVi: 'Cassini — Chuỗi VVEJGA',
    nameEn: 'Cassini — VVEJGA',
    subtitleVi: 'Trái Đất → Kim → Kim → Trái Đất → Mộc → Thổ',
    subtitleEn: 'Earth → Venus → Venus → Earth → Jupiter → Saturn',
    epochLabel: 'J2000 · VVEJGA',
    sequence: ['earth', 'venus', 'venus', 'earth', 'jupiter', 'saturn'],
    launchDeltaVKms: 3.65,
    baseVInfKms: 8.8,
    colorHex: '#fbbf24',
  },
  {
    id: 'juice',
    nameVi: 'ESA JUICE — Đẩy Liên Hành Tinh',
    nameEn: 'ESA JUICE',
    subtitleVi: 'Trái Đất → Trái Đất → Kim → Trái Đất → Sao Mộc',
    subtitleEn: 'Earth → Earth → Venus → Earth → Jupiter',
    epochLabel: 'J2000 · EVEEJ',
    sequence: ['earth', 'earth', 'venus', 'earth', 'jupiter'],
    launchDeltaVKms: 3.32,
    baseVInfKms: 7.4,
    colorHex: '#34d399',
  },
  {
    id: 'solar_oberth',
    nameVi: 'Solar Oberth — Cận Nhật Điểm',
    nameEn: 'Solar Oberth',
    subtitleVi: 'Trái Đất → Sao Mộc → Đốt Oberth Cận Nhật',
    subtitleEn: 'Earth → Jupiter → Sun Perihelion Oberth Burn',
    epochLabel: 'J2000 · Oberth',
    sequence: ['earth', 'jupiter', 'sun'],
    launchDeltaVKms: 11.4,
    baseVInfKms: 12.2,
    colorHex: '#fb7185',
  },
];

const PRESET_EPOCH_ANGLES_RAD: Record<SlingshotPresetId, number[]> = {
  voyager_2: [0.18, 1.24, 2.22, 3.12, 3.86],
  cassini_vvejga: [0.42, 1.72, 3.18, 4.38, 5.62, 6.74],
  juice: [0.25, 1.58, 2.86, 4.18, 5.52],
  solar_oberth: [0.3, 1.88, 3.45],
};

function clampAltitudeRp(value: number): number {
  if (!Number.isFinite(value)) return 4.0;
  return Math.max(MIN_SLINGSHOT_ALTITUDE_RP, Math.min(MAX_SLINGSHOT_ALTITUDE_RP, value));
}

function getEpochPosition(
  bodyId: string,
  angleRad: number,
  nodeIndex: number,
  flybyAltitudeRadii: number
): [number, number, number] {
  const meta = BODY_ASTRO_META[bodyId] ?? BODY_ASTRO_META.earth;
  const dist =
    bodyId === 'sun'
      ? 18.0 + Math.min(8, flybyAltitudeRadii * 0.45)
      : meta.visualDistance;
  const inclOffset = Math.sin(angleRad * 1.3 + nodeIndex * 0.7) * (dist > 100 ? 3.5 : 1.4);
  return [
    Number((Math.cos(angleRad) * dist).toFixed(3)),
    Number(inclOffset.toFixed(3)),
    Number((Math.sin(angleRad) * dist).toFixed(3)),
  ];
}

function computeTransferVInfKms(fromId: string, toId: string, baseVInfKms: number): number {
  if (fromId === toId) {
    return baseVInfKms * 0.78;
  }
  const r1Km = (BODY_ASTRO_META[fromId]?.orbitAU ?? 1.0) * AU_KM;
  const r2Km = (BODY_ASTRO_META[toId]?.orbitAU ?? 5.204) * AU_KM;
  const aKm = 0.5 * (r1Km + r2Km);
  const vArrCirc = Math.sqrt(MU_SUN_KM3_S2 / r2Km);
  const vArrTrans = Math.sqrt(Math.max(0, MU_SUN_KM3_S2 * (2 / r2Km - 1 / aKm)));
  const visVivaDiff = Math.abs(vArrCirc - vArrTrans);
  return Math.max(3.2, visVivaDiff * 0.65 + baseVInfKms * 0.62);
}

function buildCurvedLegPoints(
  fromPos: [number, number, number],
  toPos: [number, number, number],
  turnAngleDeg: number,
  legIndex: number,
  segments = 24
): Array<[number, number, number]> {
  const mx = 0.5 * (fromPos[0] + toPos[0]);
  const my = 0.5 * (fromPos[1] + toPos[1]);
  const mz = 0.5 * (fromPos[2] + toPos[2]);

  const dx = toPos[0] - fromPos[0];
  const dz = toPos[2] - fromPos[2];
  const chordLen = Math.max(1e-3, Math.hypot(dx, dz));

  // Perpendicular normal in orbital XZ plane; turning angle modulates outward hyperbolic deflection
  const nx = -dz / chordLen;
  const nz = dx / chordLen;
  const turnRad = (turnAngleDeg * Math.PI) / 180;
  const deflectionScale = (0.14 + 0.24 * Math.sin(turnRad * 0.5)) * (legIndex % 2 === 0 ? 1 : -0.85);

  const ctrlX = mx + nx * chordLen * deflectionScale;
  const ctrlY = my + Math.sin(turnRad * 0.5 + legIndex) * Math.min(8, chordLen * 0.06);
  const ctrlZ = mz + nz * chordLen * deflectionScale;

  const points: Array<[number, number, number]> = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const inv = 1 - t;
    const x = inv * inv * fromPos[0] + 2 * inv * t * ctrlX + t * t * toPos[0];
    const y = inv * inv * fromPos[1] + 2 * inv * t * ctrlY + t * t * toPos[1];
    const z = inv * inv * fromPos[2] + 2 * inv * t * ctrlZ + t * t * toPos[2];
    points.push([Number(x.toFixed(3)), Number(y.toFixed(3)), Number(z.toFixed(3))]);
  }
  return points;
}

export function getSlingshotPresetMeta(presetId: SlingshotPresetId): SlingshotPresetMeta {
  return SLINGSHOT_PRESETS.find((p) => p.id === presetId) ?? SLINGSHOT_PRESETS[0];
}

/**
 * Solves a multi-planet patched-conic gravity-assist trajectory sequence.
 * Computes turning angle δ = 2 * asin(1 / (1 + rp * v_inf^2 / μ)), Δv gain, flight time,
 * 3D trajectory arcs, and surface/ring collision safety checks.
 */
export function solveGravityAssistSequence(
  presetId: SlingshotPresetId,
  flybyAltitudeRadii: number
): GravityAssistSolution {
  const preset = getSlingshotPresetMeta(presetId);
  const rpRadii = clampAltitudeRp(flybyAltitudeRadii);
  const angles = PRESET_EPOCH_ANGLES_RAD[preset.id];

  const nodePositions: Array<[number, number, number]> = preset.sequence.map((bodyId, idx) =>
    getEpochPosition(bodyId, angles[idx] ?? idx * 1.1, idx, rpRadii)
  );

  const encounters: GravityAssistEncounter[] = [];
  let collisionWarning = false;
  let collisionReasonVi: string | null = null;
  let collisionReasonEn: string | null = null;

  // Intermediate flyby bodies (plus final Sun perihelion Oberth encounter for solar_oberth)
  const lastFlybyIdx =
    preset.id === 'solar_oberth' ? preset.sequence.length - 1 : preset.sequence.length - 2;

  for (let i = 1; i <= lastFlybyIdx; i++) {
    const bodyId = preset.sequence[i];
    const prevBodyId = preset.sequence[i - 1];
    const meta = BODY_ASTRO_META[bodyId] ?? BODY_ASTRO_META.jupiter;

    const vInf = computeTransferVInfKms(prevBodyId, bodyId, preset.baseVInfKms);
    const rpKm = rpRadii * meta.radiusKm;
    const eHyp = 1 + (rpKm * vInf * vInf) / meta.muKm3S2;
    const turnRad = 2 * Math.asin(Math.min(1, 1 / Math.max(1.0001, eHyp)));
    const turnAngleDeg = (turnRad * 180) / Math.PI;

    let deltaVGainKms = 2 * vInf * Math.sin(turnRad * 0.5);
    if (bodyId === 'sun' && preset.id === 'solar_oberth') {
      // Oberth burn magnification near solar periapsis
      const vPeri = Math.sqrt(vInf * vInf + (2 * meta.muKm3S2) / rpKm);
      const oberthBoost = Math.max(0, (vPeri - vInf) * 0.085);
      deltaVGainKms += oberthBoost;
    }

    const belowSurfaceLimit = rpRadii < SAFE_PERIAPSIS_MIN_RP;
    const inRingZone =
      meta.ringZoneRp !== null &&
      rpRadii >= meta.ringZoneRp[0] &&
      rpRadii <= meta.ringZoneRp[1];
    const collisionRisk = belowSurfaceLimit || inRingZone;

    if (collisionRisk && !collisionWarning) {
      collisionWarning = true;
      if (belowSurfaceLimit) {
        collisionReasonVi = `Cảnh báo va chạm: cận điểm ${rpRadii.toFixed(2)} Rp nhỏ hơn ngưỡng an toàn ${SAFE_PERIAPSIS_MIN_RP} Rp tại ${meta.nameVi}.`;
        collisionReasonEn = `Collision warning: flyby periapsis ${rpRadii.toFixed(2)} Rp is below the ${SAFE_PERIAPSIS_MIN_RP} Rp clearance limit at ${meta.nameEn}.`;
      } else if (meta.ringZoneRp) {
        collisionReasonVi = `Cảnh báo cắt vành đai: cận điểm ${rpRadii.toFixed(2)} Rp đi xuyên vùng vành đai ${meta.nameVi} (${meta.ringZoneRp[0]}–${meta.ringZoneRp[1]} Rp).`;
        collisionReasonEn = `Ring-crossing hazard: periapsis ${rpRadii.toFixed(2)} Rp intersects ${meta.nameEn}'s main ring zone (${meta.ringZoneRp[0]}–${meta.ringZoneRp[1]} Rp).`;
      }
    }

    encounters.push({
      bodyId,
      nameVi: meta.nameVi,
      nameEn: meta.nameEn,
      periapsisRadii: Number(rpRadii.toFixed(2)),
      periapsisKm: Math.round(rpKm),
      vInfinityKms: Number(vInf.toFixed(2)),
      turnAngleDeg: Number(turnAngleDeg.toFixed(2)),
      deltaVGainKms: Number(deltaVGainKms.toFixed(2)),
      collisionRisk,
      ringHazard: inRingZone,
      position: nodePositions[i],
    });
  }

  const legs: GravityAssistLeg[] = [];
  let totalDays = 0;

  for (let i = 0; i < preset.sequence.length - 1; i++) {
    const fromId = preset.sequence[i];
    const toId = preset.sequence[i + 1];
    const r1AU = BODY_ASTRO_META[fromId]?.orbitAU ?? 1.0;
    const r2AU = BODY_ASTRO_META[toId]?.orbitAU ?? 5.204;

    // Outgoing encounter determines turning angle & boosted post-flyby speed for leg i
    const outgoingEncounter = encounters[i - 1] ?? null;
    const legTurnAngleDeg = outgoingEncounter ? outgoingEncounter.turnAngleDeg : 0;
    const legDeltaVKms = outgoingEncounter ? outgoingEncounter.deltaVGainKms : preset.launchDeltaVKms;
    const vInf = computeTransferVInfKms(fromId, toId, preset.baseVInfKms);

    const aKm = 0.5 * (Math.max(0.2, r1AU) + Math.max(0.2, r2AU)) * AU_KM;
    const hohmannDays = (Math.PI * Math.sqrt(Math.pow(aKm, 3) / MU_SUN_KM3_S2)) / SECONDS_PER_DAY;
    // Higher turning angle / Oberth slingshot trims hyperbolic transit time on outgoing legs
    const speedFactor = outgoingEncounter
      ? Math.max(0.42, 0.92 - (outgoingEncounter.turnAngleDeg / 180) * 0.34)
      : 0.72;
    const flightDays = Math.round(
      fromId === toId ? 365.25 : Math.max(110, hohmannDays * speedFactor)
    );
    totalDays += flightDays;

    const points = buildCurvedLegPoints(
      nodePositions[i],
      nodePositions[i + 1],
      legTurnAngleDeg,
      i
    );

    legs.push({
      fromId,
      toId,
      points,
      turnAngleDeg: Number(legTurnAngleDeg.toFixed(2)),
      deltaVKms: Number(legDeltaVKms.toFixed(2)),
      flightDays,
      vInfinityKms: Number(vInf.toFixed(2)),
    });
  }

  const deltaVGainKms = encounters.reduce((sum, enc) => sum + enc.deltaVGainKms, 0);
  const primaryEncounter =
    encounters.find((e) => e.bodyId === 'jupiter') ?? encounters[0] ?? null;
  const primaryTurnAngleDeg = primaryEncounter ? primaryEncounter.turnAngleDeg : 0;

  // Propulsive mission Δv = launch Δv + post-launch deep-space / capture maneuvers minus assist savings (bounded positive)
  const rawPropulsive = Math.max(
    preset.launchDeltaVKms * 0.45,
    preset.launchDeltaVKms + 4.2 - deltaVGainKms * 0.14
  );

  return {
    presetId: preset.id,
    flybyAltitudeRadii: Number(rpRadii.toFixed(2)),
    sequence: [...preset.sequence],
    encounters,
    legs,
    primaryTurnAngleDeg: Number(primaryTurnAngleDeg.toFixed(2)),
    deltaVGainKms: Number(deltaVGainKms.toFixed(2)),
    totalDeltaVKms: Number(rawPropulsive.toFixed(2)),
    days: totalDays,
    collisionWarning,
    launchAllowed: !collisionWarning,
    collisionReasonVi,
    collisionReasonEn,
  };
}
