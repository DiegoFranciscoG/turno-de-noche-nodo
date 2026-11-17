import { mulberry32Step } from './seed';

/**
 * Noche de supervivencia en el NOC (prototipo 3D de la fase 1).
 * Simulación pura y determinista: el mismo estado y las mismas acciones dan el mismo resultado.
 * La capa 3D solo dibuja este estado; aquí no hay nada de Three.js ni del DOM.
 */

export type DoorSide = 'left' | 'right';

export interface NightRoom {
  readonly id: string;
  readonly label: string;
  /** Cámara que vigila la sala; `null` en las puertas (se ven mirando y con la luz). */
  readonly camera: string | null;
  readonly door: DoorSide | null;
}

export interface ThreatEdge {
  readonly from: string;
  readonly to: string;
  readonly weight: number;
}

export interface UpsParams {
  /** Energía útil de las baterías del UPS del NOC. */
  readonly usableEnergyKWh: number;
  readonly baseLoadKw: number;
  readonly monitorKw: number;
  readonly doorKw: number;
  readonly doorLightKw: number;
}

export interface ThreatParams {
  readonly startRoom: string;
  readonly activeFromHour: number;
  readonly moveEverySeconds: number;
  /** Probabilidad de moverse en cada oportunidad, por hora de juego desde el inicio. */
  readonly aggressionByHour: readonly number[];
  readonly attackDelaySeconds: number;
  readonly doorWaitSeconds: number;
  readonly blackoutAttackSeconds: number;
}

export interface NightParams {
  readonly startHour: number;
  readonly hours: number;
  readonly realSecondsPerGameHour: number;
  readonly ups: UpsParams;
  readonly threat: ThreatParams;
  readonly rooms: readonly NightRoom[];
  readonly edges: readonly ThreatEdge[];
}

export type NightStatus = 'playing' | 'won' | 'lost';

export interface NightState {
  readonly elapsedSeconds: number;
  readonly energyKWh: number;
  readonly monitorOpen: boolean;
  readonly camera: string;
  /** `true` = puerta cerrada. */
  readonly doors: Readonly<Record<DoorSide, boolean>>;
  readonly lights: Readonly<Record<DoorSide, boolean>>;
  readonly blackout: boolean;
  readonly threatRoom: string;
  readonly threatInRoomSeconds: number;
  readonly nextMoveAt: number;
  readonly status: NightStatus;
  readonly rngState: number;
  /** Último movimiento de la amenaza (para sonidos y subtítulos). */
  readonly lastMove: { readonly from: string; readonly to: string; readonly at: number } | null;
}

function roomById(params: NightParams, id: string): NightRoom {
  const room = params.rooms.find((candidate) => candidate.id === id);
  if (!room) throw new RangeError(`Sala desconocida: ${id}`);
  return room;
}

export function createNight(params: NightParams, seed: number): NightState {
  const firstCamera = params.rooms.find((room) => room.camera !== null)?.camera;
  if (!firstCamera) throw new RangeError('La noche necesita al menos una cámara');
  roomById(params, params.threat.startRoom);
  return {
    elapsedSeconds: 0,
    energyKWh: params.ups.usableEnergyKWh,
    monitorOpen: false,
    camera: firstCamera,
    doors: { left: false, right: false },
    lights: { left: false, right: false },
    blackout: false,
    threatRoom: params.threat.startRoom,
    threatInRoomSeconds: 0,
    nextMoveAt: params.threat.activeFromHour * params.realSecondsPerGameHour,
    status: 'playing',
    rngState: seed >>> 0,
    lastMove: null,
  };
}

/** Carga eléctrica actual del NOC: lo que el jugador enciende consume batería. */
export function loadKw(state: NightState, ups: UpsParams): number {
  if (state.blackout) return 0;
  const doors = Number(state.doors.left) + Number(state.doors.right);
  const lights = Number(state.lights.left) + Number(state.lights.right);
  return (
    ups.baseLoadKw +
    (state.monitorOpen ? ups.monitorKw : 0) +
    doors * ups.doorKw +
    lights * ups.doorLightKw
  );
}

/** Autonomía del UPS en horas de juego con la carga actual (energía / potencia). */
export function autonomyHours(state: NightState, ups: UpsParams): number {
  const load = loadKw(state, ups);
  return load > 0 ? state.energyKWh / load : Number.POSITIVE_INFINITY;
}

export function batteryPercent(state: NightState, ups: UpsParams): number {
  return Math.max(0, (state.energyKWh / ups.usableEnergyKWh) * 100);
}

/** Hora del reloj del turno, en minutos desde la medianoche (puede pasar de 24 h). */
export function clockMinutes(state: NightState, params: NightParams): number {
  return params.startHour * 60 + (state.elapsedSeconds * 60) / params.realSecondsPerGameHour;
}

export function gameHourIndex(state: NightState, params: NightParams): number {
  return Math.floor(state.elapsedSeconds / params.realSecondsPerGameHour);
}

/** ¿El jugador está mirando, en el monitor, la sala donde está la amenaza? */
export function isThreatWatched(state: NightState, params: NightParams): boolean {
  const room = roomById(params, state.threatRoom);
  return state.monitorOpen && room.camera !== null && room.camera === state.camera;
}

