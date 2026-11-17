import { zzfx, ZZFX } from 'zzfx';
import type { NightSfxData } from '../data/schemas';

export type NightSound = 'door' | 'light' | 'static' | 'step' | 'scare' | 'dawn' | 'blackout';

/**
 * Ambiente sonoro de la noche con Web Audio: zumbido de la red eléctrica, ventiladores
 * (ruido filtrado) y efectos de ZzFX. Todo sintetizado; nada se descarga.
 */
export class NightAudio {
  readonly #data: NightSfxData;
  #ambient: GainNode | null = null;
  #enabled = true;

  constructor(data: NightSfxData) {
    this.#data = data;
    ZZFX.volume = data.masterVolume;
  }

  /** Debe llamarse dentro del gesto del usuario (botón "Empezar turno"). */
  start(enabled: boolean): void {
    this.#enabled = enabled;
    const ctx = ZZFX.audioContext;
    if (ctx.state === 'suspended') void ctx.resume();
    if (this.#ambient) {
      this.#ambient.gain.value = enabled ? 1 : 0;
      return;
    }
    const master = ctx.createGain();
    master.gain.value = enabled ? 1 : 0;
    master.connect(ctx.destination);
    for (const [multiple, level] of [
      [1, 0.025],
      [2, 0.012],
    ] as const) {
      const hum = ctx.createOscillator();
      hum.frequency.value = this.#data.humHz * multiple;
      const gain = ctx.createGain();
      gain.gain.value = level;
      hum.connect(gain).connect(master);
      hum.start();
    }
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const fans = ctx.createBufferSource();
    fans.buffer = noise;
    fans.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    const fanGain = ctx.createGain();
    fanGain.gain.value = 0.03;
    fans.connect(filter).connect(fanGain).connect(master);
    fans.start();
    this.#ambient = master;
  }

  setEnabled(enabled: boolean): void {
    this.#enabled = enabled;
    if (this.#ambient) this.#ambient.gain.value = enabled ? 1 : 0;
  }

  play(name: NightSound, volume = 1): void {
    const parameters = this.#data.sounds[name];
    if (!this.#enabled || !parameters || ZZFX.audioContext.state !== 'running') return;
    try {
      const [first = 1, ...rest] = parameters;
      zzfx(first * volume, ...rest);
    } catch {
      // Sin audio disponible: el juego continúa en silencio.
    }
  }
}
