/**
 * CanvasVideoRecorder.ts
 * 100% Offline WebM Canvas Recorder (captureStream + MediaRecorder),
 * 4K Super-Sampled Astronomy Stamp Compositor, and 3-to-8 Waypoint Spline Flythrough Helper.
 * Zero external libraries, zero API keys, safe blob URL lifecycle cleanup.
 */

import * as THREE from 'three';

export interface RecorderStartOptions {
  fps?: number;
  videoBitsPerSecond?: number;
  onStop?: (result: { blob: Blob; url: string }) => void;
  onError?: (err: Error) => void;
}

export interface AstronomyStampMeta {
  bodyName: string;
  raHours?: number;
  decDeg?: number;
  isoDate: string;
  exposure: number;
  fov: number;
  opticalFlare?: boolean;
  starTrail?: boolean;
  stampEnabled?: boolean;
}

export interface CameraWaypoint {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const MIN_SPLINE_WAYPOINTS = 3;
export const MAX_SPLINE_WAYPOINTS = 8;

const PREFERRED_MIME_TYPES = [
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];

export function resolveSupportedWebmMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  if (typeof MediaRecorder.isTypeSupported !== 'function') return 'video/webm';
  for (const mime of PREFERRED_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return null;
}

export class CanvasVideoRecorder {
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: BlobPart[] = [];
  private activeObjectUrls = new Set<string>();
  private startTimeMs = 0;
  private pendingStopResolve: ((res: { blob: Blob; url: string } | null) => void) | null = null;

  public getIsSupported(): boolean {
    if (typeof window === 'undefined' || typeof HTMLCanvasElement === 'undefined') return false;
    const proto = HTMLCanvasElement.prototype as HTMLCanvasElement & {
      captureStream?: (fps?: number) => MediaStream;
    };
    return (
      typeof proto.captureStream === 'function' &&
      typeof MediaRecorder !== 'undefined' &&
      resolveSupportedWebmMimeType() !== null
    );
  }

  public getIsRecording(): boolean {
    return this.recorder !== null && this.recorder.state === 'recording';
  }

  public getElapsedMs(): number {
    if (!this.getIsRecording() || this.startTimeMs === 0) return 0;
    return Math.max(0, Date.now() - this.startTimeMs);
  }

  public start(canvas: HTMLCanvasElement, options: RecorderStartOptions = {}): boolean {
    if (this.getIsRecording()) return false;
    const canvasWithCapture = canvas as HTMLCanvasElement & {
      captureStream?: (fps?: number) => MediaStream;
    };
    if (typeof canvasWithCapture.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      return false;
    }

    const mimeType = resolveSupportedWebmMimeType();
    if (!mimeType) return false;

    try {
      const fps = Math.max(15, Math.min(60, options.fps ?? 60));
      const stream = canvasWithCapture.captureStream(fps);
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: options.videoBitsPerSecond ?? 8_000_000,
      });

      this.stream = stream;
      this.recorder = recorder;
      this.chunks = [];
      this.startTimeMs = Date.now();

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          this.chunks.push(event.data);
        }
      };

      recorder.onerror = () => {
        const err = new Error('MediaRecorder encountered an encoding error.');
        options.onError?.(err);
        this.cleanupTracks();
        this.recorder = null;
        this.startTimeMs = 0;
        if (this.pendingStopResolve) {
          this.pendingStopResolve(null);
          this.pendingStopResolve = null;
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(this.chunks, { type: mimeType });
        this.chunks = [];
        this.cleanupTracks();
        this.recorder = null;
        this.startTimeMs = 0;

        const url = URL.createObjectURL(blob);
        this.activeObjectUrls.add(url);
        const result = { blob, url };
        options.onStop?.(result);
        if (this.pendingStopResolve) {
          this.pendingStopResolve(result);
          this.pendingStopResolve = null;
        }
      };

      recorder.start(250);
      return true;
    } catch (err) {
      this.cleanupTracks();
      this.recorder = null;
      this.startTimeMs = 0;
      if (err instanceof Error) {
        options.onError?.(err);
      }
      return false;
    }
  }

  public stop(): Promise<{ blob: Blob; url: string } | null> {
    if (!this.recorder || this.recorder.state === 'inactive') {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      this.pendingStopResolve = resolve;
      try {
        this.recorder?.stop();
      } catch {
        this.pendingStopResolve = null;
        this.cleanupTracks();
        this.recorder = null;
        this.startTimeMs = 0;
        resolve(null);
      }
    });
  }

  public downloadClip(result: { blob: Blob; url: string }, filename?: string): void {
    if (typeof document === 'undefined') return;
    const targetName = filename ?? `universe-engine-${Date.now()}.webm`;
    const link = document.createElement('a');
    link.href = result.url;
    link.download = targetName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    this.revokeUrl(result.url, 1500);
  }

  public revokeUrl(url: string, delayMs = 0): void {
    if (!url) return;
    const revoke = () => {
      if (this.activeObjectUrls.has(url)) {
        this.activeObjectUrls.delete(url);
      }
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore in mocked test environments
      }
    };
    if (delayMs > 0) {
      setTimeout(revoke, delayMs);
    } else {
      revoke();
    }
  }

  private cleanupTracks(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore
        }
      });
      this.stream = null;
    }
  }

  public dispose(): void {
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        // Ignore
      }
    }
    this.cleanupTracks();
    this.recorder = null;
    this.chunks = [];
    this.startTimeMs = 0;
    this.activeObjectUrls.forEach((url) => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore
      }
    });
    this.activeObjectUrls.clear();
  }
}

