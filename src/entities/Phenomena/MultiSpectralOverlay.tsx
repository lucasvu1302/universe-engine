import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { CameraManager } from '@/engine/camera/CameraManager';
import { SPECTRAL_BANDS, type SpectralBand } from '@/simulation/cosmic/SpectralBandsPhysics';
import { useAppStore } from '@/stores/useAppStore';

const _bodyPos = new THREE.Vector3();

const COMPARE_SCREEN_VERT = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const COMPARE_SCREEN_FRAG = /* glsl */ `
  uniform vec2 uViewport;
  uniform int uCompareMode;
  uniform float uSplitRatio;
  uniform vec2 uLoupeNorm;
  uniform float uLoupeRadius;
  uniform vec3 uPrimaryColor;
  uniform float uPrimaryOpacity;
  uniform vec3 uSecondaryColor;
  uniform float uSecondaryOpacity;

  void main() {
    vec2 uv = vec2(gl_FragCoord.x / max(1.0, uViewport.x), 1.0 - gl_FragCoord.y / max(1.0, uViewport.y));
    float aspect = uViewport.x / max(1.0, uViewport.y);

    vec3 outColor = uPrimaryColor;
    float outAlpha = uPrimaryOpacity;

    if (uCompareMode == 1) {
      if (uv.x >= uSplitRatio) {
        outColor = uSecondaryColor;
        outAlpha = uSecondaryOpacity;
      }
      if (abs(uv.x - uSplitRatio) < 0.0022) {
        outColor = vec3(0.45, 0.92, 1.0);
        outAlpha = max(outAlpha, 0.72);
      }
    } else if (uCompareMode == 2) {
      vec2 delta = (uv - uLoupeNorm) * vec2(aspect, 1.0);
      float dist = length(delta);
      if (dist <= uLoupeRadius) {
        outColor = uSecondaryColor;
        outAlpha = uSecondaryOpacity;
      }
      if (abs(dist - uLoupeRadius) < 0.0035) {
        outColor = vec3(0.98, 0.78, 0.25);
        outAlpha = max(outAlpha, 0.85);
      }
    }

    gl_FragColor = vec4(outColor, outAlpha);
  }
`;

const AURA_VERT = /* glsl */ `
  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalDir = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const AURA_FRAG = /* glsl */ `
  uniform vec2 uViewport;
  uniform int uCompareMode;
  uniform float uSplitRatio;
  uniform vec2 uLoupeNorm;
  uniform float uLoupeRadius;
  uniform vec3 uPrimaryColor;
  uniform float uPrimaryStrength;
  uniform vec3 uSecondaryColor;
  uniform float uSecondaryStrength;
  varying vec3 vNormalDir;
  varying vec3 vViewDir;

  void main() {
    vec2 uv = vec2(gl_FragCoord.x / max(1.0, uViewport.x), 1.0 - gl_FragCoord.y / max(1.0, uViewport.y));
    float aspect = uViewport.x / max(1.0, uViewport.y);
    bool useSecondary = false;
    if (uCompareMode == 1) {
      useSecondary = uv.x >= uSplitRatio;
    } else if (uCompareMode == 2) {
      useSecondary = length((uv - uLoupeNorm) * vec2(aspect, 1.0)) <= uLoupeRadius;
    }

    vec3 bandColor = useSecondary ? uSecondaryColor : uPrimaryColor;
    float bandStrength = useSecondary ? uSecondaryStrength : uPrimaryStrength;
    float fresnel = pow(1.0 - abs(dot(normalize(vNormalDir), normalize(vViewDir))), 2.1);
    float alpha = clamp(fresnel * bandStrength * 0.78, 0.0, 0.85);
    gl_FragColor = vec4(bandColor * (0.9 + 0.7 * fresnel), alpha);
  }
