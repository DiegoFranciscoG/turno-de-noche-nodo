import { describe, expect, it } from 'vitest';
import {
  atmosphereFor,
  flicker,
  FLICKER_HZ,
  heartbeatEnvelope,
  MAX_HEART_BPM,
} from '../../src/app/atmosphere';
import { buildContent } from '../../src/app/content';
import { formatDuration } from '../../src/app/format';
import {
  accessLogView,
  activeViews,
  backupView,
  circuitViews,
  dreadStage,
  missionViews,
  nextUpcoming,
  powerView,
  thermalView,
} from '../../src/app/hud-model';
import {
  connectCable,
  createSession,
  markHandoverRead,
  enterZone,
  sit,
  measureThermal,
  openBackupConsole,
  pressCircuit,
  rerunBackupJob,
  tickSession,
  type GameContent,
  type SessionState,
} from '../../src/app/session';
import { SessionController } from '../../src/app/session-controller';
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

/** Sin amenaza: estas pruebas miran la interfaz, no la supervivencia. */
const calm: GameContent = {
  ...content,
  night: {
    ...content.night,
    threat: { ...content.night.threat, aggressionByHour: Array(8).fill(0) },
  },
};

/** Sin corte de energía: para llegar a la madrugada sin apagón. */
const quiet: GameContent = {
  ...calm,
  shift: {
    ...calm.shift,
    missions: calm.shift.missions.map((mission) => ({
      ...(mission.id === 'utility-outage' ? { ...mission, trigger: undefined } : mission),
      expire: { ...mission.expire, dreadPenalty: 0 },
    })),
    dread: { ...calm.shift.dread, urgencyWeight: 0 },
  },
};

function until(state: SessionState, clock: string, def: GameContent = calm): SessionState {
  const target = minutesFromStart(clock, content.shift.startHour);
  let next = state;
  while (next.status === 'playing' && next.shift.minute < target)
    next = tickSession(next, def, 0.25);
  return next;
}

describe('modelo de la interfaz', () => {
  it('nombra la tensión por tramos', () => {
    expect([0, 0.3, 0.6, 0.9].map(dreadStage)).toEqual(['calm', 'uneasy', 'tense', 'panic']);
  });

  it('formatea minutos de juego', () => {
    expect(formatDuration(12.2)).toBe('13 min');
    expect(formatDuration(65)).toBe('1 h 05 min');
    expect(formatDuration(-3)).toBe('0 min');
    expect(formatDuration(Number.POSITIVE_INFINITY)).toBe('—');
  });

  it('la hoja de turno lista las cinco misiones con sus pasos y la primera en curso', () => {
    let s = until(createSession(content, 1, 'operador'), '08:01');
    s = markHandoverRead(s);
    s = tickSession(s, content, 0.25);
    const views = missionViews(s, content);
    expect(views.map((view) => view.id)).toEqual([
      'handover',
      'cooling-round',
      'utility-outage',
      'backup-check',
      'badge-0213',
    ]);
    const [handover] = activeViews(views);
    expect(handover?.id).toBe('handover');
    expect(handover?.steps.map((step) => step.done)).toEqual([true, false]);
    expect(handover?.remaining).toBeGreaterThan(20);
    expect(nextUpcoming(views)?.id).toBe('cooling-round');
  });

  it('en el corte el plazo es la batería y la energía se muestra en minutos', () => {
    const s = until(createSession(content, 1, 'operador'), '09:42');
    const outage = missionViews(s, content).find((view) => view.id === 'utility-outage');
    expect(outage?.status).toBe('active');
    expect(outage?.deadlineIsBattery).toBe(true);
    const power = powerView(s, content);
    expect(power.source).toBe('battery');
    expect(power.minutesLeft).toBeGreaterThan(40);
    expect(power.minutesLeft).toBeLessThan(60);
    expect(power.percent).toBeLessThan(100);
    expect(power.loadKw).toBeCloseTo(5.6, 5);
  });

  it('con la red eléctrica no hay autonomía que contar', () => {
    const power = powerView(createSession(content, 1, 'operador'), content);
    expect(power).toMatchObject({ source: 'utility', minutesLeft: null, percent: 100 });
  });
});

