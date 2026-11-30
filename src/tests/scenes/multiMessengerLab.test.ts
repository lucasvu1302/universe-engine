import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  MULTI_MESSENGER_EHT_STATIONS,
  ICECUBE_STRING_COUNT,
  ICECUBE_DOMS_PER_STRING,
  ICECUBE_TOTAL_DOMS,
  evaluateMultiMessengerEht,
  evaluateGwTriangulation,
  generateIceCubeDomLattice,
  evaluateIceCubeEvent,
  type MultiMessengerEhtStationId,
} from '@/simulation/cosmic/MultiMessengerPhysics';
import { useMultiMessengerStore } from '@/stores/labs/useMultiMessengerStore';
import { MultiMessengerHUD } from '@/ui/CosmicLabs/MultiMessengerHUD';
import { readSrc } from '@/tests/helpers/repoPaths';

describe('Waves 58-59: Multi-Messenger Astrophysics Lab (EHT VLBI, GW Triangulation, IceCube)', () => {
  beforeEach(() => {
    useMultiMessengerStore.setState({
      subMode: 'eht_vlbi',
      ehtTarget: 'M87*',
      activeStations: MULTI_MESSENGER_EHT_STATIONS.map((s) => s.id),
      ehtTrackHours: 8,
      ehtUseClean: true,
      gwEvent: 'GW170817',
      gwDetectors: ['LIGO_H', 'LIGO_L', 'VIRGO'],
      iceCubePreset: 'TXS_0506_056',
      iceCubeEnergyTev: 290,
      iceCubeZenithDeg: 38,
    });
  });

  describe('EHT VLBI 9-Station Array & 64x64 CLEAN Synthesis', () => {
    it('exports 9 independent EHT VLBI stations including KP with real coordinates and SEFD', () => {
      expect(MULTI_MESSENGER_EHT_STATIONS).toHaveLength(9);
      const ids = MULTI_MESSENGER_EHT_STATIONS.map((s) => s.id);
      expect(ids).toEqual(['ALMA', 'SPT', 'LMT', 'SMT', 'JCMT', 'IRAM', 'NOEMA', 'GLT', 'KP']);
      for (const st of MULTI_MESSENGER_EHT_STATIONS) {
        expect(Number.isFinite(st.latDeg)).toBe(true);
        expect(Number.isFinite(st.lonDeg)).toBe(true);
        expect(st.sefdJy).toBeGreaterThan(0);
      }
    });

    it('R4.b (neg) returns 0 baselines and hasValidInterferometry=false without fabricating a ring when < 2 stations are active', () => {
      const zeroRes = evaluateMultiMessengerEht({
        targetId: 'M87*',
        activeStations: [],
        trackHours: 8,
        useClean: true,
      });
      expect(zeroRes.baselineCount).toBe(0);
      expect(zeroRes.hasValidInterferometry).toBe(false);
      expect(zeroRes.insufficientBaselineReason).toBeTruthy();
      expect(zeroRes.dirtyImage).toHaveLength(4096);
      expect(zeroRes.cleanImage).toHaveLength(4096);
      expect(zeroRes.peakBrightness).toBe(0);
      expect(zeroRes.evpaTicks).toHaveLength(0);
      expect(zeroRes.uvSamples).toHaveLength(0);
      const sumZero = zeroRes.cleanImage.reduce((acc, v) => acc + Math.abs(v), 0);
      expect(sumZero).toBe(0);

      const oneRes = evaluateMultiMessengerEht({
        targetId: 'Sgr A*',
        activeStations: ['KP'],
        trackHours: 8,
        useClean: true,
      });
      expect(oneRes.baselineCount).toBe(0);
      expect(oneRes.hasValidInterferometry).toBe(false);
      expect(oneRes.insufficientBaselineReason).toBeTruthy();
      expect(oneRes.peakBrightness).toBe(0);
      expect(oneRes.evpaTicks).toHaveLength(0);
    });

    it('synthesizes 36 baselines, 64x64 CLEAN photon ring, and EVPA ticks with all 9 stations, and degrades N-S resolution when ALMA & SPT are disabled', () => {
      const allIds: MultiMessengerEhtStationId[] = MULTI_MESSENGER_EHT_STATIONS.map((s) => s.id);
      const fullRes = evaluateMultiMessengerEht({
        targetId: 'M87*',
        activeStations: allIds,
        trackHours: 8,
        useClean: true,
      });

      expect(fullRes.baselineCount).toBe(36);
      expect(fullRes.hasValidInterferometry).toBe(true);
      expect(fullRes.insufficientBaselineReason).toBeNull();
      expect(fullRes.gridSize).toBe(64);
      expect(fullRes.dirtyImage).toHaveLength(4096);
      expect(fullRes.cleanImage).toHaveLength(4096);
      expect(fullRes.peakBrightness).toBeGreaterThan(0.2);
      expect(fullRes.ringContrastRatio).toBeGreaterThan(1.5);
      expect(fullRes.evpaTicks.length).toBeGreaterThanOrEqual(8);
      expect(fullRes.uvSamples.length).toBeGreaterThan(0);

      // R4.a: Disabling southern anchor stations ALMA & SPT collapses North-South (u,v) span
      const noSouthIds = allIds.filter((id) => id !== 'ALMA' && id !== 'SPT');
      const noSouthRes = evaluateMultiMessengerEht({
        targetId: 'M87*',
        activeStations: noSouthIds,
        trackHours: 8,
        useClean: true,
      });
      expect(noSouthRes.baselineCount).toBe(21);
      expect(noSouthRes.uvCoverageScore).toBeLessThan(fullRes.uvCoverageScore);
      expect(noSouthRes.northSouthResolutionUas).toBeGreaterThan(fullRes.northSouthResolutionUas * 1.4);
    });
  });

  describe('GW Sky Triangulation & EM Counterpart', () => {
    it('shrinks 90% credible sky area sharply from 2 -> 3 -> 4 ground detectors and matches NGC 4993 for GW170817', () => {
      const res1 = evaluateGwTriangulation(['LIGO_H'], 'GW170817');
      expect(res1.isLocalized).toBe(false);

      const res2 = evaluateGwTriangulation(['LIGO_H', 'LIGO_L'], 'GW170817');
      const res3 = evaluateGwTriangulation(['LIGO_H', 'LIGO_L', 'VIRGO'], 'GW170817');
      const res4 = evaluateGwTriangulation(['LIGO_H', 'LIGO_L', 'VIRGO', 'KAGRA'], 'GW170817');

      expect(res2.isLocalized).toBe(true);
      expect(res3.isLocalized).toBe(true);
      expect(res4.isLocalized).toBe(true);
      expect(res3.skyAreaDeg2).toBeLessThan(res2.skyAreaDeg2 * 0.25);
      expect(res4.skyAreaDeg2).toBeLessThan(res3.skyAreaDeg2);
      expect(res3.counterpartGalaxy).toBe('NGC 4993');
      expect(res3.distanceMpc).toBe(40);
      expect(res3.hasEmCounterpart).toBe(true);
      expect(res3.toaPairs.length).toBe(3);
    });
  });

  describe('IceCube 5,160 DOM Lattice & Cherenkov Reconstruction', () => {
    it('generates exact 5,160 DOM lattice (86 strings x 60 DOMs) and distinguishes muon track vs cascade', () => {
      expect(ICECUBE_STRING_COUNT).toBe(86);
      expect(ICECUBE_DOMS_PER_STRING).toBe(60);
      expect(ICECUBE_TOTAL_DOMS).toBe(5160);

      const positions = generateIceCubeDomLattice();
      expect(positions).toBeInstanceOf(Float32Array);
      expect(positions.length).toBe(5160 * 3);

      const txs = evaluateIceCubeEvent('TXS_0506_056');
      expect(txs.topology).toBe('muon_track');
      expect(txs.sourceName).toContain('TXS 0506+056');
      expect(txs.cherenkovAngleDeg).toBeCloseTo(41.1, 0);
      expect(txs.triggeredDomCount).toBeGreaterThan(20);
      expect(txs.domHitTimesNs).toHaveLength(5160);

      const cascade = evaluateIceCubeEvent('CASCADE_PEV');
      expect(cascade.topology).toBe('cascade');
      expect(cascade.reconstructedEnergyPev).toBeGreaterThanOrEqual(1.0);
      expect(cascade.angularUncertaintyDeg).toBeGreaterThan(txs.angularUncertaintyDeg);
    });
  });

  describe('Architecture & Zero-Allocation Invariants', () => {
    it('contains zero module-level Three.js allocations in physics and follows scene GPU discipline', () => {
      const physicsSrc = readSrc('simulation/cosmic/MultiMessengerPhysics.ts');
      expect(physicsSrc).not.toMatch(/new\s+THREE\.(Vector3|Matrix4|Color)\s*\(/);

      const sceneSrc = readSrc('scenes/CosmicLabs/RelativisticAndCompact/MultiMessengerScene.tsx');
      expect(sceneSrc).not.toContain('<pointLight');
      expect(sceneSrc).not.toContain('<spotLight');
      expect(sceneSrc).toContain('NOOP_RAYCAST');
      expect(sceneSrc).toContain('disposeObjectTree');
      expect(sceneSrc).toContain('createHudThrottle');
      expect(sceneSrc).toContain('frustumCulled={false}');
    });
  });

  describe('MultiMessengerHUD Interactions', () => {
    it('renders 3 sub-mode tabs, 9 dish toggles including KP, 64x64 CLEAN canvas, and warns cleanly when < 2 dishes', () => {
      render(React.createElement(MultiMessengerHUD, { isVi: false }));

      expect(screen.getByTestId('multimessenger-hud')).toBeTruthy();
      expect(screen.getByTestId('mm-tab-eht')).toBeTruthy();
      expect(screen.getByTestId('mm-tab-gw')).toBeTruthy();
      expect(screen.getByTestId('mm-tab-icecube')).toBeTruthy();
      expect(screen.getByTestId('eht-station-KP')).toBeTruthy();
      expect(screen.getByTestId('eht-clean-canvas')).toBeTruthy();
      expect(screen.getByTestId('eht-baseline-count').textContent).toContain('36');

      // Disable 8 stations leaving only KP
      for (const id of ['ALMA', 'SPT', 'LMT', 'SMT', 'JCMT', 'IRAM', 'NOEMA', 'GLT'] as const) {
        fireEvent.click(screen.getByTestId(`eht-station-${id}`));
      }
      expect(screen.getByTestId('eht-baseline-count').textContent).toContain('0');
      expect(screen.getByTestId('eht-insufficient-baseline-warning')).toBeTruthy();

      // Switch to GW tab
      fireEvent.click(screen.getByTestId('mm-tab-gw'));
      expect(screen.getByTestId('gw-ngc4993-card').textContent).toContain('NGC 4993');
      expect(screen.getByTestId('gw-sky-area')).toBeTruthy();

      // Switch to IceCube tab
      fireEvent.click(screen.getByTestId('mm-tab-icecube'));
      expect(screen.getByTestId('icecube-dom-count').textContent).toContain('5,160');
    });
  });
});
