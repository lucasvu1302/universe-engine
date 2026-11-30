import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GetGPUTier, TierResult } from 'detect-gpu';
import { REPO_ROOT } from '@/tests/helpers/repoPaths';

// jsdom has no WebGL, so detect-gpu cannot read the GPU renderer by itself. The mock keeps the real
// getGPUTier and only adds a renderer override to the options PerformanceManager passes, so the
// benchmark URL, the table request and detect-gpu's own matching all stay real.
const testDevice = vi.hoisted(() => ({ override: undefined as GetGPUTier['override'] }));

vi.mock('detect-gpu', async (importOriginal) => {
  const actual = await importOriginal<typeof import('detect-gpu')>();
  return {
    ...actual,
    getGPUTier: vi.fn((options?: GetGPUTier) =>
      actual.getGPUTier({ ...options, override: testDevice.override })
    ),
  };
});

import { getGPUTier } from 'detect-gpu';
import { PerformanceManager } from '@/engine/performance/PerformanceManager';
import { useAppStore } from '@/stores/useAppStore';

const INSTALLED_TABLES = path.join(REPO_ROOT, 'node_modules', 'detect-gpu', 'dist', 'benchmarks');
const APP_TABLES_URL = '/detect-gpu/benchmarks';

type DeviceOverride = NonNullable<GetGPUTier['override']>;

const RTX_3080: DeviceOverride = {
  renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11 vs_5_0 ps_5_0, D3D11)',
  isMobile: false,
  isIpad: false,
  screenSize: { width: 1920, height: 1080 },
};

const UHD_620: DeviceOverride = {
  ...RTX_3080,
  renderer: 'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)',
};

const IPAD_A12Z: DeviceOverride = {
  renderer: 'Apple A12Z GPU',
  isMobile: true,
  isIpad: true,
  screenSize: { width: 1024, height: 1366 },
};

/**
 * The device cannot reach any other site, while the app's own server (dev server, LAN host or the
 * service worker cache) still answers: it serves the installed detect-gpu tables, and answers a
 * missing table with the HTML page that nginx's try_files falls back to.
 */
function offlineExceptOwnSite(missingTables: string[] = []) {
  return vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
    const url = String(input);
    if (/^([a-z][a-z\d+.-]*:)?\/\//i.test(url)) {
      throw new TypeError('Failed to fetch');
    }
    const table = url.startsWith(`${APP_TABLES_URL}/`) ? url.slice(APP_TABLES_URL.length + 1) : '';
    const file = path.join(INSTALLED_TABLES, table);
    if (!table || missingTables.includes(table) || !fs.existsSync(file)) {
      return new Response('<!doctype html><title>3D Universe Engine</title>', {
        headers: { 'Content-Type': 'text/html' },
      });
    }
    return new Response(fs.readFileSync(file, 'utf8'), {
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

/** PerformanceManager is a singleton that rates the GPU from its constructor: start a fresh one. */
async function bootPerformanceManager(): Promise<TierResult> {
  (PerformanceManager as unknown as { instance?: PerformanceManager }).instance = undefined;
  const manager = PerformanceManager.getInstance();
  return vi.waitFor(() => {
    expect(manager.gpuTierResult).not.toBeNull();
    return manager.gpuTierResult as TierResult;
  });
}

function requestedUrls(fetchMock: ReturnType<typeof offlineExceptOwnSite>): string[] {
  return fetchMock.mock.calls.map(([input]) => String(input));
}

describe("GPU tier from the app's own detect-gpu tables (SPEC-UNIV-2026-12-01-001)", () => {
  let fetchMock: ReturnType<typeof offlineExceptOwnSite>;

  beforeEach(() => {
    vi.mocked(getGPUTier).mockClear();
    useAppStore.setState({ detectedGPUTier: 2 });
    testDevice.override = RTX_3080;
    fetchMock = offlineExceptOwnSite();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('R1: detect-gpu only gets a benchmark folder on the app origin', () => {
    it('R1.a asks detect-gpu once, for /detect-gpu/benchmarks', async () => {
      await bootPerformanceManager();
      expect(getGPUTier).toHaveBeenCalledTimes(1);
      expect(getGPUTier).toHaveBeenCalledWith({ benchmarksURL: '/detect-gpu/benchmarks' });
    });

    it('R1.b (neg) never hands detect-gpu an address on another site', async () => {
      await bootPerformanceManager();
      const benchmarksURL = vi.mocked(getGPUTier).mock.calls[0]?.[0]?.benchmarksURL;
      expect(benchmarksURL).toEqual(expect.any(String));
      expect(benchmarksURL).not.toMatch(/^(https?:)?\/\//i);
      expect(benchmarksURL).not.toContain('unpkg.com');
    });
  });

  describe('R2: with every other site unreachable, the GPU is still rated from a benchmark table', () => {
    it('R2.a (neg) rates an RTX 3080 at tier 3 from the NVIDIA table and asks no other site', async () => {
      const result = await bootPerformanceManager();
      expect(result).toMatchObject({ type: 'BENCHMARK', tier: 3 });
      expect(useAppStore.getState().detectedGPUTier).toBe(3);
      expect(requestedUrls(fetchMock)).toEqual(['/detect-gpu/benchmarks/d-nvidia.json']);
    });

    it('R2.b rates an Intel UHD 620 at tier 2 from the Intel table', async () => {
      testDevice.override = UHD_620;
      const result = await bootPerformanceManager();
      expect(result).toMatchObject({ type: 'BENCHMARK', tier: 2 });
      expect(requestedUrls(fetchMock)).toEqual(['/detect-gpu/benchmarks/d-intel.json']);
    });

    it('R2.c rates an iPad A12Z at tier 3 from the iPad table', async () => {
      testDevice.override = IPAD_A12Z;
      vi.stubGlobal('devicePixelRatio', 2);
      const result = await bootPerformanceManager();
      expect(result).toMatchObject({ type: 'BENCHMARK', tier: 3 });
      expect(requestedUrls(fetchMock)).toEqual(['/detect-gpu/benchmarks/m-apple-ipad.json']);
    });

    it('R2.d (neg) falls back to tier 1 without throwing when the site answers with a page instead of the table', async () => {
      fetchMock = offlineExceptOwnSite(['d-nvidia.json']);
      vi.stubGlobal('fetch', fetchMock);
      const result = await bootPerformanceManager();
      expect(requestedUrls(fetchMock)).toEqual(['/detect-gpu/benchmarks/d-nvidia.json']);
      expect(result).toMatchObject({ type: 'FALLBACK', tier: 1 });
      expect(useAppStore.getState().detectedGPUTier).toBe(1);
    });
  });
});
