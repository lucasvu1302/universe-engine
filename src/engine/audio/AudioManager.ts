import { useAppStore } from '@/stores/useAppStore';

export interface SpatialCueOptions {
  position: [number, number, number];
  frequency?: number;
  duration?: number;
  type?: OscillatorType;
  gain?: number;
  refDistance?: number;
  maxDistance?: number;
  rolloffFactor?: number;
}

export class AudioManager {
  private static instance: AudioManager;

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private warpGain: GainNode | null = null;

  private ambientOsc: OscillatorNode | null = null;
  private warpOsc: OscillatorNode | null = null;
  private warpFilter: BiquadFilterNode | null = null;

  private isInitialized = false;
  private lastHitSfxMs = 0;

  private constructor() {
    // Lazy initialized on first user interaction
  }

  public static getInstance(): AudioManager {
    if (!AudioManager.instance) {
      AudioManager.instance = new AudioManager();
    }
    return AudioManager.instance;
  }

  public init(): void {
    if (this.isInitialized) return;

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // Master bus
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.3, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // Ambient bus
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.setValueAtTime(0.15, this.ctx.currentTime);
      this.ambientGain.connect(this.masterGain);

      // UI bus
      this.uiGain = this.ctx.createGain();
      this.uiGain.gain.setValueAtTime(0.25, this.ctx.currentTime);
      this.uiGain.connect(this.masterGain);

      // Cinematic Warp bus
      this.warpGain = this.ctx.createGain();
      this.warpGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.warpGain.connect(this.masterGain);

      this.setupAmbientDrone();
      this.setupWarpSynthesizer();

      this.isInitialized = true;
    } catch (err) {
      // Graceful fallback if Web Audio is unsupported
      console.warn('Web Audio API not supported or blocked:', err);
    }
  }

  private setupAmbientDrone(): void {
    if (!this.ctx || !this.ambientGain) return;

    // Deep cosmic fundamental (sub-bass 55Hz sine wave with slow LFO)
    this.ambientOsc = this.ctx.createOscillator();
    this.ambientOsc.type = 'sine';
    this.ambientOsc.frequency.setValueAtTime(55, this.ctx.currentTime);

    // Warm low-pass filter
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, this.ctx.currentTime);

    this.ambientOsc.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientOsc.start();
  }

  private setupWarpSynthesizer(): void {
    if (!this.ctx || !this.warpGain) return;

    this.warpOsc = this.ctx.createOscillator();
    this.warpOsc.type = 'sawtooth';
    this.warpOsc.frequency.setValueAtTime(80, this.ctx.currentTime);

    this.warpFilter = this.ctx.createBiquadFilter();
    this.warpFilter.type = 'bandpass';
    this.warpFilter.frequency.setValueAtTime(400, this.ctx.currentTime);
    this.warpFilter.Q.setValueAtTime(3.0, this.ctx.currentTime);

    this.warpOsc.connect(this.warpFilter);
    this.warpFilter.connect(this.warpGain);
    this.warpOsc.start();
  }

  public playUIClick(): void {
    if (!this.ctx || !this.uiGain || !useAppStore.getState().soundEnabled) return;
    this.ensureContextRunning();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    const now = this.ctx.currentTime;
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.08);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.uiGain);

    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playUIHover(): void {
    if (!this.ctx || !this.uiGain || !useAppStore.getState().soundEnabled) return;
    this.ensureContextRunning();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    const now = this.ctx.currentTime;
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.04);

    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    gain.connect(this.uiGain);

    osc.start(now);
    osc.stop(now + 0.05);
  }

  public setWarpIntensity(normalizedSpeed: number): void {
    if (!this.ctx || !this.warpGain || !this.warpOsc || !this.warpFilter) return;
    if (!useAppStore.getState().soundEnabled) return;
    this.ensureContextRunning();

    const clampedSpeed = Math.min(Math.max(0, normalizedSpeed), 1.0);
    const now = this.ctx.currentTime;

    // Smooth gain & frequency shift
    const targetGain = clampedSpeed * 0.35;
    const targetFreq = 80 + clampedSpeed * 280;
    const targetCutoff = 400 + clampedSpeed * 1200;

    this.warpGain.gain.setTargetAtTime(targetGain, now, 0.08);
    this.warpOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
    this.warpFilter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
  }

  public playWarpDrive(): void {
    if (!this.ctx || !this.warpGain) return;
    this.ensureContextRunning();
    const now = this.ctx.currentTime;
    this.warpGain.gain.cancelScheduledValues(now);
    this.warpGain.gain.setValueAtTime(0.4, now);
    this.warpGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
  }

  /**
   * Synthesizes a deep kinetic/laser planetary defense deflection pulse (100% offline, headless-safe).
   */
  public playDefenseImpact(): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.55);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.65);
    } catch {
      // Safe no-op in headless/restricted audio contexts
    }
  }

  /**
   * Synthesizes an authentic GW150914-inspired LIGO gravitational wave chirp (42 Hz -> 260 Hz)
   * with damped ringdown harmonic using native Web Audio API (100% offline).
   */
  public playLigoChirp(): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const harmonic = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const harmonicGain = this.ctx.createGain();

      osc.type = 'sine';
      harmonic.type = 'triangle';

      osc.frequency.setValueAtTime(42, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.36);
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.62);
      osc.frequency.exponentialRampToValueAtTime(165, now + 0.88);

      harmonic.frequency.setValueAtTime(84, now);
      harmonic.frequency.exponentialRampToValueAtTime(520, now + 0.62);
      harmonic.frequency.exponentialRampToValueAtTime(320, now + 0.88);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.42, now + 0.6);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);

      harmonicGain.gain.setValueAtTime(0.0005, now);
      harmonicGain.gain.exponentialRampToValueAtTime(0.14, now + 0.6);
      harmonicGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.88);

      osc.connect(gain);
      harmonic.connect(harmonicGain);
      gain.connect(this.masterGain);
      harmonicGain.connect(this.masterGain);

      osc.start(now);
      harmonic.start(now);
      osc.stop(now + 0.95);
      harmonic.stop(now + 0.95);
    } catch {
      // Headless or suspended AudioContext safe no-op
    }
  }

  /**
   * Synthesizes a subtle geomagnetic CME plasma pulse when solar storm triggers.
   */
  public playSolarStormPulse(): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.85);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(920, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.85);
      filter.Q.setValueAtTime(2.5, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.24, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.92);
    } catch {
      // Headless safe no-op
    }
  }

  /**
   * Synthesizes a resonant harmonic chime when locking onto an alignment epoch or comet perihelion.
   */
  public playAlignmentLock(): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const notes = [440, 659.25, 880];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const t0 = now + idx * 0.05;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.16, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.28);
      });
    } catch {
      // Headless safe no-op
    }
  }

  /**
   * Synthesizes a descending f^-2 dispersed Fast Radio Burst (FRB) sweep proportional to DM.
   */
  public playFrbSweep(dmPcCm3 = 500): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const dm = Number.isFinite(dmPcCm3) ? Math.max(50, Math.min(2500, dmPcCm3)) : 500;
      const dur = 0.22 + (dm / 2500) * 0.58;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1420, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + dur);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1200, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + dur);
      filter.Q.setValueAtTime(2.4, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.04);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + dur + 0.06);
    } catch {
      // Headless safe no-op
    }
  }

  /**
   * Synthesizes an archetype-matched procedural audio cue for live planetary surface events.
   * Always silent/safe when soundEnabled is false or AudioContext is unavailable.
   */
  public playPlanetaryEventCue(archetype: string): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      if (archetype === 'lightning_storm') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(980, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.24);
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(650, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.3);
        return;
      }

      if (
        archetype === 'volcanic_plume' ||
        archetype === 'impact_flash' ||
        archetype === 'thermal_fissure' ||
        archetype === 'solar_flare_loop'
      ) {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(128, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.65);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, now);
        filter.frequency.exponentialRampToValueAtTime(110, now + 0.65);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.26, now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.7);
        return;
      }

      if (
        archetype === 'polar_aurora' ||
        archetype === 'diamond_shimmer' ||
        archetype === 'cryo_geyser' ||
        archetype === 'ice_cloud_veil'
      ) {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(528, now);
        osc.frequency.exponentialRampToValueAtTime(792, now + 0.55);
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(840, now);
        filter.Q.setValueAtTime(3.0, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.16, now + 0.12);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.65);
        return;
      }

      // Cyclones, dust storms, hexagon jetstream, sodium tail & ring spokes: resonant wind sweep
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.58);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(640, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.58);
      filter.Q.setValueAtTime(2.2, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.2, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.62);
    } catch {
      // Headless or suspended AudioContext safe no-op
    }
  }

  public playLaserShot(): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.11);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.13);
    } catch {
      // Safe no-op
    }
  }

  public playExplosion(): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.36);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480, now);
      filter.frequency.exponentialRampToValueAtTime(80, now + 0.36);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.4);
    } catch {
      // Safe no-op
    }
  }

  public playLevelUp(): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const t0 = now + idx * 0.065;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.18, t0 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.2);
      });
    } catch {
      // Safe no-op
    }
  }

  public playDashBoost(): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.16);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1400, now + 0.16);
      filter.Q.setValueAtTime(2.0, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.22);
    } catch {
      // Safe no-op
    }
  }

  public playHitDamage(): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastHitSfxMs < 220) return;
    this.lastHitSfxMs = nowMs;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(78, now + 0.15);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch {
      // Safe no-op
    }
  }

  public playCorePickup(): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.14);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.2);
    } catch {
      // Safe no-op
    }
  }

  public playVictoryFanfare(): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      chord.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const t0 = now + idx * 0.09;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.22, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.45);
      });
    } catch {
      // Safe no-op
    }
  }

  public updateSoundState(enabled: boolean): void {
    if (enabled) {
      if (!this.isInitialized) {
        this.init();
      }
      this.ensureContextRunning();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.3, this.ctx.currentTime, 0.1);
      }
    } else {
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.1);
      }
    }
  }

  public playSpectralShift(bandIndex: number = 0): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const baseFreqs = [330, 260, 440, 620, 195];
      const f0 = baseFreqs[Math.abs(Math.floor(bandIndex)) % baseFreqs.length] ?? 330;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.45, now + 0.16);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.24);
    } catch {
      // Safe no-op
    }
  }

  public playKilonovaChirp(): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(85, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.42);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.5);
    } catch {
      // Safe no-op
    }
  }

  /**
   * Multi-harmonic bronze temple bell resonance for Starlight Sanctuary 3D.
   */
  public playSanctuaryBell(): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const partials = [
        { freq: 196, amp: 0.22, dur: 2.8 },
        { freq: 392, amp: 0.12, dur: 2.1 },
        { freq: 587.3, amp: 0.08, dur: 1.5 },
        { freq: 987.8, amp: 0.04, dur: 0.9 },
      ];
      partials.forEach((p) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(p.amp, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + p.dur + 0.05);
      });
    } catch {
      // Safe no-op
    }
  }

  /**
   * Deep cosmic acoustic-peak resonance cue for Extragalactic Laniakea / CMB transitions.
   */
  public playCosmologyResonance(tierIdx = 0): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const baseFreq = 110 * Math.pow(1.22, Math.max(0, Math.min(3, tierIdx)));
      const partials = [
        { freq: baseFreq, type: 'sine' as OscillatorType, amp: 0.16 },
        { freq: baseFreq * 1.5, type: 'triangle' as OscillatorType, amp: 0.08 },
      ];
      partials.forEach((p) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(p.freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(baseFreq * 4.5, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(p.amp, now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.56);
      });
    } catch {
      // Safe no-op
    }
  }

  /**
   * Updates the Web Audio 3D spatial listener pose for HRTF emitters (graceful headless no-op).
   */
  public updateSpatialListener(
    position: [number, number, number],
    forward: [number, number, number] = [0, 0, -1],
    up: [number, number, number] = [0, 1, 0]
  ): void {
    if (!this.ctx || !this.ctx.listener) return;
    try {
      const listener = this.ctx.listener as AudioListener & {
        setPosition?: (x: number, y: number, z: number) => void;
        setOrientation?: (
          fx: number,
          fy: number,
          fz: number,
          ux: number,
          uy: number,
          uz: number
        ) => void;
      };
      const now = this.ctx.currentTime;
      const [px, py, pz] = position;
      const [fx, fy, fz] = forward;
      const [ux, uy, uz] = up;
      if (
        !Number.isFinite(px) ||
        !Number.isFinite(py) ||
        !Number.isFinite(pz) ||
        !Number.isFinite(fx) ||
        !Number.isFinite(fy) ||
        !Number.isFinite(fz) ||
        !Number.isFinite(ux) ||
        !Number.isFinite(uy) ||
        !Number.isFinite(uz)
      ) {
        return;
      }

      if (listener.positionX && listener.positionY && listener.positionZ) {
        listener.positionX.setValueAtTime(px, now);
        listener.positionY.setValueAtTime(py, now);
        listener.positionZ.setValueAtTime(pz, now);
      } else if (typeof listener.setPosition === 'function') {
        listener.setPosition(px, py, pz);
      }

      if (
        listener.forwardX &&
        listener.forwardY &&
        listener.forwardZ &&
        listener.upX &&
        listener.upY &&
        listener.upZ
      ) {
        listener.forwardX.setValueAtTime(fx, now);
        listener.forwardY.setValueAtTime(fy, now);
        listener.forwardZ.setValueAtTime(fz, now);
        listener.upX.setValueAtTime(ux, now);
        listener.upY.setValueAtTime(uy, now);
        listener.upZ.setValueAtTime(uz, now);
      } else if (typeof listener.setOrientation === 'function') {
        listener.setOrientation(fx, fy, fz, ux, uy, uz);
      }
    } catch {
      // Safe no-op in headless/restricted audio contexts
    }
  }

  /**
   * Emits a 3D HRTF-spatialized Web Audio cue via PannerNode (panningModel = 'HRTF').
   * Gracefully falls back / returns false when muted or headless.
   */
  public playSpatialCue(options: SpatialCueOptions): boolean {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) {
      return false;
    }
    const [x, y, z] = options.position;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      return false;
    }

    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;
      const freq = Math.max(40, Math.min(4000, options.frequency ?? 440));
      const dur = Math.max(0.05, Math.min(3.0, options.duration ?? 0.28));
      const peakGain = Math.max(0.01, Math.min(0.5, options.gain ?? 0.18));

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = options.type ?? 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.85), now + dur);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      if (typeof this.ctx.createPanner === 'function') {
        const panner = this.ctx.createPanner() as PannerNode & {
          setPosition?: (px: number, py: number, pz: number) => void;
        };
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'inverse';
        panner.refDistance = options.refDistance ?? 8;
        panner.maxDistance = options.maxDistance ?? 600;
        panner.rolloffFactor = options.rolloffFactor ?? 1.0;

        if (panner.positionX && panner.positionY && panner.positionZ) {
          panner.positionX.setValueAtTime(x, now);
          panner.positionY.setValueAtTime(y, now);
          panner.positionZ.setValueAtTime(z, now);
        } else if (typeof panner.setPosition === 'function') {
          panner.setPosition(x, y, z);
        }

        osc.connect(gain);
        gain.connect(panner);
        panner.connect(this.masterGain);
      } else {
        osc.connect(gain);
        gain.connect(this.masterGain);
      }

      osc.start(now);
      osc.stop(now + dur + 0.02);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Synthesizes a 100% offline procedural Web Audio soundscape cue for Waves 52..63 Cosmic Labs.
   * Gracefully returns without throwing when muted or in headless environments.
   */
  public playLabSoundscape(lab: string): void {
    if (!useAppStore.getState().soundEnabled || !this.ctx || !this.masterGain) return;
    try {
      this.ensureContextRunning();
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const subOsc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      if (lab === 'spacecraft_interiors') {
        // Quiet LEO cabin avionics hum + telemetry chime
        osc.type = 'sine';
        osc.frequency.setValueAtTime(392, now);
        osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.35);
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(98, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(720, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.14, now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      } else if (lab === 'edl_descent') {
        // Retro-thruster rumble + TRN radar sweep
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(58, now + 0.55);
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(1120, now);
        subOsc.frequency.exponentialRampToValueAtTime(840, now + 0.16);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(480, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
      } else if (lab === 'subsurface_cryo_ocean') {
        // Deep sub-ice Hydrobot sonar ping + abyssal resonance
        osc.type = 'sine';
        osc.frequency.setValueAtTime(920, now);
        osc.frequency.exponentialRampToValueAtTime(740, now + 0.5);
        subOsc.type = 'triangle';
        subOsc.frequency.setValueAtTime(68, now);
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(820, now);
        filter.Q.setValueAtTime(2.6, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      } else if (lab === 'multi_messenger') {
        // Synchronized VLBI phase lock + GW/Cherenkov harmonic chirp
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.42);
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(360, now);
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(900, now);
        filter.Q.setValueAtTime(1.8, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.19, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      } else if (lab === 'comet_bolide') {
        // Sublimation shimmer + bolide infrasound shockwave
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(130, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.68);
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(660, now);
        subOsc.frequency.exponentialRampToValueAtTime(330, now + 0.48);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(540, now);
        filter.frequency.exponentialRampToValueAtTime(120, now + 0.68);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.24, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      } else {
        return;
      }

      osc.connect(filter);
      subOsc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      subOsc.start(now);
      osc.stop(now + 0.75);
      subOsc.stop(now + 0.75);
    } catch {
      // Headless or suspended AudioContext safe no-op
    }
  }

  private ensureContextRunning(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }
}
