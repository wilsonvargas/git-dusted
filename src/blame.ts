import { execFile } from 'node:child_process';
import * as path from 'node:path';

export interface LineInfo {
  commit: string;
  author: string;
  /** Fecha de autoría, en segundos Unix. */
  time: number;
  summary: string;
  /** La línea todavía no está en ningún commit. */
  uncommitted: boolean;
}

const SECONDS_PER_DAY = 86_400;

/** Interpreta `git blame --porcelain`. El índice del resultado es la línea (base 0). */
export function parsePorcelain(output: string): LineInfo[] {
  const commits = new Map<string, LineInfo>();
  const lines: LineInfo[] = [];
  let current: LineInfo | undefined;
  let finalLine = 0;

  for (const raw of output.split('\n')) {
    // El contenido siempre empieza con tabulador, así no se confunde con metadatos.
    if (raw.startsWith('\t')) {
      if (current) {
        lines[finalLine] = current;
      }
      continue;
    }
    const header = /^([0-9a-f]{40,64}) \d+ (\d+)/.exec(raw);
    if (header) {
      const commit = header[1];
      finalLine = Number(header[2]) - 1;
      current = commits.get(commit);
      if (!current) {
        current = { commit, author: '', time: 0, summary: '', uncommitted: /^0+$/.test(commit) };
        commits.set(commit, current);
      }
    } else if (current) {
      if (raw.startsWith('author ')) {
        current.author = raw.slice(7);
      } else if (raw.startsWith('author-time ')) {
        current.time = Number(raw.slice(12));
      } else if (raw.startsWith('summary ')) {
        current.summary = raw.slice(8);
      }
    }
  }
  return lines;
}

export function ageInDays(line: LineInfo, nowMs: number): number {
  return line.uncommitted ? 0 : Math.max(0, Math.floor((nowMs / 1000 - line.time) / SECONDS_PER_DAY));
}

/** Nivel de polvo: 0 es limpio; `thresholds.length` es el máximo. */
export function dustLevel(days: number, thresholds: readonly number[]): number {
  return thresholds.filter((t) => days >= t).length;
}

export interface BlockMarks {
  /** Primera línea de cada bloque y su nivel. */
  starts: { line: number; level: number }[];
  /** Resto de líneas de los bloques. */
  rest: number[];
}

/**
 * Agrupa líneas seguidas del mismo nivel. `undefined` es una línea vacía:
 * no corta el bloque, y solo forma parte de él si el bloque continúa después.
 */
export function blockMarks(levels: readonly (number | undefined)[]): BlockMarks {
  const marks: BlockMarks = { starts: [], rest: [] };
  let previous = 0;
  let blanks: number[] = [];
  levels.forEach((level, line) => {
    if (level === undefined) {
      blanks.push(line);
      return;
    }
    if (level > 0) {
      if (level === previous) {
        marks.rest.push(...blanks, line);
      } else {
        marks.starts.push({ line, level });
      }
    }
    previous = level;
    blanks = [];
  });
  return marks;
}

/**
 * Ejecuta git blame. Con `contents` analiza ese texto (cambios sin guardar)
 * en lugar del archivo en disco. Ignora los cambios de solo espacios.
 */
export function blame(file: string, contents?: string, signal?: AbortSignal): Promise<LineInfo[]> {
  const args = ['blame', '--porcelain', '-w'];
  if (contents !== undefined) {
    args.push('--contents', '-');
  }
  args.push('--', path.basename(file));

  return new Promise((resolve, reject) => {
    const child = execFile(
      'git',
      args,
      { cwd: path.dirname(file), maxBuffer: 256 * 1024 * 1024, windowsHide: true, signal },
      (error, stdout) => (error ? reject(error) : resolve(parsePorcelain(stdout))),
    );
    // Si git termina antes de leer la entrada, el error útil llega por el callback.
    child.stdin?.on('error', () => {});
    child.stdin?.end(contents ?? '');
  });
}
