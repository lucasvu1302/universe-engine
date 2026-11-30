import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import {
  EXOPLANET_SYSTEMS,
  J1407_RING_BANDS,
  type ExoplanetSystemId,
} from '@/data/exoplanetSystemsCatalog';
import { AssetManager } from '@/engine/assets/AssetManager';
import { useAppStore } from '@/stores/useAppStore';

const STARFIELD_COUNT = 1600;
const J1407_RING_COUNT = 37;
const IRON_RAIN_COUNT = 48;

const STAR_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const STAR_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3 uStarColor;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 p = normalize(vLocalPos);
    float gran =
      0.5 +
      0.28 * sin(p.x * 11.0 + uTime * 1.1) * cos(p.y * 9.5 - uTime * 0.8) +
      0.22 * sin(p.z * 14.0 + uTime * 1.4);
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float limb = pow(ndv, 0.42);
    float rim = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.4);
    vec3 col = uStarColor * (0.65 + 0.5 * gran) * (0.45 + 0.72 * limb);
    col += mix(uStarColor, vec3(1.0), 0.45) * rim * 0.75;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const WASP76_VERT = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WASP76_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(-vWorldPos + vec3(0.0001));
    float ndl = dot(N, L);

    // Dayside ~2400K incandescent iron vapor -> evening terminator orange-crimson -> nightside dark cooling iron
    float dayMask = smoothstep(-0.18, 0.45, ndl);
    float terminatorMask = exp(-pow((ndl + 0.02) * 3.8, 2.0));

    float windBand = 0.5 + 0.5 * sin(vLocalPos.y * 9.0 + sin(vLocalPos.x * 4.0 + uTime * 1.8) * 1.4);
    float rainStreak = 0.5 + 0.5 * sin(vLocalPos.x * 22.0 + vLocalPos.z * 18.0 - uTime * 3.6);

    vec3 dayColor = mix(vec3(1.0, 0.56, 0.14), vec3(1.0, 0.94, 0.78), clamp(ndl, 0.0, 1.0));
    vec3 nightColor = mix(vec3(0.05, 0.04, 0.11), vec3(0.28, 0.08, 0.06), windBand * 0.55);
    vec3 ironRainGlow = vec3(1.0, 0.34, 0.08) * terminatorMask * (0.45 + 0.55 * rainStreak);

    vec3 col = mix(nightColor, dayColor, dayMask) + ironRainGlow;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const HZ_RING_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HZ_RING_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float band = smoothstep(0.68, 0.78, r) * (1.0 - smoothstep(0.9, 0.99, r));
    float alpha = band * 0.2;
    if (alpha < 0.005) discard;
    gl_FragColor = vec4(0.08, 0.82, 0.55, alpha);
  }
