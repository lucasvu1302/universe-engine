import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';

import {
  EDL_SCENARIO_IDS,
  EDL_SCENARIOS,
  createEdlState,
  stepEdlState,
  snapshotEdlState,
  getEdlTargetSurface,
  edlChannel,
  type EdlScenarioId,
  type EdlSimulationState,
} from '@/simulation/cosmic/EdlDescentPhysics';
import { EdlDescentHUD } from '@/ui/CosmicLabs/EdlDescentHUD';
import { readSrc } from '@/tests/helpers/repoPaths';

function runAutopilotToEnd(
  scenarioId: EdlScenarioId,
  maxSteps = 2400,
  dtS = 0.05
): { final: EdlSimulationState; history: EdlSimulationState[] } {
  let state = createEdlState(scenarioId, 'autopilot');
  const history: EdlSimulationState[] = [state];
  for (let i = 0; i < maxSteps; i++) {
    state = stepEdlState(state, dtS);
    history.push(state);
    if (state.outcome !== 'descending') {
      // Step a few more frames in Mars flyaway to verify ascent clearance
      if (scenarioId === 'mars_skycrane_edl') {
        for (let f = 0; f < 20; f++) {
          state = stepEdlState(state, dtS);
          history.push(state);
        }
      }
      break;
    }
  }
  return { final: state, history };
}

