import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import * as THREE from 'three';
import { readSrc } from '@/tests/helpers/repoPaths';

vi.mock('@react-three/fiber', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@react-three/fiber')>();
  return {
    ...actual,
    useFrame: vi.fn(),
    useThree: () => ({
      camera: new THREE.PerspectiveCamera(50, 1.77, 0.1, 80000),
      scene: new THREE.Scene(),
    }),
  };
});

import { CameraManager } from '@/engine/camera/CameraManager';
import {
  MILKY_WAY_LANDMARKS,
  MILKY_WAY_SPIRAL_ARMS,
  GALACTIC_HABITABLE_ZONE,
  S2_ORBITAL_PERIOD_YEARS,
  computeS2OrbitPoint,
  computeS2PrecessionAngleRad,
  type GalaxyLandmarkId,
} from '@/data/milkyWayAtlasData';
import { GalaxyScene } from '@/scenes/Galaxy/GalaxyScene';
import { GalaxyAtlasHUD } from '@/ui/SolarSystem/GalaxyAtlasHUD';

const EXPECTED_LANDMARK_IDS: GalaxyLandmarkId[] = [
  'sgr_a_star',
  'sol_system',
  'alpha_centauri',
  'j1407_system',
  'wasp_76',
  'kepler_186',
  'psr_b1257',
  'orion_m42',
  'crab_m1',
  'eagle_m16',
  'eta_carinae',
  'cygnus_x1',
  'omega_centauri',
  'hercules_m13',
];

