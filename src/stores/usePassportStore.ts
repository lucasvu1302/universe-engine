import { create } from 'zustand';

// Keep passport & night-vision storage helpers self-contained so importing usePassportStore never
// triggers top-level Three.js allocations in AlignmentScanner during mocked unit tests.
const STORE_PASSPORT_KEY = 'universe_cosmic_passport_v1';
const STORE_NIGHT_VISION_KEY = 'universe_night_vision_red';

export function readStoredNightVisionTheme(): boolean {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(STORE_NIGHT_VISION_KEY) === 'true';
  } catch {
    return false;
  }
}

export function applyNightVisionThemeCss(enabled: boolean): void {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORE_NIGHT_VISION_KEY, String(enabled));
    } catch {
      // Ignore storage quota errors
    }
  }
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    if (enabled) {
      root.classList.add('night-vision-red');
      root.dataset.nightVision = 'red';
    } else {
      root.classList.remove('night-vision-red');
      delete root.dataset.nightVision;
    }
  }
}

const PASSPORT_VALID_BADGE_IDS: ReadonlySet<string> = new Set([
  'solar_explorer_15',
  'spacecraft_architect',
  'landing_commander',
  'cryo_biologist',
  'multi_messenger_observer',
  'comet_watcher',
  'astro_scholar_10',
]);

interface StoredPassportSnapshot {
  discoveredBodies: string[];
  discoveredSurfaces: string[];
  discoveredLabs: string[];
  quizSolvedIds: string[];
  quizScore: number;
  badges: string[];
}

function uniqueStoredList(raw: unknown, max: number): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of raw) {
    if (typeof x === 'string') {
      const clean = x.trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
        if (out.length >= max) break;
      }
    }
  }
  return out;
}

function readStoredPassportSnapshot(): StoredPassportSnapshot {
  const empty: StoredPassportSnapshot = {
    discoveredBodies: [],
    discoveredSurfaces: [],
    discoveredLabs: [],
    quizSolvedIds: [],
    quizScore: 0,
    badges: [],
  };
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return empty;
  try {
    const raw = localStorage.getItem(STORE_PASSPORT_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return empty;
    return {
      discoveredBodies: uniqueStoredList(parsed.discoveredBodies, 128),
      discoveredSurfaces: uniqueStoredList(parsed.discoveredSurfaces, 32),
      discoveredLabs: uniqueStoredList(parsed.discoveredLabs, 64),
      quizSolvedIds: uniqueStoredList(parsed.quizSolvedIds, 64),
      quizScore:
        typeof parsed.quizScore === 'number' && Number.isFinite(parsed.quizScore)
          ? Math.max(0, Math.floor(parsed.quizScore))
          : 0,
      badges: uniqueStoredList(parsed.badges, 32),
    };
  } catch {
    return empty;
  }
}

function evaluateStoredPassportBadges(snap: StoredPassportSnapshot): string[] {
  const set = new Set<string>(snap.badges);
  if (snap.discoveredBodies.length >= 15) set.add('solar_explorer_15');
  if (snap.discoveredLabs.includes('spacecraft_interiors')) set.add('spacecraft_architect');
  if (snap.discoveredLabs.includes('edl_descent') || snap.discoveredSurfaces.length >= 3) {
    set.add('landing_commander');
  }
  if (snap.discoveredLabs.includes('subsurface_cryo_ocean')) set.add('cryo_biologist');
  if (snap.discoveredLabs.includes('multi_messenger')) set.add('multi_messenger_observer');
  if (snap.discoveredLabs.includes('comet_bolide')) set.add('comet_watcher');
  if (snap.quizScore >= 10 || snap.quizSolvedIds.length >= 10) set.add('astro_scholar_10');
  return Array.from(set);
}

function writeStoredPassportSnapshot(snap: StoredPassportSnapshot): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORE_PASSPORT_KEY, JSON.stringify(snap));
  } catch {
    // Ignore storage quota errors
  }
}

export function readStoredDiscoveredBodies(): string[] {
  return readStoredPassportSnapshot().discoveredBodies;
}

export function readStoredPassportBadges(): string[] {
  return readStoredPassportSnapshot().badges;
}

