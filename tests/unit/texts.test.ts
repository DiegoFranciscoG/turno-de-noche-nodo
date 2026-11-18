import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { NightTextsSchema } from '../../src/data/schemas';
import { readJson } from './fixtures';

describe('textos de la interfaz', () => {
  it('el archivo de textos cumple su esquema (si no, el juego no arranca)', () => {
    const result = v.safeParse(NightTextsSchema, readJson('data/ui/night-texts.es.json'));
    expect(result.issues?.map((issue) => issue.message) ?? []).toEqual([]);
  });

  it('ningún texto usa íconos ni símbolos gráficos', () => {
    const data = readJson('data/ui/night-texts.es.json') as { texts: Record<string, string> };
    const symbols = /[←-⇿⌀-⏿─-➿\u{1F300}-\u{1FAFF}]/u;
    const offending = Object.entries(data.texts).filter(([, text]) => symbols.test(text));
    expect(offending).toEqual([]);
  });
});
