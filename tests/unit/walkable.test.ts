import { describe, expect, it } from 'vitest';
import {
  canStand,
  routeTo,
  SEAT,
  slide,
  zoneAt,
  type Destination,
  type Point,
} from '../../src/app/walkable';
import type { DoorSide } from '../../src/sim/night';

const RADIUS = 0.25;
const OPEN = new Set<DoorSide>();

/** Recorre cada tramo cada 10 cm: el cuerpo del operador tiene que caber en todo el camino. */
function walkable(path: readonly Point[], closed: ReadonlySet<DoorSide>): boolean {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    if (!a || !b) return false;
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1));
    for (let s = 0; s <= steps; s++) {
      const point = { x: a.x + ((b.x - a.x) * s) / steps, z: a.z + ((b.z - a.z) * s) / steps };
      if (!canStand(point, RADIUS, closed)) return false;
    }
  }
  return true;
}

describe('plano caminable del Nodo', () => {
  it('cada punto cae en su zona; el escritorio y los racks no se pisan', () => {
    expect(zoneAt(SEAT)).toBe('noc');
    expect(zoneAt({ x: 0, z: -5.6 })).toBe('cold-aisle');
    expect(zoneAt({ x: -5, z: -2.5 })).toBe('row-c');
    expect(zoneAt({ x: 11.4, z: -6.4 })).toBe('electrical-room');
    expect(zoneAt({ x: 13, z: 0.9 })).toBe('reception');
    expect(zoneAt({ x: -5, z: 0.3 })).toBe('left-door');
    expect(zoneAt({ x: 4, z: 0.9 })).toBe('right-door');
    expect(zoneAt({ x: 8, z: 0.9 })).toBe('service-corridor');
    expect(zoneAt({ x: 0, z: 0.4 })).toBeNull();
    expect(zoneAt({ x: -1.6, z: -6 })).toBeNull();
  });

  it('una puerta cerrada del NOC no se atraviesa', () => {
    const doorway = { x: -3, z: 0.8 };
    expect(canStand(doorway, RADIUS, OPEN)).toBe(true);
    expect(canStand(doorway, RADIUS, new Set<DoorSide>(['left']))).toBe(false);
  });

  it('al chocar contra una pared el operador se desliza a lo largo de ella', () => {
    const from = { x: 0, z: 2.5 };
    const into = { x: 0.3, z: 3.2 };
    const result = slide(from, into, RADIUS, OPEN);
    expect(result).toEqual({ x: 0.3, z: 2.5 });
    expect(slide(from, { x: 0, z: 2.6 }, RADIUS, OPEN)).toEqual({ x: 0, z: 2.6 });
  });

  it('hay camino caminable a cada destino desde el escritorio', () => {
    const destinations: Destination[] = ['cold-aisle', 'electrical-room', 'noc', 'reception'];
    for (const destination of destinations) {
      const path = routeTo(SEAT, destination, OPEN);
      expect(path, destination).not.toBeNull();
      expect(walkable(path ?? [], OPEN), destination).toBe(true);
    }
    const back = routeTo({ x: 11.4, z: -6.4 }, 'noc', OPEN);
    expect(back?.at(-1)).toEqual(SEAT);
    expect(walkable(back ?? [], OPEN)).toBe(true);
  });

  it('la puerta de vidrio del NOC lleva directo a la sala de cómputo, aun con las otras cerradas', () => {
    const both = new Set<DoorSide>(['left', 'right']);
    const path = routeTo(SEAT, 'cold-aisle', both);
    expect(path).not.toBeNull();
    expect(walkable(path ?? [], both)).toBe(true);
    // No usa las puertas laterales: cruza la pared frontal del NOC (z = −1).
    expect(path?.some((point) => point.x < -3 || point.x > 3.2)).toBe(false);
    expect(zoneAt({ x: 2.4, z: -1.0 })).toBe('noc');
  });
});

/** Camina la ruta como la vista: 3 m/s, cuadros de 16 ms, deslizándose contra las paredes. */
function follow(path: Point[], closed: ReadonlySet<DoorSide>, radius: number): Point {
  let position = path[0] ?? SEAT;
  const queue = [...path];
  for (let frame = 0; frame < 60 * 30 && queue.length > 0; frame++) {
    const target = queue[0];
    if (!target) break;
    const dx = target.x - position.x;
    const dz = target.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.18) {
      queue.shift();
      continue;
    }
    const step = Math.min(3 * 0.016, distance);
    position = slide(
      position,
      { x: position.x + (dx / distance) * step, z: position.z + (dz / distance) * step },
      radius,
      closed,
    );
  }
  return position;
}

describe('caminar solo con "Ir a"', () => {
  it('el operador (radio 0,26 m) llega a cada destino sin quedarse trabado', () => {
    const cases: ReadonlyArray<readonly [Point, Destination, string]> = [
      [SEAT, 'cold-aisle', 'cold-aisle'],
      [SEAT, 'electrical-room', 'electrical-room'],
      [{ x: 11.4, z: -6.4 }, 'noc', 'noc'],
      [{ x: 0, z: -5.6 }, 'electrical-room', 'electrical-room'],
      [SEAT, 'reception', 'reception'],
      [{ x: 11.4, z: -6.4 }, 'reception', 'reception'],
    ];
    for (const [from, destination, zone] of cases) {
      const path = routeTo(from, destination, OPEN) ?? [];
      const end = follow(path, OPEN, 0.26);
      expect(zoneAt(end), `${destination} terminó en ${JSON.stringify(end)}`).toBe(zone);
    }
  });
});
