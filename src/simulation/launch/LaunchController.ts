import * as THREE from "three";
import { LaunchStep } from "../core/types";
import { LAUNCH_STEPS, getLaunchStepAtTime } from '@/data/launchProfileData';
import { AtmosphereController } from "./AtmosphereController";
import { CameraDirector } from "../camera/CameraDirector";
import { SimulationEventBus } from "../core/SimulationEventBus";
import {
  type AerocaptureHeatStatus,
  type BoosterLandingPhase,
  createInitialDockingState,
  createInitialEvaState,
  type DockingRcsInput,
  type DockingSimulationState,
  type EvaTetherInput,
  type EvaTetherState,
  LAUNCH_VEHICLE_SPECS,
  type LaunchFlightMode,
  type LaunchVehicleId,
  stepClohessyWiltshireDocking,
  stepEvaTether,
} from "./LaunchVehiclesAndDocking";

export interface LaunchTrajectoryState {
  timeSeconds: number;
  altitudeKm: number;
  velocityKms: number;
  accelerationG: number;
  machNumber: number;
  pitchDeg: number;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  currentStep: LaunchStep;
  stage1Separated: boolean;
  fairingJettisoned: boolean;
  // Extended Wave 11-26 Launch, Booster, Steering & Thermal fields
  vehicleId: LaunchVehicleId;
  flightMode: LaunchFlightMode;
  boosterLandingMode: boolean;
  boosterPhase: BoosterLandingPhase;
  manualSteeringEnabled: boolean;
  manualPitchOffsetDeg: number;
  dynamicPressureKpa: number;
  aerothermalHeatC: number;
  aerocaptureStatus: AerocaptureHeatStatus;
}

export class LaunchController {
  private static instance: LaunchController;

  private currentStep: LaunchStep = LAUNCH_STEPS[0];
  private trajectoryState: LaunchTrajectoryState;
  private atmosphereController: AtmosphereController;
  private cameraDirector: CameraDirector;
  private eventBus: SimulationEventBus;

  private vehicleId: LaunchVehicleId = "falcon_9";
  private flightMode: LaunchFlightMode = "ascent";
  private boosterLandingMode = true;
  private manualSteeringEnabled = false;
  private manualPitchOffsetDeg = 0;

  private dockingState: DockingSimulationState = createInitialDockingState();
  private evaState: EvaTetherState = createInitialEvaState();

  // Working vectors
  private rocketPos = new THREE.Vector3();
  private rocketQuat = new THREE.Quaternion();
  private euler = new THREE.Euler(0, 0, 0, "YXZ");

  private constructor() {
    this.atmosphereController = AtmosphereController.getInstance();
    this.cameraDirector = CameraDirector.getInstance();
    this.eventBus = SimulationEventBus.getInstance();

    this.trajectoryState = {
      timeSeconds: 0,
      altitudeKm: 0,
      velocityKms: 0,
      accelerationG: 1.0,
      machNumber: 0,
      pitchDeg: 90,
      position: this.rocketPos,
      quaternion: this.rocketQuat,
      currentStep: this.currentStep,
      stage1Separated: false,
      fairingJettisoned: false,
      vehicleId: this.vehicleId,
      flightMode: this.flightMode,
      boosterLandingMode: this.boosterLandingMode,
      boosterPhase: "ATTACHED",
      manualSteeringEnabled: false,
      manualPitchOffsetDeg: 0,
      dynamicPressureKpa: 0,
      aerothermalHeatC: 22,
      aerocaptureStatus: "NOMINAL"
    };

    // Listen to timeline updates
    this.eventBus.on("timeline:time_update", (time) => {
      this.evaluateAtTime(time);
    });
  }

  public static getInstance(): LaunchController {
    if (!LaunchController.instance) {
      LaunchController.instance = new LaunchController();
    }
    return LaunchController.instance;
  }

  public getTrajectoryState(): LaunchTrajectoryState {
    return this.trajectoryState;
  }

  public getVehicleId(): LaunchVehicleId {
    return this.vehicleId;
  }

  public setVehicleId(id: LaunchVehicleId): void {
    this.vehicleId = id;
    this.trajectoryState.vehicleId = id;
    this.evaluateAtTime(this.trajectoryState.timeSeconds);
  }

  public getFlightMode(): LaunchFlightMode {
    return this.flightMode;
  }

