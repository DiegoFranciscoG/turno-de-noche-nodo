/**
 * Cómo se ve y se oye la tensión. Función pura (probada sin navegador): la escena 3D,
 * el posprocesado y el audio solo aplican estos números.
 *
 * Seguridad visual (WCAG 2.3.1, F52): nada parpadea a más de 3 veces por segundo; las luces
 * oscilan con una curva suave y "reducir movimiento" quita oscilaciones y pulsos.
 */

/** Frecuencia base de la oscilación de las luces (Hz). */
export const FLICKER_HZ = 1.3;
const FLICKER_BEAT_HZ = 0.31;
/** Pulso máximo del latido: 112 por minuto ≈ 1,9 por segundo. */
export const MAX_HEART_BPM = 112;
const MIN_HEART_BPM = 58;

export interface AtmosphereOptions {
  readonly reduceMotion: boolean;
  readonly blackout: boolean;
}

export interface AtmosphereLook {
  readonly fogDensity: number;
  readonly vignette: number;
  readonly noise: number;
  /** 0 = color normal, 1 = gris. */
  readonly desaturate: number;
  /** Empuje hacia el rojo de toda la imagen. */
  readonly tint: number;
  /** Cuánto bajan las luces en el punto más oscuro de su oscilación. */
  readonly flickerDepth: number;
  /** Respiración de la viñeta al ritmo del latido. */
  readonly pulseDepth: number;
  readonly heartbeatBpm: number;
  readonly heartbeatGain: number;
  readonly droneGain: number;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function atmosphereFor(dread: number, options: AtmosphereOptions): AtmosphereLook {
  const d = clamp01(dread);
  const late = smoothstep(0.45, 1, d);
  return {
    fogDensity: 0.045 + 0.045 * d,
    vignette: 0.9 + 0.8 * d,
    noise: 0.035 + 0.05 * d,
    desaturate: 0.6 * smoothstep(0.2, 1, d),
    tint: 0.14 * late,
    flickerDepth: options.reduceMotion || options.blackout ? 0 : 0.35 * late,
    pulseDepth: options.reduceMotion ? 0 : 0.22 * late,
    heartbeatBpm: MIN_HEART_BPM + (MAX_HEART_BPM - MIN_HEART_BPM) * d,
    heartbeatGain: 0.55 * smoothstep(0.3, 1, d),
    droneGain: 0.02 + 0.08 * d,
  };
}

/** Brillo relativo de las luces (1 = normal): una onda suave, nunca un encendido y apagado. */
export function flicker(time: number, depth: number): number {
  const wave =
    0.5 +
    0.5 *
      Math.sin(2 * Math.PI * FLICKER_HZ * time) *
      Math.sin(2 * Math.PI * FLICKER_BEAT_HZ * time);
  return 1 - clamp01(depth) * wave;
}

/** Envolvente del latido ("lub-dub") entre 0 y 1 para un tiempo y un pulso dados. */
export function heartbeatEnvelope(time: number, bpm: number): number {
  const phase = (time * bpm) / 60 - Math.floor((time * bpm) / 60);
  const bump = (center: number, width: number): number =>
    Math.exp(-(((phase - center) / width) ** 2));
  return clamp01(bump(0.05, 0.05) + 0.6 * bump(0.23, 0.05));
}
