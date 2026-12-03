import type { Difficulty } from '../save/save-game';
import type { BackupParams } from '../sim/backup';
import type { Ticket } from '../sim/itsm';
import type { DoorSide, NightParams, NightState } from '../sim/night';
import type { AtsMode } from '../sim/power';
import type { ShiftEvent } from '../sim/shift';
import {
  answerExercise,
  askHint,
  connectCable,
  createSession,
  enterZone,
  markHandoverRead,
  markPlanZone,
  measureThermal,
  openBackupConsole,
  openPlan,
  pressAts,
  pressCircuit,
  pressDoor,
  pressLight,
  pressMonitor,
  pressSlot,
  pressTile,
  registerAtGate,
  rerunBackupJob,
  reviewAccess,
  sit,
  stand,
  submitTicket,
  tickSession,
  viewCamera,
  type GameContent,
  type LocationId,
  type SessionState,
} from './session';
import { Store } from './store';

export interface GameSettings {
  /** Sustos repentinos al perder (se pueden desactivar en la pantalla inicial). */
  readonly scares: boolean;
  readonly reduceMotion: boolean;
  readonly sound: boolean;
  /** Voz que lee diálogos e instrucciones. */
  readonly voice: boolean;
  readonly difficulty: Difficulty;
  /** Turno elegido en el menú: un capítulo de la campaña o el turno de práctica. */
  readonly shift: string;
}

/** intro → opening (cinemática) → playing → ended. */
export type GamePhase = 'intro' | 'opening' | 'playing' | 'ended';

export interface GameViewState {
  readonly phase: GamePhase;
  readonly seed: number;
  readonly seedCode: string;
  readonly settings: GameSettings;
  readonly session: SessionState;
  /** Atajo a `session.night` para la vista 3D. */
  readonly night: NightState;
  /** El reloj del turno se detiene mientras hay un diálogo abierto. */
  readonly paused: boolean;
  /** Eventos del turno producidos en la última actualización (misiones, pasos, pistas). */
  readonly events: readonly ShiftEvent[];
}

/** Paso fijo de la simulación: el resultado no depende de los FPS del dispositivo. */
export const FIXED_STEP_SECONDS = 0.1;
const MAX_FRAME_SECONDS = 0.25;

/** Une la sesión pura con el estado observable que leen la escena 3D y la interfaz. */
export class SessionController {
  readonly store: Store<GameViewState>;
  #content: GameContent;
  #accumulator = 0;

  constructor(content: GameContent, seed: number, seedCode: string, settings: GameSettings) {
    this.#content = content;
    const session = createSession(content, seed, settings.difficulty);
    this.store = new Store<GameViewState>({
      phase: 'intro',
      seed,
      seedCode,
      settings,
      session,
      night: session.night,
      paused: false,
      events: [],
    });
  }

  /** Contenido del turno en juego (la hoja de turno cambia; el edificio es el mismo). */
  get content(): GameContent {
    return this.#content;
  }

  /** Cambia de turno (un capítulo o la práctica) y deja la partida lista para empezar. */
  load(content: GameContent): void {
    this.#content = content;
    this.#accumulator = 0;
    this.store.update((state) => {
      const session = createSession(content, state.seed, state.settings.difficulty);
      return { ...state, phase: 'intro', session, night: session.night, paused: false, events: [] };
    });
  }

  get nightParams(): NightParams {
    return this.content.night;
  }

  get backupParams(): BackupParams {
    return this.content.backup;
  }

  updateSettings(patch: Partial<GameSettings>): void {
    this.store.update((state) => ({
      ...state,
      settings: { ...state.settings, ...patch },
      events: [],
    }));
  }

  /** Cinemática de apertura: el turno aún no corre. */
  beginOpening(): void {
    this.store.update((state) => ({ ...state, phase: 'opening', events: [] }));
  }

  start(): void {
    this.restart(this.store.state.seed, this.store.state.seedCode);
  }

