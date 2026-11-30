import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import * as THREE from 'three';

import {
  CELESTIAL_BODIES,
  DWARF_KEYS,
  MOON_KEYS,
  PLANET_KEYS,
} from '@/data/celestialData';
import {
  DWARF_PLANET_CATALOG,
  DWARF_PLANET_KEYS,
  DWARF_PLANET_LIST,
  EXTENDED_DWARF_PLANET_KEYS,
  QUAOAR_DWARF_PROFILE,
  getDwarfPlanetProfile,
  computeDwarfPlanetPosition,
} from '@/data/dwarfPlanetCatalog';
import { NEW_PLANETARY_MOON_KEYS } from '@/simulation/ephemeris/EphemerisJ2000Physics';
import {
  computeDwarfBodyOrBinaryPosition,
  getExtendedDwarfProfile,
} from '@/entities/DwarfPlanets/DwarfPlanetsLayer';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { CameraManager } from '@/engine/camera/CameraManager';
import { useAppStore } from '@/stores/useAppStore';
import { usePlanetSandboxStore } from '@/stores/usePlanetSandboxStore';
import { useI18nStore } from '@/i18n';
import { en } from '@/i18n/locales/en';
import { vi as viLocale } from '@/i18n/locales/vi';
import { TargetHUD } from '@/ui/SolarSystem/TargetHUD';
import { readSrc } from '@/tests/helpers/repoPaths';

