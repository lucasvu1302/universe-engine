import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { AssetManager } from '@/engine/assets/AssetManager';

export type PlumeMoonId = 'io' | 'europa' | 'triton';

export const MOON_PLUME_SPECS = {
  io: {
    umbrellaHeightKm: 300,
    plumeSites: ['Tvashtar', 'Pele', 'Prometheus'] as const,
    lavaLakeName: 'Loki Patera',
  },
  europa: {
    polarRegion: 'south',
    plumeHeightKm: 200,
  },
  triton: {
    riseKm: 8,
    bendDeg: 90,
    driftKm: 150,
    geysers: ['Hili', 'Mahilani'] as const,
  },
} as const;

export interface MoonPlumeRimLayerProps {
  moonId: PlumeMoonId;
  moonRadius: number;
  visible?: boolean;
}

/**
 * Generates deterministic umbrella-canopy plume points rising from Io's limb (~300 km scaled).
 */
export function buildIoUmbrellaPlumePoints(
  moonRadius: number,
  pointCount: number = 36
): THREE.Vector3[] {
  const safeR = Math.max(0.1, moonRadius);
  const maxHeight = safeR * 0.24; // Exaggerated 300 km silhouette over Io's limb
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < pointCount; i++) {
    const t = i / Math.max(1, pointCount - 1);
    const angle = (i * 2.39996) % (Math.PI * 2);
    const spread = Math.sin(t * Math.PI * 0.85) * safeR * 0.26;
    const h = Math.sin(t * Math.PI * 0.5) * maxHeight;
    pts.push(new THREE.Vector3(Math.cos(angle) * spread, safeR + h, Math.sin(angle) * spread));
  }
  return pts;
}

/**
 * Generates Triton's 8 km vertical nitrogen geyser stem bending 90 deg into a 150 km downwind plume.
 */
export function buildTritonBentPlumePoints(
  moonRadius: number,
  pointCount: number = 24
): THREE.Vector3[] {
  const safeR = Math.max(0.1, moonRadius);
  const rise = safeR * 0.08;
  const drift = safeR * 0.45;
  const pts: THREE.Vector3[] = [];
  const half = Math.max(2, Math.floor(pointCount * 0.35));

  for (let i = 0; i < pointCount; i++) {
    if (i < half) {
      const f = i / half;
      // South polar geyser rising radially outward
      pts.push(new THREE.Vector3(0, -(safeR + rise * f), 0));
    } else {
      const f = (i - half) / Math.max(1, pointCount - half - 1);
      // 90-degree horizontal downwind nitrogen streak
      pts.push(new THREE.Vector3(drift * f, -(safeR + rise), Math.sin(f * 3.0) * safeR * 0.03));
    }
  }
  return pts;
}

/**
 * Renders limb-visible planetary moon volcanic/cryovolcanic plumes:
 * - Io: 300 km umbrella plumes + Loki Patera volcanic glow
 * - Europa: South polar water vapor plumes
 * - Triton: 8 km vertical nitrogen stems bending 90° into 150 km dark downwind plumes
 */
export const MoonPlumeRimLayer: React.FC<MoonPlumeRimLayerProps> = ({
  moonId,
  moonRadius,
  visible = true,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const pointsRef = useRef<THREE.Points>(null);
  const scratchWorldScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const basePlumeSize = moonRadius * (moonId === 'triton' ? 0.14 : 0.18);

  const gpu = useMemo(() => {
    const sprite = AssetManager.getInstance().getSoftParticleMap();
    const positions: number[] = [];

    if (moonId === 'io') {
      const canopy = buildIoUmbrellaPlumePoints(moonRadius, 48);
      for (const p of canopy) positions.push(p.x, p.y, p.z);
    } else if (moonId === 'europa') {
      for (let i = 0; i < 32; i++) {
        const t = i / 31;
        const a = i * 1.7;
        const spread = t * moonRadius * 0.16;
        positions.push(
          Math.cos(a) * spread,
          -(moonRadius * (1.01 + t * 0.22)),
          Math.sin(a) * spread
        );
      }
    } else {
      const bent = buildTritonBentPlumePoints(moonRadius, 32);
      for (const p of bent) positions.push(p.x, p.y, p.z);
    }

    const plumeGeo = new THREE.BufferGeometry();
    plumeGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

    const plumeMat = new THREE.PointsMaterial({
      map: sprite,
      color: moonId === 'io' ? '#bae6fd' : moonId === 'europa' ? '#e0f2fe' : '#475569',
      size: moonRadius * (moonId === 'triton' ? 0.14 : 0.18),
      sizeAttenuation: true,
      transparent: true,
      opacity: moonId === 'triton' ? 0.72 : 0.78,
      blending: moonId === 'triton' ? THREE.NormalBlending : THREE.AdditiveBlending,
      depthWrite: false,
    });

    const lokiGeo = moonId === 'io' ? new THREE.SphereGeometry(moonRadius * 0.11, 12, 10) : null;
    const lokiMat =
      moonId === 'io'
        ? new THREE.MeshBasicMaterial({
            color: '#ff5a1f',
            transparent: true,
            opacity: 0.88,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        : null;

    return { plumeGeo, plumeMat, lokiGeo, lokiMat };
  }, [moonId, moonRadius]);

  useEffect(() => {
    return () => {
      gpu.plumeGeo.dispose();
      gpu.plumeMat.dispose();
      gpu.lokiGeo?.dispose();
      gpu.lokiMat?.dispose();
    };
  }, [gpu]);

  useFrame(({ clock }) => {
    if (!visible || !pointsRef.current) return;
    const pulse = 0.95 + 0.08 * Math.sin(clock.elapsedTime * 2.4);
    pointsRef.current.scale.setScalar(pulse);
    if (typeof pointsRef.current.getWorldScale === 'function') {
      pointsRef.current.getWorldScale(scratchWorldScale);
      gpu.plumeMat.size = basePlumeSize * Math.max(0.001, scratchWorldScale.x);
    }
  });

  if (!visible) return null;

  return (
    <group ref={groupRef} name={`moon-plume-rim-${moonId}`}>
      <points
        ref={pointsRef}
        geometry={gpu.plumeGeo}
        material={gpu.plumeMat}
        raycast={NOOP_RAYCAST}
      />
      {moonId === 'io' && gpu.lokiGeo && gpu.lokiMat && (
        <mesh
          name="io-loki-patera-glow"
          position={[moonRadius * 0.72, moonRadius * 0.24, moonRadius * 0.62]}
          geometry={gpu.lokiGeo}
          material={gpu.lokiMat}
          raycast={NOOP_RAYCAST}
        />
      )}
    </group>
  );
};