  restart(seed: number, seedCode: string): void {
    this.#accumulator = 0;
    this.store.update((state) => {
      const session = createSession(this.content, seed, state.settings.difficulty);
      return {
        ...state,
        phase: 'playing',
        seed,
        seedCode,
        session,
        night: session.night,
        paused: false,
        events: [],
      };
    });
  }

  setPaused(paused: boolean): void {
    if (this.store.state.paused === paused) return;
    this.#accumulator = 0;
    this.store.update((state) => ({ ...state, paused, events: [] }));
  }

  /** Avanza con el tiempo real del cuadro, en pasos fijos. */
  tick(realSeconds: number): void {
    const state = this.store.state;
    if (state.phase !== 'playing' || state.paused) return;
    this.#accumulator += Math.min(Math.max(realSeconds, 0), MAX_FRAME_SECONDS);
    let session = state.session;
    const events: ShiftEvent[] = [];
    while (this.#accumulator >= FIXED_STEP_SECONDS && session.status === 'playing') {
      session = tickSession(session, this.content, FIXED_STEP_SECONDS);
      events.push(...session.shift.events);
      this.#accumulator -= FIXED_STEP_SECONDS;
    }
    if (session === state.session) return;
    const phase: GamePhase = session.status === 'playing' ? 'playing' : 'ended';
    this.store.update((current) => ({
      ...current,
      session,
      night: session.night,
      phase,
      events,
    }));
  }

  #act(change: (session: SessionState) => SessionState): void {
    this.store.update((state) => {
      if (state.phase !== 'playing') return state;
      const session = change(state.session);
      return session === state.session
        ? state
        : { ...state, session, night: session.night, events: [] };
    });
  }

  toggleMonitor(): void {
    this.#act((session) => pressMonitor(session, this.content));
  }

  selectCamera(camera: string): void {
    this.#act((session) => viewCamera(session, this.content, camera));
  }

  toggleDoor(side: DoorSide): void {
    this.#act((session) => pressDoor(session, side));
  }

  toggleLight(side: DoorSide): void {
    this.#act((session) => pressLight(session, side));
  }

  /** La escena 3D avisa cuando el jugador entra a otra zona. */
  enterZone(zone: LocationId): void {
    this.#act((session) => enterZone(session, zone));
  }

  sit(): void {
    this.#act((session) => sit(session));
  }

  stand(): void {
    this.#act((session) => stand(session));
  }

  markHandoverRead(): void {
    this.#act((session) => markHandoverRead(session));
  }

  answerExercise(exerciseId: string, optionId: string): void {
    this.#act((session) => answerExercise(session, this.content, exerciseId, optionId));
  }

  registerAtGate(): void {
    this.#act((session) => registerAtGate(session));
  }

  openPlan(): void {
    this.#act((session) => openPlan(session));
  }

  markPlanZone(letter: string, zoneId: string): void {
    this.#act((session) => markPlanZone(session, this.content, letter, zoneId));
  }

  connectCable(): void {
    this.#act((session) => connectCable(session));
  }

  measureThermal(): void {
    this.#act((session) => measureThermal(session));
  }

  pressTile(rackIndex: number): void {
    this.#act((session) => pressTile(session, this.content, rackIndex));
  }

  pressSlot(rackIndex: number, level: number): void {
    this.#act((session) => pressSlot(session, this.content, rackIndex, level));
  }

  pressCircuit(circuitId: string, on: boolean): void {
    this.#act((session) => pressCircuit(session, this.content, circuitId, on));
  }

  pressAts(mode: AtsMode): void {
    this.#act((session) => pressAts(session, this.content, mode));
  }

  openBackupConsole(): void {
    this.#act((session) => openBackupConsole(session));
  }

  rerunBackup(jobId: string): void {
    this.#act((session) => rerunBackupJob(session, this.content, jobId));
  }

  reviewAccessLog(): void {
    this.#act((session) => reviewAccess(session));
  }

  submitTicket(draft: Omit<Ticket, 'priority' | 'scenarioId'>): void {
    this.#act((session) => submitTicket(session, this.content, draft));
  }

  askHint(missionId: string): void {
    this.#act((session) => askHint(session, missionId));
  }
}
