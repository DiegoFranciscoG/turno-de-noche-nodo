import * as v from 'valibot';

/** Nombre de nudo de ink: minúsculas, dígitos y guion bajo (mismo id que la misión, con "_"). */
const knotName = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9_]*$/));
/** Id de una pista del misterio. */
const clueId = v.pipe(v.string(), v.regex(/^[a-z0-9][a-z0-9_]*$/));
const tagValue = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9_]*$/));
const shortText = v.pipe(v.string(), v.minLength(3), v.maxLength(140));

/** Un capítulo de la campaña (docs/guion.md, sección 4). */
export const ChapterSchema = v.object({
  number: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(8)),
  id: v.pipe(v.string(), v.regex(/^chapter-[0-8]$/)),
  title: v.pipe(v.string(), v.minLength(3), v.maxLength(60)),
  script: v.pipe(v.string(), v.regex(/^story\/chapters\/chapter-[0-8]\.ink$/)),
  learns: v.pipe(v.array(shortText), v.minLength(1)),
  /** Reglas y supuestos de docs/investigacion.md en que se apoya el capítulo. */
  rules: v.pipe(v.array(v.pipe(v.string(), v.regex(/^(R-[A-Z]\d{2}|S-\d{2})$/))), v.minLength(1)),
  /** Nudos a los que salta el juego cuando empieza cada misión (además de handover y closing). */
  missions: v.pipe(v.array(knotName), v.minLength(1)),
  /** Nudos que se abren al cumplir un paso ("misión_paso") o una misión ("misión_done"). */
  events: v.array(knotName),
  /** Pistas del misterio que el capítulo suma al expediente, con el texto que se anota. */
  clues: v.array(v.object({ id: clueId, text: shortText })),
});

export const ChaptersSchema = v.object({
  schemaVersion: v.literal(1),
  description: shortText,
  chapters: v.pipe(v.array(ChapterSchema), v.minLength(1)),
});

/** Valores permitidos de las etiquetas # de los guiones (docs/guion.md, sección 6). */
export const StoryTagsSchema = v.object({
  schemaVersion: v.literal(1),
  description: v.pipe(v.string(), v.minLength(10), v.maxLength(300)),
  values: v.object({
    fondo: v.pipe(v.array(tagValue), v.minLength(1)),
    musica: v.pipe(v.array(tagValue), v.minLength(1)),
    voz: v.pipe(v.array(tagValue), v.minLength(1)),
    mecanica: v.pipe(v.array(tagValue), v.minLength(1)),
    entrega: v.pipe(v.array(tagValue), v.minLength(1)),
  }),
});

export type ChapterData = v.InferOutput<typeof ChapterSchema>;
export type StoryTagsData = v.InferOutput<typeof StoryTagsSchema>;
