import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, SRC_ROOT, readSrc, existsInSrc } from '@/tests/helpers/repoPaths';

function collectFiles(dir: string, exts: readonly string[] = ['.ts', '.tsx'], rootDir = SRC_ROOT): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full, exts, rootDir));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(path.relative(rootDir, full).replace(/\\/g, '/'));
    }
  }
  return out.sort();
}

function flattenObjectKeys(obj: unknown, prefix = ''): string[] {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return prefix ? [prefix] : [];
  }
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenObjectKeys(v, next));
    } else {
      keys.push(next);
    }
  }
  return keys.sort();
}

describe('Architecture & Bundle Isolation Guard (T1 / R1 / INV1)', () => {
  const allSrcFiles = collectFiles(SRC_ROOT);
  const nonTestSrcFiles = allSrcFiles.filter((rel) => !rel.startsWith('tests/'));

  it('R1: defines NOOP_RAYCAST and disposeObjectTree at most once and only in src/engine/three/sceneCleanup.ts', () => {
    const noopDefiners: string[] = [];
    const disposeDefiners: string[] = [];

    for (const rel of nonTestSrcFiles) {
      const content = readSrc(rel);
      if (/^(?:export\s+)?const\s+NOOP_RAYCAST\b/m.test(content)) {
        noopDefiners.push(rel);
      }
      if (/^(?:export\s+)?function\s+disposeObjectTree\b/m.test(content)) {
        disposeDefiners.push(rel);
      }
    }

    expect(noopDefiners, `Duplicate NOOP_RAYCAST definitions in: ${noopDefiners.join(', ')}`).toEqual([
      'engine/three/sceneCleanup.ts',
    ]);
    expect(
      disposeDefiners,
      `Duplicate disposeObjectTree definitions in: ${disposeDefiners.join(', ')}`
    ).toEqual(['engine/three/sceneCleanup.ts']);
  });

  it('INV1: forbids @/scenes/SpaceGames/ imports outside SpaceGames scenes/UI (App.tsx may only import spaceGameRegistry)', () => {
    const spaceGamesImportPattern = /(['"])(@\/scenes\/SpaceGames\/[^'"]*)\1/g;
    const allowedPrefixes = ['scenes/SpaceGames/', 'ui/SpaceGames/'];

    const violations: string[] = [];
    for (const rel of nonTestSrcFiles) {
      if (allowedPrefixes.some((prefix) => rel.startsWith(prefix))) continue;

      const content = readSrc(rel);
      for (const match of content.matchAll(spaceGamesImportPattern)) {
        const importPath = match[2];
        if (rel === 'App.tsx' && importPath === '@/scenes/SpaceGames/spaceGameRegistry') {
          continue;
        }
        violations.push(`${rel} (${importPath})`);
      }
    }

    expect(
      violations,
      `Forbidden @/scenes/SpaceGames/ import(s) found in: ${violations.join(', ')}`
    ).toEqual([]);
  });

  it('R2: enforces cosmicLabRegistry (30 labs), spaceGameRegistry (10 games), and App.tsx < 950 lines with zero direct SpaceGames lazy imports', async () => {
    const appSrc = readSrc('App.tsx');
    const appLines = appSrc.split('\n').length;
    expect(appLines, `src/App.tsx has ${appLines} lines (must be < 950)`).toBeLessThan(950);
    expect(appSrc).not.toMatch(/React\.lazy\s*\(\s*\(\)\s*=>\s*import\(\s*['"]@\/scenes\/SpaceGames\//);

    const hasCosmicReg = existsInSrc('scenes/CosmicLabs/cosmicLabRegistry.ts');
    const hasSpaceReg = existsInSrc('scenes/SpaceGames/spaceGameRegistry.ts');
    expect(hasCosmicReg, 'src/scenes/CosmicLabs/cosmicLabRegistry.ts must exist').toBe(true);
    expect(hasSpaceReg, 'src/scenes/SpaceGames/spaceGameRegistry.ts must exist').toBe(true);

    const cosmicModPath = path.join(SRC_ROOT, 'scenes/CosmicLabs/cosmicLabRegistry.ts');
    const spaceModPath = path.join(SRC_ROOT, 'scenes/SpaceGames/spaceGameRegistry.ts');
    const { COSMIC_LAB_REGISTRY } = await import(/* @vite-ignore */ cosmicModPath);
    const { SPACE_GAME_REGISTRY } = await import(/* @vite-ignore */ spaceModPath);
    expect(Object.keys(COSMIC_LAB_REGISTRY)).toHaveLength(30);
    expect(Object.keys(SPACE_GAME_REGISTRY)).toHaveLength(10);
  });

  it('R1/F1: keeps src/data/*.ts free of runtime three imports and SimulationClock cycles', () => {
    const dataFiles = collectFiles(path.join(SRC_ROOT, 'data'), ['.ts']);
    expect(dataFiles.length).toBeGreaterThan(0);

    const runtimeThreeViolations: string[] = [];
    const runtimeThreeRefViolations: string[] = [];
    const engineCycleViolations: string[] = [];

    for (const rel of dataFiles) {
      const content = readSrc(rel);
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (/\bfrom\s+['"]three['"]/.test(line) && !/^\s*import\s+type\b/.test(line)) {
          runtimeThreeViolations.push(`${rel}:${i + 1}`);
        }
        // Check for runtime THREE.* references (excluding comments and type positions)
        const stripped = line.replace(/\/\/.*$/, '');
        if (/\bTHREE\./.test(stripped) && !/^\s*\*/.test(stripped)) {
          runtimeThreeRefViolations.push(`${rel}:${i + 1}`);
        }
        if (/@\/engine\/simulation\/SimulationClock/.test(line)) {
          engineCycleViolations.push(`${rel}:${i + 1}`);
        }
      }
    }

    expect(
      runtimeThreeViolations,
      `Runtime 'three' imports in src/data/: ${runtimeThreeViolations.join(', ')}`
    ).toEqual([]);
    expect(
      runtimeThreeRefViolations,
      `Runtime THREE.* references in src/data/: ${runtimeThreeRefViolations.join(', ')}`
    ).toEqual([]);
    expect(
      engineCycleViolations,
      `SimulationClock imports in src/data/: ${engineCycleViolations.join(', ')}`
    ).toEqual([]);
  });

  it('R1: extracts neutral engine modules and decouples DevOverlay from ProceduralPbrTextures', () => {
    expect(existsInSrc('engine/three/sceneCleanup.ts')).toBe(true);
    expect(existsInSrc('engine/performance/hudThrottle.ts')).toBe(true);
    expect(existsInSrc('engine/runtime/runtimeChannel.ts')).toBe(true);
    expect(existsInSrc('engine/progression/cosmicPrestigeMath.ts')).toBe(true);

    const devOverlay = readSrc('ui/Core/DevOverlay.tsx');
    expect(devOverlay).not.toContain('ProceduralPbrTextures');
    expect(devOverlay).toContain('getPbrCacheStats');
  });

  it('R3/INV3: keeps src/simulation/ pure (0 .tsx, 0 runtime zustand imports, 0 Wave* filenames)', () => {
    const simFiles = nonTestSrcFiles.filter((rel) => rel.startsWith('simulation/'));
    const simTsxFiles = simFiles.filter((rel) => rel.endsWith('.tsx'));
    const simWaveFiles = simFiles.filter((rel) => /^waves?\d/i.test(path.basename(rel)));

    const zustandViolations: string[] = [];
    for (const rel of simFiles) {
      const lines = readSrc(rel).split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (
          /\bfrom\s+['"]zustand(?:\/[^'"]*)?['"]/.test(line) &&
          !/^\s*import\s+type\b/.test(line)
        ) {
          zustandViolations.push(`${rel}:${i + 1}`);
        }
      }
    }

    expect(
      simTsxFiles,
      `Forbidden .tsx files in src/simulation/: ${simTsxFiles.join(', ')}`
    ).toEqual([]);
    expect(
      zustandViolations,
      `Forbidden runtime zustand imports in src/simulation/: ${zustandViolations.join(', ')}`
    ).toEqual([]);
    expect(
      simWaveFiles,
      `Forbidden Wave* filenames in src/simulation/: ${simWaveFiles.join(', ')}`
    ).toEqual([]);
  });

  it('R4: enforces src/stores/useAppStore.ts < 1700 lines', () => {
    const appStoreLines = readSrc('stores/useAppStore.ts').split('\n').length;
    expect(
      appStoreLines,
      `src/stores/useAppStore.ts has ${appStoreLines} lines (must be < 1700)`
    ).toBeLessThan(1700);
  });

  it('T4: forbids *Scene.tsx inside src/entities/ and keeps all CosmicLabs scenes in the 4 thematic subfolders', () => {
    const entityScenes = nonTestSrcFiles.filter(
      (rel) => rel.startsWith('entities/') && rel.endsWith('Scene.tsx')
    );
    expect(
      entityScenes,
      `Forbidden *Scene.tsx files in src/entities/: ${entityScenes.join(', ')}`
    ).toEqual([]);

    const cosmicLabRootScenes = nonTestSrcFiles.filter((rel) =>
      /^scenes\/CosmicLabs\/[^/]+Scene\.tsx$/.test(rel)
    );
    expect(
      cosmicLabRootScenes,
      `Forbidden *Scene.tsx files directly at src/scenes/CosmicLabs/ root: ${cosmicLabRootScenes.join(', ')}`
    ).toEqual([]);

    const allowedSubfolders = new Set([
      'SolarAndPlanetary',
      'RelativisticAndCompact',
      'CosmologyAndAstrophysics',
      'SpacecraftAndExploration',
    ]);
    const cosmicLabScenes = nonTestSrcFiles.filter(
      (rel) => rel.startsWith('scenes/CosmicLabs/') && rel.endsWith('Scene.tsx')
    );
    const badSubfolderScenes = cosmicLabScenes.filter((rel) => {
      const parts = rel.split('/');
      return parts.length !== 4 || !allowedSubfolders.has(parts[2]);
    });
    expect(
      badSubfolderScenes,
      `CosmicLabs scenes outside the 4 thematic subfolders: ${badSubfolderScenes.join(', ')}`
    ).toEqual([]);
  });

  it('T5/R4/R5: organizes src/ui/ into domain subfolders (0 root .tsx), keeps TargetHUD < 950 lines, and removes Wave labels from HUDs', () => {
    const uiRootTsx = nonTestSrcFiles.filter((rel) => /^ui\/[^/]+\.tsx$/.test(rel));
    expect(
      uiRootTsx,
      `Forbidden .tsx files directly at src/ui/ root: ${uiRootTsx.join(', ')}`
    ).toEqual([]);

    expect(
      existsInSrc('ui/SolarSystem/TargetHUD.tsx'),
      'src/ui/SolarSystem/TargetHUD.tsx must exist'
    ).toBe(true);
    const targetHudLines = readSrc('ui/SolarSystem/TargetHUD.tsx').split('\n').length;
    expect(
      targetHudLines,
      `src/ui/SolarSystem/TargetHUD.tsx has ${targetHudLines} lines (must be < 950)`
    ).toBeLessThan(950);

    expect(
      existsInSrc('ui/CosmicLabs/SubsurfaceCryoOceanHUD.tsx'),
      'src/ui/CosmicLabs/SubsurfaceCryoOceanHUD.tsx must exist'
    ).toBe(true);
    const cryoHudSrc = readSrc('ui/CosmicLabs/SubsurfaceCryoOceanHUD.tsx');
    expect(cryoHudSrc).not.toContain('Waves 56–57');
    expect(cryoHudSrc).not.toMatch(/['"`][^'"`]*\bWave\s+\d+/);
  });

  it('T5/INV4: preserves balanced en/vi keys in src/i18n/locales/ and validates colocated targetHudLocale.ts', async () => {
    const { en } = await import('@/i18n/locales/en');
    const { vi: viLocale } = await import('@/i18n/locales/vi');
    expect(flattenObjectKeys(en)).toEqual(flattenObjectKeys(viLocale));

    expect(
      existsInSrc('ui/SolarSystem/TargetHud/targetHudLocale.ts'),
      'src/ui/SolarSystem/TargetHud/targetHudLocale.ts must exist'
    ).toBe(true);

    const localeModPath = path.join(SRC_ROOT, 'ui/SolarSystem/TargetHud/targetHudLocale.ts');
    const { targetHudLocale } = await import(/* @vite-ignore */ localeModPath);
    expect(targetHudLocale).toBeDefined();
    expect(targetHudLocale.en).toBeDefined();
    expect(targetHudLocale.vi).toBeDefined();
    expect(flattenObjectKeys(targetHudLocale.en)).toEqual(flattenObjectKeys(targetHudLocale.vi));

    const viDiacritics =
      /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
    expect(
      viDiacritics.test(JSON.stringify(targetHudLocale.en)),
      'targetHudLocale.en must not contain Vietnamese diacritics'
    ).toBe(false);
  });

  it('T6/INV3: forbids filenames matching /^waves?\\d/i anywhere in src/ or e2e/ while preserving physical wave names', () => {
    const e2eRoot = path.join(REPO_ROOT, 'e2e');
    const srcAnyFiles = collectFiles(SRC_ROOT, ['.ts', '.tsx', '.glsl', '.css']);
    const e2eFiles = collectFiles(e2eRoot, ['.ts', '.tsx'], REPO_ROOT);

    const wavePrefixedSrc = srcAnyFiles.filter((rel) => /^waves?\d/i.test(path.basename(rel)));
    const wavePrefixedE2e = e2eFiles.filter((rel) => /^waves?\d/i.test(path.basename(rel)));

    expect(
      wavePrefixedSrc,
      `Forbidden wave-numbered filenames in src/: ${wavePrefixedSrc.join(', ')}`
    ).toEqual([]);
    expect(
      wavePrefixedE2e,
      `Forbidden wave-numbered filenames in e2e/: ${wavePrefixedE2e.join(', ')}`
    ).toEqual([]);
    expect(existsInSrc('entities/Effects/ShockwaveRing.tsx')).toBe(true);
  });

  it('T6/R5: keeps 0 test files directly at src/tests/ root except setup.ts', () => {
    const testsDir = path.join(SRC_ROOT, 'tests');
    const rootFiles = fs
      .readdirSync(testsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name !== 'setup.ts')
      .map((entry) => entry.name)
      .sort();

    expect(
      rootFiles,
      `Forbidden files directly at src/tests/ root (must live in domain subfolders): ${rootFiles.join(', ')}`
    ).toEqual([]);
  });

  it('T6/INV2: enforces PascalCase vs camelCase filename casing across src/ and e2e/', () => {
    const isAllowlisted = (rel: string): boolean => {
      const base = path.basename(rel);
      if (rel.startsWith('shaders/')) return true;
      if (
        base === 'setup.ts' ||
        base === 'main.tsx' ||
        base === 'vite-env.d.ts' ||
        base === 'normalizeViText.ts' ||
        base.endsWith('Locale.ts') ||
        base.endsWith('Uniforms.ts')
      ) {
        return true;
      }
      return false;
    };

    const isPascalCaseBase = (base: string): boolean => /^[A-Z][A-Za-z0-9]*\.[a-z]+$/.test(base);
    const isCamelCaseBase = (base: string): boolean =>
      /^[a-z][A-Za-z0-9]*(?:\.(?:test|spec))?\.[a-z]+$/.test(base);

    const violations: string[] = [];

    for (const rel of nonTestSrcFiles) {
      if (isAllowlisted(rel)) continue;
      const base = path.basename(rel);

      if (base.endsWith('.tsx')) {
        if (!isPascalCaseBase(base)) violations.push(`${rel} (expected PascalCase .tsx)`);
        continue;
      }

      if (
        /(?:Manager|Director|Controller|Physics|Synth)\.ts$/.test(base) ||
        base === 'AstroCopilot.ts' ||
        base === 'AlignmentScanner.ts' ||
        base === 'ObjectPool.ts'
      ) {
        if (!isPascalCaseBase(base)) violations.push(`${rel} (expected PascalCase)`);
        continue;
      }

      if (
        rel.startsWith('data/') ||
        rel.startsWith('stores/') ||
        base.endsWith('Registry.ts') ||
        /^scenes\/SpaceGames\/engines\/.*Engine\.ts$/.test(rel) ||
        rel === 'engine/performance/hudThrottle.ts' ||
        rel === 'engine/progression/cosmicPrestigeMath.ts' ||
        rel === 'engine/runtime/runtimeChannel.ts' ||
        rel === 'engine/three/sceneCleanup.ts'
      ) {
        if (!isCamelCaseBase(base)) violations.push(`${rel} (expected camelCase)`);
      }
    }

    const testFiles = allSrcFiles.filter((rel) => rel.startsWith('tests/') && !isAllowlisted(rel));
    for (const rel of testFiles) {
      const base = path.basename(rel);
      if (!isCamelCaseBase(base)) violations.push(`${rel} (expected camelCase test filename)`);
    }

    const e2eRoot = path.join(REPO_ROOT, 'e2e');
    const e2eFiles = fs
      .readdirSync(e2eRoot, { withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.(ts|tsx)$/.test(entry.name))
      .map((entry) => entry.name)
      .sort();
    for (const base of e2eFiles) {
      if (!isCamelCaseBase(base)) violations.push(`e2e/${base} (expected camelCase spec filename)`);
    }

    expect(violations, `INV2 filename casing violations:\n${violations.join('\n')}`).toEqual([]);
  });
});
