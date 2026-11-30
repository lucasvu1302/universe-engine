import { AudioManager } from '@/engine/audio/AudioManager';

export type SpatialVec3Input =
  | { readonly x: number; readonly y: number; readonly z: number }
  | readonly [number, number, number];

export const MAX_SPATIAL_AUDIO_HZ = 15;
export const MIN_LISTENER_INTERVAL_MS = 67; // 1000 / 67 ≈ 14.925 Hz <= 15 Hz
export const MIN_LANDMARK_CUE_INTERVAL_MS = 220;

const LANDMARK_CUE_PROFILES: Record<
  string,
  { frequency: number; duration: number; type: OscillatorType; gain: number }
> = {
  sun: { frequency: 220, duration: 0.36, type: 'sine', gain: 0.16 },
  jupiter: { frequency: 165, duration: 0.34, type: 'triangle', gain: 0.18 },
  saturn: { frequency: 293.66, duration: 0.4, type: 'sine', gain: 0.16 },
  uranus: { frequency: 392, duration: 0.32, type: 'sine', gain: 0.15 },
  neptune: { frequency: 349.23, duration: 0.34, type: 'sine', gain: 0.15 },
  earth: { frequency: 440, duration: 0.28, type: 'sine', gain: 0.16 },
  mars: { frequency: 261.63, duration: 0.3, type: 'triangle', gain: 0.15 },
  sgr_a_star: { frequency: 110, duration: 0.48, type: 'sawtooth', gain: 0.14 },
  cygnus_x1: { frequency: 130.81, duration: 0.44, type: 'sawtooth', gain: 0.14 },
  psr_b1257: { frequency: 740, duration: 0.18, type: 'triangle', gain: 0.16 },
  alpha_centauri: { frequency: 523.25, duration: 0.32, type: 'sine', gain: 0.15 },
};

function writeTupleFromInput(
  input: SpatialVec3Input,
  out: [number, number, number]
): boolean {
  let x: number;
  let y: number;
  let z: number;

  if (Array.isArray(input)) {
    x = input[0];
    y = input[1];
    z = input[2];
  } else {
    const vec = input as { readonly x: number; readonly y: number; readonly z: number };
    x = vec.x;
    y = vec.y;
    z = vec.z;
  }

  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    return false;
  }

  out[0] = x;
  out[1] = y;
  out[2] = z;
  return true;
}

/**
 * Coordinates 3D Web Audio HRTF spatial listener and landmark cues with strict <= 15 Hz throttling
 * and zero per-frame Three.js Vector3 heap allocations.
 */
export class SpatialSceneAudioDirector {
  private static instance: SpatialSceneAudioDirector;

  private readonly posTuple: [number, number, number] = [0, 0, 0];
  private readonly forwardTuple: [number, number, number] = [0, 0, -1];
  private readonly upTuple: [number, number, number] = [0, 1, 0];
  private readonly cuePosTuple: [number, number, number] = [0, 0, 0];

  private lastListenerUpdateMs = Number.NEGATIVE_INFINITY;
  private lastCueMs = Number.NEGATIVE_INFINITY;
  private lastCueId: string | null = null;

  private constructor() {}

  public static getInstance(): SpatialSceneAudioDirector {
    if (!SpatialSceneAudioDirector.instance) {
      SpatialSceneAudioDirector.instance = new SpatialSceneAudioDirector();
    }
    return SpatialSceneAudioDirector.instance;
  }

  public reset(): void {
    this.lastListenerUpdateMs = Number.NEGATIVE_INFINITY;
    this.lastCueMs = Number.NEGATIVE_INFINITY;
    this.lastCueId = null;
    this.posTuple[0] = 0;
    this.posTuple[1] = 0;
    this.posTuple[2] = 0;
    this.forwardTuple[0] = 0;
    this.forwardTuple[1] = 0;
    this.forwardTuple[2] = -1;
    this.upTuple[0] = 0;
    this.upTuple[1] = 1;
    this.upTuple[2] = 0;
  }

  public updateFromCamera(
    pos: SpatialVec3Input,
    forward: SpatialVec3Input,
    up: SpatialVec3Input,
    nowMs: number,
    enabled: boolean
  ): boolean {
    if (!enabled || !Number.isFinite(nowMs)) {
      return false;
    }
    if (nowMs - this.lastListenerUpdateMs < MIN_LISTENER_INTERVAL_MS) {
      return false;
    }

    if (
      !writeTupleFromInput(pos, this.posTuple) ||
      !writeTupleFromInput(forward, this.forwardTuple) ||
      !writeTupleFromInput(up, this.upTuple)
    ) {
      return false;
    }

    try {
      AudioManager.getInstance().updateSpatialListener(
        this.posTuple,
        this.forwardTuple,
        this.upTuple
      );
      this.lastListenerUpdateMs = nowMs;
      return true;
    } catch {
      return false;
    }
  }

  public triggerLandmarkCue(
    id: string,
    position: SpatialVec3Input,
    enabled: boolean,
    nowMs: number = typeof performance !== 'undefined' ? performance.now() : Date.now()
  ): boolean {
    if (!enabled || !Number.isFinite(nowMs)) {
      return false;
    }
    if (
      this.lastCueId === id &&
      nowMs - this.lastCueMs < MIN_LANDMARK_CUE_INTERVAL_MS
    ) {
      return false;
    }
    if (!writeTupleFromInput(position, this.cuePosTuple)) {
      return false;
    }

    const profile = LANDMARK_CUE_PROFILES[id] ?? {
      frequency: 440,
      duration: 0.28,
      type: 'sine' as OscillatorType,
      gain: 0.16,
    };

    try {
      const played = AudioManager.getInstance().playSpatialCue({
        position: this.cuePosTuple,
        frequency: profile.frequency,
        duration: profile.duration,
        type: profile.type,
        gain: profile.gain,
      });
      this.lastCueMs = nowMs;
      this.lastCueId = id;
      return played;
    } catch {
      return false;
    }
  }
}

export default SpatialSceneAudioDirector;
