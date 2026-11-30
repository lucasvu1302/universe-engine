import { getGPUTier, type TierResult } from 'detect-gpu';
import { useAppStore, type QualityTier } from '@/stores/useAppStore';

/**
 * Folder on the app's own origin that holds detect-gpu's GPU benchmark tables. The
 * `detectGpuBenchmarks` Vite plugin serves it in dev and copies it into the build, so rating the
 * GPU never asks unpkg.com (detect-gpu's default) and still works offline.
 */
export const GPU_BENCHMARKS_URL = `${import.meta.env.BASE_URL}detect-gpu/benchmarks`;

export type ResolvedQualityTier = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';

export interface QualityProfile {
  resolvedTier: ResolvedQualityTier;
  dpr: number;
  enablePostProcessing: boolean;
  enableBloom: boolean;
  starCount: number;
  galaxyParticleCount: number;
  asteroidCount: number;
  sphereSegments: number;
  raymarchSteps: number;
  planetaryEventParticleScale: number;
}

export interface PerformanceMetrics {
  fps: number;
  frameTimeMs: number;
  p95FrameTimeMs: number;
  gpuTier: number;
  hardwareGpuTier: number;
  adaptiveTierOffset: number;
  activeQuality: ResolvedQualityTier;
  targetRefreshRate: number;
  drawCalls: number;
  triangles: number;
}

export interface RendererInfoLike {
  info: {
    autoReset: boolean;
    render: {
      calls: number;
      triangles: number;
    };
    reset: () => void;
  };
}

export interface PbrCacheStatsSnapshot {
  size: number;
  hits: number;
  misses: number;
  keys: string[];
}

export class PerformanceManager {
  private static instance: PerformanceManager;

  public readonly frameBuffer = new Float64Array(60);
  private readonly p95Scratch = new Float64Array(60);
  private readonly sampleSize = 60;
  private frameWriteIndex = 0;
  private frameCount = 0;
  private frameSumMs = 0;
  private lastTimestamp = performance.now();

  public currentFPS: number = 60;
  public currentFrameTimeMs: number = 16.67;
  public targetRefreshRate: number = 60;
  public drawCalls: number = 0;
  public triangles: number = 0;
  public gpuTierResult: TierResult | null = null;

  // Preserve original detected hardware tier separately from adaptive runtime hysteresis
  private hardwareGPUTier: number | null = null;
  private adaptiveTierOffset = 0;

  // Throttle counters for auto-degradation & 8s step-up hysteresis
  private badFrameCounter = 0;
  private readonly badFrameThreshold = 180; // 3 seconds of sustained drops
  private stableTimeMs = 0;
  private readonly stepUpWindowMs = 8000; // 8s stable window before stepping back up

  // Defer refresh-rate probe until boot readiness so initial compilation doesn't misclassify 120Hz+ as 60Hz
  private bootReady = false;
  private bootTimestamp = performance.now();
  private bootFrameCounter = 0;
  private refreshRateMeasured = false;
  private refreshRateMeasuring = false;

  private readonly tierListeners = new Set<() => void>();
  private pbrCacheStatsProvider: (() => PbrCacheStatsSnapshot) | null = null;

  private constructor() {
    this.initGPUTier();
    this.setupVisibilityListener();
  }

  public registerPbrCacheStatsProvider(provider: () => PbrCacheStatsSnapshot): void {
    this.pbrCacheStatsProvider = provider;
  }

  public getPbrCacheStats(): PbrCacheStatsSnapshot {
    if (!this.pbrCacheStatsProvider) {
      return { size: 0, hits: 0, misses: 0, keys: [] };
    }
    return this.pbrCacheStatsProvider();
  }

  public static getInstance(): PerformanceManager {
    if (!PerformanceManager.instance) {
      PerformanceManager.instance = new PerformanceManager();
    }
    return PerformanceManager.instance;
  }

  public subscribe(listener: () => void): () => void {
    this.tierListeners.add(listener);
    return () => {
      this.tierListeners.delete(listener);
    };
  }

  private notifyTierListeners(): void {
    for (const listener of this.tierListeners) {
      listener();
    }
  }

  /**
   * Signals that initial app/WebGL boot has settled so display refresh rate can be measured accurately.
   */
  public markBootReady(): void {
    if (this.bootReady) return;
    this.bootReady = true;
    if (!this.refreshRateMeasured && !this.refreshRateMeasuring) {
      this.detectScreenRefreshRate();
    }
  }

  public remeasureRefreshRate(): void {
    this.refreshRateMeasured = false;
    this.refreshRateMeasuring = false;
    this.detectScreenRefreshRate();
  }

  public getHardwareGPUTier(): number {
    return this.hardwareGPUTier ?? useAppStore.getState().detectedGPUTier;
  }

  public getAdaptiveTierOffset(): number {
    return this.adaptiveTierOffset;
  }

  public resetAdaptiveQuality(): void {
    this.adaptiveTierOffset = 0;
    this.badFrameCounter = 0;
    this.stableTimeMs = 0;
    this.notifyTierListeners();
  }

