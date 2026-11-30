import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import {
  ASTEROID_KEYS,
  CELESTIAL_BODIES,
  CelestialBodyData,
  computePerihelionOrbitPosition,
} from '@/data/celestialData';
import { AssetManager } from '@/engine/assets/AssetManager';
import { getOuterWorldMaps } from '@/engine/assets/ProceduralOuterWorldMaps';
import { CameraManager } from '@/engine/camera/CameraManager';
import { PerformanceManager } from '@/engine/performance/PerformanceManager';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { OrbitLine } from '@/entities/Orbits/OrbitLine';
import { useAppStore } from '@/stores/useAppStore';

interface TrojanKuiperLayerProps {
  onSelect: (id: string) => void;
  onFocus: (id: string) => void;
  visible?: boolean;
}

export const BENNU_EJECTION_CONFIG = {
  particleCount: 48,
  minRadiusScale: 1.05,
  maxRadiusScale: 2.35,
} as const;

function hashDet(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Generates a deterministic sculpted non-spherical BufferGeometry for a named asteroid.
 */
function buildSculptedAsteroidGeometry(id: string): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const len = v.length() || 1;
    const nx = v.x / len;
    const ny = v.y / len;
    const nz = v.z / len;

    let r = 1.0;
    if (id === 'bennu') {
      // Spinning-top equatorial ridge diamond profile
      r = 0.86 + 0.24 * Math.pow(1.0 - Math.abs(ny), 1.6);
      r += 0.06 * Math.sin(nx * 7.0 + nz * 5.0);
    } else if (id === 'vesta') {
      // Oblate protoplanet with flattened Rheasilvia south-pole impact basin & 22 km central peak
      v.x *= 1.12;
      v.z *= 1.06;
      v.y *= 0.88;
      const southBasin = ny < -0.55 ? 0.18 * ((-ny - 0.55) / 0.45) : 0;
      const centralPeak = ny < -0.92 ? 0.08 * ((-ny - 0.92) / 0.08) : 0;
      r = 1.0 - southBasin + centralPeak + 0.05 * Math.sin(nx * 6.0) * Math.cos(nz * 6.0);
    } else if (id === 'psyche') {
      // Bilobed metallic core remnant with crater concavities
      v.x *= 1.24;
      v.y *= 0.82;
      v.z *= 0.94;
      r = 0.95 + 0.08 * Math.cos(nx * 4.5 + ny * 3.2);
    } else {
      // Pallas: irregular dimpled triaxial silicate body
      v.x *= 1.08;
      v.y *= 0.92;
      v.z *= 1.02;
      r = 0.94 + 0.09 * Math.sin(nx * 5.5 + ny * 4.1) * Math.cos(nz * 4.8);
    }

    pos.setXYZ(i, v.x * r, v.y * r, v.z * r);
  }

  geo.computeVertexNormals();
  return geo;
}

interface SelectableAsteroidProps {
  body: CelestialBodyData;
  onSelect: (id: string) => void;
  onFocus: (id: string) => void;
  sharedHitGeo: THREE.BufferGeometry;
}

