import fc from 'fast-check';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { DifficultiesSchema, ShiftSchema, toShiftDef } from '../../src/data/shift-schemas';
import type { Facts } from '../../src/sim/facts';
import {
  advanceShift,
  clockLabel,
  createShift,
  minutesFromStart,
  missionScore,
  reportMistake,
  shiftScore,
  urgency,
  useHint,
  type DifficultyDef,
  type ShiftDef,
  type ShiftState,
} from '../../src/sim/shift';
import { readJson } from './fixtures';

const shift01 = toShiftDef(v.parse(ShiftSchema, readJson('data/shifts/shift-01.json')));
const difficulties = v.parse(DifficultiesSchema, readJson('data/shifts/difficulties.json'));
const normal: DifficultyDef = difficulties.difficulties.operador;

/** Turno mínimo para pruebas exactas: una misión fija y una atada a la batería. */
const tiny: ShiftDef = {
  id: 'shift-99',
  title: 'Prueba',
  startHour: 22,
  hours: 2,
  realSecondsPerGameMinute: 1,
  hintDelayMinutes: 5,
  dread: { riseStart: 0.5, smoothingPerMinute: 1, penaltyDecayPerMinute: 0.01, blackoutBonus: 0.3 },
  missions: [
    {
      id: 'round',
      title: 'Ronda',
      kind: 'scheduled',
      startsAt: '22:10',
      deadline: { minutes: 20 },
      ordered: true,
      concept: 'ronda',
      briefing: 'b',
      debrief: 'd',
      steps: [
        { id: 'go', text: 'ir', check: { fact: 'player.location', equals: 'cold-aisle' } },
        { id: 'fix', text: 'arreglar', check: { fact: 'thermal.outOfRange', lte: 0 } },
      ],
      hints: ['h1', 'h2', 'h3'],
      expire: { consequence: 'c', dreadPenalty: 0.2 },
      feedback: {},
    },
    {
      id: 'outage',
      title: 'Corte',
      kind: 'incident',
      startsAt: '23:00',
      deadline: { fact: 'power.batteryMinutesLeft' },
      ordered: false,
      concept: 'ups',
      briefing: 'b',
      debrief: 'd',
      steps: [
        { id: 'gen', text: 'generador', check: { fact: 'power.source', equals: 'generator' } },
      ],
      hints: ['h1', 'h2', 'h3'],
      expire: { consequence: 'c', dreadPenalty: 0.3 },
      feedback: {},
    },
  ],
};

function run(
  def: ShiftDef,
  minutes: number,
  facts: (minute: number) => Facts,
  step = 1,
): ShiftState {
  let state = createShift(def);
  for (let t = 0; t < minutes; t += step) {
    state = advanceShift(state, def, normal, facts(state.minute), step);
  }
  return state;
}

const mission = (state: ShiftState, id: string) => state.missions.find((m) => m.id === id);

describe('reloj del turno', () => {
  it('convierte horas del turno a minutos desde su inicio, pasando la medianoche', () => {
    expect(minutesFromStart('22:30', 22)).toBe(30);
    expect(minutesFromStart('02:13', 22)).toBe(253);
    expect(clockLabel(253, 22)).toBe('02:13');
    expect(() => minutesFromStart('25:00', 22)).not.toThrow();
    expect(() => minutesFromStart('2:00', 22)).toThrow(RangeError);
  });
});

