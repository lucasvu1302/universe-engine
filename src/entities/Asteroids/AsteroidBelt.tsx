import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { useAppStore } from '@/stores/useAppStore';
import { PerformanceManager } from '@/engine/performance/PerformanceManager';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';

const MAX_ASTEROID_INSTANCES = 2800;

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function createSculptedAsteroidGeometry(): THREE.IcosahedronGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position;
  const craters: Array<[number, number, number, number, number]> = [
    [0.82, 0.42, 0.39, 0.42, 0.22],
    [-0.71, -0.52, 0.47, 0.36, 0.18],
    [0.18, -0.88, -0.44, 0.32, 0.16],
    [-0.38, 0.76, -0.52, 0.30, 0.15],
    [0.24, 0.12, -0.96, 0.28, 0.14],
  ];

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const len = Math.hypot(vx, vy, vz) || 1;
    const nx = vx / len;
    const ny = vy / len;
    const nz = vz / len;

    // Deterministic potato elongation and irregular silicate facets
    const lump =
      Math.sin(nx * 3.7 + ny * 2.3) * 0.11 +
      Math.cos(ny * 4.1 - nz * 3.1) * 0.08 +
      Math.sin(nz * 5.3 + nx * 2.9) * 0.05;
    let r = 1.0 + lump;

    for (const [cx, cy, cz, cr, depth] of craters) {
      const dist = Math.hypot(nx - cx, ny - cy, nz - cz) / cr;
      if (dist < 1.25) {
        const bowl = 1.0 - THREE.MathUtils.smoothstep(dist, 0.0, 0.85);
        const rim = Math.exp(-Math.pow((dist - 0.92) / 0.16, 2));
        r += -depth * bowl + depth * 0.28 * rim;
      }
    }

    pos.setXYZ(i, nx * r * 1.18, ny * r * 0.84, nz * r * 0.96);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createAsteroidSilicateTextures(): {
  map: THREE.DataTexture;
  bumpMap: THREE.DataTexture;
} {
  const width = 128;
  const height = 64;
  const pixelCount = width * height;
  const albedoBytes = new Uint8Array(pixelCount * 4);
  const bumpBytes = new Uint8Array(pixelCount * 4);

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const idx = (y * width + x) * 4;

      const n1 = noise2D(u * 10, v * 5);
      const n2 = noise2D(u * 24, v * 12);
      const n3 = noise2D(u * 52, v * 26);

      // Micro-crater pitting
      const pitCenterX = (Math.floor(u * 8) + 0.5) / 8;
      const pitCenterY = (Math.floor(v * 4) + 0.5) / 4;
      const pitDist = Math.hypot(u - pitCenterX, v - pitCenterY) * 14;
      const pitBowl = pitDist < 1.0 ? (1.0 - pitDist) * 0.35 : 0;

      const shade = Math.max(0, Math.min(1, 0.42 + n1 * 0.26 + n2 * 0.16 + n3 * 0.08 - pitBowl));
      albedoBytes[idx] = Math.round(shade * 188);
      albedoBytes[idx + 1] = Math.round(shade * 174);
      albedoBytes[idx + 2] = Math.round(shade * 160);
      albedoBytes[idx + 3] = 255;

      const bumpByte = Math.round(Math.max(0, Math.min(1, 0.5 + (n2 - 0.5) * 0.6 + (n3 - 0.5) * 0.4 - pitBowl)) * 255);
      bumpBytes[idx] = bumpByte;
      bumpBytes[idx + 1] = bumpByte;
      bumpBytes[idx + 2] = bumpByte;
      bumpBytes[idx + 3] = 255;
    }
  }

  const map = new THREE.DataTexture(albedoBytes, width, height, THREE.RGBAFormat);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;

  const bumpMap = new THREE.DataTexture(bumpBytes, width, height, THREE.RGBAFormat);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.magFilter = THREE.LinearFilter;
  bumpMap.minFilter = THREE.LinearFilter;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

interface AsteroidBeltProps {
  count?: number;
  innerRadius?: number;
  outerRadius?: number;
}

