import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import {
  type InjectedOrbitInstance,
  solveGeneralKeplerPosition,
} from '@/engine/ephemeris/PorkchopKeplerPhysics';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { auToVisualRadius } from '@/simulation/cosmic/LightSpeedDsnPhysics';
import { useAppStore } from '@/stores/useAppStore';

const SAMPLES = 96;
const _tmpSceneVec = new THREE.Vector3();

interface OrbitGpuBundle {
  spec: InjectedOrbitInstance;
  line: THREE.Line;
  geo: THREE.BufferGeometry;
  mat: THREE.LineBasicMaterial;
  bodyGeo: THREE.SphereGeometry;
  bodyMat: THREE.MeshBasicMaterial;
}

function auToSceneVec(xAU: number, yAU: number, zAU: number, rAU: number, out: THREE.Vector3) {
  const rVis = auToVisualRadius(rAU);
  const inv = 1 / Math.max(1e-5, rAU);
  out.set(xAU * inv * rVis, yAU * inv * rVis, zAU * inv * rVis);
}

export const InterstellarInjectorOverlay: React.FC = () => {
  const injectedOrbits = useAppStore((s) => s.injectedOrbits);
  const markerRefs = useRef<Record<string, THREE.Mesh | null>>({});

  const bundles = useMemo<OrbitGpuBundle[]>(() => {
    const tmp = new THREE.Vector3();
    return injectedOrbits.map((orbit) => {
      const isHyperbolic = orbit.eccentricity >= 1.0;
      const mMin = isHyperbolic ? -2.8 : 0;
      const mMax = isHyperbolic ? 2.8 : Math.PI * 2;
      const positions = new Float32Array((SAMPLES + 1) * 3);

      for (let i = 0; i <= SAMPLES; i++) {
        const m = mMin + (mMax - mMin) * (i / SAMPLES);
        const p = solveGeneralKeplerPosition(orbit, m);
        auToSceneVec(p.xAU, p.yAU, p.zAU, p.rAU, tmp);
        positions[i * 3] = tmp.x;
        positions[i * 3 + 1] = tmp.y;
        positions[i * 3 + 2] = tmp.z;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: orbit.colorHex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.raycast = NOOP_RAYCAST;
      line.frustumCulled = false;

      const bodyGeo = new THREE.SphereGeometry(1.15, 16, 12);
      const bodyMat = new THREE.MeshBasicMaterial({
        color: orbit.colorHex,
        transparent: true,
        opacity: 0.96,
      });

      return { spec: orbit, line, geo, mat, bodyGeo, bodyMat };
    });
  }, [injectedOrbits]);

  useEffect(() => {
    return () => {
      bundles.forEach((b) => {
        b.geo.dispose();
        b.mat.dispose();
        b.bodyGeo.dispose();
        b.bodyMat.dispose();
      });
    };
  }, [bundles]);

  useFrame(() => {
    const simTime = SimulationClock.getInstance().simulationTime;
    for (const b of bundles) {
      const mesh = markerRefs.current[b.spec.instanceId];
      if (!mesh) continue;
      const elapsed = simTime - b.spec.injectedAtSimTime;
      const isHyperbolic = b.spec.eccentricity >= 1.0;
      const m = isHyperbolic
        ? -2.2 + ((elapsed * 0.28) % 4.4)
        : (elapsed * 0.38) % (Math.PI * 2);
      const pos = solveGeneralKeplerPosition(b.spec, m);
      auToSceneVec(pos.xAU, pos.yAU, pos.zAU, pos.rAU, _tmpSceneVec);
      mesh.position.copy(_tmpSceneVec);
    }
  });

  if (bundles.length === 0) return null;

  return (
    <group name="interstellar-injector-overlay">
      {bundles.map((b) => (
        <React.Fragment key={b.spec.instanceId}>
          <primitive object={b.line} />
          <mesh
            ref={(el) => {
              markerRefs.current[b.spec.instanceId] = el;
            }}
            geometry={b.bodyGeo}
            material={b.bodyMat}
            raycast={NOOP_RAYCAST}
          />
        </React.Fragment>
      ))}
    </group>
  );
};
