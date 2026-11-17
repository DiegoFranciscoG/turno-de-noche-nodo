export type Rng = () => number;

/**
 * mulberry32: generador pseudoaleatorio de 32 bits, rápido y determinista (dominio público).
 * La misma semilla produce siempre la misma secuencia en cualquier navegador (T-01).
 */
export function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    const step = mulberry32Step(state);
    state = step.state;
    return step.value;
  };
}

/**
 * Un paso de mulberry32 sin estado oculto: devuelve el número y el estado siguiente.
 * Permite guardar el estado del azar dentro de un estado inmutable (la noche de terror).
 */
export function mulberry32Step(state: number): { value: number; state: number } {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state: next };
}

/** Entero uniforme en [min, max], ambos incluidos. */
export function randomInt(rng: Rng, min: number, max: number): number {
  if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
    throw new RangeError(`Rango inválido: [${min}, ${max}]`);
  }
  return min + Math.floor(rng() * (max - min + 1));
}

/** `count` enteros distintos de [min, max] (Fisher–Yates parcial). */
export function pickDistinct(rng: Rng, count: number, min: number, max: number): number[] {
  const pool = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  if (count < 0 || count > pool.length) {
    throw new RangeError(`No hay ${count} valores distintos en [${min}, ${max}]`);
  }
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(rng() * (pool.length - i));
    const current = pool[i] as number;
    pool[i] = pool[j] as number;
    pool[j] = current;
  }
  return pool.slice(0, count);
}

/** Base32 de Crockford: sin I, L, O ni U, para dictar la semilla sin confusiones. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const SEED_CHARS = 4;
export const SEED_SPACE = 32 ** SEED_CHARS;

export function encodeSeed(value: number, prefix: string): string {
  if (!Number.isInteger(value) || value < 0 || value >= SEED_SPACE) {
    throw new RangeError(`Semilla fuera de rango: ${value}`);
  }
  let rest = value;
  let code = '';
  for (let i = 0; i < SEED_CHARS; i++) {
    code = ALPHABET.charAt(rest % 32) + code;
    rest = Math.floor(rest / 32);
  }
  return `${prefix}-${code}`;
}

/** Devuelve el número de la semilla o `null` si el código no es válido para ese prefijo. */
export function decodeSeed(code: string, prefix: string): number | null {
  const normalized = code.trim().toUpperCase();
  if (!normalized.startsWith(`${prefix}-`)) return null;
  const body = normalized
    .slice(prefix.length + 1)
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  if (body.length !== SEED_CHARS) return null;
  let value = 0;
  for (const char of body) {
    const digit = ALPHABET.indexOf(char);
    if (digit < 0) return null;
    value = value * 32 + digit;
  }
  return value;
}
