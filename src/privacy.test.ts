import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..');
const FORBIDDEN = [
  ['stackmochris', 'workout'].join('-'),
  ['1krFg3QzANKcy9p2dfA', 'HtVmnkefrFEUbbiF1O5p_I-w'].join('-'),
  ['firebase', 'app'].join('/'),
  ['firebase', 'auth'].join('/'),
  ['firebase', 'firestore'].join('/'),
  ['firebaseapp', 'com'].join('.'),
  ['firestore', 'googleapis', 'com'].join('.'),
  ['sheets', 'googleapis', 'com'].join('.'),
  ['script', 'google', 'com'].join('.'),
  ['DEFAULT', 'SPREADSHEET', 'ID'].join('_'),
];

const SKIP_DIRS = new Set(['node_modules', 'dist', '.git']);
const SCAN_EXT = /\.(ts|tsx|js|json|md|html|yml|css)$/;

function walk(dir: string, files: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, files);
    else if (SCAN_EXT.test(name) && name !== 'package-lock.json') files.push(path);
  }
  return files;
}

describe('public build privacy', () => {
  it('source tree has no personal backend, sheet id, or cloud export wiring', () => {
    const hits: string[] = [];
    for (const file of walk(ROOT)) {
      const text = readFileSync(file, 'utf8');
      for (const needle of FORBIDDEN) {
        if (text.includes(needle)) hits.push(`${file}: ${needle}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('does not depend on the Firebase SDK', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    expect(pkg.dependencies?.firebase).toBeUndefined();
    expect(pkg.devDependencies?.firebase).toBeUndefined();
  });
});
