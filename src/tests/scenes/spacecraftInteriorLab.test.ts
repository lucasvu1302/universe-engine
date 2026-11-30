import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

import {
  CUPOLA_GROUND_TARGETS,
  CUPOLA_WINDOWS,
  ISS_INCLINATION_DEG,
  ISS_ORBIT_PERIOD_MIN,
  JWST_INSTRUMENT_IDS,
  KAPTON_SUNSHIELD_LAYERS,
  captureCupolaNadirSnapshot,
  computeTelephotoFovDeg,
  createAlignedJwstSegments,
  evaluateIssCupola,
  evaluateJwstTma,
  normalizeSpacecraftSubMode,
  toggleAllShutters,
  toggleSingleShutter,
} from '@/simulation/cosmic/SpacecraftInteriorPhysics';
import { useSpacecraftInteriorStore } from '@/stores/labs/useSpacecraftInteriorStore';
import { JWST_HEX_SEGMENTS } from '@/simulation/cosmic/AdvancedAstrophysicsEngine';
import { SpacecraftInteriorHUD } from '@/ui/CosmicLabs/SpacecraftInteriorHUD';
import { readSrc } from '@/tests/helpers/repoPaths';

describe('Waves 52-53: Spacecraft Interiors (ISS Cupola & JWST TMA)', () => {
  beforeEach(() => {
    useSpacecraftInteriorStore.getState().reset();
  });

  describe('Architecture & Zero-Allocation Invariants', () => {
    it('keeps SpacecraftInteriorPhysics pure TypeScript with zero module-level THREE allocations', () => {
      const physicsSrc = readSrc('simulation/cosmic/SpacecraftInteriorPhysics.ts');
      expect(physicsSrc).not.toMatch(/new\s+THREE\.(Vector3|Matrix4|Color)\s*\(/);
      expect(physicsSrc).not.toMatch(/from\s+['"]three['"]/);
    });

    it('enforces zero dynamic point/spot lights, NOOP_RAYCAST, disposeObjectTree, AssetManager maps & createHudThrottle in scene', () => {
      const sceneSrc = readSrc('scenes/CosmicLabs/SpacecraftAndExploration/SpacecraftInteriorScene.tsx');
      expect(sceneSrc).not.toMatch(/<pointLight/i);
      expect(sceneSrc).not.toMatch(/<spotLight/i);
      expect(sceneSrc).toContain('AssetManager.getInstance()');
      expect(sceneSrc).toContain('getEarthNightMap');
      expect(sceneSrc).toContain('getEarthCloudsMap');
      expect(sceneSrc).toContain('getKaptonFoilMap');
      expect(sceneSrc).toContain('getAerospaceHullMap');
      expect(sceneSrc).toContain('NOOP_RAYCAST');
      expect(sceneSrc).toContain('disposeObjectTree');
      expect(sceneSrc).toContain('createHudThrottle');
    });

    it('normalizes both jwst_tma and jwst_optical_bench sub-mode identifiers cleanly', () => {
      expect(normalizeSpacecraftSubMode('iss_cupola')).toBe('iss_cupola');
      expect(normalizeSpacecraftSubMode('jwst_tma')).toBe('jwst_tma');
      expect(normalizeSpacecraftSubMode('jwst_optical_bench')).toBe('jwst_tma');
      expect(normalizeSpacecraftSubMode('unknown')).toBe('iss_cupola');
    });
  });

  describe('M1: ISS Cupola 7-Window Dome, LEO 51.6 deg / 92.9 min, Shutters & Telephoto', () => {
    it('defines 7 windows (6 radial trapezoidal + 1 nadir), 51.6 deg inclination, 92.9 min period & 5 ground targets', () => {
      expect(CUPOLA_WINDOWS).toHaveLength(7);
      expect(CUPOLA_WINDOWS.filter((w) => w.kind === 'radial')).toHaveLength(6);
      expect(CUPOLA_WINDOWS.filter((w) => w.kind === 'nadir')).toHaveLength(1);
      expect(CUPOLA_GROUND_TARGETS).toHaveLength(5);
      expect(ISS_INCLINATION_DEG).toBeCloseTo(51.6, 2);
      expect(ISS_ORBIT_PERIOD_MIN).toBeCloseTo(92.9, 2);

      const cupola = evaluateIssCupola({
        orbitPhase: 0.25,
        focalMm: 50,
        shuttersClosed: [false, false, false, false, false, false, false],
      });
      expect(cupola.inclinationDeg).toBeCloseTo(51.6, 2);
      expect(cupola.periodMin).toBeCloseTo(92.9, 2);
      expect(Math.abs(cupola.latitudeDeg)).toBeLessThanOrEqual(51.61);
      expect(cupola.groundTrackPoints.length).toBeGreaterThanOrEqual(48);
      expect(cupola.canadarm2.jointsDeg).toHaveLength(4);
      expect(cupola.openWindowCount).toBe(7);
      expect(cupola.captureAllowed).toBe(true);
    });

    it('narrows telephoto FOV monotonically from 24 mm wide-angle to 400 mm super-telephoto', () => {
      const fov24 = computeTelephotoFovDeg(24);
      const fov85 = computeTelephotoFovDeg(85);
      const fov400 = computeTelephotoFovDeg(400);

      expect(fov24.horizontalFovDeg).toBeGreaterThan(70);
      expect(fov85.horizontalFovDeg).toBeLessThan(fov24.horizontalFovDeg);
      expect(fov400.horizontalFovDeg).toBeLessThan(6);
      expect(fov400.horizontalFovDeg).toBeLessThan(fov85.horizontalFovDeg);
      expect(fov400.magnification).toBeGreaterThan(fov24.magnification);

      // NaN / out-of-range clamp safety
      const clampedLow = computeTelephotoFovDeg(5);
      const clampedHigh = computeTelephotoFovDeg(1200);
      expect(clampedLow.horizontalFovDeg).toBeCloseTo(fov24.horizontalFovDeg, 4);
      expect(clampedHigh.horizontalFovDeg).toBeCloseTo(fov400.horizontalFovDeg, 4);
      expect(Number.isFinite(computeTelephotoFovDeg(Number.NaN).horizontalFovDeg)).toBe(true);
    });

    it('(neg R1.b) locks nadir Earth-photo capture when all 7 meteoroid shutters are closed', () => {
      const initial: [boolean, boolean, boolean, boolean, boolean, boolean, boolean] = [
        false,
        false,
        false,
        false,
        false,
        false,
        false,
      ];
      const allClosed = toggleAllShutters(initial);
      expect(allClosed).toEqual([true, true, true, true, true, true, true]);

      const lockedState = evaluateIssCupola({
        orbitPhase: 0.4,
        focalMm: 200,
        shuttersClosed: allClosed,
      });
      expect(lockedState.allShuttersClosed).toBe(true);
      expect(lockedState.openWindowCount).toBe(0);
      expect(lockedState.captureAllowed).toBe(false);
      expect(lockedState.captureLockReason).toBe('all_shutters_closed');

      const blockedAttempt = captureCupolaNadirSnapshot(lockedState, 1735689600000);
      expect(blockedAttempt.captured).toBe(false);
      expect(blockedAttempt.reason).toBe('all_shutters_closed');
      expect(blockedAttempt.metadata).toBeNull();

      // Opening just 1 shutter restores capture capability
      const oneOpen = toggleSingleShutter(allClosed, 6);
      const partialState = evaluateIssCupola({
        orbitPhase: 0.4,
        focalMm: 200,
        shuttersClosed: oneOpen,
      });
      expect(partialState.allShuttersClosed).toBe(false);
      expect(partialState.openWindowCount).toBe(1);
      expect(partialState.captureAllowed).toBe(true);

      const okAttempt = captureCupolaNadirSnapshot(partialState, 1735689600000);
      expect(okAttempt.captured).toBe(true);
      expect(okAttempt.metadata).not.toBeNull();
      expect(okAttempt.metadata?.focalMm).toBe(200);
      expect(okAttempt.metadata?.openWindowIndices).toEqual([6]);
    });
  });

  describe('M2: JWST TMA 18-Hex Bench, 6-DOF Strehl & 5-Layer Kapton Thermal Gradient', () => {
    it('builds the 18-segment primary mirror bench directly from JWST_HEX_SEGMENTS and supports 4 instruments', () => {
      const segments = createAlignedJwstSegments();
      expect(segments).toHaveLength(18);
      expect(JWST_HEX_SEGMENTS).toHaveLength(18);
      for (let i = 0; i < 18; i++) {
        expect(segments[i].xMeters).toBe(JWST_HEX_SEGMENTS[i].xMeters);
        expect(segments[i].yMeters).toBe(JWST_HEX_SEGMENTS[i].yMeters);
      }
      expect(JWST_INSTRUMENT_IDS).toEqual(['nircam', 'nirspec_msa', 'miri', 'niriss']);
      expect(KAPTON_SUNSHIELD_LAYERS).toHaveLength(5);
    });

    it('(R1.a) drops Strehl from >= 0.90 at 0 error to < 0.45 at 500 nm RMS or single-segment 500 nm error on MIRI at 6.7 K', () => {
      const aligned = evaluateJwstTma({
        instrumentId: 'miri',
        collectivePistonNm: 0,
        collectiveTipTiltUrad: 0,
        collectiveClockDeg: 0,
        collectiveRadialMm: 0,
      });
      expect(aligned.strehlRatio).toBeGreaterThanOrEqual(0.9);
      expect(aligned.thermal.sunsideTempK).toBeCloseTo(383, 1);
      expect(aligned.thermal.coldsideMidTempK).toBeCloseTo(40, 1);
      expect(aligned.thermal.miriCryocoolerTempK).toBeCloseTo(6.7, 1);
      expect(aligned.thermal.activeInstrumentTempK).toBeCloseTo(6.7, 1);

      // Single primary mirror segment perturbed by 500 nm while MIRI is active
      const segments = createAlignedJwstSegments();
      segments[0] = { ...segments[0], pistonNm: 500 };
      const singleMisaligned = evaluateJwstTma({
        instrumentId: 'miri',
        segments,
        collectivePistonNm: 0,
        collectiveTipTiltUrad: 0,
      });
      expect(singleMisaligned.strehlRatio).toBeLessThan(0.45);

      // Collective 500 nm RMS phasing error
      const collectiveMisaligned = evaluateJwstTma({
        instrumentId: 'nircam',
        collectivePistonNm: 500,
        collectiveTipTiltUrad: 0,
      });
      expect(collectiveMisaligned.strehlRatio).toBeLessThan(0.45);
      expect(collectiveMisaligned.rmsWavefrontErrorNm).toBeGreaterThanOrEqual(500);
    });
  });

  describe('HUD Integration & Interactive Controls', () => {
    it('renders HUD with submode switchers, shutter lock flow, telephoto slider & JWST Strehl slider', () => {
      const onSubModeChange = vi.fn();
      render(
        React.createElement(SpacecraftInteriorHUD, {
          subMode: 'iss_cupola',
          onSubModeChange,
          onClose: vi.fn(),
        })
      );

      expect(screen.getByTestId('spacecraft-hud')).toBeTruthy();

      // Capture enabled initially
      const captureBtn = screen.getByTestId('cupola-capture-btn') as HTMLButtonElement;
      expect(captureBtn.disabled).toBe(false);

      // Close all 7 shutters -> capture locked
      fireEvent.click(screen.getByTestId('cupola-shutter-toggle-all'));
      expect((screen.getByTestId('cupola-capture-btn') as HTMLButtonElement).disabled).toBe(true);
      expect(screen.getByTestId('cupola-capture-locked-badge')).toBeTruthy();

      // Re-open all -> capture enabled & takes snapshot
      fireEvent.click(screen.getByTestId('cupola-shutter-toggle-all'));
      expect((screen.getByTestId('cupola-capture-btn') as HTMLButtonElement).disabled).toBe(false);
      fireEvent.click(screen.getByTestId('cupola-capture-btn'));
      expect(screen.getByTestId('cupola-last-snapshot')).toBeTruthy();

      // Switch to JWST TMA mode
      fireEvent.click(screen.getByTestId('submode-jwst-tma'));
      expect(onSubModeChange).toHaveBeenCalledWith('jwst_tma');
    });

    it('updates JWST Strehl readout and Kapton 383->40->6.7 K thermal telemetry in jwst_tma mode', () => {
      render(
        React.createElement(SpacecraftInteriorHUD, {
          subMode: 'jwst_tma',
          onSubModeChange: vi.fn(),
          onClose: vi.fn(),
        })
      );

      fireEvent.click(screen.getByTestId('jwst-instrument-miri'));
      const thermalText = screen.getByTestId('jwst-kapton-thermal-readout').textContent ?? '';
      expect(thermalText).toContain('383');
      expect(thermalText).toContain('40');
      expect(thermalText).toContain('6.7');

      const pistonSlider = screen.getByTestId('jwst-align-piston-slider') as HTMLInputElement;
      fireEvent.change(pistonSlider, { target: { value: '0' } });
      const alignedText = screen.getByTestId('jwst-strehl-readout').textContent ?? '';
      const alignedVal = parseFloat(alignedText.replace(/[^0-9.]/g, ''));
      expect(alignedVal).toBeGreaterThanOrEqual(0.9);

      fireEvent.change(pistonSlider, { target: { value: '500' } });
      const misalignedText = screen.getByTestId('jwst-strehl-readout').textContent ?? '';
      const misalignedVal = parseFloat(misalignedText.replace(/[^0-9.]/g, ''));
      expect(misalignedVal).toBeLessThan(0.45);
    });
  });
});
