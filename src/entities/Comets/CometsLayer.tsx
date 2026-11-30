import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import {
  COMET_CATALOG_LIST,
  CometSpec,
  computeCometVelocityDir,
  computeCometWorldPosition,
  evaluateCometActivity,
} from '@/data/cometCatalog';
import { CELESTIAL_BODIES, computePerihelionOrbitPosition } from '@/data/celestialData';
import { OrbitLine } from '@/entities/Orbits/OrbitLine';
import { AssetManager } from '@/engine/assets/AssetManager';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { useAppStore } from '@/stores/useAppStore';

interface CometsLayerProps {
  onSelect: (id: string) => void;
  onFocus: (id: string) => void;
}

export interface ExtendedCometSpec extends Omit<CometSpec, 'id'> {
  id: string;
  isBilobed?: boolean;
}

export const COMET_67P_SPEC: ExtendedCometSpec = {
  id: 'comet_67p',
  visualDistance: 132,
  eccentricity: 0.641,
  inclinationDeg: 7.04,
  perihelionLongitudeDeg: 108,
  orbitalSpeed: 0.42,
  initialPhase: 1.35,
  realPerihelionAU: 1.243,
  realAphelionAU: 5.683,
  realEccentricity: 0.641,
  periodYears: 6.44,
  comaColor: '#93c5fd',
  ionTailColor: '#38bdf8',
  dustTailColor: '#fef08a',
  isBilobed: true,
};

let _vel67pA: THREE.Vector3 | null = null;
let _vel67pB: THREE.Vector3 | null = null;

export function computeComet67PWorldPosition(simTime: number, out: THREE.Vector3): THREE.Vector3 {
  return computePerihelionOrbitPosition(CELESTIAL_BODIES.comet_67p, simTime, out);
}

function computeAnyCometWorldPosition(id: string, simTime: number, out: THREE.Vector3): THREE.Vector3 {
  if (id === 'comet_67p') {
    return computeComet67PWorldPosition(simTime, out);
  }
  return computeCometWorldPosition(id, simTime, out);
}

function computeAnyCometVelocityDir(id: string, simTime: number, out: THREE.Vector3): THREE.Vector3 {
  if (id !== 'comet_67p') {
    return computeCometVelocityDir(id, simTime, out);
  }
  const safeTime = Number.isFinite(simTime) ? simTime : 0;
  if (!_vel67pA) _vel67pA = new THREE.Vector3();
  if (!_vel67pB) _vel67pB = new THREE.Vector3();
  computeComet67PWorldPosition(safeTime - 0.05, _vel67pA);
  computeComet67PWorldPosition(safeTime + 0.05, _vel67pB);
  out.subVectors(_vel67pB, _vel67pA);
  return out.lengthSq() < 1e-10 ? out.set(0, 0, 1) : out.normalize();
}

const _yAxis = new THREE.Vector3(0, 1, 0);
const _scratchPos = new THREE.Vector3();
const _scratchAntiSun = new THREE.Vector3();
const _scratchVel = new THREE.Vector3();
const _scratchDustDir = new THREE.Vector3();
const _scratchQuat = new THREE.Quaternion();

interface CometItemProps {
  spec: ExtendedCometSpec;
  onSelect: (id: string) => void;
  onFocus: (id: string) => void;
  sharedNucleusGeo: THREE.BufferGeometry;
  sharedBilobedLobeGeo: THREE.BufferGeometry;
  sharedHitGeo: THREE.BufferGeometry;
  sharedComaGeo: THREE.BufferGeometry;
  sharedTailGeo: THREE.BufferGeometry;
  softParticleMap: THREE.Texture;
}

