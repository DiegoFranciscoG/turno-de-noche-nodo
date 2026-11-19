import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { ChaptersSchema, StoryTagsSchema } from '../../src/data/story-schemas';
import { InkRunner, type StoryLine } from '../../src/story/ink-runner';
import { compileInk } from '../../vite-plugins/ink';
import { readJson } from './fixtures';

const { chapters } = v.parse(ChaptersSchema, readJson('data/story/chapters.json'));
const catalog = v.parse(StoryTagsSchema, readJson('data/story/tags.json')).values;
const characters = (readJson('data/ui/characters.json') as { characters: Record<string, unknown> })
  .characters;

/** Límites de lectura en el celular (docs/guion.md, sección 5). */
const MAX_LINE = 280;
const MAX_CHOICE = 60;
/** Topes del recorrido: un guion que los pase tiene un ciclo sin salida. */
const MAX_DEPTH = 20;
const MAX_PATHS = 5000;
const CATALOG_TAGS = ['fondo', 'musica', 'voz', 'mecanica', 'entrega'] as const;
const CLUE_TAGS = ['pista', 'evidencia'];

interface Walk {
  /** Líneas de cada camino completo, en orden. */
  readonly paths: readonly (readonly StoryLine[])[];
  readonly choices: readonly string[];
}

/** Prueba todas las opciones desde un nudo; cada camino tiene que terminar sin errores. */
function walk(json: string, knot: string): Walk {
  const paths: StoryLine[][] = [];
  const choices: string[] = [];
  const visit = (steps: readonly number[]): void => {
    expect(paths.length, `${knot}: demasiados caminos`).toBeLessThan(MAX_PATHS);
    const runner = new InkRunner(json);
    runner.goTo(knot);
    const lines = runner.continueToChoice();
    for (const step of steps) {
      runner.choose(step);
      lines.push(...runner.continueToChoice());
    }
    expect(runner.errors, knot).toEqual([]);
    if (runner.choices.length === 0) {
      expect(runner.ended, `${knot}: callejón sin salida`).toBe(true);
      paths.push(lines);
      return;
    }
    expect(steps.length, `${knot}: camino sin final`).toBeLessThan(MAX_DEPTH);
    for (const choice of runner.choices) {
      choices.push(choice.text);
      visit([...steps, choice.index]);
    }
  };
  visit([]);
  return { paths, choices };
}

/** Nudos declarados con "=== nombre ===". */
function knotsIn(source: string): string[] {
  return [...source.matchAll(/^\s*===\s*([a-z_][a-z0-9_]*)\s*===\s*$/gm)].map(
    (match) => match[1] ?? '',
  );
}

/** Destinos de los desvíos "-> destino" (sin comentarios; un "nudo.costura" cuenta como el nudo). */
function divertTargets(source: string): Set<string> {
  const code = source.replace(/\/\/.*$/gm, '');
  return new Set(
    [...code.matchAll(/->\s*([A-Za-z_][\w.]*)/g)].map(
      (match) => (match[1] ?? '').split('.')[0] ?? '',
    ),
  );
}

const scripts = chapters.map((chapter) => {
  const url = new URL(`../../${chapter.script}`, import.meta.url);
  const source = readFileSync(url, 'utf8');
  return { chapter, source, compiled: compileInk(source, fileURLToPath(url)) };
});

const walks = new Map<string, Walk>();
function walkOf(chapterId: string, json: string, knot: string): Walk {
  const key = `${chapterId}/${knot}`;
  const cached = walks.get(key);
  if (cached) return cached;
  const result = walk(json, knot);
  walks.set(key, result);
  return result;
}

describe('campaña (T-05)', () => {
  it('los capítulos van en orden desde el 0, cada uno con su archivo', () => {
    expect(chapters.map((chapter) => chapter.number)).toEqual(chapters.map((_, index) => index));
    for (const chapter of chapters) {
      expect(chapter.id).toBe(`chapter-${chapter.number}`);
      expect(chapter.script).toBe(`story/chapters/chapter-${chapter.number}.ink`);
    }
  });

  it('ninguna pista se repite entre capítulos', () => {
    const clues = chapters.flatMap((chapter) => chapter.clues);
    expect(new Set(clues).size).toBe(clues.length);
  });
});

describe.each(scripts)('capítulo $chapter.number · $chapter.title (T-05)', (script) => {
  const { chapter, source, compiled } = script;
  const entries = ['start', ...chapter.missions, 'closing'];
  const walkAll = (): Walk[] => entries.map((knot) => walkOf(chapter.id, compiled.json, knot));
  const allLines = (): StoryLine[] => walkAll().flatMap((result) => result.paths.flat());

  it('compila sin errores ni advertencias', () => {
    expect(compiled.warnings).toEqual([]);
  });

  it('no tiene nudos inalcanzables: cada nudo es una entrada o el destino de un desvío', () => {
    const knots = knotsIn(source);
    for (const entry of entries) expect(knots, `falta el nudo ${entry}`).toContain(entry);
    const targets = divertTargets(source);
    expect(knots.filter((knot) => !entries.includes(knot) && !targets.has(knot))).toEqual([]);
  });

  it('todos los caminos terminan, probando cada opción (sin callejones sin salida)', () => {
    for (const result of walkAll()) expect(result.paths.length).toBeGreaterThan(0);
  });

  it('solo hablan personajes declarados y cada texto cabe en la pantalla del celular', () => {
    for (const line of allLines()) {
      if (line.speaker) expect(characters, line.speaker).toHaveProperty(line.speaker);
      expect(line.text.length, line.text).toBeLessThanOrEqual(MAX_LINE);
    }
    for (const choice of walkAll().flatMap((result) => result.choices)) {
      expect(choice.length, choice).toBeLessThanOrEqual(MAX_CHOICE);
    }
  });

  it('cada etiqueta es conocida y su valor está en el catálogo', () => {
    const earlierClues = chapters
      .filter((other) => other.number < chapter.number)
      .flatMap((other) => other.clues);
    for (const line of allLines()) {
      for (const [key, value] of Object.entries(line.tags)) {
        if (key === 'pista') expect(chapter.clues, value).toContain(value);
        else if (key === 'evidencia') expect(earlierClues, value).toContain(value);
        else {
          expect([...CATALOG_TAGS, ...CLUE_TAGS], key).toContain(key);
          expect(catalog[key as (typeof CATALOG_TAGS)[number]], `${key}: ${value}`).toContain(
            value,
          );
        }
      }
    }
  });

  it('la entrega la abre Rosa con una pregunta y siempre queda marcada como leída', () => {
    const start = walkOf(chapter.id, compiled.json, 'start');
    expect(start.choices.length).toBeGreaterThan(0);
    for (const path of start.paths) {
      expect(path[0]?.speaker).toBe('ROSA');
      expect(path.some((line) => line.tags['entrega'] === 'leida')).toBe(true);
    }
  });

  it('cada misión empieza con su lugar y su mecánica', () => {
    for (const mission of chapter.missions) {
      const first = walkOf(chapter.id, compiled.json, mission).paths[0]?.[0];
      expect(first?.tags, mission).toHaveProperty('fondo');
      expect(first?.tags, mission).toHaveProperty('mecanica');
    }
  });

  it('cada pista del capítulo aparece en el guion', () => {
    const found = new Set(
      allLines()
        .map((line) => line.tags['pista'])
        .filter((clue): clue is string => clue !== undefined),
    );
    expect([...found].sort()).toEqual([...chapter.clues].sort());
  });
});
