import { mulberry32 } from './seed';

/**
 * Ejercicios de los capítulos: el operador lee datos (consumo por circuito, una tabla MAC, el
 * registro de cambios…) y decide. Cada ejercicio vive en la hoja de turno (datos), se resuelve
 * en su lugar y deja un hecho `exercise.<id>` que las misiones comprueban. Puro y determinista.
 */

/** Dónde se resuelve: sentado en el escritorio (monitor) o de pie en una sala. */
export type ExercisePlace = 'desk' | 'cold-aisle' | 'electrical-room' | 'reception';

export interface ExerciseTable {
  readonly caption: string;
  readonly columns: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

export interface ExerciseOption {
  readonly id: string;
  readonly label: string;
}

export interface ExerciseDef {
  readonly id: string;
  readonly place: ExercisePlace;
  readonly title: string;
  readonly prompt: string;
  readonly tables: readonly ExerciseTable[];
  readonly options: readonly ExerciseOption[];
  /** Id de la opción correcta. */
  readonly answer: string;
  /** Error que se anota si se elige otra opción (su explicación está en la misión). */
  readonly mistake: string;
  /** Qué se confirma al resolverlo. */
  readonly done: string;
}

export function isCorrect(exercise: ExerciseDef, optionId: string): boolean {
  return exercise.answer === optionId;
}

/** Hecho que deja un ejercicio resuelto ("exercise.pdu-anomaly"). */
export function exerciseFact(id: string): `exercise.${string}` {
  return `exercise.${id}`;
}

/**
 * Las opciones en un orden que depende de la semilla y del ejercicio: la respuesta no queda
 * siempre en el mismo lugar y la misma partida se ve igual al repetirla (T-01).
 */
export function shuffledOptions(exercise: ExerciseDef, seed: number): ExerciseOption[] {
  let hash = seed >>> 0;
  for (const char of exercise.id) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0;
  const rng = mulberry32(hash);
  const options = [...exercise.options];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = options[i];
    const b = options[j];
    if (a && b) {
      options[i] = b;
      options[j] = a;
    }
  }
  return options;
}
