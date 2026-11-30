import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import {
  DWARF_PLANET_LIST,
  DwarfPlanetProfile,
  computeDwarfPlanetPosition,
  computePlutoCharonPositions,
} from '@/data/dwarfPlanetCatalog';
import { CELESTIAL_BODIES, computePerihelionOrbitPosition } from '@/data/celestialData';
import { OrbitLine } from '@/entities/Orbits/OrbitLine';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { computeJ2000VisualPosition, QUAOAR_DWARF_PROFILE } from '@/simulation/ephemeris/EphemerisJ2000Physics';
import { useAppStore } from '@/stores/useAppStore';
import { usePlanetSandboxStore } from '@/stores/usePlanetSandboxStore';
import { getOuterWorldMaps } from '@/engine/assets/ProceduralOuterWorldMaps';

interface DwarfPlanetsLayerProps {
  onSelect: (id: string) => void;
  onFocus: (id: string) => void;
}

export interface ExtendedDwarfPlanetProfile extends Omit<DwarfPlanetProfile, 'key'> {
  key: string;
}

export const PLUTO_HAZE_SHELL_COUNT = 20;
export const PLUTO_HAZE_SHELL_RADII: ReadonlyArray<number> = Array.from(
  { length: PLUTO_HAZE_SHELL_COUNT },
  (_, i) => 1.02 + i * 0.016
);

export const QUAOAR_DUAL_RINGS = {
  innerRadiusScale: 3.8, // > 2.44 R fluid Roche limit
  innerWidthScale: 0.28,
  outerRadiusScale: 5.4,
  outerWidthScale: 0.22,
} as const;

export const QUAOAR_PROFILE: ExtendedDwarfPlanetProfile = QUAOAR_DWARF_PROFILE;

export const SEDNA_PROFILE: ExtendedDwarfPlanetProfile = {
  key: 'dwarf_sedna',
  name: 'Sedna',
  nameVi: 'Hành tinh lùn Sedna',
  zoneLabel: 'Inner Oort Cloud (Detached)',
  zoneLabelVi: 'Đám mây Oort trong (Quỹ đạo tách rời)',
  visualDistance: 460,
  visualRadius: 0.78,
  eccentricity: 0.72,
  inclinationDeg: 11.93,
  perihelionLongitudeDeg: 311.3,
  orbitalSpeed: 0.032,
  initialPhase: 0.7,
  axialTiltDeg: 0,
  realDistanceAU: 506.0,
  periodYears: 11400,
  diameterKm: 995,
  massKg: '~1.0 × 10²¹ kg',
  gravityMs2: 0.35,
  meanTemperatureC: -240,
  moonsCount: 0,
  color: '#c2410c',
  emissiveColor: '#fb7185',
  triaxialScale: [1.0, 0.98, 1.0],
  hasRing: false,
  hasBinaryMoon: false,
  description:
    'Deep-red detached trans-Neptunian dwarf world on an extraordinary 11,400-year elliptical orbit reaching toward the inner Oort Cloud.',
  descriptionVi:
    'Thiên thể đỏ thẫm tách rời ngoài Sao Hải Vương trên quỹ đạo elip cực dẹt chu kỳ 11.400 năm, vươn tới rìa trong Đám mây Oort.',
};

export function computeDwarfSednaPosition(simTime: number, out: THREE.Vector3): THREE.Vector3 {
  return computePerihelionOrbitPosition(CELESTIAL_BODIES.dwarf_sedna, simTime, out);
}

let _lazyCharonScratch: THREE.Vector3 | null = null;
let _lazyBaryScratch: THREE.Vector3 | null = null;

/**
 * Looks up any of the 7 dwarf planet profiles (`dwarf_ceres`, `dwarf_pluto`, `dwarf_haumea`,
 * `dwarf_makemake`, `dwarf_eris`, `dwarf_sedna`, `dwarf_quaoar`) safely.
 */
export function getExtendedDwarfProfile(key: string): ExtendedDwarfPlanetProfile | null {
  if (typeof key !== 'string') return null;
  const clean = key.trim();
  if (!clean) return null;
  if (clean === 'dwarf_quaoar') {
    return DWARF_PLANET_LIST.find((p) => p.key === 'dwarf_quaoar') ?? QUAOAR_PROFILE;
  }
  if (clean === 'dwarf_sedna') {
    return DWARF_PLANET_LIST.find((p) => p.key === 'dwarf_sedna') ?? SEDNA_PROFILE;
  }
  return DWARF_PLANET_LIST.find((p) => p.key === clean) ?? null;
}

