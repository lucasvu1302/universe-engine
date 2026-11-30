import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { CELESTIAL_BODIES } from '@/data/celestialData';

const ATMOSPHERE_DENSITY_KG_M3: Record<string, number> = {
  venus: 65.0,
  titan: 5.3,
  earth: 1.225,
  neptune: 0.45,
  uranus: 0.42,
  saturn: 0.19,
  jupiter: 0.16,
  mars: 0.02,
  dwarf_pluto: 0.00008,
};

const EXTRA_GRAVITY_MS2: Record<string, number> = {
  dwarf_quaoar: 0.48,
};

export interface GravityDropSimulationResult {
  bodyId: string;
  heightM: number;
  gravityMs2: number;
  atmDensityKgM3: number;
  ballTimeS: number;
  featherTimeS: number;
  timeDiffS: number;
  ballImpactSpeedMs: number;
  featherImpactSpeedMs: number;
}

function integrateDrop1D(
  heightM: number,
  gravityMs2: number,
  atmDensityKgM3: number,
  massKg: number,
  cdArea: number
): { timeS: number; impactSpeedMs: number } {
  const g = Math.max(0.001, gravityMs2);
  if (atmDensityKgM3 <= 0) {
    const timeS = Math.sqrt((2 * heightM) / g);
    return { timeS, impactSpeedMs: g * timeS };
  }

  let y = 0;
  let v = 0;
  let t = 0;
  const dt = 0.005;
  const k = (0.5 * atmDensityKgM3 * cdArea) / massKg;
  const maxTime = 900;

  while (y < heightM && t < maxTime) {
    const a1 = Math.max(0, g - k * v * v);
    const vMid = v + 0.5 * a1 * dt;
    const a2 = Math.max(0, g - k * vMid * vMid);
    const nextV = v + a2 * dt;
    const nextY = y + 0.5 * (v + nextV) * dt;
    if (nextY >= heightM) {
      const frac = (heightM - y) / Math.max(1e-6, nextY - y);
      t += dt * frac;
      v = v + (nextV - v) * frac;
      break;
    }
    y = nextY;
    v = nextV;
    t += dt;
  }

  return { timeS: t, impactSpeedMs: v };
}

/**
 * Simulates parallel 100 m drop of a 5 kg iron sphere and a 2 g feather
 * with quadratic aerodynamic drag.
 */
export function simulateGravityDrop100m(
  bodyId: string,
  heightM = 100
): GravityDropSimulationResult {
  const safeHeight = Math.max(1, Number.isFinite(heightM) ? heightM : 100);
  const g = Math.max(
    0.002,
    CELESTIAL_BODIES[bodyId]?.gravityMs2 ?? EXTRA_GRAVITY_MS2[bodyId] ?? 9.81
  );
  const rho = ATMOSPHERE_DENSITY_KG_M3[bodyId] ?? 0;

  // 5 kg iron ball (r = 0.053 m, Cd = 0.47)
  const ballCdA = 0.47 * Math.PI * 0.053 * 0.053;
  const ball = integrateDrop1D(safeHeight, g, rho, 5.0, ballCdA);

  // 2 g feather (A = 0.004 m², Cd = 1.28)
  const featherCdA = 1.28 * 0.004;
  const feather = integrateDrop1D(safeHeight, g, rho, 0.002, featherCdA);

  return {
    bodyId,
    heightM: safeHeight,
    gravityMs2: g,
    atmDensityKgM3: rho,
    ballTimeS: Number(ball.timeS.toFixed(2)),
    featherTimeS: Number(feather.timeS.toFixed(2)),
    timeDiffS: Number(Math.abs(feather.timeS - ball.timeS).toFixed(2)),
    ballImpactSpeedMs: Number(ball.impactSpeedMs.toFixed(2)),
    featherImpactSpeedMs: Number(feather.impactSpeedMs.toFixed(2)),
  };
}

export interface GravityDropArenaProps {
  bodyAId: string;
  bodyBId: string;
  onTelemetry?: (a: GravityDropSimulationResult, b: GravityDropSimulationResult) => void;
}

