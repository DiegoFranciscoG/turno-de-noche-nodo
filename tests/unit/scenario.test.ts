import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { evaluateInlets } from '../../src/sim/objectives';
import { blankAllHoles, countPerforated, setTiles } from '../../src/sim/row';
import {
  combinations,
  findTileSolution,
  generateScenario,
  ScenarioGenerationError,
  type RowMissionSpec,
} from '../../src/sim/scenario';
import { SEED_SPACE } from '../../src/sim/seed';
import { declaredPowerKw, rackPowerKw } from '../../src/sim/thermal';
import { mission, missionRange } from './fixtures';

const spec: RowMissionSpec = mission.row;

describe('combinaciones', () => {
  it('enumera C(5,3) = 10 en orden', () => {
    const all = [...combinations(5, 3)];
    expect(all).toHaveLength(10);
    expect(all[0]).toEqual([0, 1, 2]);
    expect(all[9]).toEqual([2, 3, 4]);
    expect([...combinations(2, 3)]).toEqual([]);
  });
});

describe('escenario de la fila C', () => {
  it('el rango del objetivo es el de A1 a la altitud del Nodo (18–26,5 °C)', () => {
    expect(missionRange).toEqual({ min: 18, max: 26.5 });
  });

  it('la misma semilla genera exactamente el mismo escenario (T-01)', () => {
    expect(generateScenario(4242, spec, missionRange)).toEqual(
      generateScenario(4242, spec, missionRange),
    );
  });

  it('semillas distintas generan filas distintas', () => {
    const rows = new Set(
      [1, 2, 3, 4, 5].map((seed) => JSON.stringify(generateScenario(seed, spec, missionRange).row)),
    );
    expect(rows.size).toBeGreaterThan(1);
  });

  it('el C7 declara 2 servidores y 0,8 kW, pero esconde 4 kW más', () => {
    const { row } = generateScenario(7, spec, missionRange);
    const c7 = row.racks.find((rack) => rack.id === 'C7');
    expect(c7).toBeDefined();
    expect(c7?.slots.filter((slot) => slot.kind === 'server')).toHaveLength(2);
    expect(declaredPowerKw(c7!)).toBeCloseTo(0.8, 10);
    expect(rackPowerKw(c7!)).toBeCloseTo(4.8, 10);
  });

  it('toda semilla es resoluble y empieza con fallas (T-02)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: SEED_SPACE - 1 }), (seed) => {
        const scenario = generateScenario(seed, spec, missionRange);
        const initial = evaluateInlets(scenario.row, spec.thermal, missionRange);
        const solution = findTileSolution(scenario.row, spec, missionRange);
        if (!solution) return false;
        const solved = setTiles(blankAllHoles(scenario.row), solution);
        return (
          countPerforated(scenario.row) === spec.perforatedTiles &&
          initial.outOfRange >= spec.generation.minInitialViolations &&
          evaluateInlets(solved, spec.thermal, missionRange).met
        );
      }),
      { numRuns: 300 },
    );
  });

  it('informa con claridad si los datos hacen imposible la misión', () => {
    const impossible: RowMissionSpec = { ...spec, perforatedTiles: 0 };
    expect(() =>
      generateScenario(
        1,
        { ...impossible, generation: { ...spec.generation, maxAttempts: 3 } },
        missionRange,
      ),
    ).toThrow(ScenarioGenerationError);
  });
});
