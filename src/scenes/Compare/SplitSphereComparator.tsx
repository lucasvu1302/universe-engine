import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import {
  getPlanetaryInteriorProfile,
  PLANETARY_INTERIORS_DATA,
} from '@/data/planetaryInteriorsData';
import { AssetManager } from '@/engine/assets/AssetManager';
import { getOuterWorldMaps } from '@/engine/assets/ProceduralOuterWorldMaps';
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

export interface InteriorLayerSpec {
  id: string;
  labelEn: string;
  labelVi: string;
  radiusFraction: number;
  color: string;
  emissiveColor?: string;
}

export interface InteriorLayerSummary {
  bodyId: string;
  category: 'star' | 'rocky' | 'gas_giant' | 'ice_giant' | 'icy_world';
  layers: InteriorLayerSpec[];
}

function resolveCategoryForBody(bodyId: string): InteriorLayerSummary['category'] {
  const body = CELESTIAL_BODIES[bodyId];
  const type = body?.type ?? 'rocky';
  if (bodyId === 'sun' || type === 'star') return 'star';
  if (type === 'gas_giant') return 'gas_giant';
  if (type === 'ice_giant') return 'ice_giant';
  if (
    bodyId === 'europa' ||
    bodyId === 'enceladus' ||
    bodyId === 'ganymede' ||
    bodyId === 'callisto' ||
    bodyId === 'titan' ||
    bodyId === 'triton' ||
    type === 'dwarf_planet'
  ) {
    return 'icy_world';
  }
  return 'rocky';
}

export function getInteriorLayerSummary(bodyId: string): InteriorLayerSummary {
  const category = resolveCategoryForBody(bodyId);
  if (PLANETARY_INTERIORS_DATA[bodyId]) {
    const profile = getPlanetaryInteriorProfile(bodyId);
    return {
      bodyId,
      category,
      layers: profile.layers.map((layer) => ({
        id: layer.id,
        labelEn: layer.nameEn,
        labelVi: layer.nameVi,
        radiusFraction: layer.outerRadiusNorm,
        color: layer.colorHex,
        emissiveColor: layer.emissiveHex,
      })),
    };
  }

  const body = CELESTIAL_BODIES[bodyId];
  if (category === 'star') {
    return {
      bodyId,
      category,
      layers: [
        { id: 'core', labelEn: 'Fusion Core', labelVi: 'Lõi Nhiệt Hạch', radiusFraction: 0.25, color: '#fef08a', emissiveColor: '#fde047' },
        { id: 'radiative', labelEn: 'Radiative Zone', labelVi: 'Vùng Bức Xạ', radiusFraction: 0.7, color: '#fb923c', emissiveColor: '#ea580c' },
        { id: 'convective', labelEn: 'Convective Envelope', labelVi: 'Vỏ Đối Lưu', radiusFraction: 1.0, color: '#ea580c', emissiveColor: '#dc2626' },
      ],
    };
  }

  if (category === 'gas_giant') {
    return {
      bodyId,
      category,
      layers: [
        { id: 'core', labelEn: 'Rock-Ice Core', labelVi: 'Lõi Đá-Băng', radiusFraction: 0.18, color: '#cbd5e1', emissiveColor: '#94a3b8' },
        { id: 'metallic_h', labelEn: 'Liquid Metallic H', labelVi: 'Hydro Kim Loại Lỏng', radiusFraction: 0.76, color: '#38bdf8', emissiveColor: '#0284c7' },
        { id: 'molecular_h', labelEn: 'Molecular H₂/He', labelVi: 'Khí Quyển H₂/He', radiusFraction: 1.0, color: body?.color ?? '#d97706' },
      ],
    };
  }

  if (category === 'ice_giant') {
    return {
      bodyId,
      category,
      layers: [
        { id: 'core', labelEn: 'Silicate Core', labelVi: 'Lõi Silicat', radiusFraction: 0.22, color: '#94a3b8', emissiveColor: '#475569' },
        { id: 'superionic', labelEn: 'Superionic Water/CH₄', labelVi: 'Băng Siêu Ion', radiusFraction: 0.78, color: '#0ea5e9', emissiveColor: '#0369a1' },
        { id: 'envelope', labelEn: 'H₂/He/CH₄ Envelope', labelVi: 'Vỏ Khí Metan', radiusFraction: 1.0, color: body?.color ?? '#3b82f6' },
      ],
    };
  }

  if (category === 'icy_world') {
    return {
      bodyId,
      category,
      layers: [
        { id: 'core', labelEn: 'Silicate Core', labelVi: 'Lõi Đá', radiusFraction: 0.45, color: '#78716c', emissiveColor: '#57534e' },
        { id: 'ocean', labelEn: 'Subsurface Ocean', labelVi: 'Đại Dương Ngầm', radiusFraction: 0.85, color: '#0284c7', emissiveColor: '#0369a1' },
        { id: 'crust', labelEn: 'Icy Shell', labelVi: 'Vỏ Băng', radiusFraction: 1.0, color: body?.color ?? '#e2e8f0' },
      ],
    };
  }

  const coreFrac = bodyId === 'mercury' ? 0.82 : bodyId === 'moon' ? 0.22 : 0.54;
  return {
    bodyId,
    category: 'rocky',
    layers: [
      { id: 'inner_core', labelEn: 'Iron Core', labelVi: 'Lõi Sắt', radiusFraction: coreFrac, color: '#facc15', emissiveColor: '#f59e0b' },
      { id: 'mantle', labelEn: 'Silicate Mantle', labelVi: 'Manti Silicat', radiusFraction: 0.94, color: '#dc2626', emissiveColor: '#991b1b' },
      { id: 'crust', labelEn: 'Lithosphere Crust', labelVi: 'Vỏ Thạch Quyển', radiusFraction: 1.0, color: body?.color ?? '#64748b' },
    ],
  };
}

