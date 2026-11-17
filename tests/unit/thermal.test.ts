import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { evaluateInlets } from '../../src/sim/objectives';
import {
  blankAllHoles,
  countPerforated,
  openHoles,
  toggleBlank,
  toggleTile,
} from '../../src/sim/row';
import {
  coldAirReachLevels,
  declaredPowerKw,
  inletTemperatureC,
  rackPowerKw,
  surfaceTemperatureC,
  toSensorReading,
  type ThermalParams,
} from '../../src/sim/thermal';
import type { Rack, Row, Slot, TileKind } from '../../src/sim/types';

/** Parámetros con números redondos para poder verificar los cálculos a mano (T-03). */
const params: ThermalParams = {
  supplyAirC: 20,
  stratificationCPerLevel: 1,
  aboveThrowCPerLevel: 2,
  spillThrowLevels: 2,
  tileCapacityKw: 4,
  leakCPerKw: 1,
  leakRiseLevels: 1,
  surfaceSelfHeatingCPerKw: 3,
  sensorResolutionC: 0.1,
};

const server = (id: string, powerKw: number): Slot => ({ kind: 'server', id, powerKw });
const hidden = (id: string, powerKw: number): Slot => ({ kind: 'hidden', id, powerKw });
const hole = (blanked: boolean): Slot => ({ kind: 'empty', blanked });

const row: Row = {
  racks: [
    { id: 'R0', slots: [server('R0-0', 1), hole(false), server('R0-2', 1), hole(true)] },
    {
      id: 'R1',
      slots: [server('R1-0', 1), server('R1-1', 1), server('R1-2', 1), hidden('R1-3', 2)],
    },
  ],
  tiles: ['perforated', 'solid'],
};

describe('modelo térmico: casos calculados a mano (T-03)', () => {
  it('suma la carga real y la declarada por separado', () => {
    expect(rackPowerKw(row.racks[1] as Rack)).toBe(5);
    expect(declaredPowerKw(row.racks[1] as Rack)).toBe(3);
  });

  it('con baldosa propia y carga bajo la capacidad, el aire frío llega arriba', () => {
    expect(coldAirReachLevels(row, 0, params)).toBe(4);
  });

  it('sin baldosa propia solo llega el aire que se derrama desde el vecino', () => {
    expect(coldAirReachLevels(row, 1, params)).toBe(2);
  });

  it('con baldosa propia pero sobrecargada, el alcance se reduce (piso de 4·4/5)', () => {
    const own = { ...row, tiles: ['solid', 'perforated'] as TileKind[] };
    expect(coldAirReachLevels(own, 1, params)).toBe(3);
  });

  it('un hueco abierto recircula aire caliente hacia los niveles de arriba', () => {
    // 20 + 1·2 + recirculación del hueco del nivel 1 (1 °C/kW · 2 kW) = 24
    expect(inletTemperatureC(row, 0, 2, params)).toBe(24);
    expect(inletTemperatureC(row, 0, 0, params)).toBe(20);
  });

  it('por encima del alcance del aire frío la entrada se calienta', () => {
    expect(inletTemperatureC(row, 1, 1, params)).toBe(21);
    // 20 + 1·2 + 2·(2 − 2 + 1) = 24
    expect(inletTemperatureC(row, 1, 2, params)).toBe(24);
  });

  it('la cámara térmica delata el equipo oculto por su calor propio', () => {
    // entrada 20 + 3 + 2·2 = 27; superficie 27 + 3 °C/kW · 2 kW = 33
    expect(inletTemperatureC(row, 1, 3, params)).toBe(27);
    expect(surfaceTemperatureC(row, 1, 3, params)).toBe(33);
    expect(surfaceTemperatureC(row, 1, 2, params)).toBe(24);
  });

  it('las lecturas se redondean a la resolución del sensor', () => {
    expect(toSensorReading(24.349, params)).toBe(24.3);
    expect(toSensorReading(26.55, params)).toBe(26.6);
  });

  it('el objetivo solo cuenta servidores registrados', () => {
    const result = evaluateInlets(row, params, { min: 18, max: 23 });
    expect(result.readings.map((reading) => reading.serverId)).toEqual([
      'R0-0',
      'R0-2',
      'R1-0',
      'R1-1',
      'R1-2',
    ]);
    expect(result.outOfRange).toBe(2);
    expect(result.met).toBe(false);
  });

  it('rechaza índices fuera de la fila', () => {
    expect(() => inletTemperatureC(row, 5, 0, params)).toThrow(RangeError);
    expect(() => inletTemperatureC(row, 0, 9, params)).toThrow(RangeError);
  });
});

