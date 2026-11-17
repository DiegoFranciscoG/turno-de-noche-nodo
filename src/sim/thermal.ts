import type { Rack, Row } from './types';

/**
 * Parámetros del modelo térmico didáctico de una fila (prototipo de la fase 1).
 * Todos llegan desde los datos de la misión: nada está fijo en el código.
 */
export interface ThermalParams {
  /** Temperatura del aire que sale por una baldosa perforada. */
  readonly supplyAirC: number;
  /** Aumento natural por cada nivel de altura dentro del alcance del aire frío. */
  readonly stratificationCPerLevel: number;
  /** Aumento por cada nivel que queda por encima del alcance del aire frío. */
  readonly aboveThrowCPerLevel: number;
  /** Niveles que alcanza el aire frío que llega desde la baldosa de un rack vecino. */
  readonly spillThrowLevels: number;
  /** Carga que una baldosa perforada enfría en toda la altura del rack. */
  readonly tileCapacityKw: number;
  /** Recirculación: grados por kW del rack que entran por cada hueco sin panel ciego. */
  readonly leakCPerKw: number;
  /** Niveles por encima del hueco a los que sube el aire caliente recirculado. */
  readonly leakRiseLevels: number;
  /** Calentamiento superficial por kW que ve la cámara térmica en un equipo oculto. */
  readonly surfaceSelfHeatingCPerKw: number;
  /** Resolución del sensor: las lecturas se redondean a este paso. */
  readonly sensorResolutionC: number;
}

function rackAt(row: Row, rackIndex: number): Rack {
  const rack = row.racks[rackIndex];
  if (!rack) throw new RangeError(`No existe el rack ${rackIndex}`);
  return rack;
}

/** Carga real del rack: incluye los equipos ocultos, que el inventario no declara. */
export function rackPowerKw(rack: Rack): number {
  return rack.slots.reduce(
    (total, slot) => (slot.kind === 'empty' ? total : total + slot.powerKw),
    0,
  );
}

/** Carga declarada: solo los equipos registrados. */
export function declaredPowerKw(rack: Rack): number {
  return rack.slots.reduce(
    (total, slot) => (slot.kind === 'server' ? total + slot.powerKw : total),
    0,
  );
}

/** Hasta qué nivel llega el aire frío frente al rack. */
export function coldAirReachLevels(row: Row, rackIndex: number, params: ThermalParams): number {
  const rack = rackAt(row, rackIndex);
  const hasTile = (index: number): boolean => row.tiles[index] === 'perforated';
  const spill =
    hasTile(rackIndex - 1) || hasTile(rackIndex + 1)
      ? Math.min(params.spillThrowLevels, rack.slots.length)
      : 0;
  if (!hasTile(rackIndex)) return spill;
  const levels = rack.slots.length;
  const power = rackPowerKw(rack);
  const own =
    power <= params.tileCapacityKw ? levels : Math.floor((levels * params.tileCapacityKw) / power);
  return Math.max(own, spill);
}

/** Temperatura del aire a la entrada del nivel indicado. */
export function inletTemperatureC(
  row: Row,
  rackIndex: number,
  level: number,
  params: ThermalParams,
): number {
  const rack = rackAt(row, rackIndex);
  if (level < 0 || level >= rack.slots.length) throw new RangeError(`Nivel inválido: ${level}`);
  const reach = coldAirReachLevels(row, rackIndex, params);
  const power = rackPowerKw(rack);
  let temperature = params.supplyAirC + params.stratificationCPerLevel * level;
  if (level >= reach) temperature += params.aboveThrowCPerLevel * (level - reach + 1);
  rack.slots.forEach((slot, holeLevel) => {
    const open = slot.kind === 'empty' && !slot.blanked;
    if (open && level >= holeLevel && level <= holeLevel + params.leakRiseLevels) {
      temperature += params.leakCPerKw * power;
    }
  });
  return temperature;
}

/** Lo que ve la cámara térmica en la cara frontal de cada nivel. */
export function surfaceTemperatureC(
  row: Row,
  rackIndex: number,
  level: number,
  params: ThermalParams,
): number {
  const inlet = inletTemperatureC(row, rackIndex, level, params);
  const slot = rackAt(row, rackIndex).slots[level];
  return slot?.kind === 'hidden' ? inlet + params.surfaceSelfHeatingCPerKw * slot.powerKw : inlet;
}

/** Redondea una lectura a la resolución del sensor. */
export function toSensorReading(temperatureC: number, params: ThermalParams): number {
  const steps = Math.round(temperatureC / params.sensorResolutionC);
  return Math.round(steps * params.sensorResolutionC * 1000) / 1000;
}
