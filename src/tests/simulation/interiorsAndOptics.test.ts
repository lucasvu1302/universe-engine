import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

import {
  PLANETARY_INTERIORS_DATA,
  REQUIRED_INTERIOR_BODY_IDS,
  getPlanetaryInteriorProfile,
  getHeatFluxComparison,
} from '@/data/planetaryInteriorsData';
import {
  clampInPlaceCutawayAngle,
  computeCutawayLayerRadii,
  resolveSafeSunDirection,
  InPlaceCutawayMesh,
} from '@/entities/Planet/InPlaceCutawayMesh';
import {
  evaluateSeismicRayPath,
  SeismicWaveCutawayOverlay,
} from '@/entities/Planet/SeismicWaveCutawayOverlay';
import {
  ATMOSPHERE_MILESTONES,
  sampleAtmosphereProfile,
  sampleAtmosphereSeries,
} from '@/data/planetaryAtmosphereData';
import { PlanetAtmosphereProfileCard } from '@/ui/SolarSystem/PlanetAtmosphereProfileCard';
import spacecraftFilterChunk from '@/shaders/spacecraftFilterChunk.glsl';
import {
  TELESCOPE_EYEPIECE_PRESETS,
  computeApparentSkyMetrics,
} from '@/simulation/ephemeris/ApparentSkyPhysics';
import { EarthTelescopeModal } from '@/ui/Modals/EarthTelescopeModal';
import {
  SPECTRAL_SPECIES_LIST,
  PLANETARY_SPECTRA,
  getPlanetarySpectrum,
  sampleSpectrumCurve,
} from '@/data/planetarySpectraData';
import { PlanetSpectrumCard } from '@/ui/SolarSystem/PlanetSpectrumCard';
import {
  computeHillSphereRadii,
  computeRocheLimits,
  computeMercuryPerihelionRosette,
  computeKeplerEqualAreaSectors,
  computeRadiationDoseMSvPerDay,
  PlanetaryMechanicsOverlay,
} from '@/entities/Planet/PlanetaryMechanicsOverlay';
import { useI18nStore } from '@/i18n';
import { readSrc } from '@/tests/helpers/repoPaths';

