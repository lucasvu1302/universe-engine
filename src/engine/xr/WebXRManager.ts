/**
 * WebXRManager.ts
 * 100% Native W3C WebXR Device API bridge for Apple Vision Pro, Meta Quest, and Handheld AR.
 * Supports both immersive-vr and tabletop immersive-ar solar system scaling.
 * Zero external libraries, zero API keys, 100% free and standards-compliant.
 */

export type XRSessionModeType = 'immersive-vr' | 'immersive-ar';

export interface RendererWithXR {
  xr?: {
    enabled?: boolean;
    setReferenceSpaceType?: (type: string) => void;
    setSession: (session: XRSession) => Promise<void>;
  };
}

export interface WebXRSupportStatus {
  xrAvailable: boolean;
  vrSupported: boolean;
  arSupported: boolean;
  isActive: boolean;
  activeMode: XRSessionModeType | null;
  tabletopScale: number;
  tabletopElevationM: number;
  lastError: string | null;
}

type StatusListener = (status: WebXRSupportStatus) => void;

export const DEFAULT_AR_TABLETOP_SCALE = 0.008;
export const MIN_AR_TABLETOP_SCALE = 0.002;
export const MAX_AR_TABLETOP_SCALE = 0.05;

export class WebXRManager {
  private static instance: WebXRManager;
  private isVRSupported = false;
  private isARSupported = false;
  private currentSession: XRSession | null = null;
  private activeMode: XRSessionModeType | null = null;
  private tabletopScale = DEFAULT_AR_TABLETOP_SCALE;
  private tabletopElevationM = 0.85;
  private lastError: string | null = null;
  private listeners = new Set<StatusListener>();

  private constructor() {
    void this.refreshSupport();
  }

  public static getInstance(): WebXRManager {
    if (!WebXRManager.instance) {
      WebXRManager.instance = new WebXRManager();
    }
    return WebXRManager.instance;
  }

  public async refreshSupport(): Promise<WebXRSupportStatus> {
    if (typeof navigator !== 'undefined' && 'xr' in navigator && navigator.xr) {
      try {
        const [vr, ar] = await Promise.all([
          navigator.xr.isSessionSupported('immersive-vr').catch(() => false),
          navigator.xr.isSessionSupported('immersive-ar').catch(() => false),
        ]);
        this.isVRSupported = Boolean(vr);
        this.isARSupported = Boolean(ar);
      } catch {
        this.isVRSupported = false;
        this.isARSupported = false;
      }
    } else {
      this.isVRSupported = false;
      this.isARSupported = false;
    }
    this.notify();
    return this.getStatus();
  }

  public getIsVRSupported(): boolean {
    return this.isVRSupported;
  }

  public getIsARSupported(): boolean {
    return this.isARSupported;
  }

  public getIsActive(): boolean {
    return this.currentSession !== null;
  }

  public getActiveMode(): XRSessionModeType | null {
    return this.activeMode;
  }

  public getTabletopScale(): number {
    return this.tabletopScale;
  }

  public setTabletopScale(scale: number): void {
    if (!Number.isFinite(scale)) return;
    this.tabletopScale = Math.max(MIN_AR_TABLETOP_SCALE, Math.min(MAX_AR_TABLETOP_SCALE, scale));
    this.notify();
  }

  public getTabletopElevationM(): number {
    return this.tabletopElevationM;
  }

  public setTabletopElevationM(meters: number): void {
    if (!Number.isFinite(meters)) return;
    this.tabletopElevationM = Math.max(0.3, Math.min(1.8, meters));
    this.notify();
  }

  /**
   * Returns world-to-tabletop root transform parameters when running in immersive-ar.
   */
  public getTabletopTransform(): {
    active: boolean;
    scale: number;
    position: [number, number, number];
  } {
    const isAr = this.activeMode === 'immersive-ar' && this.currentSession !== null;
    return {
      active: isAr,
      scale: isAr ? this.tabletopScale : 1,
      position: isAr ? [0, this.tabletopElevationM, -1.1] : [0, 0, 0],
    };
  }

  public getStatus(): WebXRSupportStatus {
    return {
      xrAvailable: typeof navigator !== 'undefined' && 'xr' in navigator && Boolean(navigator.xr),
      vrSupported: this.isVRSupported,
      arSupported: this.isARSupported,
      isActive: this.currentSession !== null,
      activeMode: this.activeMode,
      tabletopScale: this.tabletopScale,
      tabletopElevationM: this.tabletopElevationM,
      lastError: this.lastError,
    };
  }

  public subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const status = this.getStatus();
    this.listeners.forEach((cb) => cb(status));
  }

  public async exitSession(): Promise<void> {
    if (!this.currentSession) return;
    try {
      await this.currentSession.end();
    } catch {
      // Session may already be ended by headset system UI
    } finally {
      this.currentSession = null;
      this.activeMode = null;
      this.notify();
    }
  }

  public async enterXR(mode: XRSessionModeType, renderer?: RendererWithXR): Promise<boolean> {
    this.lastError = null;
    if (typeof navigator === 'undefined' || !('xr' in navigator) || !navigator.xr) {
      this.lastError = 'WebXR Device API unavailable in this browser.';
      this.notify();
      return false;
    }

    try {
      if (this.currentSession) {
        const wasSameMode = this.activeMode === mode;
        await this.exitSession();
        if (wasSameMode) {
          return false;
        }
      }

      const optionalFeatures =
        mode === 'immersive-ar'
          ? ['local-floor', 'hit-test', 'hand-tracking', 'dom-overlay']
          : ['local-floor', 'bounded-floor', 'hand-tracking'];

      const session = await navigator.xr.requestSession(mode, {
        optionalFeatures,
      });

      this.currentSession = session;
      this.activeMode = mode;

      if (renderer?.xr) {
        renderer.xr.enabled = true;
        if (renderer.xr.setReferenceSpaceType) {
          renderer.xr.setReferenceSpaceType('local-floor');
        }
        await renderer.xr.setSession(session);
      }

      session.addEventListener('end', () => {
        this.currentSession = null;
        this.activeMode = null;
        this.notify();
      });

      this.notify();
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.lastError = msg;
      console.warn(`Could not launch WebXR ${mode} session:`, err);
      this.notify();
      return false;
    }
  }

  public async enterVR(renderer?: RendererWithXR): Promise<boolean> {
    return this.enterXR('immersive-vr', renderer);
  }

  public async enterAR(renderer?: RendererWithXR): Promise<boolean> {
    return this.enterXR('immersive-ar', renderer);
  }
}