export function formatRaHours(raHours?: number): string {
  if (typeof raHours !== 'number' || !Number.isFinite(raHours)) return 'RA --h --m';
  const wrapped = ((raHours % 24) + 24) % 24;
  const hrs = Math.floor(wrapped);
  const mins = Math.floor((wrapped - hrs) * 60);
  return `RA ${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
}

export function formatDecDeg(decDeg?: number): string {
  if (typeof decDeg !== 'number' || !Number.isFinite(decDeg)) return 'Dec --° --\'';
  const sign = decDeg >= 0 ? '+' : '-';
  const abs = Math.abs(decDeg);
  const deg = Math.floor(abs);
  const min = Math.floor((abs - deg) * 60);
  return `Dec ${sign}${String(deg).padStart(2, '0')}° ${String(min).padStart(2, '0')}'`;
}

/**
 * Super-samples the WebGL canvas onto an offscreen 4K (3840px wide) 2D canvas,
 * optionally adding anamorphic optical flare/star-trail post-fx and RA/Dec + date stamp.
 */
export function render4KAnnotatedCapture(
  sourceCanvas: HTMLCanvasElement,
  meta?: AstronomyStampMeta
): string {
  if (typeof document === 'undefined') return '';
  try {
    const srcW = Math.max(1, sourceCanvas.width || sourceCanvas.clientWidth || 1920);
    const srcH = Math.max(1, sourceCanvas.height || sourceCanvas.clientHeight || 1080);
    const targetW = 3840;
    const targetH = Math.max(1080, Math.round((targetW * srcH) / srcW));

    const out = document.createElement('canvas');
    out.width = targetW;
    out.height = targetH;
    const ctx = out.getContext('2d');
    if (!ctx) {
      return sourceCanvas.toDataURL('image/png');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);

    // Optional star-trail radial shutter shimmer + anamorphic horizontal optical flare
    if (meta?.starTrail) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.globalCompositeOperation = 'screen';
      for (let i = 1; i <= 4; i++) {
        const angle = i * 0.0028;
        ctx.translate(targetW * 0.5, targetH * 0.5);
        ctx.rotate(angle);
        ctx.drawImage(sourceCanvas, -targetW * 0.5, -targetH * 0.5, targetW, targetH);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
      ctx.restore();
    }

    if (meta?.opticalFlare) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const streak = ctx.createLinearGradient(0, targetH * 0.48, targetW, targetH * 0.48);
      streak.addColorStop(0, 'rgba(56, 189, 248, 0)');
      streak.addColorStop(0.3, 'rgba(56, 189, 248, 0.16)');
      streak.addColorStop(0.5, 'rgba(224, 242, 254, 0.42)');
      streak.addColorStop(0.7, 'rgba(56, 189, 248, 0.16)');
      streak.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = streak;
      ctx.fillRect(0, targetH * 0.475, targetW, Math.round(targetH * 0.012));
      ctx.restore();
    }

    if (meta && meta.stampEnabled !== false) {
      const pad = 72;
      const barH = 128;
      const grad = ctx.createLinearGradient(0, targetH - barH * 1.4, 0, targetH);
      grad.addColorStop(0, 'rgba(2, 6, 23, 0)');
      grad.addColorStop(1, 'rgba(2, 6, 23, 0.78)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, targetH - barH * 1.4, targetW, barH * 1.4);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 42px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`UNIVERSE ENGINE 4K // ${meta.bodyName.toUpperCase()}`, pad, targetH - 76);

      ctx.fillStyle = '#7dd3fc';
      ctx.font = '28px ui-monospace, SFMono-Regular, Menlo, monospace';
      const rightText = `${formatRaHours(meta.raHours)}  |  ${formatDecDeg(meta.decDeg)}  |  UTC ${meta.isoDate}  |  FOV ${meta.fov}°  EXP ${meta.exposure.toFixed(2)}x`;
      ctx.fillText(rightText, pad, targetH - 34);
    }

    return out.toDataURL('image/png');
  } catch {
    try {
      return sourceCanvas.toDataURL('image/png');
    } catch {
      return '';
    }
  }
}

/**
 * Evaluates a Catmull-Rom 3D camera spline across 3 to 8 waypoints at tNormalized in [0, 1].
 */
export function sampleCameraSpline(
  waypoints: CameraWaypoint[],
  tNormalized: number
): { position: THREE.Vector3; target: THREE.Vector3 } | null {
  if (waypoints.length < MIN_SPLINE_WAYPOINTS || waypoints.length > MAX_SPLINE_WAYPOINTS) {
    return null;
  }
  const t = Math.max(0, Math.min(1, Number.isFinite(tNormalized) ? tNormalized : 0));
  const posCurve = new THREE.CatmullRomCurve3(
    waypoints.map((w) => new THREE.Vector3(w.position[0], w.position[1], w.position[2])),
    false,
    'catmullrom',
    0.5
  );
  const tgtCurve = new THREE.CatmullRomCurve3(
    waypoints.map((w) => new THREE.Vector3(w.target[0], w.target[1], w.target[2])),
    false,
    'catmullrom',
    0.5
  );
  return {
    position: posCurve.getPointAt(t),
    target: tgtCurve.getPointAt(t),
  };
}