  private async initGPUTier() {
    try {
      this.gpuTierResult = await getGPUTier({ benchmarksURL: GPU_BENCHMARKS_URL });
      const isSoftwareRenderer =
        typeof this.gpuTierResult?.gpu === 'string' &&
        /swiftshader|llvmpipe|softpipe|microsoft basic render/i.test(this.gpuTierResult.gpu);
      const rawTier = this.gpuTierResult?.tier ?? 2;
      const tier = isSoftwareRenderer || rawTier < 1 ? 1 : rawTier;
      this.hardwareGPUTier = tier;
      useAppStore.getState().setDetectedGPUTier(tier);
    } catch {
      this.hardwareGPUTier = 2;
      useAppStore.getState().setDetectedGPUTier(2);
    }
  }

  private detectScreenRefreshRate() {
    if (typeof window === 'undefined' || typeof requestAnimationFrame === 'undefined') return;
    if (this.refreshRateMeasuring) return;

    this.refreshRateMeasuring = true;
    const deltas: number[] = [];
    let prev = 0;
    let start = 0;

    const check = (time: number) => {
      if (start === 0) {
        start = time;
        prev = time;
        requestAnimationFrame(check);
        return;
      }

      const dt = time - prev;
      prev = time;
      if (dt > 1 && dt < 50 && (typeof document === 'undefined' || !document.hidden)) {
        deltas.push(dt);
      }

      if (time - start < 1000 && deltas.length < 180) {
        requestAnimationFrame(check);
      } else {
        this.refreshRateMeasuring = false;
        this.refreshRateMeasured = true;
        if (deltas.length >= 10) {
          deltas.sort((a, b) => a - b);
          const medianDt = deltas[Math.floor(deltas.length * 0.5)];
          const calculatedRate = Math.round(1000 / Math.max(1, medianDt));
          if (calculatedRate >= 220) this.targetRefreshRate = 240;
          else if (calculatedRate >= 150) this.targetRefreshRate = 165;
          else if (calculatedRate >= 130) this.targetRefreshRate = 144;
          else if (calculatedRate >= 105) this.targetRefreshRate = 120;
          else if (calculatedRate >= 80) this.targetRefreshRate = 90;
          else this.targetRefreshRate = 60;
        }
      }
    };
    requestAnimationFrame(check);
  }

  private setupVisibilityListener() {
    if (typeof document === 'undefined') return;

    document.addEventListener('visibilitychange', () => {
      useAppStore.getState().setTabHidden(Boolean(document.hidden));
    });
  }

  public resolveQualityTier(
    quality: QualityTier = useAppStore.getState().graphicsQuality,
    detectedGPUTier: number = this.getHardwareGPUTier()
  ): ResolvedQualityTier {
    if (quality !== 'AUTO') {
      return quality;
    }
    const effectiveTier = Math.max(1, Math.min(4, detectedGPUTier + this.adaptiveTierOffset));
    if (effectiveTier <= 1) return 'LOW';
    if (effectiveTier === 2) return 'MEDIUM';
    if (effectiveTier === 3) return 'HIGH';
    return 'ULTRA';
  }

  public getQualityProfile(
    quality: QualityTier = useAppStore.getState().graphicsQuality,
    detectedGPUTier: number = useAppStore.getState().detectedGPUTier
  ): QualityProfile {
    const resolvedTier = this.resolveQualityTier(quality, detectedGPUTier);
    const maxDeviceDPR = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

    switch (resolvedTier) {
      case 'LOW':
        return {
          resolvedTier: 'LOW',
          dpr: 1.0,
          enablePostProcessing: false,
          enableBloom: false,
          starCount: 7000,
          galaxyParticleCount: 35000,
          asteroidCount: 600,
          sphereSegments: 24,
          raymarchSteps: 24,
          planetaryEventParticleScale: 0.4,
        };
      case 'MEDIUM':
        return {
          resolvedTier: 'MEDIUM',
          dpr: Math.min(maxDeviceDPR, 1.25),
          enablePostProcessing: true,
          enableBloom: true,
          starCount: 14000,
          galaxyParticleCount: 65000,
          asteroidCount: 1200,
          sphereSegments: 36,
          raymarchSteps: 36,
          planetaryEventParticleScale: 0.7,
        };
      case 'HIGH':
        return {
          resolvedTier: 'HIGH',
          dpr: Math.min(maxDeviceDPR, 1.5),
          enablePostProcessing: true,
          enableBloom: true,
          starCount: 22000,
          galaxyParticleCount: 95000,
          asteroidCount: 2000,
          sphereSegments: 48,
          raymarchSteps: 48,
          planetaryEventParticleScale: 1.0,
        };
      case 'ULTRA':
      default:
        return {
          resolvedTier: 'ULTRA',
          dpr: Math.min(maxDeviceDPR, 2.0),
          enablePostProcessing: true,
          enableBloom: true,
          starCount: 35000,
          galaxyParticleCount: 120000,
          asteroidCount: 2800,
          sphereSegments: 64,
          raymarchSteps: 56,
          planetaryEventParticleScale: 1.25,
        };
    }
  }

