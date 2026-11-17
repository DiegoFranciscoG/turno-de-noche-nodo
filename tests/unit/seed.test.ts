import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  decodeSeed,
  encodeSeed,
  mulberry32,
  pickDistinct,
  randomInt,
  SEED_SPACE,
} from '../../src/sim/seed';

describe('generador con semilla', () => {
  it('la misma semilla produce la misma secuencia (T-01)', () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    const seqA = Array.from({ length: 50 }, () => a());
    const seqB = Array.from({ length: 50 }, () => b());
    expect(seqA).toEqual(seqB);
    expect(seqA.every((x) => x >= 0 && x < 1)).toBe(true);
  });

  it('semillas distintas producen secuencias distintas', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });

  it('randomInt respeta los límites', () => {
    fc.assert(
      fc.property(
        fc.integer(),
        fc.integer({ min: -50, max: 50 }),
        fc.nat(40),
        (seed, min, span) => {
          const value = randomInt(mulberry32(seed), min, min + span);
          return Number.isInteger(value) && value >= min && value <= min + span;
        },
      ),
    );
    expect(() => randomInt(mulberry32(1), 3, 2)).toThrow(RangeError);
  });

  it('pickDistinct devuelve valores distintos dentro del rango', () => {
    fc.assert(
      fc.property(fc.integer(), fc.nat(12), (seed, size) => {
        const count = Math.floor(size / 2);
        const values = pickDistinct(mulberry32(seed), count, 0, size);
        return (
          values.length === count &&
          new Set(values).size === count &&
          values.every((x) => x >= 0 && x <= size)
        );
      }),
    );
    expect(() => pickDistinct(mulberry32(1), 5, 0, 2)).toThrow(RangeError);
  });
});

describe('códigos de semilla', () => {
  it('codifica y decodifica sin pérdida', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: SEED_SPACE - 1 }), (value) => {
        return decodeSeed(encodeSeed(value, 'C1'), 'C1') === value;
      }),
    );
  });

  it('usa base32 de Crockford con 4 caracteres', () => {
    expect(encodeSeed(0, 'C1')).toBe('C1-0000');
    expect(encodeSeed(SEED_SPACE - 1, 'C1')).toBe('C1-ZZZZ');
    expect(() => encodeSeed(SEED_SPACE, 'C1')).toThrow(RangeError);
  });

  it('acepta minúsculas y confusiones comunes al dictar', () => {
    expect(decodeSeed(' c1-o0il ', 'C1')).toBe(decodeSeed('C1-0011', 'C1'));
  });

  it('rechaza códigos inválidos', () => {
    expect(decodeSeed('C2-0000', 'C1')).toBeNull();
    expect(decodeSeed('C1-000', 'C1')).toBeNull();
    expect(decodeSeed('C1-00U0', 'C1')).toBeNull();
    expect(decodeSeed('cualquier cosa', 'C1')).toBeNull();
  });
});
