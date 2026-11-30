import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as THREE from 'three';

import { useAppStore } from '@/stores/useAppStore';
import { usePlanetSandboxStore } from '@/stores/usePlanetSandboxStore';
import { useI18nStore } from '@/i18n';
import { en } from '@/i18n/locales/en';
import { vi as viLocale } from '@/i18n/locales/vi';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { CameraManager } from '@/engine/camera/CameraManager';
import { PlanetaryGrandTourDirector } from '@/engine/camera/PlanetaryGrandTourDirector';
import { TimeControls } from '@/ui/Core/TimeControls';
import { TargetHUD } from '@/ui/SolarSystem/TargetHUD';
import earthGroundFrag from '@/shaders/earth/earthGround.frag.glsl';
import rockyPlanetFrag from '@/shaders/rockyPlanet.frag.glsl';
import { REPO_ROOT, readSrc } from '@/tests/helpers/repoPaths';

describe('Wave 39 Slice T6 Full Integration (R6, R6.a, R6.b, INV1, INV2)', () => {
  beforeEach(() => {
    localStorage.clear();
    useI18nStore.getState().setLanguage('en');
    usePlanetSandboxStore.getState().resetAllSandboxes();
    SimulationClock.getInstance().reset();
    SimulationClock.getInstance().setPaused(true);
    useAppStore.setState({
      targetId: 'mars',
      hoveredId: null,
      isPaused: true,
      cameraMode: 'ORBIT',
      activeSurface: 'none',
      activeEventSurfaceId: null,
      compareMode: false,
      inExoSystem: false,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Sandbox Store Geodesic Picking & Mutual Exclusion (R6.b)', () => {
    it('enforces mutual exclusion between geodesicPickArmed and impactClickArmed', () => {
      const store = usePlanetSandboxStore.getState();
      expect(store.geodesicPickArmed).toBe(false);
      expect(store.impactClickArmed).toBe(false);

      store.setImpactClickArmed(true);
      expect(usePlanetSandboxStore.getState().impactClickArmed).toBe(true);
      expect(usePlanetSandboxStore.getState().geodesicPickArmed).toBe(false);

      store.setGeodesicPickArmed(true);
      expect(usePlanetSandboxStore.getState().geodesicPickArmed).toBe(true);
      expect(usePlanetSandboxStore.getState().impactClickArmed).toBe(false);

      store.setImpactClickArmed(true);
      expect(usePlanetSandboxStore.getState().impactClickArmed).toBe(true);
      expect(usePlanetSandboxStore.getState().geodesicPickArmed).toBe(false);
    });

    it('validates bodyId, clamps/wraps lat/lon, toggles start/end slots without inventing end on 1st click, and resets cleanly', () => {
      const store = usePlanetSandboxStore.getState();

      // Rejects unknown bodyId and non-finite coords
      store.pickGeodesicPoint('unknown_world', { latDeg: 10, lonDeg: 20 });
      store.pickGeodesicPoint('__proto__', { latDeg: 10, lonDeg: 20 });
      store.pickGeodesicPoint('mars', { latDeg: Number.NaN, lonDeg: 15 });
      store.pickGeodesicPoint('mars', { latDeg: 15, lonDeg: Number.POSITIVE_INFINITY });
      expect(usePlanetSandboxStore.getState().geodesicEndpoints.mars).toBeUndefined();

      // 1st click sets start only, flips slot to end, clamps lat & wraps lon
      store.pickGeodesicPoint('mars', { latDeg: 135, lonDeg: 200, elevationKm: 12.5 });
      let state = usePlanetSandboxStore.getState();
      expect(state.geodesicEndpoints.mars?.start).toEqual({
        latDeg: 90,
        lonDeg: -160,
        elevationKm: 12.5,
      });
      expect(state.geodesicEndpoints.mars?.end).toBeUndefined();
      expect(state.geodesicNextSlot).toBe('end');

      // 2nd click sets end, flips slot back to start
      store.pickGeodesicPoint('mars', { latDeg: -120, lonDeg: -195, elevationKm: -4.2 });
      state = usePlanetSandboxStore.getState();
      expect(state.geodesicEndpoints.mars?.end).toEqual({
        latDeg: -90,
        lonDeg: 165,
        elevationKm: -4.2,
      });
      expect(state.geodesicNextSlot).toBe('start');

      // 3rd click updates start while keeping end
      store.pickGeodesicPoint('mars', { latDeg: 18.5, lonDeg: -133.8 });
      state = usePlanetSandboxStore.getState();
      expect(state.geodesicEndpoints.mars?.start.latDeg).toBeCloseTo(18.5, 4);
      expect(state.geodesicEndpoints.mars?.end?.latDeg).toBe(-90);
      expect(state.geodesicNextSlot).toBe('end');

      // resetBodySandbox clears geodesicEndpoints even when no body override exists
      store.resetBodySandbox('mars');
      expect(usePlanetSandboxStore.getState().geodesicEndpoints.mars).toBeUndefined();

      // clearGeodesicEndpoints removes entry and resets slot to start
      store.pickGeodesicPoint('earth', { latDeg: 10, lonDeg: 20 });
      expect(usePlanetSandboxStore.getState().geodesicEndpoints.earth).toBeDefined();
      store.clearGeodesicEndpoints('earth');
      expect(usePlanetSandboxStore.getState().geodesicEndpoints.earth).toBeUndefined();
      expect(usePlanetSandboxStore.getState().geodesicNextSlot).toBe('start');

      // resetAllSandboxes clears armed state, endpoints, and next slot
      store.setGeodesicPickArmed(true);
      store.pickGeodesicPoint('moon', { latDeg: 0, lonDeg: 0 });
      store.resetAllSandboxes();
      state = usePlanetSandboxStore.getState();
      expect(state.geodesicPickArmed).toBe(false);
      expect(state.geodesicEndpoints).toEqual({});
      expect(state.geodesicNextSlot).toBe('start');
    });
  });

  describe('2. Shader Eclipse Contracts (INV2)', () => {
    it('adds moon transit eclipse uniforms safely to earthGround.frag.glsl while preserving all legacy uniforms', () => {
      const legacy = [
        'uDayMap',
        'uNightMap',
        'uSpecularMap',
        'uCloudsMap',
        'uSeasonMonth',
        'uSeaLevelKm',
        'uSeaLevelEnabled',
        'uThematicMode',
        'uCameraFilter',
        'uSolarIntensity',
        'uPhotometryTrueInverseSquare',
        'uSunglintBoost',
      ];
      for (const u of legacy) {
        expect(earthGroundFrag).toContain(u);
      }
      expect(earthGroundFrag).toContain('uEclipseMoonPosRadius');
      expect(earthGroundFrag).toContain('uEclipseUmbraPenumbra');
      expect(earthGroundFrag).toMatch(/up\.z\s*>\s*0\.5/);
      expect(earthGroundFrag).toMatch(/mp\.w\s*>\s*0\.0/);
    });

    it('adds copper-red lunar eclipse uniforms safely to rockyPlanet.frag.glsl with unbound 1.0 fallback', () => {
      expect(rockyPlanetFrag).toContain('uLunarEclipseDarkening');
      expect(rockyPlanetFrag).toContain('uLunarEclipseTint');
      expect(rockyPlanetFrag).toMatch(/uLunarEclipseDarkening\s*<=\s*0\.001/);
    });
  });

  describe('3. Planet, DwarfPlanets & Asteroid LOD/Cutaway/Exosphere/Eclipse Wiring (R6, INV1, INV2)', () => {
    it('wires LOD textures, InPlaceCutawayMesh surface textures, NATURALLY_MAGNETIZED_BODIES exosphere guard, multi-planet eclipses & geodesic picking in Planet.tsx', () => {
      const src = readSrc('entities/Planet/Planet.tsx');
      const requiredTokens = [
        'getPlanetMapDimensionsForLod',
        "isSelected ? 'closeup' : 'overview'",
        "isSelected ? 'high' : 'standard'",
        'surfaceTexture={rockyMaps?.albedo ?? outerWorldMaps?.albedoMap ?? surfaceTexture}',
        "cloudTexture={data.id === 'earth' ? earthCloudsMap : null}",
        'atmosphereColor={data.atmosphere?.color}',
        'oblateScale={unitOblateScale}',
        'NATURALLY_MAGNETIZED_BODIES',
        'NATURALLY_MAGNETIZED_BODIES.has(data.id)',
        'PLANET_SHADOW_MOONS',
        'computeLunarEclipse',
        'uLunarEclipseDarkening',
        'uLunarEclipseTint',
        'geodesicPickArmed',
        'pickGeodesicPoint',
        'localPointToLatLon',
      ];
      for (const tok of requiredTokens) {
        expect(src, `Planet.tsx missing ${tok}`).toContain(tok);
      }
      // Must not pass `?? []` or `?? {}` inside Zustand selector
      expect(src).not.toMatch(/usePlanetSandboxStore\(\s*\(?s\)?\s*=>[^)]*\?\?\s*(\[\]|\{\})/);
    });

    it('upgrades selected dwarf planets and asteroids to high-tier procedural maps without disposing shared cache textures', () => {
      const dwarfSrc = readSrc('entities/DwarfPlanets/DwarfPlanetsLayer.tsx');
      const asteroidSrc = readSrc('entities/Asteroids/TrojanKuiperLayer.tsx');

      expect(dwarfSrc).toContain("isSelected ? 'high' : 'standard'");
      expect(dwarfSrc).toContain('getOuterWorldMaps(profile.key');
      expect(dwarfSrc).not.toContain('albedoMap.dispose()');

      expect(asteroidSrc).toContain("isSelected ? 'high' : 'standard'");
      expect(asteroidSrc).toContain('getOuterWorldMaps(body.id');
      expect(asteroidSrc).not.toContain('albedoMap.dispose()');
    });
  });

  describe('4. TimeControls Live J2000 Date Badge (R6.a)', () => {
    it('displays astronomical date when J2000 mode is off and live J2000 epoch date when enabled', () => {
      render(<TimeControls />);
      const badge = screen.getByTestId('time-controls-date-badge');
      const defaultDate = badge.textContent?.trim() ?? '';
      expect(defaultDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);

      act(() => {
        usePlanetSandboxStore.getState().setEpochState(true, 1977, 232, 8, 20);
      });
      expect(screen.getByTestId('time-controls-date-badge').textContent?.trim()).toBe('1977-08-20');

      // Advancing simTime shifts date by simTime * 5.0 days
      act(() => {
        SimulationClock.getInstance().simulationTime = 2.0; // +10 days
        useAppStore.setState({ isPaused: false });
      });
      expect(screen.getByTestId('time-controls-date-badge').textContent?.trim()).toBe('1977-08-30');
    });
  });

  describe('5. TargetHUD Geodesic Profile Card, Interactive Picking & Grand Tour Transit Pill (R6.b, INV1)', () => {
    it('keeps en.planetScience & vi.planetScience keys synchronized with zero Vietnamese diacritics in en.ts', () => {
      const enScienceJson = JSON.stringify(en.planetScience);
      expect(/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(enScienceJson)).toBe(false);
      expect(Object.keys(en.planetScience).sort()).toEqual(
        Object.keys(viLocale.planetScience).sort()
      );
    });

    it('renders GeodesicElevationProfileCard, Pick A -> B toggle, and Reset button inside TargetHUD Atlas accordion', () => {
      useAppStore.setState({ targetId: 'mars' });
      render(<TargetHUD />);

      fireEvent.click(screen.getByTestId('planet-atlas-toggle'));
      fireEvent.click(screen.getByTestId('planet-ruler-toggle'));

      expect(usePlanetSandboxStore.getState().showGeodesicRuler).toBe(true);
      expect(screen.getByTestId('geodesic-elevation-profile-card')).toBeTruthy();

      const pickBtn = screen.getByTestId('planet-ruler-pick-btn');
      fireEvent.click(pickBtn);
      expect(usePlanetSandboxStore.getState().geodesicPickArmed).toBe(true);

      usePlanetSandboxStore.getState().pickGeodesicPoint('mars', { latDeg: 10, lonDeg: 20, elevationKm: 1.5 });
      usePlanetSandboxStore.getState().pickGeodesicPoint('mars', { latDeg: 10, lonDeg: 50, elevationKm: -1.0 });
      expect(usePlanetSandboxStore.getState().geodesicEndpoints.mars).toBeDefined();

      fireEvent.click(screen.getByTestId('planet-ruler-reset-btn'));
      expect(usePlanetSandboxStore.getState().geodesicEndpoints.mars).toBeUndefined();
      expect(usePlanetSandboxStore.getState().geodesicPickArmed).toBe(false);
    });

    it('shows transit status pill inside grand-tour-banner while Grand Tour camera is transitioning', () => {
      const cam = CameraManager.getInstance();
      const mockCam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 10000);
      cam.setCamera(mockCam);
      vi.spyOn(cam, 'flyTo').mockImplementation(() => {
        cam.state = 'TRANSITIONING';
      });

      const director = PlanetaryGrandTourDirector.getInstance();
      director.startTour(0);
      expect(director.isInTransit()).toBe(true);

      render(<TargetHUD />);
      expect(screen.getByTestId('grand-tour-banner')).toBeTruthy();
      expect(screen.getByTestId('grand-tour-transit-pill')).toBeTruthy();

      director.stopTour();
      cam.state = 'ORBIT';
    });
  });

  describe('6. Changelog Documentation', () => {
    it('documents Wave 39 overhaul under [Unreleased] in CHANGELOG.md', () => {
      const changelog = fs.readFileSync(path.join(REPO_ROOT, 'CHANGELOG.md'), 'utf8');
      expect(changelog).toMatch(/Wave 39/i);
    });
  });
});
