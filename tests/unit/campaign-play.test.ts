import { describe, expect, it } from 'vitest';
import { buildContent } from '../../src/app/content';
import {
  answerExercise,
  createSession,
  enterZone,
  markHandoverRead,
  markPlanZone,
  measureThermal,
  openPlan,
  pressAts,
  pressCircuit,
  pressSlot,
  pressTile,
  registerAtGate,
  sessionFacts,
  shiftReport,
  sit,
  tickSession,
  type GameContent,
  type LocationId,
  type SessionState,
} from '../../src/app/session';
import { checkPasses, type MissionStepDef } from '../../src/sim/shift';
import { blankAllHoles } from '../../src/sim/row';
import { findTileSolution } from '../../src/sim/scenario';
import { readJson } from './fixtures';

const CHAPTERS = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => `chapter-${n}`);
const STEP = 0.25;

function chapter(id: string): GameContent {
  const content = buildContent({
    shift: readJson(`data/shifts/${id}.json`),
    difficulties: readJson('data/shifts/difficulties.json'),
    night: readJson('data/missions/night-01.json'),
    facility: readJson('data/facility/nodo-tomebamba.json'),
    ashrae: readJson('data/standards/ashrae-tc99-2021.json'),
    rowMission: readJson('data/missions/ch01-row-c.json'),
  });
  // Sin amenaza: aquí se prueban las misiones (la amenaza tiene sus propias pruebas).
  return {
    ...content,
    night: {
      ...content.night,
      threat: { ...content.night.threat, aggressionByHour: Array(8).fill(0) },
    },
  };
}

function goTo(state: SessionState, zone: LocationId): SessionState {
  return state.player.location === zone ? state : enterZone(state, zone);
}

/** Sentado en el escritorio del NOC. */
function atDesk(state: SessionState): SessionState {
  return sit(goTo(state, 'noc'));
}

/** Baldosas donde hacen falta y paneles ciegos en todos los huecos. */
function fixRow(state: SessionState, content: GameContent): SessionState {
  let s = goTo(state, 'cold-aisle');
  const solution =
    findTileSolution(s.thermalRow, content.thermal.spec, content.thermal.range) ?? [];
  s.thermalRow.tiles.forEach((tile, index) => {
    if (tile === 'perforated' && !solution.includes(index)) s = pressTile(s, content, index);
  });
  solution.forEach((index) => {
    if (s.thermalRow.tiles[index] === 'solid') s = pressTile(s, content, index);
  });
  const closed = blankAllHoles(s.thermalRow);
  s.thermalRow.racks.forEach((rack, r) =>
    rack.slots.forEach((slot, level) => {
      if (slot.kind === 'empty' && !slot.blanked && closed.racks[r]?.slots[level])
        s = pressSlot(s, content, r, level);
    }),
  );
  return s;
}

/** Lo que haría un buen operador para cumplir un paso, solo con las acciones del juego. */
function doStep(state: SessionState, content: GameContent, step: MissionStepDef): SessionState {
  const { fact } = step.check;
  if (fact === 'player.location' && 'equals' in step.check) {
    return goTo(state, step.check.equals as LocationId);
  }
  if (fact === 'story.handoverRead') return markHandoverRead(state);
  if (fact === 'access.registered') return registerAtGate(goTo(state, 'reception'));
  if (fact === 'map.opened') return openPlan(atDesk(state));
  if (fact === 'map.correct') {
    let s = openPlan(atDesk(state));
    for (const zone of content.floorPlan.zones) {
      s = markPlanZone(s, content, s.floorPlan.letters[zone.id] ?? '', zone.id);
    }
    return s;
  }
  if (fact === 'thermal.measured') return measureThermal(goTo(state, 'cold-aisle'));
  if (fact === 'thermal.outOfRange') return fixRow(state, content);
  if (fact === 'power.atsMode' || fact === 'power.source') {
    return pressAts(goTo(state, 'electrical-room'), content, 'auto');
  }
  if (fact === 'power.nonCriticalShed') {
    let s = goTo(state, 'electrical-room');
    for (const circuit of content.power.circuits.filter((c) => !c.critical)) {
      s = pressCircuit(s, content, circuit.id, false);
    }
    return s;
  }
  if (fact.startsWith('exercise.')) {
    const exercise = content.shift.exercises?.find((e) => `exercise.${e.id}` === fact);
    if (!exercise) throw new Error(`Ejercicio desconocido: ${fact}`);
    const there = exercise.place === 'desk' ? atDesk(state) : goTo(state, exercise.place);
    return answerExercise(there, content, exercise.id, exercise.answer);
  }
  throw new Error(`El operador de prueba no sabe cumplir ${fact}`);
}

/** Juega el turno entero: en cada paso del reloj, atiende el paso pendiente de cada misión. */
function playPerfectly(content: GameContent, seed: number): SessionState {
  let s = createSession(content, seed, 'operador');
  while (s.status === 'playing') {
    const facts = sessionFacts(s, content);
    for (const mission of content.shift.missions) {
      const state = s.shift.missions.find((m) => m.id === mission.id);
      if (state?.status !== 'active') continue;
      const pending = mission.steps.filter((step) => !state.completedSteps.includes(step.id));
      const next = mission.ordered ? pending.slice(0, 1) : pending;
      for (const step of next) {
        if (!checkPasses(step.check, facts)) s = doStep(s, content, step);
      }
    }
    s = tickSession(s, content, STEP);
  }
  return s;
}

describe('la campaña completa se puede jugar', () => {
  it.each(CHAPTERS)('%s: un buen operador lo termina con 100 puntos', (id) => {
    const content = chapter(id);
    const end = playPerfectly(content, 2026);
    expect(end.status, `${id}: ${end.lossReason ?? ''}`).toBe('won');
    const report = shiftReport(end, content);
    expect(report.lines.every((line) => line.status === 'completed')).toBe(true);
    expect(report.score).toBe(100);
  });

  it.each(CHAPTERS)('%s: si nadie hace nada, la oscuridad o la amenaza terminan el turno', (id) => {
    const content = chapter(id);
    let s = createSession(content, 7, 'operador');
    while (s.status === 'playing') s = tickSession(s, content, STEP);
    const report = shiftReport(s, content);
    expect(report.lines.some((line) => line.status === 'failed')).toBe(true);
    expect(report.score).toBe(0);
  });
});
