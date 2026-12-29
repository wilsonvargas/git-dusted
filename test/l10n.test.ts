import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { test } from 'node:test';

const read = (file: string) => fs.readFileSync(file, 'utf8');
const keys = (file: string) => Object.keys(JSON.parse(read(file))).sort();
const unique = (text: string, pattern: RegExp) => [...new Set([...text.matchAll(pattern)].map((m) => m[1]))].sort();

test('todos los textos del código tienen traducción, sin sobrantes', () => {
  assert.deepEqual(keys('l10n/bundle.l10n.es.json'), unique(read('src/extension.ts'), /l10n\.t\('([^']+)'/g));
});

test('todos los textos del manifiesto existen en inglés y español', () => {
  const used = unique(read('package.json'), /"%([^%"]+)%"/g);
  assert.deepEqual(keys('package.nls.json'), used);
  assert.deepEqual(keys('package.nls.es.json'), used);
});
