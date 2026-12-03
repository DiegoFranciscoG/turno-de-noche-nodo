import type { Difficulty } from '../save/save-game';
import {
  advanceBackup,
  blockedByLink,
  connectLink,
  createBackup,
  evaluateRule321,
  openConsole,
  rerunJob,
  type BackupParams,
  type BackupState,
} from '../sim/backup';
import { exerciseFact, isCorrect } from '../sim/exercises';
import type { Facts } from '../sim/facts';
import {
  correctMarks,
  createFloorPlan,
  markZone,
  openFloorPlan,
  type FloorPlanParams,
  type FloorPlanState,
} from '../sim/floorplan';
import {
  createItsm,
  fileTicket,
  hasCorrectTicket,
  reviewAccessLog,
  type ItsmParams,
  type ItsmState,
  type Ticket,
} from '../sim/itsm';
import {
  advanceNight,
  closeMonitor,
  createNight,
  nocLoadKw,
  selectCamera,
  toggleDoor,
  toggleLight,
  toggleMonitor,
  type DoorSide,
  type NightParams,
  type NightState,
} from '../sim/night';
import { evaluateInlets } from '../sim/objectives';
import {
  advancePower,
  batteryMinutesLeft,
  createPower,
  failUtility,
  nonCriticalShed,
  powerSource,
  setAtsMode,
  setCircuit,
  setExtraLoad,
  type AtsMode,
  type PowerParams,
  type PowerState,
} from '../sim/power';
import { toggleBlank, toggleTile } from '../sim/row';
import { generateScenario, type RowMissionSpec } from '../sim/scenario';
import {
  advanceShift,
  createShift,
  missionScore,
  reportMistake,
  shiftScore,
  useHint,
  type DifficultyDef,
  type ShiftDef,
  type ShiftState,
} from '../sim/shift';
import type { RangeC, Row } from '../sim/types';
import type { ZoneId } from './walkable';

/**
 * Sesión de juego: une el turno, la amenaza, la energía, la térmica, los respaldos y los
 * incidentes. Es la "capa de servicio" del juego: pura, determinista y probada sin navegador.
 */

/** Zona donde está el jugador: el NOC o una sala de la simulación de la amenaza. */
export type LocationId = ZoneId;

export interface GameContent {
  readonly shift: ShiftDef;
  readonly night: NightParams;
  readonly power: PowerParams;
  readonly backup: BackupParams;
  readonly itsm: ItsmParams;
  readonly floorPlan: FloorPlanParams;
  readonly thermal: { readonly spec: RowMissionSpec; readonly range: RangeC };
  readonly difficulties: Readonly<Record<Difficulty, DifficultyDef>>;
}

export interface PlayerState {
  readonly location: LocationId;
  /** Sentado en el escritorio del NOC: monitor, puertas y luces al alcance. */
  readonly seated: boolean;
  readonly camerasViewed: readonly string[];
  readonly handoverRead: boolean;
  /** Firmó el libro de ingreso en la garita (capítulo 0). */
  readonly registered: boolean;
}

export interface Feedback {
  readonly missionId: string;
  readonly mistakeId: string;
  readonly serial: number;
}

export interface SessionState {
  readonly difficulty: Difficulty;
  readonly seed: number;
  readonly shift: ShiftState;
  readonly night: NightState;
  readonly power: PowerState;
  readonly backup: BackupState;
  readonly itsm: ItsmState;
  readonly thermalRow: Row;
  readonly thermalMeasured: boolean;
  readonly floorPlan: FloorPlanState;
  /** Ejercicios de la hoja de turno ya resueltos (ids). */
  readonly solved: readonly string[];
  readonly player: PlayerState;
  readonly status: 'playing' | 'won' | 'lost';
  /** Por qué terminó perdido: la amenaza o la oscuridad (tareas descuidadas). */
  readonly lossReason: 'threat' | 'darkness' | null;
  readonly feedback: Feedback | null;
}

/** Con menos tensión que esto hay luz y la amenaza duerme. */
export const THREAT_AWAKE_DREAD = 0.35;
/** Tensión a la que la luz se apaga del todo: el turno se pierde. */
export const DARKNESS_LIMIT = 0.985;

const INCIDENT_SCENARIO = 'badge-0213';

export function createSession(
  content: GameContent,
  seed: number,
  difficulty: Difficulty,
): SessionState {
  const factor = content.difficulties[difficulty].deadlineFactor;
  return {
    difficulty,
    seed,
    shift: createShift(content.shift),
    night: createNight(content.night, seed),
    power: createPower(content.power, factor),
    backup: createBackup(content.backup),
    itsm: createItsm(),
    thermalRow: generateScenario(seed, content.thermal.spec, content.thermal.range).row,
    thermalMeasured: false,
    floorPlan: createFloorPlan(content.floorPlan, seed),
    solved: [],
    // Libre desde el inicio: de pie junto al escritorio; sentarse es opcional.
    player: {
      location: 'noc',
      seated: false,
      camerasViewed: [],
      handoverRead: false,
      registered: false,
    },
    status: 'playing',
    lossReason: null,
    feedback: null,
  };
}

