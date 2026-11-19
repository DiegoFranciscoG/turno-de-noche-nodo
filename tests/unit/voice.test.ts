import { existsSync, readFileSync } from 'node:fs';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { VoiceLinesSchema } from '../../src/data/schemas';
import { readJson } from './fixtures';

const manifest = v.parse(VoiceLinesSchema, readJson('data/audio/voice-lines.json'));
const texts = (readJson('data/ui/night-texts.es.json') as { texts: Record<string, string> }).texts;
const shift = readJson('data/shifts/shift-01.json') as { missions: { title: string }[] };

/** Cada línea "PERSONAJE: texto" del guion, como la dice el juego. */
function scriptLines(): string[] {
  const ink = readFileSync(new URL('../../story/shift-01.ink', import.meta.url), 'utf8');
  return ink
    .split('\n')
    .map((raw) => /^\s*([A-ZÁÉÍÓÚÑ]+):\s*(.+)$/.exec(raw))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => `${match[1]}|${(match[2] ?? '').trim().replaceAll('{limite_max}', '26,5')}`);
}

describe('voces grabadas', () => {
  it('cada línea del guion tiene su grabación (si cambias el guion, vuelve a generar las voces)', () => {
    const missing = scriptLines().filter((key) => !(key in manifest.lines));
    expect(missing).toEqual([]);
  });

  it('la narración de la interfaz también está grabada', () => {
    const narrated = [
      texts['opening1'],
      texts['opening2'],
      texts['opening3'],
      texts['darknessWarning'],
      [texts['briefingText1'], texts['briefingText2'], texts['briefingText3']].join(' '),
      ...shift.missions.flatMap((mission) => [
        (texts['voiceCompleted'] ?? '').replace('{title}', mission.title),
        (texts['voiceFailed'] ?? '').replace('{title}', mission.title),
      ]),
    ];
    const missing = narrated.filter((text) => !(`NARRADOR|${text ?? ''}` in manifest.lines));
    expect(missing).toEqual([]);
  });

  it('cada archivo del manifiesto existe en public/voice', () => {
    const absent = Object.values(manifest.lines).filter(
      (file) => !existsSync(new URL(`../../public/${file}`, import.meta.url)),
    );
    expect(absent).toEqual([]);
  });
});
