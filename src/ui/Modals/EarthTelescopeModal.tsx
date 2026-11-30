import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Sparkles, Telescope, X } from 'lucide-react';
import { useTranslation } from '@/i18n';
import {
  MESSIER_CATALOG,
  getMessierObjectById,
  type MessierObjectSpec,
} from '@/data/messierCatalog';
import {
  TELESCOPE_EYEPIECE_PRESETS,
  computeApparentSkyMetrics,
  type ApparentSkyMetrics,
  type EyepiecePresetId,
  type EyepiecePresetSpec,
  type SkyGeometryPreset,
} from '@/simulation/ephemeris/ApparentSkyPhysics';

export interface EarthTelescopeModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTargetId?: string;
  language?: 'vi' | 'en';
}

export interface TelescopeOpticalMoon {
  id: string;
  name: string;
  xOffsetRadii: number;
  yOffsetRadii: number;
  radiusPx: number;
  color: string;
}

export interface TelescopeCloudBelt {
  yNorm: number;
  heightNorm: number;
  color: string;
  alpha: number;
}

export interface TelescopeSaturnRingBand {
  id: 'C' | 'B' | 'cassini' | 'A';
  innerFactor: number;
  outerFactor: number;
  color: string;
  alpha: number;
}

export interface TelescopeMessierSpiralFeature {
  hasDustLanes: boolean;
  dustLaneIntensity: number;
  armCount: number;
  tiltDeg: number;
  hasCompanionCores: boolean;
}

export interface TelescopeMessierNebulaFeature {
  style: 'emission' | 'supernova_remnant';
  filamentCount: number;
  hasTrapeziumCore: boolean;
  hasDustPillars: boolean;
}

export interface TelescopeMessierPlanetaryFeature {
  ringThicknessRatio: number;
  isBipolarDumbbell: boolean;
  hasCentralWhiteDwarf: boolean;
}

export interface TelescopeMessierClusterFeature {
  kind: 'globular' | 'open';
  starCount: number;
  hasReflectionMist: boolean;
}

export interface TelescopeOpticalScene {
  targetId: string;
  viewportSizePx: number;
  discRadiusPx: number;
  oblateness: number;
  baseColor: string;
  limbColor: string;
  phaseFraction: number;
  limbDarkeningStrength: number;
  seeingBlurPx: number;
  isSpaceTelescope: boolean;
  diffractionSpikesCount: 0 | 4 | 6;
  hasHubbleCrossSpikes: boolean;
  hasJwstHexSpikes: boolean;
  jupiterBelts: TelescopeCloudBelt[];
  greatRedSpot: { latNorm: number; lonOffset: number; rxNorm: number; ryNorm: number } | null;
  galileanMoons: TelescopeOpticalMoon[];
  saturnRings: {
    tiltDeg: number;
    isEdgeOn: boolean;
    hasCassiniDivision: boolean;
    bands: TelescopeSaturnRingBand[];
  } | null;
  saturnMoons: TelescopeOpticalMoon[];
  marsFeatures: { hasSyrtisMajor: boolean; hasPolarCap: boolean } | null;
  venusFeatures: { hasUvCloudShading: boolean; cloudBandCount: number } | null;
  moonFeatures: { hasMaria: boolean; hasTychoCrater: boolean } | null;
  messierObject: MessierObjectSpec | null;
  spiralDisk: TelescopeMessierSpiralFeature | null;
  nebulaFilament: TelescopeMessierNebulaFeature | null;
  planetaryRing: TelescopeMessierPlanetaryFeature | null;
  starCluster: TelescopeMessierClusterFeature | null;
}

const SOLAR_SYSTEM_TARGET_OPTIONS: ReadonlyArray<{ id: string; vi: string; en: string }> = [
  { id: 'venus', vi: 'Sao Kim', en: 'Venus' },
  { id: 'mercury', vi: 'Sao Thủy', en: 'Mercury' },
  { id: 'mars', vi: 'Sao Hỏa', en: 'Mars' },
  { id: 'jupiter', vi: 'Sao Mộc', en: 'Jupiter' },
  { id: 'saturn', vi: 'Sao Thổ', en: 'Saturn' },
  { id: 'uranus', vi: 'Sao Thiên Vương', en: 'Uranus' },
  { id: 'neptune', vi: 'Sao Hải Vương', en: 'Neptune' },
  { id: 'moon', vi: 'Mặt Trăng', en: 'Moon' },
  { id: 'dwarf_pluto', vi: 'Pluto', en: 'Pluto' },
];

const MESSIER_TARGET_OPTIONS: ReadonlyArray<{ id: string; vi: string; en: string }> =
  MESSIER_CATALOG.map((m) => ({
    id: m.id,
    vi: m.id,
    en: m.id,
  }));

export const TARGET_OPTIONS: ReadonlyArray<{ id: string; vi: string; en: string }> = [
  ...SOLAR_SYSTEM_TARGET_OPTIONS,
  ...MESSIER_TARGET_OPTIONS,
];

const GEOMETRY_OPTIONS: ReadonlyArray<{ id: SkyGeometryPreset; vi: string; en: string }> = [
  { id: 'current', vi: 'Hiện tại', en: 'Current Epoch' },
  { id: 'inferior_conjunction', vi: 'Giao hội dưới', en: 'Inferior Conjunction' },
  { id: 'superior_conjunction', vi: 'Giao hội trên', en: 'Superior Conjunction' },
  { id: 'opposition', vi: 'Xung đối', en: 'Opposition' },
  { id: 'ring_plane_crossing', vi: 'Cạnh vành (0°)', en: 'Ring-Plane Crossing' },
];

