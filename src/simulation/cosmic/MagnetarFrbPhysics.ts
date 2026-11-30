function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export const SCHWINGER_B_FIELD_GAUSS = 4.414e13;

export interface MagnetarFrbState {
  log10B: number;
  bFieldGauss: number;
  schwingerRatio: number;
  twistDeg: number;
  dispersionMeasure: number;
  alfvenLuminosityErgS: number;
  burstEnergyErg: number;
  sweepDelayMs: number;
  isSuperCritical: boolean;
}

export function computeFrbArrivalDelayMs(freqMHz: number, dmPcCm3: number): number {
  const f = clamp(freqMHz, 150, 8000, 400);
  const dm = clamp(dmPcCm3, 50, 2500, 500);
  const refFreqMHz = 1600;
  // Standard cold-plasma dispersion constant: 4.1488e6 ms * MHz^2 * pc^-1 * cm^3
  return 4.1488e6 * dm * (1 / (f * f) - 1 / (refFreqMHz * refFreqMHz));
}

export function evaluateMagnetarFrb(
  log10BInput: number,
  twistDegInput: number,
  dmInput: number
): MagnetarFrbState {
  const log10B = clamp(log10BInput, 13.5, 15.3, 14.8);
  const twistDeg = clamp(twistDegInput, 0, 90, 42);
  const dispersionMeasure = clamp(dmInput, 50, 2500, 520);

  const bFieldGauss = Math.pow(10, log10B);
  const schwingerRatio = bFieldGauss / SCHWINGER_B_FIELD_GAUSS;
  const twistSin = Math.sin((twistDeg * Math.PI) / 180);
  const alfvenLuminosityErgS =
    1e42 * Math.pow(bFieldGauss / 1e14, 2) * (0.25 + 1.4 * twistSin * twistSin);
  const burstEnergyErg = 3.5e39 * Math.pow(bFieldGauss / 1e14, 1.5) * (0.4 + 2.2 * twistSin);
  const sweepDelayMs = computeFrbArrivalDelayMs(300, dispersionMeasure);

  return {
    log10B,
    bFieldGauss,
    schwingerRatio,
    twistDeg,
    dispersionMeasure,
    alfvenLuminosityErgS,
    burstEnergyErg,
    sweepDelayMs,
    isSuperCritical: schwingerRatio >= 1.0,
  };
}
