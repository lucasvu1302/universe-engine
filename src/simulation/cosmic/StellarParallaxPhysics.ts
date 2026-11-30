import { CONSTELLATION_SPECS } from '@/data/starCatalog';

/**
 * Pure deterministic 3D Hipparcos Star Parallax & Constellation Perspective Physics (Wave 10 #5).
 * Moves the observer across 0..250 pc along the horizontal tangent vector orthogonal
 * to each constellation's central (raHours, decDeg) sightline.
 */

export type ParallaxDepthMode = 'true' | 'sqrt';

export interface ParallaxStarPoint {
  index: number;
  ra: number;
  dec: number;
  color: string;
  distancePc: number;
  distanceLy: number;
  parallaxMas: number;
  xScene: number;
  yScene: number;
  zScene: number;
  dirX: number;
  dirY: number;
  dirZ: number;
}

export interface Constellation3DLayout {
  constellationId: string;
  labelVi: string;
  labelEn: string;
  observerOffsetPc: number;
  stars: ParallaxStarPoint[];
  segments: Array<{ aIdx: number; bIdx: number }>;
  minDistPc: number;
  maxDistPc: number;
  meanDistPc: number;
}

function raDecDistToGalacticVector(
  raHours: number,
  decDeg: number,
  distPc: number
): [number, number, number] {
  const raRad = (raHours * 15.0 * Math.PI) / 180;
  const decRad = (decDeg * Math.PI) / 180;
  const cosDec = Math.cos(decRad);
  return [
    distPc * cosDec * Math.cos(raRad),
    distPc * Math.sin(decRad),
    distPc * cosDec * Math.sin(raRad),
  ];
}

/**
 * Computes 3D star coordinates and shifted constellation line-segment perspective
 * when the observer departs Sol along the horizontal tangent vector orthogonal to (raHours, decDeg).
 */
export function computeConstellation3DPositions(
  constellationId: string,
  observerOffsetPc: number,
  annualPhaseRad: number = 0,
  depthScaleMode: ParallaxDepthMode = 'sqrt'
): Constellation3DLayout {
  const spec =
    CONSTELLATION_SPECS.find((c) => c.id === constellationId) ?? CONSTELLATION_SPECS[0];

  const offsetPc = Number.isFinite(observerOffsetPc)
    ? Math.max(0, Math.min(250, observerOffsetPc))
    : 0;
  const annPhase = Number.isFinite(annualPhaseRad) ? annualPhaseRad : 0;

  // Orthonormal basis anchored on constellation central sightline f = (raHours, decDeg)
  const [fx, fy, fz] = raDecDistToGalacticVector(spec.raHours, spec.decDeg, 1.0);
  // Orthogonal horizontal right-hand tangent vector: normalize(cross((0, 1, 0), f))
  let rx = fz;
  let rz = -fx;
  const rLen = Math.hypot(rx, rz);
  if (rLen > 1e-6) {
    rx /= rLen;
    rz /= rLen;
  } else {
    rx = 1;
    rz = 0;
  }
  const ry = 0;

  // True orthogonal up vector u = cross(f, r)
  const ux = fy * rz - fz * ry;
  const uy = fz * rx - fx * rz;
  const uz = fx * ry - fy * rx;

  // Map observer displacement (lateral along +r + annual 6-month Earth baseline oscillation)
  const obsLatPc = offsetPc + Math.cos(annPhase) * 0.45;
  const obsVertPc = Math.sin(annPhase) * 0.12;

  let minDistPc = Number.POSITIVE_INFINITY;
  let maxDistPc = 0;
  let distSum = 0;

  const stars: ParallaxStarPoint[] = spec.featuredStars.map((st, idx) => {
    const rawPc = Number.isFinite(st.distancePc) && (st.distancePc ?? 0) > 0 ? (st.distancePc as number) : 80;
    minDistPc = Math.min(minDistPc, rawPc);
    maxDistPc = Math.max(maxDistPc, rawPc);
    distSum += rawPc;

    const effDistPc = depthScaleMode === 'sqrt' ? Math.sqrt(rawPc) * 14.0 : rawPc;
    const [sx, sy, sz] = raDecDistToGalacticVector(st.ra, st.dec, effDistPc);

    // Express relative vector from observer in constellation-aligned scene basis
    // Wait: we project relative vector onto (right, up, forward) so Sol/constellation centers cleanly!
    const relX = sx - rx * obsLatPc - ux * obsVertPc;
    const relY = sy - ry * obsLatPc - uy * obsVertPc;
    const relZ = sz - rz * obsLatPc - uz * obsVertPc;

    const localRight = relX * rx + relY * ry + relZ * rz;
    const localUp = relX * ux + relY * uy + relZ * uz;
    const localDepth = relX * fx + relY * fy + relZ * fz;

    const sceneScale = depthScaleMode === 'sqrt' ? 0.045 : 0.032;
    const xScene = Number((localRight * sceneScale).toFixed(4));
    const yScene = Number((localUp * sceneScale).toFixed(4));
    const zScene = Number((-localDepth * sceneScale).toFixed(4));

    const relMag = Math.max(1e-5, Math.hypot(localRight, localUp, localDepth));
    return {
      index: idx,
      ra: st.ra,
      dec: st.dec,
      color: st.color,
      distancePc: Number(rawPc.toFixed(1)),
      distanceLy: Number((rawPc * 3.26156).toFixed(1)),
      parallaxMas: Number((1000 / rawPc).toFixed(2)),
      xScene,
      yScene,
      zScene,
      dirX: Number((localRight / relMag).toFixed(5)),
      dirY: Number((localUp / relMag).toFixed(5)),
      dirZ: Number((localDepth / relMag).toFixed(5)),
    };
  });

  const findNearestStarIdx = (ra: number, dec: number): number => {
    let bestIdx = 0;
    let bestD = Number.POSITIVE_INFINITY;
    for (let i = 0; i < stars.length; i++) {
      const dRa = stars[i].ra - ra;
      const dDec = (stars[i].dec - dec) / 15.0;
      const d = dRa * dRa + dDec * dDec;
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const segments = spec.pairs.map(([a, b]) => ({
    aIdx: findNearestStarIdx(a[0], a[1]),
    bIdx: findNearestStarIdx(b[0], b[1]),
  }));

  return {
    constellationId: spec.id,
    labelVi: spec.labelVi,
    labelEn: spec.labelEn,
    observerOffsetPc: offsetPc,
    stars,
    segments,
    minDistPc: Number((minDistPc === Number.POSITIVE_INFINITY ? 0 : minDistPc).toFixed(1)),
    maxDistPc: Number(maxDistPc.toFixed(1)),
    meanDistPc: Number((distSum / Math.max(1, stars.length)).toFixed(1)),
  };
}
