import {
  advanceNight,
  createNight,
  selectCamera,
  toggleDoor,
  toggleLight,
  toggleMonitor,
  type DoorSide,
  type NightParams,
  type NightState,
} from '../sim/night';
import { Store } from './store';

export interface NightSettings {
  /** Sustos repentinos al perder (se pueden desactivar en la pantalla inicial). */
  readonly scares: boolean;
  readonly reduceMotion: boolean;
  readonly sound: boolean;
}

export type NightPhase = 'intro' | 'playing' | 'ended';

export interface NightViewState {
  readonly phase: NightPhase;
  readonly seed: number;
  readonly seedCode: string;
  readonly night: NightState;
  readonly settings: NightSettings;
}

/** Paso fijo de la simulación: el resultado no depende de los FPS del dispositivo. */
export const FIXED_STEP_SECONDS = 0.1;
const MAX_FRAME_SECONDS = 0.25;

/** Une la simulación pura de la noche con el estado observable que leen la escena 3D y el HUD. */
export class NightController {
  readonly store: Store<NightViewState>;
  readonly params: NightParams;
  #accumulator = 0;

  constructor(params: NightParams, seed: number, seedCode: string, settings: NightSettings) {
    this.params = params;
    this.store = new Store<NightViewState>({
      phase: 'intro',
      seed,
      seedCode,
      night: createNight(params, seed),
      settings,
    });
  }

  updateSettings(patch: Partial<NightSettings>): void {
    this.store.update((state) => ({ ...state, settings: { ...state.settings, ...patch } }));
  }

  start(): void {
    this.#accumulator = 0;
    this.store.update((state) =>
      state.phase === 'playing'
        ? state
        : { ...state, phase: 'playing', night: createNight(this.params, state.seed) },
    );
  }

  restart(seed: number, seedCode: string): void {
    this.#accumulator = 0;
    this.store.update((state) => ({
      ...state,
      phase: 'playing',
      seed,
      seedCode,
      night: createNight(this.params, seed),
    }));
  }

  /** Avanza con el tiempo real del cuadro, en pasos fijos. */
  tick(realSeconds: number): void {
    const state = this.store.state;
    if (state.phase !== 'playing') return;
    this.#accumulator += Math.min(Math.max(realSeconds, 0), MAX_FRAME_SECONDS);
    let night = state.night;
    while (this.#accumulator >= FIXED_STEP_SECONDS && night.status === 'playing') {
      night = advanceNight(night, this.params, FIXED_STEP_SECONDS);
      this.#accumulator -= FIXED_STEP_SECONDS;
    }
    if (night === state.night) return;
    const phase = night.status === 'playing' ? 'playing' : 'ended';
    this.store.update((current) => ({ ...current, night, phase }));
  }

  #act(change: (night: NightState) => NightState): void {
    this.store.update((state) => {
      if (state.phase !== 'playing') return state;
      const night = change(state.night);
      return night === state.night ? state : { ...state, night };
    });
  }

  toggleMonitor(): void {
    this.#act((night) => toggleMonitor(night));
  }

  selectCamera(camera: string): void {
    this.#act((night) => selectCamera(night, this.params, camera));
  }

  toggleDoor(side: DoorSide): void {
    this.#act((night) => toggleDoor(night, side));
  }

  toggleLight(side: DoorSide): void {
    this.#act((night) => toggleLight(night, side));
  }
}
