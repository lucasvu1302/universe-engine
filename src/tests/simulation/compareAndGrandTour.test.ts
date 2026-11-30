import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import * as THREE from 'three';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { getPlanetaryInteriorProfile } from '@/data/planetaryInteriorsData';
import { useAppStore } from '@/stores/useAppStore';
import { usePlanetSandboxStore } from '@/stores/usePlanetSandboxStore';
import { CameraManager } from '@/engine/camera/CameraManager';
import {
  GRAND_TOUR_STEPS,
  PlanetaryGrandTourDirector,
} from '@/engine/camera/PlanetaryGrandTourDirector';
import {
  CompareScene,
  COMPARE_GROUP_PRESETS,
  getCompareCatalogBodies,
} from '@/scenes/Compare/CompareScene';
import DensityTankView, { computeBodyDensityBuoyancy } from '@/scenes/Compare/DensityTankView';
import SplitSphereComparator, {
  getInteriorLayerSummary,
} from '@/scenes/Compare/SplitSphereComparator';
import { readRepoFile } from '@/tests/helpers/repoPaths';

describe('Wave 39 Slice S5: Compare 3.0 Visual Fidelity & Grand Tour Transit Timing', () => {
  beforeEach(() => {
    useAppStore.setState({ compareMode: false, soundEnabled: false });
    usePlanetSandboxStore.getState().resetAllSandboxes();
    PlanetaryGrandTourDirector.getInstance().stopTour();
    const camMgr = CameraManager.getInstance();
    camMgr.camera = null;
    camMgr.state = 'ORBIT';
  });

  afterEach(() => {
    cleanup();
    PlanetaryGrandTourDirector.getInstance().stopTour();
    const camMgr = CameraManager.getInstance();
    camMgr.camera = null;
    camMgr.state = 'ORBIT';
    usePlanetSandboxStore.getState().resetAllSandboxes();
    vi.restoreAllMocks();
  });

  it('R5: CompareScene LineupFormation wires real textures, axial tilt, slow spin, and disposed RingGeometry discs while preserving INV1', () => {
    const compareSrc = readRepoFile('src/scenes/Compare/CompareScene.tsx');

    // Real planetary + outer-world textures
    expect(compareSrc).toContain('AssetManager');
    expect(compareSrc).toContain('getOuterWorldMaps');
    expect(compareSrc).toContain('getProceduralPlanetTexture');
    // Axial tilt & slow spin animation
    expect(compareSrc).toContain('axialTiltDeg');
    expect(compareSrc).toContain('useFrame');
    // Ring discs for ringed bodies with disposal
    expect(compareSrc).toContain('RingGeometry');
    expect(compareSrc).toContain('.dispose()');
    // INV1 static checks preserved
    expect(compareSrc).toContain('React.lazy');
    expect(compareSrc).toContain('Suspense');
    expect(compareSrc).toMatch(/<Sun[^>]*hideEvents/);
    expect(compareSrc).toMatch(/<Planet[^>]*hideEvents/);
    expect(compareSrc).not.toMatch(/<pointLight|new THREE\.PointLight/);
    expect(compareSrc).not.toMatch(/<spotLight|new THREE\.SpotLight/);

    // Verify ringed bodies exist in lineup presets and catalog remains intact
    expect(COMPARE_GROUP_PRESETS.eight_planets).toContain('saturn');
    expect(COMPARE_GROUP_PRESETS.eight_planets).toContain('uranus');
    expect(COMPARE_GROUP_PRESETS.eight_planets).toContain('neptune');
    expect(CELESTIAL_BODIES.saturn.rings).toBeDefined();
    expect(getCompareCatalogBodies().length).toBeGreaterThanOrEqual(35);
    expect(CompareScene).toBeDefined();
  });

  it('R5.a: DensityTankView floats Saturn with tilted textured sphere, rings, buoyancy ring, and animated water ShaderMaterial', () => {
    const tankSrc = readRepoFile('src/scenes/Compare/DensityTankView.tsx');

    expect(tankSrc).toContain('AssetManager');
    expect(tankSrc).toContain('getOuterWorldMaps');
    expect(tankSrc).toContain('axialTiltDeg');
    expect(tankSrc).toContain('RingGeometry');
    expect(tankSrc).toContain('ShaderMaterial');
    expect(tankSrc).toContain('useFrame');
    expect(tankSrc).toContain('.dispose()');
    expect(tankSrc).not.toMatch(/<pointLight|new THREE\.PointLight/);
    expect(tankSrc).not.toMatch(/<spotLight|new THREE\.SpotLight/);

    // Buoyancy physics preserved: Saturn floats with positive Y, Earth sinks
    const saturn = computeBodyDensityBuoyancy('saturn');
    const earth = computeBodyDensityBuoyancy('earth');
    expect(saturn.floats).toBe(true);
    expect(saturn.equilibriumOffsetY).toBeGreaterThan(0);
    expect(earth.floats).toBe(false);
    expect(earth.equilibriumOffsetY).toBeLessThan(0);
    expect(DensityTankView).toBeDefined();
  });

  it('R5.a: SplitSphereComparator pulls planetaryInteriorsData profiles, textures outer crust, renders uncut 3D core & CircleGeometry cross-section', () => {
    const splitSrc = readRepoFile('src/scenes/Compare/SplitSphereComparator.tsx');

    expect(splitSrc).toContain('getPlanetaryInteriorProfile');
    expect(splitSrc).toContain('AssetManager');
    expect(splitSrc).toContain('getOuterWorldMaps');
    expect(splitSrc).toContain('CircleGeometry');
    expect(splitSrc).toContain('.dispose()');
    expect(splitSrc).not.toMatch(/<pointLight|new THREE\.PointLight/);
    expect(splitSrc).not.toMatch(/<spotLight|new THREE\.SpotLight/);

    // Cross-check Earth and Saturn profiles have multi-layer concentric strata
    const earthProfile = getPlanetaryInteriorProfile('earth');
    const saturnProfile = getPlanetaryInteriorProfile('saturn');
    expect(earthProfile.layers.length).toBeGreaterThanOrEqual(4);
    expect(saturnProfile.layers.length).toBeGreaterThanOrEqual(4);

    // Summary helper uses planetaryInteriorsData profiles and falls back cleanly for uncatalogued moons
    const earthSummary = getInteriorLayerSummary('earth');
    const saturnSummary = getInteriorLayerSummary('saturn');
    const rheaSummary = getInteriorLayerSummary('rhea');
    expect(earthSummary.layers.length).toBeGreaterThanOrEqual(4);
    expect(earthSummary.layers[0].radiusFraction).toBeCloseTo(earthProfile.layers[0].outerRadiusNorm, 5);
    expect(saturnSummary.layers.length).toBeGreaterThanOrEqual(4);
    expect(rheaSummary.layers.length).toBeGreaterThanOrEqual(3);
    expect(SplitSphereComparator).toBeDefined();
  });

  it('R5.b/INV1: PlanetaryGrandTourDirector holds stepElapsed during camera TRANSITIONING up to 3.0s cap and advances immediately in headless mode', () => {
    const director = PlanetaryGrandTourDirector.getInstance();
    const camMgr = CameraManager.getInstance();

    // 1. Headless mode (cam.camera === null): isInTransit() is false and stepElapsed advances deterministically
    camMgr.camera = null;
    camMgr.state = 'TRANSITIONING';
    director.startTour(0);
    expect(director.isInTransit()).toBe(false);
    director.update(0.05);
    expect(director.getProgress()).toBeGreaterThan(0);

    // 2. Live camera TRANSITIONING: holds stepElapsed at 0 until arrival or 3.0s cap
    const mockCam = new THREE.PerspectiveCamera(50, 1.77, 0.1, 10000);
    camMgr.setCamera(mockCam);
    const listener = vi.fn();
    const unsub = director.subscribe(listener);
    try {
      director.startTour(1); // Venus (durationSec: 10)
      expect(camMgr.state).toBe('TRANSITIONING');
      expect(director.isInTransit()).toBe(true);
      expect(director.getProgress()).toBe(0);
      listener.mockClear();

      // Advance 2.0s in 0.05s steps while still TRANSITIONING -> progress must stay 0
      for (let i = 0; i < 40; i++) {
        director.update(0.05);
      }
      expect(director.isInTransit()).toBe(true);
      expect(director.getProgress()).toBe(0);
      expect(director.getCurrentIndex()).toBe(1);
      // Throttled HUD emission <= 12 Hz over 2.0s (<= 24 calls)
      expect(listener.mock.calls.length).toBeGreaterThan(0);
      expect(listener.mock.calls.length).toBeLessThanOrEqual(25);

      // Simulate camera arrival -> ORBIT: showcase timer immediately resumes
      camMgr.state = 'ORBIT';
      expect(director.isInTransit()).toBe(false);
      director.update(0.05);
      expect(director.getProgress()).toBeGreaterThan(0);

      // 3. Negative / cap test: stuck TRANSITIONING beyond 3.0s releases showcase timer
      director.goToStop(2);
      camMgr.state = 'TRANSITIONING';
      expect(director.isInTransit()).toBe(true);
      for (let i = 0; i < 61; i++) {
        director.update(0.05); // 61 * 0.05 = 3.05s > 3.0s cap
      }
      expect(director.isInTransit()).toBe(false);
      director.update(0.05);
      expect(director.getProgress()).toBeGreaterThan(0);
      expect(director.getCurrentStep().bodyId).toBe(GRAND_TOUR_STEPS[2].bodyId);

      // stopTour resets transit state cleanly
      director.stopTour();
      expect(director.isInTransit()).toBe(false);
      expect(director.getProgress()).toBe(0);
    } finally {
      unsub();
    }

    // INV1: zero top-level new THREE.Vector3 allocations in PlanetaryGrandTourDirector.ts
    const directorSrc = readRepoFile('src/engine/camera/PlanetaryGrandTourDirector.ts');
    expect(
      directorSrc.split('\n').filter((l) => /^const\s+\w+\s*=\s*new THREE\.Vector3/.test(l.trim()))
    ).toHaveLength(0);
  });

  it('INV2: Compare helpers and GrandTour never mutate CELESTIAL_BODIES', () => {
    const saturnRingsBefore = CELESTIAL_BODIES.saturn.rings?.outerRadius;
    const earthTiltBefore = CELESTIAL_BODIES.earth.axialTiltDeg;
    getCompareCatalogBodies();
    computeBodyDensityBuoyancy('saturn');
    getInteriorLayerSummary('earth');
    expect(CELESTIAL_BODIES.saturn.rings?.outerRadius).toBe(saturnRingsBefore);
    expect(CELESTIAL_BODIES.earth.axialTiltDeg).toBe(earthTiltBefore);
  });
});
