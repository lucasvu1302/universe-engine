import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readSrc } from '@/tests/helpers/repoPaths';

const capturedUseFrameCallbacks: Array<(state: unknown, delta: number) => void> = [];

vi.mock('@react-three/fiber', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@react-three/fiber')>();
  return {
    ...actual,
    useFrame: (cb: (state: unknown, delta: number) => void) => {
      capturedUseFrameCallbacks.push(cb);
    },
  };
});

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import * as THREE from 'three';

import {
  EXOPLANET_SYSTEMS,
  EXOPLANET_SYSTEM_IDS,
  J1407_RING_BANDS,
  computeDopplerRadialVelocitySeries,
  computeSpectralLineShiftNm,
  computeTransitLightCurve,
  interpolateDopplerAtPhase,
  interpolateTransitAtPhase,
  type ExoplanetSystemId,
} from '@/data/exoplanetSystemsCatalog';
import ExoplanetSystemsSceneDefault, {
  ExoplanetSystemsScene,
} from '@/scenes/CosmicLabs/CosmologyAndAstrophysics/ExoplanetSystemsScene';
import ExoplanetSystemsHUDDefault, {
  ExoplanetSystemsHUD,
} from '@/ui/CosmicLabs/ExoplanetSystemsHUD';

const VI_DIACRITICS_RE = /[ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝàáâãèéêìíòóôõùúýĂăĐđĨĩŨũƠơƯưẠ-ỹ]/u;