`;

const HIGHLIGHT_BODIES = ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'io'] as const;

function bandMeta(bandId: SpectralBand) {
  return SPECTRAL_BANDS.find((b) => b.id === bandId) ?? SPECTRAL_BANDS[0];
}

export const MultiSpectralOverlay: React.FC = () => {
  const spectralBand = useAppStore((s) => s.spectralBand);
  const secondaryBand = useAppStore((s) => s.secondarySpectralBand);
  const compareMode = useAppStore((s) => s.spectralCompareMode);
  const splitRatio = useAppStore((s) => s.spectralSplitRatio);
  const loupeNorm = useAppStore((s) => s.spectralLoupeNorm);

  const { size, gl } = useThree();
  const auraRefs = useRef<Record<string, THREE.Mesh | null>>({});

  const gpu = useMemo(() => {
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const quadMat = new THREE.ShaderMaterial({
      uniforms: {
        uViewport: { value: new THREE.Vector2(1280, 720) },
        uCompareMode: { value: 0 },
        uSplitRatio: { value: 0.5 },
        uLoupeNorm: { value: new THREE.Vector2(0.5, 0.5) },
        uLoupeRadius: { value: 0.145 },
        uPrimaryColor: { value: new THREE.Color('#e2e8f0') },
        uPrimaryOpacity: { value: 0.0 },
        uSecondaryColor: { value: new THREE.Color('#22d3ee') },
        uSecondaryOpacity: { value: 0.3 },
      },
      vertexShader: COMPARE_SCREEN_VERT,
      fragmentShader: COMPARE_SCREEN_FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    const auraGeo = new THREE.SphereGeometry(1, 24, 18);
    const auraMat = new THREE.ShaderMaterial({
      uniforms: {
        uViewport: { value: new THREE.Vector2(1280, 720) },
        uCompareMode: { value: 0 },
        uSplitRatio: { value: 0.5 },
        uLoupeNorm: { value: new THREE.Vector2(0.5, 0.5) },
        uLoupeRadius: { value: 0.145 },
        uPrimaryColor: { value: new THREE.Color('#e2e8f0') },
        uPrimaryStrength: { value: 0.2 },
        uSecondaryColor: { value: new THREE.Color('#22d3ee') },
        uSecondaryStrength: { value: 0.9 },
      },
      vertexShader: AURA_VERT,
      fragmentShader: AURA_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { quadGeo, quadMat, auraGeo, auraMat };
  }, []);

  useEffect(() => {
    return () => {
      gpu.quadGeo.dispose();
      gpu.quadMat.dispose();
      gpu.auraGeo.dispose();
      gpu.auraMat.dispose();
    };
  }, [gpu]);

  useFrame(() => {
    const dpr = gl.getPixelRatio();
    const wPx = Math.max(1, size.width * dpr);
    const hPx = Math.max(1, size.height * dpr);
    const modeInt = compareMode === 'split' ? 1 : compareMode === 'loupe' ? 2 : 0;

    const pMeta = bandMeta(spectralBand);
    const sMeta = bandMeta(secondaryBand);

    gpu.quadMat.uniforms.uViewport.value.set(wPx, hPx);
    gpu.quadMat.uniforms.uCompareMode.value = modeInt;
    gpu.quadMat.uniforms.uSplitRatio.value = splitRatio;
    gpu.quadMat.uniforms.uLoupeNorm.value.set(loupeNorm[0], loupeNorm[1]);
    gpu.quadMat.uniforms.uPrimaryColor.value.set(pMeta.tintHex);
    gpu.quadMat.uniforms.uPrimaryOpacity.value = pMeta.overlayOpacity * 0.48;
    gpu.quadMat.uniforms.uSecondaryColor.value.set(sMeta.tintHex);
    gpu.quadMat.uniforms.uSecondaryOpacity.value = sMeta.overlayOpacity * 0.56;

    gpu.auraMat.uniforms.uViewport.value.set(wPx, hPx);
    gpu.auraMat.uniforms.uCompareMode.value = modeInt;
    gpu.auraMat.uniforms.uSplitRatio.value = splitRatio;
    gpu.auraMat.uniforms.uLoupeNorm.value.set(loupeNorm[0], loupeNorm[1]);
    gpu.auraMat.uniforms.uPrimaryColor.value.set(pMeta.tintHex);
    gpu.auraMat.uniforms.uPrimaryStrength.value = spectralBand === 'visible' ? 0.14 : 0.92;
    gpu.auraMat.uniforms.uSecondaryColor.value.set(sMeta.tintHex);
    gpu.auraMat.uniforms.uSecondaryStrength.value = secondaryBand === 'visible' ? 0.14 : 1.0;

    const cam = CameraManager.getInstance();
    for (const id of HIGHLIGHT_BODIES) {
      const mesh = auraRefs.current[id];
      const body = CELESTIAL_BODIES[id];
      if (!mesh || !body) continue;
      cam.getLiveBodyPosition(id, _bodyPos);
      mesh.position.copy(_bodyPos);
      mesh.scale.setScalar((body.visualRadius || 1) * 1.32);
    }
  });

  return (
    <group name="multi-spectral-overlay">
      <mesh
        geometry={gpu.quadGeo}
        material={gpu.quadMat}
        raycast={NOOP_RAYCAST}
        frustumCulled={false}
        renderOrder={25}
      />
      {HIGHLIGHT_BODIES.map((id) => (
        <mesh
          key={id}
          ref={(el) => {
            auraRefs.current[id] = el;
          }}
          geometry={gpu.auraGeo}
          material={gpu.auraMat}
          raycast={NOOP_RAYCAST}
        />
      ))}
    </group>
  );
};
