import { describe, expect, it } from 'vitest';
import {
  AltitudeOutOfRangeError,
  deratedAllowableMaxC,
  effectiveInletRangeC,
} from '../../src/sim/ashrae';
import { ashrae } from './fixtures';

describe('rangos ASHRAE con altitud (R-T05, R-T07)', () => {
  it('a nivel del mar se usa el rango recomendado 18–27 °C', () => {
    expect(effectiveInletRangeC(ashrae, 'A1', 0)).toEqual({ min: 18, max: 27 });
  });

  it('bajo 900 m no hay reducción del máximo permitido', () => {
    expect(deratedAllowableMaxC(ashrae, 'A1', 900)).toBe(32);
  });

  it('A1 a 2550 m: 32 − 1650/300 = 26,5 °C y manda sobre el recomendado', () => {
    expect(deratedAllowableMaxC(ashrae, 'A1', 2550)).toBeCloseTo(26.5, 10);
    expect(effectiveInletRangeC(ashrae, 'A1', 2550)).toEqual({ min: 18, max: 26.5 });
  });

  it('A2 a 2550 m: el máximo reducido (29,5 °C) no baja del recomendado', () => {
    expect(deratedAllowableMaxC(ashrae, 'A2', 2550)).toBeCloseTo(29.5, 10);
    expect(effectiveInletRangeC(ashrae, 'A2', 2550)).toEqual({ min: 18, max: 27 });
  });

  it('A3 y A4 usan su propio factor de reducción', () => {
    expect(deratedAllowableMaxC(ashrae, 'A3', 2550)).toBeCloseTo(40 - 1650 / 175, 10);
    expect(deratedAllowableMaxC(ashrae, 'A4', 2550)).toBeCloseTo(45 - 1650 / 125, 10);
    expect(effectiveInletRangeC(ashrae, 'A4', 2550).max).toBe(27);
  });

  it('H1 a 2550 m: 25 − 1650/500 = 21,7 °C', () => {
    expect(effectiveInletRangeC(ashrae, 'H1', 2550)).toEqual({ min: 18, max: 21.7 });
    expect(effectiveInletRangeC(ashrae, 'H1', 1000)).toEqual({ min: 18, max: 22 });
  });

  it('a 2400 m o menos manda el recomendado aunque haya reducción', () => {
    expect(effectiveInletRangeC(ashrae, 'A1', 2400)).toEqual({ min: 18, max: 27 });
  });

  it('rechaza altitudes fuera del rango de operación', () => {
    expect(() => effectiveInletRangeC(ashrae, 'A1', 3100)).toThrow(AltitudeOutOfRangeError);
    expect(() => effectiveInletRangeC(ashrae, 'A1', -1)).toThrow(AltitudeOutOfRangeError);
  });
});
