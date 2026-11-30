import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { StarField } from '@/entities/StarField/StarField';
import { Planet } from '@/entities/Planet/Planet';
import { Sun } from '@/entities/Sun/Sun';
import { AssetManager } from '@/engine/assets/AssetManager';
import { getOuterWorldMaps } from '@/engine/assets/ProceduralOuterWorldMaps';
import {
  ASTEROID_KEYS,
  CELESTIAL_BODIES,
  CelestialBodyData,
  DWARF_KEYS,
  MOON_KEYS,
  PLANET_KEYS,
} from '@/data/celestialData';
import { useAppStore } from '@/stores/useAppStore';
import {
  CompareGroupPreset,
  usePlanetSandboxStore,
} from '@/stores/usePlanetSandboxStore';
import { QUAOAR_CELESTIAL_ENTRY } from '@/simulation/ephemeris/EphemerisJ2000Physics';

const LOCAL_TEXTURE_IDS = new Set([
  'sun',
  'mercury',
  'venus',
  'earth',
  'moon',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
]);

function createRadialRingGeometry(
  innerRadius: number,
  outerRadius: number,
  segments = 72
): THREE.RingGeometry {
  const geo = new THREE.RingGeometry(innerRadius, outerRadius, segments);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const span = Math.max(1e-4, outerRadius - innerRadius);
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    const u = Math.max(0, Math.min(1, (r - innerRadius) / span));
    uv.setXY(i, u, 0.5);
  }
  uv.needsUpdate = true;
  return geo;
}

