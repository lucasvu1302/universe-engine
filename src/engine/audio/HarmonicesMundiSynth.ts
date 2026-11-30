/**
 * HarmonicesMundiSynth.ts
 * 100% Native Web Audio API Synthesizer based on Johannes Kepler's "Music of the Spheres"
 * Combined with Hans Zimmer style interstellar organ ambient chords.
 * Supports selectable musical scales: 'pentatonic', 'lydian', 'kosmische'.
 * Zero external libraries, zero API keys, 100% offline-ready.
 */

export type HarmonicesScaleId = 'pentatonic' | 'lydian' | 'kosmische';

export interface HarmonicesScaleConfig {
  id: HarmonicesScaleId;
  labelEn: string;
  labelVi: string;
  subDroneHz: number;
  planetFreqs: number[]; // mercury, venus, earth, mars, jupiter, saturn, uranus, neptune
}

export const HARMONICES_SCALES: Record<HarmonicesScaleId, HarmonicesScaleConfig> = {
  pentatonic: {
    id: 'pentatonic',
    labelEn: 'Kepler Pentatonic',
    labelVi: 'Ngũ Cung Kepler',
    subDroneHz: 36.71, // D1
    planetFreqs: [587.33, 440.0, 293.66, 349.23, 146.83, 220.0, 174.61, 130.81],
  },
  lydian: {
    id: 'lydian',
    labelEn: 'Solar Lydian',
    labelVi: 'Âm Giai Lydian',
    subDroneHz: 43.65, // F1
    planetFreqs: [659.25, 493.88, 349.23, 392.0, 174.61, 246.94, 220.0, 164.81],
  },
  kosmische: {
    id: 'kosmische',
    labelEn: 'Kosmische Synth',
    labelVi: 'Kosmische Không Gian',
    subDroneHz: 32.7, // C1
    planetFreqs: [523.25, 392.0, 261.63, 293.66, 130.81, 196.0, 146.83, 110.0],
  },
};

export class HarmonicesMundiSynth {
  private static instance: HarmonicesMundiSynth;
  private ctx: AudioContext | null = null;
  private isPlaying = false;
  private currentScale: HarmonicesScaleId = 'pentatonic';

  // Master nodes
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayGain: GainNode | null = null;

  // Planet orbital voice oscillators
  private voices: Array<{
    osc: OscillatorNode;
    gain: GainNode;
    panner: StereoPannerNode;
    baseFreq: number;
    detuneLfo: OscillatorNode;
  }> = [];

  // Master drones for deep cosmic space
  private subDrone: OscillatorNode | null = null;
  private subDroneGain: GainNode | null = null;

  private constructor() {}

  public static getInstance(): HarmonicesMundiSynth {
    if (!HarmonicesMundiSynth.instance) {
      HarmonicesMundiSynth.instance = new HarmonicesMundiSynth();
    }
    return HarmonicesMundiSynth.instance;
  }

  private initAudioContext(): void {
    if (this.ctx) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // Master bus
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.0, this.ctx.currentTime);

      // Warm analog lowpass filter
      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.setValueAtTime(650, this.ctx.currentTime);
      this.filterNode.Q.setValueAtTime(2.5, this.ctx.currentTime);

      // Cosmic space delay/reverb feedback
      this.delayNode = this.ctx.createDelay();
      this.delayNode.delayTime.setValueAtTime(0.48, this.ctx.currentTime);

      this.delayGain = this.ctx.createGain();
      this.delayGain.gain.setValueAtTime(0.42, this.ctx.currentTime);

      // Delay loop
      this.delayNode.connect(this.delayGain);
      this.delayGain.connect(this.delayNode);
      this.delayNode.connect(this.masterGain);

      this.filterNode.connect(this.masterGain);
      this.filterNode.connect(this.delayNode);
      this.masterGain.connect(this.ctx.destination);

