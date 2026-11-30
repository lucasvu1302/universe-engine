import { useAppStore } from '@/stores/useAppStore';

/**
 * Pure Data Sonification Model & Safe Web Audio + FFT Waterfall Engine (Wave 10 #7).
 * Maps 5 astrophysical physics signals into Web Audio oscillators + 32-band spectrogram bins.
 * Safe no-op when AudioContext is absent or soundEnabled is false, while spectralBins32 still computes.
 */

export type SonificationSourceId =
  | 'saturn_rings'
  | 'trappist_transit'
  | 'crab_pulsar_30hz'
  | 'gw170817_chirp'
  | 'frb_dispersion';

export const SONIFICATION_SOURCES: ReadonlyArray<{
  id: SonificationSourceId;
  nameEn: string;
  nameVi: string;
  tag: string;
}> = [
  { id: 'saturn_rings', nameEn: 'Saturn Ring Density Sweep', nameVi: 'Quét Mật Độ Vành Đai Sao Thổ', tag: 'Cassini' },
  { id: 'trappist_transit', nameEn: 'TRAPPIST-1 Transit Curve', nameVi: 'Đường Cong Transit TRAPPIST-1', tag: 'JWST' },
  { id: 'crab_pulsar_30hz', nameEn: 'Crab Pulsar 30 Hz Spin', nameVi: 'Xung Pulsar Con Cua 30 Hz', tag: '30 Hz' },
  { id: 'gw170817_chirp', nameEn: 'GW170817 Inspiral Chirp', nameVi: 'Sóng Hấp Dẫn GW170817', tag: 'LIGO' },
  { id: 'frb_dispersion', nameEn: 'Magnetar FRB f⁻² Sweep', nameVi: 'Tán Sắc Chớp Vô Tuyến FRB', tag: 'Radio' },
];

export interface SonificationStepOutput {
  sourceId: SonificationSourceId;
  phase01: number;
  primaryFreqHz: number;
  harmonicFreqHz: number;
  amplitude01: number;
  stereoPan: number;
  spectralBins32: number[];
  labelEn: string;
  labelVi: string;
}

export function evaluateSonificationStep(
  sourceId: SonificationSourceId,
  phase01: number
): SonificationStepOutput {
  const p = Number.isFinite(phase01) ? Math.min(1, Math.max(0, phase01)) : 0;

  let primaryFreqHz = 220;
  let harmonicFreqHz = 330;
  let amplitude01 = 0.55;
  let stereoPan = (p - 0.5) * 1.4;
  let labelEn = 'Harmonic Sweep';
  let labelVi = 'Quét Hài Âm';

  if (sourceId === 'saturn_rings') {
    const cassiniDip = Math.exp(-Math.pow((p - 0.58) / 0.06, 2));
    const opticalDepth = 0.85 * (1 - 0.82 * cassiniDip) + 0.15 * Math.sin(p * 28);
    primaryFreqHz = 180 + p * 640;
    harmonicFreqHz = primaryFreqHz * (1.25 + 0.35 * opticalDepth);
    amplitude01 = 0.2 + 0.72 * Math.max(0.05, opticalDepth);
    labelEn = cassiniDip > 0.45 ? 'Cassini Division Gap' : 'Icy Ring Ringlets';
    labelVi = cassiniDip > 0.45 ? 'Khe Trống Cassini' : 'Vành Đai Băng Dày';
  } else if (sourceId === 'trappist_transit') {
    const inDip = Math.abs(p - 0.5) < 0.14;
    const dipDepth = inDip ? 1 - Math.cos(((p - 0.5) / 0.14) * Math.PI * 0.5) * 0.45 : 1.0;
    primaryFreqHz = 320 * (0.72 + 0.28 * dipDepth);
    harmonicFreqHz = primaryFreqHz * 1.5;
    amplitude01 = 0.25 + 0.65 * dipDepth;
    labelEn = inDip ? 'Exoplanet Transit Dip' : 'Host M-Dwarf Baseline';
    labelVi = inDip ? 'Hành Tinh Đi Qua Đĩa Sao' : 'Ánh Sáng Nền Sao Lùn Đỏ';
  } else if (sourceId === 'crab_pulsar_30hz') {
    const pulsePhase = (p * 12) % 1;
    const mainPulse = Math.exp(-Math.pow((pulsePhase - 0.2) / 0.08, 2));
    const interPulse = 0.55 * Math.exp(-Math.pow((pulsePhase - 0.68) / 0.07, 2));
    const beam = Math.min(1, mainPulse + interPulse);
    primaryFreqHz = 140 + beam * 580;
    harmonicFreqHz = primaryFreqHz * 2.0;
    amplitude01 = 0.18 + 0.78 * beam;
    stereoPan = Math.sin(p * Math.PI * 6) * 0.65;
    labelEn = beam > 0.5 ? 'Lighthouse Pole Sweep' : 'Magnetospheric Base';
    labelVi = beam > 0.5 ? 'Chùm Xung Quét 30 Hz' : 'Nền Từ Quyển Sao Neutron';
  } else if (sourceId === 'gw170817_chirp') {
    const chirpProgress = Math.pow(p, 2.3);
    primaryFreqHz = 55 + chirpProgress * 705;
    harmonicFreqHz = primaryFreqHz * 1.5;
    amplitude01 = 0.18 + 0.8 * Math.min(1, 0.2 + p * 0.85);
    stereoPan = 0;
    labelEn = p > 0.86 ? 'Merger Ringdown' : 'Quadrupole Inspiral Chirp';
    labelVi = p > 0.86 ? 'Dư Âm Hợp Nhất' : 'Xung Chirp Xoắn Ốc';
  } else {
    // frb_dispersion: cold plasma t ~ f^-2 downward sweep 1200 Hz -> 180 Hz
    primaryFreqHz = 180 + 1020 * Math.pow(1 - p, 1.8);
    harmonicFreqHz = primaryFreqHz * 1.333;
    amplitude01 = 0.35 + 0.6 * Math.exp(-Math.pow((p - 0.35) / 0.32, 2));
    labelEn = 'f⁻² Plasma Dispersion';
    labelVi = 'Tán Sắc Plasma f⁻²';
  }

  const spectralBins32: number[] = [];
  const fundBin = Math.min(31, Math.max(0, (primaryFreqHz / 1300) * 31));
  const harmBin = Math.min(31, Math.max(0, (harmonicFreqHz / 1300) * 31));
  for (let i = 0; i < 32; i++) {
    const g1 = amplitude01 * Math.exp(-Math.pow((i - fundBin) / 2.2, 2));
    const g2 = amplitude01 * 0.55 * Math.exp(-Math.pow((i - harmBin) / 2.0, 2));
    const noiseFloor = 0.04 + 0.03 * Math.sin(i * 1.7 + p * 9.0);
    spectralBins32.push(Number(Math.min(1, Math.max(0.01, g1 + g2 + noiseFloor)).toFixed(3)));
  }

  return {
    sourceId,
    phase01: Number(p.toFixed(3)),
    primaryFreqHz: Number(primaryFreqHz.toFixed(1)),
    harmonicFreqHz: Number(harmonicFreqHz.toFixed(1)),
    amplitude01: Number(amplitude01.toFixed(3)),
    stereoPan: Number(Math.max(-1, Math.min(1, stereoPan)).toFixed(3)),
    spectralBins32,
    labelEn,
    labelVi,
  };
}

