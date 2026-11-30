import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import * as THREE from 'three';

import {
  J2000_ORBITAL_ELEMENTS,
  J2000_PLANET_KEYS,
  J2000_DWARF_KEYS,
  NEW_PLANETARY_MOONS,
  NEW_PLANETARY_MOON_KEYS,
  QUAOAR_DWARF_PROFILE,
  QUAOAR_CELESTIAL_ENTRY,
  HISTORIC_EPOCH_PRESETS,
  MIN_CALENDAR_YEAR,
  MAX_CALENDAR_YEAR,
  solveKeplerElliptical,
  calendarToJulianDate,
  julianDateToCalendar,
  yearAndDayToJulianDate,
  computeKeplerianOrbitState,
  computeJ2000VisualPosition,
} from '@/simulation/ephemeris/EphemerisJ2000Physics';
import {
  MERCURY_ORBITAL_PERIOD_DAYS,
  MOON_LIBRATION_PERIOD_DAYS,
  computeMercurySpinState,
  computeMoonLibration,
  computeHyperionChaoticTumble,
  computeJanusEpimetheusExchange,
  getOblateBodyScale,
} from '@/simulation/ephemeris/SpinResonancePhysics';
import {
  IRREGULAR_MOON_IDS,
  getIrregularMoonGeometry,
  disposeIrregularMoonGeometries,
  measureRadialDeviationRatio,
} from '@/entities/Planet/IrregularMoonGeometry';
import {
  computeBarycenterSystems,
  BarycenterMarkerLayer,
} from '@/entities/Orbits/BarycenterMarkerLayer';
import { CalendarEpochBar } from '@/ui/SolarSystem/CalendarEpochBar';
import {
  SOLAR_EVOLUTION_ERAS,
  SOLAR_EVOLUTION_ERA_IDS,
  evaluateSolarEvolutionEra,
  SolarEvolutionTimelineLayer,
} from '@/scenes/SolarSystem/SolarEvolutionTimelineLayer';
import { SolarEvolutionBar } from '@/ui/SolarSystem/SolarEvolutionBar';
import { useI18nStore } from '@/i18n';
import { readSrc } from '@/tests/helpers/repoPaths';

