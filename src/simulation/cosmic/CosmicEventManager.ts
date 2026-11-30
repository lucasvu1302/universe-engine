import { CosmicEventData } from "../core/types";
import { COSMIC_EVENTS } from "@/data/cosmicEventsData";
import { SimulationEventBus } from "../core/SimulationEventBus";

export type CosmicExtendedEraMode =
  | "AUTO"
  | "INFLATION_QGP"
  | "POP_III_DAWN"
  | "MERGER_TUNER"
  | "HAWKING_ERA";

const extendedEraBridge = {
  override: "AUTO" as CosmicExtendedEraMode,
};

export function setCosmicExtendedEraMode(mode: CosmicExtendedEraMode): void {
  extendedEraBridge.override = mode;
}

export function getCosmicExtendedEraMode(): CosmicExtendedEraMode {
  return extendedEraBridge.override;
}

export interface MergerTuningConfig {
  approachSpeed: number; // 0.5 .. 2.0
  impactParam: number; // 0 .. 28
  gasFraction: number; // 0.2 .. 2.0
  inclinationDeg: number; // 0 .. 85
}

const mergerTuning: MergerTuningConfig = {
  approachSpeed: 1.0,
  impactParam: 12.0,
  gasFraction: 1.0,
  inclinationDeg: 35.0,
};

function clampRange(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function getMergerTuningConfig(): MergerTuningConfig {
  return { ...mergerTuning };
}

export function setMergerTuningConfig(patch: Partial<MergerTuningConfig>): void {
  if (typeof patch.approachSpeed === "number") {
    mergerTuning.approachSpeed = clampRange(patch.approachSpeed, 0.5, 2.0);
  }
  if (typeof patch.impactParam === "number") {
    mergerTuning.impactParam = clampRange(patch.impactParam, 0, 28);
  }
  if (typeof patch.gasFraction === "number") {
    mergerTuning.gasFraction = clampRange(patch.gasFraction, 0.2, 2.0);
  }
  if (typeof patch.inclinationDeg === "number") {
    mergerTuning.inclinationDeg = clampRange(patch.inclinationDeg, 0, 85);
  }
}

export function resetMergerTuningConfig(): void {
  mergerTuning.approachSpeed = 1.0;
  mergerTuning.impactParam = 12.0;
  mergerTuning.gasFraction = 1.0;
  mergerTuning.inclinationDeg = 35.0;
}

export interface CosmicPlaybackState {
  currentEvent: CosmicEventData;
  progress: number; // 0 to 1 within the event
  timeGyrAgo: number;
}

export class CosmicEventManager {
  private static instance: CosmicEventManager;
  private currentEventIndex = 0;
  private eventProgress = 0;
  private eventBus: SimulationEventBus;

  private constructor() {
    this.eventBus = SimulationEventBus.getInstance();

    this.eventBus.on("timeline:time_update", (time) => {
      this.evaluateAtTime(time);
    });
  }

  public static getInstance(): CosmicEventManager {
    if (!CosmicEventManager.instance) {
      CosmicEventManager.instance = new CosmicEventManager();
    }
    return CosmicEventManager.instance;
  }

  public getPlaybackState(): CosmicPlaybackState {
    const currentEvent = COSMIC_EVENTS[this.currentEventIndex] || COSMIC_EVENTS[0];
    return {
      currentEvent,
      progress: this.eventProgress,
      timeGyrAgo: currentEvent.timeGyrAgo
    };
  }

  public selectEventByIndex(index: number): void {
    if (index >= 0 && index < COSMIC_EVENTS.length) {
      this.currentEventIndex = index;
      this.eventProgress = 0;
      this.eventBus.emit("cosmic:event_trigger", COSMIC_EVENTS[index]);
    }
  }

  public evaluateAtTime(timeSeconds: number): CosmicPlaybackState {
    // Each event occupies 15 seconds in the 75-second timeline (0 to 75)
    const eventDuration = 15;
    const totalEvents = COSMIC_EVENTS.length;
    const maxTime = totalEvents * eventDuration;
    const clampedTime = Math.min(Math.max(timeSeconds, 0), maxTime);

    const rawIndex = Math.floor(clampedTime / eventDuration);
    const index = Math.min(rawIndex, totalEvents - 1);
    const progress = clampedTime >= maxTime
      ? 1.0
      : (clampedTime % eventDuration) / eventDuration;

    if (index !== this.currentEventIndex) {
      this.currentEventIndex = index;
      this.eventBus.emit("cosmic:event_trigger", COSMIC_EVENTS[index]);
    }

    this.eventProgress = progress;
    return this.getPlaybackState();
  }
}
