import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT, readRepoFile, readSrc } from '../helpers/repoPaths';

/**
 * ADR-UNIV-2026-12-01-001: every bundled planet map comes from Solar System Scope under CC BY 4.0,
 * is credited in README › Credits and is loaded by AssetManager. Sizes stay where the owner set them
 * (SPEC-UNIV-2026-12-01-002) so GPU memory does not grow by accident.
 */
const ADR = 'ADR-UNIV-2026-12-01-001';
const PLANET_DIR = path.join(REPO_ROOT, 'public/textures/planets');

const EXPECTED_SIZES: Record<string, [number, number]> = {
  'earth_day.jpg': [2048, 1024],
  'earth_specular.jpg': [2048, 1024],
  'earth_night.jpg': [4096, 2048],
  'saturn.jpg': [2048, 1024],
};
const DEFAULT_SIZE: [number, number] = [1024, 512];
const RADIAL_STRIPS = new Set(['saturn_ring.png']);

// SHA-256 of each map as converted and checked in SPEC-UNIV-2026-12-01-002 (water white in earth_specular,
// cloud brightness equal to alpha in earth_clouds). A replaced file fails here until its README › Credits row
// and this hash change in the same commit.
const MAP_SHA256: Record<string, string> = {
  'earth_clouds.png': '850c9abd0d6c8341701d3f3e52e9564cd1c9239a64c56c089f896c33fb6e1fe3',
  'earth_day.jpg': '767ee1dc6eb3802699bfccf6f264880f8acd0b80de3191cd24984fe279b07b7c',
  'earth_night.jpg': '898793a86b68e656cff4f78e56d6ced733d374e019b133d17b0be60b09d68e0c',
  'earth_specular.jpg': 'b274ce92e7ebea14e8b0b50545f7133162e1ad9dd4b7cc48b82cb2ef5a9c76b8',
  'jupiter.jpg': '08e201ce62cd328a0c52804148ce0000166c19bc788f8122efadad9a5ff29c82',
  'mars.jpg': '17658bbc82d0c2b1c8db0741330151df427bcd7af650aa5041004e0496776ede',
  'mercury.jpg': '81342f04a46a3719e3fcf1e4036a0d87cafd259ed09df64c1233067a49f9443a',
  'moon.jpg': '3d63cdf0feb5feb2d72a7e1f50e29c86bdb0ae9883be166d832f1c5dd12c24be',
  'neptune.jpg': '725e2e6ddaabdc485ab9910696e0bd7921660e1bd10f473d25930ccadb7450e3',
  'saturn.jpg': '54a900ca9bf7ab62e70f862852759abdf342e6d6436a95a2fe9ebdb6bcd3bbac',
  'saturn_ring.png': '4b0644b2f3ef259fd0bfaedd9dc52f9e7d9738f65f50363e8c4dd19f650d7334',
  'sun.jpg': 'a2dcc7705a1a44a6027aa013903f0c49624d52108b5ffe50e7fd75d1a040f1b3',
  'uranus.jpg': '6a6d04cca229cac0803def35c279edaa1d6f61d9df21278fab05fdc71eff3c32',
  'venus.jpg': '0a2d9872732dc76ade35ea69cd609fc1b357f2c8dff3475157ec845da9390245',
};

const JPEG_SOF_MARKERS = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

interface ImageHeader {
  width: number;
  height: number;
  pngColorType?: number;
}

function planetFiles(): string[] {
  return fs
    .readdirSync(PLANET_DIR)
    .filter((name) => !name.startsWith('.'))
    .sort();
}

function localMapFiles(): string[] {
  const src = readSrc('engine/assets/AssetManager.ts');
  return [...src.matchAll(/'\/textures\/planets\/([^']+)'/g)].map((match) => match[1]).sort();
}

function creditsSection(): string {
  const readme = readRepoFile('README.md');
  const start = readme.indexOf('\n## Credits');
  if (start < 0) return '';
  const next = readme.indexOf('\n## ', start + 1);
  return next < 0 ? readme.slice(start) : readme.slice(start, next);
}

