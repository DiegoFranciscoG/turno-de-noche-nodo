import { inletTemperatureC, toSensorReading, type ThermalParams } from './thermal';
import type { RangeC, Row } from './types';

export interface InletReading {
  readonly rackIndex: number;
  readonly rackId: string;
  readonly level: number;
  readonly serverId: string;
  readonly temperatureC: number;
  readonly inRange: boolean;
}

export interface InletObjectiveResult {
  readonly met: boolean;
  readonly readings: readonly InletReading[];
  readonly outOfRange: number;
}

/**
 * Evalúa el estado simulado: todas las entradas de los servidores registrados deben quedar
 * en el rango. No compara contra ninguna respuesta guardada (anti-trampa por diseño).
 */
export function evaluateInlets(
  row: Row,
  params: ThermalParams,
  range: RangeC,
): InletObjectiveResult {
  const readings: InletReading[] = [];
  row.racks.forEach((rack, rackIndex) => {
    rack.slots.forEach((slot, level) => {
      if (slot.kind !== 'server') return;
      const temperatureC = toSensorReading(
        inletTemperatureC(row, rackIndex, level, params),
        params,
      );
      readings.push({
        rackIndex,
        rackId: rack.id,
        level,
        serverId: slot.id,
        temperatureC,
        inRange: temperatureC >= range.min && temperatureC <= range.max,
      });
    });
  });
  const outOfRange = readings.filter((reading) => !reading.inRange).length;
  return { met: readings.length > 0 && outOfRange === 0, readings, outOfRange };
}
