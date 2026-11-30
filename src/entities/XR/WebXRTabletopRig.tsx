import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  MAX_AR_TABLETOP_SCALE,
  MIN_AR_TABLETOP_SCALE,
  WebXRManager,
  type WebXRSupportStatus,
} from '@/engine/xr/WebXRManager';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';

export interface WebXRTabletopRigProps {
  previewActive?: boolean;
  children?: React.ReactNode;
}

export interface TabletopRigTransform {
  active: boolean;
  scale: number;
  position: [number, number, number];
}

export function resolveTabletopRigTransform(
  xrTransform: { active: boolean; scale: number; position: [number, number, number] },
  previewActive: boolean,
  tabletopScale: number,
  tabletopElevationM: number
): TabletopRigTransform {
  if (xrTransform.active) {
    return {
      active: true,
      scale: Math.max(MIN_AR_TABLETOP_SCALE, Math.min(MAX_AR_TABLETOP_SCALE, xrTransform.scale)),
      position: xrTransform.position,
    };
  }
  if (previewActive) {
    const clampedScale = Math.max(
      MIN_AR_TABLETOP_SCALE,
      Math.min(MAX_AR_TABLETOP_SCALE, tabletopScale)
    );
    const clampedElev = Math.max(0.3, Math.min(1.8, tabletopElevationM));
    return {
      active: true,
      scale: clampedScale,
      position: [0, clampedElev, -1.1],
    };
  }
  return {
    active: false,
    scale: 1,
    position: [0, 0, 0],
  };
}

export const WebXRTabletopRig: React.FC<WebXRTabletopRigProps> = ({
  previewActive = false,
  children,
}) => {
  const xrManager = WebXRManager.getInstance();
  const [status, setStatus] = useState<WebXRSupportStatus>(() => xrManager.getStatus());

  const rigGroupRef = useRef<THREE.Group>(null);
  const pointerRayRef = useRef<THREE.Mesh>(null);
  const lastTransformRef = useRef({ active: false, scale: 1, posY: 0, posZ: 0 });

  useEffect(() => {
    return xrManager.subscribe(setStatus);
  }, [xrManager]);

  const xrTransform = xrManager.getTabletopTransform();
  const resolved = resolveTabletopRigTransform(
    xrTransform,
    previewActive,
    status.tabletopScale,
    status.tabletopElevationM
  );

  const gpu = useMemo(() => {
    const boundsRingGeo = new THREE.RingGeometry(2.42, 2.5, 64);
    const boundsRingMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const pedestalDiscGeo = new THREE.CircleGeometry(2.42, 48);
    const pedestalDiscMat = new THREE.MeshBasicMaterial({
      color: '#0f172a',
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const rayGeo = new THREE.CylinderGeometry(0.004, 0.008, 1.15, 8);
    const rayMat = new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const reticleGeo = new THREE.RingGeometry(0.03, 0.05, 24);
    const reticleMat = new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    return {
      boundsRingGeo,
      boundsRingMat,
      pedestalDiscGeo,
      pedestalDiscMat,
      rayGeo,
      rayMat,
      reticleGeo,
      reticleMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      gpu.boundsRingGeo.dispose();
      gpu.boundsRingMat.dispose();
      gpu.pedestalDiscGeo.dispose();
      gpu.pedestalDiscMat.dispose();
      gpu.rayGeo.dispose();
      gpu.rayMat.dispose();
      gpu.reticleGeo.dispose();
      gpu.reticleMat.dispose();
    };
  }, [gpu]);

  useFrame((state) => {
    const xrArActive = xrManager.getIsActive() && xrManager.getActiveMode() === 'immersive-ar';
    const active = xrArActive || previewActive;

    let scale = 1;
    let posY = 0;
    let posZ = 0;
    if (active) {
      const rawScale = xrManager.getTabletopScale();
      scale = Math.max(MIN_AR_TABLETOP_SCALE, Math.min(MAX_AR_TABLETOP_SCALE, rawScale));
      const rawElev = xrManager.getTabletopElevationM();
      posY = Math.max(0.3, Math.min(1.8, rawElev));
      posZ = -1.1;
    }

    const last = lastTransformRef.current;
    if (
      rigGroupRef.current?.scale &&
      rigGroupRef.current?.position &&
      (last.active !== active || last.scale !== scale || last.posY !== posY || last.posZ !== posZ)
    ) {
      rigGroupRef.current.scale.setScalar(scale);
      rigGroupRef.current.position.set(0, posY, posZ);
      last.active = active;
      last.scale = scale;
      last.posY = posY;
      last.posZ = posZ;
    }

    if (pointerRayRef.current?.rotation && active) {
      pointerRayRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 1.1) * 0.08;
    }
  });

  return (
    <>
      <group
        ref={rigGroupRef}
        name="webxr-tabletop-rig"
        scale={[resolved.scale, resolved.scale, resolved.scale]}
        position={resolved.position}
      >
        {children}
      </group>

      {resolved.active && (
        <group name="webxr-tabletop-bounds" position={resolved.position}>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={gpu.pedestalDiscGeo}
            material={gpu.pedestalDiscMat}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.002, 0]}
            geometry={gpu.boundsRingGeo}
            material={gpu.boundsRingMat}
            raycast={NOOP_RAYCAST}
          />
          {/* XR Controller Select Pointer Ray */}
          <mesh
            ref={pointerRayRef}
            position={[0.32, -0.18, 0.52]}
            rotation={[Math.PI * 0.36, 0, 0.28]}
            geometry={gpu.rayGeo}
            material={gpu.rayMat}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.005, 0]}
            geometry={gpu.reticleGeo}
            material={gpu.reticleMat}
            raycast={NOOP_RAYCAST}
          />
        </group>
      )}
    </>
  );
};

export default WebXRTabletopRig;
