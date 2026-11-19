import { mulberry32 } from './seed';

/**
 * Plano del Nodo (capítulo 0): cada zona está en su lugar real del edificio, pero la letra que
 * la marca cambia con la semilla. El jugador dice qué es cada letra; así no hay respuestas que
 * memorizar y se valida contra el estado, no contra un texto guardado.
 */

export interface PlanZone {
  readonly id: string;
  readonly label: string;
  /** Rectángulo de la zona en el dibujo del plano (unidades del viewBox). */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface FloorPlanParams {
  readonly zones: readonly PlanZone[];
}

export interface FloorPlanState {
  readonly opened: boolean;
  /** Letra de cada zona en esta partida: id de zona → letra. */
  readonly letters: Readonly<Record<string, string>>;
  /** Lo que el jugador ya marcó bien: letra → id de zona. */
  readonly marked: Readonly<Record<string, string>>;
}

const LETTERS = 'ABCDEFGH';

export function createFloorPlan(params: FloorPlanParams, seed: number): FloorPlanState {
  const rng = mulberry32(seed ^ 0x5a17);
  const letters = [...LETTERS.slice(0, params.zones.length)];
  // Fisher–Yates: la misma semilla da siempre las mismas letras (T-01).
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [letters[i], letters[j]] = [letters[j] ?? '', letters[i] ?? ''];
  }
  return {
    opened: false,
    letters: Object.fromEntries(params.zones.map((zone, index) => [zone.id, letters[index] ?? ''])),
    marked: {},
  };
}

export function openFloorPlan(state: FloorPlanState): FloorPlanState {
  return state.opened ? state : { ...state, opened: true };
}

/** Marca una letra con una zona: si es la correcta queda anotada; si no, no cambia nada. */
export function markZone(
  state: FloorPlanState,
  letter: string,
  zoneId: string,
): { state: FloorPlanState; correct: boolean } {
  const correct = state.letters[zoneId] === letter;
  if (!correct || state.marked[letter] === zoneId) return { state, correct };
  return { state: { ...state, marked: { ...state.marked, [letter]: zoneId } }, correct };
}

export function correctMarks(state: FloorPlanState): number {
  return Object.keys(state.marked).length;
}
