import { describe, expect, it } from 'vitest';
import { buildContent } from '../../src/app/content';
import {
  createSession,
  enterZone,
  markHandoverRead,
  measureThermal,
  pressSlot,
  pressTile,
  sessionFacts,
  shiftReport,
  tickSession,
  type GameContent,
  type SessionState,
} from '../../src/app/session';
import { storyVariables } from '../../src/app/story-vars';
import { blankAllHoles } from '../../src/sim/row';
import { findTileSolution } from '../../src/sim/scenario';
import { minutesFromStart } from '../../src/sim/shift';
import { readJson } from './fixtures';

const chapter1 = buildContent({
  shift: readJson('data/shifts/chapter-1.json'),
  difficulties: readJson('data/shifts/difficulties.json'),
  night: readJson('data/missions/night-01.json'),
  facility: readJson('data/facility/nodo-tomebamba.json'),
  ashrae: readJson('data/standards/ashrae-tc99-2021.json'),
  rowMission: readJson('data/missions/ch01-row-c.json'),
});

/** Sin amenaza: aquí se prueban las misiones (la amenaza tiene sus propias pruebas). */
const calm: GameContent = {
  ...chapter1,
  night: {
    ...chapter1.night,
    threat: { ...chapter1.night.threat, aggressionByHour: Array(8).fill(0) },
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

/** Baldosas donde hacen falta y paneles ciegos en todos los huecos (como un buen operador). */
function fixRow(state: SessionState): SessionState {
  let s = state;
  const solution = findTileSolution(s.thermalRow, calm.thermal.spec, calm.thermal.range) ?? [];
  s.thermalRow.tiles.forEach((tile, index) => {
    if (tile === 'perforated' && !solution.includes(index)) s = pressTile(s, calm, index);
  });
  solution.forEach((index) => {
    if (s.thermalRow.tiles[index] === 'solid') s = pressTile(s, calm, index);
  });
  const closed = blankAllHoles(s.thermalRow);
  s.thermalRow.racks.forEach((rack, r) =>
    rack.slots.forEach((slot, level) => {
      if (slot.kind === 'empty' && !slot.blanked && closed.racks[r]?.slots[level])
        s = pressSlot(s, calm, r, level);
    }),
  );
  return s;
}

const decimal = (text: string): number => Number(text.replace(',', '.'));

describe('capítulo 1 · Calor en la fila C', () => {
  it('un buen operador completa el capítulo con 100 puntos', () => {
    let s = until(createSession(calm, 21, 'operador'), '08:01');
    s = markHandoverRead(s);
    // 08:20 · Medir la fila C desde el pasillo frío.
    s = until(s, '08:21');
    s = wait(enterZone(s, 'cold-aisle'), 1);
    s = wait(measureThermal(s), 1);
    // 09:00 · Dejar la fila en rango con baldosas y paneles ciegos.
    s = until(s, '09:01');
    s = wait(fixRow(s), 1);
    expect(sessionFacts(s, calm)['thermal.outOfRange']).toBe(0);
    while (s.status === 'playing') s = tickSession(s, calm, STEP);
    expect(s.status).toBe('won');
    const report = shiftReport(s, calm);
    expect(report.lines.map((line) => line.status)).toEqual([
      'completed',
      'completed',
      'completed',
    ]);
    expect(report.score).toBe(100);
  });

  it('el panel atornillado del C7 es un error de la misión de la fila, con su explicación', () => {
    let s = until(createSession(calm, 21, 'operador'), '09:01');
    s = enterZone(s, 'cold-aisle');
    const c7 = s.thermalRow.racks.findIndex((rack) => rack.id === 'C7');
    const hidden = s.thermalRow.racks[c7]?.slots.findIndex((slot) => slot.kind === 'hidden') ?? -1;
    s = pressSlot(s, calm, c7, hidden);
    expect(s.feedback).toMatchObject({ missionId: 'tiles-panels', mistakeId: 'fixed-panel' });
  });

  it('el guion recibe el límite, la temperatura del panel del C7 y un rack con huecos', () => {
    const s = createSession(calm, 21, 'operador');
    const vars = storyVariables(s, calm);
    expect(vars['limite_max']).toBe('26,5');
    // El equipo escondido calienta su "panel": más que el aire que sale de las baldosas.
    expect(decimal(vars['temp_c7'] ?? '')).toBeGreaterThan(calm.thermal.spec.thermal.supplyAirC);
    const gap = s.thermalRow.racks.find((rack) => rack.id === vars['rack_hueco']);
    expect(gap?.slots.some((slot) => slot.kind === 'empty' && !slot.blanked)).toBe(true);
  });
});
