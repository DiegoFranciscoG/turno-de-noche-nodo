import { describe, expect, it } from 'vitest';
import { buildContent } from '../../src/app/content';
import {
  connectCable,
  createSession,
  enterZone,
  markHandoverRead,
  measureThermal,
  openBackupConsole,
  pressAts,
  pressCircuit,
  pressDoor,
  pressMonitor,
  pressSlot,
  pressTile,
  rerunBackupJob,
  reviewAccess,
  sessionFacts,
  shiftReport,
  sit,
  stand,
  submitTicket,
  tickSession,
  viewCamera,
  type GameContent,
  type SessionState,
} from '../../src/app/session';
import { blankAllHoles } from '../../src/sim/row';
import { findTileSolution } from '../../src/sim/scenario';
import { minutesFromStart } from '../../src/sim/shift';
import { readJson } from './fixtures';

const content = buildContent({
  shift: readJson('data/shifts/shift-01.json'),
  difficulties: readJson('data/shifts/difficulties.json'),
  night: readJson('data/missions/night-01.json'),
  facility: readJson('data/facility/nodo-tomebamba.json'),
  ashrae: readJson('data/standards/ashrae-tc99-2021.json'),
  rowMission: readJson('data/missions/ch01-row-c.json'),
});

/** Variante sin amenaza para probar solo las misiones (la amenaza tiene sus propias pruebas). */
const calm: GameContent = {
  ...content,
  night: {
    ...content.night,
    threat: { ...content.night.threat, aggressionByHour: Array(8).fill(0) },
  },
};

/** Variante sin corte de energía, para probar misiones posteriores de forma aislada. */
const noOutage: GameContent = {
  ...calm,
  shift: {
    ...calm.shift,
    // Sin corte y sin oscuridad: para probar misiones posteriores de forma aislada.
    missions: calm.shift.missions.map((mission) => ({
      ...(mission.id === 'utility-outage' ? { ...mission, trigger: undefined } : mission),
      expire: { ...mission.expire, dreadPenalty: 0 },
    })),
    dread: { ...calm.shift.dread, urgencyWeight: 0 },
  },
};

const STEP = 0.25;

function until(state: SessionState, def: GameContent, clock: string): SessionState {
  const target = minutesFromStart(clock, def.shift.startHour);
  let next = state;
  while (next.status === 'playing' && next.shift.minute < target)
    next = tickSession(next, def, STEP);
  return next;
}

function wait(state: SessionState, def: GameContent, minutes: number): SessionState {
  let next = state;
  const end = state.shift.minute + minutes;
  while (next.status === 'playing' && next.shift.minute < end) next = tickSession(next, def, STEP);
  return next;
}

function status(state: SessionState, id: string): string | undefined {
  return state.shift.missions.find((mission) => mission.id === id)?.status;
}

/** Juega el turno 1 completo como lo haría un buen operador (T-09 del turno 1). */
function playPerfectShift(def: GameContent): SessionState {
  let s = createSession(def, 4242, 'operador');
  // 22:00 · Recibir el turno.
  s = until(s, def, '08:01');
  s = markHandoverRead(s);
  s = pressMonitor(sit(s), def);
  for (const camera of ['CAM 1', 'CAM 2', 'CAM 3', 'CAM 4', 'CAM 5'])
    s = viewCamera(s, def, camera);
  s = pressMonitor(s, def);
  // 22:30 · Ronda de temperatura en la fila C.
  s = until(s, def, '08:31');
  s = enterZone(s, 'cold-aisle');
  s = wait(s, def, 1);
  s = measureThermal(s);
  s = wait(s, def, 1);
  const solution = findTileSolution(s.thermalRow, def.thermal.spec, def.thermal.range) ?? [];
  s.thermalRow.tiles.forEach((tile, index) => {
    if (tile === 'perforated' && !solution.includes(index)) s = pressTile(s, def, index);
  });
  solution.forEach((index) => {
    if (s.thermalRow.tiles[index] === 'solid') s = pressTile(s, def, index);
  });
  const closed = blankAllHoles(s.thermalRow);
  s.thermalRow.racks.forEach((rack, r) =>
    rack.slots.forEach((slot, level) => {
      if (slot.kind === 'empty' && !slot.blanked && closed.racks[r]?.slots[level])
        s = pressSlot(s, def, r, level);
    }),
  );
  s = wait(s, def, 1);
  s = sit(enterZone(s, 'noc'));
  // 23:40 · Corte de energía.
  s = until(s, def, '09:41');
  s = enterZone(s, 'electrical-room');
  s = wait(s, def, 1);
  for (const circuit of def.power.circuits.filter((c) => !c.critical)) {
    s = pressCircuit(s, def, circuit.id, false);
  }
  s = pressAts(s, def, 'auto');
  s = wait(s, def, def.power.generatorStartMinutes + 1);
  s = sit(enterZone(s, 'noc'));
  // 01:30 · Respaldo nocturno.
  s = until(s, def, '11:31');
  s = connectCable(enterZone(s, 'cold-aisle'));
  s = sit(enterZone(s, 'noc'));
  s = openBackupConsole(s);
  s = rerunBackupJob(s, def, 'cloud');
  // 02:13 · Acceso sin orden de trabajo.
  s = until(s, def, '12:14');
  s = reviewAccess(s);
  s = submitTicket(s, def, { category: 'acceso-fisico', impact: 'medio', urgency: 'alto' });
  return until(s, def, '15:59');
}

