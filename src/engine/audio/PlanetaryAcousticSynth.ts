/**
 * PlanetaryAcousticSynth.ts
 * 100% Native Web Audio API atmospheric acoustics & voice-filter simulator.
 * Computes speed of sound c = sqrt(gamma * R * T / M) and acoustic impedance Z = rho * c.
 * Safe when soundEnabled = false or AudioContext is unavailable.
 */
import { useAppStore } from '@/stores/useAppStore';

const UNIVERSAL_GAS_CONSTANT = 8.314462618; // J / (mol * K)
const EARTH_REF_SOUND_SPEED_MS = 340.29;

interface AtmosphereGasSpec {
  gamma: number;
  molarMassKgMol: number;
  temperatureK: number;
  pressureBar: number;
  densityKgM3: number;
}

const ATMOSPHERE_SPECS: Record<string, AtmosphereGasSpec> = {
  venus: {
    gamma: 1.24,
    molarMassKgMol: 0.04401, // CO2 supercritical near surface
    temperatureK: 737,
    pressureBar: 92.0,
    densityKgM3: 65.0,
  },
  earth: {
    gamma: 1.4,
    molarMassKgMol: 0.028964, // N2/O2
    temperatureK: 288.15,
    pressureBar: 1.013,
    densityKgM3: 1.225,
  },
  mars: {
    gamma: 1.3,
    molarMassKgMol: 0.04334, // CO2 thin
    temperatureK: 230.0,
    pressureBar: 0.0061,
    densityKgM3: 0.02,
  },
  jupiter: {
    gamma: 1.42,
    molarMassKgMol: 0.00222, // H2/He at ~1 bar cloud deck
    temperatureK: 165.0,
    pressureBar: 1.0,
    densityKgM3: 0.16,
  },
  saturn: {
    gamma: 1.42,
    molarMassKgMol: 0.00214,
    temperatureK: 134.0,
    pressureBar: 1.0,
    densityKgM3: 0.19,
  },
  uranus: {
    gamma: 1.41,
    molarMassKgMol: 0.00264,
    temperatureK: 76.0,
    pressureBar: 1.0,
    densityKgM3: 0.42,
  },
  neptune: {
    gamma: 1.41,
    molarMassKgMol: 0.00264,
    temperatureK: 72.0,
    pressureBar: 1.0,
    densityKgM3: 0.45,
  },
  titan: {
    gamma: 1.4,
    molarMassKgMol: 0.02801, // Dense N2
    temperatureK: 94.0,
    pressureBar: 1.45,
    densityKgM3: 5.3,
  },
  dwarf_pluto: {
    gamma: 1.4,
    molarMassKgMol: 0.02801, // Microbar N2 tenuous
    temperatureK: 44.0,
    pressureBar: 0.00001,
    densityKgM3: 0.00008,
  },
};

export interface AtmosphericAcousticProfile {
  bodyId: string;
  hasAtmosphere: boolean;
  soundSpeedMs: number;
  gamma: number;
  molarMassKgMol: number;
  temperatureK: number;
  pressureBar: number;
  densityKgM3: number;
  acousticImpedanceRayl: number;
  voicePitchRatio: number;
}

export interface AcousticPlayResult {
  played: boolean;
  reason?: 'muted' | 'vacuum' | 'unavailable';
  soundSpeedMs: number;
  voicePitchRatio: number;
}

/**
 * Computes atmospheric speed of sound c = sqrt(gamma * R * T / M) in m/s.
 * Returns 0 for airless vacuum worlds (Moon, Mercury, Phobos, asteroids, etc.).
 */
export function computeAtmosphericSoundSpeedMs(bodyId: string): number {
  const spec = ATMOSPHERE_SPECS[bodyId];
  if (!spec || spec.molarMassKgMol <= 0 || spec.temperatureK <= 0 || spec.gamma <= 0) {
    return 0;
  }
  const speed = Math.sqrt((spec.gamma * UNIVERSAL_GAS_CONSTANT * spec.temperatureK) / spec.molarMassKgMol);
  return Number.isFinite(speed) ? Number(speed.toFixed(2)) : 0;
}

export function getAtmosphericAcousticProfile(bodyId: string): AtmosphericAcousticProfile {
  const spec = ATMOSPHERE_SPECS[bodyId];
  const soundSpeedMs = computeAtmosphericSoundSpeedMs(bodyId);
  if (!spec || soundSpeedMs <= 0) {
    return {
      bodyId,
      hasAtmosphere: false,
      soundSpeedMs: 0,
      gamma: 0,
      molarMassKgMol: 0,
      temperatureK: 0,
      pressureBar: 0,
      densityKgM3: 0,
      acousticImpedanceRayl: 0,
      voicePitchRatio: 0,
    };
  }

  return {
    bodyId,
    hasAtmosphere: true,
    soundSpeedMs,
    gamma: spec.gamma,
    molarMassKgMol: spec.molarMassKgMol,
    temperatureK: spec.temperatureK,
    pressureBar: spec.pressureBar,
    densityKgM3: spec.densityKgM3,
    acousticImpedanceRayl: Number((spec.densityKgM3 * soundSpeedMs).toFixed(2)),
    voicePitchRatio: Number((soundSpeedMs / EARTH_REF_SOUND_SPEED_MS).toFixed(3)),
  };
}

