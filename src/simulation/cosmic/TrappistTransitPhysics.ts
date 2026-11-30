import type { TrappistPlanetId } from '@/stores/useAppStore';

export interface TrappistPlanetSpec {
  id: TrappistPlanetId;
  name: string;
  orbitRadiusVisual: number;
  orbitalPeriodDays: number;
  radiusEarth: number;
  eqTempK: number;
  inHabitableZone: boolean;
  colorHex: string;
  atmosphere: {
    h2o: number;
    co2: number;
    ch4: number;
    o2: number;
  };
  noteVi: string;
  noteEn: string;
}

export const TRAPPIST_PLANETS: readonly TrappistPlanetSpec[] = [
  {
    id: 'b',
    name: 'TRAPPIST-1b',
    orbitRadiusVisual: 4.2,
    orbitalPeriodDays: 1.51,
    radiusEarth: 1.12,
    eqTempK: 400,
    inHabitableZone: false,
    colorHex: '#b45309',
    atmosphere: { h2o: 4, co2: 18, ch4: 2, o2: 1 },
    noteVi: 'Đá núi lửa khô nóng, JWST cho thấy gần như không có khí quyển dày.',
    noteEn: 'Scorched bare rock; JWST thermal emission indicates minimal atmosphere.',
  },
  {
    id: 'c',
    name: 'TRAPPIST-1c',
    orbitRadiusVisual: 5.7,
    orbitalPeriodDays: 2.42,
    radiusEarth: 1.1,
    eqTempK: 342,
    inHabitableZone: false,
    colorHex: '#d97706',
    atmosphere: { h2o: 8, co2: 26, ch4: 5, o2: 6 },
    noteVi: 'Tương tự Sao Kim cỡ Trái Đất với bầu khí quyển mỏng giàu oxy/CO₂.',
    noteEn: 'Venus-sized rocky world with tenuous oxygen/CO₂ envelope.',
  },
  {
    id: 'd',
    name: 'TRAPPIST-1d',
    orbitRadiusVisual: 7.4,
    orbitalPeriodDays: 4.05,
    radiusEarth: 0.79,
    eqTempK: 288,
    inHabitableZone: true,
    colorHex: '#38bdf8',
    atmosphere: { h2o: 56, co2: 38, ch4: 18, o2: 24 },
    noteVi: 'Rìa trong Vùng Ở Được, có thể giữ nước lỏng quanh dải hoàng hôn vĩnh cửu.',
    noteEn: 'Inner habitable edge; terminator band may host liquid surface water.',
  },
  {
    id: 'e',
    name: 'TRAPPIST-1e',
    orbitRadiusVisual: 9.4,
    orbitalPeriodDays: 6.1,
    radiusEarth: 0.92,
    eqTempK: 251,
    inHabitableZone: true,
    colorHex: '#10b981',
    atmosphere: { h2o: 86, co2: 44, ch4: 32, o2: 52 },
    noteVi: 'Ứng viên hàng đầu cho sự sống: lõi sắt đặc, đại dương lỏng và bầu trời có 6 hành tinh láng giềng.',
    noteEn: 'Prime habitable candidate: dense iron core, global oceans & huge neighbor worlds in the sky.',
  },
  {
    id: 'f',
    name: 'TRAPPIST-1f',
    orbitRadiusVisual: 11.7,
    orbitalPeriodDays: 9.21,
    radiusEarth: 1.04,
    eqTempK: 219,
    inHabitableZone: true,
    colorHex: '#0ea5e9',
    atmosphere: { h2o: 72, co2: 58, ch4: 26, o2: 28 },
    noteVi: 'Thế giới đại dương băng giàu nước, có khả năng duy trì biển lỏng nhờ hiệu ứng nhà kính.',
    noteEn: 'Water-rich ocean/ice world sustained by greenhouse warming.',
  },
  {
    id: 'g',
    name: 'TRAPPIST-1g',
    orbitRadiusVisual: 14.1,
    orbitalPeriodDays: 12.35,
    radiusEarth: 1.13,
    eqTempK: 199,
    inHabitableZone: true,
    colorHex: '#6366f1',
    atmosphere: { h2o: 64, co2: 68, ch4: 34, o2: 14 },
    noteVi: 'Hành tinh lớn nhất trong hệ, nằm ở rìa ngoài Vùng Ở Được.',
    noteEn: 'Largest world in the system, orbiting near the outer habitable boundary.',
  },
  {
    id: 'h',
    name: 'TRAPPIST-1h',
    orbitRadiusVisual: 16.9,
    orbitalPeriodDays: 18.77,
    radiusEarth: 0.75,
    eqTempK: 173,
    inHabitableZone: false,
    colorHex: '#94a3b8',
    atmosphere: { h2o: 22, co2: 15, ch4: 48, o2: 4 },
    noteVi: 'Thế giới băng đá xa nhất kiểu Europa với đại dương ngầm dưới vỏ băng.',
    noteEn: 'Cryogenic outer ice world potentially harboring a subsurface ocean.',
  },
] as const;

export interface TrappistTransitState {
  planetId: TrappistPlanetId;
  phase: number;
  fluxNormalized: number;
  dipPpm: number;
  inTransit: boolean;
}

/**
 * Lightweight non-React module telemetry ref updated by TrappistSystemScene
 * so the HUD Kepler transit light-curve stays synced with the real 3D orbit (INV1).
 */
export const trappistLiveTelemetry = {
  phase: 0.5,
};

export function evaluateTrappistTransit(planetId: string, phaseInput: number): TrappistTransitState {
  const spec = TRAPPIST_PLANETS.find((p) => p.id === planetId) ?? TRAPPIST_PLANETS[3];
  const rawPhase = Number.isFinite(phaseInput) ? ((phaseInput % 1) + 1) % 1 : 0.5;

  // Star radius ~0.1192 R_sun (~13.0 R_earth) -> real geometric transit depth (Rp / Rs)^2 ~ 0.45%–0.76%
  const starRadiusEarth = 13.0;
  const maxDepth = Math.pow(spec.radiusEarth / starRadiusEarth, 2); // ~0.0050 for TRAPPIST-1e
  const halfDuration = 0.095;
  const distFromMid = Math.abs(rawPhase - 0.5);

  let dip = 0;
  if (distFromMid < halfDuration) {
    // Limb-darkened U-shaped transit trough
    const u = distFromMid / halfDuration;
    const limbProfile = Math.sqrt(Math.max(0, 1 - u * u));
    dip = maxDepth * (0.28 + 0.72 * limbProfile);
  }

  const fluxNormalized = Number(Math.max(0.95, 1.0 - dip).toFixed(5));
  return {
    planetId: spec.id,
    phase: rawPhase,
    fluxNormalized,
    dipPpm: Math.round(dip * 1e6),
    inTransit: dip > 1e-5,
  };
}