const PLANET_PALETTE: Record<string, { base: string; limb: string; limbStrength: number }> = {
  venus: { base: '#fef3c7', limb: '#d97706', limbStrength: 0.56 },
  mercury: { base: '#cbd5e1', limb: '#475569', limbStrength: 0.42 },
  mars: { base: '#ea580c', limb: '#7c2d12', limbStrength: 0.44 },
  jupiter: { base: '#f3dec0', limb: '#9a6b42', limbStrength: 0.58 },
  saturn: { base: '#f5dfa9', limb: '#a18049', limbStrength: 0.55 },
  uranus: { base: '#99f6e4', limb: '#0f766e', limbStrength: 0.48 },
  neptune: { base: '#60a5fa', limb: '#1e3a8a', limbStrength: 0.52 },
  moon: { base: '#e2e8f0', limb: '#64748b', limbStrength: 0.28 },
  dwarf_pluto: { base: '#d6c4b0', limb: '#5c4b3b', limbStrength: 0.36 },
};

const JUPITER_BELTS: TelescopeCloudBelt[] = [
  { yNorm: -0.68, heightNorm: 0.16, color: '#8d7b68', alpha: 0.42 },
  { yNorm: -0.36, heightNorm: 0.14, color: '#9c522b', alpha: 0.68 },
  { yNorm: -0.1, heightNorm: 0.14, color: '#fff7ed', alpha: 0.38 },
  { yNorm: 0.18, heightNorm: 0.16, color: '#8c3f21', alpha: 0.72 },
  { yNorm: 0.48, heightNorm: 0.13, color: '#a1623b', alpha: 0.48 },
  { yNorm: 0.72, heightNorm: 0.15, color: '#78685a', alpha: 0.44 },
];

const SATURN_RING_BANDS: TelescopeSaturnRingBand[] = [
  { id: 'C', innerFactor: 1.24, outerFactor: 1.48, color: '#94866b', alpha: 0.34 },
  { id: 'B', innerFactor: 1.49, outerFactor: 1.9, color: '#f7e5b7', alpha: 0.9 },
  { id: 'cassini', innerFactor: 1.9, outerFactor: 1.98, color: '#050811', alpha: 0.92 },
  { id: 'A', innerFactor: 1.98, outerFactor: 2.3, color: '#dfd0ab', alpha: 0.72 },
];

/**
 * Pure optical scene descriptor builder for the Earth Telescope eyepiece canvas.
 */