`;

export interface ExoplanetSystemsSceneProps {
  systemId?: ExoplanetSystemId;
}

export const ExoplanetSystemsScene: React.FC<ExoplanetSystemsSceneProps> = ({
  systemId = 'alpha_centauri',
}) => {
  const activeSystemId: ExoplanetSystemId = EXOPLANET_SYSTEMS[systemId]
    ? systemId
    : 'alpha_centauri';

  // Alpha Centauri refs
  const alphaGroupRef = useRef<THREE.Group>(null);
  const alphaARef = useRef<THREE.Mesh>(null);
  const alphaBRef = useRef<THREE.Mesh>(null);
  const proximaRef = useRef<THREE.Group>(null);
  const proximaPlanetsRef = useRef<(THREE.Mesh | null)[]>([]);

  // J1407b refs
  const j1407PlanetGroupRef = useRef<THREE.Group>(null);
  const j1407RingsInstancedRef = useRef<THREE.InstancedMesh>(null);
  const j1407MoonRef = useRef<THREE.Mesh>(null);

  // WASP-76 refs
  const waspPlanetGroupRef = useRef<THREE.Group>(null);
  const waspPlanetMeshRef = useRef<THREE.Mesh>(null);
  const ironRainRef = useRef<THREE.InstancedMesh>(null);

  // Kepler-186 refs
  const keplerPlanetsRef = useRef<(THREE.Mesh | null)[]>([]);

  // PSR B1257+12 refs
  const pulsarSpinRef = useRef<THREE.Group>(null);
  const pulsarPlanetsRef = useRef<(THREE.Mesh | null)[]>([]);

  // Zero-alloc scratch objects (INV3)
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const scratchColor = useMemo(() => new THREE.Color(), []);

  const gpu = useMemo(() => {
    const softMap = AssetManager.getInstance().getSoftParticleMap();

    // Shared starfield
    const starPos = new Float32Array(STARFIELD_COUNT * 3);
    const starCol = new Float32Array(STARFIELD_COUNT * 3);
    const c = new THREE.Color();
    for (let i = 0; i < STARFIELD_COUNT; i++) {
      const a = ((i * 7919) % 10000) / 10000 * Math.PI * 2;
      const b = Math.acos(2 * (((i * 3571) % 10000) / 10000) - 1);
      const r = 36 + ((i * 191) % 45);
      starPos[i * 3] = r * Math.sin(b) * Math.cos(a);
      starPos[i * 3 + 1] = r * Math.cos(b);
      starPos[i * 3 + 2] = r * Math.sin(b) * Math.sin(a);
      c.setHSL(i % 4 === 0 ? 0.58 : 0.11, 0.35, 0.8);
      starCol[i * 3] = c.r;
      starCol[i * 3 + 1] = c.g;
      starCol[i * 3 + 2] = c.b;
    }
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starsGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starsMat = new THREE.PointsMaterial({
      size: 0.45,
      map: softMap,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Shared geometries
    const unitSphereGeo = new THREE.SphereGeometry(1, 40, 28);
    const orbitTorusGeo = new THREE.TorusGeometry(1, 0.012, 8, 96);
    const hzPlaneGeo = new THREE.PlaneGeometry(2, 2);

    const hzMat = new THREE.ShaderMaterial({
      vertexShader: HZ_RING_VERT,
      fragmentShader: HZ_RING_FRAG,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const orbitLineMat = new THREE.MeshBasicMaterial({
      color: '#64748b',
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });

    const orbitHzLineMat = new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });

    // Star plasma shaders
    const starAlphaAMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: { uTime: { value: 0 }, uStarColor: { value: new THREE.Color('#fef08a') } },
    });
    const starAlphaBMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: { uTime: { value: 0 }, uStarColor: { value: new THREE.Color('#fb923c') } },
    });
    const starRedDwarfMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: { uTime: { value: 0 }, uStarColor: { value: new THREE.Color('#ef4444') } },
    });
    const starF7Mat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: { uTime: { value: 0 }, uStarColor: { value: new THREE.Color('#fef9c3') } },
    });
    const pulsarCoreMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: { uTime: { value: 0 }, uStarColor: { value: new THREE.Color('#38bdf8') } },
    });

    // J1407b 37 concentric rings instanced unit torus + planet material
    const j1407RingBandGeo = new THREE.RingGeometry(0.96, 1.0, 72);
    const j1407RingBandMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const j1407PlanetMat = new THREE.MeshStandardMaterial({
      color: '#d97706',
      roughness: 0.55,
      metalness: 0.1,
    });
    const j1407MoonMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      roughness: 0.4,
      metalness: 0.1,
    });

    // WASP-76b tidally locked molten-iron shader + iron rain streaks instanced mesh
    const wasp76Mat = new THREE.ShaderMaterial({
      vertexShader: WASP76_VERT,
      fragmentShader: WASP76_FRAG,
      uniforms: { uTime: { value: 0 } },
    });
    const ironRainGeo = new THREE.CylinderGeometry(0.015, 0.005, 0.24, 6);
    const ironRainMat = new THREE.MeshBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Pulsar bipolar cones
    const pulsarConeGeo = new THREE.ConeGeometry(1.1, 10.5, 24, 1, true);
    const pulsarConeMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Shared planetary materials keyed by planet id across systems
    const planetMatMap = new Map<string, THREE.MeshStandardMaterial>();
    for (const sys of Object.values(EXOPLANET_SYSTEMS)) {
      for (const p of sys.planets) {
        planetMatMap.set(
          p.id,
          new THREE.MeshStandardMaterial({
            color: p.colorHex,
            roughness: p.inHabitableZone ? 0.42 : 0.65,
            metalness: 0.08,
          })
        );
      }
    }

    return {
      starsGeo,
      starsMat,
      unitSphereGeo,
      orbitTorusGeo,
      hzPlaneGeo,
      hzMat,
      orbitLineMat,
      orbitHzLineMat,
      starAlphaAMat,
      starAlphaBMat,
      starRedDwarfMat,
      starF7Mat,
      pulsarCoreMat,
      j1407RingBandGeo,
      j1407RingBandMat,
      j1407PlanetMat,
      j1407MoonMat,
      wasp76Mat,
      ironRainGeo,
      ironRainMat,
      pulsarConeGeo,
      pulsarConeMat,
      planetMatMap,
    };
  }, []);

  // Populate J1407b 37 concentric rings once when mounted / switched
  useEffect(() => {
    const inst = j1407RingsInstancedRef.current;
    if (!inst || typeof inst.setMatrixAt !== 'function') return;

    const rMinVisual = 0.85;
    const rMaxVisual = 5.4;
    for (let i = 0; i < J1407_RING_COUNT; i++) {
      const band = J1407_RING_BANDS[i];
      const normR = (band.innerRadiusAu - 0.04) / (0.6 - 0.04);
      const radius = rMinVisual + normR * (rMaxVisual - rMinVisual);

      // Prominent 0.4 AU exomoon clearing gap shrinks thickness visually
      const gapScale = band.opticalDepth < 0.08 ? 0.02 : 1.0;
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.scale.set(radius * gapScale, radius * gapScale, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      // Color gradient: hot inner amber-gold dust to cool outer slate-amber dust, scaled by optical depth
      const brightness = 0.35 + band.opticalDepth * 0.65;
      scratchColor.setRGB(
        0.95 * brightness,
        (0.62 - normR * 0.2) * brightness,
        (0.28 + normR * 0.18) * brightness
      );
      inst.setColorAt(i, scratchColor);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }, [dummy, scratchColor, activeSystemId]);

  // Dispose all component-owned GPU resources on unmount
  useEffect(() => {
    return () => {
      gpu.starsGeo.dispose();
      gpu.starsMat.dispose();
      gpu.unitSphereGeo.dispose();
      gpu.orbitTorusGeo.dispose();
      gpu.hzPlaneGeo.dispose();
      gpu.hzMat.dispose();
      gpu.orbitLineMat.dispose();
      gpu.orbitHzLineMat.dispose();
      gpu.starAlphaAMat.dispose();
      gpu.starAlphaBMat.dispose();
      gpu.starRedDwarfMat.dispose();
      gpu.starF7Mat.dispose();
      gpu.pulsarCoreMat.dispose();
      gpu.j1407RingBandGeo.dispose();
      gpu.j1407RingBandMat.dispose();
      gpu.j1407PlanetMat.dispose();
      gpu.j1407MoonMat.dispose();
      gpu.wasp76Mat.dispose();
      gpu.ironRainGeo.dispose();
      gpu.ironRainMat.dispose();
      gpu.pulsarConeGeo.dispose();
      gpu.pulsarConeMat.dispose();
      gpu.planetMatMap.forEach((mat) => mat.dispose());
    };
  }, [gpu]);

  useFrame((state) => {
    const storeState = useAppStore.getState();
    if (storeState?.isTabHidden) return;
    const t = storeState?.reducedMotion ? 0 : state.clock.elapsedTime;

    gpu.starAlphaAMat.uniforms.uTime.value = t;
    gpu.starAlphaBMat.uniforms.uTime.value = t + 1.7;
    gpu.starRedDwarfMat.uniforms.uTime.value = t + 0.9;
    gpu.starF7Mat.uniforms.uTime.value = t + 2.3;
    gpu.pulsarCoreMat.uniforms.uTime.value = t * 4.0;
    gpu.wasp76Mat.uniforms.uTime.value = t;

    if (activeSystemId === 'alpha_centauri') {
      const binAngle = t * 0.35;
      if (alphaARef.current?.position) {
        alphaARef.current.position.set(Math.cos(binAngle) * 2.1, 0, Math.sin(binAngle) * 2.1);
      }
      if (alphaBRef.current?.position) {
        alphaBRef.current.position.set(
          Math.cos(binAngle + Math.PI) * 2.5,
          0,
          Math.sin(binAngle + Math.PI) * 2.5
        );
      }
      if (proximaRef.current?.position) {
        const proxOrbAngle = t * 0.08 + 0.7;
        proximaRef.current.position.set(
          Math.cos(proxOrbAngle) * 11.2,
          0.35,
          Math.sin(proxOrbAngle) * 11.2
        );
      }
      const planets = EXOPLANET_SYSTEMS.alpha_centauri.planets;
      for (let i = 0; i < planets.length; i++) {
        const p = planets[i];
        const mesh = proximaPlanetsRef.current[i];
        if (!mesh?.position) continue;
        const omega = (2 * Math.PI) / Math.max(2, p.orbitalPeriodDays * 0.45);
        const ang = t * omega + p.phaseOffsetRad;
        mesh.position.set(
          Math.cos(ang) * p.visualOrbitRadius,
          0,
          Math.sin(ang) * p.visualOrbitRadius
        );
      }
    } else if (activeSystemId === 'j1407_system') {
      if (j1407PlanetGroupRef.current?.position) {
        const orbAng = t * 0.16;
        j1407PlanetGroupRef.current.position.set(
          Math.cos(orbAng) * 7.6,
          0,
          Math.sin(orbAng) * 7.6
        );
      }
      if (j1407MoonRef.current?.position) {
        // Exomoon orbits inside the 0.4 AU clearing gap (~3.75 visual units)
        const moonAng = t * 1.15;
        j1407MoonRef.current.position.set(Math.cos(moonAng) * 3.78, 0, Math.sin(moonAng) * 3.78);
      }
    } else if (activeSystemId === 'wasp_76') {
      const p = EXOPLANET_SYSTEMS.wasp_76.planets[0];
      const ang = t * 0.82 + p.phaseOffsetRad;
      if (waspPlanetGroupRef.current?.position && waspPlanetGroupRef.current?.rotation) {
        waspPlanetGroupRef.current.position.set(
          Math.cos(ang) * p.visualOrbitRadius,
          0,
          Math.sin(ang) * p.visualOrbitRadius
        );
        // Tidally locked: always keep dayside hemisphere facing the host star at origin
        waspPlanetGroupRef.current.rotation.y = -ang;
      }
      const rain = ironRainRef.current;
      if (rain && typeof rain.setMatrixAt === 'function') {
        for (let i = 0; i < IRON_RAIN_COUNT; i++) {
          const seedLon = ((i * 73) % 100) / 100;
          const seedLat = ((i * 37) % 100) / 100;
          // Concentrate molten iron rain streaks on the evening/night hemisphere
          const lon = Math.PI * 0.55 + seedLon * Math.PI * 0.9;
          const lat = (seedLat - 0.5) * 1.3;
          const fall = (t * 1.6 + seedLon * 3.0) % 1;
          const r = 1.02 + (1 - fall) * 0.24;
          dummy.position.set(
            Math.cos(lat) * Math.cos(lon) * r,
            Math.sin(lat) * r - fall * 0.18,
            Math.cos(lat) * Math.sin(lon) * r
          );
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(0.85);
          dummy.updateMatrix();
          rain.setMatrixAt(i, dummy.matrix);
        }
        rain.instanceMatrix.needsUpdate = true;
      }
    } else if (activeSystemId === 'kepler_186') {
      const planets = EXOPLANET_SYSTEMS.kepler_186.planets;
      for (let i = 0; i < planets.length; i++) {
        const p = planets[i];
        const mesh = keplerPlanetsRef.current[i];
        if (!mesh?.position) continue;
        const omega = 1.4 / Math.pow(Math.max(1, p.orbitalPeriodDays / 4), 0.6);
        const ang = t * omega + p.phaseOffsetRad;
        mesh.position.set(
          Math.cos(ang) * p.visualOrbitRadius,
          0,
          Math.sin(ang) * p.visualOrbitRadius
        );
      }
    } else if (activeSystemId === 'psr_b1257') {
      if (pulsarSpinRef.current?.rotation) {
        // High-speed visual rotation representing 6.22 ms millisecond pulsar
        pulsarSpinRef.current.rotation.y = t * 18.0;
      }
      const planets = EXOPLANET_SYSTEMS.psr_b1257.planets;
      for (let i = 0; i < planets.length; i++) {
        const p = planets[i];
        const mesh = pulsarPlanetsRef.current[i];
        if (!mesh?.position) continue;
        const omega = 1.15 / Math.pow(Math.max(1, p.orbitalPeriodDays / 25), 0.7);
        const ang = t * omega + p.phaseOffsetRad;
        mesh.position.set(
          Math.cos(ang) * p.visualOrbitRadius,
          0,
          Math.sin(ang) * p.visualOrbitRadius
        );
      }
    }
  });

  return (
    <group name="exoplanet-systems-atlas-root">
      <ambientLight intensity={0.48} />
      <directionalLight position={[12, 16, 10]} intensity={1.1} />

      <points geometry={gpu.starsGeo} material={gpu.starsMat} raycast={NOOP_RAYCAST} />

      {/* 1. Alpha Centauri Binary A/B + Proxima Centauri */}
      <group ref={alphaGroupRef} visible={activeSystemId === 'alpha_centauri'}>
        <mesh
          ref={alphaARef}
          geometry={gpu.unitSphereGeo}
          material={gpu.starAlphaAMat}
          scale={1.45}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          ref={alphaBRef}
          geometry={gpu.unitSphereGeo}
          material={gpu.starAlphaBMat}
          scale={1.12}
          raycast={NOOP_RAYCAST}
        />
        <group ref={proximaRef} position={[11.2, 0.35, 0]}>
          <mesh
            geometry={gpu.unitSphereGeo}
            material={gpu.starRedDwarfMat}
            scale={0.72}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            geometry={gpu.hzPlaneGeo}
            material={gpu.hzMat}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={4.2}
            raycast={NOOP_RAYCAST}
          />
          {EXOPLANET_SYSTEMS.alpha_centauri.planets.map((p, idx) => (
            <React.Fragment key={p.id}>
              <mesh
                geometry={gpu.orbitTorusGeo}
                material={p.inHabitableZone ? gpu.orbitHzLineMat : gpu.orbitLineMat}
                rotation={[Math.PI / 2, 0, 0]}
                scale={p.visualOrbitRadius}
                raycast={NOOP_RAYCAST}
              />
              <mesh
                ref={(el) => {
                  proximaPlanetsRef.current[idx] = el;
                }}
                geometry={gpu.unitSphereGeo}
                material={gpu.planetMatMap.get(p.id)}
                scale={p.visualRadius}
                raycast={NOOP_RAYCAST}
              />
            </React.Fragment>
          ))}
        </group>
      </group>

      {/* 2. J1407b Super-Ring System (37 concentric rings + 0.4 AU moon clearing gap) */}
      <group visible={activeSystemId === 'j1407_system'}>
        <mesh
          geometry={gpu.unitSphereGeo}
          material={gpu.starAlphaBMat}
          scale={1.45}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          geometry={gpu.orbitTorusGeo}
          material={gpu.orbitLineMat}
          rotation={[Math.PI / 2, 0, 0]}
          scale={7.6}
          raycast={NOOP_RAYCAST}
        />
        <group ref={j1407PlanetGroupRef} position={[7.6, 0, 0]} rotation={[0.42, 0.18, 0.22]}>
          <mesh
            geometry={gpu.unitSphereGeo}
            material={gpu.j1407PlanetMat}
            scale={0.58}
            raycast={NOOP_RAYCAST}
          />
          <instancedMesh
            ref={j1407RingsInstancedRef}
            args={[gpu.j1407RingBandGeo, gpu.j1407RingBandMat, J1407_RING_COUNT]}
            frustumCulled={false}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            ref={j1407MoonRef}
            geometry={gpu.unitSphereGeo}
            material={gpu.j1407MoonMat}
            scale={0.14}
            raycast={NOOP_RAYCAST}
          />
        </group>
      </group>

      {/* 3. WASP-76b Tidally Locked Molten Iron Rain Ultra-Hot Jupiter */}
      <group visible={activeSystemId === 'wasp_76'}>
        <mesh
          geometry={gpu.unitSphereGeo}
          material={gpu.starF7Mat}
          scale={1.72}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          geometry={gpu.orbitTorusGeo}
          material={gpu.orbitLineMat}
          rotation={[Math.PI / 2, 0, 0]}
          scale={5.5}
          raycast={NOOP_RAYCAST}
        />
        <group ref={waspPlanetGroupRef} position={[5.5, 0, 0]}>
          <mesh
            ref={waspPlanetMeshRef}
            geometry={gpu.unitSphereGeo}
            material={gpu.wasp76Mat}
            scale={0.95}
            raycast={NOOP_RAYCAST}
          />
          <instancedMesh
            ref={ironRainRef}
            args={[gpu.ironRainGeo, gpu.ironRainMat, IRON_RAIN_COUNT]}
            frustumCulled={false}
            raycast={NOOP_RAYCAST}
          />
        </group>
      </group>

      {/* 4. Kepler-186 M1V Red Dwarf + 5 Rocky Planets + Habitable Zone */}
      <group visible={activeSystemId === 'kepler_186'}>
        <mesh
          geometry={gpu.unitSphereGeo}
          material={gpu.starRedDwarfMat}
          scale={1.08}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          geometry={gpu.hzPlaneGeo}
          material={gpu.hzMat}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={9.8}
          raycast={NOOP_RAYCAST}
        />
        {EXOPLANET_SYSTEMS.kepler_186.planets.map((p, idx) => (
          <React.Fragment key={p.id}>
            <mesh
              geometry={gpu.orbitTorusGeo}
              material={p.inHabitableZone ? gpu.orbitHzLineMat : gpu.orbitLineMat}
              rotation={[Math.PI / 2, 0, 0]}
              scale={p.visualOrbitRadius}
              raycast={NOOP_RAYCAST}
            />
            <mesh
              ref={(el) => {
                keplerPlanetsRef.current[idx] = el;
              }}
              geometry={gpu.unitSphereGeo}
              material={gpu.planetMatMap.get(p.id)}
              scale={p.visualRadius}
              raycast={NOOP_RAYCAST}
            />
          </React.Fragment>
        ))}
      </group>

      {/* 5. PSR B1257+12 Millisecond Pulsar (6.22 ms spin, bipolar cones) + 3 Pulsar Planets */}
      <group visible={activeSystemId === 'psr_b1257'}>
        <group ref={pulsarSpinRef}>
          <mesh
            geometry={gpu.unitSphereGeo}
            material={gpu.pulsarCoreMat}
            scale={0.48}
            raycast={NOOP_RAYCAST}
          />
          <group rotation={[0, 0, 0.48]}>
            <mesh
              geometry={gpu.pulsarConeGeo}
              material={gpu.pulsarConeMat}
              position={[0, 5.2, 0]}
              rotation={[Math.PI, 0, 0]}
              raycast={NOOP_RAYCAST}
            />
            <mesh
              geometry={gpu.pulsarConeGeo}
              material={gpu.pulsarConeMat}
              position={[0, -5.2, 0]}
              raycast={NOOP_RAYCAST}
            />
          </group>
        </group>
        {EXOPLANET_SYSTEMS.psr_b1257.planets.map((p, idx) => (
          <React.Fragment key={p.id}>
            <mesh
              geometry={gpu.orbitTorusGeo}
              material={gpu.orbitLineMat}
              rotation={[Math.PI / 2, 0, 0]}
              scale={p.visualOrbitRadius}
              raycast={NOOP_RAYCAST}
            />
            <mesh
              ref={(el) => {
                pulsarPlanetsRef.current[idx] = el;
              }}
              geometry={gpu.unitSphereGeo}
              material={gpu.planetMatMap.get(p.id)}
              scale={p.visualRadius}
              raycast={NOOP_RAYCAST}
            />
          </React.Fragment>
        ))}
      </group>
    </group>
  );
};

export default ExoplanetSystemsScene;
