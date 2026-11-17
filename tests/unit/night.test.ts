import fc from 'fast-check';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { NightMissionSchema } from '../../src/data/schemas';
import {
  advanceNight,
  autonomyHours,
  batteryPercent,
  clockMinutes,
  createNight,
  loadKw,
  selectCamera,
  threatAtDoor,
  toggleDoor,
  toggleLight,
  toggleMonitor,
  type NightParams,
  type NightState,
} from '../../src/sim/night';
import { readJson } from './fixtures';

const mission = v.parse(NightMissionSchema, readJson('data/missions/night-01.json'));
const params: NightParams = mission.night;
const STEP = 0.5;

function run(
  start: NightState,
  config: NightParams,
  seconds: number,
  each: (state: NightState) => NightState = (state) => state,
): NightState {
  let state = start;
  for (let t = 0; t < seconds && state.status === 'playing'; t += STEP) {
    state = advanceNight(each(state), config, STEP);
  }
  return state;
}

const withThreat = (patch: Partial<NightParams['threat']>): NightParams => ({
  ...params,
  threat: { ...params.threat, ...patch },
});

describe('noche 1: reloj y energía del UPS', () => {
  it('empieza a las 22:00 con la batería llena y las puertas abiertas', () => {
    const night = createNight(params, 1);
    expect(clockMinutes(night, params)).toBe(22 * 60);
    expect(batteryPercent(night, params.ups)).toBe(100);
    expect(night.doors).toEqual({ left: false, right: false });
    expect(night.threatRoom).toBe('reception');
  });

  it('una hora de juego con la carga base consume 0,35 kWh (energía = potencia × tiempo)', () => {
    const night = run(createNight(params, 1), params, params.realSecondsPerGameHour);
    expect(night.energyKWh).toBeCloseTo(6 - 0.35, 9);
    expect(clockMinutes(night, params)).toBeCloseTo(23 * 60, 6);
    expect(autonomyHours(night, params.ups)).toBeCloseTo(5.65 / 0.35, 9);
  });

  it('cada sistema encendido suma su carga', () => {
    let night = createNight(params, 1);
    night = toggleLight(toggleDoor(toggleMonitor(night), 'left'), 'right');
    expect(loadKw(night, params.ups)).toBeCloseTo(0.35 + 0.25 + 0.6 + 0.15, 9);
  });

  it('si el UPS se agota hay apagón: se libera todo y la amenaza llega a una puerta', () => {
    const tiny: NightParams = { ...params, ups: { ...params.ups, usableEnergyKWh: 0.05 } };
    const night = run(createNight(tiny, 1), tiny, 20, (state) =>
      state.doors.left ? state : toggleDoor(state, 'left'),
    );
    expect(night.blackout).toBe(true);
    expect(night.doors).toEqual({ left: false, right: false });
    expect(night.monitorOpen).toBe(false);
    expect(night.energyKWh).toBe(0);
    const later = run(night, tiny, params.threat.blackoutAttackSeconds + 1);
    expect(later.status).toBe('lost');
  });
});

describe('noche 1: la amenaza', () => {
  it('no se mueve antes de la hora en que se activa', () => {
    const night = run(
      createNight(params, 7),
      withThreat({ aggressionByHour: Array(8).fill(1) }),
      40,
    );
    expect(night.lastMove).toBeNull();
  });

  it('no se mueve mientras la observas en la cámara', () => {
    const always = withThreat({ activeFromHour: 0, aggressionByHour: Array(8).fill(1) });
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), (seed) => {
        const night = run(createNight(always, seed), always, 120, (state) =>
          state.monitorOpen && state.camera === 'CAM 4'
            ? state
            : selectCamera(state, always, 'CAM 4'),
        );
        return night.threatRoom === 'reception' && night.lastMove === null;
      }),
      { numRuns: 50 },
    );
  });

  it('con las puertas cerradas nunca ataca (con energía suficiente)', () => {
    const safe: NightParams = {
      ...withThreat({ activeFromHour: 0, aggressionByHour: Array(8).fill(1) }),
      ups: { ...params.ups, usableEnergyKWh: 100 },
    };
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), (seed) => {
        const start = toggleDoor(toggleDoor(createNight(safe, seed), 'left'), 'right');
        return run(start, safe, 400).status === 'won';
      }),
      { numRuns: 30 },
    );
  });

  it('con las puertas abiertas y máxima agresividad, ataca antes del amanecer', () => {
    const relentless = withThreat({ activeFromHour: 0, aggressionByHour: Array(8).fill(1) });
    const night = run(createNight(relentless, 3), relentless, 400);
    expect(night.status).toBe('lost');
  });

  it('frente a una puerta cerrada espera y luego se retira a recepción', () => {
    const relentless = withThreat({ activeFromHour: 0, aggressionByHour: Array(8).fill(1) });
    let atDoor = { ...createNight(relentless, 5), threatRoom: 'left-door' };
    atDoor = toggleDoor(atDoor, 'left');
    expect(threatAtDoor(atDoor, relentless, 'left')).toBe(true);
    const after = run(atDoor, relentless, relentless.threat.doorWaitSeconds + STEP);
    expect(after.threatRoom).toBe('reception');
    expect(after.status).toBe('playing');
  });

  it('sobrevivir hasta las 06:00 gana la noche', () => {
    const calm = withThreat({ aggressionByHour: Array(8).fill(0) });
    const night = run(createNight(calm, 9), calm, 400);
    expect(night.status).toBe('won');
    expect(clockMinutes(night, calm)).toBeGreaterThanOrEqual(30 * 60);
  });

  it('la misma semilla y las mismas acciones dan el mismo resultado (T-01)', () => {
    const script = (state: NightState): NightState =>
      Math.round(state.elapsedSeconds) % 9 === 0 ? toggleMonitor(state) : state;
    const a = run(createNight(params, 2024), params, 360, script);
    const b = run(createNight(params, 2024), params, 360, script);
    expect(a).toEqual(b);
  });
});

describe('noche 1: acciones', () => {
  it('después del final o en apagón, las acciones no cambian nada', () => {
    const ended: NightState = { ...createNight(params, 1), status: 'won' };
    expect(toggleDoor(ended, 'left')).toBe(ended);
    const dark: NightState = { ...createNight(params, 1), blackout: true };
    expect(toggleMonitor(dark)).toBe(dark);
  });

  it('rechaza cámaras que no existen', () => {
    expect(() => selectCamera(createNight(params, 1), params, 'CAM 9')).toThrow(RangeError);
  });

  it('el archivo de la noche valida su esquema', () => {
    expect(v.safeParse(NightMissionSchema, readJson('data/missions/night-01.json')).success).toBe(
      true,
    );
  });
});