describe('turno 1 completo', () => {
  it('un buen operador completa las cinco misiones y sobrevive hasta las 06:00 (T-09)', () => {
    let s = playPerfectShift(calm);
    for (const id of [
      'handover',
      'cooling-round',
      'utility-outage',
      'backup-check',
      'badge-0213',
    ]) {
      expect(status(s, id), id).toBe('completed');
    }
    s = wait(s, calm, 5);
    expect(s.status).toBe('won');
    const report = shiftReport(s, calm);
    expect(report.score).toBe(100);
    expect(report.lines.every((line) => line.lesson.length > 0)).toBe(true);
  });

  it('si nadie atiende el corte, la batería se agota, hay apagón y la tensión se dispara', () => {
    let s = until(createSession(calm, 7, 'operador'), calm, '09:41');
    expect(sessionFacts(s, calm)['power.source']).toBe('battery');
    s = until(s, calm, '11:00');
    expect(status(s, 'utility-outage')).toBe('failed');
    expect(sessionFacts(s, calm)['env.blackout']).toBe(true);
    expect(s.shift.dread).toBeGreaterThan(0.5);
  });

  it('con la amenaza activa, quien se queda sin energía y con puertas abiertas pierde', () => {
    let s = createSession(content, 11, 'turno-real');
    s = until(s, content, '15:59');
    expect(s.status).toBe('lost');
  });

  it('la dificultad Aprendiz da más batería en el corte', () => {
    const minutes = (difficulty: 'aprendiz' | 'operador'): number => {
      const s = until(createSession(calm, 3, difficulty), calm, '09:41');
      return sessionFacts(s, calm)['power.batteryMinutesLeft'] as number;
    };
    expect(minutes('aprendiz')).toBeGreaterThan(minutes('operador'));
  });
});

describe('luz, oscuridad y respaldo físico', () => {
  it('descuidar tareas apaga la luz y el turno se pierde por oscuridad', () => {
    const harsh: GameContent = {
      ...noOutage,
      shift: {
        ...noOutage.shift,
        missions: noOutage.shift.missions.map((mission) => ({
          ...mission,
          expire: { ...mission.expire, dreadPenalty: 0.5 },
        })),
        dread: { ...noOutage.shift.dread, urgencyWeight: 0.6 },
      },
    };
    const s = until(createSession(harsh, 3, 'operador'), harsh, '10:30');
    expect(s.status).toBe('lost');
    expect(s.lossReason).toBe('darkness');
  });

  it('el cable del rack D3 se reconecta en el pasillo frío y desbloquea la copia en la nube', () => {
    let s = until(createSession(noOutage, 2, 'operador'), noOutage, '11:31');
    s = rerunBackupJob(openBackupConsole(sit(s)), noOutage, 'cloud');
    expect(s.feedback).toMatchObject({ missionId: 'backup-check', mistakeId: 'link-down' });
    expect(s.backup.running['cloud']).toBeUndefined();
    expect(connectCable(s)).toBe(s);
    s = connectCable(enterZone(s, 'cold-aisle'));
    expect(sessionFacts(s, noOutage)['backup.linkUp']).toBe(true);
    s = rerunBackupJob(sit(enterZone(s, 'noc')), noOutage, 'cloud');
    expect(s.backup.running['cloud']).toBeGreaterThan(0);
  });
});