export function buildTelescopeOpticalScene(
  targetId: string,
  metrics: ApparentSkyMetrics,
  preset: EyepiecePresetSpec
): TelescopeOpticalScene {
  const viewportSizePx = 220;
  const messier = getMessierObjectById(targetId) ?? null;

  const magBoost = preset.isSpaceTelescope
    ? 1.38
    : preset.id === '10x50'
    ? 0.48
    : 1.0;

  const seeingBlurPx = preset.isSpaceTelescope
    ? 0
    : Number(Math.max(0.25, metrics.seeingArcsec * (preset.id === '10x50' ? 0.45 : 1.05)).toFixed(2));

  if (messier) {
    const angularScale = Math.sqrt(Math.max(2.5, messier.angularSizeArcmin)) * 5.2 * magBoost;
    const discRadiusPx = Number(Math.max(22, Math.min(72, angularScale)).toFixed(1));

    const spiralDisk: TelescopeMessierSpiralFeature | null =
      messier.type === 'spiral_galaxy'
        ? {
            hasDustLanes: messier.dustLaneIntensity > 0,
            dustLaneIntensity: messier.dustLaneIntensity,
            armCount: messier.id === 'M51' || messier.id === 'M31' ? 2 : 4,
            tiltDeg: messier.tiltDeg ?? 45,
            hasCompanionCores: messier.id === 'M31' || messier.id === 'M51',
          }
        : null;

    const nebulaFilament: TelescopeMessierNebulaFeature | null =
      messier.type === 'emission_nebula' || messier.type === 'supernova_remnant'
        ? {
            style: messier.type === 'supernova_remnant' ? 'supernova_remnant' : 'emission',
            filamentCount: messier.id === 'M1' ? 14 : 9,
            hasTrapeziumCore: messier.id === 'M42',
            hasDustPillars: messier.id === 'M16' || messier.id === 'M20',
          }
        : null;

    const planetaryRing: TelescopeMessierPlanetaryFeature | null =
      messier.type === 'planetary_nebula'
        ? {
            ringThicknessRatio: messier.id === 'M57' ? 0.34 : 0.45,
            isBipolarDumbbell: messier.id === 'M27',
            hasCentralWhiteDwarf: true,
          }
        : null;

    const starCluster: TelescopeMessierClusterFeature | null =
      messier.type === 'globular_cluster' || messier.type === 'open_cluster'
        ? {
            kind: messier.type === 'globular_cluster' ? 'globular' : 'open',
            starCount: messier.type === 'globular_cluster' ? 120 : messier.id === 'M45' ? 36 : 48,
            hasReflectionMist: messier.id === 'M45',
          }
        : null;

    return {
      targetId,
      viewportSizePx,
      discRadiusPx,
      oblateness: spiralDisk
        ? Math.max(0.22, Math.cos(((spiralDisk.tiltDeg * Math.PI) / 180) * 0.88))
        : 1.0,
      baseColor: messier.primaryColorHex,
      limbColor: messier.secondaryColorHex,
      phaseFraction: 1.0,
      limbDarkeningStrength: 0.12,
      seeingBlurPx,
      isSpaceTelescope: preset.isSpaceTelescope,
      diffractionSpikesCount: preset.isSpaceTelescope ? 6 : 0,
      hasHubbleCrossSpikes: preset.isSpaceTelescope,
      hasJwstHexSpikes: preset.isSpaceTelescope,
      jupiterBelts: [],
      greatRedSpot: null,
      galileanMoons: [],
      saturnRings: null,
      saturnMoons: [],
      marsFeatures: null,
      venusFeatures: null,
      moonFeatures: null,
      messierObject: messier,
      spiralDisk,
      nebulaFilament,
      planetaryRing,
      starCluster,
    };
  }

  const palette = PLANET_PALETTE[targetId] ?? PLANET_PALETTE.mercury;
  const baseRadius = Math.sqrt(Math.max(0.4, metrics.angularDiameterArcsec)) * 5.6 * magBoost;
  const discRadiusPx = Math.max(5.5, Math.min(targetId === 'saturn' ? 36 : 56, baseRadius));

  const galileanMoons: TelescopeOpticalMoon[] =
    targetId === 'jupiter'
      ? [
          { id: 'io', name: 'Io', xOffsetRadii: -1.65, yOffsetRadii: 0.08, radiusPx: 1.7, color: '#fde047' },
          { id: 'europa', name: 'Europa', xOffsetRadii: 2.05, yOffsetRadii: -0.06, radiusPx: 1.5, color: '#f8fafc' },
          { id: 'ganymede', name: 'Ganymede', xOffsetRadii: -2.65, yOffsetRadii: 0.14, radiusPx: 2.0, color: '#cbd5e1' },
          { id: 'callisto', name: 'Callisto', xOffsetRadii: 3.1, yOffsetRadii: -0.14, radiusPx: 1.75, color: '#94a3b8' },
        ]
      : [];

  const saturnRings =
    targetId === 'saturn'
      ? {
          tiltDeg: metrics.saturnRingTiltDeg,
          isEdgeOn: metrics.isRingPlaneCrossing || Math.abs(metrics.saturnRingTiltDeg) < 1.5,
          hasCassiniDivision: true,
          bands: SATURN_RING_BANDS,
        }
      : null;

  const saturnMoons: TelescopeOpticalMoon[] =
    targetId === 'saturn'
      ? [
          { id: 'titan', name: 'Titan', xOffsetRadii: 2.95, yOffsetRadii: -0.45, radiusPx: 2.1, color: '#f59e0b' },
          { id: 'rhea', name: 'Rhea', xOffsetRadii: -2.45, yOffsetRadii: 0.25, radiusPx: 1.3, color: '#e2e8f0' },
        ]
      : [];

  return {
    targetId,
    viewportSizePx,
    discRadiusPx,
    oblateness: targetId === 'saturn' ? 0.9 : targetId === 'jupiter' ? 0.94 : 1.0,
    baseColor: palette.base,
    limbColor: palette.limb,
    phaseFraction: metrics.phaseFraction,
    limbDarkeningStrength: palette.limbStrength,
    seeingBlurPx,
    isSpaceTelescope: preset.isSpaceTelescope,
    diffractionSpikesCount: preset.isSpaceTelescope ? 6 : 0,
    hasHubbleCrossSpikes: preset.isSpaceTelescope,
    hasJwstHexSpikes: preset.isSpaceTelescope,
    jupiterBelts: targetId === 'jupiter' ? JUPITER_BELTS : [],
    greatRedSpot:
      targetId === 'jupiter'
        ? { latNorm: 0.25, lonOffset: -0.22, rxNorm: 0.21, ryNorm: 0.11 }
        : null,
    galileanMoons,
    saturnRings,
    saturnMoons,
    marsFeatures:
      targetId === 'mars'
        ? { hasSyrtisMajor: true, hasPolarCap: true }
        : null,
    venusFeatures:
      targetId === 'venus'
        ? { hasUvCloudShading: true, cloudBandCount: 4 }
        : null,
    moonFeatures:
      targetId === 'moon'
        ? { hasMaria: true, hasTychoCrater: true }
        : null,
    messierObject: null,
    spiralDisk: null,
    nebulaFilament: null,
    planetaryRing: null,
    starCluster: null,
  };
}

function drawSaturnRingHalf(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  scene: TelescopeOpticalScene,
  frontHalf: boolean
) {
  if (!scene.saturnRings) return;
  const { tiltDeg, isEdgeOn, bands } = scene.saturnRings;
  const sinTilt = Math.sin((tiltDeg * Math.PI) / 180);

  if (isEdgeOn) {
    if (!frontHalf) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 223, 169, 0.85)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(cx - r * 2.32, cy);
    ctx.lineTo(cx + r * 2.32, cy);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.beginPath();
  if (frontHalf) {
    ctx.rect(0, cy, scene.viewportSizePx, scene.viewportSizePx - cy);
  } else {
    ctx.rect(0, 0, scene.viewportSizePx, cy);
  }
  ctx.clip();

  for (const band of bands) {
    const midFactor = (band.innerFactor + band.outerFactor) * 0.5;
    const widthFactor = band.outerFactor - band.innerFactor;
    const rx = r * midFactor;
    const ry = Math.max(1.2, Math.abs(sinTilt) * rx * 0.46);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = band.color;
    ctx.globalAlpha = band.alpha;
    ctx.lineWidth = Math.max(1.0, r * widthFactor);
    ctx.stroke();
  }

  ctx.restore();
}

