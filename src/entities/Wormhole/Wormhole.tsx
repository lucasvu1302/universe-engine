import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AssetManager } from '@/engine/assets/AssetManager';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import wormholeVert from '@/shaders/wormhole/wormhole4d.vert.glsl';
import wormholeFrag from '@/shaders/wormhole/wormhole4d.frag.glsl';

interface WormholeProps {
  position?: [number, number, number];
  onEnterWormhole?: () => void;
}

export const Wormhole: React.FC<WormholeProps> = ({
  position = [195, 12, 110],
  onEnterWormhole,
}) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const hitMeshRef = useRef<THREE.Mesh>(null);
  const hitMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const haloMeshRef = useRef<THREE.Mesh>(null);
  const haloMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const haloSpriteRef = useRef<THREE.Sprite>(null);
  const wormholeWorldPos = useRef(new THREE.Vector3());
  const wormholeWorldScale = useRef(new THREE.Vector3(1, 1, 1));

  const softGlowMap = useMemo(() => AssetManager.getInstance().getSoftParticleMap(), []);
  const hitSphereGeo = useMemo(() => AssetManager.getInstance().getUnitSphereGeometry(16), []);
  const haloSphereGeo = useMemo(() => AssetManager.getInstance().getUnitSphereGeometry(20), []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0.0 },
      uColorA: { value: new THREE.Color('#0f172a') },
      uColorB: { value: new THREE.Color('#38bdf8') },
    }),
    []
  );

  useEffect(() => {
    const m = meshRef.current;
    const hitMat = hitMatRef.current;
    const haloMat = haloMatRef.current;
    const mat = matRef.current;
    const sprite = haloSpriteRef.current;
    return () => {
      m?.geometry?.dispose();
      mat?.dispose();
      hitMat?.dispose();
      haloMat?.dispose();
      sprite?.material?.dispose();
    };
  }, []);

  useFrame((state, delta) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value += delta;
    }

    if (meshRef.current && onEnterWormhole) {
      meshRef.current.getWorldScale(wormholeWorldScale.current);
      if (wormholeWorldScale.current.x >= 0.25) {
        meshRef.current.getWorldPosition(wormholeWorldPos.current);
        const dist = state.camera.position.distanceTo(wormholeWorldPos.current);
        if (dist < 14.0 * wormholeWorldScale.current.x) {
          onEnterWormhole();
        }
      }
    }
  });

  return (
    <group position={position}>
      {/* Low-poly invisible hit proxy for fast pointer raycasting */}
      <mesh
        ref={hitMeshRef}
        geometry={hitSphereGeo}
        scale={7.5}
        onClick={(e) => {
          e.stopPropagation();
          if (onEnterWormhole) onEnterWormhole();
        }}
      >
        <meshBasicMaterial ref={hitMatRef} transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Spherical 4D Ellis-Thorne Gravitational Crystal Throat */}
      <mesh ref={meshRef} raycast={NOOP_RAYCAST}>
        <sphereGeometry args={[7.5, 64, 48]} />
        <shaderMaterial
          ref={matRef}
          vertexShader={wormholeVert}
          fragmentShader={wormholeFrag}
          uniforms={uniforms}
          transparent
          side={THREE.FrontSide}
        />
      </mesh>

      {/* 3D Additive Gravitational Halo Mesh (replaces secondary pointLight) */}
      <mesh ref={haloMeshRef} geometry={haloSphereGeo} scale={11.5} raycast={NOOP_RAYCAST}>
        <meshBasicMaterial
          ref={haloMatRef}
          color="#7dd3fc"
          transparent
          opacity={0.14}
          blending={THREE.AdditiveBlending}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {/* Subtle Optical Einstein-Ring Atmospheric Caustic Halo */}
      <sprite ref={haloSpriteRef} scale={[22, 22, 1]} raycast={NOOP_RAYCAST}>
        <spriteMaterial
          map={softGlowMap}
          color="#7dd3fc"
          transparent
          opacity={0.28}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
    </group>
  );
};
