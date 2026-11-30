import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import {
  PARKER_MAX_AU,
  PARKER_R0_AU,
  clampHcsTiltDeg,
  clampSolarWindSpeedKms,
  computeHcsElevationAu,
  computeParkerSpiralPoint,
  type Point3DLike,
} from '@/simulation/heliophysics/SolarHelioPhysics';

export interface ParkerSpiralOverlayProps {
  enabled?: boolean;
  solarWindSpeedKms?: number;
  hcsTiltDeg?: number;
  auToSceneScale?: number;
  sunRadius?: number;
  halePolaritySign?: 1 | -1;
}

const ARMS_PER_POLARITY = 6;
const SPIRAL_SEGMENTS = 48;
const HCS_RADIAL_STEPS = 24;
const HCS_AZIMUTH_STEPS = 64;

const _parkerScratch: Point3DLike = { x: 0, y: 0, z: 0 };

function mapAuToSceneRadius(rAu: number, auToSceneScale: number, sunRadius: number): number {
  const maxScene = PARKER_MAX_AU * auToSceneScale;
  const minScene = Math.min(maxScene * 0.25, Math.max(PARKER_R0_AU * auToSceneScale, sunRadius * 1.08));
  const frac = (rAu - PARKER_R0_AU) / (PARKER_MAX_AU - PARKER_R0_AU);
  return minScene + Math.max(0, Math.min(1, frac)) * (maxScene - minScene);
}

function updateSpiralArmPositions(
  positions: Float32Array,
  phaseOffsetRad: number,
  polarityHalfShiftRad: number,
  solarWindSpeedKms: number,
  hcsTiltDeg: number,
  auToSceneScale: number,
  sunRadius: number,
  timePhaseRad: number
): void {
  let ptr = 0;
  for (let arm = 0; arm < ARMS_PER_POLARITY; arm++) {
    const phi0 = (arm / ARMS_PER_POLARITY) * Math.PI * 2 + polarityHalfShiftRad + timePhaseRad;
    for (let s = 0; s < SPIRAL_SEGMENTS; s++) {
      const f0 = s / SPIRAL_SEGMENTS;
      const f1 = (s + 1) / SPIRAL_SEGMENTS;
      const rAu0 = PARKER_R0_AU + f0 * (PARKER_MAX_AU - PARKER_R0_AU);
      const rAu1 = PARKER_R0_AU + f1 * (PARKER_MAX_AU - PARKER_R0_AU);

      computeParkerSpiralPoint(rAu0, phi0, solarWindSpeedKms, _parkerScratch);
      const rScene0 = mapAuToSceneRadius(rAu0, auToSceneScale, sunRadius);
      const scale0 = rScene0 / rAu0;
      const y0 =
        computeHcsElevationAu(
          rAu0,
          phi0 + phaseOffsetRad,
          hcsTiltDeg * 0.35,
          timePhaseRad,
          solarWindSpeedKms
        ) * scale0;
      positions[ptr++] = _parkerScratch.x * scale0;
      positions[ptr++] = y0;
      positions[ptr++] = _parkerScratch.z * scale0;

      computeParkerSpiralPoint(rAu1, phi0, solarWindSpeedKms, _parkerScratch);
      const rScene1 = mapAuToSceneRadius(rAu1, auToSceneScale, sunRadius);
      const scale1 = rScene1 / rAu1;
      const y1 =
        computeHcsElevationAu(
          rAu1,
          phi0 + phaseOffsetRad,
          hcsTiltDeg * 0.35,
          timePhaseRad,
          solarWindSpeedKms
        ) * scale1;
      positions[ptr++] = _parkerScratch.x * scale1;
      positions[ptr++] = y1;
      positions[ptr++] = _parkerScratch.z * scale1;
    }
  }
}

function updateHcsMeshPositions(
  positions: Float32Array,
  solarWindSpeedKms: number,
  hcsTiltDeg: number,
  auToSceneScale: number,
  sunRadius: number,
  timePhaseRad: number
): void {
  let ptr = 0;
  for (let ri = 0; ri <= HCS_RADIAL_STEPS; ri++) {
    const rFrac = ri / HCS_RADIAL_STEPS;
    const rAu = PARKER_R0_AU + rFrac * (PARKER_MAX_AU - PARKER_R0_AU);
    const rScene = mapAuToSceneRadius(rAu, auToSceneScale, sunRadius);
    const scale = rScene / rAu;

    for (let ai = 0; ai <= HCS_AZIMUTH_STEPS; ai++) {
      const phi = (ai / HCS_AZIMUTH_STEPS) * Math.PI * 2;
      const elevAu = computeHcsElevationAu(rAu, phi, hcsTiltDeg, timePhaseRad, solarWindSpeedKms);
      positions[ptr++] = rScene * Math.cos(phi);
      positions[ptr++] = elevAu * scale;
      positions[ptr++] = rScene * Math.sin(phi);
    }
  }
}

