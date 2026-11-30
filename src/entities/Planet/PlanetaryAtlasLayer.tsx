import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import {
  LANDMARK_CATEGORY_LABELS,
  getLandmarksForBody,
  latLonToVector3,
  type LandmarkCategory,
  type PlanetaryLandmark,
} from '@/data/planetaryLandmarksData';

export interface LandmarkPinTransform {
  landmark: PlanetaryLandmark;
  position: THREE.Vector3;
  normal: THREE.Vector3;
  color: string;
}

export interface PlanetaryAtlasLayerProps {
  bodyId: string;
  radius: number;
  categoryFilter?: LandmarkCategory | 'all';
  selectedLandmarkId?: string | null;
  visible?: boolean;
  onSelectLandmark?: (landmark: PlanetaryLandmark) => void;
  onHoverLandmark?: (landmark: PlanetaryLandmark | null) => void;
}

/**
 * Pure helper returning filtered landmarks for a celestial body and category.
 */
export function filterAtlasLandmarks(
  bodyId: string,
  category: LandmarkCategory | 'all' = 'all'
): PlanetaryLandmark[] {
  return getLandmarksForBody(bodyId, category);
}

/**
 * Pure helper computing surface pin coordinates and outward normals for a landmark list.
 */
export function computeLandmarkPinTransforms(
  landmarks: readonly PlanetaryLandmark[],
  radius: number
): LandmarkPinTransform[] {
  const safeRadius = Number.isFinite(radius) && radius > 0 ? radius : 1;
  return landmarks.map((landmark) => {
    const normal = latLonToVector3(landmark.latDeg, landmark.lonDeg, 1);
    const position = normal.clone().multiplyScalar(safeRadius * 1.022);
    const color = LANDMARK_CATEGORY_LABELS[landmark.category].color;
    return { landmark, position, normal, color };
  });
}

const _upAxis = new THREE.Vector3(0, 1, 0);

/**
 * Interactive 3D IAU Planetary Atlas Layer mounting landmark pins directly onto
 * the rotating planetary sphere and firing click-to-fly `onSelectLandmark`.
 */
export const PlanetaryAtlasLayer: React.FC<PlanetaryAtlasLayerProps> = ({
  bodyId,
  radius,
  categoryFilter = 'all',
  selectedLandmarkId = null,
  visible = true,
  onSelectLandmark,
  onHoverLandmark,
}) => {
  const selectedHaloRef = useRef<THREE.Mesh>(null);
  const safeRadius = Number.isFinite(radius) && radius > 0 ? radius : 1;

  const landmarks = useMemo(
    () => filterAtlasLandmarks(bodyId, categoryFilter),
    [bodyId, categoryFilter]
  );

  const pinTransforms = useMemo(
    () => computeLandmarkPinTransforms(landmarks, safeRadius),
    [landmarks, safeRadius]
  );

  const gpu = useMemo(() => {
    const headGeo = new THREE.SphereGeometry(0.026, 12, 10);
    const stemGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.045, 6);
    const haloGeo = new THREE.RingGeometry(0.036, 0.052, 24);

    const materialsByCategory: Record<LandmarkCategory, THREE.MeshBasicMaterial> = {
      peak: new THREE.MeshBasicMaterial({ color: LANDMARK_CATEGORY_LABELS.peak.color }),
      crater: new THREE.MeshBasicMaterial({ color: LANDMARK_CATEGORY_LABELS.crater.color }),
      canyon: new THREE.MeshBasicMaterial({ color: LANDMARK_CATEGORY_LABELS.canyon.color }),
      mare_plain: new THREE.MeshBasicMaterial({
        color: LANDMARK_CATEGORY_LABELS.mare_plain.color,
      }),
      lander_rover: new THREE.MeshBasicMaterial({
        color: LANDMARK_CATEGORY_LABELS.lander_rover.color,
      }),
    };

    const stemMat = new THREE.MeshBasicMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.72,
    });

    const selectedHaloMat = new THREE.MeshBasicMaterial({
      color: '#f8fafc',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });

    return { headGeo, stemGeo, haloGeo, materialsByCategory, stemMat, selectedHaloMat };
  }, []);

  useEffect(() => {
    return () => {
      gpu.headGeo.dispose();
      gpu.stemGeo.dispose();
      gpu.haloGeo.dispose();
      gpu.stemMat.dispose();
      gpu.selectedHaloMat.dispose();
      for (const mat of Object.values(gpu.materialsByCategory)) {
        mat.dispose();
      }
    };
  }, [gpu]);

  const pinQuaternions = useMemo(() => {
    return pinTransforms.map((p) => {
      const q = new THREE.Quaternion();
      q.setFromUnitVectors(_upAxis, p.normal);
      return q;
    });
  }, [pinTransforms]);

  useFrame(({ clock }) => {
    if (!visible || !selectedHaloRef.current) return;
    const pulse = 1.0 + Math.sin(clock.elapsedTime * 4.0) * 0.16;
    selectedHaloRef.current.scale.setScalar(safeRadius * pulse);
  });

  if (!visible || pinTransforms.length === 0) return null;

  return (
    <group name={`planetary-atlas-layer-${bodyId}`}>
      {pinTransforms.map((item, idx) => {
        const isSelected = item.landmark.id === selectedLandmarkId;
        const headMat = gpu.materialsByCategory[item.landmark.category];
        const stemPos: [number, number, number] = [
          item.normal.x * safeRadius * 1.008,
          item.normal.y * safeRadius * 1.008,
          item.normal.z * safeRadius * 1.008,
        ];
        const headPos: [number, number, number] = [
          item.position.x,
          item.position.y,
          item.position.z,
        ];

        return (
          <group key={item.landmark.id}>
            <mesh
              geometry={gpu.stemGeo}
              material={gpu.stemMat}
              position={stemPos}
              quaternion={pinQuaternions[idx]}
              scale={safeRadius}
              raycast={NOOP_RAYCAST}
            />
            <mesh
              geometry={gpu.headGeo}
              material={headMat}
              position={headPos}
              scale={safeRadius * (isSelected ? 1.55 : 1.0)}
              onClick={(e) => {
                e.stopPropagation();
                onSelectLandmark?.(item.landmark);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                onHoverLandmark?.(item.landmark);
              }}
              onPointerOut={(e) => {
                e.stopPropagation();
                onHoverLandmark?.(null);
              }}
            />
            {isSelected && (
              <mesh
                ref={selectedHaloRef}
                geometry={gpu.haloGeo}
                material={gpu.selectedHaloMat}
                position={headPos}
                quaternion={pinQuaternions[idx]}
                rotation={[Math.PI / 2, 0, 0]}
                scale={safeRadius}
                raycast={NOOP_RAYCAST}
              />
            )}
          </group>
        );
      })}
    </group>
  );
};

export default PlanetaryAtlasLayer;