/**
 * Samples 256 closed JPL J2000 orbital points over one full period for `<OrbitLine customPoints />`.
 */
export function sampleDwarfJ2000OrbitPoints(
  profile: ExtendedDwarfPlanetProfile,
  epochYear: number,
  epochDayOfYear: number,
  distScale: number = 1.0
): THREE.Vector3[] {
  const safeScale = Number.isFinite(distScale) && distScale > 0 ? distScale : 1.0;
  const scaledDist = profile.visualDistance * safeScale;
  const periodDays = Math.max(1, profile.periodYears * 365.25);
  const segments = 256;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < segments; i++) {
    const day = epochDayOfYear + (i / segments) * periodDays;
    const v = new THREE.Vector3();
    computeJ2000VisualPosition(profile.key, epochYear, day, scaledDist, v);
    pts.push(v);
  }
  if (pts.length > 0) {
    pts.push(pts[0].clone());
  }
  return pts;
}

/**
 * Computes heliocentric position (plus Pluto–Charon binary offsets when `hasBinaryMoon` is true),
 * routing through JPL J2000 elements when `j2000EpochEnabled` is active.
 */
export function computeDwarfBodyOrBinaryPosition(
  profile: ExtendedDwarfPlanetProfile,
  simTime: number,
  j2000EpochEnabled: boolean,
  epochYear: number,
  epochDayOfYear: number,
  outBody: THREE.Vector3,
  outCharon?: THREE.Vector3,
  outBary?: THREE.Vector3,
  distScale: number = 1.0
): void {
  const safeTime = Number.isFinite(simTime) ? simTime : 0;
  const safeScale = Number.isFinite(distScale) && distScale > 0 ? distScale : 1.0;
  const scaledDist = profile.visualDistance * safeScale;

  if (j2000EpochEnabled) {
    const dayCoord = epochDayOfYear + safeTime * 5.0;
    if (profile.hasBinaryMoon) {
      const charonTarget = outCharon ?? (_lazyCharonScratch ??= new THREE.Vector3());
      const baryTarget = outBary ?? (_lazyBaryScratch ??= new THREE.Vector3());
      computeJ2000VisualPosition(
        profile.key,
        epochYear,
        dayCoord,
        scaledDist,
        baryTarget
      );
      const sep = profile.binarySeparationVisual ?? 3.1;
      const q = profile.binaryMassRatio ?? 0.122;
      const plutoOffset = sep * (q / (1 + q));
      const charonOffset = sep * (1 / (1 + q));
      const binaryAngle = safeTime * 2.4;
      const tiltRad = 1.08;
      const ux = Math.cos(binaryAngle);
      const uy = Math.sin(binaryAngle) * Math.sin(tiltRad);
      const uz = Math.sin(binaryAngle) * Math.cos(tiltRad);
      outBody.set(
        baryTarget.x - ux * plutoOffset,
        baryTarget.y - uy * plutoOffset,
        baryTarget.z - uz * plutoOffset
      );
      charonTarget.set(
        baryTarget.x + ux * charonOffset,
        baryTarget.y + uy * charonOffset,
        baryTarget.z + uz * charonOffset
      );
      return;
    }

    computeJ2000VisualPosition(
      profile.key,
      epochYear,
      dayCoord,
      scaledDist,
      outBody
    );
    return;
  }

  if (profile.hasBinaryMoon) {
    const charonTarget = outCharon ?? (_lazyCharonScratch ??= new THREE.Vector3());
    const baryTarget = outBary ?? (_lazyBaryScratch ??= new THREE.Vector3());
    computePlutoCharonPositions(safeTime, outBody, charonTarget, baryTarget);
    if (safeScale !== 1.0) {
      const deltaScale = safeScale - 1.0;
      outBody.addScaledVector(baryTarget, deltaScale);
      charonTarget.addScaledVector(baryTarget, deltaScale);
      baryTarget.multiplyScalar(safeScale);
    }
  } else if (profile.key === 'dwarf_sedna') {
    computeDwarfSednaPosition(safeTime, outBody);
    if (safeScale !== 1.0) {
      outBody.multiplyScalar(safeScale);
    }
  } else {
    const computed = computeDwarfPlanetPosition(profile.key, safeTime, outBody);
    if (!computed) {
      SimulationClock.calculateOrbitPosition(
        {
          distance: scaledDist,
          speed: profile.orbitalSpeed,
          eccentricity: profile.eccentricity,
          inclinationDeg: profile.inclinationDeg,
          initialPhase: profile.initialPhase,
        },
        safeTime,
        outBody
      );
    } else if (safeScale !== 1.0) {
      outBody.multiplyScalar(safeScale);
    }
  }
}