describe('vistas de las estaciones y consolas', () => {
  it('la fila C se ve igual hasta medir; al medir aparecen temperaturas y el panel caliente', () => {
    let s = enterZone(createSession(content, 4242, 'operador'), 'cold-aisle');
    s = until(s, '08:04');
    const before = thermalView(s, content);
    expect(before.measured).toBe(false);
    expect(before.racks.map((rack) => rack.id)).toEqual(['C5', 'C6', 'C7', 'C8', 'C9']);
    expect(before.racks.flatMap((r) => r.slots).every((slot) => slot.inletC === null)).toBe(true);
    const c7 = before.racks.find((rack) => rack.id === 'C7');
    expect(c7?.slots.filter((slot) => slot.look === 'panel')).toHaveLength(2);

    const after = thermalView(measureThermal(s), content);
    expect(after.measured).toBe(true);
    const servers = after.racks.flatMap((r) => r.slots).filter((slot) => slot.look === 'server');
    expect(servers.every((slot) => slot.inletC !== null && slot.inRange !== null)).toBe(true);
    const hot = after.racks
      .flatMap((r) => r.slots)
      .filter((slot) => slot.surfaceC !== null && slot.surfaceC > after.range.max);
    expect(hot.length).toBeGreaterThan(0);
    expect(after.perforatedMax).toBe(3);
  });

  it('el tablero muestra cada circuito y su estado', () => {
    let s = until(createSession(content, 1, 'operador'), '09:41');
    s = enterZone(s, 'electrical-room');
    s = until(s, '09:44');
    s = pressCircuit(s, content, 'office-lights', false);
    const circuits = circuitViews(s, content);
    expect(circuits.find((c) => c.id === 'office-lights')).toMatchObject({
      on: false,
      critical: false,
    });
    expect(circuits.find((c) => c.id === 'racks-c-d')).toMatchObject({ on: true, critical: true });
  });

  it('la consola de respaldos explica la regla 3-2-1 y el reintento', () => {
    let s = openBackupConsole(sit(createSession(content, 1, 'operador')));
    const initial = backupView(s, content);
    expect(initial.rule.met).toBe(false);
    expect(initial.jobs.find((job) => job.id === 'cloud')).toMatchObject({ status: 'failed' });
    s = rerunBackupJob(s, content, 'cloud');
    // Sin red, la copia en la nube no puede reintentarse.
    expect(backupView(s, content).jobs.find((job) => job.id === 'cloud')?.status).toBe('failed');
    s = sit(enterZone(connectCable(enterZone(s, 'cold-aisle')), 'noc'));
    s = rerunBackupJob(s, content, 'cloud');
    expect(backupView(s, content).jobs.find((job) => job.id === 'cloud')?.status).toBe('running');
  });

  it('la bitácora solo muestra los accesos que ya ocurrieron y marca el de 02:13', () => {
    const early = accessLogView(until(createSession(content, 1, 'operador'), '08:10'), content);
    expect(early.map((entry) => entry.time)).toEqual(['08:04']);
    const late = accessLogView(until(createSession(quiet, 1, 'operador'), '12:14', quiet), quiet);
    expect(late.filter((entry) => entry.suspicious).map((entry) => entry.badge)).toEqual(['0213']);
  });
});

describe('atmósfera de la tensión (WCAG 2.3.1)', () => {
  it('más tensión: más niebla, menos color, latido más rápido', () => {
    const calm = atmosphereFor(0, { reduceMotion: false, blackout: false });
    const panic = atmosphereFor(1, { reduceMotion: false, blackout: false });
    expect(panic.fogDensity).toBeGreaterThan(calm.fogDensity);
    expect(panic.desaturate).toBeGreaterThan(calm.desaturate);
    expect(panic.heartbeatBpm).toBe(MAX_HEART_BPM);
    expect(calm.flickerDepth).toBe(0);
    expect(panic.flickerDepth).toBeGreaterThan(0);
  });

  it('reducir movimiento quita oscilaciones y pulsos', () => {
    const look = atmosphereFor(1, { reduceMotion: true, blackout: false });
    expect(look.flickerDepth).toBe(0);
    expect(look.pulseDepth).toBe(0);
  });

  it('las luces y el latido nunca cambian más de 3 veces por segundo', () => {
    expect(FLICKER_HZ).toBeLessThanOrEqual(3);
    expect(MAX_HEART_BPM / 60).toBeLessThanOrEqual(3);
    // Cuenta los mínimos de la oscilación de las luces en 20 s, muestreando a 500 Hz.
    let minima = 0;
    let previous = flicker(0, 1);
    let falling = false;
    for (let i = 1; i <= 10_000; i++) {
      const value = flicker(i / 500, 1);
      if (value > previous && falling) minima += 1;
      falling = value < previous;
      previous = value;
    }
    expect(minima / 20).toBeLessThanOrEqual(3);
    expect(flicker(0.37, 0)).toBe(1);
  });

  it('el latido tiene dos golpes y queda entre 0 y 1', () => {
    const samples = Array.from({ length: 200 }, (_, i) => heartbeatEnvelope(i / 200, 60));
    expect(Math.max(...samples)).toBeLessThanOrEqual(1);
    expect(Math.min(...samples)).toBeGreaterThanOrEqual(0);
    expect(heartbeatEnvelope(0.05, 60)).toBeGreaterThan(0.9);
    expect(heartbeatEnvelope(0.6, 60)).toBeLessThan(0.05);
  });
});

describe('controlador de la sesión', () => {
  const settings = {
    scares: false,
    reduceMotion: true,
    sound: false,
    voice: false,
    difficulty: 'operador',
    shift: 'shift-01',
  } as const;

  it('pasa por la cinemática y solo corre el turno al jugar', () => {
    const controller = new SessionController(content, 5, 'N1-0005', settings);
    controller.beginOpening();
    controller.tick(1);
    expect(controller.store.state.phase).toBe('opening');
    expect(controller.store.state.session.shift.minute).toBe(0);
    controller.start();
    controller.tick(0.2);
    expect(controller.store.state.session.shift.minute).toBeGreaterThan(0);
  });

  it('entrega los eventos de todos los pasos del cuadro y se detiene en pausa', () => {
    const controller = new SessionController(content, 5, 'N1-0005', settings);
    controller.start();
    controller.tick(0.2);
    expect(controller.store.state.events).toContainEqual({
      type: 'mission-started',
      missionId: 'handover',
    });
    controller.setPaused(true);
    const minute = controller.store.state.session.shift.minute;
    controller.tick(0.25);
    expect(controller.store.state.session.shift.minute).toBe(minute);
    controller.setPaused(false);
    controller.tick(0.25);
    expect(controller.store.state.session.shift.minute).toBeGreaterThan(minute);
  });

  it('las acciones limpian los eventos ya entregados', () => {
    const controller = new SessionController(content, 5, 'N1-0005', settings);
    controller.start();
    controller.tick(0.2);
    controller.markHandoverRead();
    expect(controller.store.state.events).toEqual([]);
    expect(controller.store.state.session.player.handoverRead).toBe(true);
  });
});