function recordStoredPassportBody(id: string): { bodies: string[]; badges: string[] } {
  const clean = id.trim();
  const snap = readStoredPassportSnapshot();
  if (!clean || clean === 'none' || snap.discoveredBodies.includes(clean) || snap.discoveredBodies.length >= 128) {
    return { bodies: snap.discoveredBodies, badges: snap.badges };
  }
  const nextSnap: StoredPassportSnapshot = {
    ...snap,
    discoveredBodies: [...snap.discoveredBodies, clean],
  };
  nextSnap.badges = evaluateStoredPassportBadges(nextSnap);
  writeStoredPassportSnapshot(nextSnap);
  return { bodies: nextSnap.discoveredBodies, badges: nextSnap.badges };
}

function recordStoredPassportItem(kind: 'surface' | 'lab', id: string): string[] {
  const clean = id.trim();
  const snap = readStoredPassportSnapshot();
  if (!clean || clean === 'none') return snap.badges;
  const field = kind === 'surface' ? 'discoveredSurfaces' : 'discoveredLabs';
  const max = kind === 'surface' ? 32 : 64;
  if (snap[field].includes(clean) || snap[field].length >= max) {
    const nextBadges = evaluateStoredPassportBadges(snap);
    if (nextBadges.length !== snap.badges.length) {
      writeStoredPassportSnapshot({ ...snap, badges: nextBadges });
    }
    return nextBadges;
  }
  const nextSnap: StoredPassportSnapshot = {
    ...snap,
    [field]: [...snap[field], clean],
  };
  nextSnap.badges = evaluateStoredPassportBadges(nextSnap);
  writeStoredPassportSnapshot(nextSnap);
  return nextSnap.badges;
}

function recordStoredPassportBadge(badgeId: string): string[] {
  const clean = badgeId.trim();
  const snap = readStoredPassportSnapshot();
  if (!clean || !PASSPORT_VALID_BADGE_IDS.has(clean) || snap.badges.includes(clean)) {
    return snap.badges;
  }
  const nextSnap: StoredPassportSnapshot = {
    ...snap,
    badges: [...snap.badges, clean],
  };
  writeStoredPassportSnapshot(nextSnap);
  return nextSnap.badges;
}

export type CosmicPassportTab = 'passport' | 'almanac' | 'quiz';

export interface PassportStoreState {
  cosmicPassportOpen: boolean;
  cosmicPassportTab: CosmicPassportTab;
  nightVisionRed: boolean;
  discoveredBodies: string[];
  passportBadges: string[];

  setCosmicPassportOpen: (open: boolean, tab?: CosmicPassportTab) => void;
  setNightVisionRed: (enabled: boolean) => void;
  recordDiscoveredBody: (id: string) => void;
  recordPassportBadge: (badgeId: string) => void;
  recordPassportLab: (labId: string) => void;
  recordPassportSurface: (surfaceId: string) => void;
}

export const usePassportStore = create<PassportStoreState>((set) => ({
  cosmicPassportOpen: false,
  cosmicPassportTab: 'passport',
  nightVisionRed: readStoredNightVisionTheme(),
  discoveredBodies: readStoredDiscoveredBodies(),
  passportBadges: readStoredPassportBadges(),

  setCosmicPassportOpen: (open, tab) =>
    set((state) => ({
      cosmicPassportOpen: open,
      cosmicPassportTab: tab ?? state.cosmicPassportTab,
    })),
  setNightVisionRed: (enabled) => {
    applyNightVisionThemeCss(enabled);
    set({ nightVisionRed: enabled });
  },
  recordDiscoveredBody: (id) =>
    set((state) => {
      if (!id) return state;
      const { bodies, badges } = recordStoredPassportBody(id);
      if (state.discoveredBodies.includes(id) && badges.length === state.passportBadges.length) {
        return state;
      }
      return { discoveredBodies: bodies, passportBadges: badges };
    }),
  recordPassportBadge: (badgeId) => {
    const badges = recordStoredPassportBadge(badgeId);
    set({ passportBadges: badges });
  },
  recordPassportLab: (labId) => {
    const badges = recordStoredPassportItem('lab', labId);
    set({ passportBadges: badges });
  },
  recordPassportSurface: (surfaceId) => {
    const badges = recordStoredPassportItem('surface', surfaceId);
    set({ passportBadges: badges });
  },
}));