let _scratchBodyPos: THREE.Vector3 | null = null;
let _scratchPlutoPos: THREE.Vector3 | null = null;
let _scratchCharonPos: THREE.Vector3 | null = null;
let _scratchBaryPos: THREE.Vector3 | null = null;
let _scratchDummy: THREE.Object3D | null = null;

interface DwarfItemProps {
  profile: ExtendedDwarfPlanetProfile;
  onSelect: (id: string) => void;
  onFocus: (id: string) => void;
  sharedSphereGeo: THREE.BufferGeometry;
  sharedHitGeo: THREE.BufferGeometry;
  sharedRingGeo: THREE.BufferGeometry;
}

const DwarfPlanetEntity: React.FC<DwarfItemProps> = ({
  profile,
  onSelect,
  onFocus,
  sharedSphereGeo,
  sharedHitGeo,
  sharedRingGeo,
}) => {
  const targetId = useAppStore((s) => s.targetId);
  const setHoveredId = useAppStore((s) => s.setHoveredId);
  const j2000EpochEnabled = usePlanetSandboxStore((s) => s.j2000EpochEnabled);
  const epochYear = usePlanetSandboxStore((s) => s.epochYear);
  const epochDayOfYear = usePlanetSandboxStore(
    (s) => (s as { epochDayOfYear?: number }).epochDayOfYear ?? 1
  );
  const distScale = usePlanetSandboxStore(
    (s) => s.bodies[profile.key]?.orbitalDistanceScale ?? 1.0
  );

  const j2000OrbitPoints = useMemo(() => {
    if (!j2000EpochEnabled) return undefined;
    return sampleDwarfJ2000OrbitPoints(profile, epochYear, epochDayOfYear, distScale);
  }, [j2000EpochEnabled, profile, epochYear, epochDayOfYear, distScale]);

  const primaryGroupRef = useRef<THREE.Group>(null);
  const bodyMeshRef = useRef<THREE.Mesh>(null);
  const charonMeshRef = useRef<THREE.Mesh>(null);
  const baryMarkerRef = useRef<THREE.Mesh>(null);
  const plutoHazeRef = useRef<THREE.InstancedMesh>(null);

  const isSelected = targetId === profile.key;

  const mats = useMemo(() => {
    const tier = isSelected ? 'high' : 'standard';
    const pbrMaps = getOuterWorldMaps(profile.key, tier);
    const isEris = profile.key === 'dwarf_eris';
    const bodyMat = new THREE.MeshStandardMaterial({
      color: isEris ? '#ffffff' : '#e2e8f0',
      map: pbrMaps.albedoMap,
      normalMap: pbrMaps.normalMap,
      roughnessMap: pbrMaps.roughnessMap,
      emissiveMap: pbrMaps.emissiveMap ?? null,
      roughness: isEris ? 0.24 : pbrMaps.baseRoughness,
      metalness: pbrMaps.metalness,
      emissive: new THREE.Color(profile.key === 'dwarf_ceres' ? '#ffffff' : profile.emissiveColor),
      emissiveIntensity: profile.key === 'dwarf_ceres' ? 0.35 : 0.12,
    });

    const ringMat = profile.hasRing
      ? new THREE.MeshBasicMaterial({
          color: profile.key === 'dwarf_quaoar' ? '#fca5a5' : '#bae6fd',
          transparent: true,
          opacity: 0.58,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      : null;

    const quaoarOuterRingGeo =
      profile.key === 'dwarf_quaoar'
        ? new THREE.RingGeometry(
            profile.visualRadius * QUAOAR_DUAL_RINGS.outerRadiusScale,
            profile.visualRadius * (QUAOAR_DUAL_RINGS.outerRadiusScale + QUAOAR_DUAL_RINGS.outerWidthScale),
            48
          )
        : null;

    const quaoarInnerRingGeo =
      profile.key === 'dwarf_quaoar'
        ? new THREE.RingGeometry(
            profile.visualRadius * QUAOAR_DUAL_RINGS.innerRadiusScale,
            profile.visualRadius * (QUAOAR_DUAL_RINGS.innerRadiusScale + QUAOAR_DUAL_RINGS.innerWidthScale),
            48
          )
        : null;

    const charonMaps = profile.hasBinaryMoon ? getOuterWorldMaps('charon', tier) : null;
    const charonMat =
      profile.hasBinaryMoon && charonMaps
        ? new THREE.MeshStandardMaterial({
            color: '#e2e8f0',
            map: charonMaps.albedoMap,
            normalMap: charonMaps.normalMap,
            roughnessMap: charonMaps.roughnessMap,
            roughness: 0.8,
            metalness: 0.05,
          })
        : null;

    const plutoHazeMat =
      profile.key === 'dwarf_pluto'
        ? new THREE.MeshBasicMaterial({
            color: '#60a5fa',
            transparent: true,
            opacity: 0.042,
            side: THREE.BackSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        : null;

    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    return {
      bodyMat,
      ringMat,
      quaoarInnerRingGeo,
      quaoarOuterRingGeo,
      charonMat,
      plutoHazeMat,
      hitMat,
    };
  }, [profile, isSelected]);

  useEffect(() => {
    if (profile.key === 'dwarf_pluto' && plutoHazeRef.current) {
      const dummy = (_scratchDummy ??= new THREE.Object3D());
      plutoHazeRef.current.count = PLUTO_HAZE_SHELL_COUNT;
      for (let i = 0; i < PLUTO_HAZE_SHELL_COUNT; i++) {
        dummy.position.set(0, 0, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(profile.visualRadius * PLUTO_HAZE_SHELL_RADII[i]);
        dummy.updateMatrix();
        plutoHazeRef.current.setMatrixAt(i, dummy.matrix);
      }
      plutoHazeRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [profile.key, profile.visualRadius]);

  useEffect(() => {
    return () => {
      mats.bodyMat.dispose();
      mats.ringMat?.dispose();
      mats.quaoarInnerRingGeo?.dispose();
      mats.quaoarOuterRingGeo?.dispose();
      mats.charonMat?.dispose();
      mats.plutoHazeMat?.dispose();
      mats.hitMat.dispose();
    };
  }, [mats]);

  useFrame((_, delta) => {
    const simTime = SimulationClock.getInstance().simulationTime;

    if (profile.hasBinaryMoon) {
      const plutoPos = (_scratchPlutoPos ??= new THREE.Vector3());
      const charonPos = (_scratchCharonPos ??= new THREE.Vector3());
      const baryPos = (_scratchBaryPos ??= new THREE.Vector3());
      computeDwarfBodyOrBinaryPosition(
        profile,
        simTime,
        j2000EpochEnabled,
        epochYear,
        epochDayOfYear,
        plutoPos,
        charonPos,
        baryPos,
        distScale
      );
      primaryGroupRef.current?.position.copy(plutoPos);
      charonMeshRef.current?.position.copy(charonPos);
      baryMarkerRef.current?.position.copy(baryPos);
    } else {
      const bodyPos = (_scratchBodyPos ??= new THREE.Vector3());
      computeDwarfBodyOrBinaryPosition(
        profile,
        simTime,
        j2000EpochEnabled,
        epochYear,
        epochDayOfYear,
        bodyPos,
        undefined,
        undefined,
        distScale
      );
      primaryGroupRef.current?.position.copy(bodyPos);
    }

    if (bodyMeshRef.current) {
      bodyMeshRef.current.rotation.y += delta * (profile.key === 'dwarf_haumea' ? 1.8 : 0.45);
    }
  });

  const omegaRad = THREE.MathUtils.degToRad(profile.perihelionLongitudeDeg);
  const tiltRad = THREE.MathUtils.degToRad(profile.axialTiltDeg);

  return (
    <>
      <group rotation={[0, j2000EpochEnabled ? 0 : omegaRad, 0]}>
        <OrbitLine
          distance={profile.visualDistance * distScale}
          color={profile.emissiveColor}
          isSelected={isSelected}
          eccentricity={profile.eccentricity}
          inclinationDeg={profile.inclinationDeg}
          customPoints={j2000OrbitPoints}
        />
      </group>

      <group ref={primaryGroupRef} name={`dwarf-body-${profile.key}`}>
        <group rotation={[tiltRad * 0.25, 0, tiltRad * 0.4]}>
          <mesh
            ref={bodyMeshRef}
            geometry={sharedSphereGeo}
            material={mats.bodyMat}
            scale={[
              profile.visualRadius * profile.triaxialScale[0],
              profile.visualRadius * profile.triaxialScale[1],
              profile.visualRadius * profile.triaxialScale[2],
            ]}
            raycast={NOOP_RAYCAST}
          />
          {profile.key === 'dwarf_pluto' && mats.plutoHazeMat && (
            <instancedMesh
              ref={plutoHazeRef}
              name="pluto-20-haze-shells"
              args={[sharedSphereGeo, mats.plutoHazeMat, PLUTO_HAZE_SHELL_COUNT]}
              frustumCulled={false}
              raycast={NOOP_RAYCAST}
            />
          )}
          {profile.key === 'dwarf_quaoar' && mats.ringMat && mats.quaoarInnerRingGeo && mats.quaoarOuterRingGeo ? (
            <>
              <mesh
                name="quaoar-inner-roche-ring"
                geometry={mats.quaoarInnerRingGeo}
                material={mats.ringMat}
                rotation={[Math.PI * 0.48, 0, 0]}
                raycast={NOOP_RAYCAST}
              />
              <mesh
                name="quaoar-outer-roche-ring"
                geometry={mats.quaoarOuterRingGeo}
                material={mats.ringMat}
                rotation={[Math.PI * 0.48, 0, 0]}
                raycast={NOOP_RAYCAST}
              />
            </>
          ) : (
            profile.hasRing &&
            mats.ringMat && (
              <mesh
                geometry={sharedRingGeo}
                material={mats.ringMat}
                rotation={[Math.PI * 0.48, 0, 0]}
                scale={profile.visualRadius * 1.95}
                raycast={NOOP_RAYCAST}
              />
            )
          )}
        </group>

        <mesh
          geometry={sharedHitGeo}
          material={mats.hitMat}
          scale={Math.max(1.8, profile.visualRadius * 2.2)}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(profile.key);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            onFocus(profile.key);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredId(profile.key);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHoveredId(null);
            document.body.style.cursor = 'auto';
          }}
        />
      </group>

      {profile.hasBinaryMoon && mats.charonMat && (
        <>
          <mesh
            ref={charonMeshRef}
            name="charon-mordor-macula"
            geometry={sharedSphereGeo}
            material={mats.charonMat}
            scale={profile.visualRadius * 0.52}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            ref={baryMarkerRef}
            geometry={sharedSphereGeo}
            material={mats.ringMat ?? mats.charonMat}
            scale={0.14}
            raycast={NOOP_RAYCAST}
          />
        </>
      )}
    </>
  );
};

export const DwarfPlanetsLayer: React.FC<DwarfPlanetsLayerProps> = ({ onSelect, onFocus }) => {
  const shared = useMemo(() => {
    const sphereGeo = new THREE.SphereGeometry(1, 24, 18);
    const hitGeo = new THREE.SphereGeometry(1, 10, 8);
    const ringGeo = new THREE.RingGeometry(0.95, 1.15, 48);
    return { sphereGeo, hitGeo, ringGeo };
  }, []);

  useEffect(() => {
    return () => {
      shared.sphereGeo.dispose();
      shared.hitGeo.dispose();
      shared.ringGeo.dispose();
    };
  }, [shared]);

  const allProfiles = useMemo<ExtendedDwarfPlanetProfile[]>(() => {
    const base: ExtendedDwarfPlanetProfile[] = [...DWARF_PLANET_LIST];
    if (!base.some((p) => p.key === 'dwarf_quaoar')) {
      base.push(QUAOAR_PROFILE);
    }
    if (!base.some((p) => p.key === 'dwarf_sedna')) {
      base.push(SEDNA_PROFILE);
    }
    return base;
  }, []);

  return (
    <group name="dwarf-planets-layer">
      {allProfiles.map((profile) => (
        <DwarfPlanetEntity
          key={profile.key}
          profile={profile}
          onSelect={onSelect}
          onFocus={onFocus}
          sharedSphereGeo={shared.sphereGeo}
          sharedHitGeo={shared.hitGeo}
          sharedRingGeo={shared.ringGeo}
        />
      ))}
    </group>
  );
};
