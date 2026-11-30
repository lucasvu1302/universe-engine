import type { SpectralBand } from '@/simulation/cosmic/SpectralBandsPhysics';
import type { ActiveCosmicLab } from '@/stores/useAppStore';
import { COSMIC_LAB_IDS } from '@/scenes/CosmicLabs/cosmicLabRegistry';

/**
 * Zero-backend URL Hash Codec for Wave 10 (#6) & Waves 52..63 extensions:
 * Synchronous TextEncoder + URL-safe base64 (#cosmos=v1.<payload>) with strict schema validation,
 * bounded length (<= 4096 full hash chars), and angle-bracket XSS sanitization (INV1).
 */

export type ExtendedCosmicLab =
  | ActiveCosmicLab
  | 'spacecraft_interiors'
  | 'edl_descent'
  | 'subsurface_cryo_ocean'
  | 'multi_messenger'
  | 'comet_bolide';

export interface CosmosTourStopV1 {
  targetId: string | null;
  lab: ActiveCosmicLab;
  surface?: string;
  subMode?: string;
  simTime: number;
  dwellSec: number;
  captionVi: string;
  captionEn: string;
}

export interface CosmosTourStopInput extends Omit<CosmosTourStopV1, 'lab'> {
  lab: ExtendedCosmicLab;
}

export interface CosmosSharePayloadV1 {
  v: 1;
  lab: ActiveCosmicLab;
  targetId: string | null;
  simTime: number;
  timeScale: number;
  band: SpectralBand;
  camPos: [number, number, number];
  camTgt: [number, number, number];
  stops: CosmosTourStopV1[];
  surface?: string;
  subMode?: string;
  year?: number;
  preset?: string;
  exoSystem?: string;
  observatory?: string;
  solarChannel?: string;
  skyGrid?: string;
  galaxyLandmark?: string;
  epochYear?: number;
  precessionYear?: number;
}

export interface CosmosSharePayloadInput extends Omit<CosmosSharePayloadV1, 'lab' | 'stops'> {
  lab: ExtendedCosmicLab;
  stops: CosmosTourStopInput[];
}

export const COSMOS_HASH_PREFIX = '#cosmos=v1.';
export const COSMOS_HASH_MAX_LEN = 4096;
export const MAX_CUSTOM_TOUR_STOPS = 16;

export const VALID_LABS: ReadonlySet<string> = new Set<string>(['none', ...COSMIC_LAB_IDS]);

export const VALID_SURFACES: ReadonlySet<string> = new Set<string>([
  'none',
  'mars',
  'moon',
  'europa',
  'titan',
  'venus',
  'io',
  'enceladus',
  'pluto',
  'mercury',
  'triton',
]);

export const VALID_SUB_MODES: ReadonlySet<string> = new Set<string>([
  'iss_cupola',
  'jwst_tma',
  'jwst_optical_bench',
  'apollo_artemis_lunar',
  'mars_skycrane_edl',
  'titan_huygens_chute',
  'europa',
  'enceladus',
  'titan',
  'cryo_ocean_dive',
  'jwst_transmission_retrieval',
  'eht_vlbi',
  'eht_vlbi_synthesis',
  'gw_sky_triangulation',
  'icecube_neutrino',
  'comet_nucleus',
  'nucleus_rosetta',
  'meteoroid_stream',
  'bolide_entry',
]);

export const VALID_EXOPLANET_SYSTEMS: ReadonlySet<string> = new Set<string>([
  'alpha_centauri',
  'j1407_system',
  'wasp_76',
  'kepler_186',
  'psr_b1257',
]);

export const VALID_OBSERVATORIES: ReadonlySet<string> = new Set<string>([
  'mauna_kea',
  'atacama_alma',
  'svalbard',
]);

export const VALID_SOLAR_CHANNELS: ReadonlySet<string> = new Set<string>([
  'continuum_6173',
  'aia_171',
  'aia_193',
  'aia_304',
  'aia_131',
  'hmi_magnetogram',
]);

export const VALID_SKY_GRIDS: ReadonlySet<string> = new Set<string>([
  'off',
  'equatorial',
  'ecliptic',
  'galactic',
]);

const VALID_BANDS = new Set<SpectralBand>(['visible', 'infrared', 'ultraviolet', 'xray', 'radio']);

function sanitizeCaption(raw: unknown, maxLen = 140): string {
  if (typeof raw !== 'string') return '';
  let out = raw.replace(/[<>]/g, '');
  let cleaned = '';
  for (let i = 0; i < out.length; i++) {
    const code = out.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      cleaned += out[i];
    }
  }
  out = cleaned.trim().slice(0, maxLen);
  return out;
}

function sanitizeToken(raw: unknown, maxLen = 48): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const clean = sanitizeCaption(raw, maxLen);
  if (!clean || !/^[a-zA-Z0-9_-]{1,48}$/.test(clean)) return undefined;
  return clean;
}

function clampNum(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, raw));
}

