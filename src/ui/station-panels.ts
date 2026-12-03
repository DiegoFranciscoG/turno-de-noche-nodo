import { fillTemplate, formatNumber } from '../app/format';
import { circuitViews, thermalView, type SlotView } from '../app/hud-model';
import type { GameViewState, SessionController } from '../app/session-controller';
import type { Destination } from '../app/walkable';
import type { NightTextKey, NightTextsData } from '../data/schemas';
import type { AtsMode } from '../sim/power';
import { byId, create } from './dom';
import { renderExercise } from './exercise-view';

const DESTINATIONS: readonly Destination[] = ['noc', 'cold-aisle', 'electrical-room', 'reception'];
const DESTINATION_TEXT: Record<Destination, NightTextKey> = {
  noc: 'locationNoc',
  'cold-aisle': 'locationColdAisle',
  'electrical-room': 'locationElectrical',
  reception: 'locationReception',
};
const ATS_MODES: readonly AtsMode[] = ['auto', 'manual', 'off'];
const ATS_TEXT: Record<AtsMode, NightTextKey> = {
  auto: 'atsAuto',
  manual: 'atsManual',
  off: 'atsOff',
};
const SLOT_TEXT: Record<SlotView['look'], NightTextKey> = {
  server: 'slotServer',
  panel: 'slotPanel',
  open: 'slotOpen',
  blanked: 'slotBlanked',
};
const SLOT_SHORT: Record<SlotView['look'], NightTextKey> = {
  server: 'slotShortServer',
  panel: 'slotShortPanel',
  open: 'slotShortOpen',
  blanked: 'slotShortPanel',
};

function setHidden(element: HTMLElement, hidden: boolean): void {
  if (element.hidden !== hidden) element.hidden = hidden;
}

function setText(element: HTMLElement, value: string): void {
  if (element.textContent !== value) element.textContent = value;
}

/**
 * "Ir a" (el operador camina solo), la fila C del pasillo frío y el tablero de la sala
 * eléctrica. Todo también se puede tocar en la escena 3D; estos botones son la vía
 * accesible (teclado y lector de pantalla).
 */
export class StationPanels {
  readonly #texts: NightTextsData;
  readonly #controller: SessionController;
  readonly #go = new Map<Destination, HTMLButtonElement>();
  readonly #cold = byId('station-cold');
  readonly #electrical = byId('station-electrical');
  readonly #reception = byId('station-reception');
  readonly #exercises = byId('station-exercises');
  #exercisesKey = '';
  readonly #logbook = byId<HTMLButtonElement>('logbook-sign');
  readonly #measure = byId<HTMLButtonElement>('thermal-measure');
  readonly #rackGrid = byId('rack-grid');
  readonly #circuits = byId('circuit-list');
  readonly #ats = byId('ats-buttons');
  readonly #generator = byId('generator-status');
  #rackKey = '';
  #circuitKey = '';

  constructor(
    texts: NightTextsData,
    controller: SessionController,
    onWalkTo: (destination: Destination) => void,
  ) {
    this.#texts = texts;
    this.#controller = controller;
    const t = (key: NightTextKey): string => texts.texts[key];
    byId('travel-title').textContent = t('navTitle');
    byId('cold-title').textContent = t('coldTitle');
    byId('electrical-title').textContent = t('electricalTitle');
    byId('ats-title').textContent = t('atsTitle');
    byId('reception-title').textContent = t('receptionTitle');
    byId('exercises-title').textContent = t('exercisesTitle');
    this.#logbook.textContent = t('logbookSign');
    this.#logbook.addEventListener('click', () => controller.registerAtGate());
    this.#measure.textContent = t('thermalMeasure');
    this.#measure.addEventListener('click', () => controller.measureThermal());
    for (const destination of DESTINATIONS) {
      const button = byId<HTMLButtonElement>(`go-${destination}`);
      button.textContent = t(DESTINATION_TEXT[destination]);
      button.addEventListener('click', () => onWalkTo(destination));
      this.#go.set(destination, button);
    }
    for (const mode of ATS_MODES) {
      const button = create('button', {
        text: t(ATS_TEXT[mode]),
        attrs: { type: 'button', 'aria-pressed': 'false', 'data-mode': mode },
      });
      button.addEventListener('click', () => controller.pressAts(mode));
      this.#ats.append(button);
    }
  }

