/**
 * Respaldo nocturno y regla 3-2-1 (F41): tres copias, en dos tipos de medio, una fuera del sitio.
 * Se cuentan solo las copias cuya última tarea terminó bien.
 */

export type BackupMedia = 'disco' | 'cinta' | 'nube';

export interface BackupJob {
  readonly id: string;
  readonly label: string;
  readonly media: BackupMedia;
  readonly offsite: boolean;
  /** `false` si la tarea de esta noche falló. */
  readonly okTonight: boolean;
  readonly rerunMinutes: number;
  readonly failure: string | null;
  /** La copia necesita el enlace de red del servidor de respaldo (cable del rack). */
  readonly needsLink?: boolean | undefined;
}

export interface BackupParams {
  readonly jobs: readonly BackupJob[];
}

export interface BackupState {
  readonly consoleOpened: boolean;
  readonly ok: Readonly<Record<string, boolean>>;
  /** Tareas reintentándose: minutos que faltan para terminar. */
  readonly running: Readonly<Record<string, number>>;
  /** Enlace de red del servidor de respaldo (el cable del rack está conectado). */
  readonly linkUp: boolean;
}

export interface Rule321 {
  readonly copies: number;
  readonly media: number;
  readonly offsite: number;
  readonly met: boolean;
}

export function createBackup(params: BackupParams): BackupState {
  return {
    consoleOpened: false,
    ok: Object.fromEntries(params.jobs.map((job) => [job.id, job.okTonight])),
    running: {},
    linkUp: !params.jobs.some((job) => job.needsLink),
  };
}

/** Reconecta el cable de red del servidor de respaldo. */
export function connectLink(state: BackupState): BackupState {
  return state.linkUp ? state : { ...state, linkUp: true };
}

/** ¿La tarea depende de la red y la red está caída? */
export function blockedByLink(state: BackupState, params: BackupParams, jobId: string): boolean {
  const job = params.jobs.find((candidate) => candidate.id === jobId);
  return job?.needsLink === true && !state.linkUp;
}

export function evaluateRule321(state: BackupState, params: BackupParams): Rule321 {
  const good = params.jobs.filter((job) => state.ok[job.id]);
  const copies = good.length;
  const media = new Set(good.map((job) => job.media)).size;
  const offsite = good.filter((job) => job.offsite).length;
  return { copies, media, offsite, met: copies >= 3 && media >= 2 && offsite >= 1 };
}

export function openConsole(state: BackupState): BackupState {
  return state.consoleOpened ? state : { ...state, consoleOpened: true };
}

/** Reintenta una tarea fallida; tarda lo que indique su `rerunMinutes`. */
export function rerunJob(state: BackupState, params: BackupParams, jobId: string): BackupState {
  const job = params.jobs.find((candidate) => candidate.id === jobId);
  if (!job) throw new RangeError(`Tarea de respaldo desconocida: ${jobId}`);
  if (state.ok[jobId] || state.running[jobId] !== undefined) return state;
  return { ...state, running: { ...state.running, [jobId]: job.rerunMinutes } };
}

export function advanceBackup(state: BackupState, dtMinutes: number): BackupState {
  const entries = Object.entries(state.running);
  if (entries.length === 0 || dtMinutes <= 0) return state;
  const running: Record<string, number> = {};
  const ok: Record<string, boolean> = { ...state.ok };
  for (const [id, left] of entries) {
    const remaining = left - dtMinutes;
    if (remaining <= 0) ok[id] = true;
    else running[id] = remaining;
  }
  return { ...state, ok, running };
}
