import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  correctMarks,
  createFloorPlan,
  markZone,
  openFloorPlan,
  type FloorPlanParams,
} from '../../src/sim/floorplan';
import { readJson } from './fixtures';

const params = (readJson('data/facility/nodo-tomebamba.json') as { floorPlan: FloorPlanParams })
  .floorPlan;

describe('plano del Nodo (capítulo 0)', () => {
  it('cada zona recibe una letra distinta y la misma semilla da las mismas letras (T-01)', () => {
    fc.assert(
      fc.property(fc.nat(2 ** 31 - 1), (seed) => {
        const plan = createFloorPlan(params, seed);
        const letters = Object.values(plan.letters);
        expect(new Set(letters).size).toBe(params.zones.length);
        expect(createFloorPlan(params, seed).letters).toEqual(plan.letters);
      }),
      { numRuns: 200 },
    );
  });

  it('las letras cambian entre partidas: no se pueden memorizar', () => {
    const layouts = new Set(
      Array.from({ length: 20 }, (_, seed) =>
        JSON.stringify(createFloorPlan(params, seed).letters),
      ),
    );
    expect(layouts.size).toBeGreaterThan(5);
  });

  it('una marca correcta queda anotada y una equivocada no cambia nada', () => {
    let plan = openFloorPlan(createFloorPlan(params, 42));
    expect(plan.opened).toBe(true);
    const [first, second] = params.zones;
    const letter = plan.letters[first?.id ?? ''] ?? '';
    const wrong = markZone(plan, letter, second?.id ?? '');
    expect(wrong.correct).toBe(false);
    expect(wrong.state).toBe(plan);
    const right = markZone(plan, letter, first?.id ?? '');
    expect(right.correct).toBe(true);
    plan = right.state;
    expect(correctMarks(plan)).toBe(1);
    for (const zone of params.zones)
      plan = markZone(plan, plan.letters[zone.id] ?? '', zone.id).state;
    expect(correctMarks(plan)).toBe(params.zones.length);
  });
});
