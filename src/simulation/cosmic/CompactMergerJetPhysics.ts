/**
 * Pure deterministic physics models for Kilonova r-process, Quasar AGN Relativistic Jets,
 * and Roche Tidal Disruption. 100% offline, zero external dependencies, NaN/Inf guarded.
 */

export interface KilonovaState {
  daysAfterMerger: number;
  lanthanideFraction: number;
  ejectaMassSolar: number;
  temperatureK: number;
  bolometricLuminosityErgS: number;
  colorShiftBlueToRed: number; // 0 (hot blue polar) -> 1 (cool infrared lanthanide)
  blueToRedHex: string;
  rProcessGoldEarthMasses: number;
  rProcessPlatinumEarthMasses: number;
  jetOpeningAngleDeg: number;
  peakBand: 'UV / Optical Blue' | 'Optical Yellow-Red' | 'Near-Infrared (Lanthanide)';
}

/**
 * Evaluates a Binary Neutron Star (GW170817-like) Kilonova optical-to-infrared transition
 * and heavy r-process nucleosynthesis yield.
 */
export function evaluateKilonova(
  daysAfterMerger: number,
  lanthanideFraction: number,
  ejectaMassSolar: number
): KilonovaState {
  const t = Math.max(0.05, Number.isFinite(daysAfterMerger) ? daysAfterMerger : 1.0);
  const fLan = Math.min(1, Math.max(0.02, Number.isFinite(lanthanideFraction) ? lanthanideFraction : 0.4));
  const mEj = Math.min(0.15, Math.max(0.005, Number.isFinite(ejectaMassSolar) ? ejectaMassSolar : 0.05));

  // Cooling curve T(t) drops faster when opacity (lanthanide fraction) is high
  const opacityPenalty = 1 + fLan * 1.4;
  const temperatureK = Math.max(1200, Math.round(9800 * Math.pow(t, -0.45) / Math.pow(opacityPenalty, 0.35)));
  const colorShiftBlueToRed = Math.min(1, Math.max(0, 1 - (temperatureK - 1800) / 7200));

  // Radioactively powered r-process luminosity ~ t^-1.3 scaled by ejecta mass
  const bolometricLuminosityErgS = (mEj / 0.05) * 1.1e42 * Math.pow(t, -1.28);

  // Heavy r-process yields (~1.2% ejecta turns into Au + ~2.1% Pt group scaled by neutron-richness)
  const earthMassesTotal = mEj * 332946;
  const rProcessGoldEarthMasses = Number((earthMassesTotal * 0.00018 * (0.4 + fLan)).toFixed(1));
  const rProcessPlatinumEarthMasses = Number((earthMassesTotal * 0.00031 * (0.4 + fLan)).toFixed(1));

  let peakBand: KilonovaState['peakBand'] = 'UV / Optical Blue';
  let blueToRedHex = '#60a5fa';
  if (colorShiftBlueToRed > 0.65) {
    peakBand = 'Near-Infrared (Lanthanide)';
    blueToRedHex = '#ef4444';
  } else if (colorShiftBlueToRed > 0.32) {
    peakBand = 'Optical Yellow-Red';
    blueToRedHex = '#f59e0b';
  }

  return {
    daysAfterMerger: Number(t.toFixed(2)),
    lanthanideFraction: Number(fLan.toFixed(2)),
    ejectaMassSolar: Number(mEj.toFixed(3)),
    temperatureK,
    bolometricLuminosityErgS,
    colorShiftBlueToRed: Number(colorShiftBlueToRed.toFixed(3)),
    blueToRedHex,
    rProcessGoldEarthMasses,
    rProcessPlatinumEarthMasses,
    jetOpeningAngleDeg: 14,
    peakBand,
  };
}

export interface QuasarJetState {
  betaC: number;
  viewingAngleDeg: number;
  blackHoleMassSolarBil: number;
  lorentzGamma: number;
  dopplerApproaching: number;
  dopplerReceding: number;
  apparentBetaC: number;
  fluxBoostRatio: number;
  classification: 'Blazar' | 'Quasar' | 'Radio Galaxy';
}

/**
 * Computes relativistic Doppler boosting, counter-jet dimming ratio, and apparent
 * superluminal transverse speed beta_app = (beta sin theta) / (1 - beta cos theta).
 */
