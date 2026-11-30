import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { usePlanetSandboxStore } from '@/stores/usePlanetSandboxStore';

const DENSITY_TABLE_GCM3: Record<string, number> = {
  mercury: 5.427,
  venus: 5.243,
  earth: 5.514,
  moon: 3.344,
  mars: 3.933,
  phobos: 1.876,
  deimos: 1.471,
  jupiter: 1.326,
  io: 3.528,
  europa: 3.013,
  ganymede: 1.936,
  callisto: 1.834,
  saturn: 0.687,
  mimas: 1.148,
  enceladus: 1.609,
  titan: 1.88,
  iapetus: 1.088,
  uranus: 1.27,
  neptune: 1.638,
  triton: 2.061,
};

export interface RocheBreakupEvaluation {
  parentId: string;
  moonId: string;
  rocheLimitRadii: number;
  thresholdScale: number;
  rocheMoonScale: number;
  rocheDisintegrated: boolean;
  rocheRingDensity: number;
  tidalStretchFactor: number;
}

/**
 * Evaluates fluid Roche limit d_Roche = 2.44 * R_p * (rho_p / rho_m)^(1/3)
 * against a normalized moon orbital scale factor [0.4..2.0].
 */
export function evaluateRocheBreakup(
  parentId: string,
  moonId: string,
  rocheMoonScale: number
): RocheBreakupEvaluation {
  const rhoParent = DENSITY_TABLE_GCM3[parentId] ?? 1.5;
  const rhoMoon = DENSITY_TABLE_GCM3[moonId] ?? 1.8;
  const safeScale = Number.isFinite(rocheMoonScale)
    ? Math.min(2.0, Math.max(0.4, rocheMoonScale))
    : 1.0;

  const rocheLimitRadii = 2.44 * Math.pow(rhoParent / rhoMoon, 1 / 3);
  const thresholdScale = Math.min(0.92, Math.max(0.55, 0.68 * Math.pow(rhoParent / rhoMoon, 1 / 6)));
  const rocheDisintegrated = safeScale < thresholdScale;
  const rocheRingDensity = rocheDisintegrated
    ? Math.min(1.0, Math.max(0.15, (thresholdScale - safeScale) / Math.max(0.05, thresholdScale - 0.4)))
    : 0.0;
  const tidalStretchFactor = Number((1 + Math.max(0, 1.1 - safeScale) * 1.8).toFixed(3));

  return {
    parentId,
    moonId,
    rocheLimitRadii: Number(rocheLimitRadii.toFixed(3)),
    thresholdScale: Number(thresholdScale.toFixed(3)),
    rocheMoonScale: safeScale,
    rocheDisintegrated,
    rocheRingDensity: Number(rocheRingDensity.toFixed(3)),
    tidalStretchFactor,
  };
}

export interface RocheDisintegrationEffectProps {
  parentId: string;
  moonId?: string;
  parentRadius: number;
  ringInnerRadius?: number;
  ringOuterRadius?: number;
}

export const RocheDisintegrationEffect: React.FC<RocheDisintegrationEffectProps> = ({
  parentId,
  moonId = 'mimas',
  parentRadius,
  ringInnerRadius,
  ringOuterRadius,
}) => {
  const override = usePlanetSandboxStore((s) => s.bodies[parentId]);
  const rocheMoonScale = override?.rocheMoonScale ?? 1.0;
  const evaluation = useMemo(
    () => evaluateRocheBreakup(parentId, moonId, rocheMoonScale),
    [parentId, moonId, rocheMoonScale]
  );

  const ringDensity = Math.max(override?.rocheRingDensity ?? 0, evaluation.rocheRingDensity);
  const active = Boolean(override?.rocheDisintegrated || evaluation.rocheDisintegrated || ringDensity > 0);

  const ringGroupRef = useRef<THREE.Group>(null);
  const inner = ringInnerRadius ?? parentRadius * 1.38;
  const outer = ringOuterRadius ?? parentRadius * 2.25;

  const gpu = useMemo(() => {
    const ringGeo = new THREE.RingGeometry(inner, outer, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#cbd5e1',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });

    const count = 180;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 2;
      const radial = inner + ((i * 37) % 100) / 100 * (outer - inner);
      positions[i * 3] = Math.cos(t) * radial;
      positions[i * 3 + 1] = (((i * 19) % 100) / 100 - 0.5) * parentRadius * 0.06;
      positions[i * 3 + 2] = Math.sin(t) * radial;
    }
    const debrisGeo = new THREE.BufferGeometry();
    debrisGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const debrisMat = new THREE.PointsMaterial({
      color: '#e2e8f0',
      size: Math.max(0.04, parentRadius * 0.03),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });

    return { ringGeo, ringMat, debrisGeo, debrisMat };
  }, [inner, outer, parentRadius]);

  useEffect(() => {
    return () => {
      gpu.ringGeo.dispose();
      gpu.ringMat.dispose();
      gpu.debrisGeo.dispose();
      gpu.debrisMat.dispose();
    };
  }, [gpu]);

  useEffect(() => {
    gpu.ringMat.opacity = active ? Math.min(0.75, ringDensity * 0.72) : 0;
    gpu.debrisMat.opacity = active ? Math.min(0.9, ringDensity * 0.88) : 0;
  }, [active, ringDensity, gpu]);

  useFrame((_state, delta) => {
    if (!active || !ringGroupRef.current) return;
    ringGroupRef.current.rotation.y += Math.min(delta, 0.05) * 0.25;
  });

  if (!active) return null;

  return (
    <group ref={ringGroupRef} name={`roche-ring-${parentId}`}>
      <mesh
        geometry={gpu.ringGeo}
        material={gpu.ringMat}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={NOOP_RAYCAST}
      />
      <points
        geometry={gpu.debrisGeo}
        material={gpu.debrisMat}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};
