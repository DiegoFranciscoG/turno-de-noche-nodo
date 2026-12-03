import type { ExerciseDef } from './exercises';
import type { FactName, Facts, FactValue } from './facts';

/**
 * Núcleo del turno laboral: hoja de turno, misiones con pasos y plazos, tensión que crece
 * cuando un plazo se acerca, pistas automáticas y puntaje. Puro y determinista: el juego le
 * pasa los hechos del mundo y el tiempo transcurrido; aquí no hay nada de 3D ni de DOM.
 */

export type Check =
  | { readonly fact: FactName; readonly equals: FactValue }
  | { readonly fact: FactName; readonly gte: number }
  | { readonly fact: FactName; readonly lte: number };

/** Dónde se hace un paso (para la guía y el botón "Llévame"). */
export type StepTarget =
  | 'desk'
  | 'cold-aisle'
  | 'rack-d3'
  | 'electrical-room'
  | 'switchboard'
  | 'ats'
  /** El libro de ingreso de la garita, en la recepción (capítulo 0). */
  | 'logbook';

export interface MissionStepDef {
  readonly id: string;
  readonly text: string;
  readonly check: Check;
  readonly target?: StepTarget | undefined;
}

/** Plazo fijo en minutos de juego o atado a un hecho (por ejemplo, los minutos de batería). */
export type DeadlineDef = { readonly minutes: number } | { readonly fact: FactName };

export interface MissionDef {
  readonly id: string;
  readonly title: string;
  readonly kind: 'scheduled' | 'incident';
  /** Evento del mundo que dispara la misión al empezar (por ejemplo, el corte de energía). */
  readonly trigger?: 'utility-failure' | undefined;
  readonly startsAt: string;
  readonly deadline: DeadlineDef;
  readonly ordered: boolean;
  readonly steps: readonly MissionStepDef[];
  readonly concept: string;
  readonly briefing: string;
  readonly debrief: string;
  readonly hints: readonly [string, string, string];
  readonly expire: { readonly consequence: string; readonly dreadPenalty: number };
  readonly feedback: Readonly<Record<string, string>>;
}

export interface DifficultyDef {
  readonly deadlineFactor: number;
  readonly threatFactor: number;
  readonly hintDelayFactor: number;
}

export interface ShiftDef {
  readonly id: string;
  readonly title: string;
  readonly startHour: number;
  readonly hours: number;
  readonly realSecondsPerGameMinute: number;
  /** Cuántas veces más rápido corre el reloj cuando no hay ninguna tarea en curso (1 si falta). */
  readonly idleTimeScale?: number | undefined;
  readonly hintDelayMinutes: number;
  readonly dread: {
    /** Fracción del plazo consumida a partir de la cual empieza a subir la tensión. */
    readonly riseStart: number;
    /** Qué tan rápido la tensión visible alcanza a la tensión objetivo (por minuto). */
    readonly smoothingPerMinute: number;
    /** Cuánto se disipa por minuto la tensión que dejan las misiones fallidas. */
    readonly penaltyDecayPerMinute: number;
    /** Tensión extra mientras la sala está a oscuras. */
    readonly blackoutBonus: number;
    /** Cuánto oscurece, como máximo, una tarea que está por vencer (por defecto 1). */
    readonly urgencyWeight?: number | undefined;
  };
  readonly missions: readonly MissionDef[];
  /** Ejercicios que las misiones piden resolver (hecho "exercise.<id>"). */
  readonly exercises?: readonly ExerciseDef[] | undefined;
}

export type MissionStatus = 'upcoming' | 'active' | 'completed' | 'failed';

export interface MissionState {
  readonly id: string;
  readonly status: MissionStatus;
  readonly startedAt: number | null;
  readonly endedAt: number | null;
  readonly completedSteps: readonly string[];
  readonly hintsUsed: number;
  readonly hintOffered: number;
  readonly lastProgressAt: number;
  readonly mistakes: readonly string[];
  /** Minutos que quedaban al empezar (para medir la urgencia de plazos atados a hechos). */
  readonly remainingAtStart: number | null;
  readonly remaining: number | null;
}

export type ShiftEvent =
  | { readonly type: 'mission-started'; readonly missionId: string }
  | { readonly type: 'step-completed'; readonly missionId: string; readonly stepId: string }
  | { readonly type: 'mission-completed'; readonly missionId: string }
  | { readonly type: 'mission-failed'; readonly missionId: string }
  | { readonly type: 'hint-available'; readonly missionId: string; readonly level: number };

