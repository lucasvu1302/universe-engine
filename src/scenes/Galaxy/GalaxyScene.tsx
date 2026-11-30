import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { useAppStore } from '@/stores/useAppStore';
import { PerformanceManager } from '@/engine/performance/PerformanceManager';
import { CameraManager } from '@/engine/camera/CameraManager';
import {
  GALACTIC_HABITABLE_ZONE,
  LOCAL_NEIGHBORHOOD_RING_RADIUS,
  MILKY_WAY_LANDMARKS,
  MILKY_WAY_SPIRAL_ARMS,
  SOL_SCENE_POSITION,
  computeS2OrbitPoint,
  computeSpiralArmCurvePoints,
  S2_ORBITAL_PERIOD_YEARS,
  type GalaxyLandmarkId,
} from '@/data/milkyWayAtlasData';
import galaxyVert from '@/shaders/galaxy/galaxy.vert.glsl';
import galaxyFrag from '@/shaders/galaxy/galaxy.frag.glsl';
import galaxyNebulaVert from '@/shaders/galaxy/galaxyNebula.vert.glsl';
import galaxyNebulaFrag from '@/shaders/galaxy/galaxyNebula.frag.glsl';

export interface GalaxySceneProps {
  onEnterSolarSystem?: () => void;
  selectedLandmarkId?: GalaxyLandmarkId | null;
  onSelectLandmark?: (id: GalaxyLandmarkId | null) => void;
  onEnterLandmark?: (id: GalaxyLandmarkId) => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const OTHER_LANDMARKS = MILKY_WAY_LANDMARKS.filter(
  (lm) => lm.id !== 'sol_system' && lm.id !== 'sgr_a_star'
);

export const GalaxyScene: React.FC<GalaxySceneProps> = ({
  onEnterSolarSystem,
  selectedLandmarkId,
  onSelectLandmark,
  onEnterLandmark,
}) => {
  const rootGroupRef = useRef<THREE.Group>(null);
  const pointsRef = useRef<THREE.Points>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const nebulaMatRef = useRef<THREE.ShaderMaterial>(null);
  const coreRef = useRef<THREE.Group>(null);
  const coreInnerMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const coreOuterMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const beaconRingsRef = useRef<THREE.Group>(null);
  const solSphereMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ring1MatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ring2MatRef = useRef<THREE.MeshBasicMaterial>(null);
  const beamMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ghzBandMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ghzInnerBorderMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ghzOuterBorderMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const localMagRingMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const sgrHitMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const sgrHaloMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const s2StarRef = useRef<THREE.Mesh>(null);
  const s2StarMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const landmarkCoreMatsRef = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const landmarkRingMatsRef = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const warmupFramesRef = useRef(0);
  const s2TimeYearsRef = useRef(0);
  const s2ScratchRef = useRef<[number, number, number]>([0, 0, 0]);

  const [internalSelectedId, setInternalSelectedId] = useState<GalaxyLandmarkId | null>(null);
  const activeSelectedId =
    selectedLandmarkId !== undefined ? selectedLandmarkId : internalSelectedId;

  const quality = useAppStore((state) => state.graphicsQuality);
  const detectedGPUTier = useAppStore((state) => state.detectedGPUTier);

  const particleCount = useMemo(
    () => PerformanceManager.getInstance().getQualityProfile(quality, detectedGPUTier).galaxyParticleCount,
    [quality, detectedGPUTier]
  );
  const maxRadius = 360;

  // 4 logarithmic spiral arm guide curves (NOOP_RAYCAST)
  const spiralArmLines = useMemo(() => {
    return MILKY_WAY_SPIRAL_ARMS.map((arm) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(computeSpiralArmCurvePoints(arm, 72), 3));
      const mat = new THREE.LineBasicMaterial({
        color: arm.colorHex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.raycast = NOOP_RAYCAST;
      return line;
    });
  }, []);

  // Relativistic Schwarzschild precessing rosette orbit for star S2 around Sgr A*
  const s2OrbitLine = useMemo(() => {
    const sampleCount = 260;
    const totalYears = S2_ORBITAL_PERIOD_YEARS * 4;
    const positions = new Float32Array(sampleCount * 3);
    const scratch: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < sampleCount; i++) {
      const tYears = (i / (sampleCount - 1)) * totalYears;
      computeS2OrbitPoint(tYears, scratch);
      positions[i * 3] = scratch[0];
      positions[i * 3 + 1] = scratch[1];
      positions[i * 3 + 2] = scratch[2];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    line.raycast = NOOP_RAYCAST;
    return line;
  }, []);

  // Connector spokes from Sol [115, 2, 70] to local-ring-magnified stars
  const localSpokeLines = useMemo(() => {
    const magnified = MILKY_WAY_LANDMARKS.filter((lm) => lm.localRingMagnified);
    const positions = new Float32Array(magnified.length * 6);
    magnified.forEach((lm, idx) => {
      positions[idx * 6] = SOL_SCENE_POSITION[0];
      positions[idx * 6 + 1] = SOL_SCENE_POSITION[1];
      positions[idx * 6 + 2] = SOL_SCENE_POSITION[2];
      positions[idx * 6 + 3] = lm.scenePosition[0];
      positions[idx * 6 + 4] = lm.scenePosition[1];
      positions[idx * 6 + 5] = lm.scenePosition[2];
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.raycast = NOOP_RAYCAST;
    return lines;
  }, []);

  useEffect(() => {
    return () => {
      spiralArmLines.forEach((line) => {
        line.geometry.dispose();
        (line.material as THREE.Material).dispose();
      });
      s2OrbitLine.geometry.dispose();
      (s2OrbitLine.material as THREE.Material).dispose();
      localSpokeLines.geometry.dispose();
      (localSpokeLines.material as THREE.Material).dispose();
    };
  }, [spiralArmLines, s2OrbitLine, localSpokeLines]);

  useEffect(() => {
    const root = rootGroupRef.current;
    const pts = pointsRef.current;
    const mat = materialRef.current;
    const nebMat = nebulaMatRef.current;
    return () => {
      if (mat && typeof mat.dispose === 'function') {
        mat.dispose();
      }
      if (nebMat && typeof nebMat.dispose === 'function') {
        nebMat.dispose();
      }
      if (root && typeof root.traverse === 'function') {
        root.traverse((obj) => {
          if (obj === pts) return;
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.geometry?.dispose();
            if (Array.isArray(mesh.material)) {
              mesh.material.forEach((m) => m.dispose());
            } else {
              mesh.material?.dispose();
            }
          }
        });
      }
      if (typeof document !== 'undefined') {
        document.body.style.cursor = 'auto';
      }
    };
  }, []);

  // Generate 4-arm barred spiral Milky Way with distinct astrophysical stellar populations
  const geometry = useMemo(() => {
    const pos = new Float32Array(particleCount * 3);
    const col = new Float32Array(particleCount * 3);
    const scl = new Float32Array(particleCount);
    const twk = new Float32Array(particleCount * 2);

    const barAngle = 0.44; // ~25° bar angle relative to core-sun axis
    const cosBar = Math.cos(barAngle);
    const sinBar = Math.sin(barAngle);

    for (let i = 0; i < particleCount; i++) {
      const rand = Math.random();
      let x = 0;
      let y = 0;
      let z = 0;
      let rCol = 1.0;
      let gCol = 1.0;
      let bCol = 1.0;
      let scale = 1.0;

      if (rand < 0.28) {
        // 1. Central Bulge & Bar (Old Population II golden/amber stars)
        if (Math.random() < 0.55) {
          // Triaxial Galactic Bar
          const u = (Math.random() - 0.5) * 2;
          const v = (Math.random() - 0.5) * 2 * (1.0 - u * u * 0.5);
          const w = (Math.random() - 0.5) * 2 * (1.0 - u * u * 0.6);
          const bx = u * 48;
          const bz = v * 18;
          const by = w * 12;
          x = bx * cosBar - bz * sinBar;
          z = bx * sinBar + bz * cosBar;
          y = by;
        } else {
          // Dense Spherical Core Bulge
          const cr = Math.pow(Math.random(), 2.8) * 32;
          const cTheta = Math.random() * Math.PI * 2;
          const cPhi = Math.acos(2 * Math.random() - 1);
          x = cr * Math.sin(cPhi) * Math.cos(cTheta);
          z = cr * Math.sin(cPhi) * Math.sin(cTheta);
          y = cr * Math.cos(cPhi) * 0.55;
        }

        const coreMix = Math.random();
        rCol = 1.0;
        gCol = 0.78 + coreMix * 0.2;
        bCol = 0.45 + coreMix * 0.45;
        scale = Math.random() * 2.2 + 0.8;
      } else if (rand < 0.82) {
        // 2. 4 Major Logarithmic Spiral Arms + Orion Spur
        const armIndex = Math.floor(Math.random() * 4);
        const armTheta0 = (armIndex * Math.PI) / 2;

        const r = 32 + Math.pow(Math.random(), 1.25) * (maxRadius - 32);
        const b = 0.21; // Pitch angle parameter
        const armTheta = armTheta0 + (1.0 / b) * Math.log(r / 32);

        // Gaussian arm width dispersion
        const spread = (4.0 + 0.09 * r) * Math.pow(Math.random(), 1.6) * (Math.random() < 0.5 ? 1 : -1);
        const perpAngle = armTheta + Math.PI / 2;

        x = r * Math.cos(armTheta) + Math.cos(perpAngle) * spread;
        z = r * Math.sin(armTheta) + Math.sin(perpAngle) * spread;
        y = (Math.random() - 0.5) * 2 * (2.8 + 0.02 * r);

        const distRatio = (r - 32) / (maxRadius - 32);
        const isNebulaKnot = Math.random() < 0.08;

        if (isNebulaKnot) {
          // H II Star-Forming Emission Nebulae (Pink/Magenta & Neon Cyan)
          if (Math.random() < 0.65) {
            rCol = 1.0;
            gCol = 0.35 + Math.random() * 0.2;
            bCol = 0.75 + Math.random() * 0.25;
          } else {
            rCol = 0.35;
            gCol = 0.85 + Math.random() * 0.15;
            bCol = 1.0;
          }
          scale = Math.random() * 3.2 + 1.8;
        } else if (distRatio < 0.3) {
          // Warm golden to white transition
          rCol = 1.0;
          gCol = 0.9 - distRatio * 0.3;
          bCol = 0.7 + distRatio * 0.8;
          scale = Math.random() * 1.8 + 0.7;
        } else {
          // Young O/B Blue Supergiants and bright white stars
          const blueMix = Math.random();
          rCol = 0.55 + blueMix * 0.4;
          gCol = 0.75 + blueMix * 0.25;
          bCol = 1.0;
          scale = Math.random() * 2.0 + 0.8;
        }
      } else if (rand < 0.97) {
        // 3. Diffuse Disc Stars (Exponential disc background)
        const r = Math.pow(Math.random(), 0.9) * maxRadius;
        const theta = Math.random() * Math.PI * 2;
        x = r * Math.cos(theta);
        z = r * Math.sin(theta);
        y = (Math.random() - 0.5) * 2 * (3.5 + 0.025 * r);

        const discMix = Math.random();
        rCol = 0.85 + discMix * 0.15;
        gCol = 0.85 + discMix * 0.15;
        bCol = 0.9 + discMix * 0.1;
        scale = Math.random() * 1.4 + 0.5;
      } else {
        // 4. Globular Clusters Halo (Spherical halo surrounding the galaxy)
        const hr = 50 + Math.pow(Math.random(), 1.5) * 280;
        const hTheta = Math.random() * Math.PI * 2;
        const hPhi = Math.acos(2 * Math.random() - 1);
        x = hr * Math.sin(hPhi) * Math.cos(hTheta);
        z = hr * Math.sin(hPhi) * Math.sin(hTheta);
        y = hr * Math.cos(hPhi) * 0.85;

        rCol = 1.0;
        gCol = 0.88;
        bCol = 0.65;
        scale = Math.random() * 1.6 + 0.8;
      }

      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;

      col[i * 3] = rCol;
      col[i * 3 + 1] = gCol;
      col[i * 3 + 2] = bCol;

      scl[i] = scale;
      twk[i * 2] = Math.random() * 3.5 + 1.2; // Twinkle speed
      twk[i * 2 + 1] = Math.random() * Math.PI * 2; // Twinkle phase
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aScale', new THREE.BufferAttribute(scl, 1));
    g.setAttribute('aTwinkle', new THREE.BufferAttribute(twk, 2));
    // O(1) exact bounding sphere avoids synchronous 120k-vertex scan on first visible frame
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), maxRadius + 60);
    return g;
  }, [particleCount, maxRadius]);

  useEffect(() => {
    warmupFramesRef.current = 0;
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  const starUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSize: { value: 2.4 },
      uOpacity: { value: 0 },
    }),
    []
  );

