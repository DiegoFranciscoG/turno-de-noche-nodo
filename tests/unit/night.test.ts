import fc from 'fast-check';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { NightMissionSchema } from '../../src/data/schemas';
import {
  advanceNight,
  CALM_ENVIRONMENT,
  createNight,
  nocLoadKw,
  selectCamera,
  threatAtDoor,
  toggleDoor,
  toggleLight,
  toggleMonitor,
  type NightEnvironment,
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
  env: NightEnvironment = CALM_ENVIRONMENT,
): NightState {
  let state = start;
  for (let t = 0; t < seconds && state.status === 'playing'; t += STEP) {
    state = advanceNight(each(state), config, STEP, env);
  }
  return state;
}

const withThreat = (patch: Partial<NightParams['threat']>): NightParams => ({
  ...params,
  threat: { ...params.threat, ...patch },
});
const relentless = withThreat({ activeFromHour: 0, aggressionByHour: Array(8).fill(1) });

describe('noche: carga del NOC', () => {
  it('cada sistema encendido suma su carga al UPS', () => {
    let night = createNight(params, 1);
    expect(nocLoadKw(night, params.noc)).toBe(0);
    night = toggleLight(toggleDoor(toggleMonitor(night), 'left'), 'right');
    expect(nocLoadKw(night, params.noc)).toBeCloseTo(0.25 + 0.6 + 0.15, 9);
  });

  it('el apagón libera las cerraduras, apaga todo y la amenaza va a una puerta', () => {
    const closed = toggleDoor(toggleMonitor(createNight(params, 1)), 'left');
    const dark = advanceNight(closed, params, STEP, { ...CALM_ENVIRONMENT, blackout: true });
    expect(dark.blackout).toBe(true);
    expect(dark.doors).toEqual({ left: false, right: false });
    expect(dark.monitorOpen).toBe(false);
    expect(nocLoadKw(dark, params.noc)).toBe(0);
    const later = run(dark, params, params.threat.blackoutAttackSeconds + 1, undefined, {
      ...CALM_ENVIRONMENT,
      blackout: true,
    });
    expect(later.status).toBe('lost');
  });

  it('si vuelve la energía, el apagón termina y se puede volver a cerrar', () => {
    const dark = advanceNight(createNight(params, 1), params, STEP, {
      ...CALM_ENVIRONMENT,
      blackout: true,
    });
    const back = advanceNight(dark, params, STEP, CALM_ENVIRONMENT);
    expect(back.blackout).toBe(false);
    expect(toggleDoor(back, 'left').doors.left).toBe(true);
  });
});