export function evaluateQuasarJet(
  betaC: number,
  viewingAngleDeg: number,
  blackHoleMassSolarBil: number
): QuasarJetState {
  const beta = Math.min(0.999, Math.max(0.1, Number.isFinite(betaC) ? betaC : 0.95));
  const thetaDeg = Math.min(90, Math.max(0.25, Number.isFinite(viewingAngleDeg) ? viewingAngleDeg : 6));
  const mbh = Math.min(50, Math.max(0.1, Number.isFinite(blackHoleMassSolarBil) ? blackHoleMassSolarBil : 2.5));

  const thetaRad = (thetaDeg * Math.PI) / 180;
  const cosT = Math.cos(thetaRad);
  const sinT = Math.sin(thetaRad);

  const lorentzGamma = 1 / Math.sqrt(Math.max(1e-6, 1 - beta * beta));
  const denomApproach = Math.max(1e-4, 1 - beta * cosT);
  const denomRecede = Math.max(1e-4, 1 + beta * cosT);

  const dopplerApproaching = 1 / (lorentzGamma * denomApproach);
  const dopplerReceding = 1 / (lorentzGamma * denomRecede);
  const apparentBetaC = (beta * sinT) / denomApproach;

  // Continuum jet flux scales ~ delta^(3 + alpha), alpha ≈ 0.7
  const fluxBoostRatio = Math.pow(dopplerApproaching / dopplerReceding, 3.7);

  let classification: QuasarJetState['classification'] = 'Radio Galaxy';
  if (thetaDeg <= 12) {
    classification = 'Blazar';
  } else if (thetaDeg <= 45) {
    classification = 'Quasar';
  }

  return {
    betaC: Number(beta.toFixed(3)),
    viewingAngleDeg: Number(thetaDeg.toFixed(1)),
    blackHoleMassSolarBil: Number(mbh.toFixed(2)),
    lorentzGamma: Number(lorentzGamma.toFixed(2)),
    dopplerApproaching: Number(dopplerApproaching.toFixed(2)),
    dopplerReceding: Number(dopplerReceding.toFixed(4)),
    apparentBetaC: Number(apparentBetaC.toFixed(2)),
    fluxBoostRatio: Number(Math.min(999999, fluxBoostRatio).toFixed(1)),
    classification,
  };
}

export interface RocheTidalState {
  rocheLimitRadii: number;
  orbitalDistanceRadii: number;
  disruptionRatio: number; // orbitalDistanceRadii / rocheLimitRadii (< 1.0 => disrupted)
  elongationAxisRatio: number;
  ringParticleSpread: number;
  status: 'Intact Moon' | 'Tidal Deformation' | 'Catastrophic Ring Disruption';
}

/**
 * Evaluates fluid Roche Limit d_Roche ≈ 2.44 * R_primary * (rho_primary / rho_moon)^(1/3).
 */
export function evaluateRocheTidal(
  primaryDensityKgM3: number,
  satelliteDensityKgM3: number,
  orbitalDistanceRadii: number
): RocheTidalState {
  const rhoP = Math.max(100, Number.isFinite(primaryDensityKgM3) ? primaryDensityKgM3 : 687);
  const rhoS = Math.max(100, Number.isFinite(satelliteDensityKgM3) ? satelliteDensityKgM3 : 930);
  const d = Math.min(5.0, Math.max(1.15, Number.isFinite(orbitalDistanceRadii) ? orbitalDistanceRadii : 2.2));

  const rocheLimitRadii = 2.44 * Math.cbrt(rhoP / rhoS);
  const disruptionRatio = d / rocheLimitRadii;

  let status: RocheTidalState['status'] = 'Intact Moon';
  if (disruptionRatio < 1.0) {
    status = 'Catastrophic Ring Disruption';
  } else if (disruptionRatio < 1.28) {
    status = 'Tidal Deformation';
  }

  const elongationAxisRatio =
    disruptionRatio < 1.0
      ? Number((2.6 + (1 - disruptionRatio) * 4.5).toFixed(2))
      : Number((1 + Math.max(0, 1.5 - disruptionRatio) * 1.4).toFixed(2));

  const ringParticleSpread =
    disruptionRatio < 1.0 ? Math.min(1, (1 - disruptionRatio) * 2.4 + 0.35) : Math.max(0, (1.28 - disruptionRatio) * 1.1);

  return {
    rocheLimitRadii: Number(rocheLimitRadii.toFixed(2)),
    orbitalDistanceRadii: Number(d.toFixed(2)),
    disruptionRatio: Number(disruptionRatio.toFixed(2)),
    elongationAxisRatio,
    ringParticleSpread: Number(ringParticleSpread.toFixed(2)),
    status,
  };
}
