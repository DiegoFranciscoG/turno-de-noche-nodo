import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { InkRunner, parseLine, parseTags } from '../../src/story/ink-runner';
import { compileInk } from '../../vite-plugins/ink';

const storyPath = new URL('../../story/ch01-row-c.ink', import.meta.url);
const compiled = compileInk(readFileSync(storyPath, 'utf8'), storyPath.pathname);

describe('guion del capítulo 1 (T-05)', () => {
  it('compila sin errores ni advertencias', () => {
    expect(compiled.warnings).toEqual([]);
  });

  it('abre con la jefa de turno y las etiquetas de fondo y música', () => {
    const runner = new InkRunner(compiled.json);
    const [first] = runner.continueToChoice();
    expect(first?.speaker).toBe('ROSA');
    expect(first?.tags).toMatchObject({ fondo: 'sala_fila_c_noche', musica: 'tension_baja' });
    expect(runner.choices.map((choice) => choice.text)).toEqual([
      'Tomar la cámara térmica',
      'Bajar el aire acondicionado al mínimo',
    ]);
  });

  it('enfriar toda la sala no avanza: la mentora explica y vuelve a preguntar', () => {
    const runner = new InkRunner(compiled.json);
    runner.continueToChoice();
    runner.choose(1);
    const lines = runner.continueToChoice();
    expect(lines.map((line) => line.text).join(' ')).toMatch(/Primero entiende el problema/);
    expect(runner.choices.map((choice) => choice.text)).toEqual(['Tomar la cámara térmica']);
  });

  it('medir activa la mecánica térmica y muestra el límite que calcula el juego', () => {
    const runner = new InkRunner(compiled.json);
    runner.setVariable('limite_max', '26,5');
    runner.continueToChoice();
    runner.choose(0);
    const lines = runner.continueToChoice();
    expect(lines[0]?.tags).toMatchObject({ mecanica: 'termica_fila_c' });
    expect(lines.map((line) => line.text).join(' ')).toContain('26,5 °C');
    expect(runner.ended).toBe(true);
  });

  it('al resolver, el juego salta al nudo con la pista del C7', () => {
    const runner = new InkRunner(compiled.json);
    runner.goTo('resuelto');
    const lines = runner.continueToChoice();
    expect(lines.map((line) => line.text).join(' ')).toMatch(/C7/);
    runner.choose(0);
    const after = runner.continueToChoice();
    expect(after[0]?.tags).toMatchObject({ pista: 'c7_calor_sin_inventario' });
    expect(runner.ended).toBe(true);
    expect(runner.errors).toEqual([]);
  });

  it('todos los caminos terminan sin callejones ni errores', () => {
    const walk = (start: string | null, path: number[], depth: number): void => {
      const runner = new InkRunner(compiled.json);
      if (start) runner.goTo(start);
      runner.continueToChoice();
      for (const step of path) {
        runner.choose(step);
        runner.continueToChoice();
      }
      expect(runner.errors).toEqual([]);
      if (runner.choices.length === 0) {
        expect(runner.ended).toBe(true);
        return;
      }
      expect(depth).toBeLessThan(10);
      runner.choices.forEach((choice) => walk(start, [...path, choice.index], depth + 1));
    };
    walk(null, [], 0);
    walk('resuelto', [], 0);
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
    expect(parseTags(['mecanica: termica_fila_c', 'pausa'])).toEqual({
      mecanica: 'termica_fila_c',
      pausa: '',
    });
    expect(parseTags(null)).toEqual({});
  });
});
