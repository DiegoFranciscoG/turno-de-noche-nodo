import type { DoorSide } from '../sim/night';

/**
 * Plano caminable del Nodo Tomebamba (metros; X a la derecha, Z hacia el NOC). Son rectángulos
 * que se tocan en las puertas y pasillos: el jugador puede estar donde cae dentro de alguno.
 * Cada zona coincide con una sala de la simulación de la amenaza (o con el NOC). Módulo puro:
 * la escena 3D lo usa para mover al operador y las pruebas lo verifican sin navegador.
 */

export type ZoneId =
  | 'noc'
  | 'left-door'
  | 'right-door'
  | 'service-corridor'
  | 'reception'
  | 'electrical-room'
  | 'row-c'
  | 'cold-aisle';

export interface Point {
  readonly x: number;
  readonly z: number;
}

interface Area {
  readonly zone: ZoneId;
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
  /** Vano de una puerta del NOC: deja de ser caminable si esa puerta está cerrada. */
  readonly door?: DoorSide;
}

/** El orden importa: las zonas más específicas van primero (el pasillo frío antes que la sala). */
const AREAS: readonly Area[] = [
  // NOC, alrededor del escritorio (x −1,5 a 1,5; z −0,1 a 0,9).
  { zone: 'noc', x0: -2.85, x1: 2.85, z0: 0.95, z1: 2.85 },
  { zone: 'noc', x0: -2.85, x1: -1.55, z0: -0.85, z1: 0.95 },
  { zone: 'noc', x0: 1.55, x1: 2.85, z0: -0.85, z1: 0.95 },
  { zone: 'noc', x0: -2.85, x1: 2.85, z0: -0.85, z1: -0.15 },
  { zone: 'noc', x0: -3.2, x1: -2.8, z0: 0.3, z1: 1.3, door: 'left' },
  { zone: 'noc', x0: 2.8, x1: 3.2, z0: 0.3, z1: 1.3, door: 'right' },
  // Puerta de vidrio del NOC a la sala de cómputo (siempre abre con la tarjeta del operador).
  { zone: 'noc', x0: 1.85, x1: 2.95, z0: -1.35, z1: -0.8 },
  // Pasillo izquierdo (afuera de la puerta izquierda) y su puerta a la sala de cómputo.
  { zone: 'left-door', x0: -7.45, x1: -3.15, z0: -0.9, z1: 1.45 },
  { zone: 'row-c', x0: -6.7, x1: -5.7, z0: -1.35, z1: -0.85 },
  // Sala de cómputo: el pasillo frío entre las filas C y D, y el resto alrededor de los racks.
  { zone: 'cold-aisle', x0: -0.95, x1: 0.95, z0: -10.3, z1: -4.1 },
  { zone: 'row-c', x0: -7.85, x1: 7.85, z0: -4.1, z1: -1.25 },
  { zone: 'row-c', x0: -7.85, x1: 7.85, z0: -15.85, z1: -10.3 },
  { zone: 'row-c', x0: -7.85, x1: -2.25, z0: -10.3, z1: -4.1 },
  { zone: 'row-c', x0: 2.25, x1: 7.85, z0: -10.3, z1: -4.1 },
  // Paso de la sala de cómputo a la sala eléctrica y la sala eléctrica (sin el UPS ni las baterías).
  { zone: 'electrical-room', x0: 7.7, x1: 8.3, z0: -8.7, z1: -7.3 },
  { zone: 'electrical-room', x0: 8.15, x1: 14.1, z0: -10.9, z1: -3.15 },
  { zone: 'electrical-room', x0: 14.1, x1: 14.85, z0: -6.15, z1: -3.15 },
  // Recepción (conecta con la sala eléctrica por su lado sur) y pasillo de servicio.
  { zone: 'reception', x0: 12.2, x1: 14.0, z0: -3.3, z1: -2.8 },
  { zone: 'reception', x0: 12.15, x1: 17.85, z0: -2.95, z1: 3.1 },
  { zone: 'service-corridor', x0: 11.75, x1: 12.3, z0: 0.35, z1: 1.45 },
  { zone: 'service-corridor', x0: 5.0, x1: 11.95, z0: 0.32, z1: 1.48 },
  { zone: 'right-door', x0: 3.15, x1: 5.0, z0: 0.32, z1: 1.48 },
];

function inside(area: Area, x: number, z: number): boolean {
  return x >= area.x0 && x <= area.x1 && z >= area.z0 && z <= area.z1;
}

function open(area: Area, closed: ReadonlySet<DoorSide>): boolean {
  return area.door === undefined || !closed.has(area.door);
}

/** Zona en la que cae un punto, o `null` si está fuera del plano caminable. */
export function zoneAt(point: Point): ZoneId | null {
  return AREAS.find((area) => inside(area, point.x, point.z))?.zone ?? null;
}

/** ¿Cabe un cuerpo de radio `radius` en ese punto? (puertas cerradas incluidas). */
export function canStand(point: Point, radius: number, closed: ReadonlySet<DoorSide>): boolean {
  const probes: readonly Point[] = [
    point,
    { x: point.x + radius, z: point.z },
    { x: point.x - radius, z: point.z },
    { x: point.x, z: point.z + radius },
    { x: point.x, z: point.z - radius },
  ];
  return probes.every((probe) =>
    AREAS.some((area) => open(area, closed) && inside(area, probe.x, probe.z)),
  );
}

/**
 * Mueve de `from` hacia `to` sin atravesar paredes: si el paso completo choca, intenta
 * deslizarse solo en X o solo en Z (así se "resbala" a lo largo de la pared).
 */