describe('misiones de la hoja de turno', () => {
  it('una misión no empieza antes de su hora', () => {
    const state = run(tiny, 9, () => ({}));
    expect(mission(state, 'round')?.status).toBe('upcoming');
    const later = advanceShift(state, tiny, normal, {}, 1);
    expect(mission(later, 'round')?.status).toBe('active');
    expect(later.events).toContainEqual({ type: 'mission-started', missionId: 'round' });
  });

  it('en una misión ordenada, el segundo paso no cuenta antes que el primero', () => {
    const state = run(tiny, 12, () => ({ 'thermal.outOfRange': 0 }));
    expect(mission(state, 'round')?.completedSteps).toEqual([]);
    const done = advanceShift(
      state,
      tiny,
      normal,
      { 'player.location': 'cold-aisle', 'thermal.outOfRange': 0 },
      1,
    );
    expect(mission(done, 'round')?.status).toBe('completed');
    expect(missionScore(mission(done, 'round')!)).toBe(100);
  });

  it('si vence el plazo falla, deja tensión y lo avisa una sola vez', () => {
    const state = run(tiny, 31, () => ({}));
    expect(mission(state, 'round')?.status).toBe('failed');
    expect(state.dreadPenalty).toBeGreaterThan(0.18);
    const after = advanceShift(state, tiny, normal, {}, 1);
    expect(after.events.filter((event) => event.type === 'mission-failed')).toHaveLength(0);
  });

  it('la dificultad alarga o acorta los plazos fijos', () => {
    const slow = { ...normal, deadlineFactor: 1.5 };
    let state = createShift(tiny);
    for (let t = 0; t < 35; t++) state = advanceShift(state, tiny, slow, {}, 1);
    expect(mission(state, 'round')?.status).toBe('active');
  });

  it('un plazo atado a la batería vence cuando la batería llega a cero', () => {
    const battery = (minute: number): Facts => ({
      'power.batteryMinutesLeft': Math.max(0, 100 - minute),
    });
    const state = run(tiny, 70, battery);
    expect(mission(state, 'outage')?.status).toBe('active');
    expect(urgency(mission(state, 'outage')!)).toBeGreaterThan(0);
    const end = run(tiny, 102, battery);
    expect(mission(end, 'outage')?.status).toBe('failed');
  });

  it('ofrece pistas cuando el jugador no avanza y cada pista baja el puntaje', () => {
    let state = run(tiny, 21, () => ({}));
    expect(mission(state, 'round')?.hintOffered).toBe(2);
    state = useHint(state, 'round');
    state = reportMistake(state, 'round', 'fixed-panel');
    state = advanceShift(
      state,
      tiny,
      normal,
      { 'player.location': 'cold-aisle', 'thermal.outOfRange': 0 },
      1,
    );
    expect(missionScore(mission(state, 'round')!)).toBe(75);
    expect(shiftScore(state)).toBe(38);
  });
});

describe('tensión (lo tétrico sube al acercarse el plazo)', () => {
  it('se mantiene en 0 al principio y llega cerca de 1 al vencer', () => {
    const calm = run(tiny, 12, () => ({}));
    expect(calm.dread).toBe(0);
    const tense = run(tiny, 29, () => ({}));
    expect(tense.dread).toBeGreaterThan(0.8);
  });

  it('nunca baja mientras el plazo avanza sin progreso y siempre queda entre 0 y 1', () => {
    fc.assert(
      fc.property(fc.integer({ min: 11, max: 28 }), (minute) => {
        const before = run(tiny, minute, () => ({}));
        const after = advanceShift(before, tiny, normal, {}, 1);
        return after.dread >= before.dread - 1e-9 && after.dread >= 0 && after.dread <= 1;
      }),
    );
  });

  it('el apagón suma tensión', () => {
    const dark = run(tiny, 5, () => ({ 'env.blackout': true }));
    expect(dark.dread).toBeCloseTo(0.3, 5);
  });

  it('el mismo turno con los mismos hechos da el mismo resultado (T-01)', () => {
    const facts = (minute: number): Facts => ({ 'cctv.viewedCount': Math.floor(minute / 4) });
    expect(run(shift01, 120, facts)).toEqual(run(shift01, 120, facts));
  });
});

describe('datos del turno 1', () => {
  it('cumplen el esquema y solo usan hechos conocidos', () => {
    expect(shift01.missions.map((m) => m.id)).toEqual([
      'handover',
      'cooling-round',
      'utility-outage',
      'backup-check',
      'badge-0213',
    ]);
  });

  it('rechazan un hecho mal escrito', () => {
    const raw = readJson('data/shifts/shift-01.json') as {
      missions: { steps: { check: { fact: string } }[] }[];
    };
    const broken = structuredClone(raw);
    const firstStep = broken.missions[0]?.steps[0];
    if (firstStep) firstStep.check.fact = 'story.handoverLeido';
    expect(v.safeParse(ShiftSchema, broken).success).toBe(false);
  });

  it('el turno termina a las 16:00', () => {
    const state = run(shift01, 480, () => ({}), 10);
    expect(state.ended).toBe(true);
    expect(clockLabel(state.minute, shift01.startHour)).toBe('16:00');
  });
});