export const ParkerSpiralOverlay: React.FC<ParkerSpiralOverlayProps> = ({
  enabled = false,
  solarWindSpeedKms = 450,
  hcsTiltDeg = 15,
  auToSceneScale = 290 / 30,
  sunRadius = 18.0,
  halePolaritySign = 1,
}) => {
  const safeWind = clampSolarWindSpeedKms(solarWindSpeedKms);
  const safeTilt = clampHcsTiltDeg(hcsTiltDeg);
  const safeScale = Number.isFinite(auToSceneScale) && auToSceneScale > 0 ? auToSceneScale : 290 / 30;
  const safeSunR = Number.isFinite(sunRadius) && sunRadius >= 0 ? sunRadius : 18.0;

  const windRef = useRef(safeWind);
  const tiltRef = useRef(safeTilt);
  const scaleRef = useRef(safeScale);
  const sunRRef = useRef(safeSunR);
  const haleRef = useRef(halePolaritySign);

  windRef.current = safeWind;
  tiltRef.current = safeTilt;
  scaleRef.current = safeScale;
  sunRRef.current = safeSunR;
  haleRef.current = halePolaritySign;

  const resources = useMemo(() => {
    if (!enabled) return null;

    const lineVertexCount = ARMS_PER_POLARITY * SPIRAL_SEGMENTS * 2;
    const posArrayA = new Float32Array(lineVertexCount * 3);
    const posArrayB = new Float32Array(lineVertexCount * 3);

    const posGeo = new THREE.BufferGeometry();
    const posAttrA = new THREE.BufferAttribute(posArrayA, 3);
    posGeo.setAttribute('position', posAttrA);

    const negGeo = new THREE.BufferGeometry();
    const posAttrB = new THREE.BufferAttribute(posArrayB, 3);
    negGeo.setAttribute('position', posAttrB);

    const posColorHex = haleRef.current >= 0 ? '#fbbf24' : '#38bdf8';
    const negColorHex = haleRef.current >= 0 ? '#38bdf8' : '#fbbf24';

    const posMat = new THREE.LineBasicMaterial({
      color: posColorHex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });

    const negMat = new THREE.LineBasicMaterial({
      color: negColorHex,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
    });

    // Heliospheric Current Sheet ("Ballerina skirt") pre-allocated mesh buffers
    const hcsVertexCount = (HCS_RADIAL_STEPS + 1) * (HCS_AZIMUTH_STEPS + 1);
    const hcsPositions = new Float32Array(hcsVertexCount * 3);
    const hcsColors = new Float32Array(hcsVertexCount * 3);
    const hcsIndices = new Uint16Array(HCS_RADIAL_STEPS * HCS_AZIMUTH_STEPS * 6);

    const innerCol = new THREE.Color('#fef08a');
    const midCol = new THREE.Color('#f59e0b');
    const outerCol = new THREE.Color('#38bdf8');
    const tmpCol = new THREE.Color();

    let cPtr = 0;
    for (let ri = 0; ri <= HCS_RADIAL_STEPS; ri++) {
      const f = ri / HCS_RADIAL_STEPS;
      if (f < 0.35) {
        tmpCol.copy(innerCol).lerp(midCol, f / 0.35);
      } else {
        tmpCol.copy(midCol).lerp(outerCol, (f - 0.35) / 0.65);
      }
      for (let ai = 0; ai <= HCS_AZIMUTH_STEPS; ai++) {
        hcsColors[cPtr++] = tmpCol.r;
        hcsColors[cPtr++] = tmpCol.g;
        hcsColors[cPtr++] = tmpCol.b;
      }
    }

    let iPtr = 0;
    const rowStride = HCS_AZIMUTH_STEPS + 1;
    for (let ri = 0; ri < HCS_RADIAL_STEPS; ri++) {
      for (let ai = 0; ai < HCS_AZIMUTH_STEPS; ai++) {
        const a = ri * rowStride + ai;
        const b = a + 1;
        const c = (ri + 1) * rowStride + ai;
        const d = c + 1;
        hcsIndices[iPtr++] = a;
        hcsIndices[iPtr++] = c;
        hcsIndices[iPtr++] = b;
        hcsIndices[iPtr++] = b;
        hcsIndices[iPtr++] = c;
        hcsIndices[iPtr++] = d;
      }
    }

    const hcsGeo = new THREE.BufferGeometry();
    const hcsPosAttr = new THREE.BufferAttribute(hcsPositions, 3);
    hcsGeo.setAttribute('position', hcsPosAttr);
    hcsGeo.setAttribute('color', new THREE.BufferAttribute(hcsColors, 3));
    hcsGeo.setIndex(new THREE.BufferAttribute(hcsIndices, 1));

    const hcsMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    // Populate initial state synchronously so first render is geometrically valid
    updateSpiralArmPositions(
      posArrayA,
      0,
      0,
      windRef.current,
      tiltRef.current,
      scaleRef.current,
      sunRRef.current,
      0
    );
    updateSpiralArmPositions(
      posArrayB,
      Math.PI,
      Math.PI / ARMS_PER_POLARITY,
      windRef.current,
      tiltRef.current,
      scaleRef.current,
      sunRRef.current,
      0
    );
    updateHcsMeshPositions(
      hcsPositions,
      windRef.current,
      tiltRef.current,
      scaleRef.current,
      sunRRef.current,
      0
    );

    return {
      posGeo,
      posAttrA,
      posArrayA,
      posMat,
      negGeo,
      posAttrB,
      posArrayB,
      negMat,
      hcsGeo,
      hcsPosAttr,
      hcsPositions,
      hcsMat,
    };
  }, [enabled]);

  useEffect(() => {
    if (!resources) return;
    updateSpiralArmPositions(resources.posArrayA, 0, 0, safeWind, safeTilt, safeScale, safeSunR, 0);
    resources.posAttrA.needsUpdate = true;
    updateSpiralArmPositions(
      resources.posArrayB,
      Math.PI,
      Math.PI / ARMS_PER_POLARITY,
      safeWind,
      safeTilt,
      safeScale,
      safeSunR,
      0
    );
    resources.posAttrB.needsUpdate = true;
    updateHcsMeshPositions(resources.hcsPositions, safeWind, safeTilt, safeScale, safeSunR, 0);
    resources.hcsPosAttr.needsUpdate = true;
  }, [resources, safeWind, safeTilt, safeScale, safeSunR]);

  useEffect(() => {
    if (!resources) return;
    resources.posMat.color.set(halePolaritySign >= 0 ? '#fbbf24' : '#38bdf8');
    resources.negMat.color.set(halePolaritySign >= 0 ? '#38bdf8' : '#fbbf24');
  }, [resources, halePolaritySign]);

  useEffect(() => {
    if (!resources) return;
    return () => {
      resources.posGeo.dispose();
      resources.posMat.dispose();
      resources.negGeo.dispose();
      resources.negMat.dispose();
      resources.hcsGeo.dispose();
      resources.hcsMat.dispose();
    };
  }, [resources]);

  useFrame((state) => {
    if (!resources) return;
    const t = state.clock.elapsedTime;
    const phase = t * 0.28;
    const w = windRef.current;
    const tilt = tiltRef.current;
    const scale = scaleRef.current;
    const sunR = sunRRef.current;

    updateSpiralArmPositions(resources.posArrayA, 0, 0, w, tilt, scale, sunR, phase);
    resources.posAttrA.needsUpdate = true;

    updateSpiralArmPositions(
      resources.posArrayB,
      Math.PI,
      Math.PI / ARMS_PER_POLARITY,
      w,
      tilt,
      scale,
      sunR,
      phase
    );
    resources.posAttrB.needsUpdate = true;

    updateHcsMeshPositions(resources.hcsPositions, w, tilt, scale, sunR, phase);
    resources.hcsPosAttr.needsUpdate = true;
  });

  if (!enabled || !resources) {
    return null;
  }

  return (
    <group name="parker-spiral-overlay">
      <lineSegments
        name="parker-spiral-positive-arms"
        geometry={resources.posGeo}
        material={resources.posMat}
        raycast={NOOP_RAYCAST}
        frustumCulled={false}
      />
      <lineSegments
        name="parker-spiral-negative-arms"
        geometry={resources.negGeo}
        material={resources.negMat}
        raycast={NOOP_RAYCAST}
        frustumCulled={false}
      />
      <mesh
        name="heliospheric-current-sheet"
        geometry={resources.hcsGeo}
        material={resources.hcsMat}
        raycast={NOOP_RAYCAST}
        frustumCulled={false}
      />
    </group>
  );
};
