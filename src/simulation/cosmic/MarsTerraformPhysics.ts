function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export interface MarsTerraformState {
  years: number;
  pressureMbar: number;
  tempC: number;
  oceanPct: number;
  oxygenPct: number;
  vegetationPct: number;
  habitabilityPct: number;
  iceCapScale: number;
}

export function evaluateMarsTerraform(input: {
  years: number;
  mirrors: boolean;
  ghg: boolean;
  comets: boolean;
}): MarsTerraformState {
  const years = clamp(input.years, 0, 1000, 0);
  const t = years / 1000;

  const mirrorFactor = input.mirrors ? 1.0 : 0.25;
  const ghgFactor = input.ghg ? 1.0 : 0.3;
  const cometFactor = input.comets ? 1.0 : 0.2;

  const thermalBoost = 0.45 * mirrorFactor + 0.55 * ghgFactor;
  const pressureMbar = Math.round(6 + 960 * Math.pow(t, 0.92) * (0.35 * mirrorFactor + 0.45 * ghgFactor + 0.2 * cometFactor));
  const tempC = Number((-63 + 80 * Math.pow(t, 0.58) * thermalBoost).toFixed(1));
  const liquidUnlock = Math.max(0, Math.min(1, (tempC + 22) / 36));
  const oceanPct = Number((46 * Math.pow(t, 0.85) * liquidUnlock * (0.3 + 0.7 * cometFactor)).toFixed(1));
  const oxygenPct = Number((0.13 + 20.6 * Math.pow(Math.max(0, t - 0.15) / 0.85, 1.35) * liquidUnlock * ghgFactor).toFixed(1));
  const vegetationPct = Number((38 * Math.pow(Math.max(0, t - 0.28) / 0.72, 1.2) * liquidUnlock * (0.5 + 0.5 * cometFactor)).toFixed(1));
  const habitabilityPct = Math.round(
    Math.min(
      100,
      Math.max(
        0,
        (pressureMbar / 950) * 32 +
          Math.max(0, (tempC + 40) / 56) * 28 +
          (oceanPct / 45) * 20 +
          (oxygenPct / 20) * 20
      )
    )
  );
  const iceCapScale = Number(Math.max(0.18, 1.0 - t * 0.78 * mirrorFactor).toFixed(3));

  return {
    years,
    pressureMbar,
    tempC,
    oceanPct,
    oxygenPct,
    vegetationPct,
    habitabilityPct,
    iceCapScale,
  };
}
