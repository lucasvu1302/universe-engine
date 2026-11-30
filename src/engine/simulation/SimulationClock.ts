import type * as THREE from 'three';
import { computeAxialRotationAngle, computeEllipticalOrbitPosition } from '@/data/orbitMath';
import { computeJ2000VisualPosition } from '@/simulation/ephemeris/EphemerisJ2000Physics';

export interface OrbitParameters {
  distance: number;
  speed: number;
  eccentricity?: number;
  inclinationDeg?: number;
  initialPhase?: number;
  perihelionLongitudeDeg?: number;
  omegaNodeDeg?: number;
  bodyId?: string;
  epochYear?: number;
  j2000EpochEnabled?: boolean;
}

export class SimulationClock {
  private static instance: SimulationClock;

  public simulationTime: number = 0;
  public timeScale: number = 1.0;
  public isPaused: boolean = false;
  public lastFrameTimestamp: number = 0;
  private smoothedDelta: number = 1 / 60;

  private constructor() {
    this.lastFrameTimestamp = performance.now();
  }

  public static getInstance(): SimulationClock {
    if (!SimulationClock.instance) {
      SimulationClock.instance = new SimulationClock();
    }
    return SimulationClock.instance;
  }

  /**
   * Advances the simulation clock by clamped real-time delta.
   * Prevents delta time explosion if tab was backgrounded.
   */
  public update(currentTimestamp: number = performance.now()): number {
    if (this.lastFrameTimestamp === 0) {
      this.lastFrameTimestamp = currentTimestamp;
      return 0;
    }

    const rawDelta = (currentTimestamp - this.lastFrameTimestamp) / 1000;
    this.lastFrameTimestamp = currentTimestamp;

    // Strict delta clamp to 100ms (0.1s)
    const clampedDelta = Math.min(Math.max(0, rawDelta), 0.1);

    if (!this.isPaused) {
      this.simulationTime += clampedDelta * this.timeScale;
    }

    return clampedDelta;
  }

  /**
   * VSync-aligned frame delta stepper with EMA micro-jitter smoothing for butter-smooth 60Hz/120Hz orbital motion.
   */
  public advanceByDelta(rawDeltaSeconds: number): number {
    if (!Number.isFinite(rawDeltaSeconds) || rawDeltaSeconds <= 0) {
      return 0;
    }
    const clamped = Math.min(rawDeltaSeconds, 0.05);
    this.smoothedDelta += (clamped - this.smoothedDelta) * 0.28;

    if (!this.isPaused) {
      this.simulationTime += this.smoothedDelta * this.timeScale;
    }

    return this.smoothedDelta;
  }

  public setTimeScale(scale: number): void {
    // Prevent invalid or NaN values
    if (!Number.isFinite(scale)) return;
    this.timeScale = scale;
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  public reset(): void {
    this.simulationTime = 0;
    this.lastFrameTimestamp = performance.now();
  }

  /**
   * Computes Keplerian-approximated orbital coordinates at the given simulation time.
   * Outputs directly into target vector to guarantee 0 GC allocation.
   */
  public static calculateOrbitPosition(
    params: OrbitParameters,
    time: number,
    target: THREE.Vector3
  ): THREE.Vector3 {
    const {
      distance,
      speed,
      eccentricity = 0.0,
      inclinationDeg = 0.0,
      initialPhase = 0.0,
      perihelionLongitudeDeg = 0.0,
      bodyId,
      epochYear = 2000,
      j2000EpochEnabled = false,
    } = params;

    if (j2000EpochEnabled && bodyId) {
      return SimulationClock.calculateJ2000OrbitPosition(
        bodyId,
        epochYear,
        1 + (Number.isFinite(time) ? time : 0) * 5.0,
        distance,
        target
      );
    }

    return computeEllipticalOrbitPosition(
      {
        distance,
        speed,
        eccentricity,
        inclinationDeg,
        initialPhase,
        perihelionLongitudeDeg,
      },
      time,
      target
    );
  }

  /**
   * Delegates orbital position evaluation to the J2000 6-element Kepler solver.
   */
  public static calculateJ2000OrbitPosition(
    bodyId: string,
    epochYear: number,
    dayOfYear: number,
    visualDistance: number,
    target: THREE.Vector3
  ): THREE.Vector3 {
    return computeJ2000VisualPosition(bodyId, epochYear, dayOfYear, visualDistance, target);
  }

  /**
   * Computes axial rotation angle around Y axis.
   */
  public static calculateRotationAngle(
    rotationSpeed: number,
    time: number
  ): number {
    return computeAxialRotationAngle(rotationSpeed, time);
  }
}
