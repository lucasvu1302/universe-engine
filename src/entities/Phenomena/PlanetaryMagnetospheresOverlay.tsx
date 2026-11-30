import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { CameraManager } from '@/engine/camera/CameraManager';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { useAppStore } from '@/stores/useAppStore';

interface PlanetaryMagnetospheresOverlayProps {
  visible?: boolean;
}

/**
 * Builds dipolar magnetic field lines around a planet with sunward compression & magnetotail stretch.
 */
function buildDipoleFieldGeometry(
  planetRadius: number,
  shellScaleInner: number,
  shellScaleOuter: number,
  innerHex: string,
  outerHex: string,
  tailHex: string
): THREE.BufferGeometry {
  const fieldLines = 20;
  const segmentsPerLine = 36;
  const positions: number[] = [];
  const colors: number[] = [];

  const innerCol = new THREE.Color(innerHex);
  const outerCol = new THREE.Color(outerHex);
  const tailCol = new THREE.Color(tailHex);
  const tmpCol = new THREE.Color();

  for (let l = 0; l < fieldLines; l++) {
    const phi = (l / fieldLines) * Math.PI * 2;
    const isOuter = l % 2 === 1;
    const shellL = planetRadius * (isOuter ? shellScaleOuter : shellScaleInner);

    for (let s = 0; s < segmentsPerLine; s++) {
      const t0 = -Math.PI * 0.4 + (s / segmentsPerLine) * (Math.PI * 0.8);
      const t1 = -Math.PI * 0.4 + ((s + 1) / segmentsPerLine) * (Math.PI * 0.8);

      const samplePoint = (lat: number): [number, number, number] => {
        const cosLat = Math.cos(lat);
        const r = shellL * cosLat * cosLat;
        let x = r * cosLat * Math.sin(phi);
        const y = r * Math.sin(lat);
        let z = r * cosLat * Math.cos(phi);
        if (z > 0) {
          z *= 0.78;
        } else {
          z *= 1.48;
          x *= 1.05;
        }
        return [x, y, z];
      };

      const [x0, y0, z0] = samplePoint(t0);
      const [x1, y1, z1] = samplePoint(t1);
      positions.push(x0, y0, z0, x1, y1, z1);

      const tailMix = z0 < 0 ? Math.min(1, -z0 / (planetRadius * shellScaleOuter)) : 0;
      tmpCol.copy(isOuter ? outerCol : innerCol).lerp(tailCol, tailMix);
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b, tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

/**
 * Displays Jupiter's magnetosphere + Io Plasma Torus, Uranus's 59° tilted magnetosphere,
 * and Neptune's 47° tilted magnetosphere.
 */
export const PlanetaryMagnetospheresOverlay: React.FC<PlanetaryMagnetospheresOverlayProps> = ({
  visible = true,
}) => {
  const storeVisible = useAppStore(
    (s) => (s as unknown as { showMagnetospheres?: boolean }).showMagnetospheres ?? true
  );
  const isVisible = visible && storeVisible;

  const jupGroupRef = useRef<THREE.Group>(null);
  const ioTorusRef = useRef<THREE.Mesh>(null);
  const uraGroupRef = useRef<THREE.Group>(null);
  const uraSpinRef = useRef<THREE.Group>(null);
  const nepGroupRef = useRef<THREE.Group>(null);
  const nepSpinRef = useRef<THREE.Group>(null);

  const scratchPos = useMemo(() => new THREE.Vector3(), []);

  const jupR = CELESTIAL_BODIES.jupiter.visualRadius;
  const ioDist = CELESTIAL_BODIES.io.visualDistance;
  const uraR = CELESTIAL_BODIES.uranus.visualRadius;
  const nepR = CELESTIAL_BODIES.neptune.visualRadius;

  const gpu = useMemo(() => {
    const jupFieldGeo = buildDipoleFieldGeometry(jupR, 2.2, 3.3, '#38bdf8', '#a855f7', '#6366f1');
    const ioTorusGeo = new THREE.TorusGeometry(ioDist, 0.58, 16, 96);
    ioTorusGeo.rotateX(Math.PI / 2);

    const uraFieldGeo = buildDipoleFieldGeometry(uraR, 2.1, 3.0, '#22d3ee', '#818cf8', '#a78bfa');
    const nepFieldGeo = buildDipoleFieldGeometry(nepR, 2.1, 3.0, '#60a5fa', '#38bdf8', '#c084fc');

    const fieldMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const ioTorusMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return { jupFieldGeo, ioTorusGeo, uraFieldGeo, nepFieldGeo, fieldMat, ioTorusMat };
  }, [jupR, ioDist, uraR, nepR]);

  useEffect(() => {
    return () => {
      gpu.jupFieldGeo.dispose();
      gpu.ioTorusGeo.dispose();
      gpu.uraFieldGeo.dispose();
      gpu.nepFieldGeo.dispose();
      gpu.fieldMat.dispose();
      gpu.ioTorusMat.dispose();
    };
  }, [gpu]);

  useFrame(() => {
    if (!isVisible) return;
    const cam = CameraManager.getInstance();
    const simTime = SimulationClock.getInstance().simulationTime;

    if (jupGroupRef.current) {
      cam.getLiveBodyPosition('jupiter', scratchPos);
      jupGroupRef.current.position.copy(scratchPos);
    }
    if (ioTorusRef.current) {
      ioTorusRef.current.rotation.y = simTime * 0.28;
    }
    if (uraGroupRef.current) {
      cam.getLiveBodyPosition('uranus', scratchPos);
      uraGroupRef.current.position.copy(scratchPos);
    }
    if (uraSpinRef.current) {
      uraSpinRef.current.rotation.y = SimulationClock.calculateRotationAngle(
        CELESTIAL_BODIES.uranus.rotationSpeed,
        simTime
      );
    }
    if (nepGroupRef.current) {
      cam.getLiveBodyPosition('neptune', scratchPos);
      nepGroupRef.current.position.copy(scratchPos);
    }
    if (nepSpinRef.current) {
      nepSpinRef.current.rotation.y = SimulationClock.calculateRotationAngle(
        CELESTIAL_BODIES.neptune.rotationSpeed,
        simTime
      );
    }
  });

  if (!isVisible) return null;

  const jupTiltRad = THREE.MathUtils.degToRad(CELESTIAL_BODIES.jupiter.axialTiltDeg);
  const jupMagTiltRad = THREE.MathUtils.degToRad(9.6);
  const uraTiltRad = THREE.MathUtils.degToRad(CELESTIAL_BODIES.uranus.axialTiltDeg);
  const uraMagTiltRad = THREE.MathUtils.degToRad(59.0);
  const nepTiltRad = THREE.MathUtils.degToRad(CELESTIAL_BODIES.neptune.axialTiltDeg);
  const nepMagTiltRad = THREE.MathUtils.degToRad(47.0);

  return (
    <group name="planetary-magnetospheres-overlay">
      {/* Jupiter Magnetosphere (9.6° dipole offset) & Io Plasma Torus */}
      <group ref={jupGroupRef} name="jupiter-magnetosphere">
        <group rotation={[jupTiltRad, 0, 0]}>
          <mesh
            ref={ioTorusRef}
            name="io-plasma-torus"
            geometry={gpu.ioTorusGeo}
            material={gpu.ioTorusMat}
            rotation={[0, 0, jupMagTiltRad]}
            raycast={NOOP_RAYCAST}
          />
          <group rotation={[0, 0, jupMagTiltRad]}>
            <lineSegments geometry={gpu.jupFieldGeo} material={gpu.fieldMat} raycast={NOOP_RAYCAST} />
          </group>
        </group>
      </group>

      {/* Uranus 59°-Tilted Magnetosphere atop 97.77° Axial Tilt */}
      <group ref={uraGroupRef} name="uranus-magnetosphere">
        <group rotation={[uraTiltRad, 0, 0]}>
          <group ref={uraSpinRef}>
            <group rotation={[0, 0, uraMagTiltRad]}>
              <lineSegments geometry={gpu.uraFieldGeo} material={gpu.fieldMat} raycast={NOOP_RAYCAST} />
            </group>
          </group>
        </group>
      </group>

      {/* Neptune 47°-Tilted Magnetosphere atop 28.32° Axial Tilt */}
      <group ref={nepGroupRef} name="neptune-magnetosphere">
        <group rotation={[nepTiltRad, 0, 0]}>
          <group ref={nepSpinRef}>
            <group rotation={[0, 0, nepMagTiltRad]}>
              <lineSegments geometry={gpu.nepFieldGeo} material={gpu.fieldMat} raycast={NOOP_RAYCAST} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};