const DropColumn: React.FC<{
  bodyId: string;
  offsetX: number;
  sim: GravityDropSimulationResult;
  elapsedRef: React.MutableRefObject<number>;
  shared: {
    towerGeo: THREE.CylinderGeometry;
    towerMat: THREE.MeshStandardMaterial;
    padGeo: THREE.CylinderGeometry;
    padMat: THREE.MeshStandardMaterial;
    ballGeo: THREE.SphereGeometry;
    ballMat: THREE.MeshStandardMaterial;
    featherGeo: THREE.BoxGeometry;
    featherMat: THREE.MeshStandardMaterial;
  };
}> = ({ offsetX, sim, elapsedRef, shared }) => {
  const ballRef = useRef<THREE.Mesh>(null);
  const featherRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const cycleT = elapsedRef.current % Math.max(4, Math.min(20, Math.max(sim.ballTimeS, 4) + 2.5));
    const ballProgress = Math.min(1, cycleT / Math.max(0.2, sim.ballTimeS));
    const featherProgress = Math.min(1, cycleT / Math.max(0.2, Math.min(sim.featherTimeS, 30)));
    const topY = 7;
    const bottomY = -5;
    const span = topY - bottomY;

    if (ballRef.current) {
      ballRef.current.position.y = topY - ballProgress * ballProgress * span;
    }
    if (featherRef.current) {
      featherRef.current.position.y =
        topY - (sim.atmDensityKgM3 > 0 ? featherProgress : featherProgress * featherProgress) * span;
      featherRef.current.rotation.z = Math.sin(cycleT * 4) * (sim.atmDensityKgM3 > 0 ? 0.35 : 0.02);
    }
  });

  return (
    <group position={[offsetX, 0, 0]}>
      <mesh geometry={shared.towerGeo} material={shared.towerMat} position={[0, 1, -1.5]} raycast={NOOP_RAYCAST} />
      <mesh geometry={shared.padGeo} material={shared.padMat} position={[0, -5.4, 0]} raycast={NOOP_RAYCAST} />
      <mesh ref={ballRef} geometry={shared.ballGeo} material={shared.ballMat} position={[-1.4, 7, 0]} raycast={NOOP_RAYCAST} />
      <mesh ref={featherRef} geometry={shared.featherGeo} material={shared.featherMat} position={[1.4, 7, 0]} raycast={NOOP_RAYCAST} />
    </group>
  );
};

export const GravityDropArena: React.FC<GravityDropArenaProps> = ({
  bodyAId,
  bodyBId,
  onTelemetry,
}) => {
  const simA = useMemo(() => simulateGravityDrop100m(bodyAId, 100), [bodyAId]);
  const simB = useMemo(() => simulateGravityDrop100m(bodyBId, 100), [bodyBId]);
  const elapsedRef = useRef(0);
  const hudTimerRef = useRef(0);

  const shared = useMemo(() => {
    const towerGeo = new THREE.CylinderGeometry(0.18, 0.18, 13, 12);
    const towerMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7, metalness: 0.4 });
    const padGeo = new THREE.CylinderGeometry(3.5, 3.8, 0.4, 32);
    const padMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.8 });
    const ballGeo = new THREE.SphereGeometry(0.55, 24, 16);
    const ballMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.25 });
    const featherGeo = new THREE.BoxGeometry(0.9, 0.14, 0.35);
    const featherMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.9 });
    return { towerGeo, towerMat, padGeo, padMat, ballGeo, ballMat, featherGeo, featherMat };
  }, []);

  useEffect(() => {
    return () => {
      shared.towerGeo.dispose();
      shared.towerMat.dispose();
      shared.padGeo.dispose();
      shared.padMat.dispose();
      shared.ballGeo.dispose();
      shared.ballMat.dispose();
      shared.featherGeo.dispose();
      shared.featherMat.dispose();
    };
  }, [shared]);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;
    if (onTelemetry) {
      hudTimerRef.current += dt;
      if (hudTimerRef.current >= 1 / 12) {
        hudTimerRef.current = 0;
        onTelemetry(simA, simB);
      }
    }
  });

  return (
    <group name="gravity-drop-arena">
      <DropColumn bodyId={bodyAId} offsetX={-8} sim={simA} elapsedRef={elapsedRef} shared={shared} />
      <DropColumn bodyId={bodyBId} offsetX={8} sim={simB} elapsedRef={elapsedRef} shared={shared} />
    </group>
  );
};

export default GravityDropArena;
