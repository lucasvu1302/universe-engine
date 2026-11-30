import fs from 'node:fs';
import path from 'node:path';

export const SRC_ROOT = path.resolve(__dirname, '../..');
export const REPO_ROOT = path.resolve(SRC_ROOT, '..');

function normalizeRel(relPath: string): string {
  return relPath.replace(/\\/g, '/').replace(/^\/+/, '');
}

export function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(SRC_ROOT, normalizeRel(relPath)), 'utf8');
}

export function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, normalizeRel(relPath)), 'utf8');
}

export function existsInSrc(relPath: string): boolean {
  return fs.existsSync(path.join(SRC_ROOT, normalizeRel(relPath)));
}

export function existsInRepo(relPath: string): boolean {
  return fs.existsSync(path.join(REPO_ROOT, normalizeRel(relPath)));
}