const SelectableAsteroidEntity: React.FC<SelectableAsteroidProps> = ({
  body,
  onSelect,
  onFocus,
  sharedHitGeo,
}) => {
  const targetId = useAppStore((s) => s.targetId);
  const setHoveredId = useAppStore((s) => s.setHoveredId);
  const rootRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const bennuDustRef = useRef<THREE.Points>(null);
  const scratchPos = useMemo(() => new THREE.Vector3(), []);
  const scratchWorldScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);

  const isSelected = targetId === body.id;

  const assets = useMemo(() => {
    const geo = buildSculptedAsteroidGeometry(body.id);
    const pbrMaps = getOuterWorldMaps(body.id, isSelected ? 'high' : 'standard');
    const isMetallic = body.id === 'psyche';
    const mat = new THREE.MeshStandardMaterial({
      color: isMetallic ? '#e2e8f0' : body.color,
      map: pbrMaps.albedoMap,
      normalMap: pbrMaps.normalMap,
      roughnessMap: pbrMaps.roughnessMap,
      roughness: isMetallic ? 0.34 : pbrMaps.baseRoughness,
      metalness: isMetallic ? 0.78 : pbrMaps.metalness,
      emissive: body.emissiveColor ?? '#334155',
      emissiveIntensity: 0.08,
    });
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    let bennuDustGeo: THREE.BufferGeometry | null = null;
    let bennuDustMat: THREE.PointsMaterial | null = null;
    if (body.id === 'bennu') {
      const sprite = AssetManager.getInstance().getSoftParticleMap();
      const dustPos = new Float32Array(BENNU_EJECTION_CONFIG.particleCount * 3);
      for (let i = 0; i < BENNU_EJECTION_CONFIG.particleCount; i++) {
        const theta = hashDet(i * 19.3 + 1) * Math.PI * 2;
        const rad =
          body.visualRadius *
          (BENNU_EJECTION_CONFIG.minRadiusScale +
            hashDet(i * 31.7 + 2) *
              (BENNU_EJECTION_CONFIG.maxRadiusScale - BENNU_EJECTION_CONFIG.minRadiusScale));
        const y = (hashDet(i * 47.1 + 3) - 0.5) * body.visualRadius * 0.9;
        dustPos[i * 3] = Math.cos(theta) * rad;
        dustPos[i * 3 + 1] = y;
        dustPos[i * 3 + 2] = Math.sin(theta) * rad;
      }
      bennuDustGeo = new THREE.BufferGeometry();
      bennuDustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
      bennuDustMat = new THREE.PointsMaterial({
        map: sprite,
        color: '#cbd5e1',
        size: Math.max(0.06, body.visualRadius * 0.14),
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      });
    }

    return { geo, mat, hitMat, bennuDustGeo, bennuDustMat };
  }, [body.id, body.color, body.emissiveColor, body.visualRadius, isSelected]);

  useEffect(() => {
    return () => {
      assets.geo.dispose();
      assets.mat.dispose();
      assets.hitMat.dispose();
      assets.bennuDustGeo?.dispose();
      assets.bennuDustMat?.dispose();
    };
  }, [assets]);

  useFrame(({ clock }) => {
    const simTime = SimulationClock.getInstance().simulationTime;
    computePerihelionOrbitPosition(body, simTime, scratchPos);
    if (rootRef.current) {
      rootRef.current.position.copy(scratchPos);
    }
    if (meshRef.current) {
      meshRef.current.rotation.y = SimulationClock.calculateRotationAngle(
        body.rotationSpeed,
        simTime
      );
    }
    if (bennuDustRef.current) {
      bennuDustRef.current.rotation.y = clock.elapsedTime * 0.55;
      if (assets.bennuDustMat && typeof bennuDustRef.current.getWorldScale === 'function') {
        bennuDustRef.current.getWorldScale(scratchWorldScale);
        const bennuBaseSize = Math.max(0.06, body.visualRadius * 0.14);
        assets.bennuDustMat.size = bennuBaseSize * Math.max(0.001, scratchWorldScale.x);
      }
    }
  });

  const dimmed = Boolean(targetId && targetId !== 'sun' && targetId !== body.id);
  const omegaRad = THREE.MathUtils.degToRad(body.perihelionLongitudeDeg ?? 0);

  return (
    <>
      <group rotation={[0, omegaRad, 0]}>
        <OrbitLine
          distance={body.visualDistance}
          color={body.emissiveColor ?? body.color}
          isSelected={isSelected}
          dimmed={dimmed}
          eccentricity={body.eccentricity ?? 0.12}
          inclinationDeg={body.orbitalInclinationDeg ?? 5.0}
        />
      </group>

      <group ref={rootRef} name={`asteroid-${body.id}`}>
        <mesh
          ref={meshRef}
          geometry={assets.geo}
          material={assets.mat}
          scale={body.visualRadius}
          raycast={NOOP_RAYCAST}
        />
        {body.id === 'bennu' && assets.bennuDustGeo && assets.bennuDustMat && (
          <points
            ref={bennuDustRef}
            name="bennu-dust-ejections"
            geometry={assets.bennuDustGeo}
            material={assets.bennuDustMat}
            raycast={NOOP_RAYCAST}
          />
        )}
        <mesh
          geometry={sharedHitGeo}
          material={assets.hitMat}
          scale={Math.max(1.8, body.visualRadius * 3.4)}
          onClick={(e) => {
            if (e.delta > 6) return;
            e.stopPropagation();
            onSelect(body.id);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            onFocus(body.id);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredId(body.id);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHoveredId(null);
            document.body.style.cursor = 'auto';
          }}
        />
      </group>
    </>
  );
};

