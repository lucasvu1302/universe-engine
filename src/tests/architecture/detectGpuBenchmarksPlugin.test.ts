import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Plugin } from 'vite';
import { GPU_BENCHMARKS_URL } from '@/engine/performance/PerformanceManager';
import { REPO_ROOT, existsInRepo } from '@/tests/helpers/repoPaths';
import viteConfig, {
  DETECT_GPU_BENCHMARKS_DIR,
  DETECT_GPU_LICENSE_FILE,
  detectGpuBenchmarks,
} from '../../../vite.config';

const INSTALLED_PACKAGE = path.join(REPO_ROOT, 'node_modules', 'detect-gpu');
const INSTALLED_TABLES = path.join(INSTALLED_PACKAGE, 'dist', 'benchmarks');

type HookFn = (this: unknown, ...args: unknown[]) => unknown;

/** Vite accepts a hook as a function or as `{ handler }`; return the function either way. */
function hook(plugin: Plugin, name: 'configResolved' | 'configureServer' | 'generateBundle'): HookFn {
  const value = plugin[name] as unknown as HookFn | { handler: HookFn } | undefined;
  expect(value, `detectGpuBenchmarks has no ${name} hook`).toBeDefined();
  return typeof value === 'function' ? value : (value as { handler: HookFn }).handler;
}

/** Runs the build hook and collects what the plugin writes into the output, by file name. */
function emittedFiles(plugin: Plugin): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  const context = {
    emitFile(file: { type: string; fileName?: string; source?: string | Uint8Array }) {
      expect(file.type).toBe('asset');
      const source = file.source ?? '';
      files.set(String(file.fileName), typeof source === 'string' ? Buffer.from(source, 'utf8') : Buffer.from(source));
      return String(file.fileName);
    },
  };
  hook(plugin, 'generateBundle').call(context, {}, {}, false);
  return files;
}

interface DevAnswer {
  passedOn: boolean;
  headers: Record<string, string>;
  body?: Buffer;
}

/** Runs the plugin's dev-server hooks against a fake server and returns a request function. */
function devServer(plugin: Plugin, base = '/') {
  const middlewares: HookFn[] = [];
  hook(plugin, 'configResolved').call({}, { base, command: 'serve' });
  hook(plugin, 'configureServer').call({}, { middlewares: { use: (fn: HookFn) => middlewares.push(fn) } });
  expect(middlewares).toHaveLength(1);

  return (url: string, method = 'GET'): DevAnswer => {
    const answer: DevAnswer = { passedOn: false, headers: {} };
    const res = {
      setHeader(name: string, value: string) {
        answer.headers[name.toLowerCase()] = value;
      },
      end(body?: string | Uint8Array) {
        answer.body = typeof body === 'string' ? Buffer.from(body, 'utf8') : Buffer.from(body ?? new Uint8Array());
      },
    };
    middlewares[0].call(undefined, { url, method }, res, () => {
      answer.passedOn = true;
    });
    return answer;
  };
}

/** A throwaway detect-gpu package holding the given tables; `null` leaves out the tables folder. */
function withFakePackage(tables: Record<string, string> | null, run: (packageDir: string) => void): void {
  const packageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detect-gpu-'));
  try {
    fs.writeFileSync(path.join(packageDir, 'LICENSE'), 'MIT License (test package)\n');
    if (tables) {
      const tablesDir = path.join(packageDir, 'dist', 'benchmarks');
      fs.mkdirSync(tablesDir, { recursive: true });
      for (const [name, body] of Object.entries(tables)) {
        fs.writeFileSync(path.join(tablesDir, name), body);
      }
    }
    run(packageDir);
  } finally {
    fs.rmSync(packageDir, { recursive: true, force: true });
  }
}

const tableUrl = (name: string) => `${DETECT_GPU_BENCHMARKS_DIR}/${name}`;