  #t(key: NightTextKey): string {
    return this.#texts.texts[key];
  }

  render(state: GameViewState): void {
    const { session } = state;
    const playing = state.phase === 'playing';
    const { location, seated } = session.player;
    for (const [place, button] of this.#go) {
      const here = place === 'noc' ? location === 'noc' && seated : location === place;
      const pressed = String(here);
      if (button.getAttribute('aria-pressed') !== pressed)
        button.setAttribute('aria-pressed', pressed);
      const disabled = !playing || here;
      if (button.disabled !== disabled) button.disabled = disabled;
    }

    const atCold = playing && location === 'cold-aisle';
    const atElectrical = playing && location === 'electrical-room';
    const atReception = playing && location === 'reception';
    setHidden(this.#cold, !atCold);
    setHidden(this.#electrical, !atElectrical);
    setHidden(this.#reception, !atReception);
    // Ejercicios que se resuelven de pie en esta sala (capítulos 2 a 8).
    const here = playing && !seated ? location : '';
    const exercises = (this.#controller.content.shift.exercises ?? []).filter(
      (exercise) => exercise.place === here,
    );
    setHidden(this.#exercises, exercises.length === 0);
    if (exercises.length > 0) {
      const key = `${this.#controller.content.shift.id}|${here}|${state.seed}|${session.solved.join(',')}`;
      if (key !== this.#exercisesKey) {
        this.#exercisesKey = key;
        byId('exercise-list').replaceChildren(
          ...exercises.map((exercise) =>
            renderExercise(exercise, state.seed, session.solved.includes(exercise.id), (option) =>
              this.#controller.answerExercise(exercise.id, option),
            ),
          ),
        );
      }
    }
    if (atReception) {
      const signed = session.player.registered;
      if (this.#logbook.disabled !== signed) this.#logbook.disabled = signed;
      setText(byId('logbook-status'), signed ? this.#t('logbookSigned') : '');
    }
    if (atCold) this.#renderCold(state);
    if (atElectrical) this.#renderElectrical(state);
  }

  #renderCold(state: GameViewState): void {
    const view = thermalView(state.session, this.#controller.content);
    const t = this.#texts.texts;
    setText(
      byId('thermal-range'),
      fillTemplate(t.thermalRange, { min: view.range.min, max: view.range.max }),
    );
    setText(
      byId('thermal-status'),
      view.measured ? fillTemplate(t.thermalStatus, { count: view.outOfRange }) : t.thermalHint,
    );
    setText(
      byId('tiles-used'),
      fillTemplate(t.tilesUsed, { used: view.perforatedUsed, max: view.perforatedMax }),
    );
    this.#measure.hidden = view.measured;

    const key = JSON.stringify(view.racks) + String(view.measured);
    if (key === this.#rackKey) return;
    this.#rackKey = key;
    const columns = view.racks.map((rack) => {
      const column = create('div', {
        className: 'rack-column',
        attrs: { role: 'group', 'aria-label': rack.id },
      });
      column.append(create('p', { className: 'rack-id', text: rack.id }));
      for (const slot of [...rack.slots].reverse()) {
        const hot = slot.surfaceC !== null && slot.surfaceC > view.range.max;
        const state = hot
          ? fillTemplate(t.slotHot, { temp: formatNumber(slot.surfaceC ?? 0) })
          : slot.inletC !== null
            ? `${slot.serverId ?? ''} ${formatNumber(slot.inletC)} °C`
            : this.#t(SLOT_TEXT[slot.look]);
        const short =
          slot.inletC !== null
            ? formatNumber(slot.inletC)
            : hot
              ? `${formatNumber(slot.surfaceC ?? 0, 0)} °C`
              : this.#t(SLOT_SHORT[slot.look]);
        const button = create('button', {
          className: 'slot',
          text: short,
          attrs: {
            type: 'button',
            'data-look': slot.look,
            'data-range': slot.inRange === null ? 'unknown' : String(slot.inRange),
            'aria-label': fillTemplate(t.slotLabel, {
              rack: rack.id,
              level: slot.level + 1,
              state,
            }),
          },
        });
        if (slot.look === 'server') button.disabled = true;
        else
          button.addEventListener('click', () =>
            this.#controller.pressSlot(rack.index, slot.level),
          );
        column.append(button);
      }
      const perforated = rack.tile === 'perforated';
      const tile = create('button', {
        className: 'tile',
        text: this.#t(perforated ? 'tileShortPerforated' : 'tileShortSolid'),
        attrs: {
          type: 'button',
          'aria-pressed': String(perforated),
          'aria-label': fillTemplate(t.tileLabel, {
            rack: rack.id,
            state: this.#t(perforated ? 'tilePerforated' : 'tileSolid'),
          }),
        },
      });
      tile.addEventListener('click', () => this.#controller.pressTile(rack.index));
      column.append(tile);
      return column;
    });
    this.#rackGrid.replaceChildren(...columns);
  }

  #renderElectrical(state: GameViewState): void {
    const { session } = state;
    const t = this.#texts.texts;
    const circuits = circuitViews(session, this.#controller.content);
    const key = circuits.map((c) => `${c.id}:${Number(c.on)}`).join('|');
    if (key !== this.#circuitKey) {
      this.#circuitKey = key;
      this.#circuits.replaceChildren(
        ...circuits.map((circuit) => {
          const button = create('button', {
            className: 'circuit',
            attrs: {
              type: 'button',
              'aria-pressed': String(circuit.on),
              'data-critical': String(circuit.critical),
            },
          });
          button.append(
            create('span', { className: 'circuit-label', text: circuit.label }),
            create('span', {
              className: 'circuit-detail',
              text: `${formatNumber(circuit.kw, 1)} kW · ${circuit.on ? t.circuitOn : t.circuitOff}${
                circuit.critical ? ` · ${t.circuitCritical}` : ''
              }`,
            }),
          );
          button.addEventListener('click', () =>
            this.#controller.pressCircuit(circuit.id, !circuit.on),
          );
          return button;
        }),
      );
    }
    for (const button of this.#ats.querySelectorAll<HTMLButtonElement>('button')) {
      const pressed = String(button.dataset['mode'] === session.power.atsMode);
      if (button.getAttribute('aria-pressed') !== pressed)
        button.setAttribute('aria-pressed', pressed);
    }
    const power = session.power;
    setText(
      this.#generator,
      power.generatorOnline
        ? t.generatorOnline
        : power.generatorStartElapsed !== null
          ? t.generatorStarting
          : t.generatorIdle,
    );
  }
}
