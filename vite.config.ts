import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import glsl from 'vite-plugin-glsl';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'path';

/** Folder, under the app's base URL, that holds detect-gpu's GPU benchmark tables. */
export const DETECT_GPU_BENCHMARKS_DIR = 'detect-gpu/benchmarks';

/** detect-gpu's MIT licence in the build output, beside its tables folder. */
export const DETECT_GPU_LICENSE_FILE = 'detect-gpu/LICENSE.txt';

const DETECT_GPU_TABLE_FILE = /^[a-z0-9-]+\.json$/;

/**
 * Ships detect-gpu's GPU benchmark tables with the app, so `getGPUTier` reads them from the app's
 * own origin instead of unpkg.com. The dev server answers `<base>detect-gpu/benchmarks/<table>`
 * from the installed package, and the build writes the same tables, with the package's licence,
 * into the output. The tables always match the installed detect-gpu, and the repository keeps no
 * copy of them. The plugin lives in this file because Vite's native config loader rejects relative
 * imports without a file extension, and this repo's tsconfig does not allow `.ts` import paths.
 */
export function detectGpuBenchmarks({
  packageDir = installedDetectGpuDir(),
}: { packageDir?: string } = {}): Plugin {
  const tablesDir = path.join(packageDir, 'dist', 'benchmarks');
  let base = '/';

  return {
    name: 'universe:detect-gpu-benchmarks',

    configResolved(config) {
      base = config.base;
    },

    configureServer(server) {
      const tables = new Set(listDetectGpuTables(tablesDir));
      const prefix = `${base}${DETECT_GPU_BENCHMARKS_DIR}/`;
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0];
        const table = pathname.startsWith(prefix) ? pathname.slice(prefix.length) : '';
        // Only the exact table names pass, so `..`, encoded or nested paths never reach the disk.
        if ((req.method !== 'GET' && req.method !== 'HEAD') || !tables.has(table)) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(fs.readFileSync(path.join(tablesDir, table)));
      });
    },

    generateBundle() {
      for (const table of listDetectGpuTables(tablesDir)) {
        this.emitFile({
          type: 'asset',
          fileName: `${DETECT_GPU_BENCHMARKS_DIR}/${table}`,
          source: fs.readFileSync(path.join(tablesDir, table)),
        });
      }
      this.emitFile({
        type: 'asset',
        fileName: DETECT_GPU_LICENSE_FILE,
        source: fs.readFileSync(path.join(packageDir, 'LICENSE')),
      });
    },
  };
}

/** The tables in detect-gpu's benchmarks folder; stops dev and build when there are none to ship. */
function listDetectGpuTables(tablesDir: string): string[] {
  const tables = fs.existsSync(tablesDir)
    ? fs
        .readdirSync(tablesDir)
        .filter((name) => DETECT_GPU_TABLE_FILE.test(name))
        .sort()
    : [];
  if (tables.length === 0) {
    throw new Error(
      `detectGpuBenchmarks: no detect-gpu benchmark tables in ${tablesDir}. ` +
        'Without them every GPU falls back to the lowest quality tier.'
    );
  }
  return tables;
}

function installedDetectGpuDir(): string {
  return path.dirname(createRequire(import.meta.url).resolve('detect-gpu/package.json'));
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    glsl({
      include: [
        '**/*.glsl',
        '**/*.wgsl',
        '**/*.vert',
        '**/*.frag',
        '**/*.vs',
        '**/*.fs'
      ],
      warnDuplicatedImports: false
    }),
    detectGpuBenchmarks()
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src')
    }
  },
  server: {
    host: true,
    port: 3000
  },
  build: {
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        codeSplitting: {
          // With includeDependenciesRecursively: false a group takes only the packages its test
          // names. A runtime dependency left out lands in another chunk; if that chunk imports the
          // group back, the two chunks import each other and the production build can open on a
          // blank page. src/tests/architecture/productionChunkGraph.test.ts fails on any such cycle.
          groups: [
            {
              name: 'three-mesh-bvh',
              test: /[/\\]node_modules[/\\]three-mesh-bvh[/\\]/,
              priority: 50,
              includeDependenciesRecursively: false,
            },
            {
              name: 'three',
              test: /[/\\]node_modules[/\\](three|three-stdlib)[/\\]/,
              priority: 45,
              includeDependenciesRecursively: false,
            },
            {
              name: 'postprocessing',
              test: /[/\\]node_modules[/\\](postprocessing|n8ao)[/\\]/,
              priority: 40,
              includeDependenciesRecursively: false,
            },
            {
              name: 'r3f',
              // react-use-measure and maath are runtime dependencies of @react-three/*; outside
              // this group they land in the entry chunk, which imports r3f.
              test: /[/\\]node_modules[/\\](@react-three|react-use-measure|maath)[/\\]/,
              priority: 35,
              includeDependenciesRecursively: false,
            },
            {
              name: 'gsap',
              test: /[/\\]node_modules[/\\]gsap[/\\]/,
              priority: 30,
              includeDependenciesRecursively: false,
            },
            {
              name: 'lucide-react',
              test: /[/\\]node_modules[/\\]lucide-react[/\\]/,
              priority: 30,
              includeDependenciesRecursively: false,
            },
            {
              name: 'vendor-react',
              // zustand/traditional imports use-sync-external-store; outside this group it lands
              // in a shared chunk that imports React from here.
              test: /[/\\]node_modules[/\\](react|react-dom|scheduler|zustand|use-sync-external-store)[/\\]/,
              priority: 30,
              includeDependenciesRecursively: false,
            },
          ],
        },
      },
    },
  },
  // @ts-ignore vitest config
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}']
  }
});