describe('detect-gpu benchmark tables ship with the app (SPEC-UNIV-2026-12-01-001)', () => {
  const installedTables = fs
    .readdirSync(INSTALLED_TABLES)
    .filter((name) => name.endsWith('.json'))
    .sort();

  describe('R3: the build carries every installed table', () => {
    it('R3.a emits every installed table byte for byte, and nothing else in the tables folder', () => {
      // No fixed count: a detect-gpu upgrade that adds or drops a table must keep passing (R3.b).
      const files = emittedFiles(detectGpuBenchmarks());
      const emittedTables = [...files.keys()]
        .filter((name) => name.startsWith(`${DETECT_GPU_BENCHMARKS_DIR}/`))
        .sort();
      expect(emittedTables).toEqual(installedTables.map(tableUrl));
      for (const name of installedTables) {
        const shipped = files.get(tableUrl(name));
        expect(shipped?.equals(fs.readFileSync(path.join(INSTALLED_TABLES, name))), name).toBe(true);
      }
    });

    it('R3.b follows the table list of whichever detect-gpu is installed', () => {
      withFakePackage({ 'd-newvendor.json': '["5"]', 'm-adreno.json': '["5"]' }, (packageDir) => {
        const files = emittedFiles(detectGpuBenchmarks({ packageDir }));
        expect([...files.keys()].sort()).toEqual(
          [DETECT_GPU_LICENSE_FILE, tableUrl('d-newvendor.json'), tableUrl('m-adreno.json')].sort()
        );
      });
    });

    it.each([
      ['without a tables folder', null],
      ['whose tables folder holds no .json table', { 'README.md': '# no tables' }],
    ])('R3.c (neg) stops the build and the dev server for a package %s', (_label, tables) => {
      withFakePackage(tables, (packageDir) => {
        const tablesDir = path.join(packageDir, 'dist', 'benchmarks');
        expect(() => emittedFiles(detectGpuBenchmarks({ packageDir }))).toThrow(tablesDir);
        expect(() => devServer(detectGpuBenchmarks({ packageDir }))).toThrow(tablesDir);
      });
    });
  });

  describe('R4: the dev server answers the same URLs', () => {
    it('R4.a serves a table as JSON, byte for byte, at the URL the app asks for', () => {
      const answer = devServer(detectGpuBenchmarks())(`${GPU_BENCHMARKS_URL}/m-apple-ipad.json`);
      expect(answer.passedOn).toBe(false);
      expect(answer.headers['content-type']).toBe('application/json');
      expect(answer.body?.equals(fs.readFileSync(path.join(INSTALLED_TABLES, 'm-apple-ipad.json')))).toBe(true);
    });

    it('R4.a serves the tables under a non-root base too', () => {
      const answer = devServer(detectGpuBenchmarks(), '/universe/')('/universe/detect-gpu/benchmarks/d-apple.json?v=1');
      expect(answer.passedOn).toBe(false);
      expect(answer.body?.equals(fs.readFileSync(path.join(INSTALLED_TABLES, 'd-apple.json')))).toBe(true);
    });

    it.each([
      '/detect-gpu/benchmarks/../package.json',
      '/detect-gpu/benchmarks/%2e%2e%2fpackage.json',
      '/detect-gpu/benchmarks/x-unknown.json',
      '/detect-gpu/benchmarks/',
      '/detect-gpu/benchmarks/d-nvidia.json/',
      '/src/detect-gpu/benchmarks/d-nvidia.json',
    ])('R4.b (neg) passes %s on to Vite without answering it', (url) => {
      const answer = devServer(detectGpuBenchmarks())(url);
      expect(answer.passedOn).toBe(true);
      expect(answer.body).toBeUndefined();
    });

    it('R4.b (neg) passes a POST to a table URL on to Vite', () => {
      const answer = devServer(detectGpuBenchmarks())('/detect-gpu/benchmarks/d-nvidia.json', 'POST');
      expect(answer.passedOn).toBe(true);
      expect(answer.body).toBeUndefined();
    });
  });

  describe('R5: the build keeps detect-gpu’s licence with its tables', () => {
    it('R5.a ships the package LICENSE, byte for byte, beside the tables folder', () => {
      const files = emittedFiles(detectGpuBenchmarks());
      expect(DETECT_GPU_LICENSE_FILE.startsWith(`${DETECT_GPU_BENCHMARKS_DIR}/`)).toBe(false);
      expect(files.get(DETECT_GPU_LICENSE_FILE)?.equals(fs.readFileSync(path.join(INSTALLED_PACKAGE, 'LICENSE')))).toBe(true);
    });
  });

  describe('INV2, INV4: one source and one URL for the tables', () => {
    it('INV2 keeps no copy of the tables in the repository', () => {
      expect(existsInRepo('public/detect-gpu')).toBe(false);
    });

    it('INV4 the app asks for the folder the plugin serves and builds', () => {
      expect(GPU_BENCHMARKS_URL).toBe(`/${DETECT_GPU_BENCHMARKS_DIR}`);
    });

    it('INV4 the Vite config registers the plugin once for the dev server and the build', () => {
      const flatten = (items: unknown): unknown[] => (Array.isArray(items) ? items.flatMap(flatten) : [items]);
      const registered = flatten(viteConfig.plugins).filter(
        (plugin) =>
          typeof plugin === 'object' &&
          plugin !== null &&
          (plugin as { name?: unknown }).name === detectGpuBenchmarks().name
      );
      expect(registered).toHaveLength(1);
    });
  });
});
