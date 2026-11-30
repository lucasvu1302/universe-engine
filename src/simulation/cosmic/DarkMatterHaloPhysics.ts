export interface RotationCurveSample {
  radiusKpc: number;
  totalKms: number;
  baryonicKms: number;
  darkHaloKms: number;
}

export interface DarkMatterHaloState {
  radiusKpc: number;
  totalKms: number;
  baryonicKms: number;
  darkHaloKms: number;
  darkHaloFraction: number;
  virialMass10Solar: number;
  concentration: number;
  curveSamples: RotationCurveSample[];
}

/**
 * Computes galactocentric circular speed from exponential baryonic disk + NFW Dark Matter Halo.
 * Masses are expressed in units of 10^10 Solar Masses.
 */
export function computeGalaxyRotationSpeedKms(
  radiusKpc: number,
  diskMass10Solar: number,
  haloVirialMass10Solar: number,
  concentration: number
): { totalKms: number; baryonicKms: number; darkHaloKms: number } {
  const r = Math.max(0.3, Number.isFinite(radiusKpc) ? radiusKpc : 8.0);
  const mDisk = Math.max(0.5, Number.isFinite(diskMass10Solar) ? diskMass10Solar : 6.0);
  const mVir = Math.max(5.0, Number.isFinite(haloVirialMass10Solar) ? haloVirialMass10Solar : 120.0);
  const c = Math.min(25, Math.max(3, Number.isFinite(concentration) ? concentration : 11));

  // G * (10^10 M_sun) / 1 kpc in (km/s)^2 ≈ 43007.1
  const G_UNIT = 43007.1;
  const rDisk = 3.2; // scale length kpc
  // Smooth inner disk enclosure: M_bary(<r) = M_disk * (1 - e^(-r/rDisk)*(1 + r/rDisk))
  const uDisk = r / rDisk;
  const mBaryEnclosed = mDisk * (1 - Math.exp(-uDisk) * (1 + uDisk));
  const vBarySq = (G_UNIT * mBaryEnclosed) / r;

  // NFW halo profile: R_s = R_vir / c (R_vir ~ 220 kpc scaled by M_vir^(1/3))
  const rVir = 220 * Math.cbrt(mVir / 120);
  const rScale = Math.max(2, rVir / c);
  const x = r / rScale;
  const norm = Math.log(1 + c) - c / (1 + c);
  const enclosedFactor = (Math.log(1 + x) - x / (1 + x)) / Math.max(1e-4, norm);
  const mHaloEnclosed = mVir * Math.max(0, enclosedFactor);
  const vHaloSq = (G_UNIT * mHaloEnclosed) / r;

  return {
    totalKms: Number(Math.sqrt(vBarySq + vHaloSq).toFixed(1)),
    baryonicKms: Number(Math.sqrt(vBarySq).toFixed(1)),
    darkHaloKms: Number(Math.sqrt(vHaloSq).toFixed(1)),
  };
}

export function evaluateDarkMatterHalo(
  radiusKpc: number,
  diskMass10Solar: number,
  haloVirialMass10Solar: number,
  concentration: number
): DarkMatterHaloState {
  const r = Math.max(0.3, Number.isFinite(radiusKpc) ? radiusKpc : 8.0);
  const mDisk = Math.max(0.5, Number.isFinite(diskMass10Solar) ? diskMass10Solar : 6.0);
  const mVir = Math.max(5.0, Number.isFinite(haloVirialMass10Solar) ? haloVirialMass10Solar : 120.0);
  const c = Math.min(25, Math.max(3, Number.isFinite(concentration) ? concentration : 11));

  const probe = computeGalaxyRotationSpeedKms(r, mDisk, mVir, c);
  const totalSq = Math.max(1e-4, probe.totalKms * probe.totalKms);
  const darkHaloFraction = Number(((probe.darkHaloKms * probe.darkHaloKms) / totalSq).toFixed(3));

  const radii = [1, 3, 5, 8, 12, 16, 20, 26, 32, 40];
  const curveSamples: RotationCurveSample[] = radii.map((rk) => {
    const s = computeGalaxyRotationSpeedKms(rk, mDisk, mVir, c);
    return { radiusKpc: rk, ...s };
  });

  return {
    radiusKpc: Number(r.toFixed(1)),
    ...probe,
    darkHaloFraction,
    virialMass10Solar: Number(mVir.toFixed(1)),
    concentration: Number(c.toFixed(1)),
    curveSamples,
  };
}