  public setFlightMode(mode: LaunchFlightMode): void {
    this.flightMode = mode;
    this.trajectoryState.flightMode = mode;
    if (mode === "docking") {
      this.dockingState = createInitialDockingState();
    } else if (mode === "eva") {
      this.evaState = createInitialEvaState();
    }
  }

  public getBoosterLandingMode(): boolean {
    return this.boosterLandingMode;
  }

  public setBoosterLandingMode(enabled: boolean): void {
    this.boosterLandingMode = enabled;
    this.trajectoryState.boosterLandingMode = enabled;
  }

  public getManualSteeringEnabled(): boolean {
    return this.manualSteeringEnabled;
  }

  public setManualSteeringEnabled(enabled: boolean): void {
    this.manualSteeringEnabled = enabled;
    this.trajectoryState.manualSteeringEnabled = enabled;
    if (!enabled) {
      this.manualPitchOffsetDeg = 0;
      this.trajectoryState.manualPitchOffsetDeg = 0;
    }
  }

  public nudgeManualPitch(deltaDeg: number): void {
    if (!this.manualSteeringEnabled) {
      this.manualSteeringEnabled = true;
      this.trajectoryState.manualSteeringEnabled = true;
    }
    this.manualPitchOffsetDeg = THREE.MathUtils.clamp(
      this.manualPitchOffsetDeg + deltaDeg,
      -25,
      25
    );
    this.trajectoryState.manualPitchOffsetDeg = this.manualPitchOffsetDeg;
  }

  public getDockingState(): DockingSimulationState {
    return this.dockingState;
  }

  public resetDocking(): void {
    this.dockingState = createInitialDockingState();
  }

  public stepDocking(input: DockingRcsInput, dt: number): DockingSimulationState {
    return stepClohessyWiltshireDocking(this.dockingState, input, dt);
  }

  public getEvaState(): EvaTetherState {
    return this.evaState;
  }

  public resetEva(): void {
    this.evaState = createInitialEvaState();
  }

  public stepEva(input: EvaTetherInput, dt: number): EvaTetherState {
    return stepEvaTether(this.evaState, input, dt);
  }