export const AsteroidBelt: React.FC<AsteroidBeltProps> = ({
  count,
  innerRadius = 105,
  outerRadius = 125
}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const quality = useAppStore((state) => state.graphicsQuality);
  const detectedGPUTier = useAppStore((state) => state.detectedGPUTier);

  const effectiveCount = useMemo(
    () =>
      Math.min(
        MAX_ASTEROID_INSTANCES,
        count ?? PerformanceManager.getInstance().getQualityProfile(quality, detectedGPUTier).asteroidCount
      ),
    [count, quality, detectedGPUTier]
  );

  // Scratch objects for matrix calculations
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Precompute orbital parameters for each asteroid instance
  const asteroidData = useMemo(() => {
    const data = [];
    for (let i = 0; i < effectiveCount; i++) {
      const radius = THREE.MathUtils.lerp(innerRadius, outerRadius, Math.random());
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.35 / Math.sqrt(radius)) * (0.8 + Math.random() * 0.4);
      const verticalOffset = (Math.random() - 0.5) * 4.5;
      const scale = 0.15 + Math.random() * 0.35;
      const rotSpeedX = (Math.random() - 0.5) * 2;
      const rotSpeedY = (Math.random() - 0.5) * 2;

      data.push({
        radius,
        angle,
        speed,
        verticalOffset,
        scale,
        rotSpeedX,
        rotSpeedY
      });
    }
    return data;
  }, [effectiveCount, innerRadius, outerRadius]);

  useEffect(() => {
    if (!meshRef.current) return;
    meshRef.current.raycast = NOOP_RAYCAST;
    for (let i = 0; i < effectiveCount; i++) {
      const item = asteroidData[i];
      dummy.position.set(
        Math.cos(item.angle) * item.radius,
        item.verticalOffset,
        Math.sin(item.angle) * item.radius
      );
      dummy.scale.set(item.scale, item.scale, item.scale);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [asteroidData, effectiveCount, dummy]);

  const asteroidGeo = useMemo(() => createSculptedAsteroidGeometry(), []);
  const asteroidTextures = useMemo(() => createAsteroidSilicateTextures(), []);
  const worldScaleUniform = useMemo(() => ({ value: 1.0 }), []);
  const scratchScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const asteroidMat = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: '#a3998e',
      map: asteroidTextures.map,
      bumpMap: asteroidTextures.bumpMap,
      bumpScale: 0.08,
      roughness: 0.9,
      metalness: 0.1,
      transparent: true,
      depthWrite: true,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWorldScale = worldScaleUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uWorldScale;
varying float vAsteroidNearFade;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
float asteroidNearFade = 1.0;
#ifdef USE_INSTANCING
  vec3 instWorldPos = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float camDist = distance(instWorldPos, cameraPosition);
  asteroidNearFade = smoothstep(1.5 * uWorldScale, 6.0 * uWorldScale, camDist);
#endif
transformed *= asteroidNearFade;
vAsteroidNearFade = asteroidNearFade;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying float vAsteroidNearFade;`
        )
        .replace(
          '#include <dithering_fragment>',
          `if (vAsteroidNearFade < 0.02) discard;
gl_FragColor.a *= vAsteroidNearFade;
#include <dithering_fragment>`
        );
    };
    mat.customProgramCacheKey = () => 'asteroid-belt-near-fade-v2';
    return mat;
  }, [asteroidTextures, worldScaleUniform]);

  useEffect(() => {
    return () => {
      asteroidGeo.dispose();
      asteroidMat.dispose();
      asteroidTextures.map.dispose();
      asteroidTextures.bumpMap.dispose();
    };
  }, [asteroidGeo, asteroidMat, asteroidTextures]);

  useEffect(() => {
    const mesh = meshRef.current;
    return () => {
      mesh?.dispose?.();
    };
  }, [effectiveCount]);

  useFrame(() => {
    if (!meshRef.current) return;
    const simTime = SimulationClock.getInstance().simulationTime;

    // Slow orbital rotation of the entire asteroid belt
    meshRef.current.rotation.y = simTime * 0.015;

    if (typeof meshRef.current.getWorldScale === 'function') {
      meshRef.current.getWorldScale(scratchScale);
      const effScale = Math.max(0.002, scratchScale.x);
      worldScaleUniform.value = effScale;
      meshRef.current.count = effScale < 0.1 ? Math.min(effectiveCount, 240) : effectiveCount;
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[asteroidGeo, asteroidMat, effectiveCount]}
      raycast={NOOP_RAYCAST}
    />
  );
};
