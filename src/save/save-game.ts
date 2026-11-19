import * as v from 'valibot';
import { canonicalJson, cyrb53 } from './checksum';

/** Versión actual del formato del guardado. Subirla exige agregar su migración. */
export const SAVE_VERSION = 3;
export const SAVE_KEY = 'tdn.save';
/** Sal fija de la suma de verificación (disuasión, no secreto: está en el bundle). */
const CHECKSUM_SALT = 'turno-de-noche';

export const DifficultySchema = v.picklist(['aprendiz', 'operador', 'turno-real']);
export type Difficulty = v.InferOutput<typeof DifficultySchema>;

/** El turno de práctica (shift-NN) o un capítulo de la campaña (chapter-N). */
export const ShiftIdSchema = v.pipe(v.string(), v.regex(/^(shift-\d{2}|chapter-[0-8])$/));
/** Primer turno de la campaña: donde empieza quien juega por primera vez. */
export const FIRST_SHIFT = 'chapter-0';

const ShiftProgressSchema = v.object({
  attempts: v.pipe(v.number(), v.integer(), v.minValue(0)),
  bestScore: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100)),
  completedMissions: v.array(v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/))),
  survived: v.boolean(),
});

/** Lo único que el juego guarda en el dispositivo: progreso y ajustes, nada personal. */
export const SaveDataSchema = v.object({
  saveVersion: v.literal(SAVE_VERSION),
  settings: v.object({
    scares: v.boolean(),
    reduceMotion: v.boolean(),
    sound: v.boolean(),
    /** Voz que lee diálogos e instrucciones (versión 2 del guardado). */
    voice: v.boolean(),
    difficulty: DifficultySchema,
    /** Turno elegido en el menú (versión 3 del guardado). */
    shift: ShiftIdSchema,
  }),
  shifts: v.record(ShiftIdSchema, ShiftProgressSchema),
  /** Pistas del misterio anotadas en el expediente (ids de data/story/chapters.json). */
  dossier: v.array(v.pipe(v.string(), v.regex(/^[a-z0-9_-]+$/))),
});

export type SaveData = v.InferOutput<typeof SaveDataSchema>;
export type ShiftProgress = v.InferOutput<typeof ShiftProgressSchema>;

export function defaultSave(): SaveData {
  return {
    saveVersion: SAVE_VERSION,
    settings: {
      scares: true,
      reduceMotion: false,
      sound: true,
      voice: true,
      difficulty: 'operador',
      shift: FIRST_SHIFT,
    },
    shifts: {},
    dossier: [],
  };
}

/** Almacenamiento clave-valor mínimo (localStorage o un sustituto en memoria). */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Transforma los datos de la versión N a la N+1. Funciones puras, cada una con su prueba. */
export type Migration = (data: Record<string, unknown>) => Record<string, unknown>;
export const MIGRATIONS: Readonly<Record<number, Migration>> = {
  // 1 → 2: llega la voz narrada; quien ya jugaba la recibe activada y conserva lo demás.
  1: (data) => ({
    ...data,
    saveVersion: 2,
    settings: { ...(data['settings'] as Record<string, unknown>), voice: true },
  }),
  // 2 → 3: llega la campaña por capítulos; se empieza por el primero sin perder el progreso.
  2: (data) => ({
    ...data,
    saveVersion: 3,
    settings: { ...(data['settings'] as Record<string, unknown>), shift: FIRST_SHIFT },
  }),
};

export type LoadStatus = 'new' | 'ok' | 'migrated' | 'corrupt' | 'tampered';

export interface LoadResult {
  readonly data: SaveData;
  readonly status: LoadStatus;
}

function checksumOf(data: unknown): string {
  return cyrb53(`${CHECKSUM_SALT}|${canonicalJson(data)}`);
}

function readRaw(storage: KeyValueStorage): string | null {
  try {
    return storage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
}

/**
 * Carga el guardado: verifica la suma, aplica migraciones en orden y valida el esquema.
 * Si algo no cuadra se empieza de cero (T-08): el juego nunca se rompe por un guardado alterado.
 */
export function loadSave(storage: KeyValueStorage, migrations = MIGRATIONS): LoadResult {
  const raw = readRaw(storage);
  if (raw === null) return { data: defaultSave(), status: 'new' };
  let envelope: unknown;
  try {
    envelope = JSON.parse(raw);
  } catch {
    return { data: defaultSave(), status: 'corrupt' };
  }
  if (envelope === null || typeof envelope !== 'object') {
    return { data: defaultSave(), status: 'corrupt' };
  }
  const { data, checksum } = envelope as { data?: unknown; checksum?: unknown };
  if (data === null || typeof data !== 'object') return { data: defaultSave(), status: 'corrupt' };
  if (checksum !== checksumOf(data)) return { data: defaultSave(), status: 'tampered' };

  let current = data as Record<string, unknown>;
  let version = typeof current['saveVersion'] === 'number' ? current['saveVersion'] : 0;
  const migrated = version < SAVE_VERSION;
  while (version < SAVE_VERSION) {
    const migrate = migrations[version];
    if (!migrate) return { data: defaultSave(), status: 'corrupt' };
    current = migrate(current);
    version += 1;
  }
  const parsed = v.safeParse(SaveDataSchema, current);
  if (!parsed.success) return { data: defaultSave(), status: 'corrupt' };
  return { data: parsed.output, status: migrated ? 'migrated' : 'ok' };
}

export function writeSave(storage: KeyValueStorage, data: SaveData): boolean {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify({ data, checksum: checksumOf(data) }));
    return true;
  } catch {
    return false;
  }
}

/** localStorage si está disponible (puede fallar en modo privado); si no, memoria. */
export function browserStorage(): KeyValueStorage {
  try {
    const probe = '__tdn_probe__';
    window.localStorage.setItem(probe, probe);
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    const memory = new Map<string, string>();
    return {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => {
        memory.set(key, value);
      },
    };
  }
}
