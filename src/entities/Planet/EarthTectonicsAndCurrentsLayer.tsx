import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { latLonToLocalNormal } from '@/data/planetaryEventsData';

export type PlateBoundaryKind = 'divergent' | 'convergent' | 'transform';

export interface TectonicPlateBoundary {
  id: string;
  nameVi: string;
  nameEn: string;
  kind: PlateBoundaryKind;
  pointsLatLon: Array<[number, number]>;
}

export interface RingOfFireVolcano {
  id: string;
  name: string;
  latDeg: number;
  lonDeg: number;
}

export interface ThermohalineWaypoint {
  latDeg: number;
  lonDeg: number;
  branch: 'warm_surface' | 'cold_deep';
}

export interface EarthTectonicsAndCurrentsLayerProps {
  visualRadius?: number;
  visible?: boolean;
  showPlates?: boolean;
  showVolcanoes?: boolean;
  showCurrents?: boolean;
}

export const MARIANA_TRENCH_COORD = {
  id: 'mariana_trench',
  nameVi: 'Vực Mariana (Challenger Deep)',
  nameEn: 'Mariana Trench (Challenger Deep)',
  latDeg: 11.35,
  lonDeg: 142.2,
  depthKm: -10.984,
} as const;

/**
 * 15 major Earth tectonic plate boundaries (P12).
 */
export const TECTONIC_PLATE_BOUNDARIES_15: TectonicPlateBoundary[] = [
  {
    id: 'pacific_rim_west',
    nameVi: 'Ranh giới Thái Bình Dương Tây',
    nameEn: 'Western Pacific Subduction',
    kind: 'convergent',
    pointsLatLon: [
      [56, 163], [44, 149], [35, 142], [22, 144], [11, 142], [-2, 150], [-18, -174], [-38, 178], [-55, 160],
    ],
  },
  {
    id: 'north_american_mid_atlantic',
    nameVi: 'Sống núi Giữa Đại Tây Dương Bắc',
    nameEn: 'North Mid-Atlantic Ridge',
    kind: 'divergent',
    pointsLatLon: [
      [72, 2], [65, -18], [52, -32], [38, -32], [24, -45], [12, -44],
    ],
  },
  {
    id: 'south_american_andes',
    nameVi: 'Đới hút chìm Andes (Nam Mỹ - Nazca)',
    nameEn: 'Andean Subduction Zone',
    kind: 'convergent',
    pointsLatLon: [
      [8, -78], [0, -81], [-12, -78], [-24, -71], [-38, -74], [-52, -75],
    ],
  },
  {
    id: 'eurasian_alpine_himalayan',
    nameVi: 'Vành đai va chạm Á-Âu / Himalaya',
    nameEn: 'Alpine-Himalayan Belt',
    kind: 'convergent',
    pointsLatLon: [
      [36, -6], [38, 15], [37, 28], [38, 48], [34, 72], [29, 86], [26, 97], [10, 96],
    ],
  },
  {
    id: 'african_east_rift',
    nameVi: 'Đới tách giãn Đông Phi',
    nameEn: 'East African Rift',
    kind: 'divergent',
    pointsLatLon: [
      [14, 41], [9, 40], [1, 36], [-6, 35], [-16, 35], [-24, 34],
    ],
  },
  {
    id: 'indo_australian_sunda',
    nameVi: 'Rãnh Sunda (Ấn-Úc - Á-Âu)',
    nameEn: 'Sunda-Java Trench',
    kind: 'convergent',
    pointsLatLon: [
      [8, 93], [2, 97], [-6, 104], [-9, 114], [-8, 126],
    ],
  },
  {
    id: 'antarctic_ridge',
    nameVi: 'Sống núi Ấn Độ Dương - Nam Cực',
    nameEn: 'Antarctic Circum-Plate Boundary',
    kind: 'divergent',
    pointsLatLon: [
      [-55, -20], [-52, 20], [-50, 68], [-62, 110], [-65, 160], [-58, -140], [-55, -90], [-58, -50],
    ],
  },
  {
    id: 'nazca_east_pacific',
    nameVi: 'Sống núi Đông Thái Bình Dương (Nazca)',
    nameEn: 'East Pacific Rise (Nazca)',
    kind: 'divergent',
    pointsLatLon: [
      [15, -105], [2, -102], [-15, -112], [-34, -111], [-52, -118],
    ],
  },
  {
    id: 'cocos_middle_america',
    nameVi: 'Rãnh Trung Mỹ (Mảng Cocos)',
    nameEn: 'Middle America Trench (Cocos)',
    kind: 'convergent',
    pointsLatLon: [
      [20, -105], [15, -95], [11, -87], [7, -81],
    ],
  },
  {
    id: 'caribbean_arc',
    nameVi: 'Vòng cung Caribe',
    nameEn: 'Caribbean Plate Boundary',
    kind: 'transform',
    pointsLatLon: [
      [18, -88], [19, -76], [19, -65], [14, -60], [10, -64], [11, -76],
    ],
  },
  {
    id: 'philippine_sea_trench',
    nameVi: 'Rãnh Philippines',
    nameEn: 'Philippine Sea Plate Margin',
    kind: 'convergent',
    pointsLatLon: [
      [33, 138], [25, 124], [16, 123], [6, 127], [12, 142],
    ],
  },
  {
    id: 'arabian_red_sea',
    nameVi: 'Biển Đỏ & Biến dạng Biển Chết (Ả Rập)',
    nameEn: 'Arabian Plate Rift & Zagros',
    kind: 'divergent',
    pointsLatLon: [
      [30, 35], [22, 38], [13, 43], [13, 55], [26, 57], [34, 46],
    ],
  },
  {
    id: 'indian_owen_fracture',
    nameVi: 'Đứt gãy Owen & Carlsberg (Ấn Độ)',
    nameEn: 'Indian Plate Ridge & Fracture',
    kind: 'transform',
    pointsLatLon: [
      [22, 62], [12, 58], [4, 66], [-4, 70], [-14, 67],
    ],
  },
  {
    id: 'scotia_arc',
    nameVi: 'Vòng cung Scotia Nam Cực',
    nameEn: 'Scotia Plate Arc',
    kind: 'transform',
    pointsLatLon: [
      [-55, -68], [-54, -40], [-57, -26], [-61, -36], [-60, -64],
    ],
  },
  {
    id: 'juan_de_fuca_cascadia',
    nameVi: 'Đới hút chìm Cascadia (Juan de Fuca)',
    nameEn: 'Juan de Fuca / Cascadia Margin',
    kind: 'convergent',
    pointsLatLon: [
      [50, -129], [46, -125], [41, -125], [35, -120],
    ],
  },
];