function pickEdge(params: NightParams, from: string, roll: number): string | null {
  const options = params.edges.filter((edge) => edge.from === from && edge.weight > 0);
  const total = options.reduce((sum, edge) => sum + edge.weight, 0);
  if (total <= 0) return null;
  let threshold = roll * total;
  for (const edge of options) {
    threshold -= edge.weight;
    if (threshold < 0) return edge.to;
  }
  return options[options.length - 1]?.to ?? null;
}

function moveThreat(state: NightState, to: string): NightState {
  return {
    ...state,
    threatRoom: to,
    threatInRoomSeconds: 0,
    lastMove: { from: state.threatRoom, to, at: state.elapsedSeconds },
  };
}

/** Puerta más cercana para el ataque durante el apagón (la primera puerta definida). */
function firstDoorRoom(params: NightParams): string {
  const door = params.rooms.find((room) => room.door !== null);
  if (!door) throw new RangeError('La noche necesita al menos una puerta');
  return door.id;
}

/** Avanza la simulación `dtSeconds` segundos reales. */
export function advanceNight(
  state: NightState,
  params: NightParams,
  dtSeconds: number,
): NightState {
  if (state.status !== 'playing' || dtSeconds <= 0) return state;
  const elapsedSeconds = state.elapsedSeconds + dtSeconds;
  const drained = (loadKw(state, params.ups) * dtSeconds) / params.realSecondsPerGameHour;
  const energyKWh = Math.max(0, state.energyKWh - drained);
  let next: NightState = {
    ...state,
    elapsedSeconds,
    energyKWh,
    threatInRoomSeconds: state.threatInRoomSeconds + dtSeconds,
  };

  // Apagón: el UPS se agota, se apaga todo y las cerraduras magnéticas quedan liberadas.
  if (energyKWh <= 0 && !state.blackout) {
    next = {
      ...next,
      blackout: true,
      monitorOpen: false,
      doors: { left: false, right: false },
      lights: { left: false, right: false },
    };
    const door = firstDoorRoom(params);
    next = { ...moveThreat(next, door), nextMoveAt: Number.POSITIVE_INFINITY };
  }

  if (elapsedSeconds >= params.hours * params.realSecondsPerGameHour) {
    return { ...next, status: 'won' };
  }

  const room = roomById(params, next.threatRoom);
  if (room.door !== null) {
    if (next.blackout) {
      return next.threatInRoomSeconds >= params.threat.blackoutAttackSeconds
        ? { ...next, status: 'lost' }
        : next;
    }
    const closed = next.doors[room.door];
    if (!closed && next.threatInRoomSeconds >= params.threat.attackDelaySeconds) {
      return { ...next, status: 'lost' };
    }
    if (closed && next.threatInRoomSeconds >= params.threat.doorWaitSeconds) {
      return {
        ...moveThreat(next, params.threat.startRoom),
        nextMoveAt: elapsedSeconds + params.threat.moveEverySeconds,
      };
    }
    return next;
  }

  if (next.blackout || elapsedSeconds < next.nextMoveAt) return next;

  const nextMoveAt = next.nextMoveAt + params.threat.moveEverySeconds;
  // No se mueve mientras el jugador la observa en la cámara.
  if (isThreatWatched(next, params)) return { ...next, nextMoveAt };

  const hour = Math.min(gameHourIndex(next, params), params.threat.aggressionByHour.length - 1);
  const aggression = params.threat.aggressionByHour[hour] ?? 0;
  const roll = mulberry32Step(next.rngState);
  if (roll.value >= aggression) return { ...next, nextMoveAt, rngState: roll.state };
  const pick = mulberry32Step(roll.state);
  const to = pickEdge(params, next.threatRoom, pick.value);
  const moved = to ? moveThreat(next, to) : next;
  return { ...moved, nextMoveAt, rngState: pick.state };
}

function whilePlaying(state: NightState, change: () => NightState): NightState {
  return state.status !== 'playing' || state.blackout ? state : change();
}

export function toggleMonitor(state: NightState): NightState {
  return whilePlaying(state, () => ({ ...state, monitorOpen: !state.monitorOpen }));
}

export function selectCamera(state: NightState, params: NightParams, camera: string): NightState {
  if (!params.rooms.some((room) => room.camera === camera)) {
    throw new RangeError(`Cámara desconocida: ${camera}`);
  }
  return whilePlaying(state, () => ({ ...state, camera, monitorOpen: true }));
}

export function toggleDoor(state: NightState, side: DoorSide): NightState {
  return whilePlaying(state, () => ({
    ...state,
    doors: { ...state.doors, [side]: !state.doors[side] },
  }));
}

export function toggleLight(state: NightState, side: DoorSide): NightState {
  return whilePlaying(state, () => ({
    ...state,
    lights: { ...state.lights, [side]: !state.lights[side] },
  }));
}

/** ¿La amenaza está en esa puerta? (se ve si el jugador enciende la luz de ese lado). */
export function threatAtDoor(state: NightState, params: NightParams, side: DoorSide): boolean {
  return roomById(params, state.threatRoom).door === side;
}
