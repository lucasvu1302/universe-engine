import * as THREE from "three";
import { EarthPeriod, HistoricalEvent } from "../core/types";
import { EARTH_PERIODS, getPeriodAtMa, getEpochStageAtMa } from '@/data/earthHistoryData';
import { SimulationEventBus } from "../core/SimulationEventBus";

export interface EarthClimateState {
  millionYearsAgo: number;
  currentPeriod: EarthPeriod;
  nextPeriod: EarthPeriod | null;
  blendFactor: number;
  epochStage: number; // 0.0 to 5.0 for continuous shader crossfade
  meanTempC: number;
  o2Percent: number;
  co2Ppm: number;
  seaLevelM: number;
  activeImpactGlow: number;
  lastTriggeredEvent: HistoricalEvent | null;
  // Extended Wave 11-26 geological dynamics (F41-F44)
  theiaProgress: number; // 0..1 around -4540..-4440 Ma
  moonCoalescence: number; // 0..1 Moon formation state after Theia impact
  snowballFactor: number; // 0..1 Cryogenian Snowball Earth glaciation (-720..-635 Ma)
  continentalDriftFactor: number; // 0 (Pangaea) .. 1 (Modern) + manual slider offset
  chicxulubProgress: number; // 0..1 asteroid trajectory around -66 Ma
  iceCoverage: number; // 0..1 global glacial albedo fraction
}

export interface PaleoclimatePoint {
  ma: number;
  o2Percent: number;
  co2Ppm: number;
  meanTempC: number;
}

export class EarthTimelineController {
  private static instance: EarthTimelineController;

  private state: EarthClimateState;
  private eventBus: SimulationEventBus;
  private triggeredEventIds = new Set<string>();
  private manualDriftOffset: number | null = null;

  private constructor() {
    this.eventBus = SimulationEventBus.getInstance();
    const initial = getPeriodAtMa(-4540);

    this.state = {
      millionYearsAgo: -4540,
      currentPeriod: initial.current,
      nextPeriod: initial.next,
      blendFactor: 0,
      epochStage: getEpochStageAtMa(-4540),
      meanTempC: initial.current.meanTempC,
      o2Percent: initial.current.o2Percent,
      co2Ppm: initial.current.co2Ppm,
      seaLevelM: initial.current.seaLevelM,
      activeImpactGlow: 0,
      lastTriggeredEvent: null,
      theiaProgress: 0,
      moonCoalescence: 0,
      snowballFactor: 0,
      continentalDriftFactor: 0,
      chicxulubProgress: 0,
      iceCoverage: 0
    };

    this.eventBus.on("timeline:time_update", (time) => {
      this.evaluateAtMa(time);
    });
  }

  public static getInstance(): EarthTimelineController {
    if (!EarthTimelineController.instance) {
      EarthTimelineController.instance = new EarthTimelineController();
    }
    return EarthTimelineController.instance;
  }

  public getState(): EarthClimateState {
    return this.state;
  }

  public setManualDriftOffset(offset: number | null): void {
    this.manualDriftOffset =
      offset === null ? null : THREE.MathUtils.clamp(offset, 0, 1);
    this.evaluateAtMa(this.state.millionYearsAgo);
  }

  public getManualDriftOffset(): number | null {
    return this.manualDriftOffset;
  }

  public getPaleoclimateCurve(samples = 48): PaleoclimatePoint[] {
    const pts: PaleoclimatePoint[] = [];
    for (let i = 0; i < samples; i++) {
      const ma = THREE.MathUtils.lerp(-4540, 0, i / (samples - 1));
      const { current, next, blendFactor } = getPeriodAtMa(ma);
      const nextP = next || current;
      let temp = THREE.MathUtils.lerp(current.meanTempC, nextP.meanTempC, blendFactor);
      let o2 = THREE.MathUtils.lerp(current.o2Percent, nextP.o2Percent, blendFactor);
      let co2 = THREE.MathUtils.lerp(current.co2Ppm, nextP.co2Ppm, blendFactor);

      // Cryogenian Snowball Earth (-720 to -635 Ma) dip
      const snowDist = Math.abs(ma - (-678));
      if (snowDist < 55) {
        const sf = 1.0 - snowDist / 55;
        temp = THREE.MathUtils.lerp(temp, -42, sf);
        co2 = THREE.MathUtils.lerp(co2, 280, sf * 0.7);
      }
      // Great Oxidation Event jump around -2400 Ma
      if (ma > -2400 && ma < -1800) {
        o2 = Math.max(o2, 4.5 + ((ma + 2400) / 600) * 6.0);
      }

      pts.push({ ma, o2Percent: o2, co2Ppm: co2, meanTempC: temp });
    }
    return pts;
  }