/** Hechos del mundo para las misiones (validación por estado, nunca por respuesta guardada). */
export function sessionFacts(state: SessionState, content: GameContent): Facts {
  return {
    'story.handoverRead': state.player.handoverRead,
    'access.registered': state.player.registered,
    'map.opened': state.floorPlan.opened,
    'map.correct': correctMarks(state.floorPlan),
    'cctv.viewedCount': state.player.camerasViewed.length,
    'player.location': state.player.location,
    'thermal.measured': state.thermalMeasured,
    'thermal.outOfRange': evaluateInlets(
      state.thermalRow,
      content.thermal.spec.thermal,
      content.thermal.range,
    ).outOfRange,
    'power.source': powerSource(state.power),
    'power.atsMode': state.power.atsMode,
    'power.nonCriticalShed': nonCriticalShed(state.power, content.power),
    'power.batteryMinutesLeft': batteryMinutesLeft(state.power, content.power),
    'backup.consoleOpened': state.backup.consoleOpened,
    'backup.rule321': evaluateRule321(state.backup, content.backup).met,
    'backup.linkUp': state.backup.linkUp,
    'itsm.accessLogReviewed': state.itsm.accessLogReviewed,
    'itsm.ticketCorrect': hasCorrectTicket(state.itsm, content.itsm, INCIDENT_SCENARIO),
    'env.blackout': powerSource(state.power) === 'none',
    ...Object.fromEntries(
      (content.shift.exercises ?? []).map((exercise) => [
        exerciseFact(exercise.id),
        state.solved.includes(exercise.id),
      ]),
    ),
  };
}

function difficultyOf(state: SessionState, content: GameContent): DifficultyDef {
  return content.difficulties[state.difficulty];
}

/** Agresividad: la tensión la duplica casi y la dificultad la escala. */
export function aggressionFactor(state: SessionState, content: GameContent): number {
  return difficultyOf(state, content).threatFactor * (0.6 + 1.2 * state.shift.dread);
}

/** ¿No hay ninguna tarea en curso? Entonces el reloj puede adelantarse hasta la próxima. */
export function isIdle(state: SessionState): boolean {
  return (
    state.status === 'playing' &&
    !state.shift.ended &&
    !state.shift.missions.some((mission) => mission.status === 'active')
  );
}

/** Avanza `realSeconds` segundos reales (el controlador lo llama con pasos fijos). */
export function tickSession(
  state: SessionState,
  content: GameContent,
  realSeconds: number,
): SessionState {
  if (state.status !== 'playing' || realSeconds <= 0) return state;
  // Sin tareas en curso, el reloj corre más rápido: ningún plazo cambia, solo se espera menos.
  const scale = isIdle(state) ? (content.shift.idleTimeScale ?? 1) : 1;
  const dtMinutes = (realSeconds / content.shift.realSecondsPerGameMinute) * scale;

  const { player } = state;
  let power = setExtraLoad(state.power, nocLoadKw(state.night, content.night.noc));
  power = advancePower(power, content.power, dtMinutes);
  const backup = advanceBackup(state.backup, dtMinutes);
  let next: SessionState = { ...state, power, backup };

  const shift = advanceShift(
    next.shift,
    content.shift,
    difficultyOf(next, content),
    sessionFacts(next, content),
    dtMinutes,
  );
  for (const event of shift.events) {
    if (event.type !== 'mission-started') continue;
    const mission = content.shift.missions.find((candidate) => candidate.id === event.missionId);
    if (mission?.trigger === 'utility-failure') power = failUtility(power);
  }
  next = { ...next, shift, power };

  const night = advanceNight(next.night, content.night, realSeconds, {
    blackout: powerSource(power) === 'none',
    aggressionFactor: aggressionFactor(next, content),
    playerRoom: player.location === 'noc' ? null : player.location,
    dormant: shift.dread < THREAT_AWAKE_DREAD,
  });
  // Cada tarea descuidada baja la luz; si se apaga del todo, el turno se pierde.
  if (night.status === 'lost') return { ...next, night, status: 'lost', lossReason: 'threat' };
  if (shift.dread >= DARKNESS_LIMIT) {
    return { ...next, night, status: 'lost', lossReason: 'darkness' };
  }
  return { ...next, night, status: shift.ended ? 'won' : 'playing' };
}

