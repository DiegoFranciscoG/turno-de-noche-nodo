import type { Difficulty } from '../save/save-game';
import {
  advanceBackup,
  createBackup,
  evaluateRule321,
  openConsole,
  rerunJob,
  type BackupParams,
  type BackupState,
} from '../sim/backup';
import type { Facts } from '../sim/facts';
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

/**
 * Sesión de juego: une el turno, la amenaza, la energía, la térmica, los respaldos y los
 * incidentes. Es la "capa de servicio" del juego: pura, determinista y probada sin navegador.
 */

export type LocationId = 'noc' | 'cold-aisle' | 'electrical-room';

export interface GameContent {
  readonly shift: ShiftDef;
  readonly night: NightParams;
  readonly power: PowerParams;
  readonly backup: BackupParams;
  readonly itsm: ItsmParams;
  readonly thermal: { readonly spec: RowMissionSpec; readonly range: RangeC };
  readonly difficulties: Readonly<Record<Difficulty, DifficultyDef>>;
  /** Minutos de juego que tarda ir de una zona a otra. */
  readonly travelMinutes: number;
}

export interface PlayerState {
  readonly location: LocationId;
  readonly travel: { readonly to: LocationId; readonly minutesLeft: number } | null;
  readonly camerasViewed: readonly string[];
  readonly handoverRead: boolean;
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
  readonly player: PlayerState;
  readonly status: 'playing' | 'won' | 'lost';
  readonly feedback: Feedback | null;
}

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
    player: { location: 'noc', travel: null, camerasViewed: [], handoverRead: false },
    status: 'playing',
    feedback: null,
  };
}

/** Hechos del mundo para las misiones (validación por estado, nunca por respuesta guardada). */
export function sessionFacts(state: SessionState, content: GameContent): Facts {
  return {
    'story.handoverRead': state.player.handoverRead,
    'cctv.viewedCount': state.player.camerasViewed.length,
    'player.location': state.player.travel ? 'transit' : state.player.location,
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
    'itsm.accessLogReviewed': state.itsm.accessLogReviewed,
    'itsm.ticketCorrect': hasCorrectTicket(state.itsm, content.itsm, INCIDENT_SCENARIO),
    'env.blackout': powerSource(state.power) === 'none',
  };
}

function difficultyOf(state: SessionState, content: GameContent): DifficultyDef {
  return content.difficulties[state.difficulty];
}

/** Agresividad: la tensión la duplica casi y la dificultad la escala. */
export function aggressionFactor(state: SessionState, content: GameContent): number {
  return difficultyOf(state, content).threatFactor * (0.6 + 1.2 * state.shift.dread);
}

/** Avanza `realSeconds` segundos reales (el controlador lo llama con pasos fijos). */
export function tickSession(
  state: SessionState,
  content: GameContent,
  realSeconds: number,
): SessionState {
  if (state.status !== 'playing' || realSeconds <= 0) return state;
  const dtMinutes = realSeconds / content.shift.realSecondsPerGameMinute;

  let player = state.player;
  if (player.travel) {
    const left = player.travel.minutesLeft - dtMinutes;
    player =
      left <= 0
        ? { ...player, location: player.travel.to, travel: null }
        : { ...player, travel: { ...player.travel, minutesLeft: left } };
  }
  let power = setExtraLoad(state.power, nocLoadKw(state.night, content.night.noc));
  power = advancePower(power, content.power, dtMinutes);
  const backup = advanceBackup(state.backup, dtMinutes);
  let next: SessionState = { ...state, player, power, backup };

  let shift = advanceShift(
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
    playerRoom: player.location === 'noc' && !player.travel ? null : player.location,
  });
  shift = next.shift;
  const status = night.status === 'lost' ? 'lost' : shift.ended ? 'won' : 'playing';
  return { ...next, night, status };
}

function inLocation(state: SessionState, location: LocationId): boolean {
  return state.status === 'playing' && !state.player.travel && state.player.location === location;
}

function withMistake(state: SessionState, missionId: string, mistakeId: string): SessionState {
  return {
    ...state,
    shift: reportMistake(state.shift, missionId, mistakeId),
    feedback: { missionId, mistakeId, serial: (state.feedback?.serial ?? 0) + 1 },
  };
}

// ——— Movimiento ———

export function moveTo(state: SessionState, content: GameContent, to: LocationId): SessionState {
  if (state.status !== 'playing' || state.player.travel || state.player.location === to)
    return state;
  return {
    ...state,
    night: closeMonitor(state.night),
    player: { ...state.player, travel: { to, minutesLeft: content.travelMinutes } },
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
  if (!inLocation(state, 'noc')) return state;
  const night = selectCamera(state.night, content.night, camera);
  const viewed = state.player.camerasViewed.includes(camera)
    ? state.player.camerasViewed
    : [...state.player.camerasViewed, camera];
  return { ...state, night, player: { ...state.player, camerasViewed: viewed } };
}

export function pressMonitor(state: SessionState, content: GameContent): SessionState {
  if (!inLocation(state, 'noc')) return state;
  const night = toggleMonitor(state.night);
  return night.monitorOpen
    ? viewCamera({ ...state, night }, content, night.camera)
    : { ...state, night };
}

export function pressDoor(state: SessionState, side: DoorSide): SessionState {
  return inLocation(state, 'noc') ? { ...state, night: toggleDoor(state.night, side) } : state;
}

export function pressLight(state: SessionState, side: DoorSide): SessionState {
  return inLocation(state, 'noc') ? { ...state, night: toggleLight(state.night, side) } : state;
}

export function openBackupConsole(state: SessionState): SessionState {
  return inLocation(state, 'noc') ? { ...state, backup: openConsole(state.backup) } : state;
}

export function rerunBackupJob(
  state: SessionState,
  content: GameContent,
  jobId: string,
): SessionState {
  if (!inLocation(state, 'noc')) return state;
  return { ...state, backup: rerunJob(openConsole(state.backup), content.backup, jobId) };
}

export function reviewAccess(state: SessionState): SessionState {
  return inLocation(state, 'noc') ? { ...state, itsm: reviewAccessLog(state.itsm) } : state;
}

export function submitTicket(
  state: SessionState,
  content: GameContent,
  draft: Omit<Ticket, 'priority' | 'scenarioId'>,
): SessionState {
  if (!inLocation(state, 'noc')) return state;
  const result = fileTicket(state.itsm, content.itsm, { ...draft, scenarioId: INCIDENT_SCENARIO });
  const next = { ...state, itsm: result.state };
  return result.correct ? next : withMistake(next, 'badge-0213', 'ticket-wrong-priority');
}

// ——— Pasillo frío: cámara térmica, baldosas y paneles ———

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

export function pressSlot(state: SessionState, rackIndex: number, level: number): SessionState {
  if (!inLocation(state, 'cold-aisle')) return state;
  const result = toggleBlank(state.thermalRow, rackIndex, level);
  if (!result.changed && result.reason === 'fixed-panel') {
    return withMistake(state, 'cooling-round', 'fixed-panel');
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
  return result.mistake ? withMistake(next, 'utility-outage', result.mistake) : next;
}

export function pressAts(state: SessionState, mode: AtsMode): SessionState {
  if (!inLocation(state, 'electrical-room')) return state;
  const result = setAtsMode(state.power, mode);
  const next = { ...state, power: result.state };
  return result.mistake ? withMistake(next, 'utility-outage', result.mistake) : next;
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
