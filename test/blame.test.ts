import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, before, test } from 'node:test';
import { ageInDays, blame, blockMarks, dustLevel } from '../src/blame';

const NOW = Date.parse('2026-12-29T12:00:00Z');
const LIMITS = [180, 365, 730, 1095];
let dir: string;
let file: string;

function commit(contents: string, date: string, message: string): void {
  fs.writeFileSync(file, contents);
  const env = { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date };
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, env, stdio: 'pipe' });
  git('add', '.');
  git('-c', 'user.name=Ana Pérez', '-c', 'user.email=ana@example.com', '-c', 'commit.gpgsign=false', 'commit', '-m', message);
}

before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'polvo-'));
  file = path.join(dir, 'año nuevo.cs');
  execFileSync('git', ['init', '-q'], { cwd: dir });
  commit('\uFEFFuno\r\ndos\r\ntres\r\n', '2020-01-01T00:00:00Z', 'Inicio');
  commit('\uFEFFuno\r\nDOS\r\n  tres\r\n', '2026-01-01T00:00:00Z', 'Cambia dos');
});
after(() => fs.rmSync(dir, { recursive: true, force: true }));

const levels = async (contents?: string) =>
  (await blame(file, contents)).map((l) => dustLevel(ageInDays(l, NOW), LIMITS));

test('mide cada línea e ignora cambios de solo espacios', async () => {
  assert.deepEqual(await levels(), [4, 1, 4]);
  const [first] = await blame(file);
  assert.equal(first.author, 'Ana Pérez');
  assert.equal(first.summary, 'Inicio');
});

test('las líneas editadas sin guardar quedan limpias', async () => {
  assert.deepEqual(await levels('\uFEFFuno\r\nDOS\r\nnueva\r\n  tres\r\n'), [4, 1, 0, 4]);
});

test('los umbrales son inclusivos', () => {
  assert.deepEqual([0, 179, 180, 730, 9999].map((d) => dustLevel(d, LIMITS)), [0, 0, 1, 3, 4]);
});

test('agrupa en bloques las líneas seguidas del mismo nivel', () => {
  const _ = undefined;
  assert.deepEqual(blockMarks([_, 4, 4, _, 4, _, 1, 0, _, 1, _]), {
    starts: [{ line: 1, level: 4 }, { line: 6, level: 1 }, { line: 9, level: 1 }],
    rest: [2, 3, 4],
  });
});

test('falla si el archivo no está en git', async () => {
  const other = path.join(dir, 'suelto.txt');
  fs.writeFileSync(other, 'hola\n');
  await assert.rejects(blame(other));
});
