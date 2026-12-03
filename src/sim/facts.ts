/**
 * Hechos del mundo que las misiones pueden comprobar. El juego los calcula a partir de las
 * simulaciones en cada paso; las misiones (datos) solo dicen qué hecho y qué valor esperan.
 * Así la validación revisa el estado simulado, nunca una respuesta guardada.
 */
export const KNOWN_FACTS = {
  'story.handoverRead': 'boolean',
  'access.registered': 'boolean',
  'map.opened': 'boolean',
  'map.correct': 'number',
  'cctv.viewedCount': 'number',
  'player.location': 'string',
  'thermal.measured': 'boolean',
  'thermal.outOfRange': 'number',
  'power.source': 'string',
  'power.atsMode': 'string',
  'power.nonCriticalShed': 'boolean',
  'power.batteryMinutesLeft': 'number',
  'backup.consoleOpened': 'boolean',
  'backup.rule321': 'boolean',
  'backup.linkUp': 'boolean',
  'itsm.accessLogReviewed': 'boolean',
  'itsm.ticketCorrect': 'boolean',
  'env.blackout': 'boolean',
} as const;

/** Hechos fijos más uno por ejercicio resuelto de la hoja de turno ("exercise.<id>"). */
export type FactName = keyof typeof KNOWN_FACTS | `exercise.${string}`;
export type FactValue = number | boolean | string;
export type Facts = Readonly<Partial<Record<FactName, FactValue>>>;

export function isKnownFact(name: string): name is FactName {
  return Object.hasOwn(KNOWN_FACTS, name) || /^exercise\.[a-z0-9-]+$/.test(name);
}