describe('Waves 44..45: Exoplanet Atlas (5 Real Systems + Doppler/Transit Spectrograph)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    capturedUseFrameCallbacks.length = 0;
  });

  describe('Catalog & Real Astronomical Parameters', () => {
    it('defines all 5 canonical exoplanet systems with bilingual metadata and real parameters', () => {
      expect(EXOPLANET_SYSTEM_IDS).toEqual([
        'alpha_centauri',
        'j1407_system',
        'wasp_76',
        'kepler_186',
        'psr_b1257',
      ]);

      for (const id of EXOPLANET_SYSTEM_IDS) {
        const sys = EXOPLANET_SYSTEMS[id];
        expect(sys).toBeDefined();
        expect(sys.id).toBe(id);
        expect(sys.distanceLy).toBeGreaterThan(0);
        expect(sys.planets.length).toBeGreaterThanOrEqual(1);
        expect(sys.name.vi.length).toBeGreaterThan(2);
        expect(sys.name.en.length).toBeGreaterThan(2);
        expect(sys.scienceNotes.vi.length).toBeGreaterThan(10);
        expect(sys.scienceNotes.en.length).toBeGreaterThan(10);
        // English copy must not contain Vietnamese diacritics
        expect(sys.name.en).not.toMatch(VI_DIACRITICS_RE);
        expect(sys.scienceNotes.en).not.toMatch(VI_DIACRITICS_RE);
      }
    });

    it('models Alpha Centauri A/B + Proxima Centauri (4.37 ly, Proxima b in HZ + Proxima d)', () => {
      const ac = EXOPLANET_SYSTEMS.alpha_centauri;
      expect(ac.distanceLy).toBeCloseTo(4.37, 2);
      expect(ac.planets.map((p) => p.id)).toContain('proxima_b');
      expect(ac.planets.map((p) => p.id)).toContain('proxima_d');
      const proxB = ac.planets.find((p) => p.id === 'proxima_b')!;
      expect(proxB.inHabitableZone).toBe(true);
      expect(proxB.orbitalPeriodDays).toBeCloseTo(11.186, 2);
    });

    it('models J1407b super-ring system with 37 concentric rings (~0.6 AU) and 0.4 AU exomoon gap', () => {
      const j1407 = EXOPLANET_SYSTEMS.j1407_system;
      expect(j1407.ringCount).toBe(37);
      expect(j1407.ringOuterRadiusAu).toBeCloseTo(0.6, 2);
      expect(j1407.moonGapAu).toBeCloseTo(0.4, 2);
      expect(J1407_RING_BANDS).toHaveLength(37);

      const gapBands = J1407_RING_BANDS.filter(
        (b) => b.innerRadiusAu <= 0.41 && b.outerRadiusAu >= 0.39
      );
      expect(gapBands.length).toBeGreaterThanOrEqual(1);
      // Clearing gap has near-zero optical depth compared to dense inner/outer rings
      for (const gap of gapBands) {
        expect(gap.opticalDepth).toBeLessThan(0.08);
      }
      const denseBands = J1407_RING_BANDS.filter((b) => b.opticalDepth > 0.5);
      expect(denseBands.length).toBeGreaterThan(10);
    });

    it('models WASP-76b tidally locked ultra-hot Jupiter (~2400 K dayside, molten iron rain)', () => {
      const wasp = EXOPLANET_SYSTEMS.wasp_76;
      expect(wasp.tidallyLocked).toBe(true);
      expect(wasp.daysideTempK).toBeGreaterThanOrEqual(2350);
      expect(wasp.nightsideTempK).toBeLessThan(wasp.daysideTempK!);
      expect(wasp.scienceNotes.en.toLowerCase()).toContain('iron');
      expect(wasp.scienceNotes.vi.toLowerCase()).toContain('sắt');
    });

    it('models Kepler-186 M1V dwarf with 5 rocky planets and Kepler-186f in the habitable zone', () => {
      const k186 = EXOPLANET_SYSTEMS.kepler_186;
      expect(k186.hostStar.spectralType).toContain('M1');
      expect(k186.planets).toHaveLength(5);
      const planetF = k186.planets.find((p) => p.id === 'kepler_186f')!;
      expect(planetF.inHabitableZone).toBe(true);
      expect(planetF.orbitalPeriodDays).toBeCloseTo(129.944, 1);
    });

    it('models PSR B1257+12 millisecond pulsar (6.22 ms spin) with 3 pulsar planets', () => {
      const psr = EXOPLANET_SYSTEMS.psr_b1257;
      expect(psr.hostStar.spinPeriodMs).toBeCloseTo(6.22, 2);
      expect(psr.planets).toHaveLength(3);
      const names = psr.planets.map((p) => p.name.toLowerCase());
      expect(names.some((n) => n.includes('draugr'))).toBe(true);
      expect(names.some((n) => n.includes('poltergeist'))).toBe(true);
      expect(names.some((n) => n.includes('phobetor'))).toBe(true);
    });
  });

  describe('Doppler Radial Velocity & Spectral Line Shifts (Hα / Na D)', () => {
    it('computes exact relativistic/classical Doppler shift for Hα (656.28 nm) and Na D (589.00 / 589.59 nm)', () => {
      const zero = computeSpectralLineShiftNm(0);
      expect(zero.hAlphaRestNm).toBeCloseTo(656.28, 2);
      expect(zero.hAlphaDeltaNm).toBe(0);
      expect(zero.naD1DeltaNm).toBe(0);
      expect(zero.naD2DeltaNm).toBe(0);

      // Redshift (+rvMs -> longer wavelength)
      const rvPos = 30_000; // 30 km/s -> ~0.06567 nm at H-alpha
      const red = computeSpectralLineShiftNm(rvPos);
      expect(red.hAlphaDeltaNm).toBeGreaterThan(0.06);
      expect(red.hAlphaDeltaNm).toBeLessThan(0.07);
      expect(red.naD1ObservedNm).toBeGreaterThan(589.59);
      expect(red.naD2ObservedNm).toBeGreaterThan(589.0);

      // Blueshift (-rvMs -> shorter wavelength)
      const blue = computeSpectralLineShiftNm(-rvPos);
      expect(blue.hAlphaDeltaNm).toBeLessThan(-0.06);
      expect(blue.naD1DeltaNm).toBeLessThan(0);
    });

    it('produces deterministic Keplerian RV series across 0..1 for all 5 systems', () => {
      for (const id of EXOPLANET_SYSTEM_IDS) {
        const seriesA = computeDopplerRadialVelocitySeries(id, 64);
        const seriesB = computeDopplerRadialVelocitySeries(id, 64);
        expect(seriesA).toHaveLength(64);
        expect(seriesA).toEqual(seriesB);
        expect(seriesA[0].phase).toBeCloseTo(0, 5);
        expect(seriesA[seriesA.length - 1].phase).toBeCloseTo(1, 5);

        const maxRv = Math.max(...seriesA.map((s) => Math.abs(s.rvMs)));
        expect(maxRv).toBeGreaterThan(0.5);
      }

      // WASP-76b hot Jupiter induces > 80 m/s RV wobble
      const waspSeries = computeDopplerRadialVelocitySeries('wasp_76', 96);
      const waspPeak = Math.max(...waspSeries.map((s) => Math.abs(s.rvMs)));
      expect(waspPeak).toBeGreaterThan(80);
    });
  });

  describe('Transit Light Curve & R4.a J1407b 37-Ring + 0.4 AU Gap', () => {
    it('produces normalized flux <= 1.0 across [-0.5, 0.5] for all 5 systems', () => {
      for (const id of EXOPLANET_SYSTEM_IDS) {
        const curve = computeTransitLightCurve(id, 129);
        expect(curve).toHaveLength(129);
        expect(curve[0].phase).toBeCloseTo(-0.5, 5);
        expect(curve[curve.length - 1].phase).toBeCloseTo(0.5, 5);
        for (const pt of curve) {
          expect(pt.flux).toBeGreaterThan(0);
          expect(pt.flux).toBeLessThanOrEqual(1.0);
        }
      }
    });

    it('R4.a: models J1407b 37-ring asymmetric multi-dip fine structure with 0.4 AU moon-gap brightness recovery', () => {
      const curve = computeTransitLightCurve('j1407_system', 241);

      // Out-of-transit baseline near edges
      expect(curve[0].flux).toBeCloseTo(1.0, 3);
      expect(curve[curve.length - 1].flux).toBeCloseTo(1.0, 3);

      // Deep central occultation
      const center = curve[Math.floor(curve.length / 2)];
      expect(center.flux).toBeLessThan(0.7);

      // Asymmetric ingress vs egress at matching radial phases
      let asymmetrySum = 0;
      for (let i = 10; i < 110; i++) {
        asymmetrySum += Math.abs(curve[i].flux - curve[curve.length - 1 - i].flux);
      }
      expect(asymmetrySum).toBeGreaterThan(0.15);

      // Multi-dip fine structure from the 37 rings: count local extrema across transit
      let localExtrema = 0;
      for (let i = 1; i < curve.length - 1; i++) {
        const prev = curve[i - 1].flux;
        const curr = curve[i].flux;
        const next = curve[i + 1].flux;
        if ((curr > prev && curr > next) || (curr < prev && curr < next)) {
          localExtrema++;
        }
      }
      expect(localExtrema).toBeGreaterThanOrEqual(10);

      // 0.4 AU clearing gap recovery spike: in the gap wing (phase ~0.24..0.34), flux spikes higher than surrounding ring dips
      const gapWing = curve.filter((p) => p.phase >= 0.21 && p.phase <= 0.35);
      const innerWing = curve.filter((p) => p.phase >= 0.12 && p.phase < 0.21);
      const outerWing = curve.filter((p) => p.phase > 0.35 && p.phase <= 0.43);
      const peakGap = Math.max(...gapWing.map((p) => p.flux));
      const minInner = Math.min(...innerWing.map((p) => p.flux));
      const minOuter = Math.min(...outerWing.map((p) => p.flux));
      expect(peakGap).toBeGreaterThan(minInner + 0.08);
      expect(peakGap).toBeGreaterThan(minOuter + 0.05);
    });
  });

  describe('ExoplanetSystemsHUD Component & Bilingual Behavior', () => {
    it('exports both named and default ExoplanetSystemsHUD and renders spectrograph charts', () => {
      expect(ExoplanetSystemsHUDDefault).toBe(ExoplanetSystemsHUD);
      const onExit = vi.fn();
      const onSelect = vi.fn();

      const { unmount } = render(
        React.createElement(ExoplanetSystemsHUD, {
          systemId: 'j1407_system',
          onSelectSystem: onSelect,
          onExit,
          isVi: true,
        })
      );

      expect(screen.getByTestId('exoplanet-systems-hud')).toBeTruthy();
      expect(screen.getByTestId('exoplanet-doppler-chart')).toBeTruthy();
      expect(screen.getByTestId('exoplanet-transit-chart')).toBeTruthy();
      expect(screen.getByTestId('exoplanet-atlas-exit-btn')).toBeTruthy();
      expect(screen.getAllByText(/37 vành/i).length).toBeGreaterThanOrEqual(1);

      for (const id of EXOPLANET_SYSTEM_IDS) {
        expect(screen.getByTestId(`exoplanet-system-${id}`)).toBeTruthy();
      }

      fireEvent.click(screen.getByTestId('exoplanet-system-wasp_76'));
      expect(onSelect).toHaveBeenCalledWith('wasp_76');

      fireEvent.click(screen.getByTestId('exoplanet-atlas-exit-btn'));
      expect(onExit).toHaveBeenCalledTimes(1);

      unmount();
    });

    it('supports uncontrolled switching and English copy without Vietnamese diacritics', () => {
      const { container, unmount } = render(
        React.createElement(ExoplanetSystemsHUD, {
          isVi: false,
        })
      );

      // Default alpha_centauri
      expect(container.textContent).toContain('4.37');
      expect(container.textContent).not.toMatch(VI_DIACRITICS_RE);

      // Switch to PSR B1257+12
      fireEvent.click(screen.getByTestId('exoplanet-system-psr_b1257'));
      expect(container.textContent).toContain('6.22 ms');
      expect(container.textContent).not.toMatch(VI_DIACRITICS_RE);

      // Switch to Kepler-186
      fireEvent.click(screen.getByTestId('exoplanet-system-kepler_186'));
      expect(container.textContent).toContain('Kepler-186f');
      expect(container.textContent).not.toMatch(VI_DIACRITICS_RE);

      // Mobile-safe dock scroll classes for 390x844
      const dock = container.querySelector('.max-h-\\[45dvh\\]');
      expect(dock).toBeTruthy();

      unmount();
    });
  });

  describe('ExoplanetSystemsScene Architecture & GPU Invariants', () => {
    it('enforces 0 point/spot lights, NOOP_RAYCAST, frustumCulled={false}, .dispose(), 0 Vector3 in useFrame', () => {
      expect(ExoplanetSystemsSceneDefault).toBe(ExoplanetSystemsScene);

      const sceneSrc = readSrc('scenes/CosmicLabs/CosmologyAndAstrophysics/ExoplanetSystemsScene.tsx');
      const hudSrc = readSrc('ui/CosmicLabs/ExoplanetSystemsHUD.tsx');

      // INV2: 0 dynamic pointLight/spotLight
      expect(sceneSrc).not.toContain('<pointLight');
      expect(sceneSrc).not.toContain('<spotLight');

      // INV2: NOOP_RAYCAST on decorative elements and instancedMesh frustumCulled={false}
      expect(sceneSrc).toContain('NOOP_RAYCAST');
      const instancedBlocks = sceneSrc.match(/<instancedMesh[\s\S]*?\/>/g) ?? [];
      expect(instancedBlocks.length).toBeGreaterThanOrEqual(1);
      for (const block of instancedBlocks) {
        expect(block).toContain('frustumCulled={false}');
        expect(block).toContain('NOOP_RAYCAST');
      }

      // INV2: explicit .dispose() cleanup
      expect(sceneSrc).toContain('.dispose()');

      // INV3: 0 new THREE.Vector3 inside useFrame
      const useFrameStart = sceneSrc.indexOf('useFrame(');
      expect(useFrameStart).toBeGreaterThan(-1);
      const useFrameSection = sceneSrc.slice(useFrameStart, sceneSrc.indexOf('return (', useFrameStart));
      expect(useFrameSection).not.toMatch(/new\s+THREE\.Vector3/);
      expect(useFrameSection).not.toContain('.clone(');

      // INV3: HUD update cadence <= 15 Hz (>= 67ms interval)
      const intervalMatches = [...hudSrc.matchAll(/setInterval\([^,]+,\s*(\d+)\s*\)/g)];
      for (const m of intervalMatches) {
        expect(Number(m[1])).toBeGreaterThanOrEqual(67);
      }

      // Verify all 5 systems are handled in scene
      for (const id of EXOPLANET_SYSTEM_IDS) {
        expect(sceneSrc).toContain(`'${id}'`);
      }

      // Accept systemId prop properly and dispose owned geometries/materials on unmount
      const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
      const matDisposeSpy = vi.spyOn(THREE.Material.prototype, 'dispose');
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const { rerender, unmount } = render(
        React.createElement(ExoplanetSystemsScene, {
          systemId: 'alpha_centauri' as ExoplanetSystemId,
        })
      );
      for (const nextId of ['j1407_system', 'wasp_76', 'kepler_186', 'psr_b1257'] as const) {
        rerender(React.createElement(ExoplanetSystemsScene, { systemId: nextId }));
      }
      // Run captured useFrame callbacks across frames without throwing or cloning Vector3
      const cloneSpy = vi.spyOn(THREE.Vector3.prototype, 'clone');
      const latestFrameCb = capturedUseFrameCallbacks[capturedUseFrameCallbacks.length - 1];
      expect(typeof latestFrameCb).toBe('function');
      for (let frame = 0; frame < 10; frame++) {
        latestFrameCb({ clock: { elapsedTime: frame * 0.05 } }, 0.016);
      }
      expect(cloneSpy).toHaveBeenCalledTimes(0);
      cloneSpy.mockRestore();

      unmount();

      expect(geoDisposeSpy.mock.calls.length).toBeGreaterThanOrEqual(5);
      expect(matDisposeSpy.mock.calls.length).toBeGreaterThanOrEqual(10);
      geoDisposeSpy.mockRestore();
      matDisposeSpy.mockRestore();
      consoleErrorSpy.mockRestore();

      // Interpolation helpers handle wrap-around and empty edge cases safely
      expect(interpolateDopplerAtPhase([], 0.5).rvMs).toBe(0);
      expect(interpolateTransitAtPhase([], 0.0).flux).toBe(1.0);
    });
  });
});
