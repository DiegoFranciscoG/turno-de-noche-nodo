import fc from 'fast-check';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { buildContent } from '../../src/app/content';
import {
  answerExercise,
  createSession,
  enterZone,
  sessionFacts,
  sit,
  tickSession,
  type SessionState,
} from '../../src/app/session';
import { ShiftSchema } from '../../src/data/shift-schemas';
import { exerciseFact, isCorrect, shuffledOptions } from '../../src/sim/exercises';
import { minutesFromStart } from '../../src/sim/shift';
import { readJson } from './fixtures';

const raw = readJson('data/shifts/chapter-2.json') as Record<string, unknown>;
const content = buildContent({
  shift: raw,
  difficulties: readJson('data/shifts/difficulties.json'),
  night: readJson('data/missions/night-01.json'),
  facility: readJson('data/facility/nodo-tomebamba.json'),
  ashrae: readJson('data/standards/ashrae-tc99-2021.json'),
  rowMission: readJson('data/missions/ch01-row-c.json'),
});
const pdu = content.shift.exercises?.find((exercise) => exercise.id === 'pdu-anomaly');
if (!pdu) throw new Error('falta el ejercicio pdu-anomaly');

function until(state: SessionState, clock: string): SessionState {
  const target = minutesFromStart(clock, content.shift.startHour);
  let next = state;
  while (next.status === 'playing' && next.shift.minute < target)
    next = tickSession(next, content, 0.25);
  return next;
}

describe('ejercicios de los capítulos', () => {
  it('las opciones se barajan con la semilla: misma semilla, mismo orden, ninguna se pierde', () => {
    fc.assert(
      fc.property(fc.nat(2 ** 31 - 1), (seed) => {
        const order = shuffledOptions(pdu, seed).map((option) => option.id);
        expect([...order].sort()).toEqual(pdu.options.map((option) => option.id).sort());
        expect(shuffledOptions(pdu, seed).map((option) => option.id)).toEqual(order);
      }),
      { numRuns: 200 },
    );
    const firsts = new Set(
      Array.from({ length: 30 }, (_, seed) => shuffledOptions(pdu, seed)[0]?.id),
    );
    expect(firsts.size).toBeGreaterThan(1);
  });

  it('solo la respuesta correcta lo resuelve y deja su hecho', () => {
    expect(isCorrect(pdu, pdu.answer)).toBe(true);
    expect(isCorrect(pdu, 'c7-a')).toBe(false);
    expect(exerciseFact(pdu.id)).toBe('exercise.pdu-anomaly');
  });

  it('se responde en su lugar: el del escritorio, sentado en el NOC', () => {
    const s = createSession(content, 1, 'operador');
    expect(answerExercise(s, content, pdu.id, pdu.answer)).toBe(s);
    const reception = enterZone(s, 'reception');
    expect(answerExercise(reception, content, pdu.id, pdu.answer)).toBe(reception);
    const solved = answerExercise(sit(s), content, pdu.id, pdu.answer);
    expect(sessionFacts(solved, content)['exercise.pdu-anomaly']).toBe(true);
    expect(answerExercise(solved, content, pdu.id, 'c7-a')).toBe(solved);
  });

  it('una respuesta equivocada es un error con explicación de su misión', () => {
    let s = until(createSession(content, 1, 'operador'), '10:21');
    s = answerExercise(sit(enterZone(s, 'noc')), content, pdu.id, 'c7-a');
    expect(s.feedback).toMatchObject({ missionId: 'pdu-balance', mistakeId: 'wrong-circuit' });
    expect(sessionFacts(s, content)['exercise.pdu-anomaly']).toBe(false);
  });

  it('la hoja de turno rechaza un paso con un ejercicio que no existe', () => {
    const missions = (raw['missions'] as { id: string; steps: unknown[] }[]).map((mission) =>
      mission.id === 'pdu-balance'
        ? {
            ...mission,
            steps: [{ id: 'x', text: 'Nada', check: { fact: 'exercise.no-existe', equals: true } }],
          }
        : mission,
    );
    expect(v.safeParse(ShiftSchema, { ...raw, missions }).success).toBe(false);
  });

  it('la hoja de turno rechaza un ejercicio cuyo error nadie explica', () => {
    const exercises = (raw['exercises'] as { mistake: string }[]).map((exercise) => ({
      ...exercise,
      mistake: 'sin-explicacion',
    }));
    expect(v.safeParse(ShiftSchema, { ...raw, exercises }).success).toBe(false);
  });
});