export interface SplitSphereComparatorProps {
  bodyAId: string;
  bodyBId: string;
}

const HemisphereShells: React.FC<{
  bodyId: string;
  summary: InteriorLayerSummary;
  side: 'left' | 'right';
  radius: number;
}> = ({ bodyId, summary, side, radius }) => {
  const phiStart = side === 'left' ? -Math.PI * 0.5 : Math.PI * 0.5;
  const offsetX = side === 'left' ? -2.4 : 2.4;
  const rotY = side === 'left' ? -0.28 : 0.28;
  const cutNormalSign = side === 'left' ? 1 : -1;
  const discRotY = side === 'left' ? Math.PI / 2 : -Math.PI / 2;

  const { outerGeo, outerMat, coreGeo, coreMat, crossSectionDiscs } = useMemo(() => {
    const assets = AssetManager.getInstance();
    const body =
      CELESTIAL_BODIES[bodyId] ??
      (bodyId === 'dwarf_quaoar' ? QUAOAR_CELESTIAL_ENTRY : undefined);
    const color = body?.color ?? '#94a3b8';

    // Outer 1.0R hemisphere crust with real planetary texture
    const oGeo = new THREE.SphereGeometry(radius, 36, 24, phiStart, Math.PI);
    let oMat: THREE.MeshStandardMaterial;
    if (LOCAL_TEXTURE_IDS.has(bodyId)) {
      const tex = assets.loadTexture(bodyId, () =>
        assets.getProceduralPlanetTexture(bodyId, color)
      );
      oMat = new THREE.MeshStandardMaterial({
        map: tex,
        color: '#ffffff',
        roughness: body?.type === 'star' ? 0.25 : 0.65,
        metalness: 0.05,
        emissive: body?.type === 'star' ? body.emissiveColor ?? color : '#000000',
        emissiveMap: body?.type === 'star' ? tex : null,
        emissiveIntensity: body?.type === 'star' ? 0.85 : 0.0,
        side: THREE.DoubleSide,
      });
    } else {
      const outer = getOuterWorldMaps(bodyId, 'standard');
      oMat = new THREE.MeshStandardMaterial({
        map: outer.albedoMap,
        normalMap: outer.normalMap,
        roughnessMap: outer.roughnessMap,
        emissiveMap: outer.emissiveMap ?? null,
        emissive: outer.emissiveMap ? '#ffffff' : '#000000',
        emissiveIntensity: outer.emissiveMap ? 0.8 : 0.0,
        metalness: outer.metalness,
        roughness: outer.baseRoughness,
        side: THREE.DoubleSide,
      });
    }

    // Protruding uncut 3D glowing inner core sphere (r0)
    const layersSorted = [...summary.layers].sort(
      (a, b) => a.radiusFraction - b.radiusFraction
    );
    const innerLayer = layersSorted[0];
    const coreRadius = Math.max(radius * 0.14, radius * (innerLayer?.radiusFraction ?? 0.2));
    const cGeo = new THREE.SphereGeometry(coreRadius, 32, 24);
    const cMat = new THREE.MeshStandardMaterial({
      color: innerLayer?.color ?? '#fde047',
      emissive: innerLayer?.emissiveColor ?? innerLayer?.color ?? '#f59e0b',
      emissiveIntensity: 0.72,
      roughness: 0.35,
      metalness: 0.12,
    });

    // Seal the split plane with multi-layer concentric CircleGeometry discs (outermost -> innermost)
    const outerToInner = [...layersSorted].reverse();
    const discs = outerToInner.map((layer, idx) => {
      const discGeo = new THREE.CircleGeometry(radius * layer.radiusFraction, 48);
      const isCore = idx === outerToInner.length - 1;
      const discMat = new THREE.MeshStandardMaterial({
        color: layer.color,
        emissive: layer.emissiveColor ?? layer.color,
        emissiveIntensity: isCore ? 0.55 : 0.18,
        roughness: 0.52,
        side: THREE.DoubleSide,
      });
      return {
        id: layer.id,
        geo: discGeo,
        mat: discMat,
        offsetAlongNormal: cutNormalSign * (0.012 * (idx + 1)),
      };
    });

    return {
      outerGeo: oGeo,
      outerMat: oMat,
      coreGeo: cGeo,
      coreMat: cMat,
      crossSectionDiscs: discs,
    };
  }, [bodyId, summary, radius, phiStart, cutNormalSign]);

  useEffect(() => {
    return () => {
      outerGeo.dispose();
      outerMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      crossSectionDiscs.forEach((d) => {
        d.geo.dispose();
        d.mat.dispose();
      });
    };
  }, [outerGeo, outerMat, coreGeo, coreMat, crossSectionDiscs]);

  return (
    <group position={[offsetX, 0, 0]} rotation={[0, rotY, 0]}>
      <mesh geometry={outerGeo} material={outerMat} raycast={NOOP_RAYCAST} />
      <mesh geometry={coreGeo} material={coreMat} raycast={NOOP_RAYCAST} />
      {crossSectionDiscs.map((d) => (
        <mesh
          key={d.id}
          geometry={d.geo}
          material={d.mat}
          position={[d.offsetAlongNormal, 0, 0]}
          rotation={[0, discRotY, 0]}
          raycast={NOOP_RAYCAST}
        />
      ))}
    </group>
  );
};

export const SplitSphereComparator: React.FC<SplitSphereComparatorProps> = ({
  bodyAId,
  bodyBId,
}) => {
  const summaryA = useMemo(() => getInteriorLayerSummary(bodyAId), [bodyAId]);
  const summaryB = useMemo(() => getInteriorLayerSummary(bodyBId), [bodyBId]);

  return (
    <group name="split-sphere-comparator">
      <HemisphereShells bodyId={bodyAId} summary={summaryA} side="left" radius={6.5} />
      <HemisphereShells bodyId={bodyBId} summary={summaryB} side="right" radius={6.5} />
    </group>
  );
};

export default SplitSphereComparator;