/**
 * 42 active Ring of Fire volcanoes (P12 requires 40+).
 */
export const RING_OF_FIRE_VOLCANOES: RingOfFireVolcano[] = [
  { id: 'erebus', name: 'Mount Erebus', latDeg: -77.53, lonDeg: 167.17 },
  { id: 'ruapehu', name: 'Mount Ruapehu', latDeg: -39.28, lonDeg: 175.56 },
  { id: 'tarawera', name: 'Mount Tarawera', latDeg: -38.23, lonDeg: 176.51 },
  { id: 'white_island', name: 'Whakaari', latDeg: -37.52, lonDeg: 177.18 },
  { id: 'yasur', name: 'Mount Yasur', latDeg: -19.53, lonDeg: 169.44 },
  { id: 'rabaul', name: 'Rabaul Caldera', latDeg: -4.27, lonDeg: 152.20 },
  { id: 'tambora', name: 'Mount Tambora', latDeg: -8.25, lonDeg: 118.00 },
  { id: 'merapi', name: 'Mount Merapi', latDeg: -7.54, lonDeg: 110.45 },
  { id: 'krakatoa', name: 'Krakatoa', latDeg: -6.10, lonDeg: 105.42 },
  { id: 'sinabung', name: 'Mount Sinabung', latDeg: 3.17, lonDeg: 98.39 },
  { id: 'mayon', name: 'Mayon Volcano', latDeg: 13.26, lonDeg: 123.69 },
  { id: 'taal', name: 'Taal Volcano', latDeg: 14.00, lonDeg: 120.99 },
  { id: 'pinatubo', name: 'Mount Pinatubo', latDeg: 15.14, lonDeg: 120.35 },
  { id: 'sakurajima', name: 'Sakurajima', latDeg: 31.59, lonDeg: 130.66 },
  { id: 'aso', name: 'Mount Aso', latDeg: 32.88, lonDeg: 131.10 },
  { id: 'fuji', name: 'Mount Fuji', latDeg: 35.36, lonDeg: 138.73 },
  { id: 'asama', name: 'Mount Asama', latDeg: 36.41, lonDeg: 138.52 },
  { id: 'usu', name: 'Mount Usu', latDeg: 42.54, lonDeg: 140.84 },
  { id: 'sarychev', name: 'Sarychev Peak', latDeg: 48.09, lonDeg: 153.20 },
  { id: 'klyuchevskaya', name: 'Klyuchevskaya Sopka', latDeg: 56.06, lonDeg: 160.64 },
  { id: 'shiveluch', name: 'Shiveluch', latDeg: 56.65, lonDeg: 161.36 },
  { id: 'cleveland', name: 'Mount Cleveland', latDeg: 52.82, lonDeg: -169.94 },
  { id: 'pavlof', name: 'Pavlof Volcano', latDeg: 55.42, lonDeg: -161.89 },
  { id: 'katmai', name: 'Mount Katmai', latDeg: 58.28, lonDeg: -154.95 },
  { id: 'redoubt', name: 'Mount Redoubt', latDeg: 60.49, lonDeg: -152.74 },
  { id: 'baker', name: 'Mount Baker', latDeg: 48.78, lonDeg: -121.81 },
  { id: 'rainier', name: 'Mount Rainier', latDeg: 46.85, lonDeg: -121.76 },
  { id: 'st_helens', name: 'Mount St. Helens', latDeg: 46.20, lonDeg: -122.19 },
  { id: 'hood', name: 'Mount Hood', latDeg: 45.37, lonDeg: -121.70 },
  { id: 'shasta', name: 'Mount Shasta', latDeg: 41.41, lonDeg: -122.19 },
  { id: 'colima', name: 'Volcan de Colima', latDeg: 19.51, lonDeg: -103.62 },
  { id: 'popocatepetl', name: 'Popocatepetl', latDeg: 19.02, lonDeg: -98.62 },
  { id: 'pacaya', name: 'Pacaya', latDeg: 14.38, lonDeg: -90.60 },
  { id: 'masaya', name: 'Masaya Volcano', latDeg: 11.98, lonDeg: -86.16 },
  { id: 'arenal', name: 'Arenal Volcano', latDeg: 10.46, lonDeg: -84.70 },
  { id: 'galeras', name: 'Galeras', latDeg: 1.22, lonDeg: -77.37 },
  { id: 'cotopaxi', name: 'Cotopaxi', latDeg: -0.68, lonDeg: -78.44 },
  { id: 'sangay', name: 'Sangay', latDeg: -2.00, lonDeg: -78.34 },
  { id: 'sabancaya', name: 'Sabancaya', latDeg: -15.79, lonDeg: -71.86 },
  { id: 'villarrica', name: 'Villarrica', latDeg: -39.42, lonDeg: -71.94 },
  { id: 'calbuco', name: 'Calbuco', latDeg: -41.33, lonDeg: -72.62 },
  { id: 'chaiten', name: 'Chaiten', latDeg: -42.83, lonDeg: -72.65 },
];

