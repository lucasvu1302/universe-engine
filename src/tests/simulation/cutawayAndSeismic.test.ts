import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, cleanup } from '@testing-library/react';
import { readSrc } from '@/tests/helpers/repoPaths';

const capturedFrameCallbacks: Array<(state: { clock: { elapsedTime: number } }, delta: number) => void> = [];
const createdSpheres: Array<{ radius: number; widthSegments?: number; heightSegments?: number }> = [];
const createdTubes: Array<{ radius?: number; tubularSegments?: number }> = [];
const createdPoints: Array<import('three').Points> = [];

vi.mock('@react-three/fiber', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@react-three/fiber')>();
  return {
    ...actual,
    useFrame: (cb: (state: { clock: { elapsedTime: number } }, delta: number) => void) => {
      capturedFrameCallbacks.push(cb);
    },
  };
});

vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  class TrackedSphereGeometry extends actual.SphereGeometry {
    constructor(
      radius = 1,
      widthSegments?: number,
      heightSegments?: number,
      phiStart?: number,
      phiLength?: number,
      thetaStart?: number,
      thetaLength?: number
    ) {
      super(radius, widthSegments, heightSegments, phiStart, phiLength, thetaStart, thetaLength);
      createdSpheres.push({ radius, widthSegments, heightSegments });
    }
  }
  class TrackedTubeGeometry extends actual.TubeGeometry {
    constructor(
      pathArg?: import('three').Curve<import('three').Vector3>,
      tubularSegments?: number,
      radius?: number,
      radialSegments?: number,
      closed?: boolean
    ) {
      super(pathArg, tubularSegments, radius, radialSegments, closed);
      createdTubes.push({ radius, tubularSegments });
    }
  }
  class TrackedPoints extends actual.Points {
    constructor(
      geometry?: import('three').BufferGeometry,
      material?: import('three').Material | import('three').Material[]
    ) {
      super(geometry, material);
      createdPoints.push(this);
    }
  }
  return {
    ...actual,
    SphereGeometry: TrackedSphereGeometry,
    TubeGeometry: TrackedTubeGeometry,
    Points: TrackedPoints,
  };
});

import * as THREE from 'three';
import {
  clampInPlaceCutawayAngle,
  computeCutawayLayerRadii,
  resolveSafeSunDirection,
  InPlaceCutawayMesh,
  buildCutawayLayerUniforms,
} from '@/entities/Planet/InPlaceCutawayMesh';
import {
  evaluateSeismicRayPath,
  SeismicWaveCutawayOverlay,
} from '@/entities/Planet/SeismicWaveCutawayOverlay';
import type { InteriorLayerSpec } from '@/data/planetaryInteriorsData';

function makeMockLayers(count: number): InteriorLayerSpec[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `layer_${idx}`,
    nameVi: `Lớp ${idx}`,
    nameEn: `Layer ${idx}`,
    innerRadiusNorm: idx / count,
    outerRadiusNorm: (idx + 1) / count,
    depthKm: '0 - 100 km',
    tempK: '1000 K',
    pressureGPa: '10 GPa',
    state: idx === 0 ? 'solid' : idx === 1 ? 'liquid' : 'superionic',
    compositionVi: 'Test',
    compositionEn: 'Test',
    colorHex: idx % 2 === 0 ? '#38bdf8' : '#fb923c',
    emissiveHex: '#facc15',
  }));
}