const CometEntity: React.FC<CometItemProps> = ({
  spec,
  onSelect,
  onFocus,
  sharedNucleusGeo,
  sharedBilobedLobeGeo,
  sharedHitGeo,
  sharedComaGeo,
  sharedTailGeo,
  softParticleMap,
}) => {
  const selectedTarget = useAppStore((s) => s.targetId);
  const setHoveredId = useAppStore((s) => s.setHoveredId);

  const rootRef = useRef<THREE.Group>(null);
  const nucleusGroupRef = useRef<THREE.Group>(null);
  const comaRef = useRef<THREE.Mesh>(null);
  const ionTailRef = useRef<THREE.Mesh>(null);
  const dustTailRef = useRef<THREE.Mesh>(null);

  const mats = useMemo(() => {
    const nucleusMat = new THREE.MeshStandardMaterial({
      color: spec.isBilobed ? '#475569' : '#64748b',
      roughness: 0.92,
      metalness: 0.08,
      emissive: spec.comaColor,
      emissiveIntensity: 0.12,
    });
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const comaMat = new THREE.MeshBasicMaterial({
      map: softParticleMap,
      color: spec.comaColor,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ionMat = new THREE.MeshBasicMaterial({
      color: spec.ionTailColor,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const dustMat = new THREE.MeshBasicMaterial({
      color: spec.dustTailColor,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    return { nucleusMat, hitMat, comaMat, ionMat, dustMat };
  }, [spec.isBilobed, spec.comaColor, spec.ionTailColor, spec.dustTailColor, softParticleMap]);

  useEffect(() => {
    return () => {
      mats.nucleusMat.dispose();
      mats.hitMat.dispose();
      mats.comaMat.dispose();
      mats.ionMat.dispose();
      mats.dustMat.dispose();
    };
  }, [mats]);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const simTime = SimulationClock.getInstance().simulationTime;

    computeAnyCometWorldPosition(spec.id, simTime, _scratchPos);
    root.position.copy(_scratchPos);

    const dist = _scratchPos.length();
    const act = evaluateCometActivity(dist, spec.id);

    if (comaRef.current) {
      comaRef.current.scale.setScalar(act.comaScale * 1.15);
      mats.comaMat.opacity = 0.25 + act.activity * 0.65;
    }

    if (dist > 0.01) {
      _scratchAntiSun.copy(_scratchPos).divideScalar(dist);
    } else {
      _scratchAntiSun.set(1, 0, 0);
    }

    if (ionTailRef.current) {
      _scratchQuat.setFromUnitVectors(_yAxis, _scratchAntiSun);
      ionTailRef.current.quaternion.copy(_scratchQuat);
      const ionWidth = 0.45 + act.activity * 0.65;
      ionTailRef.current.scale.set(ionWidth, act.ionTailLength, ionWidth);
      mats.ionMat.opacity = 0.12 + act.activity * 0.46;
    }

    if (dustTailRef.current) {
      computeAnyCometVelocityDir(spec.id, simTime, _scratchVel);
      _scratchDustDir
        .copy(_scratchAntiSun)
        .multiplyScalar(0.78)
        .addScaledVector(_scratchVel, -0.48)
        .normalize();
      _scratchQuat.setFromUnitVectors(_yAxis, _scratchDustDir);
      dustTailRef.current.quaternion.copy(_scratchQuat);
      const dustWidth = 0.72 + act.activity * 1.15;
      dustTailRef.current.scale.set(dustWidth, act.dustTailLength, dustWidth);
      mats.dustMat.opacity = 0.1 + act.activity * 0.36;
    }

    if (nucleusGroupRef.current) {
      nucleusGroupRef.current.rotation.y += Math.min(delta, 0.05) * 0.8;
    }
  });

  const isSelected = selectedTarget === spec.id;
  const dimmed = Boolean(selectedTarget && selectedTarget !== 'sun' && selectedTarget !== spec.id);
  const omegaRad = THREE.MathUtils.degToRad(spec.perihelionLongitudeDeg);

  return (
    <>
      <group rotation={[0, omegaRad, 0]}>
        <OrbitLine
          distance={spec.visualDistance}
          color={spec.comaColor}
          isSelected={isSelected}
          dimmed={dimmed}
          eccentricity={spec.eccentricity}
          inclinationDeg={spec.inclinationDeg}
        />
      </group>

      <group ref={rootRef} name={`comet-${spec.id}`}>
        <group ref={nucleusGroupRef}>
          {spec.isBilobed ? (
            /* 67P/Churyumov-Gerasimenko bilobed contact-binary rubber-duck nucleus */
            <>
              <mesh
                geometry={sharedBilobedLobeGeo}
                material={mats.nucleusMat}
                position={[-0.24, -0.05, 0]}
                scale={[0.42, 0.34, 0.36]}
                raycast={NOOP_RAYCAST}
              />
              <mesh
                geometry={sharedBilobedLobeGeo}
                material={mats.nucleusMat}
                position={[0.28, 0.16, 0.04]}
                scale={[0.28, 0.24, 0.25]}
                raycast={NOOP_RAYCAST}
              />
              <mesh
                geometry={sharedBilobedLobeGeo}
                material={mats.nucleusMat}
                position={[0.04, 0.06, 0.01]}
                scale={[0.18, 0.14, 0.16]}
                raycast={NOOP_RAYCAST}
              />
            </>
          ) : (
            <mesh geometry={sharedNucleusGeo} material={mats.nucleusMat} raycast={NOOP_RAYCAST} />
          )}
        </group>
        <mesh
          geometry={sharedHitGeo}
          material={mats.hitMat}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(spec.id);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            onFocus(spec.id);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredId(spec.id);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHoveredId(null);
            document.body.style.cursor = 'auto';
          }}
        />
        <mesh
          ref={comaRef}
          geometry={sharedComaGeo}
          material={mats.comaMat}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          ref={ionTailRef}
          geometry={sharedTailGeo}
          material={mats.ionMat}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          ref={dustTailRef}
          geometry={sharedTailGeo}
          material={mats.dustMat}
          raycast={NOOP_RAYCAST}
        />
      </group>
    </>
  );
};

export const CometsLayer: React.FC<CometsLayerProps> = ({ onSelect, onFocus }) => {
  const shared = useMemo(() => {
    const softParticleMap = AssetManager.getInstance().getSoftParticleMap();
    const nucleusGeo = new THREE.DodecahedronGeometry(0.45, 0);
    const bilobedLobeGeo = new THREE.IcosahedronGeometry(1.0, 1);
    const hitGeo = new THREE.SphereGeometry(2.6, 12, 10);
    const comaGeo = new THREE.SphereGeometry(1.1, 16, 12);
    // Tapered cone whose apex (narrow tip) starts at y = 0 and flares outward along +Y
    const tailGeo = new THREE.CylinderGeometry(0.95, 0.08, 1.0, 14, 1, true);
    tailGeo.translate(0, 0.5, 0);
    return { softParticleMap, nucleusGeo, bilobedLobeGeo, hitGeo, comaGeo, tailGeo };
  }, []);

  useEffect(() => {
    return () => {
      shared.nucleusGeo.dispose();
      shared.bilobedLobeGeo.dispose();
      shared.hitGeo.dispose();
      shared.comaGeo.dispose();
      shared.tailGeo.dispose();
    };
  }, [shared]);

  const allComets = useMemo<ExtendedCometSpec[]>(
    () => [...COMET_CATALOG_LIST, COMET_67P_SPEC],
    []
  );

  return (
    <group name="comets-layer">
      {allComets.map((spec) => (
        <CometEntity
          key={spec.id}
          spec={spec}
          onSelect={onSelect}
          onFocus={onFocus}
          sharedNucleusGeo={shared.nucleusGeo}
          sharedBilobedLobeGeo={shared.bilobedLobeGeo}
          sharedHitGeo={shared.hitGeo}
          sharedComaGeo={shared.comaGeo}
          sharedTailGeo={shared.tailGeo}
          softParticleMap={shared.softParticleMap}
        />
      ))}
    </group>
  );
};
