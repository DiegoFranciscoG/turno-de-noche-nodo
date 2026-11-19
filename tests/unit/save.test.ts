import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { canonicalJson, cyrb53 } from '../../src/save/checksum';
import {
  defaultSave,
  loadSave,
  MIGRATIONS,
  SAVE_KEY,
  writeSave,
  type KeyValueStorage,
  type Migration,
  type SaveData,
} from '../../src/save/save-game';

function memoryStorage(): KeyValueStorage & { raw: Map<string, string> } {
  const raw = new Map<string, string>();
  return {
    raw,
    getItem: (key) => raw.get(key) ?? null,
    setItem: (key, value) => {
      raw.set(key, value);
    },
  };
}

const sample: SaveData = {
  ...defaultSave(),
  settings: {
    scares: false,
    reduceMotion: true,
    sound: true,
    voice: false,
    difficulty: 'aprendiz',
    shift: 'chapter-1',
  },
  shifts: {
    'chapter-0': {
      attempts: 1,
      bestScore: 100,
      completedMissions: ['handover', 'zones-map'],
      survived: true,
    },
    'shift-01': {
      attempts: 3,
      bestScore: 82,
      completedMissions: ['handover', 'ups-outage'],
      survived: true,
    },
  },
  dossier: ['visitas_de_madrugada', 'c7_calienta_vacio'],
};

describe('suma de verificación', () => {
  it('el JSON canónico no depende del orden de las claves', () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 3, c: 4 }] })).toBe(
      canonicalJson({ a: [2, { c: 4, d: 3 }], b: 1 }),
    );
  });

  it('cyrb53 es estable y cambia con un solo carácter', () => {
    expect(cyrb53('turno')).toBe(cyrb53('turno'));
    expect(cyrb53('turno')).not.toBe(cyrb53('turnO'));
    expect(cyrb53('turno')).toMatch(/^[0-9a-f]{14}$/);
  });
});

describe('guardado del progreso (T-08)', () => {
  it('sin guardado previo empieza con valores por defecto', () => {
    expect(loadSave(memoryStorage())).toEqual({ data: defaultSave(), status: 'new' });
  });

  it('guarda y vuelve a cargar exactamente lo mismo', () => {
    const storage = memoryStorage();
    expect(writeSave(storage, sample)).toBe(true);
    expect(loadSave(storage)).toEqual({ data: sample, status: 'ok' });
  });

  it('detecta un guardado editado a mano y reinicia sin romper el juego', () => {
    const storage = memoryStorage();
    writeSave(storage, sample);
    const envelope = JSON.parse(storage.raw.get(SAVE_KEY) ?? '{}');
    envelope.data.shifts['shift-01'].bestScore = 100;
    storage.raw.set(SAVE_KEY, JSON.stringify(envelope));
    expect(loadSave(storage)).toEqual({ data: defaultSave(), status: 'tampered' });
  });

  it('un texto que no es JSON se trata como guardado dañado', () => {
    const storage = memoryStorage();
    storage.raw.set(SAVE_KEY, '{no es json');
    expect(loadSave(storage).status).toBe('corrupt');
  });

  it('rechaza datos con suma válida pero fuera del esquema', () => {
    const storage = memoryStorage();
    const forged = { ...sample, settings: { ...sample.settings, difficulty: 'dios' } };
    writeSave(storage, forged as unknown as SaveData);
    expect(loadSave(storage).status).toBe('corrupt');
  });

  it('aplica las migraciones en orden desde versiones antiguas', () => {
    const storage = memoryStorage();
    const legacy = { saveVersion: 0, settings: sample.settings, shifts: {} };
    const migrations: Record<number, Migration> = {
      ...MIGRATIONS,
      0: (data) => ({ ...data, saveVersion: 1, dossier: [] }),
    };
    writeSave(storage, legacy as unknown as SaveData);
    const result = loadSave(storage, migrations);
    expect(result.status).toBe('migrated');
    expect(result.data.dossier).toEqual([]);
    expect(loadSave(storage).status).toBe('corrupt');
  });

  it('la versión 1 pasa a la 2 con la voz narrada activada y sin perder el progreso', () => {
    const storage = memoryStorage();
    const { scares, reduceMotion, sound, difficulty } = sample.settings;
    const oldSettings = { scares, reduceMotion, sound, difficulty };
    const v1 = { ...sample, saveVersion: 1, settings: oldSettings };
    writeSave(storage, v1 as unknown as SaveData);
    const result = loadSave(storage);
    expect(result.status).toBe('migrated');
    expect(result.data.settings).toEqual({ ...oldSettings, voice: true, shift: 'chapter-0' });
    expect(result.data.shifts).toEqual(sample.shifts);
  });

  it('la versión 2 pasa a la 3: la campaña empieza en el capítulo 0 sin perder el progreso', () => {
    const storage = memoryStorage();
    const { scares, reduceMotion, sound, voice, difficulty } = sample.settings;
    const v2Settings = { scares, reduceMotion, sound, voice, difficulty };
    const practice = { 'shift-01': sample.shifts['shift-01'] };
    const v2 = { ...sample, saveVersion: 2, settings: v2Settings, shifts: practice };
    writeSave(storage, v2 as unknown as SaveData);
    const result = loadSave(storage);
    expect(result.status).toBe('migrated');
    expect(result.data.settings).toEqual({ ...v2Settings, shift: 'chapter-0' });
    expect(result.data.shifts).toEqual(practice);
    expect(result.data.dossier).toEqual(sample.dossier);
  });

  it('si el almacenamiento falla (modo privado) el juego sigue con valores por defecto', () => {
    const broken: KeyValueStorage = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
    };
    expect(loadSave(broken).status).toBe('new');
    expect(writeSave(broken, sample)).toBe(false);
  });

  it('todo guardado válido sobrevive a guardar y cargar', () => {
    const arbitrary = fc.record({
      scares: fc.boolean(),
      reduceMotion: fc.boolean(),
      sound: fc.boolean(),
      voice: fc.boolean(),
      difficulty: fc.constantFrom('aprendiz' as const, 'operador' as const, 'turno-real' as const),
      shift: fc.constantFrom('chapter-0', 'chapter-8', 'shift-01'),
      attempts: fc.nat(1000),
      bestScore: fc.integer({ min: 0, max: 100 }),
      survived: fc.boolean(),
    });
    fc.assert(
      fc.property(arbitrary, (value) => {
        const storage = memoryStorage();
        const data: SaveData = {
          ...defaultSave(),
          settings: {
            scares: value.scares,
            reduceMotion: value.reduceMotion,
            sound: value.sound,
            voice: value.voice,
            difficulty: value.difficulty,
            shift: value.shift,
          },
          shifts: {
            'shift-01': {
              attempts: value.attempts,
              bestScore: value.bestScore,
              completedMissions: [],
              survived: value.survived,
            },
          },
        };
        writeSave(storage, data);
        const loaded = loadSave(storage);
        return loaded.status === 'ok' && canonicalJson(loaded.data) === canonicalJson(data);
      }),
      { numRuns: 100 },
    );
  });
});
