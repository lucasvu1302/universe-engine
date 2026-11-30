import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';

export const SOLAR_EVOLUTION_ERA_IDS = [
  'protoplanetary',
  'theia_impact',
  'grand_tack',
  'present',
  'red_giant',
] as const;

export type SolarEvolutionEraId = (typeof SOLAR_EVOLUTION_ERA_IDS)[number];

export interface SolarEvolutionEraSpec {
  id: SolarEvolutionEraId;
  /** Time offset relative to present in billions of years (Ga) */
  timeBillionYears: number;
  /** Solar visual radius multiplier */
  sunScale: number;
  sunColor: string;
  /** Protoplanetary dust/gas disk opacity [0..1] */
  diskOpacity: number;
  /** Planetesimal / impact debris ring opacity [0..1] */
  debrisOpacity: number;
  /** Solar luminosity relative to L_sun */
  luminositySolar: number;
  labelEn: string;
  labelVi: string;
  epochLabelEn: string;
  epochLabelVi: string;
  summaryEn: string;
  summaryVi: string;
}

export const SOLAR_EVOLUTION_ERAS: readonly SolarEvolutionEraSpec[] = [
  {
    id: 'protoplanetary',
    timeBillionYears: -4.57,
    sunScale: 1.45,
    sunColor: '#ff7b3b',
    diskOpacity: 0.78,
    debrisOpacity: 0.42,
    luminositySolar: 0.72,
    labelEn: 'Protoplanetary Disk',
    labelVi: 'Đĩa Bụi Khí Tiền Hành Tinh',
    epochLabelEn: '4.57 Ga Ago',
    epochLabelVi: '4,57 Tỷ Năm Trước',
    summaryEn:
      'T-Tauri protosun surrounded by a dense gas-and-silicate accretion disk birthing planetesimals.',
    summaryVi:
      'Tiền Mặt Trời T-Tauri được bao quanh bởi đĩa khí bụi dày đặc kết tụ thành các tiền hành tinh.',
  },
  {
    id: 'theia_impact',
    timeBillionYears: -4.51,
    sunScale: 0.92,
    sunColor: '#ffaa44',
    diskOpacity: 0.16,
    debrisOpacity: 0.72,
    luminositySolar: 0.74,
    labelEn: 'Theia Giant Impact',
    labelVi: 'Va Chạm Theia Tạo Mặt Trăng',
    epochLabelEn: '4.51 Ga Ago',
    epochLabelVi: '4,51 Tỷ Năm Trước',
    summaryEn:
      'Mars-sized protoplanet Theia strikes proto-Earth, ejecting a glowing silicate debris ring that coalesces into the Moon.',
    summaryVi:
      'Tiền hành tinh Theia cỡ Sao Hỏa đâm vào Trái Đất sơ khai, tung vành mảnh vỡ nóng chảy kết tụ thành Mặt Trăng.',
  },
  {
    id: 'grand_tack',
    timeBillionYears: -4.1,
    sunScale: 0.96,
    sunColor: '#ffbb55',
    diskOpacity: 0.12,
    debrisOpacity: 0.85,
    luminositySolar: 0.78,
    labelEn: 'Grand Tack & Nice Model',
    labelVi: 'Grand Tack & Mô Hình Nice',
    epochLabelEn: '4.10 Ga Ago',
    epochLabelVi: '4,10 Tỷ Năm Trước',
    summaryEn:
      'Jupiter and Saturn migrate inward then tack outward, scattering Kuiper bodies in the Late Heavy Bombardment.',
    summaryVi:
      'Sao Mộc và Sao Thổ dịch chuyển quỹ đạo làm xáo trộn vành đai Kuiper gây ra Đợt Bắn Phá Nặng Muộn.',
  },
  {
    id: 'present',
    timeBillionYears: 0.0,
    sunScale: 1.0,
    sunColor: '#ffaa22',
    diskOpacity: 0.0,
    debrisOpacity: 0.0,
    luminositySolar: 1.0,
    labelEn: 'Present Solar System',
    labelVi: 'Hệ Mặt Trời Hiện Tại',
    epochLabelEn: 'Present (0 Ga)',
    epochLabelVi: 'Hiện Tại (0 Ga)',
    summaryEn:
      'Main-sequence G2V Sun with dynamically stable planetary resonances and habitable Earth.',
    summaryVi:
      'Mặt Trời G2V ổn định trên dãy chính cùng 8 hành tinh, vành đai ổn định và Trái Đất có sự sống.',
  },
  {
    id: 'red_giant',
    timeBillionYears: 5.4,
    sunScale: 4.8,
    sunColor: '#ff441a',
    diskOpacity: 0.08,
    debrisOpacity: 0.25,
    luminositySolar: 2200.0,
    labelEn: 'Red Giant Sun',
    labelVi: 'Mặt Trời Khổng Lồ Đỏ',
    epochLabelEn: '+5.40 Ga Future',
    epochLabelVi: '+5,40 Tỷ Năm Tới',
    summaryEn:
      'Core hydrogen exhaustion inflates the Sun past Mercury and Venus, turning Titan and Europa into temperate ocean worlds.',
    summaryVi:
      'Mặt Trời cạn hydro lõi phình to nuốt chửng Thủy–Kim tinh, biến Titan và Europa thành thế giới đại dương ấm áp.',
  },
];

