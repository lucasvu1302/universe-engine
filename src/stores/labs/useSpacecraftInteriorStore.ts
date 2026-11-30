import { create } from 'zustand';
import {
  CUPOLA_GROUND_TARGETS,
  MAX_CUPOLA_FOCAL_MM,
  MIN_CUPOLA_FOCAL_MM,
  captureCupolaNadirSnapshot,
  createAlignedJwstSegments,
  evaluateIssCupola,
  normalizeSpacecraftSubMode,
  toggleAllShutters,
  toggleSingleShutter,
  type CupolaGroundTargetId,
  type CupolaShutters,
  type CupolaSnapshotMetadata,
  type CupolaSnapshotResult,
  type JwstInstrumentId,
  type JwstSegment6Dof,
  type SpacecraftInteriorSubMode,
  type SpacecraftSubModeInput,
} from '@/simulation/cosmic/SpacecraftInteriorPhysics';

function clampFinite(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export interface SpacecraftInteriorStoreState {
  subMode: SpacecraftInteriorSubMode;
  orbitPhase: number;
  autoOrbit: boolean;
  focalMm: number;
  shuttersClosed: CupolaShutters;
  targetId: CupolaGroundTargetId;
  canadarmJointsDeg: [number, number, number, number];
  grappleStatus: 'stowed' | 'tracking' | 'latched';
  snapshots: CupolaSnapshotMetadata[];
  lastCaptureError: string | null;

  instrumentId: JwstInstrumentId;
  selectedSegmentIndex: number | null;
  segments: JwstSegment6Dof[];
  collectivePistonNm: number;
  collectiveTipTiltUrad: number;
  collectiveClockDeg: number;
  collectiveRadialMm: number;

  setSubMode: (mode: SpacecraftSubModeInput) => void;
  setOrbitPhase: (phase: number) => void;
  setAutoOrbit: (auto: boolean) => void;
  setFocalMm: (focalMm: number) => void;
  toggleAllShutters: () => void;
  toggleShutter: (index: number) => void;
  selectGroundTarget: (targetId: CupolaGroundTargetId) => void;
  setCanadarmJointsDeg: (joints: [number, number, number, number]) => void;
  setGrappleStatus: (status: 'stowed' | 'tracking' | 'latched') => void;
  captureSnapshot: (timestampMs?: number) => CupolaSnapshotResult;

  setInstrumentId: (id: JwstInstrumentId) => void;
  setSelectedSegmentIndex: (index: number | null) => void;
  setSegmentPistonNm: (index: number, pistonNm: number) => void;
  setCollectivePistonNm: (nm: number) => void;
  setCollectiveTipTiltUrad: (urad: number) => void;
  setCollectiveClockDeg: (deg: number) => void;
  setCollectiveRadialMm: (mm: number) => void;
  alignAllSegments: () => void;
  reset: () => void;
}

const DEFAULT_CUPOLA_SHUTTERS: CupolaShutters = [
  false,
  false,
  false,
  false,
  false,
  false,
  false,
];

export const useSpacecraftInteriorStore = create<SpacecraftInteriorStoreState>((set, get) => ({
  subMode: 'iss_cupola',
  orbitPhase: 0.18,
  autoOrbit: true,
  focalMm: 50,
  shuttersClosed: [...DEFAULT_CUPOLA_SHUTTERS] as CupolaShutters,
  targetId: 'richat_mauritania',
  canadarmJointsDeg: [24, -38, 62, -18],
  grappleStatus: 'tracking',
  snapshots: [],
  lastCaptureError: null,

  instrumentId: 'nircam',
  selectedSegmentIndex: null,
  segments: createAlignedJwstSegments(),
  collectivePistonNm: 0,
  collectiveTipTiltUrad: 0,
  collectiveClockDeg: 0,
  collectiveRadialMm: 0,

  setSubMode: (mode) => set({ subMode: normalizeSpacecraftSubMode(mode) }),
  setOrbitPhase: (phase) =>
    set({
      orbitPhase: Number.isFinite(phase) ? ((phase % 1) + 1) % 1 : 0.18,
    }),
  setAutoOrbit: (autoOrbit) => set({ autoOrbit }),
  setFocalMm: (focalMm) =>
    set({
      focalMm: clampFinite(focalMm, MIN_CUPOLA_FOCAL_MM, MAX_CUPOLA_FOCAL_MM, 50),
    }),
  toggleAllShutters: () =>
    set((state) => ({
      shuttersClosed: toggleAllShutters(state.shuttersClosed),
      lastCaptureError: null,
    })),
  toggleShutter: (index) =>
    set((state) => ({
      shuttersClosed: toggleSingleShutter(state.shuttersClosed, index),
      lastCaptureError: null,
    })),
  selectGroundTarget: (targetId) => {
    const found = CUPOLA_GROUND_TARGETS.find((t) => t.id === targetId);
    if (!found) return;
    set({
      targetId: found.id,
      orbitPhase: found.orbitPhase,
      focalMm: found.recommendedFocalMm,
      autoOrbit: false,
    });
  },
  setCanadarmJointsDeg: (canadarmJointsDeg) => set({ canadarmJointsDeg }),
  setGrappleStatus: (grappleStatus) => set({ grappleStatus }),
  captureSnapshot: (timestampMs) => {
    const s = get();
    const cupolaState = evaluateIssCupola({
      orbitPhase: s.orbitPhase,
      focalMm: s.focalMm,
      shuttersClosed: s.shuttersClosed,
      targetId: s.targetId,
      canadarmJointsDeg: s.canadarmJointsDeg,
      grappleStatus: s.grappleStatus,
    });
    const res = captureCupolaNadirSnapshot(cupolaState, timestampMs);
    if (!res.captured || !res.metadata) {
      set({ lastCaptureError: res.reason ?? 'all_shutters_closed' });
      return res;
    }
    set((prev) => ({
      snapshots: [res.metadata!, ...prev.snapshots].slice(0, 8),
      lastCaptureError: null,
    }));
    return res;
  },

  setInstrumentId: (instrumentId) => set({ instrumentId }),
  setSelectedSegmentIndex: (selectedSegmentIndex) => set({ selectedSegmentIndex }),
  setSegmentPistonNm: (index, pistonNm) =>
    set((state) => {
      if (index < 0 || index >= state.segments.length) return state;
      const nextSegments = state.segments.map((seg, idx) =>
        idx === index
          ? { ...seg, pistonNm: clampFinite(pistonNm, -2000, 2000, 0) }
          : seg
      );
      return { segments: nextSegments };
    }),
  setCollectivePistonNm: (nm) =>
    set({ collectivePistonNm: clampFinite(nm, -2000, 2000, 0) }),
  setCollectiveTipTiltUrad: (urad) =>
    set({ collectiveTipTiltUrad: clampFinite(urad, -50, 50, 0) }),
  setCollectiveClockDeg: (deg) =>
    set({ collectiveClockDeg: clampFinite(deg, -15, 15, 0) }),
  setCollectiveRadialMm: (mm) =>
    set({ collectiveRadialMm: clampFinite(mm, -10, 10, 0) }),
  alignAllSegments: () =>
    set({
      segments: createAlignedJwstSegments(),
      collectivePistonNm: 0,
      collectiveTipTiltUrad: 0,
      collectiveClockDeg: 0,
      collectiveRadialMm: 0,
    }),
  reset: () =>
    set({
      subMode: 'iss_cupola',
      orbitPhase: 0.18,
      autoOrbit: true,
      focalMm: 50,
      shuttersClosed: [...DEFAULT_CUPOLA_SHUTTERS] as CupolaShutters,
      targetId: 'richat_mauritania',
      canadarmJointsDeg: [24, -38, 62, -18],
      grappleStatus: 'tracking',
      snapshots: [],
      lastCaptureError: null,
      instrumentId: 'nircam',
      selectedSegmentIndex: null,
      segments: createAlignedJwstSegments(),
      collectivePistonNm: 0,
      collectiveTipTiltUrad: 0,
      collectiveClockDeg: 0,
      collectiveRadialMm: 0,
    }),
}));