/**
 * Global ocean thermohaline conveyor loop waypoints (P12).
 */
export const THERMOHALINE_CONVEYOR_POINTS: ThermohalineWaypoint[] = [
  { latDeg: 62, lonDeg: -22, branch: 'cold_deep' },
  { latDeg: 38, lonDeg: -45, branch: 'cold_deep' },
  { latDeg: 5, lonDeg: -32, branch: 'cold_deep' },
  { latDeg: -35, lonDeg: -18, branch: 'cold_deep' },
  { latDeg: -52, lonDeg: 25, branch: 'cold_deep' },
  { latDeg: -48, lonDeg: 85, branch: 'cold_deep' },
  { latDeg: -45, lonDeg: 155, branch: 'cold_deep' },
  { latDeg: 10, lonDeg: -170, branch: 'warm_surface' },
  { latDeg: 35, lonDeg: 160, branch: 'warm_surface' },
  { latDeg: 2, lonDeg: 118, branch: 'warm_surface' },
  { latDeg: -16, lonDeg: 75, branch: 'warm_surface' },
  { latDeg: -36, lonDeg: 22, branch: 'warm_surface' },
  { latDeg: 14, lonDeg: -48, branch: 'warm_surface' },
  { latDeg: 42, lonDeg: -52, branch: 'warm_surface' },
];

export function latLonToVec3(latDeg: number, lonDeg: number, radius: number): THREE.Vector3 {
  return latLonToLocalNormal(latDeg, lonDeg).multiplyScalar(radius);
}

