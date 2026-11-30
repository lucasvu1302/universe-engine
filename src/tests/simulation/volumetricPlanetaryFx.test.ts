import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, cleanup } from '@testing-library/react';
import * as THREE from 'three';
import { readSrc } from '@/tests/helpers/repoPaths';

const capturedFrameCallbacks: Array<(state: { clock: { elapsedTime: number } }, delta: number) => void> = [];

vi.mock('@react-three/fiber', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@react-three/fiber')>();
  return {
    ...actual,
    useFrame: (cb: (state: { clock: { elapsedTime: number } }, delta: number) => void) => {
      capturedFrameCallbacks.push(cb);
    },
  };
});

import {
  NATURALLY_MAGNETIZED_BODIES,
  evaluateExosphereTailProfile,
  PlanetaryExosphereTail,
  type PlanetaryExosphereTailProps,
} from '@/entities/Planet/PlanetaryExosphereTail';
import {
  PLANETARY_AURORA_TILT_DEG,
  computeQuadrupoleAuroraTransform,
  PlanetaryAuroraAndLightning,
} from '@/entities/Planet/PlanetaryAuroraAndLightning';

describe('Wave 39 Slice S3: Volumetric Exosphere Tail, 3D Auroral Curtain Crowns & 32-Cell Lightning', () => {
  beforeEach(() => {
    capturedFrameCallbacks.length = 0;
  });

  afterEach(() => {
    cleanup();
  });

  describe('R3 & R3.a: PlanetaryExosphereTail Magnetosphere Guard, Sculpted Wake & 64 Ion Particles', () => {
    it('exports NATURALLY_MAGNETIZED_BODIES with the 7 magnetized solar system bodies', () => {
      expect(NATURALLY_MAGNETIZED_BODIES).toBeInstanceOf(Set);
      for (const id of ['earth', 'mercury', 'jupiter', 'saturn', 'uranus', 'neptune', 'ganymede']) {
        expect(NATURALLY_MAGNETIZED_BODIES.has(id)).toBe(true);
      }
      expect(NATURALLY_MAGNETIZED_BODIES.size).toBe(7);
      expect(NATURALLY_MAGNETIZED_BODIES.has('venus')).toBe(false);
      expect(NATURALLY_MAGNETIZED_BODIES.has('mars')).toBe(false);
      expect(NATURALLY_MAGNETIZED_BODIES.has('moon')).toBe(false);
    });

    it('returns inactive none for unknown bodyId even when forceStrip=true and magnetosphereEnabled=false', () => {
      const unknownDefault = evaluateExosphereTailProfile('unknown_exoplanet', 1.0, true, false);
      const unknownNoMag = evaluateExosphereTailProfile('unknown_exoplanet', 1.0, false, false);
      const unknownForced = evaluateExosphereTailProfile('unknown_exoplanet', 1.0, false, true);
      const emptyForced = evaluateExosphereTailProfile('', 1.0, false, true);

      for (const res of [unknownDefault, unknownNoMag, unknownForced, emptyForced]) {
        expect(res.active).toBe(false);
        expect(res.mode).toBe('none');
      }
    });

    it('keeps known unmagnetized worlds inactive unless forceStrip=true while preserving Mercury, Pluto, and Earth stripping', () => {
      for (const unmag of ['venus', 'mars', 'moon']) {
        const normal = evaluateExosphereTailProfile(unmag, 1.0, true, false);
        const magOff = evaluateExosphereTailProfile(unmag, 1.0, false, false);
        const forced = evaluateExosphereTailProfile(unmag, 1.0, false, true);
        const forcedWithMagTrue = evaluateExosphereTailProfile(unmag, 1.0, true, true);

        expect(normal.active).toBe(false);
        expect(normal.mode).toBe('none');
        expect(magOff.active).toBe(false);
        expect(magOff.mode).toBe('none');

        expect(forced.active).toBe(true);
        expect(forced.mode).toBe('ion_stripping');
        expect(forcedWithMagTrue.active).toBe(true);
        expect(forcedWithMagTrue.mode).toBe('ion_stripping');
      }

      // Preserve Mercury sodium tail & perihelion boost
      const mercPeri = evaluateExosphereTailProfile('mercury', 0.307, true);
      const mercAphel = evaluateExosphereTailProfile('mercury', 0.467, true);
      expect(mercPeri.active).toBe(true);
      expect(mercPeri.mode).toBe('sodium');
      expect(mercPeri.tailLengthScale).toBeGreaterThan(mercAphel.tailLengthScale);
      expect(mercPeri.sodiumIntensity).toBeGreaterThan(mercAphel.sodiumIntensity);

      // Preserve Pluto escaping haze
      const pluto = evaluateExosphereTailProfile('dwarf_pluto', 39.48, false);
      const plutoAlias = evaluateExosphereTailProfile('pluto', 39.48, true);
      expect(pluto.active).toBe(true);
      expect(pluto.mode).toBe('escaping_haze');
      expect(plutoAlias.active).toBe(true);
      expect(plutoAlias.mode).toBe('escaping_haze');

      // Preserve Earth magnetosphere-off > 3x shielded ion stripping
      const earthShielded = evaluateExosphereTailProfile('earth', 1.0, true);
      const earthStripped = evaluateExosphereTailProfile('earth', 1.0, false);
      expect(earthShielded.active).toBe(false);
      expect(earthStripped.active).toBe(true);
      expect(earthStripped.mode).toBe('ion_stripping');
      expect(earthStripped.ionStrippingRate).toBeGreaterThan(earthShielded.ionStrippingRate * 3);
    });

    it('replaces ConeGeometry with a sculpted CylinderGeometry wake, 3D FBM Fresnel shader (alpha <= 0.30), and 64 ion particles', () => {
      const src = readSrc('entities/Planet/PlanetaryExosphereTail.tsx');
      expect(src).not.toContain('ConeGeometry');
      expect(src).toContain('CylinderGeometry(0.1, 1,');
      expect(src).toContain('36, 20, true');
      expect(src).toContain('computeVertexNormals()');
      expect(src).toContain('pow(max(0.0, abs(dot(normalize(vViewNormal), viewDir))), 2.6)');
      expect(src).toContain('0.30');
      expect(src).toContain('64');
      expect(src).toContain('AdditiveBlending');
      expect(src).toContain('forceStrip?: boolean');

      const setAttrSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'setAttribute');
      const propsWithForceStrip: PlanetaryExosphereTailProps = {
        bodyId: 'mars',
        visualRadius: 1.2,
        solarDistanceAU: 1.52,
        magnetosphereEnabled: false,
        forceStrip: true,
        visible: true,
      };
      const { container } = render(React.createElement(PlanetaryExosphereTail, propsWithForceStrip));
      expect(container.querySelector('[name="exosphere-tail-mars"]')).not.toBeNull();
      expect(container.querySelector('points')).not.toBeNull();

      const particlePosCall = setAttrSpy.mock.calls.find(
        ([name, attr]) => name === 'position' && attr.count === 64
      );
      const particleAlphaCall = setAttrSpy.mock.calls.find(
        ([name, attr]) => name === 'aAlpha' && attr.count === 64
      );
      expect(particlePosCall).toBeDefined();
      expect(particleAlphaCall).toBeDefined();

      expect(capturedFrameCallbacks.length).toBeGreaterThan(0);
      expect(() => capturedFrameCallbacks[0]({ clock: { elapsedTime: 2.5 } }, 0.016)).not.toThrow();
      const firstZ = particlePosCall![1].getZ(0);
      capturedFrameCallbacks[0]({ clock: { elapsedTime: 3.5 } }, 0.016);
      const secondZ = particlePosCall![1].getZ(0);
      expect(secondZ).not.toBe(firstZ);
      setAttrSpy.mockRestore();

      // When forceStrip=false for unmagnetized Mars, component renders null
      cleanup();
      const unforced = render(
        React.createElement(PlanetaryExosphereTail, {
          bodyId: 'mars',
          visualRadius: 1.2,
          solarDistanceAU: 1.52,
          magnetosphereEnabled: false,
          forceStrip: false,
        })
      );
      expect(unforced.container.firstChild).toBeNull();
    });
  });

  describe('R3 & R3.b: PlanetaryAuroraAndLightning 3D Auroral Curtain Crowns & 32-Cell Asynchronous Lightning', () => {
    it('preserves PLANETARY_AURORA_TILT_DEG and computeQuadrupoleAuroraTransform for Uranus, Neptune & Ganymede', () => {
      expect(PLANETARY_AURORA_TILT_DEG.uranus).toBe(59);
      expect(PLANETARY_AURORA_TILT_DEG.neptune).toBe(47);
      expect(PLANETARY_AURORA_TILT_DEG.ganymede).toBe(14);

      const ura = computeQuadrupoleAuroraTransform('uranus');
      const nep = computeQuadrupoleAuroraTransform('neptune');
      const gan = computeQuadrupoleAuroraTransform('ganymede');
      expect(ura.tiltDeg).toBe(59);
      expect(ura.tiltRad).toBeCloseTo(THREE.MathUtils.degToRad(59), 6);
      expect(nep.tiltDeg).toBe(47);
      expect(nep.tiltRad).toBeCloseTo(THREE.MathUtils.degToRad(47), 6);
      expect(gan.tiltDeg).toBe(14);
      expect(gan.tiltRad).toBeCloseTo(THREE.MathUtils.degToRad(14), 6);
    });

    it('replaces TorusGeometry & MeshBasicMaterial with undulating 3D Auroral Curtain Crowns on north & south poles', () => {
      const src = readSrc('entities/Planet/PlanetaryAuroraAndLightning.tsx');
      expect(src).not.toContain('TorusGeometry');
      expect(src).not.toContain('MeshBasicMaterial');
      expect(src).toContain('CylinderGeometry(');
      expect(src).toContain('64, 8, true');
      expect(src).toContain('ShaderMaterial');
      expect(src).toContain('smoothstep');

      for (const bodyId of ['uranus', 'neptune', 'ganymede'] as const) {
        cleanup();
        capturedFrameCallbacks.length = 0;
        const { container } = render(
          React.createElement(PlanetaryAuroraAndLightning, {
            bodyId,
            visualRadius: 2.0,
            visible: true,
          })
        );
        expect(container.querySelector(`[name="quadrupole-aurora-${bodyId}"]`)).not.toBeNull();
        expect(container.querySelector(`[name="${bodyId}-aurora-north"]`)).not.toBeNull();
        expect(container.querySelector(`[name="${bodyId}-aurora-south"]`)).not.toBeNull();
        expect(capturedFrameCallbacks.length).toBeGreaterThan(0);
        expect(() => capturedFrameCallbacks[0]({ clock: { elapsedTime: 3.1 } }, 0.016)).not.toThrow();
      }
    });

    it('upgrades lightning to 32 storm cells with per-vertex aPhase in a custom THREE.Points ShaderMaterial', () => {
      const src = readSrc('entities/Planet/PlanetaryAuroraAndLightning.tsx');
      expect(src).not.toContain('PointsMaterial');
      expect(src).toContain('32');
      expect(src).toContain('aPhase');
      expect(src).toContain('ShaderMaterial');

      const setAttrSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'setAttribute');
      for (const bodyId of ['jupiter', 'saturn', 'venus'] as const) {
        cleanup();
        capturedFrameCallbacks.length = 0;
        setAttrSpy.mockClear();
        const { container } = render(
          React.createElement(PlanetaryAuroraAndLightning, {
            bodyId,
            visualRadius: 3.0,
            visible: true,
          })
        );
        const pointsEl = container.querySelector(`[name="${bodyId}-deep-lightning"]`);
        expect(pointsEl).not.toBeNull();
        const boltPosCall = setAttrSpy.mock.calls.find(
          ([name, attr]) => name === 'position' && attr.count === 32
        );
        const boltPhaseCall = setAttrSpy.mock.calls.find(
          ([name, attr]) => name === 'aPhase' && attr.count === 32
        );
        expect(boltPosCall).toBeDefined();
        expect(boltPhaseCall).toBeDefined();
        expect(new Set(Array.from(boltPhaseCall![1].array)).size).toBeGreaterThan(16);
        expect(capturedFrameCallbacks.length).toBeGreaterThan(0);
        expect(() => capturedFrameCallbacks[0]({ clock: { elapsedTime: 1.7 } }, 0.016)).not.toThrow();
      }
      setAttrSpy.mockRestore();
    });
  });

  describe('INV1: Zero Dynamic PointLight/SpotLight, NOOP_RAYCAST & Full GPU Disposal', () => {
    it('enforces zero PointLight/SpotLight, NOOP_RAYCAST, and .dispose() in both S3 components', () => {
      const files = [
        'entities/Planet/PlanetaryExosphereTail.tsx',
        'entities/Planet/PlanetaryAuroraAndLightning.tsx',
      ];
      for (const rel of files) {
        const src = readSrc(rel);
        expect(src, `${rel} must not use PointLight`).not.toMatch(/<pointLight|new\s+THREE\.PointLight\b/);
        expect(src, `${rel} must not use SpotLight`).not.toMatch(/<spotLight|new\s+THREE\.SpotLight\b/);
        expect(src, `${rel} must disable raycasting`).toContain('NOOP_RAYCAST');
        expect(src, `${rel} must dispose GPU resources`).toContain('.dispose()');
      }
    });
  });
});
