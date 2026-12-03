import { formatNumber } from './format';
import type { GameContent, SessionState } from './session';

/**
 * Valores que el guion muestra entre llaves ({limite_max}…), calculados con el estado de la
 * partida justo antes de abrir cada nudo. Cada guion declara con VAR los que usa; el resto se
 * ignora (InkRunner.setVariables). Las líneas con voz solo usan valores que no cambian con la
 * semilla, porque cada frase se graba una sola vez (docs/guion.md).
 */
export function storyVariables(
  _session: SessionState,
  content: GameContent,
): Record<string, string> {
  return {
    // Límite de entrada calculado con ASHRAE y la altitud del Nodo (R-T07).
    limite_max: formatNumber(content.thermal.range.max),
  };
}
