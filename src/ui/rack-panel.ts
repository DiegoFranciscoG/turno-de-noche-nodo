import { formatNumber } from '../app/format';
import type { GameController, GameState } from '../app/game-controller';
import { openHoles } from '../sim/row';
import { declaredPowerKw, surfaceTemperatureC } from '../sim/thermal';
import { byId, create, type Translate } from './dom';

/**
 * Panel del rack seleccionado. Es la alternativa accesible al canvas: todo lo que se puede
 * hacer tocando la escena también se hace aquí con teclado o lector de pantalla.
 */
export class RackPanel {
  readonly #t: Translate;
  readonly #controller: GameController;
  readonly #tabs = byId('rack-tabs');
  readonly #title = byId('rack-title');
  readonly #inventory = byId('rack-inventory');
  readonly #tileButton = byId<HTMLButtonElement>('rack-tile');
  readonly #blankButton = byId<HTMLButtonElement>('rack-blank');
  readonly #readings = byId('rack-readings');

  constructor(t: Translate, controller: GameController) {
    this.#t = t;
    this.#controller = controller;
    this.#tabs.setAttribute('aria-label', t('racksNav'));
    byId('readings-title').textContent = t('readingsTitle');
    this.#tileButton.addEventListener('click', () =>
      controller.toggleTile(controller.store.state.selectedRack),
    );
    this.#blankButton.addEventListener('click', () =>
      controller.blankAll(controller.store.state.selectedRack),
    );
    controller.store.subscribe((state) => this.render(state));
    this.render(controller.store.state);
  }

  render(state: GameState): void {
    const t = this.#t;
    const rack = state.row.racks[state.selectedRack];
    if (!rack) return;

    this.#tabs.replaceChildren(
      ...state.row.racks.map((item, index) => {
        const hasAlert =
          state.cameraOn &&
          state.objective.readings.some(
            (reading) => reading.rackIndex === index && !reading.inRange,
          );
        const button = create('button', {
          className: 'rack-tab',
          text: hasAlert ? `${item.id} !` : item.id,
          attrs: { type: 'button', 'aria-pressed': String(index === state.selectedRack) },
        });
        button.addEventListener('click', () => this.#controller.selectRack(index));
        return button;
      }),
    );

    this.#title.textContent = t('rackTitle', { id: rack.id });
    const servers = rack.slots.filter((slot) => slot.kind === 'server').length;
    this.#inventory.textContent = t('rackInventory', {
      count: String(servers),
      kw: formatNumber(declaredPowerKw(rack), 2),
    });

    const perforated = state.row.tiles[state.selectedRack] === 'perforated';
    this.#tileButton.textContent = perforated ? t('tileOn') : t('tileOff');
    this.#tileButton.setAttribute('aria-pressed', String(perforated));
    this.#tileButton.disabled = !state.mechanicEnabled;
    const holes = openHoles(rack);
    this.#blankButton.textContent =
      holes > 0 ? t('blankAll', { count: String(holes) }) : t('noHoles');
    this.#blankButton.disabled = !state.mechanicEnabled || holes === 0;

    const { thermal } = this.#controller.data.mission.row;
    const items = rack.slots
      .map((slot, level) => {
        const levelText = t('levelLabel', { level: String(level + 1) });
        let detail: string;
        let outOfRange = false;
        if (slot.kind === 'server') {
          const reading = state.objective.readings.find(
            (item) => item.rackIndex === state.selectedRack && item.level === level,
          );
          if (state.cameraOn && reading) {
            outOfRange = !reading.inRange;
            detail = t('slotServer', {
              id: slot.id,
              temperature: formatNumber(reading.temperatureC),
            });
            if (outOfRange) detail += ` · ${t('slotOutOfRange')}`;
          } else {
            detail = t('slotServerNoCamera', { id: slot.id });
          }
        } else {
          const label = slot.kind === 'empty' && !slot.blanked ? t('slotHole') : t('slotPanel');
          detail = state.cameraOn
            ? t('slotWithTemperature', {
                label,
                temperature: formatNumber(
                  surfaceTemperatureC(state.row, state.selectedRack, level, thermal),
                ),
              })
            : label;
        }
        const item = create('li', { text: `${levelText}: ${detail}` });
        if (outOfRange) item.dataset['out'] = 'true';
        return item;
      })
      .reverse();
    this.#readings.replaceChildren(...items);
  }
}