export class PlanetaryAcousticSynth {
  private static instance: PlanetaryAcousticSynth;
  private ctx: AudioContext | null = null;
  private activeNodes: Array<{ stop?: () => void; disconnect?: () => void }> = [];
  private stopTimer: ReturnType<typeof setTimeout> | null = null;

  private constructor() {}

  public static getInstance(): PlanetaryAcousticSynth {
    if (!PlanetaryAcousticSynth.instance) {
      PlanetaryAcousticSynth.instance = new PlanetaryAcousticSynth();
    }
    return PlanetaryAcousticSynth.instance;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    try {
      const win = window as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const AudioCtx = win.AudioContext || win.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      return this.ctx;
    } catch {
      this.ctx = null;
      return null;
    }
  }

  public stop(): void {
    if (this.stopTimer !== null) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    for (const node of this.activeNodes) {
      try {
        node.stop?.();
      } catch {
        // Ignore already-stopped nodes
      }
      try {
        node.disconnect?.();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.activeNodes = [];
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {
        // Ignore close errors
      }
      this.ctx = null;
    }
  }

  /**
   * Synthesizes planetary atmospheric wind & voice-formant shift.
   * Respects `useAppStore.getState().soundEnabled` and never throws in headless/muted environments.
   */
  public playPlanetAtmosphere(bodyId: string, durationSec = 1.6): AcousticPlayResult {
    const profile = getAtmosphericAcousticProfile(bodyId);
    const soundEnabled = useAppStore.getState().soundEnabled;

    if (!soundEnabled) {
      return {
        played: false,
        reason: 'muted',
        soundSpeedMs: profile.soundSpeedMs,
        voicePitchRatio: profile.voicePitchRatio,
      };
    }

    if (!profile.hasAtmosphere) {
      return {
        played: false,
        reason: 'vacuum',
        soundSpeedMs: 0,
        voicePitchRatio: 0,
      };
    }

    const ctx = this.ensureContext();
    if (!ctx) {
      return {
        played: false,
        reason: 'unavailable',
        soundSpeedMs: profile.soundSpeedMs,
        voicePitchRatio: profile.voicePitchRatio,
      };
    }

    this.stop();

    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        void ctx.resume();
      }

      const now = ctx.currentTime;
      const dur = Math.min(4.0, Math.max(0.25, Number.isFinite(durationSec) ? durationSec : 1.6));

      const masterGain = ctx.createGain();
      const osc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();

      // Scale timbre with speed of sound & atmospheric density
      const baseHz = Math.min(880, Math.max(65, 160 * profile.voicePitchRatio));
      osc.type = profile.pressureBar > 5 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(baseHz, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, baseHz * 0.92), now + dur);

      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(Math.max(36, baseHz * 0.5), now);

      const amp = Math.min(0.24, Math.max(0.03, 0.08 + Math.log10(profile.pressureBar + 1) * 0.05));
      masterGain.gain.setValueAtTime(0.001, now);
      masterGain.gain.linearRampToValueAtTime(amp, now + 0.08);
      masterGain.gain.linearRampToValueAtTime(0.0001, now + dur);

      // Optional BiquadFilter when available (mock AudioContext in tests may omit createBiquadFilter)
      if (typeof ctx.createBiquadFilter === 'function') {
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(Math.min(2400, Math.max(120, 420 * profile.voicePitchRatio)), now);
        filter.Q.setValueAtTime(profile.pressureBar > 5 ? 3.5 : 1.8, now);
        osc.connect(filter);
        subOsc.connect(filter);
        filter.connect(masterGain);
        this.activeNodes.push(filter);
      } else {
        osc.connect(masterGain);
        subOsc.connect(masterGain);
      }

      masterGain.connect(ctx.destination);
      osc.start(now);
      subOsc.start(now);
      osc.stop(now + dur);
      subOsc.stop(now + dur);

      this.activeNodes.push(osc, subOsc, masterGain);
      this.stopTimer = setTimeout(() => {
        this.stop();
      }, dur * 1000 + 50);

      return {
        played: true,
        soundSpeedMs: profile.soundSpeedMs,
        voicePitchRatio: profile.voicePitchRatio,
      };
    } catch {
      this.stop();
      return {
        played: false,
        reason: 'unavailable',
        soundSpeedMs: profile.soundSpeedMs,
        voicePitchRatio: profile.voicePitchRatio,
      };
    }
  }
}