export interface ShiftState {
  /** Minutos de juego desde el inicio del turno. */
  readonly minute: number;
  readonly missions: readonly MissionState[];
  readonly dread: number;
  readonly dreadPenalty: number;
  readonly ended: boolean;
  /** Eventos producidos en el último avance (para sonido, diálogo e interfaz). */
  readonly events: readonly ShiftEvent[];
}

/** "22:30" → minutos desde el inicio del turno (pasa la medianoche si hace falta). */
export function minutesFromStart(clock: string, startHour: number): number {
  const match = /^(\d{2}):(\d{2})$/.exec(clock);
  if (!match) throw new RangeError(`Hora inválida: ${clock}`);
  const total = Number(match[1]) * 60 + Number(match[2]);
  const start = startHour * 60;
  return total >= start ? total - start : total + 24 * 60 - start;
}

export function clockLabel(minute: number, startHour: number): string {
  const total = Math.floor(startHour * 60 + minute) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function createShift(def: ShiftDef): ShiftState {
  return {
    minute: 0,
    missions: def.missions.map((mission) => ({
      id: mission.id,
      status: 'upcoming',
      startedAt: null,
      endedAt: null,
      completedSteps: [],
      hintsUsed: 0,
      hintOffered: 0,
      lastProgressAt: 0,
      mistakes: [],
      remainingAtStart: null,
      remaining: null,
    })),
    dread: 0,
    dreadPenalty: 0,
    ended: false,
    events: [],
  };
}

export function checkPasses(check: Check, facts: Facts): boolean {
  const value = facts[check.fact];
  if (value === undefined) return false;
  if ('equals' in check) return value === check.equals;
  if (typeof value !== 'number') return false;
  return 'gte' in check ? value >= check.gte : value <= check.lte;
}

function missionDef(def: ShiftDef, id: string): MissionDef {
  const mission = def.missions.find((candidate) => candidate.id === id);
  if (!mission) throw new RangeError(`Misión desconocida: ${id}`);
  return mission;
}

/** Minutos que quedan para el plazo de una misión activa. */
function remainingMinutes(
  mission: MissionDef,
  state: MissionState,
  minute: number,
  facts: Facts,
  difficulty: DifficultyDef,
): number {
  if ('minutes' in mission.deadline) {
    const startedAt = state.startedAt ?? minute;
    return startedAt + mission.deadline.minutes * difficulty.deadlineFactor - minute;
  }
  const value = facts[mission.deadline.fact];
  return typeof value === 'number' ? value : Number.POSITIVE_INFINITY;
}

/** Urgencia de 0 (recién empieza) a 1 (vence ahora). */
export function urgency(state: MissionState): number {
  if (state.status !== 'active' || state.remaining === null || state.remainingAtStart === null) {
    return 0;
  }
  if (!Number.isFinite(state.remainingAtStart) || state.remainingAtStart <= 0) return 0;
  return Math.min(1, Math.max(0, 1 - state.remaining / state.remainingAtStart));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Tensión objetivo: la misión más urgente manda, más lo que dejaron las fallas y el apagón. */
export function targetDread(state: ShiftState, def: ShiftDef, facts: Facts): number {
  const fromMissions =
    state.missions.reduce(
      (max, mission) => Math.max(max, smoothstep(def.dread.riseStart, 1, urgency(mission))),
      0,
    ) * (def.dread.urgencyWeight ?? 1);
  const blackout = facts['env.blackout'] === true ? def.dread.blackoutBonus : 0;
  return Math.min(1, fromMissions + state.dreadPenalty + blackout);
}

interface AdvanceContext {
  readonly minute: number;
  readonly startHour: number;
  readonly facts: Facts;
  readonly difficulty: DifficultyDef;
  readonly hintDelay: number;
  readonly events: ShiftEvent[];
}

function advanceMission(
  mission: MissionDef,
  current: MissionState,
  context: AdvanceContext,
): { state: MissionState; penalty: number } {
  const { minute, facts, difficulty, hintDelay, events } = context;
  let state = current;
  const startAt = minutesFromStart(mission.startsAt, context.startHour);
  if (state.status === 'upcoming') {
    if (minute < startAt) return { state, penalty: 0 };
    const remaining = remainingMinutes(
      mission,
      { ...state, startedAt: minute },
      minute,
      facts,
      difficulty,
    );
    state = {
      ...state,
      status: 'active',
      startedAt: minute,
      lastProgressAt: minute,
      remainingAtStart: remaining,
      remaining,
    };
    events.push({ type: 'mission-started', missionId: mission.id });
  }
  if (state.status !== 'active') return { state, penalty: 0 };

  // Pasos: en orden, solo cuenta el siguiente pendiente; si no, cualquiera.
  const done = new Set(state.completedSteps);
  for (const step of mission.steps) {
    if (done.has(step.id)) continue;
    if (checkPasses(step.check, facts)) {
      done.add(step.id);
      events.push({ type: 'step-completed', missionId: mission.id, stepId: step.id });
    } else if (mission.ordered) {
      break;
    }
  }
  if (done.size !== state.completedSteps.length) {
    state = {
      ...state,
      completedSteps: mission.steps.filter((step) => done.has(step.id)).map((step) => step.id),
      lastProgressAt: minute,
    };
  }

  const remaining = remainingMinutes(mission, state, minute, facts, difficulty);
  state = { ...state, remaining };
  if (state.completedSteps.length === mission.steps.length) {
    events.push({ type: 'mission-completed', missionId: mission.id });
    return { state: { ...state, status: 'completed', endedAt: minute }, penalty: 0 };
  }
  if (remaining <= 0) {
    events.push({ type: 'mission-failed', missionId: mission.id });
    return {
      state: { ...state, status: 'failed', endedAt: minute, remaining: 0 },
      penalty: mission.expire.dreadPenalty,
    };
  }

  // Pistas automáticas: cada `hintDelay` minutos sin avanzar se ofrece un nivel más.
  const available = Math.min(3, Math.floor((minute - state.lastProgressAt) / hintDelay));
  if (available > state.hintOffered) {
    events.push({ type: 'hint-available', missionId: mission.id, level: available });
    state = { ...state, hintOffered: available };
  }
  return { state, penalty: 0 };
}

/** Avanza el turno `dtMinutes` minutos de juego con los hechos actuales del mundo. */
export function advanceShift(
  state: ShiftState,
  def: ShiftDef,
  difficulty: DifficultyDef,
  facts: Facts,
  dtMinutes: number,
): ShiftState {
  if (state.ended || dtMinutes < 0) return { ...state, events: [] };
  const minute = Math.min(state.minute + dtMinutes, def.hours * 60);
  const events: ShiftEvent[] = [];
  const hintDelay = def.hintDelayMinutes * difficulty.hintDelayFactor;
  let penalty = Math.max(0, state.dreadPenalty - def.dread.penaltyDecayPerMinute * dtMinutes);
  const context: AdvanceContext = {
    minute,
    startHour: def.startHour,
    facts,
    difficulty,
    hintDelay,
    events,
  };
  const missions = state.missions.map((current) => {
    const result = advanceMission(missionDef(def, current.id), current, context);
    penalty += result.penalty;
    return result.state;
  });
  const next: ShiftState = {
    ...state,
    minute,
    missions,
    dreadPenalty: Math.min(1, penalty),
    events,
  };
  const target = targetDread(next, def, facts);
  const blend = Math.min(1, def.dread.smoothingPerMinute * dtMinutes);
  const dread = next.dread + (target - next.dread) * blend;
  return { ...next, dread: Math.min(1, Math.max(0, dread)), ended: minute >= def.hours * 60 };
}

function updateMission(
  state: ShiftState,
  missionId: string,
  change: (mission: MissionState) => MissionState,
): ShiftState {
  return {
    ...state,
    missions: state.missions.map((mission) =>
      mission.id === missionId ? change(mission) : mission,
    ),
  };
}

/** El jugador pide la siguiente pista (cuesta puntaje, nunca bloquea). */
export function useHint(state: ShiftState, missionId: string): ShiftState {
  return updateMission(state, missionId, (mission) =>
    mission.status === 'active' && mission.hintsUsed < 3
      ? {
          ...mission,
          hintsUsed: mission.hintsUsed + 1,
          hintOffered: Math.max(mission.hintOffered, mission.hintsUsed + 1),
        }
      : mission,
  );
}

/** Registra un error con su explicación (el juego decide qué acción fue un error). */
export function reportMistake(state: ShiftState, missionId: string, mistakeId: string): ShiftState {
  return updateMission(state, missionId, (mission) =>
    mission.status === 'active'
      ? { ...mission, mistakes: [...mission.mistakes, mistakeId] }
      : mission,
  );
}

/** 100 al completar sin ayuda; −15 por pista y −10 por error; 0 si venció el plazo. */
export function missionScore(state: MissionState): number {
  if (state.status !== 'completed') return 0;
  return Math.max(0, 100 - state.hintsUsed * 15 - state.mistakes.length * 10);
}

export function shiftScore(state: ShiftState): number {
  if (state.missions.length === 0) return 0;
  const total = state.missions.reduce((sum, mission) => sum + missionScore(mission), 0);
  return Math.round(total / state.missions.length);
}

export function activeMissions(state: ShiftState): MissionState[] {
  return state.missions.filter((mission) => mission.status === 'active');
}
