function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export interface RelativityState {
  velocityC: number;
  radiusRs: number;
  lorentzGamma: number;
  gravTimeFactor: number;
  combinedShipRate: number;
  earthYearsPerShipHour: number;
  dopplerBlueShift: number;
  einsteinRadiusNorm: number;
  lensOffset: number;
}

export function evaluateRelativity(
  velocityCInput: number,
  radiusRsInput: number,
  lensOffsetInput = 0.14
): RelativityState {
  const velocityC = clamp(velocityCInput, 0, 0.9999, 0.85);
  const radiusRs = clamp(radiusRsInput, 1.01, 20, 3.5);
  const lensOffset = clamp(lensOffsetInput, -1.5, 1.5, 0.14);

  const lorentzGamma = 1 / Math.sqrt(Math.max(1e-8, 1 - velocityC * velocityC));
  const gravTimeFactor = Math.sqrt(Math.max(1e-4, 1 - 1 / radiusRs));
  // Ship proper time elapsed per 1 second of distant Earth coordinate time
  const combinedShipRate = gravTimeFactor / lorentzGamma;
  const earthHoursPerShipHour = 1 / Math.max(1e-6, combinedShipRate);
  const earthYearsPerShipHour = Number((earthHoursPerShipHour / 8766).toFixed(5));
  const dopplerBlueShift = Number(Math.sqrt((1 + velocityC) / Math.max(1e-5, 1 - velocityC)).toFixed(2));
  const einsteinRadiusNorm = Number(Math.min(0.46, 0.14 + 0.42 / Math.sqrt(radiusRs)).toFixed(3));

  return {
    velocityC,
    radiusRs,
    lorentzGamma: Number(lorentzGamma.toFixed(3)),
    gravTimeFactor: Number(gravTimeFactor.toFixed(4)),
    combinedShipRate: Number(combinedShipRate.toFixed(5)),
    earthYearsPerShipHour,
    dopplerBlueShift,
    einsteinRadiusNorm,
    lensOffset,
  };
}