  /**
   * Zero-allocation O(1) moving-average frame recorder using Float64Array(60).
   */
  public recordFrame(now: number = performance.now()): void {
    const delta = now - this.lastTimestamp;
    this.lastTimestamp = now;

    if (delta > 0 && delta < 500) {
      if (this.frameCount === this.sampleSize) {
        this.frameSumMs -= this.frameBuffer[this.frameWriteIndex];
      } else {
        this.frameCount++;
      }

      this.frameBuffer[this.frameWriteIndex] = delta;
      this.frameSumMs += delta;
      this.frameWriteIndex = (this.frameWriteIndex + 1) % this.sampleSize;

      this.currentFrameTimeMs = this.frameSumMs / this.frameCount;
      this.currentFPS = Math.round(1000 / this.currentFrameTimeMs);

      this.bootFrameCounter++;
      if (
        !this.bootReady &&
        this.bootFrameCounter >= 30 &&
        now - this.bootTimestamp >= 2000
      ) {
        this.markBootReady();
      }

      this.checkAutoDegradation(delta);
    }
  }

  /**
   * Computes P95 frame time (ms) from active ring-buffer samples without allocating objects.
   */
  public getP95FrameTimeMs(): number {
    if (this.frameCount === 0) return this.currentFrameTimeMs;
    const slice = this.p95Scratch.subarray(0, this.frameCount);
    for (let i = 0; i < this.frameCount; i++) {
      slice[i] = this.frameBuffer[i];
    }
    slice.sort();
    const idx = Math.min(this.frameCount - 1, Math.max(0, Math.ceil(this.frameCount * 0.95) - 1));
    return slice[idx];
  }

  /**
   * Captures accumulated WebGL render pass stats across main + postprocessing passes,
   * then resets gl.info manually for the upcoming frame.
   */
  public recordRendererInfo(gl: RendererInfoLike): void {
    if (gl.info.autoReset !== false) {
      gl.info.autoReset = false;
    }
    this.drawCalls = gl.info.render.calls;
    this.triangles = gl.info.render.triangles;
    gl.info.reset();
  }

  public getMetrics(): PerformanceMetrics {
    const state = useAppStore.getState();
    const hardwareGpuTier = this.getHardwareGPUTier();
    return {
      fps: this.currentFPS,
      frameTimeMs: this.currentFrameTimeMs,
      p95FrameTimeMs: this.getP95FrameTimeMs(),
      gpuTier: hardwareGpuTier,
      hardwareGpuTier,
      adaptiveTierOffset: this.adaptiveTierOffset,
      activeQuality: this.resolveQualityTier(state.graphicsQuality, hardwareGpuTier),
      targetRefreshRate: this.targetRefreshRate,
      drawCalls: this.drawCalls,
      triangles: this.triangles,
    };
  }

  private checkAutoDegradation(deltaMs: number = this.currentFrameTimeMs) {
    const state = useAppStore.getState();
    if (state.graphicsQuality !== 'AUTO') {
      this.badFrameCounter = 0;
      this.stableTimeMs = 0;
      return;
    }

    const hardwareTier = this.getHardwareGPUTier();
    const frameBudgetMs = 1000 / (this.targetRefreshRate * 0.75);
    const stepUpBudgetMs = 1000 / (this.targetRefreshRate * 0.9);

    if (this.currentFrameTimeMs > frameBudgetMs) {
      this.stableTimeMs = 0;
      const severityWeight = this.currentFrameTimeMs > frameBudgetMs * 2.0 ? 4 : 1;
      this.badFrameCounter += severityWeight;
      if (this.badFrameCounter >= this.badFrameThreshold) {
        this.badFrameCounter = 0;
        this.stepDownQuality(hardwareTier);
      }
    } else {
      this.badFrameCounter = Math.max(0, this.badFrameCounter - 1);
      if (
        this.adaptiveTierOffset < 0 &&
        deltaMs <= stepUpBudgetMs &&
        this.currentFrameTimeMs <= stepUpBudgetMs
      ) {
        this.stableTimeMs += deltaMs;
        if (this.stableTimeMs >= this.stepUpWindowMs) {
          this.stableTimeMs = 0;
          this.stepUpQuality();
        }
      } else if (deltaMs > frameBudgetMs) {
        this.stableTimeMs = 0;
      }
    }
  }

  private stepDownQuality(hardwareTier: number) {
    const effectiveTier = hardwareTier + this.adaptiveTierOffset;
    if (effectiveTier > 1) {
      this.adaptiveTierOffset--;
      this.notifyTierListeners();
    }
  }

  private stepUpQuality() {
    if (this.adaptiveTierOffset < 0) {
      this.adaptiveTierOffset++;
      this.notifyTierListeners();
    }
  }

  public getDPR(
    quality: QualityTier,
    detectedGPUTier: number = this.getHardwareGPUTier()
  ): number {
    return this.getQualityProfile(quality, detectedGPUTier).dpr;
  }

  public getParticleCount(
    quality: QualityTier,
    detectedGPUTier: number = this.getHardwareGPUTier()
  ): number {
    return this.getQualityProfile(quality, detectedGPUTier).starCount;
  }
}
