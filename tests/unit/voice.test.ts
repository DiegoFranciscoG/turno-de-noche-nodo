import { existsSync, readdirSync, readFileSync } from 'node:fs';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { VoiceLinesSchema } from '../../src/data/schemas';
import { readJson } from './fixtures';

const manifest = v.parse(VoiceLinesSchema, readJson('data/audio/voice-lines.json'));
const texts = (readJson('data/ui/night-texts.es.json') as { texts: Record<string, string> }).texts;
const chapters = (
  readJson('data/story/chapters.json') as { chapters: { id: string; script: string }[] }
).chapters;

/** Lo que el juego dice en voz alta: el turno de práctica y cada capítulo con hoja de turno. */
const playable = [
  { script: 'story/shift-01.ink', shift: 'data/shifts/shift-01.json' },
  ...chapters
    .filter((chapter) =>
      existsSync(new URL(`../../data/shifts/${chapter.id}.json`, import.meta.url)),
    )
    .map((chapter) => ({ script: chapter.script, shift: `data/shifts/${chapter.id}.json` })),
];

/** Cada línea "PERSONAJE: texto" de un guion, como la dice el juego. */
function scriptLines(script: string): string[] {
  const ink = readFileSync(new URL(`../../${script}`, import.meta.url), 'utf8');
  return ink
    .split('\n')
    .map((raw) => /^\s*([A-ZÁÉÍÓÚÑ]+):\s*(.+)$/.exec(raw))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => `${match[1]}|${(match[2] ?? '').trim().replaceAll('{limite_max}', '26,5')}`);
}

describe('voces grabadas', () => {
  it('se graban la práctica y los capítulos jugables', () => {
    expect(playable.map((entry) => entry.shift)).toEqual(
      expect.arrayContaining(['data/shifts/shift-01.json', 'data/shifts/chapter-0.json']),
    );
  });

  it('cada línea del guion tiene su grabación (si cambias el guion, vuelve a generar las voces)', () => {
    const missing = playable
      .flatMap((entry) => scriptLines(entry.script))
      .filter((key) => !(key in manifest.lines));
    expect(missing).toEqual([]);
  });

  it('las líneas con voz no dependen de la semilla: solo usan el límite térmico, que es fijo', () => {
    const variable = playable
      .flatMap((entry) => scriptLines(entry.script))
      .filter((key) => /\{\w+\}/.test(key));
    expect(variable).toEqual([]);
  });

  it('la narración de la interfaz también está grabada', () => {
    const missions = playable.flatMap(
      (entry) => (readJson(entry.shift) as { missions: { title: string }[] }).missions,
    );
    const narrated = [
      texts['opening1'],
      texts['opening2'],
      texts['opening3'],
      texts['darknessWarning'],
      [texts['briefingText1'], texts['briefingText2'], texts['briefingText3']].join(' '),
      ...missions.flatMap((mission) => [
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

  it('no quedan grabaciones viejas que ninguna línea usa (pesan en la descarga)', () => {
    const used = new Set(Object.values(manifest.lines));
    const orphans = readdirSync(new URL('../../public/voice', import.meta.url))
      .map((name) => `voice/${name}`)
      .filter((file) => !used.has(file));
    expect(orphans).toEqual([]);
  });
});