  const nebulaUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    }),
    []
  );

  const handleSelectLandmark = (id: GalaxyLandmarkId) => {
    if (selectedLandmarkId === undefined) {
      setInternalSelectedId(id);
    }
    onSelectLandmark?.(id);
  };

  const handleEnterLandmark = (id: GalaxyLandmarkId) => {
    if (onEnterLandmark) {
      onEnterLandmark(id);
    } else if (id === 'sol_system') {
      onEnterSolarSystem?.();
    }
  };

  useFrame((_, delta) => {
    const root = rootGroupRef.current;
    if (!root) return;

    const blend = CameraManager.getInstance().galaxyBlend;

    // Silent 2-frame shader & VBO warm-up on mount (uOpacity = 0, additive blend adds zero pixels)
    // so clicking Galaxy later has zero GLSL compile or 120k VBO upload hitch, then costs 0 draw calls while hidden.
    if (blend <= 0.001) {
      if (warmupFramesRef.current < 2) {
        warmupFramesRef.current += 1;
        root.visible = true;
        root.scale.setScalar(0.001);
        if (materialRef.current) materialRef.current.uniforms.uOpacity.value = 0;
        if (nebulaMatRef.current) nebulaMatRef.current.uniforms.uOpacity.value = 0;
        if (coreInnerMatRef.current) coreInnerMatRef.current.opacity = 0;
        if (coreOuterMatRef.current) coreOuterMatRef.current.opacity = 0;
        if (solSphereMatRef.current) solSphereMatRef.current.opacity = 0;
        if (ring1MatRef.current) ring1MatRef.current.opacity = 0;
        if (ring2MatRef.current) ring2MatRef.current.opacity = 0;
        if (beamMatRef.current) beamMatRef.current.opacity = 0;
        if (ghzBandMatRef.current) ghzBandMatRef.current.opacity = 0;
        if (ghzInnerBorderMatRef.current) ghzInnerBorderMatRef.current.opacity = 0;
        if (ghzOuterBorderMatRef.current) ghzOuterBorderMatRef.current.opacity = 0;
        if (localMagRingMatRef.current) localMagRingMatRef.current.opacity = 0;
        if (sgrHitMatRef.current) sgrHitMatRef.current.opacity = 0;
        if (sgrHaloMatRef.current) sgrHaloMatRef.current.opacity = 0;
        if (s2StarMatRef.current) s2StarMatRef.current.opacity = 0;
        spiralArmLines.forEach((l) => {
          (l.material as THREE.LineBasicMaterial).opacity = 0;
        });
        (s2OrbitLine.material as THREE.LineBasicMaterial).opacity = 0;
        (localSpokeLines.material as THREE.LineBasicMaterial).opacity = 0;
        landmarkCoreMatsRef.current.forEach((m) => {
          if (m) m.opacity = 0;
        });
        landmarkRingMatsRef.current.forEach((m) => {
          if (m) m.opacity = 0;
        });
      } else {
        root.visible = false;
      }
      return;
    }

    warmupFramesRef.current = 2;
    root.visible = true;

    const galaxyAlpha = smoothstep(0.05, 0.85, blend);
    const galaxyScale = 0.78 + 0.22 * smoothstep(0.05, 1.0, blend);
    const beaconAlpha = smoothstep(0.55, 1.0, blend);

    root.scale.setScalar(galaxyScale);

    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value += delta;
      materialRef.current.uniforms.uOpacity.value = galaxyAlpha;
    }
    if (nebulaMatRef.current) {
      nebulaMatRef.current.uniforms.uTime.value += delta;
      nebulaMatRef.current.uniforms.uOpacity.value = galaxyAlpha;
    }
    if (coreInnerMatRef.current) {
      coreInnerMatRef.current.opacity = 0.88 * galaxyAlpha;
    }
    if (coreOuterMatRef.current) {
      coreOuterMatRef.current.opacity = 0.42 * galaxyAlpha;
    }
    if (solSphereMatRef.current) {
      solSphereMatRef.current.opacity = beaconAlpha;
    }
    if (ring1MatRef.current) {
      ring1MatRef.current.opacity = 0.7 * beaconAlpha;
    }
    if (ring2MatRef.current) {
      ring2MatRef.current.opacity = 0.45 * beaconAlpha;
    }
    if (beamMatRef.current) {
      beamMatRef.current.opacity = 0.5 * beaconAlpha;
    }
    if (ghzBandMatRef.current) {
      ghzBandMatRef.current.opacity = 0.08 * beaconAlpha;
    }
    if (ghzInnerBorderMatRef.current) {
      ghzInnerBorderMatRef.current.opacity = 0.28 * beaconAlpha;
    }
    if (ghzOuterBorderMatRef.current) {
      ghzOuterBorderMatRef.current.opacity = 0.28 * beaconAlpha;
    }
    if (localMagRingMatRef.current) {
      localMagRingMatRef.current.opacity = 0.35 * beaconAlpha;
    }
    if (sgrHitMatRef.current) {
      sgrHitMatRef.current.opacity = (activeSelectedId === 'sgr_a_star' ? 0.55 : 0.18) * beaconAlpha;
    }
    if (sgrHaloMatRef.current) {
      sgrHaloMatRef.current.opacity = (activeSelectedId === 'sgr_a_star' ? 0.92 : 0.45) * beaconAlpha;
    }
    if (s2StarMatRef.current) {
      s2StarMatRef.current.opacity = beaconAlpha;
    }

    spiralArmLines.forEach((l) => {
      (l.material as THREE.LineBasicMaterial).opacity = 0.26 * beaconAlpha;
    });
    (s2OrbitLine.material as THREE.LineBasicMaterial).opacity =
      (activeSelectedId === 'sgr_a_star' ? 0.85 : 0.42) * beaconAlpha;
    (localSpokeLines.material as THREE.LineBasicMaterial).opacity = 0.32 * beaconAlpha;

    OTHER_LANDMARKS.forEach((lm, idx) => {
      const isSelected = activeSelectedId === lm.id;
      const coreMat = landmarkCoreMatsRef.current[idx];
      const ringMat = landmarkRingMatsRef.current[idx];
      if (coreMat) coreMat.opacity = (isSelected ? 1.0 : 0.9) * beaconAlpha;
      if (ringMat) ringMat.opacity = (isSelected ? 0.95 : 0.48) * beaconAlpha;
    });

    // Advance S2 star along relativistic precessing Schwarzschild orbit (0 Vector3 allocations)
    s2TimeYearsRef.current += delta * 2.4;
    if (s2StarRef.current) {
      const pt = computeS2OrbitPoint(s2TimeYearsRef.current, s2ScratchRef.current);
      s2StarRef.current.position.set(pt[0], pt[1], pt[2]);
    }

    if (beaconRingsRef.current) {
      beaconRingsRef.current.rotation.z += delta * 0.45;
    }
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 0.02;
    }
  });

  // Solar system position within Milky Way (Orion Spur, ~26,000 light years from core)
  const solPos: [number, number, number] = [
    SOL_SCENE_POSITION[0],
    SOL_SCENE_POSITION[1],
    SOL_SCENE_POSITION[2],
  ];

  return (
    <group ref={rootGroupRef} visible={false}>
      {/* 1. Volumetric Diffuse Interstellar Gas & Dark Dust Lanes Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
        <planeGeometry args={[780, 780]} />
        <shaderMaterial
          ref={nebulaMatRef}
          vertexShader={galaxyNebulaVert}
          fragmentShader={galaxyNebulaFrag}
          uniforms={nebulaUniforms}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* 2. Multi-Population Stars Points Cloud */}
      <points ref={pointsRef} geometry={geometry} raycast={NOOP_RAYCAST}>
        <shaderMaterial
          ref={materialRef}
          vertexShader={galaxyVert}
          fragmentShader={galaxyFrag}
          uniforms={starUniforms}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          transparent
        />
      </points>

      {/* 2b. Galactic Habitable Zone Ring (4..10 kpc) */}
      <group position={[0, 0.22, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
          <ringGeometry
            args={[
              GALACTIC_HABITABLE_ZONE.innerSceneRadius,
              GALACTIC_HABITABLE_ZONE.outerSceneRadius,
              96,
            ]}
          />
          <meshBasicMaterial
            ref={ghzBandMatRef}
            color="#10b981"
            transparent
            depthWrite={false}
            opacity={0}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
          <ringGeometry
            args={[
              GALACTIC_HABITABLE_ZONE.innerSceneRadius - 0.35,
              GALACTIC_HABITABLE_ZONE.innerSceneRadius + 0.35,
              96,
            ]}
          />
          <meshBasicMaterial
            ref={ghzInnerBorderMatRef}
            color="#34d399"
            transparent
            depthWrite={false}
            opacity={0}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
          <ringGeometry
            args={[
              GALACTIC_HABITABLE_ZONE.outerSceneRadius - 0.35,
              GALACTIC_HABITABLE_ZONE.outerSceneRadius + 0.35,
              96,
            ]}
          />
          <meshBasicMaterial
            ref={ghzOuterBorderMatRef}
            color="#34d399"
            transparent
            depthWrite={false}
            opacity={0}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* 2c. 4 Logarithmic Spiral Arm Guides */}
      {spiralArmLines.map((lineObj, idx) => (
        <primitive key={MILKY_WAY_SPIRAL_ARMS[idx].id} object={lineObj} />
      ))}

      {/* 2d. Local Solar-Neighborhood Magnification Connector Spokes */}
      <primitive object={localSpokeLines} />

      {/* 3. Luminous Central Galactic Bulge & Sagittarius A* Core + Precessing S2 Orbit */}
      <group ref={coreRef} position={[0, 0, 0]}>
        {/* Blinding White Core */}
        <mesh raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[14.0, 32, 32]} />
          <meshBasicMaterial
            ref={coreInnerMatRef}
            color="#ffffff"
            transparent
            depthWrite={false}
            opacity={0}
          />
        </mesh>
        {/* Warm Golden Corona */}
        <mesh raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[28.0, 32, 32]} />
          <meshBasicMaterial
            ref={coreOuterMatRef}
            color="#ffe082"
            transparent
            depthWrite={false}
            opacity={0}
            side={THREE.BackSide}
          />
        </mesh>
      </group>

      {/* Sgr A* Landmark Hit Target & S2 Relativistic Precession Orbit */}
      <group position={[0, 0, 0]}>
        <mesh
          name="galaxy-landmark-sgr_a_star"
          onClick={(e) => {
            if (CameraManager.getInstance().galaxyBlend < 0.8) return;
            e.stopPropagation();
            handleSelectLandmark('sgr_a_star');
          }}
          onDoubleClick={(e) => {
            if (CameraManager.getInstance().galaxyBlend < 0.8) return;
            e.stopPropagation();
            handleEnterLandmark('sgr_a_star');
          }}
          onPointerOver={() => {
            if (CameraManager.getInstance().galaxyBlend < 0.8) return;
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <sphereGeometry args={[4.5, 20, 20]} />
          <meshBasicMaterial
            ref={sgrHitMatRef}
            color="#fbbf24"
            transparent
            depthWrite={false}
            opacity={0}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
          <ringGeometry args={[15.5, 16.5, 48]} />
          <meshBasicMaterial
            ref={sgrHaloMatRef}
            color="#fbbf24"
            transparent
            depthWrite={false}
            opacity={0}
            side={THREE.DoubleSide}
          />
        </mesh>
        <primitive object={s2OrbitLine} />
        <mesh ref={s2StarRef} raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[1.15, 14, 14]} />
          <meshBasicMaterial
            ref={s2StarMatRef}
            color="#fef08a"
            transparent
            depthWrite={false}
            opacity={0}
          />
        </mesh>
      </group>

      {/* 4. "YOU ARE HERE / SOL SYSTEM" Holographic Navigation Beacon + Local Magnification Ring */}
      <group position={solPos}>
        {/* Clickable Sun Sphere (3.2-unit pick sphere) */}
        <mesh
          name="galaxy-landmark-sol_system"
          onClick={(e) => {
            if (CameraManager.getInstance().galaxyBlend < 0.8) return;
            e.stopPropagation();
            handleSelectLandmark('sol_system');
            if (!onSelectLandmark && !onEnterLandmark) {
              onEnterSolarSystem?.();
            }
          }}
          onDoubleClick={(e) => {
            if (CameraManager.getInstance().galaxyBlend < 0.8) return;
            e.stopPropagation();
            handleEnterLandmark('sol_system');
          }}
          onPointerOver={() => {
            if (CameraManager.getInstance().galaxyBlend < 0.8) return;
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <sphereGeometry args={[3.2, 24, 24]} />
          <meshBasicMaterial
            ref={solSphereMatRef}
            color="#38bdf8"
            transparent
            depthWrite={false}
            opacity={0}
          />
        </mesh>

        {/* Pulsing Holographic Concentric Rings */}
        <group ref={beaconRingsRef} rotation={[Math.PI / 2, 0, 0]}>
          <mesh raycast={NOOP_RAYCAST}>
            <ringGeometry args={[5.5, 6.5, 32]} />
            <meshBasicMaterial
              ref={ring1MatRef}
              color="#38bdf8"
              transparent
              depthWrite={false}
              opacity={0}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh raycast={NOOP_RAYCAST}>
            <ringGeometry args={[8.0, 8.8, 32]} />
            <meshBasicMaterial
              ref={ring2MatRef}
              color="#0284c7"
              transparent
              depthWrite={false}
              opacity={0}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>

        {/* Local Solar-Neighborhood Magnification Ring (>= 6.5 units clear of Sol 3.2 pick sphere) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
          <ringGeometry
            args={[
              LOCAL_NEIGHBORHOOD_RING_RADIUS - 0.25,
              LOCAL_NEIGHBORHOOD_RING_RADIUS + 0.25,
              64,
            ]}
          />
          <meshBasicMaterial
            ref={localMagRingMatRef}
            color="#22d3ee"
            transparent
            depthWrite={false}
            opacity={0}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Vertical Holographic Light Beacon */}
        <mesh position={[0, 18, 0]} raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[0.3, 0.3, 36, 16]} />
          <meshBasicMaterial
            ref={beamMatRef}
            color="#38bdf8"
            transparent
            depthWrite={false}
            opacity={0}
          />
        </mesh>
      </group>

      {/* 5. Remaining 12 Real-Coordinate Milky Way Landmarks */}
      {OTHER_LANDMARKS.map((lm, idx) => {
        const isSelected = activeSelectedId === lm.id;
        return (
          <group
            key={lm.id}
            position={[lm.scenePosition[0], lm.scenePosition[1], lm.scenePosition[2]]}
          >
            {/* Clickable Landmark Hit Sphere guarded by galaxyBlend < 0.8 */}
            <mesh
              name={`galaxy-landmark-${lm.id}`}
              onClick={(e) => {
                if (CameraManager.getInstance().galaxyBlend < 0.8) return;
                e.stopPropagation();
                handleSelectLandmark(lm.id);
              }}
              onDoubleClick={(e) => {
                if (CameraManager.getInstance().galaxyBlend < 0.8) return;
                e.stopPropagation();
                handleEnterLandmark(lm.id);
              }}
              onPointerOver={() => {
                if (CameraManager.getInstance().galaxyBlend < 0.8) return;
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={() => {
                document.body.style.cursor = 'auto';
              }}
            >
              <sphereGeometry args={[2.2, 16, 16]} />
              <meshBasicMaterial
                ref={(el) => {
                  landmarkCoreMatsRef.current[idx] = el;
                }}
                color={lm.colorHex}
                transparent
                depthWrite={false}
                opacity={0}
              />
            </mesh>

            {/* Decorative Selection / Category Halo Ring */}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              scale={isSelected ? 1.45 : 1.0}
              raycast={NOOP_RAYCAST}
            >
              <ringGeometry args={[2.7, 3.25, 32]} />
              <meshBasicMaterial
                ref={(el) => {
                  landmarkRingMatsRef.current[idx] = el;
                }}
                color={lm.colorHex}
                transparent
                depthWrite={false}
                opacity={0}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