describe('reglas de la sesión', () => {
  it('cada acción solo funciona en su lugar', () => {
    let s = createSession(calm, 1, 'operador');
    expect(measureThermal(s)).toBe(s);
    expect(pressAts(s, calm, 'auto')).toBe(s);
    s = enterZone(s, 'cold-aisle');
    expect(pressDoor(s, 'left')).toBe(s);
    expect(sessionFacts(s, calm)['player.location']).toBe('cold-aisle');
    expect(measureThermal(s).thermalMeasured).toBe(true);
  });

  it('salir del NOC cierra el monitor', () => {
    let s = pressMonitor(sit(createSession(calm, 1, 'operador')), calm);
    expect(s.night.monitorOpen).toBe(true);
    s = enterZone(s, 'electrical-room');
    expect(s.night.monitorOpen).toBe(false);
  });

  it('el monitor y las luces se usan sentado; las puertas también de pie en el NOC', () => {
    let s = pressMonitor(sit(createSession(calm, 1, 'operador')), calm);
    s = stand(s);
    expect(s.night.monitorOpen).toBe(false);
    expect(pressMonitor(s, calm)).toBe(s);
    expect(pressDoor(s, 'left').night.doors.left).toBe(true);
    s = sit(s);
    expect(pressMonitor(s, calm).night.monitorOpen).toBe(true);
    expect(sit(enterZone(s, 'reception')).player.seated).toBe(false);
  });

  it('un error genera retroalimentación y baja el puntaje de la misión', () => {
    let s = until(createSession(calm, 2, 'operador'), calm, '09:41');
    s = enterZone(s, 'electrical-room');
    s = wait(s, calm, 1);
    s = pressCircuit(s, calm, 'racks-c-d', false);
    expect(s.feedback).toMatchObject({ missionId: 'utility-outage', mistakeId: 'shed-critical' });
    expect(s.shift.missions.find((m) => m.id === 'utility-outage')?.mistakes).toEqual([
      'shed-critical',
    ]);
  });

  it('un ticket mal clasificado no cumple la misión y explica el error', () => {
    let s = until(createSession(noOutage, 2, 'operador'), noOutage, '12:14');
    s = submitTicket(sit(s), noOutage, {
      category: 'acceso-fisico',
      impact: 'bajo',
      urgency: 'bajo',
    });
    expect(s.feedback?.mistakeId).toBe('ticket-wrong-priority');
    expect(sessionFacts(s, noOutage)['itsm.ticketCorrect']).toBe(false);
  });
});

describe('errores y reloj según los datos del turno', () => {
  it('un error se anota en la misión cuyos datos lo explican, aunque tenga otro nombre', () => {
    // El mismo panel atornillado, en un turno donde lo enseña otra misión (como el capítulo 1).
    const renamed: GameContent = {
      ...noOutage,
      shift: {
        ...noOutage.shift,
        missions: noOutage.shift.missions.map((mission) =>
          mission.id === 'cooling-round' ? { ...mission, id: 'tiles-panels' } : mission,
        ),
      },
    };
    let s = until(createSession(renamed, 3, 'operador'), renamed, '08:31');
    s = enterZone(s, 'cold-aisle');
    const c7 = s.thermalRow.racks.findIndex((rack) => rack.id === 'C7');
    const hidden = s.thermalRow.racks[c7]?.slots.findIndex((slot) => slot.kind === 'hidden') ?? -1;
    s = pressSlot(s, renamed, c7, hidden);
    expect(s.feedback).toMatchObject({ missionId: 'tiles-panels', mistakeId: 'fixed-panel' });
    expect(s.shift.missions.find((m) => m.id === 'tiles-panels')?.mistakes).toEqual([
      'fixed-panel',
    ]);
  });

  it('si ninguna misión explica un error, no se castiga ni se muestra nada', () => {
    const silent: GameContent = {
      ...noOutage,
      shift: {
        ...noOutage.shift,
        missions: noOutage.shift.missions.map((mission) => ({ ...mission, feedback: {} })),
      },
    };
    let s = until(createSession(silent, 3, 'operador'), silent, '08:31');
    s = enterZone(s, 'cold-aisle');
    const c7 = s.thermalRow.racks.findIndex((rack) => rack.id === 'C7');
    const hidden = s.thermalRow.racks[c7]?.slots.findIndex((slot) => slot.kind === 'hidden') ?? -1;
    expect(pressSlot(s, silent, c7, hidden)).toBe(s);
  });

  it('sin tareas en curso el reloj corre más rápido; con una tarea activa, normal', () => {
    const later = (idleTimeScale: number): GameContent => ({
      ...noOutage,
      shift: {
        ...noOutage.shift,
        idleTimeScale,
        missions: noOutage.shift.missions.filter((mission) => mission.id === 'cooling-round'),
      },
    });
    const advance = (def: GameContent, from: SessionState, seconds: number): SessionState => {
      let s = from;
      for (let t = 0; t < seconds; t += STEP) s = tickSession(s, def, STEP);
      return s;
    };
    const rate = noOutage.shift.realSecondsPerGameMinute;
    // Antes de las 08:30 no hay nada en curso: 5 s reales valen 4 veces más minutos.
    const fast = advance(later(4), createSession(later(4), 1, 'operador'), 5);
    const slow = advance(later(1), createSession(later(1), 1, 'operador'), 5);
    expect(fast.shift.minute).toBeCloseTo((5 / rate) * 4, 5);
    expect(slow.shift.minute).toBeCloseTo(5 / rate, 5);
    // Con la ronda de temperatura en curso, el reloj vuelve a su ritmo.
    const active = until(fast, later(4), '08:31');
    const after = advance(later(4), active, 5);
    expect(after.shift.minute - active.shift.minute).toBeCloseTo(5 / rate, 5);
  });
});
