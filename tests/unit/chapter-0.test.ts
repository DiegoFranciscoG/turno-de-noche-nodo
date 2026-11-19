import { describe, expect, it } from 'vitest';
import { buildContent } from '../../src/app/content';
import {
  createSession,
  enterZone,
  markHandoverRead,
  markPlanZone,
  openPlan,
  registerAtGate,
  sessionFacts,
  shiftReport,
  sit,
  tickSession,
  type GameContent,
  type SessionState,
} from '../../src/app/session';
import { minutesFromStart } from '../../src/sim/shift';
import { readJson } from './fixtures';

const chapter0 = buildContent({
  shift: readJson('data/shifts/chapter-0.json'),
  difficulties: readJson('data/shifts/difficulties.json'),
  night: readJson('data/missions/night-01.json'),
  facility: readJson('data/facility/nodo-tomebamba.json'),
  ashrae: readJson('data/standards/ashrae-tc99-2021.json'),
  rowMission: readJson('data/missions/ch01-row-c.json'),
});

/** Sin amenaza: aquí se prueban las misiones (la amenaza tiene sus propias pruebas). */
const calm: GameContent = {
  ...chapter0,
  night: {
    ...chapter0.night,
    threat: { ...chapter0.night.threat, aggressionByHour: Array(8).fill(0) },
  },
};

const STEP = 0.25;

function until(state: SessionState, clock: string): SessionState {
  const target = minutesFromStart(clock, calm.shift.startHour);
  let next = state;
  while (next.status === 'playing' && next.shift.minute < target)
    next = tickSession(next, calm, STEP);
  return next;
}

function wait(state: SessionState, minutes: number): SessionState {
  const end = state.shift.minute + minutes;
  let next = state;
  while (next.status === 'playing' && next.shift.minute < end) next = tickSession(next, calm, STEP);
  return next;
}

/** Marca bien todas las letras del plano. */
function markAll(state: SessionState): SessionState {
  let next = state;
  for (const zone of calm.floorPlan.zones) {
    next = markPlanZone(next, calm, next.floorPlan.letters[zone.id] ?? '', zone.id);
  }
  return next;
}

describe('capítulo 0 · Primer turno', () => {
  it('un buen operador completa el capítulo con 100 puntos', () => {
    let s = until(createSession(calm, 11, 'operador'), '08:01');
    s = markHandoverRead(s);
    // 08:10 · Registrarse en la garita.
    s = until(s, '08:11');
    s = wait(enterZone(s, 'reception'), 1);
    s = wait(registerAtGate(s), 1);
    // 08:50 · Recorrido: sala de cómputo, sala eléctrica y de vuelta al NOC.
    s = until(s, '08:51');
    s = wait(enterZone(s, 'row-c'), 1);
    s = wait(enterZone(s, 'electrical-room'), 1);
    s = wait(enterZone(s, 'noc'), 1);
    // 10:00 · Plano: sentado en el escritorio, cada letra con su zona.
    s = until(s, '10:01');
    s = markAll(openPlan(sit(s)));
    s = wait(s, 1);
    while (s.status === 'playing') s = tickSession(s, calm, STEP);
    expect(s.status).toBe('won');
    const report = shiftReport(s, calm);
    expect(report.lines.map((line) => line.status)).toEqual([
      'completed',
      'completed',
      'completed',
      'completed',
    ]);
    expect(report.score).toBe(100);
  });

  it('el libro de ingreso solo se firma en la garita', () => {
    const s = createSession(calm, 1, 'operador');
    expect(registerAtGate(s)).toBe(s);
    const there = registerAtGate(enterZone(s, 'reception'));
    expect(sessionFacts(there, calm)['access.registered']).toBe(true);
    expect(registerAtGate(there)).toBe(there);
  });

  it('el plano solo se usa sentado en el NOC', () => {
    const s = createSession(calm, 1, 'operador');
    expect(openPlan(s)).toBe(s);
    expect(openPlan(enterZone(s, 'reception'))).toEqual(enterZone(s, 'reception'));
    const seated = openPlan(sit(s));
    expect(sessionFacts(seated, calm)['map.opened']).toBe(true);
  });

  it('una letra mal marcada es un error de la misión del plano y no cuenta', () => {
    let s = until(createSession(calm, 4, 'operador'), '10:01');
    s = openPlan(sit(enterZone(s, 'noc')));
    const [first, second] = calm.floorPlan.zones;
    const letter = s.floorPlan.letters[first?.id ?? ''] ?? '';
    s = markPlanZone(s, calm, letter, second?.id ?? '');
    expect(s.feedback).toMatchObject({ missionId: 'zones-map', mistakeId: 'wrong-zone' });
    expect(sessionFacts(s, calm)['map.correct']).toBe(0);
    s = markAll(s);
    expect(sessionFacts(s, calm)['map.correct']).toBe(calm.floorPlan.zones.length);
  });

  it('las letras del plano cambian con la semilla, el edificio no', () => {
    const a = createSession(calm, 1, 'operador').floorPlan.letters;
    const b = createSession(calm, 2, 'operador').floorPlan.letters;
    expect(Object.keys(a).sort()).toEqual(Object.keys(b).sort());
    const same = createSession(calm, 1, 'operador').floorPlan.letters;
    expect(same).toEqual(a);
  });
});
