import { Story } from 'inkjs';
import { describe, expect, it } from 'vitest';
import { compileInk, InkCompileError } from '../../vite-plugins/ink';

describe('compilador ink del build', () => {
  it('produce JSON que el runtime de inkjs ejecuta', () => {
    const { json } = compileInk('Hola.\n* [Opción A] Elegiste A.\n  -> END\n', 'prueba.ink');
    const story = new Story(json);
    expect(story.Continue()).toBe('Hola.\n');
    expect(story.currentChoices.map((choice) => choice.text)).toEqual(['Opción A']);
  });

  it('rechaza un guion que desvía a un nudo inexistente', () => {
    expect(() => compileInk('-> nudo_inexistente\n', 'roto.ink')).toThrow(InkCompileError);
  });
});
