import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { AssetManager } from '@/engine/assets/AssetManager';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import {
  HISTORIC_PROBE_IDS,
  HISTORIC_PROBE_SPECS,
  type HistoricProbeId,
  SpacecraftEphemeris,
} from '@/engine/ephemeris/SpacecraftEphemeris';

export interface HistoricProbesLayerProps {
  showTrails?: boolean;
  selectedProbeId?: HistoricProbeId | null;
  onSelectProbe?: (id: HistoricProbeId) => void;
  onPovLock?: (id: HistoricProbeId) => void;
  visible?: boolean;
}

const TRAIL_SEGMENTS = 48;

interface ProbeMeshGroupProps {
  id: HistoricProbeId;
  isSelected: boolean;
  showTrails: boolean;
  onSelect: (id: HistoricProbeId) => void;
}

const HistoricProbeUnit: React.FC<ProbeMeshGroupProps> = ({
  id,
  isSelected,
  showTrails,
  onSelect,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const detailRef = useRef<THREE.Group>(null);
  const beaconRef = useRef<THREE.Sprite>(null);
  const trailLineRef = useRef<THREE.Line>(null);

  const ephem = useMemo(() => SpacecraftEphemeris.getInstance(), []);
  const assets = useMemo(() => AssetManager.getInstance(), []);
  const spec = HISTORIC_PROBE_SPECS[id];

  const kaptonGoldMap = useMemo(() => assets.getKaptonFoilMap('gold'), [assets]);
  const kaptonBumpMap = useMemo(() => assets.getKaptonBumpMap(), [assets]);
  const solarArrayMap = useMemo(() => assets.getSolarArrayMap(), [assets]);
  const aeroBumpMap = useMemo(() => assets.getAerospaceBumpMap(), [assets]);
  const softGlowMap = useMemo(() => assets.getSoftParticleMap(), [assets]);

  const scratchPos = useRef(new THREE.Vector3());
  const trailPoints = useMemo(
    () => Array.from({ length: TRAIL_SEGMENTS }, () => new THREE.Vector3()),
    []
  );
  const trailPositions = useMemo(() => new Float32Array(TRAIL_SEGMENTS * 3), []);

  const trailGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    return geo;
  }, [trailPositions]);

  const trailMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: spec.accentColor,
        transparent: true,
        opacity: isSelected ? 0.85 : 0.36,
        depthWrite: false,
      }),
    [spec.accentColor, isSelected]
  );

  const trailLine = useMemo(
    () => new THREE.Line(trailGeometry, trailMaterial),
    [trailGeometry, trailMaterial]
  );

  // Shared parabolic dish geometry per unit that needs one
  const dishGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 10; i++) {
      const r = (i / 10) * 1.4;
      pts.push(new THREE.Vector2(r, r * r * 0.24));
    }
    const geo = new THREE.LatheGeometry(pts, 28);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useLayoutEffect(() => {
    detailRef.current?.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.raycast = NOOP_RAYCAST;
      }
    });
    if (trailLineRef.current) {
      trailLineRef.current.raycast = NOOP_RAYCAST;
    }
  }, []);

  useEffect(() => {
    const root = groupRef.current;
    return () => {
      dishGeo.dispose();
      trailGeometry.dispose();
      trailMaterial.dispose();
      root?.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          if (mesh.geometry !== dishGeo) {
            mesh.geometry?.dispose();
          }
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
        const sp = obj as THREE.Sprite;
        if (sp.isSprite) {
          sp.material?.dispose();
        }
      });
    };
  }, [dishGeo, trailGeometry, trailMaterial]);

  useFrame((state) => {
    if (!groupRef.current) return;
    const simTime = SimulationClock.getInstance().simulationTime;
    const pos = ephem.getHistoricProbePosition(id, simTime, scratchPos.current);
    groupRef.current.position.copy(pos);

    if (id === 'parker_solar_probe') {
      // Carbon heat shield always faces the Sun at origin
      groupRef.current.lookAt(0, 0, 0);
    } else if (id === 'new_horizons' || id === 'voyager_2') {
      groupRef.current.lookAt(0, 0, 0);
    } else {
      groupRef.current.rotation.y = simTime * 0.25;
    }

    if (beaconRef.current) {
      const dist = state.camera.position.distanceTo(pos);
      const farVis = THREE.MathUtils.smoothstep(dist, 14.0, 48.0);
      const pulse = 0.72 + 0.28 * Math.sin(state.clock.elapsedTime * 3.2);
      beaconRef.current.material.opacity = farVis * (isSelected ? 0.9 : 0.55) * pulse;
      beaconRef.current.visible = farVis > 0.01;
    }

    if (showTrails && trailLineRef.current) {
      ephem.getHistoricProbeTrail(id, simTime, TRAIL_SEGMENTS, trailPoints);
      const posAttr = trailGeometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < TRAIL_SEGMENTS; i++) {
        trailPositions[i * 3] = trailPoints[i].x;
        trailPositions[i * 3 + 1] = trailPoints[i].y;
        trailPositions[i * 3 + 2] = trailPoints[i].z;
      }
      posAttr.copyArray(trailPositions);
      posAttr.needsUpdate = true;
    }
  });

  const probeScale = id === 'hubble' ? 0.04 : id === 'parker_solar_probe' ? 0.28 : 0.34;

  return (
    <>
      {showTrails && (
        <primitive
          object={trailLine}
          ref={trailLineRef}
          frustumCulled={false}
        />
      )}

      <group ref={groupRef} scale={probeScale}>
        {/* Invisible single hit-sphere proxy for crisp picking */}
        <mesh onClick={() => onSelect(id)}>
          <sphereGeometry args={[3.8, 12, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>

        {/* Zero-dynamic-light locator sprite */}
        <sprite ref={beaconRef} scale={[6.5, 6.5, 1]} raycast={NOOP_RAYCAST}>
          <spriteMaterial
            map={softGlowMap}
            color={spec.accentColor}
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>

        <group ref={detailRef}>
          {id === 'parker_solar_probe' && (
            <>
              {/* Carbon-composite Thermal Protection System (TPS) facing Sun (+Z) */}
              <mesh position={[0, 0, 0.95]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[1.35, 1.45, 0.24, 6]} />
                <meshStandardMaterial color="#1e293b" metalness={0.4} roughness={0.65} />
              </mesh>
              <mesh position={[0, 0, 1.09]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[1.32, 1.32, 0.04, 6]} />
                <meshStandardMaterial
                  color="#f8fafc"
                  emissive="#fb923c"
                  emissiveIntensity={0.45}
                  roughness={0.5}
                />
              </mesh>
              {/* Spacecraft bus tucked in umbra behind shield */}
              <mesh position={[0, 0, -0.15]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.62, 0.72, 1.8, 6]} />
                <meshStandardMaterial
                  map={kaptonGoldMap}
                  bumpMap={kaptonBumpMap}
                  bumpScale={0.02}
                  metalness={0.88}
                  roughness={0.28}
                />
              </mesh>
              {/* Retracted high-flux cooling solar flaps */}
              {[-1, 1].map((s) => (
                <mesh key={s} position={[s * 1.1, 0, -0.45]} rotation={[0, 0, s * 0.35]}>
                  <boxGeometry args={[1.15, 0.05, 0.55]} />
                  <meshStandardMaterial map={solarArrayMap} metalness={0.85} roughness={0.22} />
                </mesh>
              ))}
            </>
          )}

          {id === 'hubble' && (
            <>
              {/* Primary cylindrical optical telescope assembly */}
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.92, 0.92, 4.6, 24]} />
                <meshStandardMaterial
                  color="#cbd5e1"
                  bumpMap={aeroBumpMap}
                  bumpScale={0.015}
                  metalness={0.88}
                  roughness={0.22}
                />
              </mesh>
              {/* Aft bay shroud */}
              <mesh position={[-1.4, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[1.05, 1.02, 1.6, 24]} />
                <meshStandardMaterial
                  map={kaptonGoldMap}
                  metalness={0.85}
                  roughness={0.26}
                />
              </mesh>
              {/* Open aperture door */}
              <mesh position={[2.45, 0.78, 0]} rotation={[0, 0, 0.65]}>
                <cylinderGeometry args={[0.88, 0.88, 0.08, 20]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
              </mesh>
              {/* Twin Solar Array Wings */}
              {[-1, 1].map((s) => (
                <mesh key={s} position={[0.2, 0, s * 2.75]}>
                  <boxGeometry args={[1.05, 0.04, 3.4]} />
                  <meshStandardMaterial
                    map={solarArrayMap}
                    emissive="#1d4ed8"
                    emissiveIntensity={0.18}
                    metalness={0.82}
                    roughness={0.2}
                  />
                </mesh>
              ))}
            </>
          )}

          {id === 'juno' && (
            <>
              {/* Hexagonal titanium radiation vault bus */}
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.85, 0.85, 0.72, 6]} />
                <meshStandardMaterial
                  map={kaptonGoldMap}
                  bumpMap={kaptonBumpMap}
                  bumpScale={0.02}
                  metalness={0.86}
                  roughness={0.28}
                />
              </mesh>
              <mesh geometry={dishGeo} position={[0, 0, 0.4]} rotation={[Math.PI / 2, 0, 0]}>
                <meshStandardMaterial color="#f1f5f9" roughness={0.35} metalness={0.25} side={THREE.DoubleSide} />
              </mesh>
              {/* 3 Iconic 9m Radial Solar Wings (120 degrees apart) */}
              {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((ang, idx) => (
                <group key={idx} rotation={[0, 0, ang]}>
                  <mesh position={[2.65, 0, 0]}>
                    <boxGeometry args={[3.9, 0.92, 0.05]} />
                    <meshStandardMaterial
                      map={solarArrayMap}
                      emissive="#1e3a8a"
                      emissiveIntensity={0.2}
                      metalness={0.82}
                      roughness={0.22}
                    />
                  </mesh>
                </group>
              ))}
            </>
          )}

          {id === 'europa_clipper' && (
            <>
              {/* Cylindrical aluminum propulsion & vault module */}
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.68, 0.68, 2.1, 20]} />
                <meshStandardMaterial
                  map={kaptonGoldMap}
                  metalness={0.86}
                  roughness={0.25}
                />
              </mesh>
              <mesh geometry={dishGeo} position={[0, 0, 1.08]} rotation={[Math.PI / 2, 0, 0]}>
                <meshStandardMaterial color="#f8fafc" roughness={0.32} metalness={0.25} side={THREE.DoubleSide} />
              </mesh>
              {/* Two massive 14m multi-panel deep-space solar wings */}
              {[-1, 1].map((s) => (
                <group key={s} position={[s * 3.1, 0, 0]}>
                  <mesh>
                    <boxGeometry args={[4.8, 0.05, 1.45]} />
                    <meshStandardMaterial
                      map={solarArrayMap}
                      emissive="#0284c7"
                      emissiveIntensity={0.22}
                      metalness={0.85}
                      roughness={0.2}
                    />
                  </mesh>
                  {/* REASON ice-penetrating radar dipole boom */}
                  <mesh position={[0, 0, 1.1]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.02, 0.02, 2.2, 6]} />
                    <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
                  </mesh>
                </group>
              ))}
            </>
          )}

          {id === 'cassini_huygens' && (
            <>
              {/* 4m High-Gain Parabolic Dish */}
              <mesh geometry={dishGeo} position={[0, 0, 1.15]} rotation={[Math.PI / 2, 0, 0]}>
                <meshStandardMaterial color="#f8fafc" roughness={0.35} metalness={0.22} side={THREE.DoubleSide} />
              </mesh>
              {/* Tall Octagonal Gold-Foil Propulsion Bus */}
              <mesh position={[0, 0, -0.15]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.78, 0.84, 2.2, 12]} />
                <meshStandardMaterial
                  map={kaptonGoldMap}
                  bumpMap={kaptonBumpMap}
                  bumpScale={0.025}
                  metalness={0.88}
                  roughness={0.26}
                />
              </mesh>
              {/* Huygens Titan Descent Probe mounted on starboard flank */}
              <mesh position={[0.92, 0, 0.05]} rotation={[0, 0, -Math.PI / 2]}>
                <coneGeometry args={[0.68, 0.52, 20]} />
                <meshStandardMaterial map={kaptonGoldMap} metalness={0.9} roughness={0.22} />
              </mesh>
              {/* 3 Pu-238 GPHS-RTGs + 11m Magnetometer Boom */}
              {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((ang, i) => (
                <mesh
                  key={i}
                  position={[Math.cos(ang) * 0.72, Math.sin(ang) * 0.72, -1.35]}
                  rotation={[Math.PI / 2, 0, 0]}
                >
                  <cylinderGeometry args={[0.14, 0.14, 0.75, 10]} />
                  <meshStandardMaterial color="#1e293b" emissive="#9a3412" emissiveIntensity={0.28} metalness={0.82} roughness={0.35} />
                </mesh>
              ))}
              <mesh position={[-2.1, 0.8, -0.4]} rotation={[0, 0, 0.4]}>
                <cylinderGeometry args={[0.035, 0.05, 4.2, 6]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.25} />
              </mesh>
            </>
          )}

          {id === 'new_horizons' && (
            <>
              {/* Triangular gold-foil 'Grand Piano' spacecraft bus */}
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.95, 0.95, 0.55, 3]} />
                <meshStandardMaterial
                  map={kaptonGoldMap}
                  bumpMap={kaptonBumpMap}
                  bumpScale={0.025}
                  metalness={0.9}
                  roughness={0.22}
                />
              </mesh>
              {/* 2.1m High-Gain Dish */}
              <mesh geometry={dishGeo} position={[0, 0, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
                <meshStandardMaterial color="#f8fafc" roughness={0.32} metalness={0.2} side={THREE.DoubleSide} />
              </mesh>
              {/* Single GPHS-RTG Cylinder */}
              <mesh position={[-1.15, -0.25, -0.15]} rotation={[0, 0, Math.PI / 2.2]}>
                <cylinderGeometry args={[0.16, 0.16, 0.95, 12]} />
                <meshStandardMaterial color="#1e293b" emissive="#9a3412" emissiveIntensity={0.3} metalness={0.85} roughness={0.35} />
              </mesh>
            </>
          )}

          {id === 'voyager_2' && (
            <>
              {/* Decagonal bus + 3.7m Dish + RTG Boom */}
              <mesh geometry={dishGeo} position={[0, 0, 0.45]} rotation={[Math.PI / 2, 0, 0]}>
                <meshStandardMaterial color="#f1f5f9" roughness={0.35} metalness={0.22} side={THREE.DoubleSide} />
              </mesh>
              <mesh position={[0, 0, -0.2]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.78, 0.78, 0.6, 10]} />
                <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.38} />
              </mesh>
              <mesh position={[-1.4, -0.3, -0.2]} rotation={[0, 0, 1.35]}>
                <cylinderGeometry args={[0.12, 0.12, 1.8, 10]} />
                <meshStandardMaterial color="#0f172a" emissive="#9a3412" emissiveIntensity={0.26} metalness={0.85} roughness={0.35} />
              </mesh>
              <mesh position={[0.4, 1.3, -0.3]} rotation={[0.4, 0, -0.3]}>
                <cylinderGeometry args={[0.04, 0.05, 3.0, 6]} />
                <meshStandardMaterial map={kaptonGoldMap} metalness={0.88} roughness={0.25} />
              </mesh>
            </>
          )}
        </group>
      </group>
    </>
  );
};

export const HistoricProbesLayer: React.FC<HistoricProbesLayerProps> = ({
  showTrails = true,
  selectedProbeId = null,
  onSelectProbe,
  onPovLock,
  visible = true,
}) => {
  if (!visible) return null;

  const handleSelect = (id: HistoricProbeId) => {
    onSelectProbe?.(id);
    onPovLock?.(id);
  };

  return (
    <group name="historic-probes-layer">
      {HISTORIC_PROBE_IDS.map((id) => (
        <HistoricProbeUnit
          key={id}
          id={id}
          isSelected={selectedProbeId === id}
          showTrails={showTrails}
          onSelect={handleSelect}
        />
      ))}
    </group>
  );
};

export default HistoricProbesLayer;
