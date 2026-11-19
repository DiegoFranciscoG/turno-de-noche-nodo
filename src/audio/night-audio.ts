import { zzfx, ZZFX } from 'zzfx';
import type { NightSfxData } from '../data/schemas';

export type NightSound =
  | 'door'
  | 'light'
  | 'static'
  | 'step'
  | 'scare'
  | 'dawn'
  | 'blackout'
  | 'chime'
  | 'ring'
  | 'success'
  | 'fail'
  | 'footstep'
  | 'click'
  | 'breaker'
  | 'switch'
  | 'panel'
  | 'tile'
  | 'cable'
  | 'measure'
  | 'warning';

/** Alarma del UPS: lenta en batería, rápida con poca autonomía. */
export type UpsAlarm = 'off' | 'slow' | 'fast';

const LOOKAHEAD_SECONDS = 0.2;

/**
 * Ambiente sonoro con Web Audio: zumbido de la red eléctrica, ventiladores (ruido filtrado),
 * un dron grave y un latido que crecen con la tensión, el pitido del UPS y efectos de ZzFX.
 * Todo sintetizado; nada se descarga.
 */
export class NightAudio {
  readonly #data: NightSfxData;
  #master: GainNode | null = null;
  #drone: GainNode | null = null;
  #enabled = true;
  #heartbeatBpm = 60;
  #heartbeatGain = 0;
  #nextBeat = 0;
  #alarm: UpsAlarm = 'off';
  #nextBeep = 0;
  #music: { gain: GainNode; sources: OscillatorNode[] } | null = null;

  constructor(data: NightSfxData) {
    this.#data = data;
    ZZFX.volume = data.masterVolume;
  }

  /** Debe llamarse dentro del gesto del usuario (botón "Empezar turno"). */
  start(enabled: boolean): void {
    this.#enabled = enabled;
    const ctx = ZZFX.audioContext;
    if (ctx.state === 'suspended') void ctx.resume();
    if (this.#master) {
      this.#master.gain.value = enabled ? 1 : 0;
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

    // Dron: dos sierras graves casi afinadas que "baten" entre sí, bajo un filtro.
    const drone = ctx.createGain();
    drone.gain.value = 0;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 180;
    for (const hz of [41, 41.7]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = hz;
      osc.connect(droneFilter);
      osc.start();
    }
    droneFilter.connect(drone).connect(master);
    this.#drone = drone;
    this.#master = master;
  }

  /** Música de entrada del menú: un acorde suave que respira (sin archivos de audio). */
  startMusic(): void {
    const master = this.#master;
    if (this.#music || !master) return;
    const ctx = ZZFX.audioContext;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const depth = ctx.createGain();
    depth.gain.value = 420;
    lfo.connect(depth).connect(filter.frequency);
    const voices = [110, 164.81, 220, 277.18].map((hz, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = hz;
      osc.detune.value = (i - 1.5) * 5;
      osc.connect(filter);
      osc.start();
      return osc;
    });
    lfo.start();
    filter.connect(gain).connect(master);
    gain.gain.setTargetAtTime(0.05, ctx.currentTime, 1.5);
    this.#music = { gain, sources: [...voices, lfo] };
  }

  stopMusic(): void {
    const music = this.#music;
    if (!music) return;
    this.#music = null;
    const ctx = ZZFX.audioContext;
    music.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.6);
    for (const source of music.sources) source.stop(ctx.currentTime + 3);
  }

  setEnabled(enabled: boolean): void {
    this.#enabled = enabled;
    if (this.#master) this.#master.gain.value = enabled ? 1 : 0;
  }

  /** Tensión audible: volumen del dron y ritmo/volumen del latido. */
  setTension(droneGain: number, heartbeatBpm: number, heartbeatGain: number): void {
    this.#heartbeatBpm = heartbeatBpm;
    this.#heartbeatGain = heartbeatGain;
    const ctx = ZZFX.audioContext;
    this.#drone?.gain.setTargetAtTime(droneGain, ctx.currentTime, 0.8);
  }

  setAlarm(alarm: UpsAlarm): void {
    this.#alarm = alarm;
  }

  /** Programa latidos y pitidos con un poco de anticipación (llamar varias veces por segundo). */
  update(): void {
    const master = this.#master;
    const ctx = ZZFX.audioContext;
    if (!master || !this.#enabled || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (this.#heartbeatGain > 0.01) {
      if (this.#nextBeat < now) this.#nextBeat = now + 0.05;
      while (this.#nextBeat < now + LOOKAHEAD_SECONDS) {
        this.#thump(master, this.#nextBeat, this.#heartbeatGain);
        this.#thump(master, this.#nextBeat + 0.18, this.#heartbeatGain * 0.6);
        this.#nextBeat += 60 / this.#heartbeatBpm;
      }
    }
    if (this.#alarm !== 'off') {
      if (this.#nextBeep < now) this.#nextBeep = now + 0.05;
      while (this.#nextBeep < now + LOOKAHEAD_SECONDS) {
        this.#beep(master, this.#nextBeep);
        this.#nextBeep += this.#alarm === 'fast' ? 1 : 2;
      }
    }
  }

  #thump(master: GainNode, at: number, level: number): void {
    const ctx = ZZFX.audioContext;
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(62, at);
    osc.frequency.exponentialRampToValueAtTime(38, at + 0.14);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, level * 0.5), at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    osc.connect(gain).connect(master);
    osc.start(at);
    osc.stop(at + 0.2);
  }

  #beep(master: GainNode, at: number): void {
    const ctx = ZZFX.audioContext;
    const osc = ctx.createOscillator();
    osc.frequency.value = 1900;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.025, at + 0.01);
    gain.gain.setValueAtTime(0.025, at + 0.11);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.13);
    osc.connect(gain).connect(master);
    osc.start(at);
    osc.stop(at + 0.15);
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