export const EarthTectonicsAndCurrentsLayer: React.FC<EarthTectonicsAndCurrentsLayerProps> = ({
  visualRadius = 1.0,
  visible = true,
  showPlates = true,
  showVolcanoes = true,
  showCurrents = true,
}) => {
  const volcanoInstRef = useRef<THREE.InstancedMesh>(null);
  const pulseRef = useRef<THREE.Mesh>(null);

  const gpu = useMemo(() => {
    const shellR = visualRadius * 1.018;
    const plateLines = TECTONIC_PLATE_BOUNDARIES_15.map((boundary) => {
      const pts = boundary.pointsLatLon.map(([lat, lon]) => latLonToVec3(lat, lon, shellR));
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const color =
        boundary.kind === 'divergent'
          ? '#38bdf8'
          : boundary.kind === 'convergent'
          ? '#f97316'
          : '#facc15';
      const mat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      });
      return { id: boundary.id, lineObj: new THREE.Line(geo, mat), geo, mat };
    });

    const volcanoGeo = new THREE.ConeGeometry(visualRadius * 0.014, visualRadius * 0.036, 6);
    const volcanoMat = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });

    const trenchPos = latLonToVec3(
      MARIANA_TRENCH_COORD.latDeg,
      MARIANA_TRENCH_COORD.lonDeg,
      shellR * 1.003
    );
    const trenchNormal = trenchPos.clone().normalize();
    const trenchQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      trenchNormal
    );
    const trenchGeo = new THREE.RingGeometry(visualRadius * 0.022, visualRadius * 0.036, 24);
    const trenchMat = new THREE.MeshBasicMaterial({
      color: '#6366f1',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });

    // Closed thermohaline conveyor loop lifted slightly above ocean surface
    const conveyorPts = THERMOHALINE_CONVEYOR_POINTS.map((p) =>
      latLonToVec3(p.latDeg, p.lonDeg, visualRadius * 1.024)
    );
    const conveyorCurve = new THREE.CatmullRomCurve3(conveyorPts, true);
    const conveyorGeo = new THREE.TubeGeometry(conveyorCurve, 128, visualRadius * 0.006, 6, true);
    const conveyorMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });

    return {
      plateLines,
      volcanoGeo,
      volcanoMat,
      trenchPos,
      trenchQuat,
      trenchGeo,
      trenchMat,
      conveyorGeo,
      conveyorMat,
      shellR,
    };
  }, [visualRadius]);

  // Populate Ring of Fire instanced volcano markers once per geometry build
  useEffect(() => {
    const inst = volcanoInstRef.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const normal = new THREE.Vector3();
    RING_OF_FIRE_VOLCANOES.forEach((v, i) => {
      const pos = latLonToVec3(v.latDeg, v.lonDeg, gpu.shellR);
      normal.copy(pos).normalize();
      dummy.position.copy(pos);
      dummy.quaternion.setFromUnitVectors(up, normal);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
  }, [gpu]);

  useEffect(() => {
    return () => {
      for (const p of gpu.plateLines) {
        p.geo.dispose();
        p.mat.dispose();
      }
      gpu.volcanoGeo.dispose();
      gpu.volcanoMat.dispose();
      gpu.trenchGeo.dispose();
      gpu.trenchMat.dispose();
      gpu.conveyorGeo.dispose();
      gpu.conveyorMat.dispose();
    };
  }, [gpu]);

  useFrame((state) => {
    if (!visible) return;
    if (pulseRef.current) {
      const s = 1.0 + 0.16 * Math.sin(state.clock.elapsedTime * 2.4);
      pulseRef.current.scale.setScalar(s);
    }
  });

  if (!visible) return null;

  return (
    <group name="earth-tectonics-and-currents-layer">
      {showPlates &&
        gpu.plateLines.map((line) => (
          <primitive key={line.id} object={line.lineObj} raycast={NOOP_RAYCAST} />
        ))}

      {showVolcanoes && (
        <>
          <instancedMesh
            ref={volcanoInstRef}
            args={[gpu.volcanoGeo, gpu.volcanoMat, RING_OF_FIRE_VOLCANOES.length]}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            ref={pulseRef}
            position={gpu.trenchPos}
            quaternion={gpu.trenchQuat}
            geometry={gpu.trenchGeo}
            material={gpu.trenchMat}
            raycast={NOOP_RAYCAST}
          />
        </>
      )}

      {showCurrents && (
        <mesh
          geometry={gpu.conveyorGeo}
          material={gpu.conveyorMat}
          raycast={NOOP_RAYCAST}
        />
      )}
    </group>
  );
};
