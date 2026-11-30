import React, { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import {
  ImpactMaterial,
  PlanetImpactRecord,
  usePlanetSandboxStore,
} from '@/stores/usePlanetSandboxStore';

const EMPTY_IMPACTS: PlanetImpactRecord[] = [];

const IMPACTOR_DENSITY_KG_M3: Record<ImpactMaterial, number> = {
  ice: 920,
  rock: 2700,
  iron: 7800,
};

const TARGET_DENSITY_KG_M3: Record<string, number> = {
  jupiter: 1326,
  saturn: 687,
  uranus: 1270,
  neptune: 1638,
  moon: 3344,
  mars: 3933,
  earth: 5514,
  venus: 5243,
  mercury: 5427,
};

export interface PiGroupImpactResult {
  craterDiameterKm: number;
  energyMt: number;
  shockwaveRadiusDeg: number;
  ejectaRadiusKm: number;
  isGasGiantScar: boolean;
  targetGravityMs2: number;
}

/**
 * Holsapple/Schmidt-Housen Pi-group impact scaling for planetary craters & gas-giant scars.
 */
export function computePiGroupImpact(params: {
  bodyId: string;
  material: ImpactMaterial;
  diameterKm: number;
  velocityKms: number;
}): PiGroupImpactResult {
  const body = CELESTIAL_BODIES[params.bodyId];
  const g = Math.max(0.002, body?.gravityMs2 ?? 9.81);
  const rhoI = IMPACTOR_DENSITY_KG_M3[params.material] ?? 2700;
  const rhoT = TARGET_DENSITY_KG_M3[params.bodyId] ?? 3000;
  const dKm = Math.max(0.01, Number.isFinite(params.diameterKm) ? params.diameterKm : 1.0);
  const vKms = Math.max(1.0, Number.isFinite(params.velocityKms) ? params.velocityKms : 20.0);

  const dM = dKm * 1000;
  const vMs = vKms * 1000;
  const volumeM3 = (Math.PI / 6) * Math.pow(dM, 3);
  const massKg = volumeM3 * rhoI;
  const energyJ = 0.5 * massKg * vMs * vMs;
  const energyMt = energyJ / 4.184e15;

  // Pi-group transient crater scaling: D ~ 1.161 * (rhoI/rhoT)^(1/3) * d^0.78 * v^0.44 * g^-0.22
  const transientDiameterM =
    1.161 *
    Math.pow(rhoI / rhoT, 1 / 3) *
    Math.pow(dM, 0.78) *
    Math.pow(vMs, 0.44) *
    Math.pow(g, -0.22);

  const finalDiameterKm = (transientDiameterM * 1.25) / 1000;
  const bodyRadiusKm = Math.max(10, (body?.diameterKm ?? 12742) * 0.5);
  const shockwaveRadiusDeg = Math.min(140, Math.max(2, (finalDiameterKm / bodyRadiusKm) * 57.2958 * 2.4));

  const isGasGiantScar = body?.type === 'gas_giant' || body?.type === 'ice_giant';

  return {
    craterDiameterKm: Number(Math.max(0.05, finalDiameterKm).toFixed(3)),
    energyMt: Number(Math.max(0.001, energyMt).toFixed(3)),
    shockwaveRadiusDeg: Number(shockwaveRadiusDeg.toFixed(2)),
    ejectaRadiusKm: Number((finalDiameterKm * 2.8).toFixed(2)),
    isGasGiantScar,
    targetGravityMs2: g,
  };
}

export function latLonToLocalVector(
  latDeg: number,
  lonDeg: number,
  radius: number,
  out = new THREE.Vector3()
): THREE.Vector3 {
  const clampedLat = Math.max(-90, Math.min(90, Number.isFinite(latDeg) ? latDeg : 0));
  const safeLon = Number.isFinite(lonDeg) ? lonDeg : 0;
  const latRad = THREE.MathUtils.degToRad(clampedLat);
  const lonRad = THREE.MathUtils.degToRad(safeLon);
  const cosLat = Math.cos(latRad);
  out.set(
    radius * cosLat * Math.cos(lonRad),
    radius * Math.sin(latRad),
    -radius * cosLat * Math.sin(lonRad)
  );
  return out;
}

interface ImpactMarkerMeshProps {
  impact: PlanetImpactRecord;
  planetRadius: number;
  bodyDiameterKm: number;
  ringGeo: THREE.RingGeometry;
  coreGeo: THREE.CircleGeometry;
  scarColor: string;
}

const ImpactMarkerMesh: React.FC<ImpactMarkerMeshProps> = ({
  impact,
  planetRadius,
  bodyDiameterKm,
  ringGeo,
  coreGeo,
  scarColor,
}) => {
  const ringRef = useRef<THREE.Mesh>(null);
  const ageRef = useRef(0);

  const { pos, quat, baseScale } = useMemo(() => {
    const normal = latLonToLocalVector(impact.latDeg, impact.lonDeg, 1, new THREE.Vector3()).normalize();
    const position = normal.clone().multiplyScalar(planetRadius * 1.012);
    const orientation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    const angularScale = THREE.MathUtils.clamp((impact.craterDiameterKm / Math.max(100, bodyDiameterKm)) * 6.5, 0.04, 0.45);
    return {
      pos: position,
      quat: orientation,
      baseScale: planetRadius * angularScale,
    };
  }, [impact.latDeg, impact.lonDeg, impact.craterDiameterKm, planetRadius, bodyDiameterKm]);

  const materials = useMemo(() => {
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#fb923c',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: scarColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    return { ringMat, coreMat };
  }, [scarColor]);

  useEffect(() => {
    return () => {
      materials.ringMat.dispose();
      materials.coreMat.dispose();
    };
  }, [materials]);

  useFrame((_state, delta) => {
    const mesh = ringRef.current;
    if (!mesh) return;
    ageRef.current += Math.min(delta, 0.05);
    const pulse = (ageRef.current * 0.85) % 1;
    mesh.scale.setScalar(baseScale * (1 + pulse * 2.4));
    materials.ringMat.opacity = Math.max(0.08, (1 - pulse) * 0.85);
  });

  return (
    <group position={pos} quaternion={quat}>
      <mesh
        ref={ringRef}
        geometry={ringGeo}
        material={materials.ringMat}
        scale={baseScale}
        raycast={NOOP_RAYCAST}
      />
      <mesh
        geometry={coreGeo}
        material={materials.coreMat}
        scale={baseScale * 0.65}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};

export interface PlanetaryImpactLayerProps {
  bodyId: string;
  radius: number;
  interactive?: boolean;
  materialPreset?: ImpactMaterial;
  diameterKm?: number;
  velocityKms?: number;
  onSurfaceImpact?: (record: PlanetImpactRecord) => void;
}

export const PlanetaryImpactLayer: React.FC<PlanetaryImpactLayerProps> = ({
  bodyId,
  radius,
  interactive,
  materialPreset = 'rock',
  diameterKm = 10,
  velocityKms = 20,
  onSurfaceImpact,
}) => {
  const impacts = usePlanetSandboxStore((s) => s.bodies[bodyId]?.impacts ?? EMPTY_IMPACTS);
  const recordImpact = usePlanetSandboxStore((s) => s.recordImpact);
  const storeArmed = usePlanetSandboxStore((s) => s.impactClickArmed);
  const isInteractive = interactive ?? storeArmed;
  const body = CELESTIAL_BODIES[bodyId];
  const isGasGiant = body?.type === 'gas_giant' || body?.type === 'ice_giant';
  const scarColor = isGasGiant ? '#451a03' : '#f97316';

  const shared = useMemo(() => {
    const ringGeo = new THREE.RingGeometry(0.75, 1.0, 32);
    const coreGeo = new THREE.CircleGeometry(0.65, 24);
    const hitGeo = new THREE.SphereGeometry(1.015, 24, 16);
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    return { ringGeo, coreGeo, hitGeo, hitMat };
  }, []);

  useEffect(() => {
    return () => {
      shared.ringGeo.dispose();
      shared.coreGeo.dispose();
      shared.hitGeo.dispose();
      shared.hitMat.dispose();
    };
  }, [shared]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!isInteractive) return;
    e.stopPropagation();
    const localPoint = e.object.worldToLocal(e.point.clone()).normalize();
    const latDeg = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(localPoint.y, -1, 1)));
    const lonDeg = THREE.MathUtils.radToDeg(Math.atan2(-localPoint.z, localPoint.x));
    const result = computePiGroupImpact({
      bodyId,
      material: materialPreset,
      diameterKm,
      velocityKms,
    });
    const record: PlanetImpactRecord = {
      id: `imp-${Date.now()}-${Math.round(Math.random() * 1000)}`,
      latDeg,
      lonDeg,
      material: materialPreset,
      diameterKm,
      velocityKms,
      craterDiameterKm: result.craterDiameterKm,
      energyMt: result.energyMt,
      timestampMs: Date.now(),
    };
    recordImpact(bodyId, record);
    onSurfaceImpact?.(record);
  };

  return (
    <group name={`impact-layer-${bodyId}`}>
      {isInteractive && (
        <mesh
          geometry={shared.hitGeo}
          material={shared.hitMat}
          scale={radius}
          onClick={handleClick}
        />
      )}
      {impacts.map((imp) => (
        <ImpactMarkerMesh
          key={imp.id}
          impact={imp}
          planetRadius={radius}
          bodyDiameterKm={body?.diameterKm ?? 12742}
          ringGeo={shared.ringGeo}
          coreGeo={shared.coreGeo}
          scarColor={scarColor}
        />
      ))}
    </group>
  );
};