describe('Waves 54-55: Planetary EDL & Lunar Descent (edl_descent)', () => {
  beforeEach(() => {
    edlChannel.reset();
  });

  it('maps every EDL scenario to its target planetary surface', () => {
    expect(EDL_SCENARIO_IDS).toEqual([
      'apollo_artemis_lunar',
      'mars_skycrane_edl',
      'titan_huygens_chute',
    ]);
    expect(getEdlTargetSurface('apollo_artemis_lunar')).toBe('moon');
    expect(getEdlTargetSurface('mars_skycrane_edl')).toBe('mars');
    expect(getEdlTargetSurface('titan_huygens_chute')).toBe('titan');
    expect(EDL_SCENARIOS.apollo_artemis_lunar.gravityMs2).toBeCloseTo(1.62, 2);
    expect(EDL_SCENARIOS.mars_skycrane_edl.gravityMs2).toBeCloseTo(3.71, 2);
    expect(EDL_SCENARIOS.titan_huygens_chute.gravityMs2).toBeCloseTo(1.352, 3);
  });

  it('lands apollo_artemis_lunar safely in autopilot with vy <= 2.0 m/s and lateral <= 1.0 m/s', () => {
    const { final } = runAutopilotToEnd('apollo_artemis_lunar');
    expect(final.outcome).toBe('landed_safe');
    expect(final.altM).toBe(0);
    expect(Math.abs(final.touchdownVyMs)).toBeLessThanOrEqual(2.0);
    expect(final.touchdownLateralMs).toBeLessThanOrEqual(1.0);
    expect(final.fuelKg).toBeGreaterThan(0);
    expect(Math.hypot(final.posXM, final.posZM)).toBeLessThanOrEqual(
      EDL_SCENARIOS.apollo_artemis_lunar.safeLzRadiusM
    );
  });

  it('executes mars_skycrane_edl entry -> supersonic chute -> TRN -> 20m bridle release at alt <= 1.0 m & vy <= 1.2 m/s with flyaway', () => {
    const { final, history } = runAutopilotToEnd('mars_skycrane_edl');
    const seenPhases = new Set(history.map((s) => s.phase));

    expect(seenPhases.has('entry_interface')).toBe(true);
    expect(seenPhases.has('supersonic_chute')).toBe(true);
    expect(seenPhases.has('trn_divert')).toBe(true);
    expect(seenPhases.has('skycrane_bridle')).toBe(true);

    const bridleStates = history.filter((s) => s.phase === 'skycrane_bridle');
    expect(bridleStates.some((s) => s.bridleLengthM >= 19.5)).toBe(true);

    expect(final.outcome).toBe('landed_safe');
    expect(final.phase).toBe('flyaway');
    expect(final.touchdownReleaseAltM).toBeLessThanOrEqual(1.0);
    expect(Math.abs(final.touchdownVyMs)).toBeLessThanOrEqual(1.2);
    expect(final.touchdownLateralMs).toBeLessThanOrEqual(1.0);
    expect(final.flyawayOffsetM).toBeGreaterThan(2.0);
  });

  it('lands titan_huygens_chute safely in dense N2/CH4 atmosphere at <= 5.5 m/s without engine fuel', () => {
    const { final, history } = runAutopilotToEnd('titan_huygens_chute');
    const seenPhases = new Set(history.map((s) => s.phase));
    expect(seenPhases.has('drogue_chute')).toBe(true);
    expect(seenPhases.has('main_chute')).toBe(true);

    expect(final.outcome).toBe('landed_safe');
    expect(final.altM).toBe(0);
    expect(Math.abs(final.touchdownVyMs)).toBeLessThanOrEqual(5.5);
  });

  it('transitions to crash_failed when fuelKg <= 0 above 80 m without chute safety and impact exceeds 8.0 m/s', () => {
    // 1. Lunar powered descent out of fuel above 80 m
    let lunar = createEdlState('apollo_artemis_lunar', 'manual');
    lunar.altM = 135;
    lunar.vyMs = -4.0;
    lunar.fuelKg = 0;

    for (let i = 0; i < 1200 && lunar.outcome === 'descending'; i++) {
      lunar = stepEdlState(lunar, 0.05, { throttlePct: 100 });
    }
    expect(lunar.outcome).toBe('crash_failed');
    expect(lunar.phase).toBe('crashed');
    expect(Math.abs(lunar.touchdownVyMs)).toBeGreaterThan(8.0);

    // 2. Mars Skycrane powered TRN phase out of fuel above 80 m
    let mars = createEdlState('mars_skycrane_edl', 'manual');
    mars.phase = 'trn_divert';
    mars.chuteDeployed = false;
    mars.altM = 120;
    mars.vyMs = -6.0;
    mars.vxMs = 2.0;
    mars.fuelKg = 0;

    for (let i = 0; i < 1200 && mars.outcome === 'descending'; i++) {
      mars = stepEdlState(mars, 0.05, { throttlePct: 100 });
    }
    expect(mars.outcome).toBe('crash_failed');
    expect(Math.abs(mars.touchdownVyMs)).toBeGreaterThan(8.0);
  });

  it('clamps manual throttle to 10..100% and applies lateral divert / RCS burst', () => {
    const base = createEdlState('apollo_artemis_lunar', 'manual');
    base.altM = 100;
    base.vyMs = -5.0;
    base.vxMs = 0;
    base.vzMs = 0;

    // Below 10% clamps to 10%, above 100% clamps to 100%
    const lowThrottle = stepEdlState(base, 0.5, { throttlePct: 0 });
    expect(lowThrottle.throttlePct).toBe(10);
    // At 10% lunar thrust (< lunar weight), lander still accelerates downward
    expect(lowThrottle.vyMs).toBeLessThan(base.vyMs);

    const highThrottle = stepEdlState(base, 0.5, { throttlePct: 140 });
    expect(highThrottle.throttlePct).toBe(100);
    // At 100% thrust (> weight), upward acceleration slows descent
    expect(highThrottle.vyMs).toBeGreaterThan(base.vyMs);

    // Lateral steering + RCS burst shifts horizontal velocity and target LZ
    const diverted = stepEdlState(base, 0.5, {
      throttlePct: 35,
      lateralX: 1,
      lateralZ: -1,
      rcsBurst: true,
      targetLzDeltaX: 6,
      targetLzDeltaZ: -4,
    });
    expect(diverted.vxMs).toBeGreaterThan(base.vxMs);
    expect(diverted.vzMs).toBeLessThan(base.vzMs);
    expect(diverted.targetLzXM).toBe(base.targetLzXM + 6);
    expect(diverted.targetLzZM).toBe(base.targetLzZM - 4);
  });

  it('enforces architecture invariants: zero module-level Three.js allocations, zero dynamic point/spot lights, NOOP_RAYCAST, disposeObjectTree, and <= 15Hz HUD throttle', () => {
    const physicsSrc = readSrc('simulation/cosmic/EdlDescentPhysics.ts');
    const sceneSrc = readSrc('scenes/CosmicLabs/SolarAndPlanetary/EdlDescentScene.tsx');

    expect(physicsSrc).not.toMatch(/new\s+THREE\.(Vector3|Matrix4|Color)/);
    expect(sceneSrc).not.toContain('<pointLight');
    expect(sceneSrc).not.toContain('<spotLight');
    expect(sceneSrc).toContain('NOOP_RAYCAST');
    expect(sceneSrc).toContain('disposeObjectTree');
    expect(sceneSrc).toContain('createHudThrottle');
    expect(sceneSrc).toContain('AssetManager.getInstance()');
  });

  it('renders EdlDescentHUD with scenario tabs, manual throttle 10..100%, locked surface CTA on crash, and 1-click surface handoff on safe landing', () => {
    const onEnterSurface = vi.fn();
    render(React.createElement(EdlDescentHUD, { onEnterSurface }));

    expect(screen.getByTestId('edl-hud')).toBeTruthy();
    expect(screen.getByTestId('edl-scenario-apollo_artemis_lunar')).toBeTruthy();
    expect(screen.getByTestId('edl-scenario-mars_skycrane_edl')).toBeTruthy();
    expect(screen.getByTestId('edl-scenario-titan_huygens_chute')).toBeTruthy();

    // Switch to manual mode and verify 10..100% throttle slider
    fireEvent.click(screen.getByTestId('edl-mode-manual'));
    const slider = screen.getByTestId('edl-throttle-slider') as HTMLInputElement;
    expect(slider.min).toBe('10');
    expect(slider.max).toBe('100');
    fireEvent.change(slider, { target: { value: '72' } });

    // Crash state locks/hides enter-surface button
    const crashed = createEdlState('apollo_artemis_lunar', 'manual');
    crashed.outcome = 'crash_failed';
    crashed.phase = 'crashed';
    crashed.altM = 0;
    crashed.vyMs = -18.4;
    crashed.fuelKg = 0;
    act(() => {
      edlChannel.publishSnapshot(snapshotEdlState(crashed));
    });
    expect(screen.getByTestId('edl-outcome-badge').textContent).toMatch(/crash|va chạm/i);
    expect(screen.queryByTestId('edl-enter-surface-btn')).toBeNull();

    // Safe landing reveals 1-click enter-surface CTA mapped to Mars
    const landedMars = createEdlState('mars_skycrane_edl', 'autopilot');
    landedMars.outcome = 'landed_safe';
    landedMars.phase = 'flyaway';
    landedMars.altM = 0;
    landedMars.vyMs = 0;
    landedMars.touchdownVyMs = -0.7;
    act(() => {
      edlChannel.publishSnapshot(snapshotEdlState(landedMars));
    });
    const enterBtn = screen.getByTestId('edl-enter-surface-btn');
    expect(enterBtn).toBeTruthy();
    fireEvent.click(enterBtn);
    expect(onEnterSurface).toHaveBeenCalledWith('mars');
  });
});