function createProceduralRingTexture(
  colorHex: string,
  bandCount = 6,
  baseOpacity = 0.45
): THREE.DataTexture {
  const width = 128;
  const bytes = new Uint8Array(width * 4);
  const c = new THREE.Color(colorHex);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);
  for (let i = 0; i < width; i++) {
    const t = i / (width - 1);
    const edgeFade = Math.sin(t * Math.PI);
    const bands = 0.55 + 0.45 * Math.sin(t * bandCount * Math.PI * 2);
    const alpha = Math.max(0, Math.min(255, Math.round(edgeFade * bands * baseOpacity * 255)));
    const p = i * 4;
    bytes[p] = r;
    bytes[p + 1] = g;
    bytes[p + 2] = b;
    bytes[p + 3] = alpha;
  }
  const tex = new THREE.DataTexture(bytes, width, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const LazyGravityDropArena = React.lazy(() => import('./GravityDropArena'));
const LazySpinTiltTurntable = React.lazy(() => import('./SpinTiltTurntable'));
const LazyDensityTankView = React.lazy(() => import('./DensityTankView'));
const LazySplitSphereComparator = React.lazy(() => import('./SplitSphereComparator'));

export interface CompareCatalogEntry {
  id: string;
  nameEn: string;
  nameVi: string;
  type: CelestialBodyData['type'];
  diameterKm: number;
  gravityMs2: number;
  dayLengthHours: number;
  axialTiltDeg: number;
  meanTemperatureC: number;
  color: string;
  raw?: CelestialBodyData;
}

export const COMPARE_GROUP_PRESETS: Record<CompareGroupPreset, readonly string[]> = {
  all_35: [
    'sun',
    ...PLANET_KEYS,
    ...MOON_KEYS,
    ...DWARF_KEYS,
    'dwarf_quaoar',
    ...ASTEROID_KEYS,
  ],
  eight_planets: [...PLANET_KEYS],
  solid_worlds: [
    'earth',
    'venus',
    'mars',
    'mercury',
    'ganymede',
    'titan',
    'callisto',
    'io',
    'moon',
    'europa',
    'triton',
    'dwarf_pluto',
    'dwarf_eris',
    'titania',
    'rhea',
    'oberon',
    'iapetus',
    'dwarf_haumea',
    'dwarf_makemake',
    'dwarf_quaoar',
    'dwarf_ceres',
    'vesta',
    'psyche',
    'phobos',
    'deimos',
  ],
  ocean_worlds: [
    'earth',
    'europa',
    'enceladus',
    'ganymede',
    'callisto',
    'titan',
    'triton',
    'dwarf_ceres',
    'dwarf_pluto',
  ],
  dwarf_and_asteroids: [
    ...DWARF_KEYS,
    'dwarf_quaoar',
    ...ASTEROID_KEYS,
  ],
};

export function getCompareCatalogBodies(): CompareCatalogEntry[] {
  const seen = new Set<string>();
  const entries: CompareCatalogEntry[] = [];

  for (const id of COMPARE_GROUP_PRESETS.all_35) {
    if (seen.has(id)) continue;
    seen.add(id);
    const body = CELESTIAL_BODIES[id] ?? (id === 'dwarf_quaoar' ? QUAOAR_CELESTIAL_ENTRY : undefined);
    if (body) {
      entries.push({
        id: body.id,
        nameEn: body.displayNameEn ?? body.displayName,
        nameVi: body.displayNameVi ?? body.displayName,
        type: body.type,
        diameterKm: body.diameterKm,
        gravityMs2: body.gravityMs2,
        dayLengthHours: body.dayLengthHours,
        axialTiltDeg: body.axialTiltDeg,
        meanTemperatureC: body.meanTemperatureC,
        color: body.color,
        raw: body,
      });
    }
  }

  return entries;
}

export function getComparePresetBodyIds(preset: CompareGroupPreset): string[] {
  const list = COMPARE_GROUP_PRESETS[preset] ?? COMPARE_GROUP_PRESETS.eight_planets;
  return [...list];
}

function resolveBodyData(id: string, fallbackId: string): CelestialBodyData {
  if (CELESTIAL_BODIES[id]) return CELESTIAL_BODIES[id];
  if (id === 'dwarf_quaoar') return QUAOAR_CELESTIAL_ENTRY;
  return CELESTIAL_BODIES[fallbackId] || CELESTIAL_BODIES.earth;
}

function scaleCompareBody(raw: CelestialBodyData, targetRadius: number): CelestialBodyData {
  const ratio = raw.visualRadius > 0 ? targetRadius / raw.visualRadius : 1;
  return {
    ...raw,
    visualRadius: targetRadius,
    visualDistance: 0,
    rings: raw.rings
      ? {
          ...raw.rings,
          innerRadius: raw.rings.innerRadius * ratio,
          outerRadius: raw.rings.outerRadius * ratio,
        }
      : undefined,
  };
}

const LineupFormation: React.FC<{ preset: CompareGroupPreset; trueSize: boolean }> = ({
  preset,
  trueSize,
}) => {
  const ids = useMemo(() => getComparePresetBodyIds(preset), [preset]);
  const sphereGeo = useMemo(() => new THREE.SphereGeometry(1, 32, 24), []);
  const spinRefs = useRef<Array<THREE.Mesh | null>>([]);

  const items = useMemo(() => {
    const rawList = ids.map((id) => resolveBodyData(id, 'earth'));
    const maxDia = Math.max(1, ...rawList.map((b) => b.diameterKm));
    const maxCols = 9;
    const assets = AssetManager.getInstance();

    return rawList.map((b, idx) => {
      const r = trueSize
        ? Math.max(0.18, (b.diameterKm / maxDia) * 6.5)
        : Math.max(0.45, Math.min(2.6, Math.log10(Math.max(10, b.diameterKm)) * 0.42));
      const col = idx % maxCols;
      const row = Math.floor(idx / maxCols);
      const x = (col - (Math.min(rawList.length, maxCols) - 1) / 2) * 5.6;
      const y = (Math.floor((rawList.length - 1) / maxCols) / 2 - row) * 5.2;

      const isLocalTex = LOCAL_TEXTURE_IDS.has(b.id);
      let mat: THREE.MeshStandardMaterial;
      if (isLocalTex) {
        const tex = assets.loadTexture(b.id, () =>
          assets.getProceduralPlanetTexture(b.id, b.color)
        );
        mat = new THREE.MeshStandardMaterial({
          map: tex,
          color: '#ffffff',
          roughness: b.type === 'star' ? 0.25 : 0.68,
          metalness: 0.04,
          emissive: b.type === 'star' ? b.emissiveColor ?? b.color : '#000000',
          emissiveMap: b.type === 'star' ? tex : null,
          emissiveIntensity: b.type === 'star' ? 0.9 : 0.0,
        });
      } else {
        const outer = getOuterWorldMaps(b.id, 'standard');
        mat = new THREE.MeshStandardMaterial({
          map: outer.albedoMap,
          normalMap: outer.normalMap,
          roughnessMap: outer.roughnessMap,
          emissiveMap: outer.emissiveMap ?? null,
          emissive: outer.emissiveMap ? '#ffffff' : '#000000',
          emissiveIntensity: outer.emissiveMap ? 0.85 : 0.0,
          metalness: outer.metalness,
          roughness: outer.baseRoughness,
        });
      }

      const tiltRad = THREE.MathUtils.degToRad(b.axialTiltDeg ?? 0);
      const dayH = Math.max(2, Math.abs(b.dayLengthHours || 24));
      const sign = (b.rotationSpeed ?? 1) < 0 || b.axialTiltDeg > 90 ? -1 : 1;
      const spinVel = sign * Math.min(0.45, Math.max(0.08, (24 / dayH) * 0.16));

      let ringGeo: THREE.RingGeometry | null = null;
      let ringMat: THREE.MeshBasicMaterial | null = null;
      let localRingTex: THREE.DataTexture | null = null;

      if (b.rings) {
        const ringScale = b.visualRadius > 0 ? r / b.visualRadius : 0.4;
        const innerR = Math.max(r * 1.18, b.rings.innerRadius * ringScale);
        const outerR = Math.max(innerR + 0.15, b.rings.outerRadius * ringScale);
        ringGeo = createRadialRingGeometry(innerR, outerR, 72);
        const isSaturn = b.id === 'saturn' || b.rings.preset === 'saturn';
        const ringTex = isSaturn
          ? assets.getSaturnRingsTexture()
          : (localRingTex = createProceduralRingTexture(
              b.rings.color ?? '#94a3b8',
              b.rings.bandCount ?? 6,
              b.rings.opacity ?? 0.5
            ));
        ringMat = new THREE.MeshBasicMaterial({
          map: ringTex,
          color: isSaturn ? '#f5ead6' : '#ffffff',
          transparent: true,
          opacity: isSaturn ? 0.92 : b.rings.opacity ?? 0.6,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
      }

      return {
        id: b.id,
        idx,
        radius: r,
        pos: [x, y, 0] as [number, number, number],
        tiltRad,
        spinVel,
        mat,
        ringGeo,
        ringMat,
        localRingTex,
      };
    });
  }, [ids, trueSize]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    for (let i = 0; i < items.length; i++) {
      const mesh = spinRefs.current[i];
      if (mesh) {
        mesh.rotation.y += dt * items[i].spinVel;
      }
    }
  });

  useEffect(() => {
    return () => {
      sphereGeo.dispose();
    };
  }, [sphereGeo]);

  useEffect(() => {
    return () => {
      items.forEach((item) => {
        item.mat.dispose();
        item.ringGeo?.dispose();
        item.ringMat?.dispose();
        item.localRingTex?.dispose();
      });
    };
  }, [items]);

  return (
    <group name="compare-lineup-formation">
      {items.map((item) => (
        <group key={item.id} position={item.pos} rotation={[0, 0, -item.tiltRad]}>
          <mesh
            ref={(el) => {
              spinRefs.current[item.idx] = el;
            }}
            geometry={sphereGeo}
            material={item.mat}
            scale={item.radius}
            raycast={NOOP_RAYCAST}
          />
          {item.ringGeo && item.ringMat && (
            <mesh
              geometry={item.ringGeo}
              material={item.ringMat}
              rotation={[Math.PI / 2, 0, 0]}
              raycast={NOOP_RAYCAST}
            />
          )}
        </group>
      ))}
    </group>
  );
};

export const CompareScene: React.FC = () => {
  const planetAId = useAppStore((state) => state.comparePlanetA);
  const planetBId = useAppStore((state) => state.comparePlanetB);
  const trueSize = useAppStore((state) => state.compareTrueSize);

  const subMode = usePlanetSandboxStore((state) => state.compareSubMode);
  const groupPreset = usePlanetSandboxStore((state) => state.compareGroupPreset);

  const rawDataA = resolveBodyData(planetAId, 'earth');
  const rawDataB = resolveBodyData(planetBId, 'jupiter');

  const { dataA, dataB, offsetX } = useMemo(() => {
    if (!trueSize) {
      const modA = { ...rawDataA, visualDistance: 0 };
      const modB = { ...rawDataB, visualDistance: 0 };
      const extA = modA.rings ? modA.rings.outerRadius : modA.visualRadius;
      const extB = modB.rings ? modB.rings.outerRadius : modB.visualRadius;
      return {
        dataA: modA,
        dataB: modB,
        offsetX: Math.max(20, (extA + extB) * 0.72 + 6),
      };
    }

    const maxDia = Math.max(rawDataA.diameterKm, rawDataB.diameterKm);
    const scaleFactor = 14.0 / maxDia;
    const radA = Math.max(0.22, rawDataA.diameterKm * scaleFactor);
    const radB = Math.max(0.22, rawDataB.diameterKm * scaleFactor);

    const modA = scaleCompareBody(rawDataA, radA);
    const modB = scaleCompareBody(rawDataB, radB);
    const extA = modA.rings ? modA.rings.outerRadius : modA.visualRadius;
    const extB = modB.rings ? modB.rings.outerRadius : modB.visualRadius;

    return {
      dataA: modA,
      dataB: modB,
      offsetX: Math.max(20, (extA + extB) * 0.75 + 6),
    };
  }, [rawDataA, rawDataB, trueSize]);

  const presetIds = useMemo(() => getComparePresetBodyIds(groupPreset), [groupPreset]);

  return (
    <group>
      <StarField />
      <ambientLight intensity={0.4} color="#1a2540" />
      <directionalLight position={[50, 20, 50]} intensity={2.0} color="#ffffff" />

      {subMode === 'lineup' && <LineupFormation preset={groupPreset} trueSize={trueSize} />}

      {subMode === 'gravity_drop' && (
        <Suspense fallback={null}>
          <LazyGravityDropArena bodyAId={planetAId} bodyBId={planetBId} />
        </Suspense>
      )}

      {subMode === 'spin_tilt' && (
        <Suspense fallback={null}>
          <LazySpinTiltTurntable bodyIds={presetIds} />
        </Suspense>
      )}

      {subMode === 'density_tank' && (
        <Suspense fallback={null}>
          <LazyDensityTankView bodyAId={planetAId} bodyBId={planetBId} />
        </Suspense>
      )}

      {subMode === 'split_sphere' && (
        <Suspense fallback={null}>
          <LazySplitSphereComparator bodyAId={planetAId} bodyBId={planetBId} />
        </Suspense>
      )}

      {(subMode === 'dual' || subMode === 'survival_matrix') && (
        <>
          {/* Body A on the Left */}
          <group position={[-offsetX, 0, 0]}>
            {dataA.id === 'sun' ? (
              <Sun key="compare-a-sun" radiusOverride={dataA.visualRadius} omitLights hideEvents />
            ) : (
              <Planet key={`compare-a-${dataA.id}`} data={dataA} hideMoons hideEvents sunPosition={[50, 20, 50]} />
            )}
          </group>

          {/* Body B on the Right */}
          <group position={[offsetX, 0, 0]}>
            {dataB.id === 'sun' ? (
              <Sun key="compare-b-sun" radiusOverride={dataB.visualRadius} omitLights hideEvents />
            ) : (
              <Planet key={`compare-b-${dataB.id}`} data={dataB} hideMoons hideEvents sunPosition={[50, 20, 50]} />
            )}
          </group>
        </>
      )}
    </group>
  );
};
