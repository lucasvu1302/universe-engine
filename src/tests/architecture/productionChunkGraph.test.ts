// @vitest-environment node
import path from 'node:path';
import { build } from 'vite';
import { describe, expect, it, vi } from 'vitest';
import { REPO_ROOT } from '@/tests/helpers/repoPaths';

// When two chunks of the production build import each other, the browser runs one of them before
// the other has finished, and a call into the unfinished chunk finds `undefined`: the page stays
// blank. The dev server serves unbundled modules, so only a production build shows this, and the
// E2E suite (which runs on the dev server) cannot catch it. (SPEC-UNIV-2026-12-01-003)

interface ChunkNode {
  name: string;
  fileName: string;
  imports: readonly string[];
}

/** Builds the app in memory from the repository's `vite.config.ts`, as `pnpm build` does. */
async function buildProductionChunks(): Promise<ChunkNode[]> {
  // Vitest sets NODE_ENV=test, which would bundle React's development build and change the chunks.
  vi.stubEnv('NODE_ENV', 'production');
  try {
    const result = await build({
      root: REPO_ROOT,
      configFile: path.join(REPO_ROOT, 'vite.config.ts'),
      logLevel: 'silent',
      build: { write: false },
    });
    const outputs = Array.isArray(result) ? result : [result];
    return outputs
      .flatMap((output) => ('output' in output ? output.output : []))
      .flatMap((item) =>
        item.type === 'chunk' ? [{ name: item.name, fileName: item.fileName, imports: item.imports }] : []
      );
  } finally {
    vi.unstubAllEnvs();
  }
}

/**
 * Groups of chunks that reach themselves through static imports, each as a sorted list of chunk
 * names (Tarjan's strongly connected components). Dynamic imports run after the importing chunk
 * has finished, so they never form a cycle and are left out.
 */
function findStaticImportCycles(chunks: readonly ChunkNode[]): string[][] {
  const byFile = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const order = new Map<string, number>();
  const lowest = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const cycles: string[][] = [];

  const visit = (fileName: string): void => {
    const position = order.size;
    order.set(fileName, position);
    lowest.set(fileName, position);
    stack.push(fileName);
    onStack.add(fileName);

    const imports = byFile.get(fileName)?.imports ?? [];
    for (const target of imports) {
      if (!byFile.has(target)) continue;
      if (!order.has(target)) {
        visit(target);
        lowest.set(fileName, Math.min(lowest.get(fileName) ?? position, lowest.get(target) ?? position));
      } else if (onStack.has(target)) {
        lowest.set(fileName, Math.min(lowest.get(fileName) ?? position, order.get(target) ?? position));
      }
    }
    if (lowest.get(fileName) !== position) return;

    const members: string[] = [];
    let member: string | undefined;
    do {
      member = stack.pop();
      if (member === undefined) break;
      onStack.delete(member);
      members.push(member);
    } while (member !== fileName);
    if (members.length > 1 || imports.includes(fileName)) {
      cycles.push(members.map((file) => byFile.get(file)?.name ?? file).sort());
    }
  };

  for (const fileName of byFile.keys()) {
    if (!order.has(fileName)) visit(fileName);
  }
  return cycles.sort((a, b) => a.join().localeCompare(b.join()));
}

describe('production chunk graph', () => {
  it('R2/INV1: no two chunks of the production build import each other statically', async () => {
    const chunks = await buildProductionChunks();

    // A build without code splitting would pass trivially.
    expect(chunks.filter((chunk) => chunk.imports.length > 0).length).toBeGreaterThan(1);
    expect(
      findStaticImportCycles(chunks),
      'Each list holds chunks that import each other. Move the package that links them into the ' +
        'codeSplitting group in vite.config.ts that imports it.'
    ).toEqual([]);
  }, 120_000);
});
