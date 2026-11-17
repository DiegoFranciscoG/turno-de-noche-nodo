import type { RangeC, ThermalClassId } from './types';

export interface AshraeClass {
  readonly recommendedC: RangeC;
  readonly allowableC: RangeC;
  /** Metros de altitud por cada grado que baja el máximo permitido (R-T05). */
  readonly deratingMetersPerC: number;
}

export interface AshraeCatalog {
  readonly general: {
    readonly deratingStartM: number;
    readonly deratedPrecedenceAboveM: number;
    readonly maxAltitudeM: number;
  };
  readonly classes: Readonly<Record<ThermalClassId, AshraeClass>>;
}

export class AltitudeOutOfRangeError extends RangeError {
  override name = 'AltitudeOutOfRangeError';
}

function assertAltitude(catalog: AshraeCatalog, altitudeM: number): void {
  if (!Number.isFinite(altitudeM) || altitudeM < 0 || altitudeM > catalog.general.maxAltitudeM) {
    throw new AltitudeOutOfRangeError(
      `Altitud ${altitudeM} m fuera del rango de operación (0 a ${catalog.general.maxAltitudeM} m)`,
    );
  }
}

/** Máximo permitido de temperatura de entrada, reducido por altitud (R-T05). */
export function deratedAllowableMaxC(
  catalog: AshraeCatalog,
  classId: ThermalClassId,
  altitudeM: number,
): number {
  assertAltitude(catalog, altitudeM);
  const cls = catalog.classes[classId];
  const metersAbove = Math.max(0, altitudeM - catalog.general.deratingStartM);
  return cls.allowableC.max - metersAbove / cls.deratingMetersPerC;
}

/**
 * Rango de entrada que el juego exige: el recomendado, salvo que sobre el umbral de altitud
 * el máximo reducido sea más bajo; en ese caso manda el reducido (R-T05, R-T07).
 */
export function effectiveInletRangeC(
  catalog: AshraeCatalog,
  classId: ThermalClassId,
  altitudeM: number,
): RangeC {
  const cls = catalog.classes[classId];
  const derated = deratedAllowableMaxC(catalog, classId, altitudeM);
  const max =
    altitudeM > catalog.general.deratedPrecedenceAboveM
      ? Math.min(cls.recommendedC.max, derated)
      : cls.recommendedC.max;
  return { min: cls.recommendedC.min, max: Math.round(max * 100) / 100 };
}