function drawMoonList(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  moons: TelescopeOpticalMoon[]
) {
  for (const m of moons) {
    const mx = cx + m.xOffsetRadii * r;
    const my = cy + m.yOffsetRadii * r;
    ctx.save();
    const glow = ctx.createRadialGradient(mx, my, 0, mx, my, m.radiusPx * 2.6);
    glow.addColorStop(0, m.color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(mx, my, m.radiusPx * 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = m.color;
    ctx.beginPath();
    ctx.arc(mx, my, m.radiusPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawMessierDeepSky(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  r: number,
  scene: TelescopeOpticalScene
) {
  const m = scene.messierObject;
  if (!m) return;

  if (scene.spiralDisk) {
    const { hasDustLanes, dustLaneIntensity, armCount, tiltDeg, hasCompanionCores } = scene.spiralDisk;
    const tiltAspect = Math.max(0.24, Math.cos(((tiltDeg * Math.PI) / 180) * 0.85));
    const rotRad = m.id === 'M31' ? -0.58 : m.id === 'M104' ? 0.08 : -0.3;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rotRad);
    ctx.scale(1, tiltAspect);

    // Outer galactic halo
    const halo = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 1.35);
    halo.addColorStop(0, '#fffbeb');
    halo.addColorStop(0.28, scene.baseColor);
    halo.addColorStop(0.62, scene.limbColor);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
    ctx.fill();

    // Logarithmic spiral arms
    ctx.globalAlpha = 0.55;
    for (let arm = 0; arm < armCount; arm++) {
      const baseAngle = (arm * Math.PI * 2) / armCount;
      ctx.strokeStyle = scene.limbColor;
      ctx.lineWidth = Math.max(2.2, r * 0.14);
      ctx.beginPath();
      for (let s = 0; s <= 28; s++) {
        const t = s / 28;
        const rad = r * (0.14 + t * 1.05);
        const theta = baseAngle + t * Math.PI * 1.85;
        const x = Math.cos(theta) * rad;
        const y = Math.sin(theta) * rad;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Dark absorbing dust lanes (prominent in M31, M51, M104)
    if (hasDustLanes) {
      ctx.strokeStyle = `rgba(3, 6, 15, ${Math.min(0.92, 0.35 + dustLaneIntensity * 0.58).toFixed(2)})`;
      if (m.id === 'M104') {
        ctx.lineWidth = Math.max(3.5, r * 0.16);
        ctx.beginPath();
        ctx.ellipse(0, r * 0.14, r * 1.15, r * 0.42, 0, 0.15, Math.PI - 0.15);
        ctx.stroke();
      } else {
        ctx.lineWidth = Math.max(2.0, r * 0.09);
        for (let lane = 0; lane < 2; lane++) {
          ctx.beginPath();
          for (let s = 2; s <= 24; s++) {
            const t = s / 26;
            const rad = r * (0.24 + t * 0.88);
            const theta = lane * Math.PI + t * Math.PI * 1.65 + 0.25;
            const x = Math.cos(theta) * rad;
            const y = Math.sin(theta) * rad;
            if (s === 2) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
    }

    // Bright warm core bulge
    const bulge = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.42);
    bulge.addColorStop(0, '#ffffff');
    bulge.addColorStop(0.38, '#fef3c7');
    bulge.addColorStop(1, 'rgba(253, 230, 138, 0)');
    ctx.globalAlpha = 0.96;
    ctx.fillStyle = bulge;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Companion dwarf/interacting galaxy cores (M32 & M110 for M31; NGC 5195 for M51)
    if (hasCompanionCores) {
      const companions =
        m.id === 'M31'
          ? [
              { dx: r * 0.28, dy: r * 0.44, cr: r * 0.16 },
              { dx: -r * 0.56, dy: -r * 0.52, cr: r * 0.2 },
            ]
          : [{ dx: r * 0.78, dy: -r * 0.54, cr: r * 0.24 }];
      for (const comp of companions) {
        const cg = ctx.createRadialGradient(
          px + comp.dx,
          py + comp.dy,
          0,
          px + comp.dx,
          py + comp.dy,
          comp.cr
        );
        cg.addColorStop(0, '#fffbeb');
        cg.addColorStop(0.45, 'rgba(253, 230, 138, 0.55)');
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(px + comp.dx, py + comp.dy, comp.cr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  if (scene.nebulaFilament) {
    const { style, filamentCount, hasTrapeziumCore, hasDustPillars } = scene.nebulaFilament;
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + 0.4;
      const ox = Math.cos(ang) * r * 0.28;
      const oy = Math.sin(ang) * r * 0.22;
      const cloud = ctx.createRadialGradient(px + ox, py + oy, 2, px + ox, py + oy, r * 0.85);
      cloud.addColorStop(0, i % 2 === 0 ? scene.baseColor : scene.limbColor);
      cloud.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.46;
      ctx.fillStyle = cloud;
      ctx.beginPath();
      ctx.arc(px + ox, py + oy, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = style === 'supernova_remnant' ? scene.limbColor : scene.baseColor;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.52;
    for (let f = 0; f < filamentCount; f++) {
      const a = (f * Math.PI * 2) / filamentCount;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a) * r * 0.12, py + Math.sin(a) * r * 0.12);
      ctx.quadraticCurveTo(
        px + Math.cos(a + 0.35) * r * 0.58,
        py + Math.sin(a + 0.35) * r * 0.58,
        px + Math.cos(a - 0.15) * r * 0.95,
        py + Math.sin(a - 0.15) * r * 0.95
      );
      ctx.stroke();
    }

    if (hasDustPillars) {
      ctx.fillStyle = 'rgba(4, 7, 16, 0.82)';
      ctx.globalAlpha = 0.85;
      for (let p = -1; p <= 1; p++) {
        ctx.beginPath();
        ctx.ellipse(px + p * r * 0.24, py + r * 0.18, r * 0.08, r * (0.34 - Math.abs(p) * 0.06), p * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (hasTrapeziumCore) {
      ctx.globalAlpha = 0.96;
      ctx.fillStyle = '#f8fafc';
      const trap = [
        [-3, -2],
        [3, -3],
        [-2, 3],
        [4, 2],
      ];
      for (const [dx, dy] of trap) {
        ctx.beginPath();
        ctx.arc(px + dx, py + dy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  if (scene.planetaryRing) {
    const { isBipolarDumbbell, hasCentralWhiteDwarf } = scene.planetaryRing;
    ctx.save();
    ctx.translate(px, py);
    if (isBipolarDumbbell) {
      for (const side of [-1, 1]) {
        const lobe = ctx.createRadialGradient(side * r * 0.36, 0, 2, side * r * 0.36, 0, r * 0.65);
        lobe.addColorStop(0, scene.baseColor);
        lobe.addColorStop(0.65, scene.limbColor);
        lobe.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = lobe;
        ctx.beginPath();
        ctx.ellipse(side * r * 0.36, 0, r * 0.56, r * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = scene.limbColor;
      ctx.lineWidth = r * 0.28;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.74, r * 0.58, 0.35, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = scene.baseColor;
      ctx.lineWidth = r * 0.16;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.62, r * 0.48, 0.35, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (hasCentralWhiteDwarf) {
      ctx.globalAlpha = 0.98;
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (scene.starCluster) {
    const { kind, starCount, hasReflectionMist } = scene.starCluster;
    ctx.save();
    if (kind === 'globular') {
      const core = ctx.createRadialGradient(px, py, 0, px, py, r * 0.85);
      core.addColorStop(0, '#fffbeb');
      core.addColorStop(0.4, 'rgba(254, 243, 199, 0.45)');
      core.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < starCount; i++) {
      const frac = (i + 0.5) / starCount;
      const radial = kind === 'globular' ? Math.pow(frac, 1.45) * r * 0.98 : Math.sqrt(frac) * r * 1.1;
      const angle = i * 2.39996323; // golden-angle deterministic spiral distribution
      const sx = px + Math.cos(angle) * radial;
      const sy = py + Math.sin(angle) * radial;

      if (hasReflectionMist && i < 7) {
        const mist = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 0.34);
        mist.addColorStop(0, 'rgba(96, 165, 250, 0.42)');
        mist.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mist;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = i % 3 === 0 ? scene.limbColor : scene.baseColor;
      ctx.beginPath();
      ctx.arc(sx, sy, i < 8 ? 1.8 : 1.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function renderTelescopeOpticalFrame(
  ctx: CanvasRenderingContext2D,
  scene: TelescopeOpticalScene,
  shimmerPhase: number
) {
  const size = scene.viewportSizePx;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = scene.discRadiusPx;

  ctx.clearRect(0, 0, size, size);

  // Deep-space eyepiece backdrop
  const bg = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.52);
  bg.addColorStop(0, '#090e1c');
  bg.addColorStop(0.75, '#03060f');
  bg.addColorStop(1, '#000000');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle background field stars
  ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
  const starSeeds = [
    [28, 44], [184, 38], [46, 172], [176, 168], [72, 26], [154, 188],
  ];
  for (const [sx, sy] of starSeeds) {
    ctx.fillRect(sx, sy, 1.2, 1.2);
  }

  // Atmospheric seeing shimmer offset (0 when Space Telescope)
  const jitterX = scene.seeingBlurPx > 0 ? Math.sin(shimmerPhase * 1.7) * scene.seeingBlurPx * 0.35 : 0;
  const jitterY = scene.seeingBlurPx > 0 ? Math.cos(shimmerPhase * 2.3) * scene.seeingBlurPx * 0.35 : 0;
  const px = cx + jitterX;
  const py = cy + jitterY;

  ctx.save();
  if (scene.seeingBlurPx > 0 && 'filter' in ctx) {
    ctx.filter = `blur(${(scene.seeingBlurPx * 0.42).toFixed(2)}px)`;
  }

  if (scene.messierObject) {
    drawMessierDeepSky(ctx, px, py, r, scene);
    ctx.restore(); // end seeing filter
  } else {
    // Moons in equatorial plane
    drawMoonList(ctx, px, py, r, scene.galileanMoons);
    drawMoonList(ctx, px, py, r, scene.saturnMoons);

    // Back half of Saturn rings
    drawSaturnRingHalf(ctx, px, py, r, scene, false);

    // Planet disc (clipped with oblateness)
    const ry = r * scene.oblateness;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(px, py, r, ry, 0, 0, Math.PI * 2);
    ctx.clip();

  // Base planet fill
  ctx.fillStyle = scene.baseColor;
  ctx.fillRect(px - r - 2, py - ry - 2, r * 2 + 4, ry * 2 + 4);

  // Jupiter cloud belts + Great Red Spot
  if (scene.targetId === 'jupiter') {
    for (const belt of scene.jupiterBelts) {
      ctx.save();
      ctx.fillStyle = belt.color;
      ctx.globalAlpha = belt.alpha;
      const by = py + belt.yNorm * ry - belt.heightNorm * ry * 0.5;
      ctx.fillRect(px - r, by, r * 2, belt.heightNorm * ry);
      ctx.restore();
    }
    if (scene.greatRedSpot) {
      ctx.save();
      ctx.fillStyle = '#c2410c';
      ctx.globalAlpha = 0.86;
      ctx.beginPath();
      ctx.ellipse(
        px + scene.greatRedSpot.lonOffset * r,
        py + scene.greatRedSpot.latNorm * ry,
        scene.greatRedSpot.rxNorm * r,
        scene.greatRedSpot.ryNorm * ry,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    }
  }

  // Saturn subtle golden atmospheric banding
  if (scene.targetId === 'saturn') {
    ctx.save();
    ctx.fillStyle = '#d4b475';
    ctx.globalAlpha = 0.42;
    ctx.fillRect(px - r, py - ry * 0.35, r * 2, ry * 0.18);
    ctx.fillRect(px - r, py + ry * 0.16, r * 2, ry * 0.14);
    ctx.restore();
  }

  // Mars: Syrtis Major dark basalt albedo + bright white Polar Cap
  if (scene.marsFeatures) {
    ctx.save();
    ctx.fillStyle = '#5c2314';
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.ellipse(px - r * 0.15, py + ry * 0.08, r * 0.28, ry * 0.38, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.ellipse(px, py - ry * 0.84, r * 0.32, ry * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Venus: UV chevron cloud shading
  if (scene.venusFeatures) {
    ctx.save();
    ctx.strokeStyle = '#d97706';
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = Math.max(1.5, r * 0.12);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(px + r * 0.3, py + i * ry * 0.32, r * 0.85, Math.PI * 0.65, Math.PI * 1.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Moon: Maria basins + Tycho bright crater + rays
  if (scene.moonFeatures) {
    ctx.save();
    ctx.fillStyle = '#64748b';
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(px - r * 0.26, py - ry * 0.22, r * 0.34, 0, Math.PI * 2);
    ctx.arc(px + r * 0.22, py - ry * 0.08, r * 0.24, 0, Math.PI * 2);
    ctx.fill();

    const tx = px - r * 0.12;
    const ty = py + ry * 0.46;
    ctx.strokeStyle = '#f8fafc';
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = 1;
    for (let a = 0; a < 6; a++) {
      const ang = (a * Math.PI) / 3 + 0.2;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + Math.cos(ang) * r * 0.45, ty + Math.sin(ang) * r * 0.45);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(tx, ty, Math.max(1.4, r * 0.07), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Limb darkening radial gradient
  const limbGrad = ctx.createRadialGradient(
    px - r * 0.18,
    py - ry * 0.12,
    r * 0.15,
    px,
    py,
    r * 1.02
  );
  limbGrad.addColorStop(0, 'rgba(0,0,0,0)');
  limbGrad.addColorStop(0.68, 'rgba(0,0,0,0.08)');
  limbGrad.addColorStop(1, `rgba(2, 6, 23, ${scene.limbDarkeningStrength.toFixed(2)})`);
  ctx.fillStyle = limbGrad;
  ctx.fillRect(px - r - 2, py - ry - 2, r * 2 + 4, ry * 2 + 4);

  // Spherical phase terminator shadow
  if (scene.phaseFraction < 0.97) {
    const lit = Math.max(0.03, Math.min(1, scene.phaseFraction));
    const shadowShift = r * (0.25 + (1 - lit) * 0.85);
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.93)';
    ctx.beginPath();
    ctx.ellipse(
      px - shadowShift,
      py,
      r * (0.9 + (1 - lit) * 0.45),
      ry * 1.06,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  }

  ctx.restore(); // end disc clip

  // Front half of Saturn rings
  drawSaturnRingHalf(ctx, px, py, r, scene, true);

  ctx.restore(); // end seeing filter
  }

  // Space telescope diffraction spikes (Hubble 4-spike cross + JWST 6-spike hexagonal)
  if (scene.isSpaceTelescope) {
    ctx.save();
    const spikeLen = Math.min(size * 0.44, r * 2.25);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.58)';
    ctx.lineWidth = 1.0;

    if (scene.hasHubbleCrossSpikes) {
      ctx.beginPath();
      ctx.moveTo(px - spikeLen, py);
      ctx.lineTo(px + spikeLen, py);
      ctx.moveTo(px, py - spikeLen);
      ctx.lineTo(px, py + spikeLen);
      ctx.stroke();
    }
    if (scene.hasJwstHexSpikes) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.34)';
      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI) / 3 + Math.PI / 6;
        const dx = Math.cos(ang) * spikeLen * 0.85;
        const dy = Math.sin(ang) * spikeLen * 0.85;
        ctx.beginPath();
        ctx.moveTo(px - dx, py - dy);
        ctx.lineTo(px + dx, py + dy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Reticle crosshairs & circular field-stop vignette
  ctx.save();
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.48)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(cx, 10);
  ctx.lineTo(cx, size - 10);
  ctx.moveTo(10, cy);
  ctx.lineTo(size - 10, cy);
  ctx.stroke();

  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.43, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const vig = ctx.createRadialGradient(cx, cy, size * 0.36, cx, cy, size * 0.52);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.88)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();
}

export const EarthTelescopeModal: React.FC<EarthTelescopeModalProps> = ({
  isOpen,
  onClose,
  initialTargetId = 'venus',
  language,
}) => {
  const { language: storeLang } = useTranslation();
  const isVi = (language ?? storeLang) === 'vi';

  const [targetId, setTargetId] = useState<string>(initialTargetId);
  const [eyepieceId, setEyepieceId] = useState<EyepiecePresetId>('8_inch_dobsonian');
  const [geometryPreset, setGeometryPreset] = useState<SkyGeometryPreset>('current');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const metrics = useMemo(
    () =>
      computeApparentSkyMetrics(targetId, {
        eyepieceId,
        geometryPreset,
      }),
    [targetId, eyepieceId, geometryPreset]
  );

  const activePreset =
    TELESCOPE_EYEPIECE_PRESETS.find((p) => p.id === eyepieceId) ??
    TELESCOPE_EYEPIECE_PRESETS[1];

  const opticalScene = useMemo(
    () => buildTelescopeOpticalScene(targetId, metrics, activePreset),
    [targetId, metrics, activePreset]
  );

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, Math.max(1, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1));
    const logical = opticalScene.viewportSizePx;
    if (canvas.width !== logical * dpr || canvas.height !== logical * dpr) {
      canvas.width = logical * dpr;
      canvas.height = logical * dpr;
    }

    const draw = (phase: number) => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderTelescopeOpticalFrame(ctx, opticalScene, phase);
      ctx.restore();
    };

    draw(0);

    // Atmospheric scintillation capped <= 10 Hz for ground-based eyepieces
    if (opticalScene.seeingBlurPx <= 0 || typeof window === 'undefined') {
      return;
    }

    let phase = 0;
    const timer = window.setInterval(() => {
      phase += 0.45;
      draw(phase);
    }, 110);

    return () => {
      window.clearInterval(timer);
    };
  }, [isOpen, opticalScene]);

  if (!isOpen) return null;

  return (
    <div
      data-testid="earth-telescope-modal"
      role="dialog"
      aria-modal="true"
      aria-label={isVi ? 'Thị kính Thiên văn Trái Đất' : 'Earth Telescope Eyepiece View'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl border border-cyan-400/35 bg-slate-950/95 p-4 text-slate-100 shadow-2xl space-y-3.5">
        <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-cyan-300">
              <Telescope className="w-3.5 h-3.5" />
              {isVi ? 'QUAN SÁT TỪ TRÁI ĐẤT' : 'EARTH-BASED OBSERVATORY'}
            </div>
            <h2 className="text-sm sm:text-base font-bold text-white mt-0.5">
              {isVi ? 'Thị kính Kính Thiên Văn & Pha Hành Tinh' : 'Earth Telescope Eyepiece & Planetary Phase'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isVi ? 'Đóng' : 'Close'}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Target & Geometry Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1.5 min-w-0">
            <label className="text-[10px] font-mono uppercase text-slate-400">
              {isVi ? 'MỤC TIÊU HỆ MẶT TRỜI' : 'SOLAR SYSTEM TARGETS'}
            </label>
            <div className="flex flex-wrap gap-1">
              {SOLAR_SYSTEM_TARGET_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`telescope-target-${t.id}`}
                  onClick={() => setTargetId(t.id)}
                  className={`px-2 py-1 rounded-lg border text-[11px] cursor-pointer ${
                    targetId === t.id
                      ? 'border-cyan-400/70 bg-cyan-500/25 text-white font-semibold'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {isVi ? t.vi : t.en}
                </button>
              ))}
            </div>
            <label className="block text-[10px] font-mono uppercase text-fuchsia-300/90 pt-1">
              {isVi ? '16 VẬT THỂ SÂU MESSIER' : '16 MESSIER DEEP-SKY OBJECTS'}
            </label>
            <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto pr-0.5">
              {MESSIER_TARGET_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`telescope-target-${t.id}`}
                  onClick={() => setTargetId(t.id)}
                  className={`px-2 py-0.5 rounded-lg border text-[11px] font-mono cursor-pointer ${
                    targetId === t.id
                      ? 'border-fuchsia-400/75 bg-fuchsia-500/25 text-white font-semibold'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {t.id}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1 min-w-0">
            <label className="text-[10px] font-mono uppercase text-slate-400">
              {isVi ? 'CẤU HÌNH QUỸ ĐẠO' : 'ORBITAL GEOMETRY'}
            </label>
            <div className="flex flex-wrap gap-1">
              {GEOMETRY_OPTIONS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGeometryPreset(g.id)}
                  className={`px-2 py-1 rounded-lg border text-[11px] cursor-pointer ${
                    geometryPreset === g.id
                      ? 'border-amber-400/70 bg-amber-500/25 text-amber-100 font-semibold'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {isVi ? g.vi : g.en}
                </button>
              ))}
            </div>
            {opticalScene.messierObject && (
              <div className="mt-2 rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/10 p-2 text-[11px] text-fuchsia-100 space-y-0.5">
                <div className="font-bold">
                  {isVi ? opticalScene.messierObject.nameVi : opticalScene.messierObject.nameEn}
                </div>
                <p className="text-[10px] text-slate-300 leading-relaxed">
                  {isVi ? opticalScene.messierObject.summaryVi : opticalScene.messierObject.summaryEn}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Eyepiece Presets */}
        <div className="grid grid-cols-3 gap-1.5">
          {TELESCOPE_EYEPIECE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-testid={`eyepiece-preset-${preset.id}`}
              onClick={() => setEyepieceId(preset.id)}
              className={`rounded-xl border px-2 py-1.5 text-left cursor-pointer transition ${
                eyepieceId === preset.id
                  ? 'border-indigo-400/75 bg-indigo-500/25 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <div className="text-[11px] font-bold truncate">
                {isVi ? preset.labelVi : preset.labelEn}
              </div>
              <div className="text-[10px] font-mono text-slate-400">
                {preset.magnification}× · {preset.fovArcmin}&prime;
              </div>
            </button>
          ))}
        </div>

        {/* Circular Eyepiece Viewport + Telemetry */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div className="flex justify-center">
            <div className="relative w-52 h-52 rounded-full border-2 border-cyan-400/40 bg-black flex items-center justify-center overflow-hidden shadow-inner">
              <canvas
                ref={canvasRef}
                data-testid="telescope-optical-canvas"
                width={opticalScene.viewportSizePx}
                height={opticalScene.viewportSizePx}
                className="w-full h-full block"
              />
              <span className="absolute bottom-2 text-[9px] font-mono text-cyan-300 bg-black/75 px-1.5 py-0.5 rounded">
                FOV {activePreset.fovArcmin}&prime;
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-white/5 border border-white/10 p-2">
              <div className="text-[10px] font-mono text-slate-400">
                {isVi ? 'ĐƯỜNG KÍNH GÓC' : 'ANGULAR SIZE'}
              </div>
              <div className="font-mono font-bold text-cyan-200 mt-0.5">
                {opticalScene.messierObject
                  ? `${opticalScene.messierObject.angularSizeArcmin}\u2032`
                  : `${metrics.angularDiameterArcsec}\u2033`}
              </div>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 p-2">
              <div className="text-[10px] font-mono text-slate-400">
                {isVi ? 'CẤP SAO BIỂU KIẾN' : 'APPARENT MAG'}
              </div>
              <div className="font-mono font-bold text-amber-200 mt-0.5">
                {opticalScene.messierObject
                  ? `${opticalScene.messierObject.magnitude} mag`
                  : `${metrics.apparentMagnitude} mag`}
              </div>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 p-2">
              <div className="text-[10px] font-mono text-slate-400">
                {opticalScene.messierObject
                  ? isVi
                    ? 'TỌA ĐỘ J2000'
                    : 'J2000 COORDS'
                  : isVi
                  ? 'PHA SÁNG'
                  : 'PHASE ILLUM'}
              </div>
              <div className="font-mono font-bold text-emerald-200 mt-0.5">
                {opticalScene.messierObject
                  ? `${opticalScene.messierObject.raHours.toFixed(2)}h / ${opticalScene.messierObject.decDeg.toFixed(1)}°`
                  : `${(metrics.phaseFraction * 100).toFixed(1)}%`}
              </div>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 p-2">
              <div className="text-[10px] font-mono text-slate-400">
                {isVi ? 'LY GIÁC / SEEING' : 'ELONG / SEEING'}
              </div>
              <div
                data-testid="telescope-seeing-value"
                className="font-mono font-bold text-indigo-200 mt-0.5"
              >
                {metrics.solarElongationDeg}° · {metrics.seeingArcsec.toFixed(2)}&Prime;
              </div>
            </div>
            {targetId === 'saturn' && (
              <div className="col-span-2 rounded-xl bg-amber-500/10 border border-amber-400/30 p-2 flex items-center justify-between">
                <span className="text-[11px] text-amber-200 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  {isVi ? 'Góc mở vành Sao Thổ' : 'Saturn Ring Tilt'}
                </span>
                <span className="font-mono font-bold text-amber-100">
                  {metrics.saturnRingTiltDeg}°{' '}
                  {metrics.isRingPlaneCrossing
                    ? isVi
                      ? '(Đi qua mặt phẳng vành)'
                      : '(Ring-Plane Crossing)'
                    : ''}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-white/10 pt-2">
          <span className="flex items-center gap-1">
            <Eye className="w-3.5 h-3.5 text-cyan-400" />
            {opticalScene.messierObject
              ? isVi
                ? `Thiên thể sâu Messier #${opticalScene.messierObject.messierNumber}`
                : `Messier Deep-Sky #${opticalScene.messierObject.messierNumber}`
              : isVi
              ? `Độ phân giải: ~${metrics.resolvableDetailKm.toLocaleString('vi-VN')} km/chi tiết`
              : `Resolvable detail: ~${metrics.resolvableDetailKm.toLocaleString('en-US')} km`}
          </span>
          <span className="font-mono">
            {opticalScene.messierObject
              ? `${opticalScene.messierObject.distanceLy.toLocaleString(isVi ? 'vi-VN' : 'en-US')} ly`
              : `${metrics.distanceAU} AU`}
          </span>
        </div>
      </div>
    </div>
  );
};
