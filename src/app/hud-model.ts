import { evaluateRule321, type Rule321 } from '../sim/backup';
import type { AccessEntry } from '../sim/itsm';
import { evaluateInlets } from '../sim/objectives';
import { batteryMinutesLeft, powerLoadKw, powerSource, type PowerSource } from '../sim/power';
import { countPerforated } from '../sim/row';
import { surfaceTemperatureC, toSensorReading } from '../sim/thermal';
import type { RangeC, TileKind } from '../sim/types';
import {
  minutesFromStart,
  missionScore,
  urgency,
  type MissionStatus,
  type StepTarget,
} from '../sim/shift';
import type { GameContent, SessionState } from './session';
import type { Destination } from './walkable';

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
  /** Dónde se hace (para la baliza y "Llévame"). */
  readonly target: StepTarget | null;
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
      steps: def.steps.map((step) => ({
        id: step.id,
        text: step.text,
        done: done.has(step.id),
        target: step.target ?? null,
      })),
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

/** Lo que toca hacer ahora: el primer paso pendiente de la tarea más urgente. */
export interface Objective {
  readonly missionId: string;
  readonly title: string;
  readonly step: StepView;
}

export function currentObjective(views: readonly MissionView[]): Objective | null {
  for (const mission of activeViews(views)) {
    const step = mission.steps.find((candidate) => !candidate.done);
    if (step) return { missionId: mission.id, title: mission.title, step };
  }
  return null;
}

/** Tareas cumplidas del turno, para la barra de avance. */
export function shiftProgress(views: readonly MissionView[]): { done: number; total: number } {
  return {
    done: views.filter((view) => view.status === 'completed').length,
    total: views.length,
  };
}

/** A qué lugar camina "Llévame" para cada paso. */
export function guideDestination(target: StepTarget): Destination {
  if (target === 'desk') return 'noc';
  if (target === 'logbook') return 'reception';
  if (target === 'cold-aisle' || target === 'rack-d3') return 'cold-aisle';
  return 'electrical-room';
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

// ——— Pasillo frío: fila C vista con la cámara térmica ———

export type SlotLook = 'server' | 'panel' | 'open' | 'blanked';

export interface SlotView {
  readonly level: number;
  /** Lo que ve el operador: un equipo oculto parece un panel ciego más. */
  readonly look: SlotLook;
  readonly serverId: string | null;
  /** Temperatura medida a la entrada (solo servidores registrados y después de medir). */
  readonly inletC: number | null;
  readonly inRange: boolean | null;
  /** Temperatura de superficie del panel (delata un equipo oculto al medir). */
  readonly surfaceC: number | null;
}

export interface RackView {
  readonly index: number;
  readonly id: string;
  readonly tile: TileKind;
  readonly slots: readonly SlotView[];
}

export interface ThermalView {
  readonly measured: boolean;
  readonly range: RangeC;
  readonly perforatedUsed: number;
  readonly perforatedMax: number;
  readonly outOfRange: number;
  readonly racks: readonly RackView[];
}

export function thermalView(session: SessionState, content: GameContent): ThermalView {
  const row = session.thermalRow;
  const { spec, range } = content.thermal;
  const result = evaluateInlets(row, spec.thermal, range);
  const measured = session.thermalMeasured;
  return {
    measured,
    range,
    perforatedUsed: countPerforated(row),
    perforatedMax: spec.perforatedTiles,
    outOfRange: result.outOfRange,
    racks: row.racks.map((rack, index) => ({
      index,
      id: rack.id,
      tile: row.tiles[index] ?? 'solid',
      slots: rack.slots.map((slot, level) => {
        const reading = result.readings.find((r) => r.rackIndex === index && r.level === level);
        const look: SlotLook =
          slot.kind === 'server'
            ? 'server'
            : slot.kind === 'hidden'
              ? 'panel'
              : slot.blanked
                ? 'blanked'
                : 'open';
        return {
          level,
          look,
          serverId: slot.kind === 'server' ? slot.id : null,
          inletC: measured && reading ? reading.temperatureC : null,
          inRange: measured && reading ? reading.inRange : null,
          surfaceC:
            measured && slot.kind === 'hidden'
              ? toSensorReading(surfaceTemperatureC(row, index, level, spec.thermal), spec.thermal)
              : null,
        };
      }),
    })),
  };
}

// ——— Sala eléctrica ———

export interface CircuitView {
  readonly id: string;
  readonly label: string;
  readonly kw: number;
  readonly critical: boolean;
  readonly on: boolean;
}

export function circuitViews(session: SessionState, content: GameContent): CircuitView[] {
  return content.power.circuits.map((circuit) => ({
    ...circuit,
    on: session.power.circuitsOn[circuit.id] !== false,
  }));
}

// ——— Consolas del monitor ———

export type JobStatus = 'ok' | 'failed' | 'running';

export interface BackupJobView {
  readonly id: string;
  readonly label: string;
  readonly media: string;
  readonly offsite: boolean;
  readonly status: JobStatus;
  readonly failure: string | null;
  readonly minutesLeft: number | null;
}

export function backupView(
  session: SessionState,
  content: GameContent,
): { jobs: BackupJobView[]; rule: Rule321 } {
  const { backup } = session;
  return {
    jobs: content.backup.jobs.map((job) => {
      const running = backup.running[job.id];
      const ok = backup.ok[job.id] === true;
      const status: JobStatus = running !== undefined ? 'running' : ok ? 'ok' : 'failed';
      return {
        id: job.id,
        label: job.label,
        media: job.media,
        offsite: job.offsite,
        status,
        failure: status === 'failed' ? job.failure : null,
        minutesLeft: running ?? null,
      };
    }),
    rule: evaluateRule321(backup, content.backup),
  };
}

/** Accesos registrados hasta la hora actual del turno; marca los que no tienen orden de trabajo. */
export function accessLogView(
  session: SessionState,
  content: GameContent,
): (AccessEntry & { readonly suspicious: boolean })[] {
  const now = session.shift.minute;
  return content.itsm.accessLog
    .filter((entry) => minutesFromStart(entry.time, content.shift.startHour) <= now)
    .map((entry) => ({ ...entry, suspicious: entry.workOrder === null }));
}