      this.setupVoices();
    } catch {
      this.ctx = null;
    }
  }

  private setupVoices(): void {
    if (!this.ctx || !this.filterNode) return;

    const scaleCfg = HARMONICES_SCALES[this.currentScale];
    const planetVoiceDefs: Array<{ name: string; pan: number; type: OscillatorType }> = [
      { name: 'mercury', pan: -0.6, type: 'sine' },
      { name: 'venus', pan: -0.3, type: 'triangle' },
      { name: 'earth', pan: 0.0, type: 'sine' },
      { name: 'mars', pan: 0.2, type: 'triangle' },
      { name: 'jupiter', pan: 0.5, type: 'sawtooth' },
      { name: 'saturn', pan: 0.7, type: 'triangle' },
      { name: 'uranus', pan: -0.4, type: 'sine' },
      { name: 'neptune', pan: 0.4, type: 'sine' },
    ];

    planetVoiceDefs.forEach((p, idx) => {
      if (!this.ctx || !this.filterNode) return;
      const freq = scaleCfg.planetFreqs[idx] ?? 293.66;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const panner = this.ctx.createStereoPanner();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();

      osc.type = p.type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

      // Subtle slow detune chorus effect
      lfo.frequency.setValueAtTime(0.08 + Math.random() * 0.05, this.ctx.currentTime);
      lfoGain.gain.setValueAtTime(4.0, this.ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.detune);

      panner.pan.setValueAtTime(p.pan, this.ctx.currentTime);
      gain.gain.setValueAtTime(0.045, this.ctx.currentTime);

      osc.connect(gain);
      gain.connect(panner);
      panner.connect(this.filterNode);

      osc.start();
      lfo.start();

      this.voices.push({
        osc,
        gain,
        panner,
        baseFreq: freq,
        detuneLfo: lfo,
      });
    });

    // Deep Sub-Bass Interstellar Organ Drone
    this.subDrone = this.ctx.createOscillator();
    this.subDrone.type = 'sawtooth';
    this.subDrone.frequency.setValueAtTime(scaleCfg.subDroneHz, this.ctx.currentTime);

    this.subDroneGain = this.ctx.createGain();
    this.subDroneGain.gain.setValueAtTime(0.08, this.ctx.currentTime);

    const subFilter = this.ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(90, this.ctx.currentTime);

    if (this.subDrone && this.subDroneGain && this.masterGain) {
      this.subDrone.connect(this.subDroneGain);
      this.subDroneGain.connect(subFilter);
      subFilter.connect(this.masterGain);
      this.subDrone.start();
    }
  }

  public setScale(scale: HarmonicesScaleId): void {
    if (!HARMONICES_SCALES[scale]) return;
    this.currentScale = scale;
    if (!this.ctx) return;

    const scaleCfg = HARMONICES_SCALES[scale];
    const now = this.ctx.currentTime;
    this.voices.forEach((voice, idx) => {
      const nextFreq = scaleCfg.planetFreqs[idx] ?? voice.baseFreq;
      voice.baseFreq = nextFreq;
      voice.osc.frequency.setTargetAtTime(nextFreq, now, 0.35);
    });
    if (this.subDrone) {
      this.subDrone.frequency.setTargetAtTime(scaleCfg.subDroneHz, now, 0.35);
    }
  }

  public getScale(): HarmonicesScaleId {
    return this.currentScale;
  }

  public start(): void {
    this.initAudioContext();
    if (!this.ctx || !this.masterGain) return;

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    // Smooth cinematic fade-in
    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, this.ctx.currentTime);
    this.masterGain.gain.linearRampToValueAtTime(0.38, this.ctx.currentTime + 3.0);
    this.isPlaying = true;
  }

  public stop(): void {
    if (!this.ctx || !this.masterGain || !this.isPlaying) return;

    // Smooth cinematic fade-out
    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, this.ctx.currentTime);
    this.masterGain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 2.0);
    this.isPlaying = false;
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }

  /**
   * Modulate harmonics according to simulation time acceleration and proximity
   */
  public update(timeScale: number, isNearBlackHole: boolean = false): void {
    if (!this.ctx || !this.isPlaying || !this.filterNode || !this.masterGain) return;

    // Filter frequency opens up as time accelerates
    const targetFilterFreq = isNearBlackHole
      ? 1800
      : Math.min(2200, 500 + Math.log10(Math.max(1, timeScale)) * 380);

    this.filterNode.frequency.setTargetAtTime(targetFilterFreq, this.ctx.currentTime, 0.4);

    // If near black hole, deepen the sub drone and increase intensity
    if (this.subDroneGain) {
      const targetSub = isNearBlackHole ? 0.22 : 0.08;
      this.subDroneGain.gain.setTargetAtTime(targetSub, this.ctx.currentTime, 0.5);
    }
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }
}
