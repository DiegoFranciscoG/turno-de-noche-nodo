import * as v from 'valibot';
import { isKnownFact, type FactName } from '../sim/facts';
import { minutesFromStart, type ShiftDef } from '../sim/shift';

const text = v.pipe(v.string(), v.minLength(1), v.maxLength(600));
const id = v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/));
const factName = v.pipe(
  v.string(),
  v.check((name) => isKnownFact(name), 'hecho desconocido: revisa src/sim/facts.ts'),
  v.transform((name) => name as FactName),
);
const factValue = v.union([v.number(), v.boolean(), v.string()]);
const clock = v.pipe(v.string(), v.regex(/^([01]\d|2[0-3]):[0-5]\d$/));
const unit = v.pipe(v.number(), v.minValue(0), v.maxValue(1));

const CheckSchema = v.union([
  v.strictObject({ fact: factName, equals: factValue }),
  v.strictObject({ fact: factName, gte: v.number() }),
  v.strictObject({ fact: factName, lte: v.number() }),
]);

const optionId = v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/));
const cell = v.pipe(v.string(), v.minLength(1), v.maxLength(160));

/** Un ejercicio: datos para leer, opciones, la respuesta y el error con su explicación. */
const ExerciseSchema = v.pipe(
  v.object({
    id,
    place: v.picklist(['desk', 'cold-aisle', 'electrical-room', 'reception']),
    title: text,
    prompt: text,
    tables: v.array(
      v.pipe(
        v.object({
          caption: text,
          columns: v.pipe(v.array(cell), v.minLength(1), v.maxLength(5)),
          rows: v.pipe(v.array(v.array(cell)), v.minLength(1), v.maxLength(12)),
        }),
        v.check(
          (table) => table.rows.every((row) => row.length === table.columns.length),
          'cada fila debe tener una celda por columna',
        ),
      ),
    ),
    options: v.pipe(
      v.array(
        v.object({ id: optionId, label: v.pipe(v.string(), v.minLength(1), v.maxLength(120)) }),
      ),
      v.minLength(2),
      v.maxLength(5),
    ),
    answer: optionId,
    mistake: id,
    done: text,
  }),
  v.check(
    (exercise) => exercise.options.some((option) => option.id === exercise.answer),
    'la respuesta debe ser una de las opciones',
  ),
  v.check(
    (exercise) => new Set(exercise.options.map((o) => o.id)).size === exercise.options.length,
    'hay opciones repetidas',
  ),
);

const MissionSchema = v.object({
  id,
  title: text,
  kind: v.picklist(['scheduled', 'incident']),
  trigger: v.optional(v.picklist(['utility-failure'])),
  startsAt: clock,
  deadline: v.union([
    v.strictObject({ minutes: v.pipe(v.number(), v.minValue(1)) }),
    v.strictObject({ fact: factName }),
  ]),
  ordered: v.boolean(),
  concept: id,
  briefing: text,
  steps: v.pipe(
    v.array(
      v.object({
        id,
        text,
        check: CheckSchema,
        target: v.optional(
          v.picklist([
            'desk',
            'cold-aisle',
            'rack-d3',
            'electrical-room',
            'switchboard',
            'ats',
            'logbook',
          ]),
        ),
      }),
    ),
    v.minLength(1),
  ),
  debrief: text,
  hints: v.tuple([text, text, text]),
  expire: v.object({ consequence: text, dreadPenalty: unit }),
  feedback: v.record(id, text),
});

/** Turno laboral: hoja de turno con misiones validadas contra los hechos conocidos. */
export const ShiftSchema = v.pipe(
  v.object({
    schemaVersion: v.literal(1),
    /** El turno de práctica (shift-NN) o un capítulo de la campaña (chapter-N). */
    id: v.pipe(v.string(), v.regex(/^(shift-\d{2}|chapter-[0-8])$/)),
    title: text,
    nightId: v.pipe(v.string(), v.regex(/^night-\d{2}$/)),
    startHour: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(23)),
    hours: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(12)),
    realSecondsPerGameMinute: v.pipe(v.number(), v.minValue(0.1)),
    idleTimeScale: v.optional(v.pipe(v.number(), v.minValue(1), v.maxValue(20))),
    hintDelayMinutes: v.pipe(v.number(), v.minValue(1)),
    dread: v.object({
      riseStart: unit,
      smoothingPerMinute: v.pipe(v.number(), v.minValue(0.01)),
      penaltyDecayPerMinute: v.pipe(v.number(), v.minValue(0)),
      blackoutBonus: unit,
      urgencyWeight: v.optional(unit),
    }),
    missions: v.pipe(v.array(MissionSchema), v.minLength(1)),
    exercises: v.optional(v.array(ExerciseSchema)),
  }),
  v.check(
    (shift) => new Set(shift.missions.map((mission) => mission.id)).size === shift.missions.length,
    'hay misiones repetidas',
  ),
  v.check(
    (shift) =>
      shift.missions.every(
        (mission) => minutesFromStart(mission.startsAt, shift.startHour) < shift.hours * 60,
      ),
    'una misión empieza fuera del turno',
  ),
  v.check(
    (shift) =>
      shift.missions.every(
        (mission) => new Set(mission.steps.map((step) => step.id)).size === mission.steps.length,
      ),
    'una misión tiene pasos repetidos',
  ),
  v.check((shift) => {
    const ids = new Set((shift.exercises ?? []).map((exercise) => exercise.id));
    return shift.missions.every((mission) =>
      mission.steps.every(
        (step) => !step.check.fact.startsWith('exercise.') || ids.has(step.check.fact.slice(9)),
      ),
    );
  }, 'un paso pide un ejercicio que no existe en la hoja de turno'),
  v.check(
    (shift) =>
      (shift.exercises ?? []).every((exercise) =>
        shift.missions.some((mission) => exercise.mistake in mission.feedback),
      ),
    'el error de un ejercicio no tiene explicación en ninguna misión',
  ),
);

export const DifficultiesSchema = v.object({
  schemaVersion: v.literal(1),
  description: text,
  difficulties: v.object({
    aprendiz: v.object({
      label: text,
      deadlineFactor: v.pipe(v.number(), v.minValue(0.1)),
      threatFactor: v.pipe(v.number(), v.minValue(0)),
      hintDelayFactor: v.pipe(v.number(), v.minValue(0.1)),
    }),
    operador: v.object({
      label: text,
      deadlineFactor: v.pipe(v.number(), v.minValue(0.1)),
      threatFactor: v.pipe(v.number(), v.minValue(0)),
      hintDelayFactor: v.pipe(v.number(), v.minValue(0.1)),
    }),
    'turno-real': v.object({
      label: text,
      deadlineFactor: v.pipe(v.number(), v.minValue(0.1)),
      threatFactor: v.pipe(v.number(), v.minValue(0)),
      hintDelayFactor: v.pipe(v.number(), v.minValue(0.1)),
    }),
  }),
});

export type ShiftData = v.InferOutput<typeof ShiftSchema>;
export type DifficultiesData = v.InferOutput<typeof DifficultiesSchema>;

/** Comprobación en tiempo de compilación: los datos validados encajan en la definición pura. */
export function toShiftDef(data: ShiftData): ShiftDef {
  return data;
}