  public evaluateAtMa(millionYearsAgo: number): EarthClimateState {
    const ma = Math.min(Math.max(millionYearsAgo, -4540), 0);
    const { current, next, blendFactor } = getPeriodAtMa(ma);

    const epochStage = getEpochStageAtMa(ma);

    // Interpolate climate scalars
    const nextP = next || current;
    let temp = THREE.MathUtils.lerp(current.meanTempC, nextP.meanTempC, blendFactor);
    const o2 = THREE.MathUtils.lerp(current.o2Percent, nextP.o2Percent, blendFactor);
    let co2 = THREE.MathUtils.lerp(current.co2Ppm, nextP.co2Ppm, blendFactor);
    const sea = THREE.MathUtils.lerp(current.seaLevelM, nextP.seaLevelM, blendFactor);

    // Snowball Earth Cryogenian glaciation (-740..-620 Ma, peaking at -700..-650 Ma)
    const snowballDist = Math.abs(ma - (-680));
    const snowballFactor =
      snowballDist < 65 ? THREE.MathUtils.smoothstep(65 - snowballDist, 0, 40) : 0;
    if (snowballFactor > 0) {
      temp = THREE.MathUtils.lerp(temp, -42, snowballFactor);
      co2 = THREE.MathUtils.lerp(co2, 320, snowballFactor * 0.65);
    }

    // Theia moon-forming impact window (-4540..-4420 Ma, impact at -4500 Ma)
    const theiaProgress =
      ma <= -4420 ? THREE.MathUtils.clamp((ma - (-4540)) / 120, 0, 1) : 1;
    const moonCoalescence =
      ma <= -4500 ? 0 : THREE.MathUtils.clamp((ma - (-4500)) / 180, 0.25, 1);

    // Continental drift progression (0 at Pangaea -250 Ma -> 1 at Present Day 0 Ma, or manual slider)
    const autoDrift =
      ma < -250
        ? THREE.MathUtils.clamp((ma + 540) / 290, 0, 1) * 0.35
        : THREE.MathUtils.clamp((ma - (-250)) / 250, 0, 1);
    const continentalDriftFactor =
      this.manualDriftOffset !== null ? this.manualDriftOffset : autoDrift;

    // Chicxulub asteroid approach & impact (-72..-60 Ma, impact at -66 Ma)
    const chicxulubDist = Math.abs(ma - (-66));
    const chicxulubProgress =
      chicxulubDist < 10 ? THREE.MathUtils.clamp(1.0 - chicxulubDist / 10, 0, 1) : 0;

    // Ice coverage combines Cryogenian Snowball Earth + Quaternary Ice Age
    const quatIce =
      ma > -3 && ma < -0.01 ? 0.42 : 0;
    const iceCoverage = Math.max(snowballFactor * 0.94, quatIce);

    // Check for geological events around current Ma (within window)
    let impactGlow = 0;
    for (const period of EARTH_PERIODS) {
      for (const ev of period.events) {
        const diff = Math.abs(ma - ev.millionYearsAgo);
        if (diff < 15) {
          if (!this.triggeredEventIds.has(ev.id)) {
            this.triggeredEventIds.add(ev.id);
            this.state.lastTriggeredEvent = ev;
            this.eventBus.emit("earth:event_trigger", ev);
          }
          if (ev.visualEffect === "asteroid_impact") {
            impactGlow = Math.max(impactGlow, 1.0 - diff / 15);
          }
        }
      }
    }

    this.state.millionYearsAgo = ma;
    this.state.currentPeriod = current;
    this.state.nextPeriod = next;
    this.state.blendFactor = blendFactor;
    this.state.epochStage = epochStage;
    this.state.meanTempC = temp;
    this.state.o2Percent = o2;
    this.state.co2Ppm = co2;
    this.state.seaLevelM = sea;
    this.state.activeImpactGlow = impactGlow;
    this.state.theiaProgress = theiaProgress;
    this.state.moonCoalescence = moonCoalescence;
    this.state.snowballFactor = snowballFactor;
    this.state.continentalDriftFactor = continentalDriftFactor;
    this.state.chicxulubProgress = chicxulubProgress;
    this.state.iceCoverage = iceCoverage;

    this.eventBus.emit("earth:period_change", current, next, blendFactor);
    return this.state;
  }
}