export const TrojanKuiperLayer: React.FC<TrojanKuiperLayerProps> = ({
  onSelect,
  onFocus,
  visible = true,
}) => {
  const storeVisible = useAppStore(
    (s) => (s as unknown as { showTrojanKuiper?: boolean }).showTrojanKuiper ?? true
  );
  const quality = useAppStore((s) => s.graphicsQuality);
  const detectedGPUTier = useAppStore((s) => s.detectedGPUTier);

  const isVisible = visible && storeVisible;

  const jupiterTrojanGroupRef = useRef<THREE.Group>(null);
  const greekInstRef = useRef<THREE.InstancedMesh>(null);
  const trojanInstRef = useRef<THREE.InstancedMesh>(null);
  const kuiperInstRef = useRef<THREE.InstancedMesh>(null);
  const oortPointsRef = useRef<THREE.Points>(null);

  const l1Ref = useRef<THREE.Mesh>(null);
  const l2Ref = useRef<THREE.Mesh>(null);
  const l3Ref = useRef<THREE.Mesh>(null);
  const l4Ref = useRef<THREE.Mesh>(null);
  const l5Ref = useRef<THREE.Mesh>(null);

  const scratchEarthPos = useMemo(() => new THREE.Vector3(), []);
  const scratchJupPos = useMemo(() => new THREE.Vector3(), []);
  const scratchWorldScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const scratchDummy = useMemo(() => new THREE.Object3D(), []);

  const counts = useMemo(() => {
    const profile = PerformanceManager.getInstance().getQualityProfile(quality, detectedGPUTier);
    const scale =
      profile.resolvedTier === 'LOW'
        ? 0.35
        : profile.resolvedTier === 'MEDIUM'
        ? 0.65
        : profile.resolvedTier === 'HIGH'
        ? 0.85
        : 1.0;
    return {
      trojanPerCamp: Math.round(180 * scale),
      kuiperCount: Math.round(640 * scale),
      oortCount: Math.round(900 * scale),
    };
  }, [quality, detectedGPUTier]);

  const gpu = useMemo(() => {
    const softParticleMap = AssetManager.getInstance().getSoftParticleMap();
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const hitGeo = new THREE.SphereGeometry(1, 10, 8);
    const lagrangeGeo = new THREE.OctahedronGeometry(0.55, 0);

    const greekMat = new THREE.MeshStandardMaterial({
      color: '#d6bfa8',
      roughness: 0.9,
      metalness: 0.08,
    });
    const trojanMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.9,
      metalness: 0.08,
    });
    const kuiperMat = new THREE.MeshStandardMaterial({
      color: '#93c5fd',
      roughness: 0.78,
      metalness: 0.06,
      emissive: '#1e3a8a',
      emissiveIntensity: 0.14,
    });

    const lagrangeCollinearMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const lagrangeTriangularMat = new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });

    // Faint Oort Cloud outer spherical shell (~880 - 1260 visual units)
    const oortPos = new Float32Array(counts.oortCount * 3);
    for (let i = 0; i < counts.oortCount; i++) {
      const u = hashDet(i * 13.7 + 1.1) * 2 - 1;
      const phi = hashDet(i * 29.3 + 2.7) * Math.PI * 2;
      const rad = 880 + hashDet(i * 47.9 + 5.3) * 380;
      const sinTheta = Math.sqrt(Math.max(0, 1 - u * u));
      oortPos[i * 3] = rad * sinTheta * Math.cos(phi);
      oortPos[i * 3 + 1] = rad * u;
      oortPos[i * 3 + 2] = rad * sinTheta * Math.sin(phi);
    }
    const oortGeo = new THREE.BufferGeometry();
    oortGeo.setAttribute('position', new THREE.BufferAttribute(oortPos, 3));
    const oortMat = new THREE.PointsMaterial({
      map: softParticleMap,
      color: '#bae6fd',
      size: 6.5,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return {
      rockGeo,
      hitGeo,
      lagrangeGeo,
      greekMat,
      trojanMat,
      kuiperMat,
      lagrangeCollinearMat,
      lagrangeTriangularMat,
      oortGeo,
      oortMat,
    };
  }, [counts.oortCount]);

  useEffect(() => {
    return () => {
      gpu.rockGeo.dispose();
      gpu.hitGeo.dispose();
      gpu.lagrangeGeo.dispose();
      gpu.greekMat.dispose();
      gpu.trojanMat.dispose();
      gpu.kuiperMat.dispose();
      gpu.lagrangeCollinearMat.dispose();
      gpu.lagrangeTriangularMat.dispose();
      gpu.oortGeo.dispose();
      gpu.oortMat.dispose();
    };
  }, [gpu]);

  // Populate Jupiter L4 (Greek, +60°), L5 (Trojan, -60°), and Kuiper Belt (30-50 AU -> 298..415)
  useEffect(() => {
    const jupRadius = CELESTIAL_BODIES.jupiter.visualDistance;

    const populateCamp = (inst: THREE.InstancedMesh | null, centerAngle: number, seedOffset: number) => {
      if (!inst) return;
      inst.count = counts.trojanPerCamp;
      for (let i = 0; i < counts.trojanPerCamp; i++) {
        const s = seedOffset + i * 7.3;
        const spreadAngle = (hashDet(s + 1) - 0.5) * 0.62;
        const radialOffset = (hashDet(s + 2) - 0.5) * 18.0;
        const heightOffset = (hashDet(s + 3) - 0.5) * 7.5;
        const scale = 0.16 + hashDet(s + 4) * 0.34;
        const theta = centerAngle + spreadAngle;
        const r = jupRadius + radialOffset;

        scratchDummy.position.set(Math.cos(theta) * r, heightOffset, Math.sin(theta) * r);
        scratchDummy.rotation.set(hashDet(s + 5) * Math.PI, hashDet(s + 6) * Math.PI, 0);
        scratchDummy.scale.setScalar(scale);
        scratchDummy.updateMatrix();
        inst.setMatrixAt(i, scratchDummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    };

    populateCamp(greekInstRef.current, Math.PI / 3, 100);
    populateCamp(trojanInstRef.current, -Math.PI / 3, 5000);

    if (kuiperInstRef.current) {
      kuiperInstRef.current.count = counts.kuiperCount;
      for (let i = 0; i < counts.kuiperCount; i++) {
        const s = 9000 + i * 11.7;
        const r = 298 + hashDet(s + 1) * 118; // 30 - 50 AU visual belt outside Neptune (290)
        const theta = hashDet(s + 2) * Math.PI * 2;
        const y = (hashDet(s + 3) - 0.5) * 18.0;
        const scale = 0.18 + hashDet(s + 4) * 0.44;
        scratchDummy.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
        scratchDummy.rotation.set(hashDet(s + 5) * Math.PI, hashDet(s + 6) * Math.PI, 0);
        scratchDummy.scale.setScalar(scale);
        scratchDummy.updateMatrix();
        kuiperInstRef.current.setMatrixAt(i, scratchDummy.matrix);
      }
      kuiperInstRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [counts, scratchDummy]);

  useFrame(() => {
    if (!isVisible) return;
    const cam = CameraManager.getInstance();
    const simTime = SimulationClock.getInstance().simulationTime;

    // Track Sun-Earth L1–L5 points live
    cam.getLiveBodyPosition('earth', scratchEarthPos);
    const rEarth = scratchEarthPos.length() || 68;
    const earthAngle = Math.atan2(scratchEarthPos.z, scratchEarthPos.x);
    const cos60 = 0.5;
    const sin60 = 0.8660254;
    const ex = scratchEarthPos.x;
    const ey = scratchEarthPos.y;
    const ez = scratchEarthPos.z;

    if (l1Ref.current) l1Ref.current.position.set(ex * 0.89, ey * 0.89, ez * 0.89);
    if (l2Ref.current) l2Ref.current.position.set(ex * 1.11, ey * 1.11, ez * 1.11);
    if (l3Ref.current) l3Ref.current.position.set(-ex, -ey, -ez);
    if (l4Ref.current) {
      const a4 = earthAngle + Math.PI / 3;
      l4Ref.current.position.set(Math.cos(a4) * rEarth, ey * cos60, Math.sin(a4) * rEarth);
    }
    if (l5Ref.current) {
      const a5 = earthAngle - Math.PI / 3;
      l5Ref.current.position.set(Math.cos(a5) * rEarth, ey * sin60 * 0.1, Math.sin(a5) * rEarth);
    }

    // Sync Jupiter L4 (Greek) / L5 (Trojan) camps with Jupiter's live orbital azimuth
    if (jupiterTrojanGroupRef.current) {
      cam.getLiveBodyPosition('jupiter', scratchJupPos);
      const jupAngle = Math.atan2(scratchJupPos.z, scratchJupPos.x);
      jupiterTrojanGroupRef.current.rotation.y = -jupAngle;
    }

    if (kuiperInstRef.current) {
      kuiperInstRef.current.rotation.y = simTime * 0.004;
      if (typeof kuiperInstRef.current.getWorldScale === 'function') {
        kuiperInstRef.current.getWorldScale(scratchWorldScale);
        const isTabletop = Math.max(0.001, scratchWorldScale.x) < 0.1;
        kuiperInstRef.current.count = isTabletop
          ? Math.min(counts.kuiperCount, 120)
          : counts.kuiperCount;
        if (greekInstRef.current) {
          greekInstRef.current.count = isTabletop
            ? Math.min(counts.trojanPerCamp, 45)
            : counts.trojanPerCamp;
        }
        if (trojanInstRef.current) {
          trojanInstRef.current.count = isTabletop
            ? Math.min(counts.trojanPerCamp, 45)
            : counts.trojanPerCamp;
        }
      }
    }
    if (oortPointsRef.current) {
      oortPointsRef.current.rotation.y = simTime * 0.0012;
      if (typeof oortPointsRef.current.getWorldScale === 'function') {
        oortPointsRef.current.getWorldScale(scratchWorldScale);
        const effScale = Math.max(0.001, scratchWorldScale.x);
        oortPointsRef.current.visible = effScale >= 0.1;
        gpu.oortMat.size = 6.5 * effScale;
      }
    }
  });

  if (!isVisible) return null;

  return (
    <group name="trojan-kuiper-layer">
      {/* Sun-Earth L1–L5 Lagrange Markers */}
      <mesh ref={l1Ref} name="lagrange-se-l1" geometry={gpu.lagrangeGeo} material={gpu.lagrangeCollinearMat} raycast={NOOP_RAYCAST} />
      <mesh ref={l2Ref} name="lagrange-se-l2" geometry={gpu.lagrangeGeo} material={gpu.lagrangeCollinearMat} raycast={NOOP_RAYCAST} />
      <mesh ref={l3Ref} name="lagrange-se-l3" geometry={gpu.lagrangeGeo} material={gpu.lagrangeCollinearMat} raycast={NOOP_RAYCAST} />
      <mesh ref={l4Ref} name="lagrange-se-l4" geometry={gpu.lagrangeGeo} material={gpu.lagrangeTriangularMat} raycast={NOOP_RAYCAST} />
      <mesh ref={l5Ref} name="lagrange-se-l5" geometry={gpu.lagrangeGeo} material={gpu.lagrangeTriangularMat} raycast={NOOP_RAYCAST} />

      {/* Jupiter L4 (Greek) & L5 (Trojan) InstancedMesh Clouds */}
      <group ref={jupiterTrojanGroupRef}>
        <instancedMesh
          ref={greekInstRef}
          name="jupiter-l4-greek-trojans"
          args={[gpu.rockGeo, gpu.greekMat, 180]}
          frustumCulled={false}
          raycast={NOOP_RAYCAST}
        />
        <instancedMesh
          ref={trojanInstRef}
          name="jupiter-l5-trojan-camp"
          args={[gpu.rockGeo, gpu.trojanMat, 180]}
          frustumCulled={false}
          raycast={NOOP_RAYCAST}
        />
      </group>

      {/* Kuiper Belt Disk (30-50 AU) */}
      <instancedMesh
        ref={kuiperInstRef}
        name="kuiper-belt-disk"
        args={[gpu.rockGeo, gpu.kuiperMat, 640]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />

      {/* Faint Oort Cloud Outer Shell */}
      <points
        ref={oortPointsRef}
        name="oort-cloud-shell"
        geometry={gpu.oortGeo}
        material={gpu.oortMat}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />

      {/* Selectable 3D Asteroids: Vesta, Pallas, Psyche, Bennu */}
      {ASTEROID_KEYS.map((key) => {
        const body = CELESTIAL_BODIES[key];
        if (!body) return null;
        return (
          <SelectableAsteroidEntity
            key={key}
            body={body}
            onSelect={onSelect}
            onFocus={onFocus}
            sharedHitGeo={gpu.hitGeo}
          />
        );
      })}
    </group>
  );
};