describe('noche: la amenaza', () => {
  it('no se mueve antes de la hora en que se activa', () => {
    const night = run(
      createNight(params, 7),
      withThreat({ aggressionByHour: Array(8).fill(1) }),
      60,
    );
    expect(night.lastMove).toBeNull();
  });

  it('no se mueve mientras la observas en la cámara', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), (seed) => {
        const night = run(createNight(relentless, seed), relentless, 120, (state) =>
          state.monitorOpen && state.camera === 'CAM 4'
            ? state
            : selectCamera(state, relentless, 'CAM 4'),
        );
        return night.threatRoom === 'reception' && night.lastMove === null;
      }),
      { numRuns: 50 },
    );
  });

  it('con las puertas cerradas nunca ataca al jugador que está en el NOC', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), (seed) => {
        const start = toggleDoor(toggleDoor(createNight(relentless, seed), 'left'), 'right');
        return run(start, relentless, 700).status === 'won';
      }),
      { numRuns: 30 },
    );
  });

  it('con las puertas abiertas y máxima agresividad, ataca antes del amanecer', () => {
    expect(run(createNight(relentless, 3), relentless, 700).status).toBe('lost');
  });

  it('fuera del NOC no hay puertas: si llega a tu sala, ataca', () => {
    const away = { ...createNight(relentless, 5), threatRoom: 'electrical-room' };
    const env = { ...CALM_ENVIRONMENT, playerRoom: 'electrical-room' };
    const night = run(
      away,
      relentless,
      relentless.threat.attackDelaySeconds + STEP,
      undefined,
      env,
    );
    expect(night.status).toBe('lost');
  });

  it('si esperó en la puerta mientras no estabas, al volver tienes todo el plazo para reaccionar', () => {
    const atDoor = { ...createNight(relentless, 5), threatRoom: 'left-door', nextMoveAt: 1e9 };
    const away = { ...CALM_ENVIRONMENT, playerRoom: 'cold-aisle' };
    const waited = run(atDoor, relentless, 30, undefined, away);
    expect(waited.status).toBe('playing');
    expect(waited.threatRoom).toBe('left-door');
    const back = run(waited, relentless, relentless.threat.attackDelaySeconds - 1);
    expect(back.status).toBe('playing');
    expect(run(back, relentless, 2).status).toBe('lost');
  });

  it('si la amenaza ya estaba en la sala, el plazo cuenta desde que entras; dormida no ataca', () => {
    const config = withThreat({ activeFromHour: 0 });
    const waiting = {
      ...createNight(config, 5),
      threatRoom: 'reception',
      threatInRoomSeconds: 500,
    };
    const visitor = { ...CALM_ENVIRONMENT, playerRoom: 'reception' };
    const limit = config.threat.attackDelaySeconds;
    expect(run(waiting, config, limit - 1, undefined, visitor).status).toBe('playing');
    expect(run(waiting, config, limit + 1, undefined, visitor).status).toBe('lost');
    const asleep = withThreat({ activeFromHour: 1 });
    const early = { ...createNight(asleep, 5), threatRoom: 'reception' };
    expect(run(early, asleep, 30, undefined, visitor).status).toBe('playing');
  });

  it('la tensión vuelve más agresiva a la amenaza', () => {
    const calm = withThreat({ activeFromHour: 0, aggressionByHour: Array(8).fill(0.1) });
    const moves = (factor: number): number => {
      let total = 0;
      for (let seed = 0; seed < 40; seed++) {
        const night = run(createNight(calm, seed), calm, 30, undefined, {
          ...CALM_ENVIRONMENT,
          aggressionFactor: factor,
        });
        if (night.lastMove) total += 1;
      }
      return total;
    };
    expect(moves(5)).toBeGreaterThan(moves(1));
  });

  it('frente a una puerta cerrada espera y luego se retira a recepción', () => {
    let atDoor = { ...createNight(relentless, 5), threatRoom: 'left-door' };
    atDoor = toggleDoor(atDoor, 'left');
    expect(threatAtDoor(atDoor, relentless, 'left')).toBe(true);
    const after = run(atDoor, relentless, relentless.threat.doorWaitSeconds + STEP);
    expect(after.threatRoom).toBe('reception');
    expect(after.status).toBe('playing');
  });

  it('la misma semilla y las mismas acciones dan el mismo resultado (T-01)', () => {
    const script = (state: NightState): NightState =>
      Math.round(state.elapsedSeconds) % 9 === 0 ? toggleMonitor(state) : state;
    expect(run(createNight(params, 2024), params, 600, script)).toEqual(
      run(createNight(params, 2024), params, 600, script),
    );
  });
});

describe('noche: acciones', () => {
  it('después del final o en apagón, las acciones no cambian nada', () => {
    const ended: NightState = { ...createNight(params, 1), status: 'won' };
    expect(toggleDoor(ended, 'left')).toBe(ended);
    const dark: NightState = { ...createNight(params, 1), blackout: true };
    expect(toggleMonitor(dark)).toBe(dark);
  });

  it('rechaza cámaras que no existen', () => {
    expect(() => selectCamera(createNight(params, 1), params, 'CAM 9')).toThrow(RangeError);
  });
});