function inLocation(state: SessionState, location: LocationId): boolean {
  return state.status === 'playing' && state.player.location === location;
}

/** Monitor, luces y consolas: solo sentado en el escritorio del NOC. */
function atDesk(state: SessionState): boolean {
  return inLocation(state, 'noc') && state.player.seated;
}

/**
 * La misión que explica un error es la que tiene su retroalimentación en los datos: la activa,
 * si hay una, o la primera del turno. Así cada turno decide qué misión enseña cada mecánica.
 */
function missionFor(state: SessionState, content: GameContent, mistakeId: string): string | null {
  const owners = content.shift.missions.filter((mission) => mistakeId in mission.feedback);
  const active = owners.find(
    (mission) => state.shift.missions.find((m) => m.id === mission.id)?.status === 'active',
  );
  return (active ?? owners[0])?.id ?? null;
}

function withMistake(state: SessionState, content: GameContent, mistakeId: string): SessionState {
  const missionId = missionFor(state, content, mistakeId);
  if (missionId === null) return state;
  return {
    ...state,
    shift: reportMistake(state.shift, missionId, mistakeId),
    feedback: { missionId, mistakeId, serial: (state.feedback?.serial ?? 0) + 1 },
  };
}

// ——— Movimiento: la escena 3D informa la zona por la que camina el jugador ———

export function enterZone(state: SessionState, zone: LocationId): SessionState {
  if (state.status !== 'playing' || state.player.location === zone) return state;
  return {
    ...state,
    night: closeMonitor(state.night),
    player: { ...state.player, location: zone, seated: false },
  };
}

export function sit(state: SessionState): SessionState {
  if (!inLocation(state, 'noc') || state.player.seated) return state;
  return { ...state, player: { ...state.player, seated: true } };
}

export function stand(state: SessionState): SessionState {
  if (state.status !== 'playing' || !state.player.seated) return state;
  return {
    ...state,
    night: closeMonitor(state.night),
    player: { ...state.player, seated: false },
  };
}

// ——— NOC: monitor, cámaras, puertas, luces, consolas ———

export function markHandoverRead(state: SessionState): SessionState {
  return state.player.handoverRead
    ? state
    : { ...state, player: { ...state.player, handoverRead: true } };
}

export function viewCamera(
  state: SessionState,
  content: GameContent,
  camera: string,
): SessionState {
  if (!atDesk(state)) return state;
  const night = selectCamera(state.night, content.night, camera);
  const viewed = state.player.camerasViewed.includes(camera)
    ? state.player.camerasViewed
    : [...state.player.camerasViewed, camera];
  return { ...state, night, player: { ...state.player, camerasViewed: viewed } };
}

export function pressMonitor(state: SessionState, content: GameContent): SessionState {
  if (!atDesk(state)) return state;
  const night = toggleMonitor(state.night);
  return night.monitorOpen
    ? viewCamera({ ...state, night }, content, night.camera)
    : { ...state, night };
}

/** Las puertas se manejan desde el escritorio o de pie junto a ellas, dentro del NOC. */
export function pressDoor(state: SessionState, side: DoorSide): SessionState {
  return inLocation(state, 'noc') ? { ...state, night: toggleDoor(state.night, side) } : state;
}

export function pressLight(state: SessionState, side: DoorSide): SessionState {
  return atDesk(state) ? { ...state, night: toggleLight(state.night, side) } : state;
}

export function openBackupConsole(state: SessionState): SessionState {
  return atDesk(state) ? { ...state, backup: openConsole(state.backup) } : state;
}

export function rerunBackupJob(
  state: SessionState,
  content: GameContent,
  jobId: string,
): SessionState {
  if (!atDesk(state)) return state;
  const backup = openConsole(state.backup);
  if (blockedByLink(backup, content.backup, jobId)) {
    return withMistake({ ...state, backup }, content, 'link-down');
  }
  return { ...state, backup: rerunJob(backup, content.backup, jobId) };
}

export function reviewAccess(state: SessionState): SessionState {
  return atDesk(state) ? { ...state, itsm: reviewAccessLog(state.itsm) } : state;
}

export function submitTicket(
  state: SessionState,
  content: GameContent,
  draft: Omit<Ticket, 'priority' | 'scenarioId'>,
): SessionState {
  if (!atDesk(state)) return state;
  const result = fileTicket(state.itsm, content.itsm, { ...draft, scenarioId: INCIDENT_SCENARIO });
  const next = { ...state, itsm: result.state };
  return result.correct ? next : withMistake(next, content, 'ticket-wrong-priority');
}

// ——— Garita (recepción) y plano del Nodo: capítulo 0 ———

/** Firma el libro de ingreso: solo en la recepción, donde está la garita de Doña Carmen. */
export function registerAtGate(state: SessionState): SessionState {
  if (!inLocation(state, 'reception') || state.player.registered) return state;
  return { ...state, player: { ...state.player, registered: true } };
}