function sanitizeTuple3(raw: unknown, fallback: [number, number, number]): [number, number, number] {
  if (!Array.isArray(raw) || raw.length !== 3) return fallback;
  return [
    clampNum(raw[0], -50000, 50000, fallback[0]),
    clampNum(raw[1], -50000, 50000, fallback[1]),
    clampNum(raw[2], -50000, 50000, fallback[2]),
  ];
}

function sanitizeStop(raw: unknown): CosmosTourStopV1 | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const lab =
    typeof r.lab === 'string' && VALID_LABS.has(r.lab)
      ? (r.lab as ActiveCosmicLab)
      : 'none';
  const targetId =
    r.targetId === null
      ? null
      : typeof r.targetId === 'string' && /^[a-zA-Z0-9_-]{1,48}$/.test(r.targetId)
      ? r.targetId
      : null;

  const surface =
    typeof r.surface === 'string' && VALID_SURFACES.has(r.surface) ? r.surface : undefined;
  const subMode =
    typeof r.subMode === 'string' && VALID_SUB_MODES.has(r.subMode) ? r.subMode : undefined;

  const stop: CosmosTourStopV1 = {
    targetId,
    lab,
    simTime: clampNum(r.simTime, -1e7, 1e7, 0),
    dwellSec: Math.round(clampNum(r.dwellSec, 2, 30, 6)),
    captionVi: sanitizeCaption(r.captionVi),
    captionEn: sanitizeCaption(r.captionEn),
  };
  if (surface !== undefined) stop.surface = surface;
  if (subMode !== undefined) stop.subMode = subMode;
  return stop;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64u: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(b64u)) return null;
  const padLen = (4 - (b64u.length % 4)) % 4;
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  try {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export function encodeCosmosHash(input: CosmosSharePayloadInput): string {
  const normalized: CosmosSharePayloadV1 = {
    v: 1,
    lab: VALID_LABS.has(input.lab) ? (input.lab as ActiveCosmicLab) : 'none',
    targetId:
      input.targetId && /^[a-zA-Z0-9_-]{1,48}$/.test(input.targetId) ? input.targetId : null,
    simTime: Number(clampNum(input.simTime, -1e7, 1e7, 0).toFixed(3)),
    timeScale: clampNum(input.timeScale, 0.1, 1000, 1.0),
    band: VALID_BANDS.has(input.band) ? input.band : 'visible',
    camPos: sanitizeTuple3(input.camPos, [110, 35, 95]),
    camTgt: sanitizeTuple3(input.camTgt, [0, 0, 0]),
    stops: (Array.isArray(input.stops) ? input.stops : [])
      .map(sanitizeStop)
      .filter((s): s is CosmosTourStopV1 => s !== null)
      .slice(0, MAX_CUSTOM_TOUR_STOPS),
  };

  if (typeof input.surface === 'string' && VALID_SURFACES.has(input.surface)) {
    normalized.surface = input.surface;
  }
  if (typeof input.subMode === 'string' && VALID_SUB_MODES.has(input.subMode)) {
    normalized.subMode = input.subMode;
  }
  if (typeof input.year === 'number' && Number.isFinite(input.year)) {
    normalized.year = Math.round(clampNum(input.year, 1900, 2100, 2025));
  }
  const cleanPreset = sanitizeToken(input.preset);
  if (cleanPreset) {
    normalized.preset = cleanPreset;
  }
  if (typeof input.exoSystem === 'string' && VALID_EXOPLANET_SYSTEMS.has(input.exoSystem)) {
    normalized.exoSystem = input.exoSystem;
  }
  if (typeof input.observatory === 'string' && VALID_OBSERVATORIES.has(input.observatory)) {
    normalized.observatory = input.observatory;
  }
  if (typeof input.solarChannel === 'string' && VALID_SOLAR_CHANNELS.has(input.solarChannel)) {
    normalized.solarChannel = input.solarChannel;
  }
  if (typeof input.skyGrid === 'string' && VALID_SKY_GRIDS.has(input.skyGrid)) {
    normalized.skyGrid = input.skyGrid;
  }
  const cleanLandmark = sanitizeToken(input.galaxyLandmark);
  if (cleanLandmark) {
    normalized.galaxyLandmark = cleanLandmark;
  }
  if (typeof input.epochYear === 'number' && Number.isFinite(input.epochYear)) {
    normalized.epochYear = Math.round(clampNum(input.epochYear, 1900, 2100, 2000));
  }
  if (typeof input.precessionYear === 'number' && Number.isFinite(input.precessionYear)) {
    normalized.precessionYear = Math.round(clampNum(input.precessionYear, -13000, 15000, 2000));
  }

  const json = JSON.stringify(normalized);
  const bytes = new TextEncoder().encode(json);
  const hash = `${COSMOS_HASH_PREFIX}${bytesToBase64Url(bytes)}`;
  if (hash.length <= COSMOS_HASH_MAX_LEN) {
    return hash;
  }
  // If overly long captions exceed 4096 chars, trim trailing stops cleanly while staying valid
  let stops = [...normalized.stops];
  while (stops.length > 0) {
    stops = stops.slice(0, -1);
    const trimmedBytes = new TextEncoder().encode(JSON.stringify({ ...normalized, stops }));
    const candidate = `${COSMOS_HASH_PREFIX}${bytesToBase64Url(trimmedBytes)}`;
    if (candidate.length <= COSMOS_HASH_MAX_LEN) return candidate;
  }
  return `${COSMOS_HASH_PREFIX}${bytesToBase64Url(new TextEncoder().encode(JSON.stringify({ ...normalized, stops: [] })))}`;
}

export function decodeCosmosHash(rawHash: string): CosmosSharePayloadV1 | null {
  if (typeof rawHash !== 'string' || rawHash.length === 0 || rawHash.length > COSMOS_HASH_MAX_LEN) {
    return null;
  }
  const normalizedPrefix = rawHash.startsWith('#') ? rawHash : `#${rawHash}`;
  if (!normalizedPrefix.startsWith(COSMOS_HASH_PREFIX)) {
    return null;
  }
  const encoded = normalizedPrefix.slice(COSMOS_HASH_PREFIX.length);
  if (!encoded) return null;

  const bytes = base64UrlToBytes(encoded);
  if (!bytes) return null;

  let parsed: unknown;
  try {
    const jsonStr = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    parsed = JSON.parse(jsonStr);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') return null;
  const obj = parsed as Record<string, unknown>;
  if (obj.v !== 1) return null;

  if (typeof obj.lab !== 'string' || !VALID_LABS.has(obj.lab)) {
    return null;
  }
  if (typeof obj.band !== 'string' || !VALID_BANDS.has(obj.band as SpectralBand)) {
    return null;
  }

  // Reject invalid optional enum fields explicitly
  if (obj.surface !== undefined && (typeof obj.surface !== 'string' || !VALID_SURFACES.has(obj.surface))) {
    return null;
  }
  if (obj.subMode !== undefined && (typeof obj.subMode !== 'string' || !VALID_SUB_MODES.has(obj.subMode))) {
    return null;
  }
  if (obj.exoSystem !== undefined && (typeof obj.exoSystem !== 'string' || !VALID_EXOPLANET_SYSTEMS.has(obj.exoSystem))) {
    return null;
  }
  if (obj.observatory !== undefined && (typeof obj.observatory !== 'string' || !VALID_OBSERVATORIES.has(obj.observatory))) {
    return null;
  }
  if (obj.solarChannel !== undefined && (typeof obj.solarChannel !== 'string' || !VALID_SOLAR_CHANNELS.has(obj.solarChannel))) {
    return null;
  }
  if (obj.skyGrid !== undefined && (typeof obj.skyGrid !== 'string' || !VALID_SKY_GRIDS.has(obj.skyGrid))) {
    return null;
  }

  const targetId =
    obj.targetId === null || obj.targetId === undefined
      ? null
      : typeof obj.targetId === 'string' && /^[a-zA-Z0-9_-]{1,48}$/.test(obj.targetId)
      ? obj.targetId
      : null;

  const rawStops = Array.isArray(obj.stops) ? obj.stops : [];
  const stops: CosmosTourStopV1[] = [];
  for (let i = 0; i < Math.min(MAX_CUSTOM_TOUR_STOPS, rawStops.length); i++) {
    const st = sanitizeStop(rawStops[i]);
    if (st) stops.push(st);
  }

  const payload: CosmosSharePayloadV1 = {
    v: 1,
    lab: obj.lab as ActiveCosmicLab,
    targetId,
    simTime: clampNum(obj.simTime, -1e7, 1e7, 0),
    timeScale: clampNum(obj.timeScale, 0.1, 1000, 1.0),
    band: obj.band as SpectralBand,
    camPos: sanitizeTuple3(obj.camPos, [110, 35, 95]),
    camTgt: sanitizeTuple3(obj.camTgt, [0, 0, 0]),
    stops,
  };

  if (typeof obj.surface === 'string') payload.surface = obj.surface;
  if (typeof obj.subMode === 'string') payload.subMode = obj.subMode;
  if (typeof obj.year === 'number' && Number.isFinite(obj.year)) {
    payload.year = Math.round(clampNum(obj.year, 1900, 2100, 2025));
  }
  const cleanPreset = sanitizeToken(obj.preset);
  if (cleanPreset) payload.preset = cleanPreset;
  if (typeof obj.exoSystem === 'string') payload.exoSystem = obj.exoSystem;
  if (typeof obj.observatory === 'string') payload.observatory = obj.observatory;
  if (typeof obj.solarChannel === 'string') payload.solarChannel = obj.solarChannel;
  if (typeof obj.skyGrid === 'string') payload.skyGrid = obj.skyGrid;
  const cleanLandmark = sanitizeToken(obj.galaxyLandmark);
  if (cleanLandmark) payload.galaxyLandmark = cleanLandmark;
  if (typeof obj.epochYear === 'number' && Number.isFinite(obj.epochYear)) {
    payload.epochYear = Math.round(clampNum(obj.epochYear, 1900, 2100, 2000));
  }
  if (typeof obj.precessionYear === 'number' && Number.isFinite(obj.precessionYear)) {
    payload.precessionYear = Math.round(clampNum(obj.precessionYear, -13000, 15000, 2000));
  }

  return payload;
}
