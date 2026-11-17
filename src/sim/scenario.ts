import { evaluateInlets } from './objectives';
import { blankAllHoles, setTiles } from './row';
import { mulberry32, pickDistinct, randomInt, type Rng } from './seed';
import type { ThermalParams } from './thermal';
import type { Rack, RangeC, Row, Slot, TileKind } from './types';

export interface CountRange {
  readonly min: number;
  readonly max: number;
}

export interface GenerationSpec {
  readonly serversPerRack: CountRange;
  readonly serverPowerKw: { readonly min: number; readonly max: number; readonly step: number };
  /** Cuántos racks aleatorios tienen servidores en la parte alta. */
  readonly tallRacks: CountRange;
  /** Desde qué nivel un servidor cuenta como "alto". */
  readonly tallFromLevel: number;
  readonly initiallyBlankedProbability: number;
  readonly minInitialViolations: number;
  readonly maxAttempts: number;
}

export interface FixedRackSpec {
  readonly servers: readonly { readonly level: number; readonly powerKw: number }[];
  readonly hidden: readonly { readonly levels: readonly number[]; readonly powerKw: number }[];
}

export interface RowMissionSpec {
  readonly rackIds: readonly string[];
  readonly levels: number;
  readonly perforatedTiles: number;
  readonly fixedRacks: Readonly<Record<string, FixedRackSpec>>;
  readonly generation: GenerationSpec;
  readonly thermal: ThermalParams;
}

export interface Scenario {
  readonly seed: number;
  readonly row: Row;
  /** Intentos que necesitó el generador (diagnóstico para las pruebas). */
  readonly attempts: number;
}

export class ScenarioGenerationError extends Error {
  override name = 'ScenarioGenerationError';
}

function roundKw(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function randomPower(rng: Rng, spec: GenerationSpec['serverPowerKw']): number {
  const steps = Math.round((spec.max - spec.min) / spec.step);
  return roundKw(spec.min + randomInt(rng, 0, steps) * spec.step);
}

/** Identificador visible del equipo: numeración desde 1, igual que los niveles en pantalla. */
function deviceId(rackId: string, prefix: 'S' | 'X', level: number): string {
  return `${rackId}-${prefix}${level + 1}`;
}

function buildFixedRack(id: string, levels: number, spec: FixedRackSpec): Rack {
  const slots: Slot[] = Array.from({ length: levels }, () => ({ kind: 'empty', blanked: false }));
  for (const server of spec.servers) {
    slots[server.level] = {
      kind: 'server',
      id: deviceId(id, 'S', server.level),
      powerKw: server.powerKw,
    };
  }
  for (const device of spec.hidden) {
    const share = roundKw(device.powerKw / device.levels.length);
    for (const level of device.levels) {
      slots[level] = { kind: 'hidden', id: deviceId(id, 'X', level), powerKw: share };
    }
  }
  return { id, slots };
}

function buildRandomRack(
  rng: Rng,
  id: string,
  levels: number,
  tall: boolean,
  gen: GenerationSpec,
): Rack {
  const count = randomInt(rng, gen.serversPerRack.min, gen.serversPerRack.max);
  let serverLevels: number[];
  if (tall) {
    const top = randomInt(rng, gen.tallFromLevel, levels - 1);
    const others = pickDistinct(rng, levels - 1, 0, levels - 1).filter((level) => level !== top);
    serverLevels = [top, ...others.slice(0, count - 1)];
  } else {
    serverLevels = pickDistinct(rng, Math.min(count, gen.tallFromLevel), 0, gen.tallFromLevel - 1);
  }
  const occupied = new Set(serverLevels);
  const slots = Array.from({ length: levels }, (_, level): Slot =>
    occupied.has(level)
      ? {
          kind: 'server',
          id: deviceId(id, 'S', level),
          powerKw: randomPower(rng, gen.serverPowerKw),
        }
      : { kind: 'empty', blanked: rng() < gen.initiallyBlankedProbability },
  );
  return { id, slots };
}

function buildRacks(rng: Rng, spec: RowMissionSpec): Rack[] {
  const randomIndexes = spec.rackIds
    .map((id, index) => (spec.fixedRacks[id] ? -1 : index))
    .filter((index) => index >= 0);
  const tallCount = Math.min(
    randomIndexes.length,
    randomInt(rng, spec.generation.tallRacks.min, spec.generation.tallRacks.max),
  );
  const tall = new Set(
    pickDistinct(rng, tallCount, 0, randomIndexes.length - 1).map((i) => randomIndexes[i]),
  );
  return spec.rackIds.map((id, index) => {
    const fixed = spec.fixedRacks[id];
    return fixed
      ? buildFixedRack(id, spec.levels, fixed)
      : buildRandomRack(rng, id, spec.levels, tall.has(index), spec.generation);
  });
}

/** Todas las combinaciones de `k` posiciones entre `n`, en orden lexicográfico. */
export function* combinations(n: number, k: number): Generator<number[]> {
  if (k > n || k < 0) return;
  const combo = Array.from({ length: k }, (_, i) => i);
  while (true) {
    yield [...combo];
    let i = k - 1;
    while (i >= 0 && combo[i] === n - k + i) i--;
    if (i < 0) return;
    combo[i] = (combo[i] as number) + 1;
    for (let j = i + 1; j < k; j++) combo[j] = (combo[j - 1] as number) + 1;
  }
}

/**
 * Busca una ubicación de baldosas que, con todos los huecos cerrados, deje todas las entradas
 * en rango. El generador la usa para garantizar que toda semilla sea resoluble (T-02).
 */
export function findTileSolution(row: Row, spec: RowMissionSpec, range: RangeC): number[] | null {
  const closed = blankAllHoles(row);
  for (const combo of combinations(row.racks.length, spec.perforatedTiles)) {
    if (evaluateInlets(setTiles(closed, combo), spec.thermal, range).met) return combo;
  }
  return null;
}

function pickInitialTiles(
  rng: Rng,
  racks: readonly Rack[],
  spec: RowMissionSpec,
  range: RangeC,
): TileKind[] | null {
  const base: Row = { racks, tiles: racks.map((): TileKind => 'solid') };
  for (let tries = 0; tries < 30; tries++) {
    const combo = pickDistinct(rng, spec.perforatedTiles, 0, racks.length - 1);
    const row = setTiles(base, combo);
    const result = evaluateInlets(row, spec.thermal, range);
    if (result.outOfRange >= spec.generation.minInitialViolations) return [...row.tiles];
  }
  return null;
}

/**
 * Genera la fila a partir de la semilla. Determinista: la misma semilla produce exactamente
 * el mismo escenario (T-01). Solo acepta escenarios resolubles que empiezan con fallas (T-02).
 */
export function generateScenario(seed: number, spec: RowMissionSpec, range: RangeC): Scenario {
  const rng = mulberry32(seed);
  for (let attempt = 1; attempt <= spec.generation.maxAttempts; attempt++) {
    const racks = buildRacks(rng, spec);
    const solidRow: Row = { racks, tiles: racks.map((): TileKind => 'solid') };
    if (!findTileSolution(solidRow, spec, range)) continue;
    const tiles = pickInitialTiles(rng, racks, spec, range);
    if (!tiles) continue;
    return { seed, row: { racks, tiles }, attempts: attempt };
  }
  throw new ScenarioGenerationError(
    `La semilla ${seed} no produjo un escenario resoluble en ${spec.generation.maxAttempts} intentos`,
  );
}
