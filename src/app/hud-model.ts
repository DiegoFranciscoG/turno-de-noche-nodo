import { batteryMinutesLeft, powerLoadKw, powerSource, type PowerSource } from '../sim/power';
import { minutesFromStart, missionScore, urgency, type MissionStatus } from '../sim/shift';
import type { GameContent, SessionState } from './session';

/**
 * Lo que muestra la interfaz, calculado sin DOM: así se prueba sin navegador y la vista
 * solo copia textos y números.
 */

export type DreadStage = 'calm' | 'uneasy' | 'tense' | 'panic';

export function dreadStage(dread: number): DreadStage {
  if (dread >= 0.75) return 'panic';
  if (dread >= 0.5) return 'tense';
  if (dread >= 0.25) return 'uneasy';
  return 'calm';
}

export interface StepView {
  readonly id: string;
  readonly text: string;
  readonly done: boolean;
}

export interface MissionView {
  readonly id: string;
  readonly title: string;
  readonly kind: 'scheduled' | 'incident';
  readonly startsAt: string;
  readonly startsAtMinute: number;
  readonly status: MissionStatus;
  readonly briefing: string;
  readonly steps: readonly StepView[];
  /** Minutos de juego que quedan (solo mientras está en curso). */
  readonly remaining: number | null;
  /** 0 = recién empieza, 1 = vence ahora. */
  readonly urgency: number;
  /** El plazo lo marca la batería del UPS y no un número fijo. */
  readonly deadlineIsBattery: boolean;
  readonly hintsUsed: number;
  readonly hintsOffered: number;
  /** Textos de las pistas ya pedidas, en orden. */
  readonly hints: readonly string[];
  readonly score: number;
}

export function missionViews(session: SessionState, content: GameContent): MissionView[] {
  return content.shift.missions.map((def) => {
    const state = session.shift.missions.find((candidate) => candidate.id === def.id);
    if (!state) throw new RangeError(`Falta el estado de la misión ${def.id}`);
    const done = new Set(state.completedSteps);
    return {
      id: def.id,
      title: def.title,
      kind: def.kind,
      startsAt: def.startsAt,
      startsAtMinute: minutesFromStart(def.startsAt, content.shift.startHour),
      status: state.status,
      briefing: def.briefing,
      steps: def.steps.map((step) => ({ id: step.id, text: step.text, done: done.has(step.id) })),
      remaining: state.status === 'active' ? state.remaining : null,
      urgency: urgency(state),
      deadlineIsBattery: 'fact' in def.deadline,
      hintsUsed: state.hintsUsed,
      hintsOffered: state.hintOffered,
      hints: def.hints.slice(0, state.hintsUsed),
      score: missionScore(state),
    };
  });
}

/** Misiones en curso, la más urgente primero. */
export function activeViews(views: readonly MissionView[]): MissionView[] {
  return views
    .filter((view) => view.status === 'active')
    .sort((a, b) => b.urgency - a.urgency || a.startsAtMinute - b.startsAtMinute);
}

/** La próxima misión programada (para "Siguiente: 01:30 · …"). */
export function nextUpcoming(views: readonly MissionView[]): MissionView | null {
  return (
    views
      .filter((view) => view.status === 'upcoming' && view.kind === 'scheduled')
      .sort((a, b) => a.startsAtMinute - b.startsAtMinute)[0] ?? null
  );
}

export interface PowerView {
  readonly source: PowerSource;
  readonly percent: number;
  readonly loadKw: number;
  /** Minutos de batería con la carga actual; `null` si no se está usando la batería. */
  readonly minutesLeft: number | null;
  readonly generatorStarting: boolean;
}

export function powerView(session: SessionState, content: GameContent): PowerView {
  const { power } = session;
  const source = powerSource(power);
  const left = batteryMinutesLeft(power, content.power);
  return {
    source,
    percent: power.capacityKWh > 0 ? (power.energyKWh / power.capacityKWh) * 100 : 0,
    loadKw: powerLoadKw(power, content.power),
    minutesLeft: source === 'battery' && Number.isFinite(left) ? left : null,
    generatorStarting: power.generatorStartElapsed !== null,
  };
}