describe('Waves 27-38 Slice T4: Planetary Interiors, Atmospheres, Optics & Mechanics (P50..P63)', () => {
  beforeEach(() => {
    useI18nStore.setState({ language: 'en' });
  });

  describe('R4: 25+ Planetary Interiors, Heat Flux, Tidal Flex & In-Place Cutaway (P50, P52, P55, P56)', () => {
    it('provides full interior layers, convection plumes, core dynamo, heat flux and tidal flex for all 25 required bodies', () => {
      expect(REQUIRED_INTERIOR_BODY_IDS).toHaveLength(25);
      for (const bodyId of REQUIRED_INTERIOR_BODY_IDS) {
        const profile = PLANETARY_INTERIORS_DATA[bodyId];
        expect(profile, `Missing interior profile for ${bodyId}`).toBeDefined();
        expect(profile.id).toBe(bodyId);
        expect(profile.radiusKm).toBeGreaterThan(0);
        expect(profile.layers.length).toBeGreaterThanOrEqual(3);

        let prevOuter = 0;
        for (const layer of profile.layers) {
          expect(layer.outerRadiusNorm).toBeGreaterThan(prevOuter);
          expect(layer.outerRadiusNorm).toBeLessThanOrEqual(1.0);
          expect(layer.nameEn.length).toBeGreaterThan(0);
          expect(layer.nameVi.length).toBeGreaterThan(0);
          prevOuter = layer.outerRadiusNorm;
        }
        expect(prevOuter).toBeCloseTo(1.0, 2);

        expect(profile.convectionPlumes).toBeDefined();
        expect(typeof profile.convectionPlumes.active).toBe('boolean');
        expect(profile.dynamo).toBeDefined();
        expect(typeof profile.dynamo.active).toBe('boolean');
        expect(Number.isFinite(profile.heatFlux.internalToSolarRatio)).toBe(true);
        expect(profile.tidalHeating).toBeDefined();
        expect(Number.isFinite(profile.tidalHeating.powerGW)).toBe(true);
      }

      // Bonus dwarf_quaoar support
      expect(getPlanetaryInteriorProfile('dwarf_quaoar').id).toBe('dwarf_quaoar');
    });

    it('captures key physical signatures: Mercury 85% iron core, Neptune 2.61x vs Uranus 1.06x heat flux, and Io tidal flex', () => {
      const mercury = getPlanetaryInteriorProfile('mercury');
      const outerCoreRadius = Math.max(
        ...mercury.layers.filter((l) => l.id.includes('core')).map((l) => l.outerRadiusNorm)
      );
      expect(outerCoreRadius).toBeCloseTo(0.85, 1);

      const neptuneFlux = getHeatFluxComparison('neptune');
      const uranusFlux = getHeatFluxComparison('uranus');
      expect(neptuneFlux.internalToSolarRatio).toBeCloseTo(2.61, 2);
      expect(uranusFlux.internalToSolarRatio).toBeCloseTo(1.06, 2);
      expect(neptuneFlux.internalToSolarRatio).toBeGreaterThan(uranusFlux.internalToSolarRatio * 2);

      const io = getPlanetaryInteriorProfile('io');
      const enceladus = getPlanetaryInteriorProfile('enceladus');
      expect(io.tidalHeating.active).toBe(true);
      expect(io.tidalHeating.flexAmplitudeNorm).toBeGreaterThan(0);
      expect(enceladus.tidalHeating.active).toBe(true);
    });

    it('supports 0 / 90 / 180 degree in-place cutaway angles and layer radii computation', () => {
      expect(clampInPlaceCutawayAngle(0)).toBe(0);
      expect(clampInPlaceCutawayAngle(90)).toBe(90);
      expect(clampInPlaceCutawayAngle(180)).toBe(180);
      expect(clampInPlaceCutawayAngle(Number.NaN)).toBe(90);

      const radii = computeCutawayLayerRadii('earth', 3.5);
      expect(radii.length).toBeGreaterThanOrEqual(4);
      expect(radii[radii.length - 1].outerWorldRadius).toBeCloseTo(3.5, 4);
      expect(typeof InPlaceCutawayMesh).toBe('function');

      const zeroSafe = resolveSafeSunDirection([0, 0, 0]);
      expect(Number.isFinite(zeroSafe.x)).toBe(true);
      expect(Number.isFinite(zeroSafe.y)).toBe(true);
      expect(Number.isFinite(zeroSafe.z)).toBe(true);
      expect(zeroSafe.length()).toBeCloseTo(1.0, 5);

      const nanSafe = resolveSafeSunDirection([Number.NaN, 0, 0]);
      expect(Number.isFinite(nanSafe.x)).toBe(true);
      expect(nanSafe.length()).toBeCloseTo(1.0, 5);

      const cutawaySrc = readSrc('entities/Planet/InPlaceCutawayMesh.tsx');
      expect(cutawaySrc).toContain('length(uSunDir) > 0.0001');
      expect(cutawaySrc).toContain('sunWorldPosition');
    });
  });

  describe('R4.a: Seismic P/S Wave Core Refraction & Shadow Zone (P51) + Atmosphere 0..600 km Profile (P53, P54)', () => {
    it('proves P-wave core refraction and S-wave liquid-outer-core shadow zone (103..180 deg) for earth, moon, and mars', () => {
      for (const bodyId of ['earth', 'moon', 'mars'] as const) {
        const direct = evaluateSeismicRayPath(bodyId, 0, 45);
        expect(direct.pWavePresent).toBe(true);
        expect(direct.sWavePresent).toBe(true);
        expect(direct.sWaveBlocked).toBe(false);
        expect(direct.sWaveShadowZone).toBe(false);
        expect(direct.pointsP.length).toBeGreaterThanOrEqual(2);
        expect(direct.pointsS.length).toBeGreaterThanOrEqual(2);

        const shadow120 = evaluateSeismicRayPath(bodyId, 0, 120);
        expect(shadow120.angularDistanceDeg).toBeCloseTo(120, 2);
        expect(shadow120.sWaveBlocked).toBe(true);
        expect(shadow120.sWaveShadowZone).toBe(true);
        expect(shadow120.sWavePresent).toBe(false);

        const antipode = evaluateSeismicRayPath(bodyId, 10, 175);
        expect(antipode.angularDistanceDeg).toBeCloseTo(165, 2);
        expect(antipode.sWaveBlocked).toBe(true);
        expect(antipode.pWavePresent).toBe(true);
        expect(antipode.pWaveRefracted).toBe(true);
      }
      expect(typeof SeismicWaveCutawayOverlay).toBe('function');
    });

    it('samples Venus 54 km aerostat habitable zone ([0.4, 1.2] bar, [-10, 50] C vs 464 C surface) and Earth Armstrong Limit', () => {
      const venusSurface = sampleAtmosphereProfile('venus', 0);
      expect(venusSurface.tempC).toBeGreaterThan(430);
      expect(venusSurface.pressureBar).toBeGreaterThan(85);

      const venus54 = sampleAtmosphereProfile('venus', 54);
      expect(venus54.pressureBar).toBeGreaterThanOrEqual(0.4);
      expect(venus54.pressureBar).toBeLessThanOrEqual(1.2);
      expect(venus54.tempC).toBeGreaterThanOrEqual(-10);
      expect(venus54.tempC).toBeLessThanOrEqual(50);
      expect(venus54.tempK).toBeCloseTo(venus54.tempC + 273.15, 1);
      expect(venus54.densityKgM3).toBeGreaterThan(0);
      expect(venus54.soundSpeedMs).toBeGreaterThan(200);
      expect(venus54.cloudDeckLabel.length).toBeGreaterThan(0);

      const armstrong = ATMOSPHERE_MILESTONES.find((m) => m.id === 'armstrong_limit');
      const oneBar = ATMOSPHERE_MILESTONES.find((m) => m.id === 'one_bar');
      expect(armstrong?.pressureBar).toBeCloseTo(0.0618, 4);
      expect(oneBar?.pressureBar).toBeCloseTo(1.0, 2);

      const series = sampleAtmosphereSeries('earth', 20);
      expect(series[0].altitudeKm).toBe(0);
      expect(series[series.length - 1].altitudeKm).toBe(600);
    });

    it('renders PlanetAtmosphereProfileCard interactively in both vi and en', () => {
      const { rerender } = render(
        React.createElement(PlanetAtmosphereProfileCard, {
          bodyId: 'venus',
          initialAltitudeKm: 54,
          language: 'en',
        })
      );
      expect(screen.getByTestId('atmosphere-profile-card')).toBeInTheDocument();
      expect(screen.getByText(/Armstrong Limit/i)).toBeInTheDocument();

      const slider = screen.getByTestId('atmosphere-altitude-slider') as HTMLInputElement;
      fireEvent.change(slider, { target: { value: '0' } });
      expect(slider.value).toBe('0');

      rerender(
        React.createElement(PlanetAtmosphereProfileCard, {
          bodyId: 'venus',
          initialAltitudeKm: 54,
          language: 'vi',
        })
      );
      expect(screen.getByText(/Cắt dọc Khí quyển/i)).toBeInTheDocument();
    });
  });

  describe('R5 & R5.a: Spacecraft Filters, Earth Telescope Eyepiece, Spectra & Radiation Belts (P58..P63)', () => {
    it('defines all 6 spacecraft camera filters in spacecraftFilterChunk.glsl without unsafe GLSL calls', () => {
      expect(spacecraftFilterChunk).toContain('applySpacecraftFilter');
      expect(spacecraftFilterChunk).toContain('1.5'); // mode checks for 0..5
      expect(spacecraftFilterChunk).toContain('4.5');
      expect(spacecraftFilterChunk).not.toMatch(/pow\s*\(\s*-?\d*\.?0+\s*,/);
      expect(spacecraftFilterChunk).not.toMatch(/pow\s*\(\s*max\s*\(\s*0\.0/);
      expect(spacecraftFilterChunk).not.toMatch(/atan\s*\(\s*0/);
    });

    it('proves Venus inferior conjunction is >= 4x larger in arcsec than superior conjunction with phase < 0.15, plus Saturn ring tilt', () => {
      const inferior = computeApparentSkyMetrics('venus', {
        geometryPreset: 'inferior_conjunction',
      });
      const superior = computeApparentSkyMetrics('venus', {
        geometryPreset: 'superior_conjunction',
      });

      expect(inferior.angularDiameterArcsec).toBeGreaterThanOrEqual(
        superior.angularDiameterArcsec * 4
      );
      expect(inferior.phaseFraction).toBeLessThan(0.15);
      expect(superior.phaseFraction).toBeGreaterThan(0.85);
      expect(inferior.solarElongationDeg).toBeLessThan(30);
      expect(Number.isFinite(inferior.apparentMagnitude)).toBe(true);

      const saturnOpen = computeApparentSkyMetrics('saturn', {
        geometryPreset: 'opposition',
      });
      expect(Math.abs(saturnOpen.saturnRingTiltDeg)).toBeGreaterThan(10);
      expect(Math.abs(saturnOpen.saturnRingTiltDeg)).toBeLessThanOrEqual(27.5);

      const saturnCrossing = computeApparentSkyMetrics('saturn', {
        geometryPreset: 'ring_plane_crossing',
      });
      expect(Math.abs(saturnCrossing.saturnRingTiltDeg)).toBeLessThan(1.5);
      expect(saturnCrossing.isRingPlaneCrossing).toBe(true);

      expect(TELESCOPE_EYEPIECE_PRESETS.map((p) => p.id)).toEqual([
        '10x50',
        '8_inch_dobsonian',
        'hubble_jwst',
      ]);
    });

    it('renders EarthTelescopeModal with eyepiece presets and live sky metrics in vi/en', () => {
      render(
        React.createElement(EarthTelescopeModal, {
          isOpen: true,
          onClose: () => {},
          initialTargetId: 'venus',
          language: 'en',
        })
      );
      expect(screen.getByTestId('earth-telescope-modal')).toBeInTheDocument();
      expect(screen.getByTestId('eyepiece-preset-10x50')).toBeInTheDocument();
      expect(screen.getByTestId('eyepiece-preset-8_inch_dobsonian')).toBeInTheDocument();
      expect(screen.getByTestId('eyepiece-preset-hubble_jwst')).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('eyepiece-preset-hubble_jwst'));
      expect(screen.getByTestId('telescope-seeing-value').textContent).toContain('0.0');
    });

    it('provides 0.3..15 um spectra covering H2O, CO2, O2, O3, CH4, NH3, SO2, Na and Earth overlay comparison', () => {
      expect(SPECTRAL_SPECIES_LIST).toEqual([
        'H2O',
        'CO2',
        'O2',
        'O3',
        'CH4',
        'NH3',
        'SO2',
        'Na',
      ]);

      const observedSpecies = new Set<string>();
      for (const spec of Object.values(PLANETARY_SPECTRA)) {
        for (const band of spec.bands) {
          expect(band.wavelengthUm).toBeGreaterThanOrEqual(0.3);
          expect(band.wavelengthUm).toBeLessThanOrEqual(15.0);
          observedSpecies.add(band.species);
        }
      }
      for (const requiredSpecies of SPECTRAL_SPECIES_LIST) {
        expect(observedSpecies.has(requiredSpecies)).toBe(true);
      }

      const earthSpec = getPlanetarySpectrum('earth');
      expect(earthSpec.bands.some((b) => b.species === 'O2')).toBe(true);
      expect(earthSpec.bands.some((b) => b.species === 'O3')).toBe(true);
      const val = sampleSpectrumCurve('earth', 9.6);
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThanOrEqual(1);

      render(
        React.createElement(PlanetSpectrumCard, {
          bodyId: 'mars',
          showEarthOverlay: true,
          language: 'vi',
        })
      );
      expect(screen.getByTestId('planet-spectrum-card')).toBeInTheDocument();
      expect(screen.getByTestId('spectrum-earth-overlay-toggle')).toBeInTheDocument();
    });

    it('computes Jovian radiation dose (Io ~36000 mSv/day > 1000x Callisto), Van Allen + SAA, Hill sphere, Roche rings, and Mercury rosette', () => {
      const ioDose = computeRadiationDoseMSvPerDay('jupiter', 5.9);
      const callistoDose = computeRadiationDoseMSvPerDay('jupiter', 26.33);
      expect(ioDose).toBeGreaterThanOrEqual(30000);
      expect(ioDose).toBeLessThanOrEqual(42000);
      expect(ioDose).toBeGreaterThan(callistoDose * 1000);

      const vanAllenInner = computeRadiationDoseMSvPerDay('earth', 1.6);
      const saaDose = computeRadiationDoseMSvPerDay('earth', 1.06, { isSouthAtlanticAnomaly: true });
      const normalLeo = computeRadiationDoseMSvPerDay('earth', 1.06, { isSouthAtlanticAnomaly: false });
      expect(vanAllenInner).toBeGreaterThan(normalLeo);
      expect(saaDose).toBeGreaterThan(normalLeo);

      const earthHill = computeHillSphereRadii('earth');
      expect(earthHill.hillRadiusPlanetRadii).toBeGreaterThan(200);
      const saturnRoche = computeRocheLimits('saturn', 0.9);
      expect(saturnRoche.fluidRocheRadii).toBeGreaterThan(saturnRoche.rigidRocheRadii);

      const rosette = computeMercuryPerihelionRosette(3, 36);
      expect(rosette.length).toBe(108);

      const sectors = computeKeplerEqualAreaSectors(0.2056, 8);
      expect(sectors).toHaveLength(8);
      const minArea = Math.min(...sectors.map((s) => s.areaRatio));
      const maxArea = Math.max(...sectors.map((s) => s.areaRatio));
      expect(maxArea - minArea).toBeLessThan(0.05);

      expect(typeof PlanetaryMechanicsOverlay).toBe('function');
    });
  });

  describe('INV1: Zero dynamic lights, proper .dispose() cleanup, and offline-first invariants', () => {
    it('contains zero PointLight/SpotLight, zero network fetches, and disposes Three.js resources in all 3D T4 modules', () => {
      const threeFiles = [
        'entities/Planet/InPlaceCutawayMesh.tsx',
        'entities/Planet/SeismicWaveCutawayOverlay.tsx',
        'entities/Planet/PlanetaryMechanicsOverlay.tsx',
      ];
      for (const file of threeFiles) {
        const src = readSrc(file);
        expect(src, `${file} must not add dynamic PointLight/SpotLight`).not.toMatch(
          /<pointLight|<spotLight|new THREE\.PointLight|new THREE\.SpotLight/
        );
        expect(src, `${file} must dispose geometries/materials`).toContain('.dispose()');
        expect(src, `${file} must stay offline-first`).not.toMatch(/https?:\/\/|fetch\s*\(/);
      }

      const dataAndUiFiles = [
        'data/planetaryInteriorsData.ts',
        'data/planetaryAtmosphereData.ts',
        'data/planetarySpectraData.ts',
        'simulation/ephemeris/ApparentSkyPhysics.ts',
        'ui/SolarSystem/PlanetAtmosphereProfileCard.tsx',
        'ui/Modals/EarthTelescopeModal.tsx',
        'ui/SolarSystem/PlanetSpectrumCard.tsx',
      ];
      for (const file of dataAndUiFiles) {
        const src = readSrc(file);
        expect(src, `${file} must stay offline-first`).not.toMatch(/https?:\/\/|fetch\s*\(/);
      }
    });
  });
});