export function evaluateSolarEvolutionEra(eraId: SolarEvolutionEraId): SolarEvolutionEraSpec {
  return (
    SOLAR_EVOLUTION_ERAS.find((era) => era.id === eraId) ??
    SOLAR_EVOLUTION_ERAS[3] // present
  );
}

export interface SolarEvolutionTimelineLayerProps {
  era?: SolarEvolutionEraId;
  visible?: boolean;
  sunRadius?: number;
  earthVisualDistance?: number;
}

export const SolarEvolutionTimelineLayer: React.FC<SolarEvolutionTimelineLayerProps> = ({
  era = 'present',
  visible = true,
  sunRadius = 18.0,
  earthVisualDistance = 68.0,
}) => {
  const spec = evaluateSolarEvolutionEra(era);
  const diskRef = useRef<THREE.Mesh>(null);
  const debrisRef = useRef<THREE.Points>(null);
  const redGiantRef = useRef<THREE.Mesh>(null);

  const gpu = useMemo(() => {
    const diskGeo = new THREE.RingGeometry(24, 155, 96, 2);
    const diskMat = new THREE.MeshBasicMaterial({
      color: '#f97316',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const particleCount = 480;
    const debrisPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const a = (i / particleCount) * Math.PI * 2 * 7.0;
      const r = 34 + ((i * 73) % 240);
      const y = (((i * 37) % 100) / 100 - 0.5) * 8.0;
      debrisPositions[i * 3] = Math.cos(a) * r;
      debrisPositions[i * 3 + 1] = y;
      debrisPositions[i * 3 + 2] = Math.sin(a) * r;
    }
    const debrisGeo = new THREE.BufferGeometry();
    debrisGeo.setAttribute('position', new THREE.BufferAttribute(debrisPositions, 3));
    const debrisMat = new THREE.PointsMaterial({
      color: '#fbbf24',
      size: 1.4,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const redGiantGeo = new THREE.SphereGeometry(1, 32, 24);
    const redGiantMat = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const theiaRingGeo = new THREE.RingGeometry(3.2, 6.4, 48);
    const theiaRingMat = new THREE.MeshBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return {
      diskGeo,
      diskMat,
      debrisGeo,
      debrisMat,
      redGiantGeo,
      redGiantMat,
      theiaRingGeo,
      theiaRingMat,
    };
  }, []);

  useEffect(() => {
    gpu.diskMat.opacity = spec.diskOpacity;
    gpu.debrisMat.opacity = spec.debrisOpacity;
    gpu.redGiantMat.opacity = spec.id === 'red_giant' ? 0.34 : 0.0;
    gpu.theiaRingMat.opacity = spec.id === 'theia_impact' ? 0.65 : 0.0;
  }, [gpu, spec]);

  useEffect(() => {
    return () => {
      gpu.diskGeo.dispose();
      gpu.diskMat.dispose();
      gpu.debrisGeo.dispose();
      gpu.debrisMat.dispose();
      gpu.redGiantGeo.dispose();
      gpu.redGiantMat.dispose();
      gpu.theiaRingGeo.dispose();
      gpu.theiaRingMat.dispose();
    };
  }, [gpu]);

  useFrame((_, delta) => {
    if (!visible) return;
    const dt = Math.min(delta, 0.05);
    if (diskRef.current && spec.diskOpacity > 0) {
      diskRef.current.rotation.z += dt * 0.08;
    }
    if (debrisRef.current && spec.debrisOpacity > 0) {
      debrisRef.current.rotation.y += dt * 0.05;
    }
    if (redGiantRef.current && spec.id === 'red_giant') {
      const targetScale = sunRadius * spec.sunScale;
      redGiantRef.current.scale.setScalar(targetScale);
    }
  });

  if (!visible || spec.id === 'present') return null;

  return (
    <group name="solar-evolution-timeline-layer">
      {spec.diskOpacity > 0 && (
        <mesh
          ref={diskRef}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={gpu.diskGeo}
          material={gpu.diskMat}
          raycast={NOOP_RAYCAST}
        />
      )}
      {spec.debrisOpacity > 0 && (
        <points
          ref={debrisRef}
          geometry={gpu.debrisGeo}
          material={gpu.debrisMat}
          raycast={NOOP_RAYCAST}
        />
      )}
      {spec.id === 'theia_impact' && (
        <mesh
          position={[earthVisualDistance, 0, 0]}
          rotation={[-Math.PI / 2 + 0.18, 0, 0]}
          geometry={gpu.theiaRingGeo}
          material={gpu.theiaRingMat}
          raycast={NOOP_RAYCAST}
        />
      )}
      {spec.id === 'red_giant' && (
        <mesh
          ref={redGiantRef}
          scale={sunRadius * spec.sunScale}
          geometry={gpu.redGiantGeo}
          material={gpu.redGiantMat}
          raycast={NOOP_RAYCAST}
        />
      )}
    </group>
  );
};