export function slide(
  from: Point,
  to: Point,
  radius: number,
  closed: ReadonlySet<DoorSide>,
): Point {
  if (canStand(to, radius, closed)) return to;
  const alongX = { x: to.x, z: from.z };
  if (canStand(alongX, radius, closed)) return alongX;
  const alongZ = { x: from.x, z: to.z };
  if (canStand(alongZ, radius, closed)) return alongZ;
  return from;
}

// ——— Rutas para "Ir a" (caminar solo, accesible con teclado) ———

const WAYPOINTS = {
  seat: { x: 0, z: 1.6 },
  nocBackLeft: { x: -2.3, z: 1.6 },
  nocBackRight: { x: 2.3, z: 1.6 },
  nocLeft: { x: -2.3, z: 0.8 },
  nocRight: { x: 2.3, z: 0.8 },
  nocFront: { x: 2.35, z: -0.45 },
  hallDoor: { x: 2.35, z: -1.7 },
  leftDoor: { x: -3.7, z: 0.7 },
  leftPassage: { x: -6.2, z: 0.3 },
  leftHall: { x: -6.2, z: -1.1 },
  hallWest: { x: -6.2, z: -2.8 },
  hallFront: { x: 0, z: -2.8 },
  coldAisle: { x: 0, z: -5.6 },
  hallEast: { x: 5.0, z: -2.8 },
  hallEastMid: { x: 5.0, z: -8.0 },
  electricalDoor: { x: 8.0, z: -8.0 },
  electrical: { x: 11.4, z: -6.4 },
  rightDoor: { x: 3.8, z: 0.9 },
  corridor: { x: 8.0, z: 0.9 },
  corridorEnd: { x: 11.6, z: 0.9 },
  reception: { x: 13.2, z: 0.9 },
  /** Frente al mostrador de la garita, donde está el libro de ingreso. */
  receptionDesk: { x: 15.4, z: 2.5 },
  receptionSouth: { x: 13.2, z: -2.6 },
  electricalNorth: { x: 13.0, z: -4.2 },
} as const satisfies Record<string, Point>;

type Waypoint = keyof typeof WAYPOINTS;

/** Tramos caminables; los que cruzan una puerta del NOC dicen cuál. */
const LINKS: ReadonlyArray<readonly [Waypoint, Waypoint, DoorSide?]> = [
  ['seat', 'nocBackLeft'],
  ['nocBackLeft', 'nocLeft'],
  ['seat', 'nocBackRight'],
  ['nocBackRight', 'nocRight'],
  ['nocRight', 'nocFront'],
  ['nocFront', 'hallDoor'],
  ['hallDoor', 'hallFront'],
  ['hallDoor', 'hallEast'],
  ['nocLeft', 'leftDoor', 'left'],
  ['leftDoor', 'leftPassage'],
  ['leftPassage', 'leftHall'],
  ['leftHall', 'hallWest'],
  ['hallWest', 'hallFront'],
  ['hallFront', 'coldAisle'],
  ['hallFront', 'hallEast'],
  ['hallEast', 'hallEastMid'],
  ['hallEastMid', 'electricalDoor'],
  ['electricalDoor', 'electrical'],
  ['nocRight', 'rightDoor', 'right'],
  ['rightDoor', 'corridor'],
  ['corridor', 'corridorEnd'],
  ['corridorEnd', 'reception'],
  ['reception', 'receptionDesk'],
  ['reception', 'receptionSouth'],
  ['receptionSouth', 'electricalNorth'],
  ['electricalNorth', 'electrical'],
];

/** Destinos de "Ir a": el escritorio del NOC, el pasillo frío, la sala eléctrica y la garita. */
export type Destination = 'noc' | 'cold-aisle' | 'electrical-room' | 'reception';

const DESTINATION_POINT: Record<Destination, Waypoint> = {
  noc: 'seat',
  'cold-aisle': 'coldAisle',
  'electrical-room': 'electrical',
  reception: 'receptionDesk',
};

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/**
 * Camino de puntos desde la posición actual hasta el destino, por el tramo más corto que no
 * cruce una puerta cerrada. `null` si no hay paso (por ejemplo, con las dos puertas cerradas).
 */
export function routeTo(
  from: Point,
  destination: Destination,
  closed: ReadonlySet<DoorSide>,
): Point[] | null {
  const names = Object.keys(WAYPOINTS) as Waypoint[];
  const start = names.reduce((best, name) =>
    distance(WAYPOINTS[name], from) < distance(WAYPOINTS[best], from) ? name : best,
  );
  const goal = DESTINATION_POINT[destination];
  // Dijkstra sobre una veintena de puntos: suficiente y simple.
  const cost = new Map<Waypoint, number>([[start, 0]]);
  const previous = new Map<Waypoint, Waypoint>();
  const pending = new Set<Waypoint>(names);
  while (pending.size > 0) {
    let current: Waypoint | null = null;
    for (const name of pending) {
      const value = cost.get(name);
      if (value !== undefined && (current === null || value < (cost.get(current) ?? Infinity))) {
        current = name;
      }
    }
    if (current === null || current === goal) break;
    pending.delete(current);
    for (const [a, b, door] of LINKS) {
      if (door && closed.has(door)) continue;
      const next = a === current ? b : b === current ? a : null;
      if (!next || !pending.has(next)) continue;
      const total = (cost.get(current) ?? 0) + distance(WAYPOINTS[current], WAYPOINTS[next]);
      if (total < (cost.get(next) ?? Infinity)) {
        cost.set(next, total);
        previous.set(next, current);
      }
    }
  }
  if (!cost.has(goal)) return null;
  const path: Point[] = [];
  for (let step: Waypoint | undefined = goal; step; step = previous.get(step)) {
    path.unshift(WAYPOINTS[step]);
  }
  return path;
}

/** Punto del asiento del NOC (para sentarse al llegar). */
export const SEAT: Point = WAYPOINTS.seat;
