import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { facilityParams, FacilitySchema } from '../../src/data/facility-schemas';
import {
  advanceBackup,
  createBackup,
  evaluateRule321,
  openConsole,
  rerunJob,
} from '../../src/sim/backup';
import {
  createItsm,
  deriveImpact,
  deriveUrgency,
  fileTicket,
  hasCorrectTicket,
  priorityFor,
  reviewAccessLog,
} from '../../src/sim/itsm';
import {
  advancePower,
  batteryMinutesLeft,
  createPower,
  failUtility,
  nonCriticalShed,
  powerLoadKw,
  powerSource,
  setAtsMode,
  setCircuit,
  setExtraLoad,
  type PowerState,
} from '../../src/sim/power';
import { readJson } from './fixtures';

const facility = facilityParams(
  v.parse(FacilitySchema, readJson('data/facility/nodo-tomebamba.json')),
);
const { power, backup, itsm } = facility;

function runPower(state: PowerState, minutes: number): PowerState {
  let next = state;
  for (let t = 0; t < minutes; t++) next = advancePower(next, power, 1);
  return next;
}

function shedAll(state: PowerState): PowerState {
  return power.circuits
    .filter((circuit) => !circuit.critical)
    .reduce((current, circuit) => setCircuit(current, power, circuit.id, false).state, state);
}

describe('energía: UPS, ATS y generador (casos calculados a mano)', () => {
  it('con red normal no se usa la batería y el ATS quedó en manual', () => {
    const state = createPower(power);
    expect(powerSource(state)).toBe('utility');
    expect(state.atsMode).toBe('manual');
    expect(batteryMinutesLeft(state, power)).toBe(Number.POSITIVE_INFINITY);
  });

  it('en el corte, 5,6 kWh con 5,6 kW de carga duran 60 minutos', () => {
    const outage = failUtility(createPower(power));
    expect(powerSource(outage)).toBe('battery');
    expect(powerLoadKw(outage, power)).toBeCloseTo(5.6, 9);
    expect(batteryMinutesLeft(outage, power)).toBeCloseTo(60, 9);
    const later = runPower(outage, 30);
    expect(later.energyKWh).toBeCloseTo(2.8, 9);
  });

  it('desconectar lo no crítico alarga la autonomía', () => {
    const outage = failUtility(createPower(power));
    const shed = shedAll(outage);
    expect(nonCriticalShed(shed, power)).toBe(true);
    expect(powerLoadKw(shed, power)).toBeCloseTo(4.3, 9);
    expect(batteryMinutesLeft(shed, power)).toBeGreaterThan(batteryMinutesLeft(outage, power));
  });

  it('un circuito crítico no se puede bajar: se registra el error y no cambia nada', () => {
    const state = createPower(power);
    const result = setCircuit(state, power, 'racks-c-d', false);
    expect(result.mistake).toBe('shed-critical');
    expect(result.state).toBe(state);
  });

  it('con el ATS en manual el generador nunca toma la carga', () => {
    const outage = runPower(failUtility(createPower(power)), 10);
    expect(powerSource(outage)).toBe('battery');
  });

  it('en automático el generador toma la carga tras su tiempo de arranque y recarga el UPS', () => {
    const outage = runPower(failUtility(createPower(power)), 5);
    const auto = setAtsMode(outage, 'auto');
    expect(auto.mistake).toBeNull();
    const starting = runPower(auto.state, 1);
    expect(powerSource(starting)).toBe('battery');
    const online = runPower(auto.state, 2);
    expect(powerSource(online)).toBe('generator');
    expect(runPower(online, 10).energyKWh).toBeGreaterThan(online.energyKWh);
  });

  it('apagar el ATS durante el corte es un error con explicación', () => {
    expect(setAtsMode(failUtility(createPower(power)), 'off').mistake).toBe('ats-off');
  });

  it('sin batería hay apagón, y las puertas del NOC suman carga', () => {
    const heavy = setExtraLoad(failUtility(createPower(power)), 1.5);
    expect(powerLoadKw(heavy, power)).toBeCloseTo(7.1, 9);
    expect(powerSource(runPower(heavy, 50))).toBe('none');
  });
});

describe('respaldo: regla 3-2-1', () => {
  it('esta noche no se cumple: solo dos copias, ambas en disco y en el sitio', () => {
    expect(evaluateRule321(createBackup(backup), backup)).toEqual({
      copies: 2,
      media: 1,
      offsite: 0,
      met: false,
    });
  });

  it('recuperar solo la cinta no basta: falta la copia fuera del sitio', () => {
    let state = rerunJob(openConsole(createBackup(backup)), backup, 'tape');
    state = advanceBackup(state, 10);
    expect(evaluateRule321(state, backup)).toMatchObject({ copies: 3, offsite: 0, met: false });
  });

  it('recuperar la copia en la nube cumple la regla cuando termina la tarea', () => {
    let state = rerunJob(createBackup(backup), backup, 'cloud');
    state = advanceBackup(state, 5);
    expect(evaluateRule321(state, backup).met).toBe(false);
    state = advanceBackup(state, 1);
    expect(evaluateRule321(state, backup).met).toBe(true);
  });

  it('reintentar una tarea que ya terminó bien no hace nada', () => {
    const state = createBackup(backup);
    expect(rerunJob(state, backup, 'nas')).toBe(state);
    expect(() => rerunJob(state, backup, 'nada')).toThrow(RangeError);
  });
});

describe('incidentes: prioridad por impacto × urgencia', () => {
  it('deduce impacto y urgencia de los hechos, no de una respuesta guardada', () => {
    const facts = { servicesDown: 0, securityBreach: true, canWorsen: true, evidenceAtRisk: true };
    expect(deriveImpact(facts)).toBe('medio');
    expect(deriveUrgency(facts)).toBe('alto');
    expect(deriveImpact({ ...facts, servicesDown: 2 })).toBe('alto');
    expect(deriveUrgency({ ...facts, canWorsen: false, evidenceAtRisk: false })).toBe('medio');
    expect(priorityFor(itsm, 'medio', 'alto')).toBe(2);
  });

  it('un ticket bien clasificado cumple; uno mal clasificado no', () => {
    const state = reviewAccessLog(createItsm());
    const wrong = fileTicket(state, itsm, {
      scenarioId: 'badge-0213',
      category: 'acceso-fisico',
      impact: 'bajo',
      urgency: 'bajo',
    });
    expect(wrong.correct).toBe(false);
    expect(hasCorrectTicket(wrong.state, itsm, 'badge-0213')).toBe(false);
    const right = fileTicket(wrong.state, itsm, {
      scenarioId: 'badge-0213',
      category: 'acceso-fisico',
      impact: 'medio',
      urgency: 'alto',
    });
    expect(right.correct).toBe(true);
    expect(right.state.tickets.at(-1)?.priority).toBe(2);
    expect(hasCorrectTicket(right.state, itsm, 'badge-0213')).toBe(true);
  });

  it('rechaza datos con categorías inexistentes', () => {
    const raw = readJson('data/facility/nodo-tomebamba.json') as {
      itsm: { scenarios: { category: string }[] };
    };
    const broken = structuredClone(raw);
    const scenario = broken.itsm.scenarios[0];
    if (scenario) scenario.category = 'inventada';
    expect(v.safeParse(FacilitySchema, broken).success).toBe(false);
  });
});
