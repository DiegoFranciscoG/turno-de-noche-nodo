import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { InkRunner, parseLine, parseTags } from '../../src/story/ink-runner';
import { compileInk } from '../../vite-plugins/ink';
import { readJson } from './fixtures';

const storyPath = new URL('../../story/shift-01.ink', import.meta.url);
const compiled = compileInk(readFileSync(storyPath, 'utf8'), storyPath.pathname);
const shift = readJson('data/shifts/shift-01.json') as { missions: { id: string }[] };
const characters = readJson('data/ui/characters.json') as { characters: Record<string, unknown> };

/** Recorre todas las opciones desde un nudo y devuelve cada línea producida. */
function walk(start: string): { speaker: string | null; tags: Record<string, string> }[] {
  const seen: { speaker: string | null; tags: Record<string, string> }[] = [];
  const visit = (path: number[], depth: number): void => {
    const runner = new InkRunner(compiled.json);
    runner.goTo(start);
    seen.push(...runner.continueToChoice());
    for (const step of path) {
      runner.choose(step);
      seen.push(...runner.continueToChoice());
    }
    expect(runner.errors).toEqual([]);
    if (runner.choices.length === 0) {
      expect(runner.ended).toBe(true);
      return;
    }
    expect(depth).toBeLessThan(10);
    runner.choices.forEach((choice) => visit([...path, choice.index], depth + 1));
  };
  visit([], 0);
  return seen;
}

describe('guion del turno 1 (T-05)', () => {
  it('compila sin errores ni advertencias', () => {
    expect(compiled.warnings).toEqual([]);
  });

  it('cada misión del turno tiene su nudo y todos sus caminos terminan', () => {
    for (const mission of shift.missions) {
      const lines = walk(mission.id.replaceAll('-', '_'));
      expect(lines.length, mission.id).toBeGreaterThan(0);
    }
    expect(walk('dawn').length).toBeGreaterThan(0);
  });

  it('solo hablan personajes declarados', () => {
    const knots = [...shift.missions.map((m) => m.id.replaceAll('-', '_')), 'dawn'];
    for (const knot of knots) {
      for (const line of walk(knot)) {
        if (line.speaker) expect(characters.characters, line.speaker).toHaveProperty(line.speaker);
      }
    }
  });

  it('la entrega de turno marca el paso al recibir el turno, con el límite calculado', () => {
    const runner = new InkRunner(compiled.json);
    runner.setVariable('limite_max', '26,5');
    const first = runner.continueToChoice();
    expect(first[0]?.speaker).toBe('ROSA');
    expect(runner.choices.map((choice) => choice.text)).toContain('Recibo el turno');
    runner.choose(0);
    const answer = runner.continueToChoice();
    expect(answer.map((line) => line.text).join(' ')).toContain('26,5 °C');
    const receive = runner.choices.find((choice) => choice.text === 'Recibo el turno');
    expect(receive).toBeDefined();
    runner.choose(receive?.index ?? 0);
    const end = runner.continueToChoice();
    expect(end[0]?.tags).toMatchObject({ entrega: 'leida' });
    expect(runner.ended).toBe(true);
  });

  it('el corte explica por qué el ATS no transfirió', () => {
    const runner = new InkRunner(compiled.json);
    runner.goTo('utility_outage');
    const text = runner
      .continueToChoice()
      .map((line) => line.text)
      .join(' ');
    expect(text).toMatch(/MANUAL/);
    expect(text).toMatch(/AUTO/);
  });
});

describe('análisis de líneas y etiquetas', () => {
  it('separa al personaje del texto', () => {
    expect(parseLine('ROSA: Mide primero.\n')).toEqual({ speaker: 'ROSA', text: 'Mide primero.' });
    expect(parseLine('Narración sin personaje.')).toEqual({
      speaker: null,
      text: 'Narración sin personaje.',
    });
  });

  it('convierte etiquetas clave: valor', () => {
    expect(parseTags(['entrega: leida', 'pausa'])).toEqual({ entrega: 'leida', pausa: '' });
    expect(parseTags(null)).toEqual({});
  });
});
