import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import glsl from 'vite-plugin-glsl';
import path from 'path';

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
    })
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