  public evaluateAtTime(timeSeconds: number): LaunchTrajectoryState {
    const spec = LAUNCH_VEHICLE_SPECS[this.vehicleId];
    const step = getLaunchStepAtTime(timeSeconds);
    const stepDuration = Math.max(step.duration, 0.001);
    const stepT = Math.min(Math.max((timeSeconds - step.startTime) / stepDuration, 0), 1);

    // 1. Interpolate scalar telemetry
    const altKm = THREE.MathUtils.lerp(step.altitudeKm[0], step.altitudeKm[1], stepT);
    const velKms = THREE.MathUtils.lerp(step.velocityKms[0], step.velocityKms[1], stepT);
    const gScale =
      this.vehicleId === "falcon_9" ? 1.0 : spec.peakAccelG / 3.8;
    const gForce = THREE.MathUtils.lerp(step.accelerationG[0], step.accelerationG[1], stepT) * gScale;

    // Speed of sound roughly 0.34 km/s (1225 km/h) in troposphere
    const mach = velKms / 0.34;

    // 2. Gravity Turn trajectory (plus optional manual steering offset):
    // Vertical (90 deg) for first 15s, then pitches down to 2 deg at 280s
    let pitchDeg = 90;
    if (timeSeconds > 15) {
      const turnProgress = Math.min((timeSeconds - 15) / 265, 1.0);
      const smoothTurn = Math.sin((turnProgress * Math.PI) / 2);
      pitchDeg = 90 - smoothTurn * 88;
    }
    if (this.manualSteeringEnabled && timeSeconds > 15) {
      pitchDeg = THREE.MathUtils.clamp(pitchDeg + this.manualPitchOffsetDeg, 0, 90);
    }

    // 3. Staging & booster landing flags
    const sepTime = spec.stageSepTimeSec;
    const stage1Separated = timeSeconds >= sepTime;
    const fairingJettisoned = timeSeconds >= 140;

    let boosterPhase: BoosterLandingPhase = "ATTACHED";
    if (stage1Separated) {
      if (!this.boosterLandingMode || !spec.boosterReusable) {
        boosterPhase = "BOOSTBACK";
      } else {
        const sinceSep = timeSeconds - sepTime;
        if (sinceSep < 14) boosterPhase = "BOOSTBACK";
        else if (sinceSep < 28) boosterPhase = "ENTRY_BURN";
        else if (sinceSep < 42) boosterPhase = "LANDING_BURN";
        else boosterPhase = "LANDED";
      }
    }

    // 4. Calculate C2-smooth 3D Scene Coordinates (zero piecewise altitude/downrange velocity kinks)
    let visualAlt = 0;
    if (timeSeconds > 10) {
      const tLift = timeSeconds - 10;
      const liftoffEase = (tLift * tLift) / (tLift + 8.0);
      visualAlt = liftoffEase * (8.2 / (1.0 + tLift / 290.0));
    }

    // Smooth C2 downrange curve building seamlessly after pitch-over at T+15s
    let downrange = 0;
    if (timeSeconds > 15) {
      const dt = timeSeconds - 15;
      const turnEase = (dt * dt) / (dt + 12.0);
      downrange = turnEase * (0.68 + 0.015 * dt);
    }

    this.rocketPos.set(0, visualAlt, downrange);

    // Orientation: rocket model is built aligned along +Y axis
    const pitchRad = THREE.MathUtils.degToRad(90 - pitchDeg);
    this.euler.set(pitchRad, 0, 0);
    this.rocketQuat.setFromEuler(this.euler);

    // 5. Update Atmosphere & Compute Max-Q Dynamic Pressure (kPa) + Aerocapture Thermal Load
    const atm = this.atmosphereController.update(altKm, velKms);
    const rhoKgM3 = 1.225 * atm.density;
    const vMs = velKms * 1000;
    const dynamicPressureKpa = (0.5 * rhoKgM3 * vMs * vMs * spec.maxQFactor) / 1000;

    // Aerothermal heating peaks on high-speed atmospheric flight / steep manual pitch
    const pitchPenalty = Math.abs(this.manualPitchOffsetDeg) * 18;
    const aeroHeat =
      22 +
      dynamicPressureKpa * 11.5 +
      atm.reentryGlow * 1150 +
      (altKm > 15 && altKm < 90 ? pitchPenalty : 0);
    const aerocaptureStatus: AerocaptureHeatStatus =
      aeroHeat > spec.heatLimitC * 0.85
        ? "CRITICAL"
        : aeroHeat > spec.heatLimitC * 0.55
        ? "ELEVATED"
        : "NOMINAL";

    // 6. Subtle external acoustic rumble only at Liftoff (T+10..17s) & peak Max-Q (T+67..74s)
    if (timeSeconds >= 10 && timeSeconds <= 17) {
      const liftEnvelope = Math.sin(((timeSeconds - 10) / 7) * Math.PI);
      this.cameraDirector.triggerShake(liftEnvelope * 0.12, 0.12);
    } else if (timeSeconds >= 67 && timeSeconds <= 74) {
      const maxQEnvelope = Math.sin(((timeSeconds - 67) / 7) * Math.PI);
      this.cameraDirector.triggerShake(maxQEnvelope * 0.08, 0.12);
    }
    this.cameraDirector.updateRocketPose(this.rocketPos, this.rocketQuat);

    // 7. Update internal state
    this.trajectoryState.timeSeconds = timeSeconds;
    this.trajectoryState.altitudeKm = altKm;
    this.trajectoryState.velocityKms = velKms;
    this.trajectoryState.accelerationG = gForce;
    this.trajectoryState.machNumber = mach;
    this.trajectoryState.pitchDeg = pitchDeg;
    this.trajectoryState.currentStep = step;
    this.trajectoryState.stage1Separated = stage1Separated;
    this.trajectoryState.fairingJettisoned = fairingJettisoned;
    this.trajectoryState.vehicleId = this.vehicleId;
    this.trajectoryState.flightMode = this.flightMode;
    this.trajectoryState.boosterLandingMode = this.boosterLandingMode;
    this.trajectoryState.boosterPhase = boosterPhase;
    this.trajectoryState.manualSteeringEnabled = this.manualSteeringEnabled;
    this.trajectoryState.manualPitchOffsetDeg = this.manualPitchOffsetDeg;
    this.trajectoryState.dynamicPressureKpa = dynamicPressureKpa;
    this.trajectoryState.aerothermalHeatC = aeroHeat;
    this.trajectoryState.aerocaptureStatus = aerocaptureStatus;

    // 8. Dispatch events
    if (step.id !== this.currentStep.id) {
      this.currentStep = step;
      this.eventBus.emit("launch:step_change", step);
      if (step.narration) {
        this.eventBus.emit("story:show", step.narration);
      }
    }
    this.eventBus.emit("launch:telemetry_update", altKm, velKms, gForce, step.phase);

    return this.trajectoryState;
  }
}