describe('acciones sobre la fila', () => {
  it('no permite más baldosas perforadas que las disponibles', () => {
    const full = toggleTile(row, 1, 1);
    expect(full.changed).toBe(false);
    const ok = toggleTile(row, 1, 2);
    expect(ok.changed).toBe(true);
    expect(countPerforated(ok.row)).toBe(2);
    expect(countPerforated(toggleTile(ok.row, 0, 2).row)).toBe(1);
  });

  it('un panel ciego solo va en un hueco; el panel del equipo oculto no se mueve', () => {
    const blanked = toggleBlank(row, 0, 1);
    expect(blanked.changed).toBe(true);
    expect(openHoles(blanked.row.racks[0] as Rack)).toBe(0);
    expect(toggleBlank(row, 0, 0)).toMatchObject({ changed: false, reason: 'occupied' });
    expect(toggleBlank(row, 1, 3)).toMatchObject({ changed: false, reason: 'fixed-panel' });
  });

  it('cerrar todos los huecos no toca los servidores ni el equipo oculto', () => {
    const closed = blankAllHoles(row);
    expect(closed.racks.map(openHoles)).toEqual([0, 0]);
    expect(closed.racks[1]).toEqual(row.racks[1]);
  });
});

const slotArb: fc.Arbitrary<Slot> = fc.oneof(
  fc.record({
    kind: fc.constant('server' as const),
    id: fc.constant('s'),
    powerKw: fc.double({ min: 0.1, max: 1.5, noNaN: true }),
  }),
  fc.record({
    kind: fc.constant('hidden' as const),
    id: fc.constant('h'),
    powerKw: fc.double({ min: 0.1, max: 3, noNaN: true }),
  }),
  fc.record({ kind: fc.constant('empty' as const), blanked: fc.boolean() }),
);

const rowArb: fc.Arbitrary<Row> = fc
  .tuple(fc.integer({ min: 1, max: 5 }), fc.integer({ min: 2, max: 8 }))
  .chain(([racks, levels]) =>
    fc.record({
      racks: fc.array(
        fc
          .array(slotArb, { minLength: levels, maxLength: levels })
          .map((slots) => ({ id: 'X', slots })),
        { minLength: racks, maxLength: racks },
      ),
      tiles: fc.array(fc.constantFrom<TileKind>('solid', 'perforated'), {
        minLength: racks,
        maxLength: racks,
      }),
    }),
  );

function allInlets(target: Row): number[] {
  return target.racks.flatMap((rack, r) =>
    rack.slots.map((_, level) => inletTemperatureC(target, r, level, params)),
  );
}

describe('propiedades físicas del modelo', () => {
  it('poner un panel ciego nunca calienta ninguna entrada', () => {
    fc.assert(
      fc.property(rowArb, fc.nat(), fc.nat(), (target, r, l) => {
        const rackIndex = r % target.racks.length;
        const level = l % (target.racks[rackIndex] as Rack).slots.length;
        const slot = (target.racks[rackIndex] as Rack).slots[level];
        fc.pre(slot?.kind === 'empty' && !slot.blanked);
        const after = toggleBlank(target, rackIndex, level).row;
        const before = allInlets(target);
        return allInlets(after).every((t, i) => t <= (before[i] as number) + 1e-9);
      }),
    );
  });

  it('agregar una baldosa perforada nunca calienta ninguna entrada', () => {
    fc.assert(
      fc.property(rowArb, fc.nat(), (target, r) => {
        const rackIndex = r % target.racks.length;
        fc.pre(target.tiles[rackIndex] === 'solid');
        const after = toggleTile(target, rackIndex, target.racks.length).row;
        const before = allInlets(target);
        return allInlets(after).every((t, i) => t <= (before[i] as number) + 1e-9);
      }),
    );
  });
});
