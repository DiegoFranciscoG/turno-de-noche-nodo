import { mulberry32Step } from './seed';

/**
 * La amenaza nocturna: recorre el edificio por un grafo de salas con azar determinista.
 * La energía ya no vive aquí (ver power.ts): la noche recibe del entorno si hay apagón, cuánta
 * agresividad aplicar (según la tensión y la dificultad) y en qué sala está el jugador.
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

/** Consumo de los sistemas del NOC que maneja el jugador (sale del UPS durante un corte). */
export interface NocLoadParams {
  readonly monitorKw: number;
  readonly doorKw: number;
  readonly doorLightKw: number;
}

export interface ThreatParams {
  readonly startRoom: string;
  readonly activeFromHour: number;
  readonly moveEverySeconds: number;
  /** Probabilidad base de moverse en cada oportunidad, por hora de juego desde el inicio. */
  readonly aggressionByHour: readonly number[];
  readonly attackDelaySeconds: number;
  readonly doorWaitSeconds: number;
  readonly blackoutAttackSeconds: number;
}

export interface NightParams {
  readonly startHour: number;
  readonly hours: number;
  readonly realSecondsPerGameHour: number;
  readonly noc: NocLoadParams;
  readonly threat: ThreatParams;
  readonly rooms: readonly NightRoom[];
  readonly edges: readonly ThreatEdge[];
}

export type NightStatus = 'playing' | 'won' | 'lost';

export interface NightState {
  readonly elapsedSeconds: number;
  readonly monitorOpen: boolean;
  readonly camera: string;
  /** `true` = puerta cerrada. */
  readonly doors: Readonly<Record<DoorSide, boolean>>;
  readonly lights: Readonly<Record<DoorSide, boolean>>;
  readonly blackout: boolean;
  readonly threatRoom: string;
  readonly threatInRoomSeconds: number;
  /** Segundos que el jugador lleva en la misma sala que la amenaza (fuera del NOC). */
  readonly contactSeconds: number;
  readonly nextMoveAt: number;
  readonly status: NightStatus;
  readonly rngState: number;
  /** Último movimiento de la amenaza (para sonidos y subtítulos). */
  readonly lastMove: { readonly from: string; readonly to: string; readonly at: number } | null;
}

export interface NightEnvironment {
  readonly blackout: boolean;
  /** Multiplica la agresividad base (tensión × dificultad). */
  readonly aggressionFactor: number;
  /** Sala donde está el jugador si salió del NOC; `null` si está en el NOC. */
  readonly playerRoom: string | null;
  /** Con luz la amenaza duerme: no se mueve ni ataca (salvo en un apagón). */
  readonly dormant?: boolean | undefined;
}

export const CALM_ENVIRONMENT: NightEnvironment = {
  blackout: false,
  aggressionFactor: 1,
  playerRoom: null,
};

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
    monitorOpen: false,
    camera: firstCamera,
    doors: { left: false, right: false },
    lights: { left: false, right: false },
    blackout: false,
    threatRoom: params.threat.startRoom,
    threatInRoomSeconds: 0,
    contactSeconds: 0,
    nextMoveAt: params.threat.activeFromHour * params.realSecondsPerGameHour,
    status: 'playing',
    rngState: seed >>> 0,
    lastMove: null,
  };
}

/** Carga de monitor, puertas y luces del NOC. */
export function nocLoadKw(state: NightState, noc: NocLoadParams): number {
  if (state.blackout) return 0;
  const doors = Number(state.doors.left) + Number(state.doors.right);
  const lights = Number(state.lights.left) + Number(state.lights.right);
  return (state.monitorOpen ? noc.monitorKw : 0) + doors * noc.doorKw + lights * noc.doorLightKw;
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

function firstDoorRoom(params: NightParams): string {
  const door = params.rooms.find((room) => room.door !== null);
  if (!door) throw new RangeError('La noche necesita al menos una puerta');
  return door.id;
}

/** Avanza la simulación `dtSeconds` segundos reales con el entorno indicado. */
export function advanceNight(
  state: NightState,
  params: NightParams,
  dtSeconds: number,
  env: NightEnvironment = CALM_ENVIRONMENT,
): NightState {
  if (state.status !== 'playing' || dtSeconds <= 0) return state;
  const elapsedSeconds = state.elapsedSeconds + dtSeconds;
  let next: NightState = {
    ...state,
    elapsedSeconds,
    threatInRoomSeconds: state.threatInRoomSeconds + dtSeconds,
  };

  // Apagón: se apaga todo, las cerraduras magnéticas se liberan y la amenaza va por el jugador.
  if (env.blackout && !state.blackout) {
    next = {
      ...next,
      blackout: true,
      monitorOpen: false,
      doors: { left: false, right: false },
      lights: { left: false, right: false },
    };
    next = {
      ...moveThreat(next, env.playerRoom ?? firstDoorRoom(params)),
      nextMoveAt: Number.POSITIVE_INFINITY,
    };
  } else if (!env.blackout && state.blackout) {
    next = {
      ...next,
      blackout: false,
      nextMoveAt: elapsedSeconds + params.threat.moveEverySeconds,
    };
  }

  if (elapsedSeconds >= params.hours * params.realSecondsPerGameHour) {
    return { ...next, status: 'won' };
  }

  if (env.dormant && !next.blackout) {
    return { ...next, threatInRoomSeconds: 0, contactSeconds: 0 };
  }

  // Fuera del NOC no hay puertas: si el jugador y la amenaza coinciden en una sala, ella
  // acecha y ataca al cumplirse el plazo, contado desde el encuentro (nunca desde antes):
  // el jugador siempre tiene ese tiempo para huir. Dormida (antes de su hora) no ataca.
  const awake = elapsedSeconds >= params.threat.activeFromHour * params.realSecondsPerGameHour;
  if (env.playerRoom !== null && next.threatRoom === env.playerRoom) {
    const contactSeconds = state.contactSeconds + dtSeconds;
    next = { ...next, contactSeconds };
    const limit = next.blackout
      ? params.threat.blackoutAttackSeconds
      : params.threat.attackDelaySeconds;
    return awake && contactSeconds >= limit ? { ...next, status: 'lost' } : next;
  }
  if (next.contactSeconds !== 0) next = { ...next, contactSeconds: 0 };

  const room = roomById(params, next.threatRoom);
  if (room.door !== null && env.playerRoom === null) {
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

  // Jugador fuera del NOC: la figura puede esperar junto a una puerta, pero el plazo de ataque
  // empieza a contar recién cuando el jugador vuelve (así siempre tiene tiempo de reaccionar).
  if (room.door !== null && env.playerRoom !== null) next = { ...next, threatInRoomSeconds: 0 };

  if (next.blackout || elapsedSeconds < next.nextMoveAt) return next;

  const nextMoveAt = next.nextMoveAt + params.threat.moveEverySeconds;
  // No se mueve mientras el jugador la observa en la cámara.
  if (isThreatWatched(next, params)) return { ...next, nextMoveAt };

  const hour = Math.min(gameHourIndex(next, params), params.threat.aggressionByHour.length - 1);
  const aggression = Math.min(
    1,
    (params.threat.aggressionByHour[hour] ?? 0) * env.aggressionFactor,
  );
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

export function closeMonitor(state: NightState): NightState {
  return state.monitorOpen ? { ...state, monitorOpen: false } : state;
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