describe('Wave 39 Slice S2: True 3D Volumetric Cutaway & Animated Seismic Wavefronts', () => {
  beforeEach(() => {
    capturedFrameCallbacks.length = 0;
    createdSpheres.length = 0;
    createdTubes.length = 0;
    createdPoints.length = 0;
  });

  describe('R2: Textured Outer Shell, Atmosphere Fresnel Rim, Sunlight & Oblate Scale', () => {
    it('returns null when cutAngleDeg=0 while preserving clampInPlaceCutawayAngle(0) === 0 and legacy exports', () => {
      expect(clampInPlaceCutawayAngle(0)).toBe(0);
      expect(clampInPlaceCutawayAngle(90)).toBe(90);
      expect(clampInPlaceCutawayAngle(180)).toBe(180);
      expect(computeCutawayLayerRadii('earth', 2.0).length).toBeGreaterThanOrEqual(4);
      expect(resolveSafeSunDirection([0, 0, 0]).length()).toBeCloseTo(1.0, 5);

      const { container } = render(
        React.createElement(InPlaceCutawayMesh, {
          bodyId: 'earth',
          radius: 2.0,
          cutAngleDeg: 0,
        })
      );
      expect(container.firstChild).toBeNull();
    });

    it('samples uSurfaceMap and uCloudMap on the uncut shell with atmospheric Fresnel rim and safe uSunDir', () => {
      const cutawaySrc = readSrc('entities/Planet/InPlaceCutawayMesh.tsx');
      expect(cutawaySrc).toContain('uSurfaceMap');
      expect(cutawaySrc).toContain('uHasSurfaceMap');
      expect(cutawaySrc).toContain('uCloudMap');
      expect(cutawaySrc).toContain('uHasCloudMap');
      expect(cutawaySrc).toContain('uAtmosphereColor');
      expect(cutawaySrc).toContain('length(uSunDir) > 0.0001');
      expect(cutawaySrc).toContain('sunWorldPosition');
      expect(cutawaySrc).toContain('oblateScale');

      const surfaceTex = new THREE.DataTexture(new Uint8Array([255, 128, 64, 255]), 1, 1);
      const cloudTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 200]), 1, 1);

      const { container, unmount } = render(
        React.createElement(InPlaceCutawayMesh, {
          bodyId: 'saturn',
          radius: 3.0,
          cutAngleDeg: 90,
          surfaceTexture: surfaceTex,
          cloudTexture: cloudTex,
          atmosphereColor: '#fde68a',
          oblateScale: [1, 0.902, 1],
          sunDirection: [1, 0.5, 0.25],
          sunWorldPosition: [100, 0, 0],
        })
      );

      const groupEl = container.querySelector('group');
      expect(groupEl).not.toBeNull();
      expect(groupEl?.getAttribute('name')).toBe('in-place-cutaway-saturn');

      expect(capturedFrameCallbacks.length).toBeGreaterThan(0);
      expect(() => capturedFrameCallbacks[0]({ clock: { elapsedTime: 1.25 } }, 0.016)).not.toThrow();

      unmount();
      surfaceTex.dispose();
      cloudTex.dispose();
    });

    it('falls back safely for non-finite oblateScale and non-positive radius (neg)', () => {
      const { container, unmount } = render(
        React.createElement(InPlaceCutawayMesh, {
          bodyId: 'earth',
          radius: -5,
          cutAngleDeg: 90,
          oblateScale: [Number.NaN, 0, Number.POSITIVE_INFINITY],
          sunDirection: [Number.NaN, 0, 0],
        })
      );
      expect(container.querySelector('group')).not.toBeNull();
      unmount();
    });
  });

  describe('R2.a: 6-Layer Cutaway Cross-Section, Uncut 3D Inner Core Sphere, Carved Outer Core & TubeGeometry Plumes', () => {
    it('packs up to 6 concentric interior layers into uniform arrays without truncation', () => {
      const layers6 = makeMockLayers(6);
      const packed = buildCutawayLayerUniforms(layers6);
      expect(packed.layerCount).toBe(6);
      expect(packed.layerBounds).toHaveLength(6);
      expect(packed.layerColors).toHaveLength(6);
      expect(packed.layerEmissives).toHaveLength(6);
      expect(packed.layerBounds[5]).toBeCloseTo(1.0, 4);
      expect(packed.layerBounds[0]).toBeCloseTo(1 / 6, 4);

      const cutawaySrc = readSrc('entities/Planet/InPlaceCutawayMesh.tsx');
      expect(cutawaySrc).toContain('uLayerCount');
      expect(cutawaySrc).toContain('uLayerBounds[6]');
      expect(cutawaySrc).toContain('uLayerColors[6]');
      expect(cutawaySrc).toContain('uLayerEmissives[6]');
    });

    it('constructs a full 360° 3D Inner Core Sphere, intermediate 3D Outer Core shell, and TubeGeometry mantle plumes', () => {
      const { unmount } = render(
        React.createElement(InPlaceCutawayMesh, {
          bodyId: 'earth',
          radius: 2.5,
          cutAngleDeg: 90,
          showConvectionPlumes: true,
        })
      );

      // Should create: outer shell sphere, uncut inner core sphere (r0, 48, 32), intermediate outer core carved shell
      expect(createdSpheres.length).toBeGreaterThanOrEqual(3);
      const hasInnerCoreSphere = createdSpheres.some(
        (s) => Math.abs(s.radius - 0.19 * 2.5) < 0.05 && s.widthSegments === 48 && s.heightSegments === 32
      );
      expect(hasInnerCoreSphere).toBe(true);

      // Earth has active convection plumes -> must use 3D TubeGeometry instead of flat 1px lines
      expect(createdTubes.length).toBeGreaterThanOrEqual(2);

      unmount();
    });
  });

  describe('R2.b: Real-Time Animated Seismic Wavefront Pulse Beads & Shadow-Zone Limb Arc', () => {
    it('renders null when active=false while preserving evaluateSeismicRayPath classifications', () => {
      const blocked = evaluateSeismicRayPath('earth', 0, 125, 2.0);
      expect(blocked.sWaveBlocked).toBe(true);
      expect(blocked.sWaveShadowZone).toBe(true);

      const { container } = render(
        React.createElement(SeismicWaveCutawayOverlay, {
          bodyId: 'earth',
          radius: 2.0,
          active: false,
        })
      );
      expect(container.firstChild).toBeNull();
    });

    it('animates P-wave (#38bdf8) and S-wave (#fb923c) wavefront pulse beads along rays, halting blocked S-waves at rCMB, plus 103..180 shadow arc', () => {
      const overlaySrc = readSrc('entities/Planet/SeismicWaveCutawayOverlay.tsx');
      expect(overlaySrc).toContain('useFrame');
      expect(overlaySrc).toContain('#38bdf8');
      expect(overlaySrc).toContain('#fb923c');
      expect(overlaySrc).toContain('103');
      expect(overlaySrc).toContain('180');

      const { container, unmount } = render(
        React.createElement(SeismicWaveCutawayOverlay, {
          bodyId: 'earth',
          radius: 2.0,
          epicenterDeg: 90,
          active: true,
        })
      );

      expect(container.querySelector('group')).not.toBeNull();
      expect(createdPoints.length).toBeGreaterThanOrEqual(1);
      expect(capturedFrameCallbacks.length).toBeGreaterThan(0);

      const pulsePoints = createdPoints[0];
      expect(pulsePoints).toBeDefined();

      capturedFrameCallbacks[0]({ clock: { elapsedTime: 0.2 } }, 0.016);
      const posAttr = pulsePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const firstSnapshot = Float32Array.from(posAttr.array as Float32Array);

      capturedFrameCallbacks[0]({ clock: { elapsedTime: 1.4 } }, 0.016);
      const secondSnapshot = Float32Array.from(posAttr.array as Float32Array);

      let moved = false;
      for (let i = 0; i < firstSnapshot.length; i++) {
        expect(Number.isFinite(secondSnapshot[i])).toBe(true);
        if (Math.abs(firstSnapshot[i] - secondSnapshot[i]) > 1e-4) moved = true;
      }
      expect(moved).toBe(true);

      // Check S-wave beads stay outside rCMB (0.55 * 2.0 = 1.10)
      const colorAttr = pulsePoints.geometry.getAttribute('color') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const rVal = colorAttr.getX(i);
        const gVal = colorAttr.getY(i);
        // Orange S-wave (#fb923c) has high red (>0.8) and mid green (<0.7), while cyan P-wave (#38bdf8) has low red (<0.4)
        if (rVal > 0.8 && gVal < 0.7) {
          const x = posAttr.getX(i);
          const y = posAttr.getY(i);
          const radial = Math.hypot(x, y);
          expect(radial).toBeGreaterThanOrEqual(0.55 * 2.0 - 0.02);
        }
      }

      unmount();
    });
  });

  describe('INV1: Resource Disposal, Zero Dynamic Lights, Safe GLSL & Offline-First', () => {
    it('disposes all geometries/materials on unmount, uses zero dynamic lights, and avoids unsafe GLSL', () => {
      const geoDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
      const matDispose = vi.spyOn(THREE.Material.prototype, 'dispose');

      const cutaway = render(
        React.createElement(InPlaceCutawayMesh, {
          bodyId: 'jupiter',
          radius: 2.0,
          cutAngleDeg: 90,
          showConvectionPlumes: true,
        })
      );
      cutaway.unmount();
      expect(geoDispose.mock.calls.length).toBeGreaterThanOrEqual(5);
      expect(matDispose.mock.calls.length).toBeGreaterThanOrEqual(4);

      geoDispose.mockClear();
      matDispose.mockClear();

      const seismic = render(
        React.createElement(SeismicWaveCutawayOverlay, {
          bodyId: 'earth',
          radius: 2.0,
          active: true,
        })
      );
      seismic.unmount();
      expect(geoDispose.mock.calls.length).toBeGreaterThanOrEqual(3);
      expect(matDispose.mock.calls.length).toBeGreaterThanOrEqual(3);

      geoDispose.mockRestore();
      matDispose.mockRestore();
      cleanup();

      for (const file of [
        'entities/Planet/InPlaceCutawayMesh.tsx',
        'entities/Planet/SeismicWaveCutawayOverlay.tsx',
      ]) {
        const src = readSrc(file);
        expect(src).not.toMatch(/<pointLight|<spotLight|new THREE\.PointLight|new THREE\.SpotLight/);
        expect(src).not.toMatch(/https?:\/\/|fetch\s*\(/);
        expect(src).not.toMatch(/pow\s*\(\s*-?\d*\.?0+\s*,/);
        expect(src).not.toMatch(/pow\s*\(\s*max\s*\(\s*0\.0/);
        expect(src).not.toMatch(/atan\s*\(\s*0/);
      }
    });
  });
});
