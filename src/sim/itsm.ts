/**
 * Gestión de incidentes: la prioridad se obtiene cruzando impacto y urgencia en una matriz
 * (práctica habitual de ITIL; la matriz exacta es un supuesto didáctico, S-04).
 * El juego no guarda la respuesta: impacto y urgencia se deducen de los hechos del incidente.
 */

export type Level = 'alto' | 'medio' | 'bajo';

export interface IncidentFacts {
  readonly servicesDown: number;
  readonly securityBreach: boolean;
  readonly canWorsen: boolean;
  readonly evidenceAtRisk: boolean;
}

export interface IncidentScenario {
  readonly id: string;
  readonly category: string;
  readonly facts: IncidentFacts;
}

/** Una pasada de tarjeta por una puerta controlada (datos ficticios). */
export interface AccessEntry {
  readonly time: string;
  readonly badge: string;
  readonly holder: string;
  readonly zone: string;
  /** Orden de trabajo que justifica el acceso; `null` si no hay ninguna. */
  readonly workOrder: string | null;
}

export interface ItsmParams {
  readonly matrix: Readonly<Record<Level, Readonly<Record<Level, number>>>>;
  readonly categories: readonly string[];
  readonly scenarios: readonly IncidentScenario[];
  readonly accessLog: readonly AccessEntry[];
}

export interface Ticket {
  readonly scenarioId: string;
  readonly category: string;
  readonly impact: Level;
  readonly urgency: Level;
  readonly priority: number;
}

export interface ItsmState {
  readonly accessLogReviewed: boolean;
  readonly tickets: readonly Ticket[];
}

/** Impacto: servicios caídos pesan más que un riesgo de seguridad sin afectación. */
export function deriveImpact(facts: IncidentFacts): Level {
  if (facts.servicesDown > 0) return 'alto';
  return facts.securityBreach ? 'medio' : 'bajo';
}

/**
 * Urgencia: alta si puede empeorar o se pierden evidencias al esperar; media si hay un
 * riesgo de seguridad estable; baja en otro caso. (Se usa la misma escala alto/medio/bajo.)
 */
export function deriveUrgency(facts: IncidentFacts): Level {
  if (facts.canWorsen || facts.evidenceAtRisk) return 'alto';
  return facts.securityBreach ? 'medio' : 'bajo';
}

export function priorityFor(params: ItsmParams, impact: Level, urgency: Level): number {
  const value = params.matrix[impact][urgency];
  if (value === undefined) throw new RangeError('Matriz de prioridad incompleta');
  return value;
}

export function createItsm(): ItsmState {
  return { accessLogReviewed: false, tickets: [] };
}

export function reviewAccessLog(state: ItsmState): ItsmState {
  return state.accessLogReviewed ? state : { ...state, accessLogReviewed: true };
}

function scenarioById(params: ItsmParams, id: string): IncidentScenario {
  const scenario = params.scenarios.find((candidate) => candidate.id === id);
  if (!scenario) throw new RangeError(`Incidente desconocido: ${id}`);
  return scenario;
}

/** ¿El ticket clasifica bien el incidente? (categoría, impacto y urgencia deducidos de los hechos) */
export function ticketIsCorrect(params: ItsmParams, ticket: Ticket): boolean {
  const scenario = scenarioById(params, ticket.scenarioId);
  return (
    ticket.category === scenario.category &&
    ticket.impact === deriveImpact(scenario.facts) &&
    ticket.urgency === deriveUrgency(scenario.facts)
  );
}

export function fileTicket(
  state: ItsmState,
  params: ItsmParams,
  draft: Omit<Ticket, 'priority'>,
): { state: ItsmState; correct: boolean } {
  scenarioById(params, draft.scenarioId);
  const ticket: Ticket = { ...draft, priority: priorityFor(params, draft.impact, draft.urgency) };
  return {
    state: { ...state, tickets: [...state.tickets, ticket] },
    correct: ticketIsCorrect(params, ticket),
  };
}

export function hasCorrectTicket(
  state: ItsmState,
  params: ItsmParams,
  scenarioId: string,
): boolean {
  return state.tickets.some(
    (ticket) => ticket.scenarioId === scenarioId && ticketIsCorrect(params, ticket),
  );
}
