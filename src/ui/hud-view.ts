import { formatNumber } from '../app/format';
import type { GameController, GameState } from '../app/game-controller';
import { countPerforated } from '../sim/row';
import { byId, type Translate } from './dom';

const TOAST_MS = 4000;

/** Barra superior, objetivo, estado de la misión, pistas y avisos. */
export class HudView {
  readonly #t: Translate;
  readonly #controller: GameController;
  readonly #seedCode = byId('seed-code');
  readonly #camera = byId<HTMLButtonElement>('camera');
  readonly #objectiveText = byId('objective-text');
  readonly #status = byId('objective-status');
  readonly #tiles = byId('tiles-status');
  readonly #hintButton = byId<HTMLButtonElement>('hint');
  readonly #hintTitle = byId('hint-title');
  readonly #hintText = byId('hint-text');
  readonly #toast = byId('toast');
  #lastMessage = 0;
  #toastTimer: number | undefined;

  constructor(t: Translate, controller: GameController, newSeed: () => number) {
    this.#t = t;
    this.#controller = controller;
    byId('location').textContent = t('location');
    byId('seed-label').textContent = t('seedLabel');
    byId('objective-title').textContent = t('objectiveTitle');
    const seedButton = byId<HTMLButtonElement>('new-seed');
    seedButton.textContent = t('newSeed');
    seedButton.addEventListener('click', () => controller.newScenario(newSeed()));
    this.#camera.addEventListener('click', () =>
      controller.setCamera(!controller.store.state.cameraOn),
    );
    this.#hintButton.textContent = t('hintButton');
    this.#hintButton.addEventListener('click', () => controller.nextHint());
    const { mission } = controller.data;
    const range = controller.store.state.range;
    this.#objectiveText.textContent = t('objectiveText', {
      min: formatNumber(range.min),
      max: formatNumber(range.max),
      thermalClass: mission.objective.thermalClass,
      altitude: String(mission.site.altitudeM),
    });
    controller.store.subscribe((state) => this.render(state));
    this.render(controller.store.state);
  }

  render(state: GameState): void {
    const t = this.#t;
    this.#seedCode.textContent = state.seedCode;
    this.#camera.disabled = !state.mechanicEnabled;
    this.#camera.setAttribute('aria-pressed', String(state.cameraOn));
    this.#camera.textContent = state.cameraOn ? t('cameraOn') : t('cameraOff');

    let status: string;
    if (state.completed) status = t('statusDone');
    else if (!state.mechanicEnabled) status = t('statusLocked');
    else if (!state.cameraOn) status = t('statusCameraOff');
    else {
      status = t('statusPending', {
        count: String(state.objective.outOfRange),
        total: String(state.objective.readings.length),
      });
    }
    this.#status.textContent = status;
    this.#status.dataset['state'] = state.completed ? 'done' : 'pending';
    this.#tiles.textContent = t('tilesAvailable', {
      used: String(countPerforated(state.row)),
      max: String(this.#controller.data.mission.row.perforatedTiles),
    });

    this.#hintButton.disabled = !state.mechanicEnabled || state.hintLevel >= 3;
    const hint = this.#controller.data.mission.hints[state.hintLevel - 1];
    this.#hintTitle.hidden = !hint;
    this.#hintText.hidden = !hint;
    if (hint) {
      this.#hintTitle.textContent = t('hintTitle', { level: String(hint.level) });
      this.#hintText.textContent = hint.text;
    }

    if (state.message && state.message.serial !== this.#lastMessage) {
      this.#lastMessage = state.message.serial;
      this.showToast(t(state.message.key));
    }
  }

  showToast(text: string): void {
    this.#toast.textContent = text;
    this.#toast.dataset['visible'] = 'true';
    window.clearTimeout(this.#toastTimer);
    this.#toastTimer = window.setTimeout(() => {
      this.#toast.dataset['visible'] = 'false';
    }, TOAST_MS);
  }
}
