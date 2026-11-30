function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export type HeliosphereRegion =
  | 'SUPERSONIC_SOLAR_WIND'
  | 'HELIOSHEATH'
  | 'INTERSTELLAR_SPACE';

export interface HeliosphereCrossingState {
  probeAU: number;
  solarWindPressure: number;
  interstellarBField: number;
  terminationShockAU: number;
  heliopauseAU: number;
  hydrogenWallAU: number;
  solarWindSpeedKms: number;
  plasmaTempK: number;
  gcrFluxNorm: number;
  region: HeliosphereRegion;
}

export function evaluateHeliosphereCrossing(
  probeAUInput: number,
  solarWindPressureInput: number,
  interstellarBFieldInput: number
): HeliosphereCrossingState {
  const probeAU = clamp(probeAUInput, 10, 175, 132);
  const solarWindPressure = clamp(solarWindPressureInput, 0.4, 2.0, 1.0);
  const interstellarBField = clamp(interstellarBFieldInput, 0.2, 2.0, 0.5);

  const pressureScale = Math.sqrt(solarWindPressure / (0.5 + 0.5 * interstellarBField));
  const terminationShockAU = clamp(94 * pressureScale, 56, 128, 94);
  const heliopauseAU = clamp(121 * pressureScale, 74, 162, 121);
  const hydrogenWallAU = +(heliopauseAU * 1.18).toFixed(1);

  let region: HeliosphereRegion;
  let solarWindSpeedKms: number;
  let plasmaTempK: number;
  let gcrFluxNorm: number;

  if (probeAU < terminationShockAU) {
    region = 'SUPERSONIC_SOLAR_WIND';
    solarWindSpeedKms = 410 + 40 * Math.sqrt(solarWindPressure);
    plasmaTempK = 140000;
    gcrFluxNorm = 0.14 + 0.08 * (probeAU / terminationShockAU);
  } else if (probeAU < heliopauseAU) {
    region = 'HELIOSHEATH';
    const frac = (probeAU - terminationShockAU) / Math.max(1, heliopauseAU - terminationShockAU);
    solarWindSpeedKms = 135 * (1 - 0.65 * frac);
    plasmaTempK = 1150000;
    gcrFluxNorm = 0.24 + 0.22 * frac;
  } else {
    region = 'INTERSTELLAR_SPACE';
    solarWindSpeedKms = 26;
    plasmaTempK = 35000;
    const postFrac = Math.min(1, (probeAU - heliopauseAU) / 30);
    gcrFluxNorm = 0.85 + 0.15 * postFrac;
  }

  return {
    probeAU,
    solarWindPressure,
    interstellarBField,
    terminationShockAU: +terminationShockAU.toFixed(1),
    heliopauseAU: +heliopauseAU.toFixed(1),
    hydrogenWallAU,
    solarWindSpeedKms: Math.round(solarWindSpeedKms),
    plasmaTempK,
    gcrFluxNorm: +gcrFluxNorm.toFixed(3),
    region,
  };
}