export class DataSonificationSynth {
  private static instance: DataSonificationSynth;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private oscPrimary: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private panner: StereoPannerNode | null = null;
  private fftBuffer: Uint8Array<ArrayBuffer> | null = null;

  private constructor() {}

  public static getInstance(): DataSonificationSynth {
    if (!DataSonificationSynth.instance) {
      DataSonificationSynth.instance = new DataSonificationSynth();
    }
    return DataSonificationSynth.instance;
  }

  private ensureGraph(): boolean {
    if (typeof window === 'undefined') return false;
    if (this.ctx) return true;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      const ctx = new AudioCtx();
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, ctx.currentTime);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, ctx.currentTime);

      const panner = ctx.createStereoPanner();
      const compressor = ctx.createDynamicsCompressor();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(filter);
      filter.connect(panner);
      panner.connect(compressor);
      compressor.connect(analyser);
      analyser.connect(ctx.destination);
      osc1.start();
      osc2.start();

      this.ctx = ctx;
      this.gainNode = gain;
      this.panner = panner;
      this.analyser = analyser;
      this.oscPrimary = osc1;
      this.oscHarmonic = osc2;
      this.fftBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      return true;
    } catch {
      return false;
    }
  }

  public playStep(sourceId: SonificationSourceId, phase01: number): SonificationStepOutput {
    const out = evaluateSonificationStep(sourceId, phase01);
    if (!useAppStore.getState().soundEnabled) {
      this.stop();
      return out;
    }
    if (!this.ensureGraph() || !this.ctx || !this.oscPrimary || !this.oscHarmonic || !this.gainNode || !this.panner) {
      return out;
    }
    try {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const now = this.ctx.currentTime;
      this.oscPrimary.frequency.setTargetAtTime(out.primaryFreqHz, now, 0.04);
      this.oscHarmonic.frequency.setTargetAtTime(out.harmonicFreqHz, now, 0.04);
      this.panner.pan.setTargetAtTime(out.stereoPan, now, 0.04);
      this.gainNode.gain.setTargetAtTime(out.amplitude01 * 0.18, now, 0.04);
    } catch {
      // Headless safe no-op
    }
    return out;
  }

  public sampleAnalyser32(fallback: number[]): number[] {
    if (!useAppStore.getState().soundEnabled || !this.analyser || !this.fftBuffer) {
      return fallback;
    }
    try {
      this.analyser.getByteFrequencyData(this.fftBuffer);
      let maxVal = 0;
      const out: number[] = [];
      for (let i = 0; i < 32; i++) {
        const idx = Math.min(this.fftBuffer.length - 1, i);
        const v = this.fftBuffer[idx] / 255;
        if (v > maxVal) maxVal = v;
        out.push(v);
      }
      // Headless/suspended AudioContext produces all zeros; blend fallback cleanly so visualization never goes blank
      return maxVal > 0.02 ? out : fallback;
    } catch {
      return fallback;
    }
  }

  public stop(): void {
    if (!this.ctx || !this.gainNode) return;
    try {
      this.gainNode.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    } catch {
      // Safe no-op
    }
  }
}
