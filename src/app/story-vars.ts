import { surfaceTemperatureC, toSensorReading } from '../sim/thermal';
import { formatNumber } from './format';
import type { GameContent, SessionState } from './session';

/** Rack donde está el equipo escondido (el panel atornillado de los capítulos 1, 6 y 7). */
const HIDDEN_RACK = 'C7';

/**
 * Valores que el guion muestra entre llaves ({limite_max}…), calculados con el estado de la
 * partida justo antes de abrir cada nudo. Cada guion declara con VAR los que usa; el resto se
 * ignora (InkRunner.setVariables).
 */
export function storyVariables(
  session: SessionState,
  content: GameContent,
): Record<string, string> {
  const row = session.thermalRow;
  const { thermal } = content.thermal.spec;
  const c7 = row.racks.findIndex((rack) => rack.id === HIDDEN_RACK);
  // Lo que marca la cámara sobre el "panel ciego" que esconde el equipo del C7.
  const hidden = (row.racks[c7]?.slots ?? []).flatMap((slot, level) =>
    slot.kind === 'hidden'
      ? [toSensorReading(surfaceTemperatureC(row, c7, level, thermal), thermal)]
      : [],
  );
  // Un rack con huecos sin panel ciego, para señalarlo en el guion.
  const withGap = row.racks.find((rack) =>
    rack.slots.some((slot) => slot.kind === 'empty' && !slot.blanked),
  );
  return {
    // Límite de entrada calculado con ASHRAE y la altitud del Nodo (R-T07).
    limite_max: formatNumber(content.thermal.range.max),
    temp_c7: formatNumber(hidden.length > 0 ? Math.max(...hidden) : thermal.supplyAirC),
    rack_hueco: withGap?.id ?? row.racks[0]?.id ?? '',
  };
}