function readImageHeader(file: string): ImageHeader | null {
  const buf = fs.readFileSync(file);
  if (buf.length >= 26 && buf.readUInt32BE(0) === 0x89504e47 && buf.toString('ascii', 12, 16) === 'IHDR') {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), pngColorType: buf[25] };
  }
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 8 < buf.length) {
    if (buf[offset] !== 0xff) return null;
    const marker = buf[offset + 1];
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      offset += 2;
      continue;
    }
    if (JPEG_SOF_MARKERS.has(marker)) {
      return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    offset += 2 + buf.readUInt16BE(offset + 2);
  }
  return null;
}

const isPowerOfTwo = (n: number) => n > 0 && (n & (n - 1)) === 0;

describe('Planet maps in public/textures/planets', () => {
  it('credits every map in README › Credits as a Solar System Scope map under CC BY 4.0', () => {
    const credits = creditsSection();
    expect(credits, `${ADR}: README.md needs a "## Credits" section`).not.toBe('');
    for (const needle of [
      'Solar System Scope',
      'https://www.solarsystemscope.com/textures/',
      'CC BY 4.0',
      'https://creativecommons.org/licenses/by/4.0/',
    ]) {
      expect(credits, `${ADR}: README › Credits must name ${needle}`).toContain(needle);
    }

    const rows = credits.split('\n').filter((line) => line.trim().startsWith('|'));
    const uncredited = planetFiles().filter((name) => !rows.some((row) => row.includes(`\`${name}\``)));
    expect(uncredited, `${ADR}: these maps have no row in README › Credits`).toEqual([]);
  });

  it('loads every map through AssetManager and every loaded path exists', () => {
    const onDisk = planetFiles();
    const loaded = localMapFiles();
    const orphans = onDisk.filter((name) => !loaded.includes(name));
    const missing = loaded.filter((name) => !onDisk.includes(name));
    expect(orphans, `${ADR}: files no LOCAL_MAPS entry loads; delete them or load them`).toEqual([]);
    expect(missing, `${ADR}: LOCAL_MAPS paths with no file`).toEqual([]);
  });

  it('keeps each map at its set size, 2:1 with a power-of-two width, and PNG maps carry alpha', () => {
    const problems: string[] = [];
    for (const name of planetFiles()) {
      const header = readImageHeader(path.join(PLANET_DIR, name));
      if (!header) {
        problems.push(`${name}: not a readable PNG or JPEG`);
        continue;
      }
      const { width, height, pngColorType } = header;
      if (name.endsWith('.png') && pngColorType !== 4 && pngColorType !== 6) {
        problems.push(`${name}: PNG colour type ${pngColorType} has no alpha channel (want 4 or 6)`);
      }
      if (RADIAL_STRIPS.has(name)) {
        if (!(width > height * 4)) problems.push(`${name}: ${width}×${height} is not a radial strip`);
        continue;
      }
      const [wantWidth, wantHeight] = EXPECTED_SIZES[name] ?? DEFAULT_SIZE;
      if (width !== wantWidth || height !== wantHeight) {
        problems.push(`${name}: ${width}×${height}, want ${wantWidth}×${wantHeight}`);
      }
      if (width !== height * 2 || !isPowerOfTwo(width)) {
        problems.push(`${name}: ${width}×${height} is not 2:1 with a power-of-two width`);
      }
    }
    expect(problems, `${ADR}: planet map format`).toEqual([]);
  });

  it('keeps each map byte for byte as it was converted and credited', () => {
    const changed = planetFiles().filter((name) => {
      const digest = crypto.createHash('sha256').update(fs.readFileSync(path.join(PLANET_DIR, name))).digest('hex');
      return digest !== MAP_SHA256[name];
    });
    expect(changed, `${ADR}: replaced maps need their README › Credits row and MAP_SHA256 entry updated`).toEqual([]);
  });
});