export function openPlan(state: SessionState): SessionState {
  if (!atDesk(state)) return state;
  const floorPlan = openFloorPlan(state.floorPlan);
  return floorPlan === state.floorPlan ? state : { ...state, floorPlan };
}

/** Marca qué zona es una letra del plano; una marca equivocada es un error con explicación. */
export function markPlanZone(
  state: SessionState,
  content: GameContent,
  letter: string,
  zoneId: string,
): SessionState {
  if (!atDesk(state)) return state;
  const result = markZone(openFloorPlan(state.floorPlan), letter, zoneId);
  if (!result.correct) return withMistake(state, content, 'wrong-zone');
  return { ...state, floorPlan: result.state };
}

// ——— Ejercicios de los capítulos ———

/**
 * Responde un ejercicio en su lugar (sentado en el escritorio o de pie en su sala). La opción
 * correcta lo resuelve; una equivocada es un error con explicación y se puede volver a intentar.
 */
export function answerExercise(
  state: SessionState,
  content: GameContent,
  exerciseId: string,
  optionId: string,
): SessionState {
  const exercise = content.shift.exercises?.find((candidate) => candidate.id === exerciseId);
  if (!exercise || state.solved.includes(exercise.id)) return state;
  const here = exercise.place === 'desk' ? atDesk(state) : inLocation(state, exercise.place);
  if (!here) return state;
  if (!isCorrect(exercise, optionId)) return withMistake(state, content, exercise.mistake);
  return { ...state, solved: [...state.solved, exercise.id] };
}

// ——— Pasillo frío: cámara térmica, baldosas, paneles y el rack D3 ———

/** Reconecta el cable de red del servidor de respaldo (rack D3, frente al pasillo frío). */
export function connectCable(state: SessionState): SessionState {
  return inLocation(state, 'cold-aisle') ? { ...state, backup: connectLink(state.backup) } : state;
}

export function measureThermal(state: SessionState): SessionState {
  return inLocation(state, 'cold-aisle') ? { ...state, thermalMeasured: true } : state;
}

export function pressTile(
  state: SessionState,
  content: GameContent,
  rackIndex: number,
): SessionState {
  if (!inLocation(state, 'cold-aisle')) return state;
  const result = toggleTile(state.thermalRow, rackIndex, content.thermal.spec.perforatedTiles);
  return { ...state, thermalRow: result.row };
}

export function pressSlot(
  state: SessionState,
  content: GameContent,
  rackIndex: number,
  level: number,
): SessionState {
  if (!inLocation(state, 'cold-aisle')) return state;
  const result = toggleBlank(state.thermalRow, rackIndex, level);
  if (!result.changed && result.reason === 'fixed-panel') {
    return withMistake(state, content, 'fixed-panel');
  }
  return { ...state, thermalRow: result.row };
}

// ——— Sala eléctrica: tablero de cargas y ATS ———

export function pressCircuit(
  state: SessionState,
  content: GameContent,
  circuitId: string,
  on: boolean,
): SessionState {
  if (!inLocation(state, 'electrical-room')) return state;
  const result = setCircuit(state.power, content.power, circuitId, on);
  const next = { ...state, power: result.state };
  return result.mistake ? withMistake(next, content, result.mistake) : next;
}

export function pressAts(state: SessionState, content: GameContent, mode: AtsMode): SessionState {
  if (!inLocation(state, 'electrical-room')) return state;
  const result = setAtsMode(state.power, mode);
  const next = { ...state, power: result.state };
  return result.mistake ? withMistake(next, content, result.mistake) : next;
}

// ——— Ayuda e informe ———

export function askHint(state: SessionState, missionId: string): SessionState {
  return { ...state, shift: useHint(state.shift, missionId) };
}

export interface ReportLine {
  readonly missionId: string;
  readonly title: string;
  readonly status: string;
  readonly score: number;
  readonly concept: string;
  readonly lesson: string;
}

/** Informe del turno: qué se logró, qué se aprendió y qué explicación acompaña cada falla. */
export function shiftReport(
  state: SessionState,
  content: GameContent,
): {
  score: number;
  lines: ReportLine[];
} {
  const lines = content.shift.missions.map((mission) => {
    const mState = state.shift.missions.find((candidate) => candidate.id === mission.id);
    const status = mState?.status ?? 'upcoming';
    return {
      missionId: mission.id,
      title: mission.title,
      status,
      score: mState ? missionScore(mState) : 0,
      concept: mission.concept,
      lesson: status === 'completed' ? mission.debrief : mission.expire.consequence,
    };
  });
  return { score: shiftScore(state.shift), lines };
}