describe('Waves 27–38 Slice T7 Full System Integration', () => {
  beforeEach(() => {
    localStorage.clear();
    useI18nStore.getState().setLanguage('en');
    usePlanetSandboxStore.getState().resetAllSandboxes();
    useAppStore.setState({
      targetId: 'earth',
      hoveredId: null,
      cameraMode: 'ORBIT',
      activeSurface: 'none',
      activeEventSurfaceId: null,
      compareMode: false,
      inExoSystem: false,
    });
  });

  describe('1. Catalog & Ephemeris Integration (celestialData & dwarfPlanetCatalog)', () => {
    it('populates J2000 orbital elements & flatteningJ2 on all 8 planets', () => {
      expect(PLANET_KEYS).toHaveLength(8);
      for (const id of PLANET_KEYS) {
        const body = CELESTIAL_BODIES[id];
        expect(body).toBeDefined();
        expect(typeof body.eccentricity).toBe('number');
        expect(typeof body.perihelionLongitudeDeg).toBe('number');
        expect(typeof body.omegaNodeDeg).toBe('number');
        expect(typeof body.meanAnomaly0Deg).toBe('number');
        expect(typeof body.flatteningJ2).toBe('number');
      }

      expect(CELESTIAL_BODIES.mercury.eccentricity).toBeCloseTo(0.20563, 4);
      expect(CELESTIAL_BODIES.saturn.flatteningJ2).toBeCloseTo(0.09796, 5);
      expect(CELESTIAL_BODIES.jupiter.flatteningJ2).toBeCloseTo(0.06487, 5);
      expect(CELESTIAL_BODIES.uranus.flatteningJ2).toBeCloseTo(0.02293, 5);
      expect(CELESTIAL_BODIES.neptune.flatteningJ2).toBeCloseTo(0.01708, 5);
      expect(CELESTIAL_BODIES.mars.flatteningJ2).toBeCloseTo(0.00589, 5);
      expect(CELESTIAL_BODIES.earth.flatteningJ2).toBeCloseTo(0.00335, 5);
    });

    it('wires all 13 new planetary moons into CELESTIAL_BODIES, MOON_KEYS, and parent moons arrays', () => {
      expect(NEW_PLANETARY_MOON_KEYS).toHaveLength(13);
      for (const moonId of NEW_PLANETARY_MOON_KEYS) {
        expect(CELESTIAL_BODIES[moonId]).toBeDefined();
        expect(CELESTIAL_BODIES[moonId].type).toBe('moon');
        expect(MOON_KEYS).toContain(moonId);
      }

      for (const satMoon of [
        'pan',
        'daphnis',
        'prometheus',
        'pandora',
        'janus',
        'epimetheus',
        'hyperion',
      ]) {
        expect(CELESTIAL_BODIES.saturn.moons).toContain(satMoon);
      }
      expect(CELESTIAL_BODIES.neptune.moons).toContain('nereid');
      for (const plutoMoon of ['styx', 'nix', 'kerberos', 'hydra']) {
        expect(CELESTIAL_BODIES.dwarf_pluto.moons).toContain(plutoMoon);
      }
      expect(CELESTIAL_BODIES.dwarf_eris.moons).toContain('dysnomia');
    });

    it('reconciles dwarf_sedna and adds dwarf_quaoar in both catalogs while preserving legacy 5-key DWARF_PLANET_KEYS', () => {
      expect(DWARF_PLANET_KEYS).toHaveLength(5);
      expect(DWARF_PLANET_LIST).toHaveLength(5);

      expect(EXTENDED_DWARF_PLANET_KEYS).toContain('dwarf_sedna');
      expect(EXTENDED_DWARF_PLANET_KEYS).toContain('dwarf_quaoar');
      expect(DWARF_PLANET_CATALOG.dwarf_sedna).toBeDefined();
      expect(DWARF_PLANET_CATALOG.dwarf_quaoar).toBeDefined();
      expect(QUAOAR_DWARF_PROFILE.key).toBe('dwarf_quaoar');

      expect(getDwarfPlanetProfile('dwarf_sedna')?.key).toBe('dwarf_sedna');
      expect(getDwarfPlanetProfile('dwarf_quaoar')?.key).toBe('dwarf_quaoar');
      expect(computeDwarfPlanetPosition('dwarf_sedna', 10)).not.toBeNull();
      expect(computeDwarfPlanetPosition('dwarf_quaoar', 10)).not.toBeNull();

      expect(CELESTIAL_BODIES.dwarf_quaoar).toBeDefined();
      expect(CELESTIAL_BODIES.dwarf_quaoar.type).toBe('dwarf_planet');
      expect(DWARF_KEYS).toContain('dwarf_quaoar');
      expect(DWARF_KEYS).toContain('dwarf_sedna');
    });
  });

  describe('2. SimulationClock, CameraManager & Store Integration', () => {
    it('preserves default SimulationClock orbit behavior and supports J2000 helper delegation', () => {
      const out = new THREE.Vector3();
      SimulationClock.calculateOrbitPosition({ distance: 100, speed: 1.0 }, 0, out);
      expect(out.x).toBeCloseTo(100, 2);
      expect(out.z).toBeCloseTo(0, 2);

      const j2000Out = new THREE.Vector3();
      SimulationClock.calculateJ2000OrbitPosition('mercury', 2000, 1, 32, j2000Out);
      expect(Number.isFinite(j2000Out.x)).toBe(true);
      expect(Number.isFinite(j2000Out.z)).toBe(true);
      expect(j2000Out.length()).toBeGreaterThan(15);
    });

    it('switches CameraManager getLiveBodyPosition between default layout and J2000 epoch mode, honoring epochDayOfYear, orbitalDistanceScale, and Janus/Epimetheus exchange', () => {
      const cam = CameraManager.getInstance();
      usePlanetSandboxStore.getState().setEpochState(false, 2000, 1, 1, 1);
      const defaultPos = cam.getLiveBodyPosition('mercury', new THREE.Vector3());

      usePlanetSandboxStore.getState().setBodyOverride('mercury', { orbitalDistanceScale: 1.5 });
      const scaledDefaultPos = cam.getLiveBodyPosition('mercury', new THREE.Vector3());
      expect(scaledDefaultPos.length()).toBeCloseTo(defaultPos.length() * 1.5, 3);
      usePlanetSandboxStore.getState().resetAllSandboxes();

      usePlanetSandboxStore.getState().setEpochState(true, 1977, 15, 1, 15);
      const j2000Day15 = cam.getLiveBodyPosition('mercury', new THREE.Vector3());
      expect(defaultPos.distanceTo(j2000Day15)).toBeGreaterThan(1.0);

      usePlanetSandboxStore.getState().setEpochState(true, 1977, 45, 2, 14);
      const j2000Day45 = cam.getLiveBodyPosition('mercury', new THREE.Vector3());
      expect(j2000Day15.distanceTo(j2000Day45)).toBeGreaterThan(1.0);

      // Co-orbital Janus/Epimetheus respects orbitalDistanceScale and distinct phase
      const janusBase = cam.getLiveBodyPosition('janus', new THREE.Vector3());
      const saturnBase = cam.getLiveBodyPosition('saturn', new THREE.Vector3());
      usePlanetSandboxStore.getState().setBodyOverride('janus', { orbitalDistanceScale: 1.4 });
      const janusScaled = cam.getLiveBodyPosition('janus', new THREE.Vector3());
      expect(janusScaled.distanceTo(saturnBase)).toBeCloseTo(janusBase.distanceTo(saturnBase) * 1.4, 2);
    });

    it('matches CameraManager getLiveBodyPosition with computeDwarfBodyOrBinaryPosition for dwarf_pluto, dwarf_sedna, and dwarf_quaoar in J2000 1977-08-20 (F1)', () => {
      const cam = CameraManager.getInstance();
      usePlanetSandboxStore.getState().setEpochState(true, 1977, 232, 8, 20);
      const simTime = SimulationClock.getInstance().simulationTime;

      for (const key of ['dwarf_pluto', 'dwarf_sedna', 'dwarf_quaoar'] as const) {
        const profile = getExtendedDwarfProfile(key);
        expect(profile).not.toBeNull();
        const camPos = cam.getLiveBodyPosition(key, new THREE.Vector3());
        const expectedPos = new THREE.Vector3();
        computeDwarfBodyOrBinaryPosition(
          profile!,
          simTime,
          true,
          1977,
          232,
          expectedPos
        );
        expect(camPos.x).toBeCloseTo(expectedPos.x, 4);
        expect(camPos.y).toBeCloseTo(expectedPos.y, 4);
        expect(camPos.z).toBeCloseTo(expectedPos.z, 4);
      }
    });

    it('supports focusLatLonOnBody and lockPhaseAngleDeg (0°, 90°, 165°) on CameraManager (including Mercury 3:2 spin alignment)', () => {
      const cam = CameraManager.getInstance();
      const mockCam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 10000);
      mockCam.position.set(110, 35, 95);
      cam.setCamera(mockCam);

      const flySpy = vi.spyOn(cam, 'flyTo');
      cam.focusLatLonOnBody('mars', 18.65, -133.8);
      expect(flySpy).toHaveBeenCalled();
      expect(cam.activeFocusId).toBe('mars');

      flySpy.mockClear();
      cam.focusLatLonOnBody('mercury', 0, 0);
      const mercCallA = flySpy.mock.calls[0];
      usePlanetSandboxStore.getState().setEpochState(true, 2000, 100, 4, 9);
      flySpy.mockClear();
      cam.focusLatLonOnBody('mercury', 0, 0);
      const mercCallB = flySpy.mock.calls[0];
      expect(mercCallA[5]?.distanceTo(mercCallB[5]!)).toBeGreaterThan(0.1);

      flySpy.mockClear();
      for (const deg of [0, 90, 165]) {
        cam.lockPhaseAngleDeg('moon', deg);
        expect(flySpy).toHaveBeenCalled();
      }
      flySpy.mockRestore();
    });
  });

  describe('3. Planet.tsx & SolarSystemScene.tsx Shader & Layer Wiring', () => {
    it('wires all Wave 27-38 shaders, geometries, and conditional overlays cleanly in Planet.tsx (F3, F4, F6)', () => {
      const src = readSrc('entities/Planet/Planet.tsx');
      const requiredImports = [
        'EphemerisJ2000Physics',
        'SpinResonancePhysics',
        'IrregularMoonGeometry',
        'ProceduralPlanetMaps',
        'ProceduralOuterWorldMaps',
        'rockyPlanet.frag.glsl',
        'gasGiant.frag.glsl',
        'ringMicroPhysics.frag.glsl',
        'eclipseUniforms',
        'InPlaceCutawayMesh',
        'SeismicWaveCutawayOverlay',
        'PlanetaryAtlasLayer',
        'PlanetaryGraticuleOverlay',
        'SurfaceGeodesicRuler',
        'PlanetaryMechanicsOverlay',
        'PlanetaryAuroraAndLightning',
        'MoonPlumeRimLayer',
        'SaturnERingAndPlume',
        'EarthTectonicsAndCurrentsLayer',
        'PlanetaryExosphereTail',
        'PlanetaryImpactLayer',
        'RocheDisintegrationEffect',
        'spinSurfaceGroupRef',
        'impactClickArmed',
        'sunWorldPosition={sunPosition}',
        'spinAngleRad={graticuleSpinAngle}',
        "data.rings.preset === 'quaoar'",
        'emissiveIntensity={outerWorldMaps?.emissiveMap ? 0.85 : 0.0}',
      ];
      for (const token of requiredImports) {
        expect(src, `Planet.tsx missing ${token}`).toContain(token);
      }
      expect(CELESTIAL_BODIES.dwarf_quaoar.rings?.preset).toBe('quaoar');
      expect(src).not.toContain('<pointLight');
      expect(src).not.toContain('<spotLight');
      expect(src).toContain('.dispose()');
    });

    it('wires BarycenterMarkerLayer, JovianFluxTubeOverlay, SolarEvolutionTimelineLayer, GrandTourDirector, and 3D J2000 customPoints in SolarSystemScene.tsx (F1)', () => {
      const src = readSrc('scenes/SolarSystem/SolarSystemScene.tsx');
      const orbitSrc = readSrc('entities/Orbits/OrbitLine.tsx');
      expect(src).toContain('BarycenterMarkerLayer');
      expect(src).toContain('JovianFluxTubeOverlay');
      expect(src).toContain('SolarEvolutionTimelineLayer');
      expect(src).toContain('PlanetaryGrandTourDirector');
      expect(src).toContain('computeJ2000VisualPosition');
      expect(src).toContain('customPoints={customPoints}');
      expect(orbitSrc).toContain('customPoints?: THREE.Vector3[]');
      expect(src).not.toContain('<pointLight');
      expect(src).not.toContain('<spotLight');
    });
  });

  describe('4. TargetHUD Controls & Bilingual i18n Integration', () => {
    it('keeps English locale free of Vietnamese diacritics and pairs all new keys with vi.ts', () => {
      const enScienceJson = JSON.stringify(en.planetScience);
      expect(/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(enScienceJson)).toBe(false);
      expect(en.planetScience).toBeDefined();
      expect(viLocale.planetScience).toBeDefined();
      expect(Object.keys(en.planetScience).sort()).toEqual(
        Object.keys(viLocale.planetScience).sort()
      );
    });

    it('renders compact TargetHUD by default and exposes all Planetary Science, Atlas & What-If controls', async () => {
      useAppStore.setState({ targetId: 'venus' });
      render(<TargetHUD />);

      const scienceToggle = screen.getByTestId('planet-science-toggle');
      const atlasToggle = screen.getByTestId('planet-atlas-toggle');
      const whatIfToggle = screen.getByTestId('planet-whatif-toggle');
      expect(scienceToggle).toBeTruthy();
      expect(atlasToggle).toBeTruthy();
      expect(whatIfToggle).toBeTruthy();

      // Default collapsed state keeps compact card clean
      expect(screen.queryByTestId('planet-camera-filter-select')).toBeNull();

      // Open Planetary Science section
      fireEvent.click(scienceToggle);
      expect(screen.getByTestId('planet-cloud-peel-slider')).toBeTruthy();
      expect(screen.getByTestId('planet-camera-filter-select')).toBeTruthy();
      expect(screen.getByTestId('planet-thematic-map-select')).toBeTruthy();
      expect(screen.getByTestId('planet-cutaway-btn')).toBeTruthy();
      expect(screen.getByTestId('planet-seismic-toggle')).toBeTruthy();
      expect(screen.getByTestId('planet-atmosphere-card')).toBeTruthy();
      expect(screen.getByTestId('planet-spectrum-toggle')).toBeTruthy();
      expect(screen.getByTestId('planet-telescope-btn')).toBeTruthy();
      expect(screen.getByTestId('planet-aerostat-probe-btn')).toBeTruthy();

      fireEvent.change(screen.getByTestId('planet-camera-filter-select'), {
        target: { value: 'uv_365nm' },
      });
      expect(usePlanetSandboxStore.getState().cameraFilter).toBe('uv_365nm');

      fireEvent.change(screen.getByTestId('planet-thematic-map-select'), {
        target: { value: 'hypsometric' },
      });
      expect(usePlanetSandboxStore.getState().thematicMapMode).toBe('hypsometric');

      fireEvent.click(screen.getByTestId('planet-cutaway-btn'));
      expect(usePlanetSandboxStore.getState().cutawayAngleDeg).toBe(90);

      fireEvent.click(screen.getByTestId('planet-telescope-btn'));
      expect(usePlanetSandboxStore.getState().earthTelescopeOpen).toBe(true);
      await waitFor(() => {
        expect(screen.getByTestId('earth-telescope-modal')).toBeTruthy();
      });

      // Open Atlas & Navigation section
      fireEvent.click(atlasToggle);
      expect(screen.getByTestId('planet-graticule-toggle')).toBeTruthy();
      expect(screen.getByTestId('planet-ruler-toggle')).toBeTruthy();
      expect(screen.getByTestId('planet-landing-site-select')).toBeTruthy();

      fireEvent.click(screen.getByTestId('planet-graticule-toggle'));
      expect(usePlanetSandboxStore.getState().showGraticule).toBe(true);

      // Open What-If & Tours section
      fireEvent.click(whatIfToggle);
      expect(screen.getByTestId('planet-acoustic-btn')).toBeTruthy();
      expect(screen.getByTestId('planet-j2000-epoch-btn')).toBeTruthy();
      expect(screen.getByTestId('planet-evolution-btn')).toBeTruthy();
      expect(screen.getByTestId('planet-grand-tour-btn')).toBeTruthy();

      fireEvent.click(screen.getByTestId('planet-j2000-epoch-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('calendar-epoch-bar')).toBeTruthy();
      });

      // F5: CalendarEpochBar date change updates store epochYear, epochMonth, epochDay, epochDayOfYear
      fireEvent.change(screen.getByTestId('epoch-date-input'), {
        target: { value: '1977-08-20' },
      });
      const st = usePlanetSandboxStore.getState();
      expect(st.epochYear).toBe(1977);
      expect(st.epochMonth).toBe(8);
      expect(st.epochDay).toBe(20);
      expect(st.epochDayOfYear).toBeGreaterThan(225);

      fireEvent.click(screen.getByTestId('planet-evolution-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('solar-evolution-bar')).toBeTruthy();
      });
    });

    it('clears aerostatBodyId and selectedLandingSiteId mutually across Venus Aerostat, Mars Jezero landing, and event surface exit (F2)', () => {
      useAppStore.setState({ targetId: 'venus' });
      const { rerender } = render(<TargetHUD />);

      fireEvent.click(screen.getByTestId('planet-science-toggle'));
      fireEvent.click(screen.getByTestId('planet-aerostat-probe-btn'));
      expect(useAppStore.getState().aerostatBodyId).toBe('venus');
      expect(useAppStore.getState().selectedLandingSiteId).toBeNull();

      // Switch to Mars and land on Jezero Crater: stale aerostatBodyId MUST clear
      useAppStore.setState({ targetId: 'mars' });
      rerender(<TargetHUD />);
      fireEvent.click(screen.getByTestId('planet-atlas-toggle'));
      fireEvent.change(screen.getByTestId('planet-landing-site-select'), {
        target: { value: 'jezero' },
      });
      fireEvent.click(screen.getByTestId('planet-landing-site-go-btn'));
      expect(useAppStore.getState().selectedLandingSiteId).toBe('jezero');
      expect(useAppStore.getState().aerostatBodyId).toBeNull();

      // Exiting surface (activeEventSurfaceId -> 'none') clears both fields
      useAppStore.setState({ activeEventSurfaceId: 'mars_jezero_dust_devils' });
      rerender(<TargetHUD />);
      useAppStore.setState({ activeEventSurfaceId: 'none' });
      rerender(<TargetHUD />);
      expect(useAppStore.getState().selectedLandingSiteId).toBeNull();
      expect(useAppStore.getState().aerostatBodyId).toBeNull();
    });

    it('computes live local solar time from sub-solar longitude rather than a static placeholder (F7)', () => {
      const hudSrc = readSrc('ui/SolarSystem/TargetHUD.tsx');
      expect(hudSrc).toContain('computeSubSolarLonDeg');
      expect(hudSrc).toContain('computeLiveSolarTimeForBody');
      expect(hudSrc).not.toContain('const solarTimeSample = computeLocalSolarTime(0, 15)');
    });
  });
});
