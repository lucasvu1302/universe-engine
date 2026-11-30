import type { DefenseMethodId } from '@/stores/useAppStore';

function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export interface PlanetaryDefenseState {
  method: DefenseMethodId;
  leadDays: number;
  deltaVMms: number;
  missDistanceKm: number;
  outcome: 'SAFE' | 'IMPACT';
  deflectionAngleDeg: number;
}

const EARTH_SAFETY_RADIUS_KM = 6371 + 1200; // Earth radius + safe atmospheric buffer

export function evaluatePlanetaryDefense(
  method: DefenseMethodId,
  leadDaysInput: number
): PlanetaryDefenseState {
  const leadDays = clamp(leadDaysInput, 1, 365, 180);
  // Heavy planetary-defense delta-v imparted to Apophis-class asteroid (mm/s)
  const deltaVMms =
    method === 'kinetic_dart'
      ? 280
      : method === 'laser_ablation'
      ? 195
      : 105; // gravity tractor imparts steady gentler tug, requiring longer lead time

  // Orbital along-track displacement amplifies ~3x via Keplerian period shift: ds ≈ 3 * dv * T
  const leadSeconds = leadDays * 86400;
  const missDistanceKm = Math.round(3.0 * (deltaVMms * 1e-6) * leadSeconds * 10) / 10;
  const outcome: 'SAFE' | 'IMPACT' = missDistanceKm > EARTH_SAFETY_RADIUS_KM ? 'SAFE' : 'IMPACT';
  const deflectionAngleDeg = Number(Math.min(18, (missDistanceKm / 18000) * 8.5).toFixed(2));

  return {
    method,
    leadDays,
    deltaVMms,
    missDistanceKm,
    outcome,
    deflectionAngleDeg,
  };
}
