import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { doneKnot, missionKnot, stepKnot } from '../../src/app/campaign';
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

interface Question {
  readonly label: string;
  readonly options: number;
  /** Posiciones de las opciones que no vuelven a la pregunta: las respuestas correctas. */
  readonly correct: readonly number[];
}

/** Preguntas de los personajes: una reunión "- (pregunta_x)" seguida de sus opciones "* [...]". */
function questionsIn(source: string): Question[] {
  const lines = source.split('\n');
  return lines.flatMap((line, start) => {
    const label = /^-\s*\((pregunta_\w+)\)\s*$/.exec(line)?.[1];
    if (!label) return [];
    const blocks: string[][] = [];
    for (const current of lines.slice(start + 1)) {
      if (/^(-|===)/.test(current)) break;
      if (current.startsWith('* [')) blocks.push([]);
      blocks.at(-1)?.push(current);
    }
    const correct = blocks.flatMap((block, index) =>
      block.some((text) => text.trim() === `-> ${label}`) ? [] : [index],
    );
    return [{ label, options: blocks.length, correct }];
  });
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

  it('están los nueve capítulos del plan, del 0 al 8', () => {
    expect(chapters.map((chapter) => chapter.number)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('ninguna pista se repite entre capítulos', () => {
    const clues = chapters.flatMap((chapter) => chapter.clues.map((clue) => clue.id));
    expect(new Set(clues).size).toBe(clues.length);
  });

  it('el tablero del capítulo 8 usa cada pista de los capítulos anteriores', () => {
    const report = scripts.find((script) => script.chapter.number === 8);
    expect(report).toBeDefined();
    const board = walkOf('chapter-8', report?.compiled.json ?? '', 'evidence_board');
    const used = new Set(
      board.paths
        .flat()
        .flatMap((line) => (line.tags['evidencia'] ? [line.tags['evidencia']] : [])),
    );
    const earlier = chapters
      .filter((chapter) => chapter.number < 8)
      .flatMap((c) => c.clues.map((clue) => clue.id));
    expect([...used].sort()).toEqual([...earlier].sort());
  });

  it('la respuesta correcta no va siempre en el mismo lugar', () => {
    const questions = scripts.flatMap((script) => questionsIn(script.source));
    const first = questions.filter((question) => question.correct[0] === 0).length;
    const last = questions.filter((question) => question.correct[0] === question.options - 1);
    expect(first / questions.length).toBeLessThanOrEqual(2 / 3);
    expect(last.length / questions.length).toBeLessThanOrEqual(2 / 3);
  });
});

describe.each(scripts)('capítulo $chapter.number · $chapter.title (T-05)', (script) => {
  const { chapter, source, compiled } = script;
  const entries = ['handover', ...chapter.missions, ...chapter.events, 'closing'];
  const clueIds = chapter.clues.map((clue) => clue.id);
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
      .flatMap((other) => other.clues.map((clue) => clue.id));
    for (const line of allLines()) {
      for (const [key, value] of Object.entries(line.tags)) {
        if (key === 'pista') expect(clueIds, value).toContain(value);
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
    const start = walkOf(chapter.id, compiled.json, 'handover');
    expect(start.choices.length).toBeGreaterThan(0);
    for (const path of start.paths) {
      expect(path[0]?.speaker).toBe('ROSA');
      expect(path.some((line) => line.tags['entrega'] === 'leida')).toBe(true);
    }
  });

  it('cada pregunta tiene una sola respuesta correcta y al menos una equivocada que vuelve a ella', () => {
    const questions = questionsIn(source);
    expect(questions.length).toBeGreaterThan(0);
    for (const question of questions) {
      expect(question.correct, question.label).toHaveLength(1);
      expect(question.options, question.label).toBeGreaterThanOrEqual(2);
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
    expect([...found].sort()).toEqual([...clueIds].sort());
  });
});

/** Capítulos que ya tienen su hoja de turno: se juegan, así que guion y datos deben coincidir. */
const playable = scripts.filter((script) =>
  existsSync(
    fileURLToPath(new URL(`../../data/shifts/${script.chapter.id}.json`, import.meta.url)),
  ),
);

describe.each(playable)('capítulo jugable .number: guion y hoja de turno coinciden', (script) => {
  const { chapter } = script;
  const shift = readJson(`data/shifts/${chapter.id}.json`) as {
    missions: { id: string; steps: { id: string }[] }[];
  };

  it('empieza con la entrega y cada misión tiene su nudo, y viceversa', () => {
    expect(shift.missions[0]?.id).toBe('handover');
    const knots = shift.missions.slice(1).map((mission) => missionKnot(mission.id));
    expect([...knots].sort()).toEqual([...chapter.missions].sort());
  });

  it('cada nudo de evento corresponde a un paso o a una misión de la hoja de turno', () => {
    const possible = new Set(
      shift.missions.flatMap((mission) => [
        doneKnot(mission.id),
        ...mission.steps.map((step) => stepKnot(mission.id, step.id)),
      ]),
    );
    for (const event of chapter.events) expect([...possible], event).toContain(event);
  });
});
