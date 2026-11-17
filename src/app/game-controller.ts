import type { GameData } from '../data/load';
import type { UiTextKey } from '../data/schemas';
import { effectiveInletRangeC } from '../sim/ashrae';
import { evaluateInlets, type InletObjectiveResult } from '../sim/objectives';
import { blankAllHoles, toggleBlank, toggleTile } from '../sim/row';
import { generateScenario } from '../sim/scenario';
import { encodeSeed } from '../sim/seed';
import type { RangeC, Row } from '../sim/types';
import { Store } from './store';

export type SoundName = 'click' | 'tile' | 'panel' | 'error' | 'success';

export interface SoundPlayer {
  play(name: SoundName): void;
}

export interface GameMessage {
  readonly key: UiTextKey;
  /** Cambia en cada aviso, para mostrar dos veces seguidas el mismo mensaje. */
  readonly serial: number;
}

export interface GameState {
  readonly seed: number;
  readonly seedCode: string;
  readonly row: Row;
  readonly range: RangeC;
  readonly selectedRack: number;
  readonly mechanicEnabled: boolean;
  readonly cameraOn: boolean;
  readonly objective: InletObjectiveResult;
  readonly completed: boolean;
  readonly message: GameMessage | null;
  readonly hintLevel: 0 | 1 | 2 | 3;
}

/** Identificador de la mecánica que activa la etiqueta `# mecanica:` del guion. */
export const THERMAL_MECHANIC = 'termica_fila_c';

/**
 * Coordina datos, simulación y estado observable. No sabe nada de Phaser ni del DOM:
 * la escena y la interfaz solo leen el estado y llaman a estas acciones.
 */
export class GameController {
  readonly store: Store<GameState>;
  readonly #data: GameData;
  readonly #sound: SoundPlayer | null;
  readonly #completedListeners = new Set<() => void>();
  #messageSerial = 0;

  constructor(data: GameData, seed: number, sound: SoundPlayer | null = null) {
    this.#data = data;
    this.#sound = sound;
    this.store = new Store(this.#initialState(seed, false));
  }

  get data(): GameData {
    return this.#data;
  }

  onCompleted(listener: () => void): () => void {
    this.#completedListeners.add(listener);
    return () => this.#completedListeners.delete(listener);
  }

  #initialState(seed: number, mechanicEnabled: boolean): GameState {
    const { mission, ashrae } = this.#data;
    const range = effectiveInletRangeC(
      ashrae,
      mission.objective.thermalClass,
      mission.site.altitudeM,
    );
    const { row } = generateScenario(seed, mission.row, range);
    return {
      seed,
      seedCode: encodeSeed(seed, mission.seedPrefix),
      row,
      range,
      selectedRack: Math.floor(row.racks.length / 2),
      mechanicEnabled,
      cameraOn: mechanicEnabled,
      objective: evaluateInlets(row, mission.row.thermal, range),
      completed: false,
      message: null,
      hintLevel: 0,
    };
  }

  /** Reintento con otra semilla: nuevo escenario, se conserva lo aprendido en el diálogo. */
  newScenario(seed: number): void {
    const { mechanicEnabled } = this.store.state;
    this.store.update(() => this.#initialState(seed, mechanicEnabled));
    this.#sound?.play('click');
  }

  enableMechanic(id: string): void {
    if (id !== THERMAL_MECHANIC) return;
    this.store.update((state) =>
      state.mechanicEnabled ? state : { ...state, mechanicEnabled: true, cameraOn: true },
    );
  }

  setCamera(on: boolean): void {
    const { mechanicEnabled, cameraOn } = this.store.state;
    if (!mechanicEnabled) return this.#say('messageLocked');
    if (cameraOn === on) return;
    this.store.update((state) => ({ ...state, cameraOn: on }));
    this.#sound?.play('click');
  }

  selectRack(index: number): void {
    if (index < 0 || index >= this.store.state.row.racks.length) return;
    this.store.update((state) =>
      state.selectedRack === index ? state : { ...state, selectedRack: index },
    );
  }

  toggleTile(rackIndex: number): void {
    const state = this.store.state;
    this.selectRack(rackIndex);
    if (!state.mechanicEnabled) return this.#say('messageLocked');
    const result = toggleTile(state.row, rackIndex, this.#data.mission.row.perforatedTiles);
    if (!result.changed) {
      this.#sound?.play('error');
      return this.#say('messageNoTiles');
    }
    this.#sound?.play('tile');
    this.#commit(result.row, rackIndex);
  }

  slotTapped(rackIndex: number, level: number): void {
    const state = this.store.state;
    const slot = state.row.racks[rackIndex]?.slots[level];
    if (!slot) return;
    this.selectRack(rackIndex);
    if (slot.kind === 'server') return;
    if (!state.mechanicEnabled) return this.#say('messageLocked');
    const result = toggleBlank(state.row, rackIndex, level);
    if (!result.changed) {
      this.#sound?.play('error');
      return this.#say(result.reason === 'fixed-panel' ? 'messageFixedPanel' : 'messageOccupied');
    }
    this.#sound?.play('panel');
    this.#commit(result.row, rackIndex);
  }

  blankAll(rackIndex: number): void {
    const state = this.store.state;
    this.selectRack(rackIndex);
    if (!state.mechanicEnabled) return this.#say('messageLocked');
    this.#sound?.play('panel');
    this.#commit(blankAllHoles(state.row, rackIndex), rackIndex);
  }

  nextHint(): void {
    this.store.update((state) =>
      state.hintLevel >= 3 ? state : { ...state, hintLevel: (state.hintLevel + 1) as 1 | 2 | 3 },
    );
  }

  /** Evalúa el estado simulado después de cada acción; no hay respuesta guardada. */
  #commit(row: Row, selectedRack: number): void {
    const { thermal } = this.#data.mission.row;
    let justCompleted = false;
    this.store.update((state) => {
      const objective = evaluateInlets(row, thermal, state.range);
      const completed = state.completed || (state.mechanicEnabled && objective.met);
      justCompleted = completed && !state.completed;
      return { ...state, row, selectedRack, objective, completed, message: null };
    });
    if (justCompleted) {
      this.#sound?.play('success');
      for (const listener of this.#completedListeners) listener();
    }
  }

  #say(key: UiTextKey): void {
    this.#messageSerial += 1;
    const message = { key, serial: this.#messageSerial };
    this.store.update((state) => ({ ...state, message }));
  }
}