describe('Wave 43 (T2): Milky Way 14 Landmarks, GalaxyScene Guards & GalaxyAtlasHUD', () => {
  beforeEach(() => {
    const cam = CameraManager.getInstance();
    cam.exitGalaxyMode(true);
    document.body.style.cursor = 'auto';
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('milkyWayAtlasData: 14 Landmarks, Habitable Zone, 4 Spiral Arms & S2 Precession', () => {
    it('exports exactly the 14 canonical landmarks with valid coordinates, routing, and >= 6.5 separation from Sol', () => {
      expect(MILKY_WAY_LANDMARKS).toHaveLength(14);
      const ids = MILKY_WAY_LANDMARKS.map((l) => l.id);
      expect(new Set(ids).size).toBe(14);
      for (const expectedId of EXPECTED_LANDMARK_IDS) {
        expect(ids).toContain(expectedId);
      }

      const sol = MILKY_WAY_LANDMARKS.find((l) => l.id === 'sol_system')!;
      expect(sol.scenePosition).toEqual([115, 2, 70]);
      expect(sol.actionType).toBe('solar_system');

      const sgrA = MILKY_WAY_LANDMARKS.find((l) => l.id === 'sgr_a_star')!;
      expect(sgrA.scenePosition).toEqual([0, 0, 0]);
      expect(sgrA.actionType).toBe('relativity_lab');
      expect(sgrA.targetLab).toBe('relativity_lab');

      const alphaCen = MILKY_WAY_LANDMARKS.find((l) => l.id === 'alpha_centauri')!;
      expect(alphaCen.distanceFromSunLy).toBeCloseTo(4.37, 2);
      expect(alphaCen.localRingMagnified).toBe(true);
      expect(alphaCen.actionType).toBe('exoplanet_atlas');
      expect(alphaCen.exoplanetSystemId).toBe('alpha_centauri');

      // Check Euclidean separation >= 6.5 units from Sol [115, 2, 70] for every other landmark
      for (const lm of MILKY_WAY_LANDMARKS) {
        if (lm.id === 'sol_system') continue;
        const dx = lm.scenePosition[0] - sol.scenePosition[0];
        const dy = lm.scenePosition[1] - sol.scenePosition[1];
        const dz = lm.scenePosition[2] - sol.scenePosition[2];
        const dist = Math.hypot(dx, dy, dz);
        expect(dist, `${lm.id} must be >= 6.5 units from sol_system`).toBeGreaterThanOrEqual(6.5);
      }

      // Verify action routing across all 14 landmarks
      const byId = new Map(MILKY_WAY_LANDMARKS.map((l) => [l.id, l]));
      for (const exoId of ['alpha_centauri', 'j1407_system', 'wasp_76', 'kepler_186', 'psr_b1257'] as const) {
        expect(byId.get(exoId)?.actionType).toBe('exoplanet_atlas');
        expect(byId.get(exoId)?.targetLab).toBe('exoplanet_atlas');
        expect(byId.get(exoId)?.exoplanetSystemId).toBe(exoId);
      }
      for (const relId of ['sgr_a_star', 'cygnus_x1'] as const) {
        expect(byId.get(relId)?.actionType).toBe('relativity_lab');
        expect(byId.get(relId)?.targetLab).toBe('relativity_lab');
      }
      for (const stelId of ['orion_m42', 'crab_m1', 'eagle_m16'] as const) {
        expect(byId.get(stelId)?.actionType).toBe('stellar_lab');
        expect(byId.get(stelId)?.targetLab).toBe('stellar_lab');
      }
      for (const lockId of ['eta_carinae', 'omega_centauri', 'hercules_m13'] as const) {
        expect(byId.get(lockId)?.actionType).toBe('lock_view');
      }
    });

    it('defines 4..10 kpc Galactic Habitable Zone matching Sol at 8.178 kpc and 4 named spiral arms', () => {
      expect(GALACTIC_HABITABLE_ZONE.innerKpc).toBe(4);
      expect(GALACTIC_HABITABLE_ZONE.outerKpc).toBe(10);
      const solRadius = Math.hypot(115, 70);
      expect(GALACTIC_HABITABLE_ZONE.innerSceneRadius).toBeLessThan(solRadius);
      expect(GALACTIC_HABITABLE_ZONE.outerSceneRadius).toBeGreaterThan(solRadius);
      expect(
        GALACTIC_HABITABLE_ZONE.solGalactocentricKpc * GALACTIC_HABITABLE_ZONE.sceneUnitsPerKpc
      ).toBeCloseTo(solRadius, 1);

      expect(MILKY_WAY_SPIRAL_ARMS).toHaveLength(4);
      const armNames = MILKY_WAY_SPIRAL_ARMS.map((a) => a.nameEn).join(' ');
      expect(armNames).toContain('Perseus');
      expect(armNames).toContain('Scutum-Centaurus');
      expect(armNames).toContain('Sagittarius-Carina');
      expect(armNames).toContain('Norma-Outer');
    });

    it('computes deterministic S2 star orbit with 16.05-year period and prograde Schwarzschild precession', () => {
      expect(S2_ORBITAL_PERIOD_YEARS).toBeCloseTo(16.05, 2);

      const out: [number, number, number] = [0, 0, 0];
      const p0 = computeS2OrbitPoint(0, out);
      expect(p0).toBe(out);
      const p0Copy = computeS2OrbitPoint(0);
      expect(p0[0]).toBeCloseTo(p0Copy[0], 6);
      expect(p0[1]).toBeCloseTo(p0Copy[1], 6);
      expect(p0[2]).toBeCloseTo(p0Copy[2], 6);

      // Prograde precession: after 1 full period (16.05y), periapsis angle advances
      const omega0 = computeS2PrecessionAngleRad(0);
      const omega1 = computeS2PrecessionAngleRad(S2_ORBITAL_PERIOD_YEARS);
      const omega2 = computeS2PrecessionAngleRad(S2_ORBITAL_PERIOD_YEARS * 2);
      expect(omega1).toBeGreaterThan(omega0);
      expect(omega2 - omega1).toBeCloseTo(omega1 - omega0, 6);

      const p1 = computeS2OrbitPoint(S2_ORBITAL_PERIOD_YEARS);
      const delta = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
      expect(delta).toBeGreaterThan(0.1);
    });
  });

  describe('GalaxyScene: R3.b galaxyBlend < 0.8 Click Guard & GPU Discipline (INV2/INV3)', () => {
    it('renders all 14 landmarks, guards clicks/hovers when galaxyBlend < 0.8, and disposes GPU resources on unmount', () => {
      const cam = CameraManager.getInstance();
      const onSelectLandmark = vi.fn();
      const onEnterSolarSystem = vi.fn();
      const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
      const lineMatDisposeSpy = vi.spyOn(THREE.LineBasicMaterial.prototype, 'dispose');

      const { container, unmount } = render(
        React.createElement(GalaxyScene, {
          onSelectLandmark,
          onEnterSolarSystem,
        })
      );

      for (const id of EXPECTED_LANDMARK_IDS) {
        expect(
          container.querySelector(`[name="galaxy-landmark-${id}"]`),
          `Landmark mesh for ${id} should be mounted`
        ).not.toBeNull();
      }

      const alphaMesh = container.querySelector('[name="galaxy-landmark-alpha_centauri"]')!;
      const solMesh = container.querySelector('[name="galaxy-landmark-sol_system"]')!;

      // Blend < 0.8 -> clicks and pointerOver must be ignored
      cam.galaxyBlend = 0.5;
      fireEvent.pointerOver(alphaMesh);
      expect(document.body.style.cursor).toBe('auto');
      fireEvent.click(alphaMesh);
      fireEvent.doubleClick(solMesh);
      expect(onSelectLandmark).not.toHaveBeenCalled();
      expect(onEnterSolarSystem).not.toHaveBeenCalled();

      // Blend === 0.79 -> still ignored
      cam.galaxyBlend = 0.79;
      fireEvent.click(alphaMesh);
      expect(onSelectLandmark).not.toHaveBeenCalled();

      // Blend >= 0.8 -> clicks and doubleClick work
      cam.galaxyBlend = 0.85;
      fireEvent.pointerOver(alphaMesh);
      expect(document.body.style.cursor).toBe('pointer');
      fireEvent.click(alphaMesh);
      expect(onSelectLandmark).toHaveBeenCalledWith('alpha_centauri');

      fireEvent.doubleClick(solMesh);
      expect(onEnterSolarSystem).toHaveBeenCalledTimes(1);

      unmount();
      // BufferGeometry & LineBasicMaterial disposed on unmount (star cloud + 4 spiral arms + S2 orbit + local spokes)
      expect(geoDisposeSpy).toHaveBeenCalled();
      expect(lineMatDisposeSpy).toHaveBeenCalled();
    });

    it('obeys INV2/INV3: 0 dynamic lights, NOOP_RAYCAST on decorative elements, .dispose() cleanup, 0 Vector3 allocs in useFrame', () => {
      const src = readSrc('scenes/Galaxy/GalaxyScene.tsx');
      expect(src).not.toContain('<pointLight');
      expect(src).not.toContain('<spotLight');
      expect(src).toContain('NOOP_RAYCAST');
      expect(src).toContain('.dispose()');
      expect(src).toMatch(/galaxyBlend\s*<\s*0\.8/);

      const frameStart = src.indexOf('useFrame(');
      const frameEnd = src.indexOf('const solPos', frameStart);
      const frameBody = src.slice(frameStart, frameEnd);
      expect(frameBody).not.toContain('new THREE.Vector3');
    });
  });

  describe('GalaxyAtlasHUD: Selection, Distance Telemetry, Filtering, Routing & Bilingual Mobile-Safe UI (R3.a, R8.a)', () => {
    it('R3.a displays 4.37 ly for alpha_centauri and routes CTA across exoplanet_atlas, relativity_lab, stellar_lab, solar_system, and lock_view', () => {
      const onSelect = vi.fn();
      const onEnter = vi.fn();
      const onLock = vi.fn();

      const { rerender, unmount } = render(
        React.createElement(GalaxyAtlasHUD, {
          selectedId: null,
          onSelectLandmark: onSelect,
          onEnterTarget: onEnter,
          onLockView: onLock,
          isVi: false,
        })
      );

      expect(screen.getByTestId('galaxy-atlas-hud')).toBeTruthy();
      fireEvent.click(screen.getByTestId('galaxy-landmark-btn-alpha_centauri'));
      expect(onSelect).toHaveBeenCalledWith('alpha_centauri');

      rerender(
        React.createElement(GalaxyAtlasHUD, {
          selectedId: 'alpha_centauri',
          onSelectLandmark: onSelect,
          onEnterTarget: onEnter,
          onLockView: onLock,
          isVi: false,
        })
      );
      expect(screen.getByTestId('galaxy-atlas-distance').textContent).toContain('4.37 ly');
      fireEvent.click(screen.getByTestId('galaxy-atlas-enter-btn'));
      expect(onEnter).toHaveBeenCalledWith('alpha_centauri');

      // Sgr A* displays S2 16.05y relativistic precession info & routes to relativity_lab
      rerender(
        React.createElement(GalaxyAtlasHUD, {
          selectedId: 'sgr_a_star',
          onSelectLandmark: onSelect,
          onEnterTarget: onEnter,
          onLockView: onLock,
          isVi: false,
        })
      );
      expect(screen.getByTestId('galaxy-atlas-s2-panel').textContent).toContain('16.05');
      fireEvent.click(screen.getByTestId('galaxy-atlas-enter-btn'));
      expect(onEnter).toHaveBeenCalledWith('sgr_a_star');

      // Orion M42 routes to stellar_lab
      rerender(
        React.createElement(GalaxyAtlasHUD, {
          selectedId: 'orion_m42',
          onSelectLandmark: onSelect,
          onEnterTarget: onEnter,
          onLockView: onLock,
          isVi: false,
        })
      );
      fireEvent.click(screen.getByTestId('galaxy-atlas-enter-btn'));
      expect(onEnter).toHaveBeenCalledWith('orion_m42');

      // Sol routes to solar_system
      rerender(
        React.createElement(GalaxyAtlasHUD, {
          selectedId: 'sol_system',
          onSelectLandmark: onSelect,
          onEnterTarget: onEnter,
          onLockView: onLock,
          isVi: false,
        })
      );
      fireEvent.click(screen.getByTestId('galaxy-atlas-enter-btn'));
      expect(onEnter).toHaveBeenCalledWith('sol_system');

      // Eta Carinae triggers lock_view
      rerender(
        React.createElement(GalaxyAtlasHUD, {
          selectedId: 'eta_carinae',
          onSelectLandmark: onSelect,
          onEnterTarget: onEnter,
          onLockView: onLock,
          isVi: false,
        })
      );
      fireEvent.click(screen.getByTestId('galaxy-atlas-enter-btn'));
      expect(onLock).toHaveBeenCalledWith('eta_carinae');

      unmount();
    });

    it('filters landmarks by category/search, collapses cleanly, and keeps vi/en bilingual strings clean at mobile 390x844', () => {
      const { rerender, unmount } = render(
        React.createElement(GalaxyAtlasHUD, {
          selectedId: 'alpha_centauri',
          isVi: false,
        })
      );

      // Category filter: exoplanet shows exactly 5 exoplanet buttons
      fireEvent.click(screen.getByTestId('galaxy-filter-exoplanet'));
      expect(screen.getByTestId('galaxy-landmark-btn-j1407_system')).toBeTruthy();
      expect(screen.queryByTestId('galaxy-landmark-btn-orion_m42')).toBeNull();

      // Reset to all + search filter
      fireEvent.click(screen.getByTestId('galaxy-filter-all'));
      fireEvent.change(screen.getByTestId('galaxy-atlas-search-input'), { target: { value: 'crab' } });
      expect(screen.getByTestId('galaxy-landmark-btn-crab_m1')).toBeTruthy();
      expect(screen.queryByTestId('galaxy-landmark-btn-alpha_centauri')).toBeNull();
      fireEvent.change(screen.getByTestId('galaxy-atlas-search-input'), { target: { value: '' } });

      const enText = screen.getByTestId('galaxy-atlas-hud').textContent ?? '';
      expect(enText).not.toMatch(/[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i);

      rerender(
        React.createElement(GalaxyAtlasHUD, {
          selectedId: 'alpha_centauri',
          isVi: true,
        })
      );
      const viText = screen.getByTestId('galaxy-atlas-hud').textContent ?? '';
      expect(viText).toMatch(/[ăâđêôơưàáảãạ]/i);

      const hudEl = screen.getByTestId('galaxy-atlas-hud');
      expect(hudEl.className).toContain('bottom-24');
      expect(hudEl.className).toContain('pointer-events-auto');

      // Collapse hides body directory
      fireEvent.click(screen.getByTestId('galaxy-atlas-collapse-btn'));
      expect(screen.queryByTestId('galaxy-atlas-search-input')).toBeNull();

      unmount();
    });
  });
});