describe('Waves 27–38 Slice T1: J2000 Ephemeris, Spin Resonance, Irregular Moons & Solar Evolution', () => {
  beforeEach(() => {
    useI18nStore.getState().setLanguage('en');
  });

  afterEach(() => {
    disposeIrregularMoonGeometries();
  });

  describe('R1 & R1.a: J2000 6-Element Keplerian Table, 13 New Moons, Quaoar & Mercury Speed/Spin', () => {
    it('provides complete J2000 6-element orbital table for all 8 planets and 7 dwarf planets including dwarf_quaoar', () => {
      expect(J2000_PLANET_KEYS).toHaveLength(8);
      for (const key of J2000_PLANET_KEYS) {
        const el = J2000_ORBITAL_ELEMENTS[key];
        expect(el).toBeDefined();
        expect(el.a).toBeGreaterThan(0);
        expect(el.e).toBeGreaterThanOrEqual(0);
        expect(el.e).toBeLessThan(1);
        expect(Number.isFinite(el.i)).toBe(true);
        expect(Number.isFinite(el.omegaNodeDeg)).toBe(true);
        expect(Number.isFinite(el.omegaPeriDeg)).toBe(true);
        expect(Number.isFinite(el.meanAnomaly0Deg)).toBe(true);
        expect(Number.isFinite(el.flatteningJ2)).toBe(true);
      }

      const expectedDwarfs = [
        'dwarf_ceres',
        'dwarf_pluto',
        'dwarf_haumea',
        'dwarf_makemake',
        'dwarf_eris',
        'dwarf_sedna',
        'dwarf_quaoar',
      ];
      for (const dKey of expectedDwarfs) {
        expect(J2000_DWARF_KEYS).toContain(dKey);
        const el = J2000_ORBITAL_ELEMENTS[dKey];
        expect(el).toBeDefined();
        expect(el.a).toBeGreaterThan(2);
      }

      expect(QUAOAR_DWARF_PROFILE.key).toBe('dwarf_quaoar');
      expect(QUAOAR_DWARF_PROFILE.hasRing).toBe(true);
      expect(QUAOAR_CELESTIAL_ENTRY.id).toBe('dwarf_quaoar');
      expect(QUAOAR_CELESTIAL_ENTRY.type).toBe('dwarf_planet');
    });

    it('exports full CelestialBodyData-compatible entries for all 13 new moons', () => {
      const expectedMoons = [
        'hyperion',
        'pan',
        'daphnis',
        'prometheus',
        'pandora',
        'janus',
        'epimetheus',
        'nereid',
        'styx',
        'nix',
        'kerberos',
        'hydra',
        'dysnomia',
      ];
      expect(NEW_PLANETARY_MOON_KEYS).toHaveLength(13);
      for (const id of expectedMoons) {
        const moon = NEW_PLANETARY_MOONS[id];
        expect(moon).toBeDefined();
        expect(moon.id).toBe(id);
        expect(moon.type).toBe('moon');
        expect(moon.parentPlanetId).toBeTruthy();
        expect(moon.visualRadius).toBeGreaterThan(0);
        expect(moon.visualDistance).toBeGreaterThan(0);
        expect(moon.nameVi).toBeTruthy();
        expect(moon.nameEn).toBeTruthy();
      }
    });

    it('R1.a: proves Mercury (e=0.2056) perihelion speed is >= 45% faster than aphelion, 3:2 spin achieves 3 rotations in 2 orbits with retrograde solar wobble, and Saturn J2 oblateness gives y-scale 0.90204', () => {
      // Check Newton-Raphson Kepler residual M = E - e * sin(E)
      for (const M of [0, 0.5, 1.7, Math.PI, -2.1]) {
        const E = solveKeplerElliptical(M, 0.20563);
        expect(Math.abs(M - (E - 0.20563 * Math.sin(E)))).toBeLessThan(1e-8);
      }

      // Find Mercury perihelion (E ≈ 0) and aphelion (E ≈ PI) over 1 Mercury year (~88 days)
      let minR = Infinity;
      let maxR = -Infinity;
      let periSpeed = 0;
      let aphSpeed = 0;
      for (let d = 0; d < 88; d += 0.25) {
        const jd = 2451545.0 + d;
        const state = computeKeplerianOrbitState('mercury', jd);
        if (state.radiusAU < minR) {
          minR = state.radiusAU;
          periSpeed = state.orbitalVelocityKmS;
        }
        if (state.radiusAU > maxR) {
          maxR = state.radiusAU;
          aphSpeed = state.orbitalVelocityKmS;
        }
      }
      expect(periSpeed).toBeGreaterThanOrEqual(aphSpeed * 1.45);

      // Also verify visual 3D speed ratio along computeJ2000VisualPosition
      const outA = new THREE.Vector3();
      const outB = new THREE.Vector3();
      let maxVisSpeed = 0;
      let minVisSpeed = Infinity;
      const dtDays = 0.05;
      for (let d = 1; d <= 90; d += 0.5) {
        computeJ2000VisualPosition('mercury', 2000, d, 32, outA);
        computeJ2000VisualPosition('mercury', 2000, d + dtDays, 32, outB);
        const v = outA.distanceTo(outB) / dtDays;
        if (v > maxVisSpeed) maxVisSpeed = v;
        if (v < minVisSpeed) minVisSpeed = v;
      }
      expect(maxVisSpeed).toBeGreaterThanOrEqual(minVisSpeed * 1.45);

      // Mercury 3:2 spin-orbit resonance: 3 rotations over 2 orbital periods + perihelion retrograde sun wobble
      const spin0 = computeMercurySpinState(0, 0.20563);
      const spin2Orbits = computeMercurySpinState(2 * MERCURY_ORBITAL_PERIOD_DAYS, 0.20563);
      expect(spin2Orbits.rotationsCompleted - spin0.rotationsCompleted).toBeCloseTo(3.0, 6);
      expect(spin0.isSolarRetrogradeWobble).toBe(true); // At perihelion M=0, dν/dt > 1.5*n

      // J2 Oblateness scaling
      const saturnScale = getOblateBodyScale('saturn', 1);
      expect(saturnScale[0]).toBeCloseTo(1, 5);
      expect(saturnScale[1]).toBeCloseTo(0.90204, 5);
      expect(saturnScale[2]).toBeCloseTo(1, 5);

      expect(getOblateBodyScale('jupiter', 1)[1]).toBeCloseTo(1 - 0.06487, 5);
      expect(getOblateBodyScale('uranus', 1)[1]).toBeCloseTo(1 - 0.02293, 5);
      expect(getOblateBodyScale('neptune', 1)[1]).toBeCloseTo(1 - 0.01708, 5);
    });
  });

  describe('R1.b: Moon Libration (±7.9°, ±6.7°), Chaotic/Co-orbital Moons, Barycenters & Irregular Geometries', () => {
    it('achieves Moon optical libration (±7.9° lon, ±6.7° lat) over 27.3 days', () => {
      let minLon = Infinity;
      let maxLon = -Infinity;
      let minLat = Infinity;
      let maxLat = -Infinity;
      for (let t = 0; t <= MOON_LIBRATION_PERIOD_DAYS; t += 0.1) {
        const lib = computeMoonLibration(t);
        if (lib.longitudeDeg < minLon) minLon = lib.longitudeDeg;
        if (lib.longitudeDeg > maxLon) maxLon = lib.longitudeDeg;
        if (lib.latitudeDeg < minLat) minLat = lib.latitudeDeg;
        if (lib.latitudeDeg > maxLat) maxLat = lib.latitudeDeg;
      }
      expect(maxLon).toBeGreaterThanOrEqual(7.85);
      expect(minLon).toBeLessThanOrEqual(-7.85);
      expect(maxLat).toBeGreaterThanOrEqual(6.65);
      expect(minLat).toBeLessThanOrEqual(-6.65);
    });

    it('computes Hyperion chaotic tumble, Janus-Epimetheus horseshoe swap & true barycenter offsets', () => {
      const t1 = computeHyperionChaoticTumble(10);
      const t2 = computeHyperionChaoticTumble(27);
      expect(Number.isFinite(t1.pitchRad)).toBe(true);
      expect(t1.yawRad).not.toBeCloseTo(t2.yawRad, 2);

      const j0 = computeJanusEpimetheusExchange(0);
      const jHalf = computeJanusEpimetheusExchange(1461); // ~4 years later -> swapped tracks
      expect(j0.janusRadiusScale).not.toBeCloseTo(jHalf.janusRadiusScale, 3);
      expect(j0.epimetheusRadiusScale).not.toBeCloseTo(jHalf.epimetheusRadiusScale, 3);

      const bary = computeBarycenterSystems(0);
      expect(bary.earthMoon.offsetKm).toBeCloseTo(4671, 0);
      expect(bary.sunJupiter.offsetSolarRadii).toBeCloseTo(1.07, 2);
      expect(bary.plutoCharon.isExternalToPrimary).toBe(true);
    });

    it('R1.b: builds procedural irregular geometries for phobos, deimos, amalthea, proteus, mimas, iapetus, hyperion, bennu with >10% radial deviation and clean dispose()', () => {
      const expectedIds = ['phobos', 'deimos', 'amalthea', 'proteus', 'mimas', 'iapetus', 'hyperion', 'bennu'];
      for (const id of expectedIds) {
        expect(IRREGULAR_MOON_IDS).toContain(id);
        const geo = getIrregularMoonGeometry(id);
        expect(geo).toBeInstanceOf(THREE.BufferGeometry);
        expect(geo.getAttribute('position').count).toBeGreaterThan(100);
      }

      expect(measureRadialDeviationRatio(getIrregularMoonGeometry('phobos'))).toBeGreaterThan(0.1);
      expect(measureRadialDeviationRatio(getIrregularMoonGeometry('iapetus'))).toBeGreaterThan(0.1);
      expect(measureRadialDeviationRatio(getIrregularMoonGeometry('bennu'))).toBeGreaterThan(0.1);

      const spy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
      disposeIrregularMoonGeometries();
      expect(spy).toHaveBeenCalled();
      spy.mockRestore();
    });
  });

  describe('R1.c (neg): Clamping Out-of-Range Dates, NaN/Negative/>=1 Eccentricity & Historic Presets', () => {
    it('clamps calendar dates to [1900, 2100] and eccentricity to [0, 0.999] returning finite non-NaN coordinates', () => {
      expect(MIN_CALENDAR_YEAR).toBe(1900);
      expect(MAX_CALENDAR_YEAR).toBe(2100);

      // Out-of-range dates
      const jdEarly = calendarToJulianDate(1400, -5, 99);
      const jdLate = calendarToJulianDate(2999, 15, 45);
      const calEarly = julianDateToCalendar(jdEarly);
      const calLate = julianDateToCalendar(jdLate);
      expect(calEarly.year).toBe(1900);
      expect(calLate.year).toBe(2100);
      expect(Number.isFinite(jdEarly)).toBe(true);
      expect(Number.isFinite(jdLate)).toBe(true);

      // Invalid Julian Date roundtrip
      const calNaN = julianDateToCalendar(Number.NaN);
      expect(calNaN.year).toBeGreaterThanOrEqual(1900);
      expect(calNaN.year).toBeLessThanOrEqual(2100);

      // Invalid eccentricities in Kepler solver
      for (const badE of [Number.NaN, Number.POSITIVE_INFINITY, -0.5, 1.0, 2.7]) {
        const E = solveKeplerElliptical(1.25, badE);
        expect(Number.isFinite(E)).toBe(true);
      }
      expect(Number.isFinite(solveKeplerElliptical(Number.NaN, 0.2))).toBe(true);

      // Out-of-range calendar year & day in visual position
      const out = new THREE.Vector3();
      computeJ2000VisualPosition('mercury', 1200, 999, 32, out);
      expect(Number.isFinite(out.x)).toBe(true);
      expect(Number.isFinite(out.y)).toBe(true);
      expect(Number.isFinite(out.z)).toBe(true);

      computeJ2000VisualPosition('dwarf_sedna', 2500, Number.NaN, 460, out);
      expect(Number.isFinite(out.x)).toBe(true);
      expect(Number.isFinite(out.y)).toBe(true);
      expect(Number.isFinite(out.z)).toBe(true);

      // Unknown body returns finite zero vector
      computeJ2000VisualPosition('unknown_body', 2026, 100, 50, out);
      expect(out.length()).toBe(0);

      // Historic presets check
      const presetIds = HISTORIC_EPOCH_PRESETS.map((p) => p.id);
      expect(presetIds).toEqual(
        expect.arrayContaining(['today', 'grand_tour_1977', 'sl9_impact_1994', 'mars_opposition_2003', 'cassini_2004'])
      );
      expect(yearAndDayToJulianDate(2000, 1)).toBeCloseTo(2451545.0, 0);
    });
  });

  describe('R8 (P83) & UI/Scene Hygiene: 5-Era Solar Evolution, CalendarEpochBar & Zero Dynamic Lights', () => {
    it('defines all 5 solar evolution eras across 4.6B years and evaluates each deterministically', () => {
      expect(SOLAR_EVOLUTION_ERA_IDS).toEqual([
        'protoplanetary',
        'theia_impact',
        'grand_tack',
        'present',
        'red_giant',
      ]);
      expect(SOLAR_EVOLUTION_ERAS).toHaveLength(5);

      const proto = evaluateSolarEvolutionEra('protoplanetary');
      const redGiant = evaluateSolarEvolutionEra('red_giant');
      expect(proto.timeBillionYears).toBeLessThan(-4);
      expect(proto.diskOpacity).toBeGreaterThan(0.4);
      expect(redGiant.timeBillionYears).toBeGreaterThan(4);
      expect(redGiant.sunScale).toBeGreaterThan(3);
    });

    it('renders CalendarEpochBar & SolarEvolutionBar cleanly in en and vi and triggers callbacks', () => {
      const onEpochChange = vi.fn();
      const firstView = render(
        React.createElement(CalendarEpochBar, {
          visible: true,
          enabled: true,
          year: 2004,
          month: 7,
          day: 1,
          onEpochChange,
        })
      );
      fireEvent.click(screen.getByTestId('epoch-preset-grand_tour_1977'));
      expect(onEpochChange).toHaveBeenCalledWith(
        expect.objectContaining({ presetId: 'grand_tour_1977', year: 1977 })
      );
      firstView.unmount();

      useI18nStore.getState().setLanguage('vi');
      const onSelectEra = vi.fn();
      render(
        React.createElement(SolarEvolutionBar, {
          visible: true,
          activeEra: 'present',
          onSelectEra,
        })
      );
      fireEvent.click(screen.getByTestId('solar-era-red_giant'));
      expect(onSelectEra).toHaveBeenCalledWith('red_giant');
    });

    it('enforces zero dynamic PointLight/SpotLight and explicit .dispose() cleanup in all new T1 3D modules', () => {
      for (const rel of [
        'entities/Orbits/BarycenterMarkerLayer.tsx',
        'entities/Planet/IrregularMoonGeometry.ts',
        'scenes/SolarSystem/SolarEvolutionTimelineLayer.tsx',
      ]) {
        const src = readSrc(rel);
        expect(src).not.toMatch(/PointLight|SpotLight|<pointLight|<spotLight/);
        expect(src).toContain('.dispose()');
      }
      expect(BarycenterMarkerLayer).toBeTypeOf('function');
      expect(SolarEvolutionTimelineLayer).toBeTypeOf('function');
    });
  });
});
