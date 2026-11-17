import { fillTemplate, formatNumber } from '../app/format';
import type { NightController, NightSettings, NightViewState } from '../app/night-controller';
import type { NightTextKey, NightTextsData } from '../data/schemas';
import {
  autonomyHours,
  batteryPercent,
  clockMinutes,
  loadKw,
  type DoorSide,
  type NightParams,
} from '../sim/night';
import { byId, create } from './dom';

const ENDING_DELAY_MS = 1600;

export interface NightHudActions {
  readonly onStart: (settings: NightSettings) => void;
  readonly onRetry: () => void;
  readonly onReplay: () => void;
  readonly onLook: (side: DoorSide) => void;
}

function setText(element: HTMLElement, value: string): void {
  if (element.textContent !== value) element.textContent = value;
}

function setAttribute(element: HTMLElement, name: string, value: string): void {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

function setHidden(element: HTMLElement, hidden: boolean): void {
  if (element.hidden !== hidden) element.hidden = hidden;
}

function clockText(minutes: number): string {
  const total = Math.floor(minutes) % (24 * 60);
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/** Interfaz en DOM sobre el canvas 3D: accesible con teclado y lector de pantalla. */
export class NightHud {
  readonly #texts: NightTextsData;
  readonly #controller: NightController;
  readonly #params: NightParams;
  readonly #hud = byId('hud');
  readonly #intro = byId('intro');
  readonly #ending = byId('ending');
  readonly #clock = byId('clock');
  readonly #batteryBar = byId('battery-fill');
  readonly #battery = byId('battery-text');
  readonly #load = byId('load-text');
  readonly #autonomy = byId('autonomy-text');
  readonly #blackout = byId('blackout');
  readonly #cctv = byId('cctv');
  readonly #cameraLabel = byId('cctv-label');
  readonly #cameraButtons = new Map<string, HTMLButtonElement>();
  readonly #buttons: Record<string, HTMLButtonElement>;
  readonly #captions = byId('captions');
  #endingTimer: number | undefined;
  #captionTimer: number | undefined;

  constructor(texts: NightTextsData, controller: NightController, actions: NightHudActions) {
    this.#texts = texts;
    this.#controller = controller;
    this.#params = controller.params;
    const t = (key: NightTextKey): string => texts.texts[key];

    byId('intro-title').textContent = t('title');
    byId('intro-subtitle').textContent = t('subtitle');
    byId('intro-warning').textContent = t('warning');
    byId('controls-title').textContent = t('controlsTitle');
    byId('controls-text').textContent = t('controlsText');
    byId('learn-title').textContent = t('learnTitle');
    byId('learn-text').textContent = t('learnText');
    byId('label-scares').textContent = t('settingScares');
    byId('label-motion').textContent = t('settingMotion');
    byId('label-sound').textContent = t('settingSound');
    byId('row-c-link').textContent = t('rowCLink');
    byId('disclaimer').textContent = t('disclaimer');
    byId('cctv').setAttribute('aria-label', t('camerasNav'));
    byId('rec').textContent = t('recording');
    byId('retry').textContent = t('retry');
    byId('replay').textContent = t('replay');

    const scares = byId<HTMLInputElement>('setting-scares');
    const motion = byId<HTMLInputElement>('setting-motion');
    const sound = byId<HTMLInputElement>('setting-sound');
    const settings = controller.store.state.settings;
    scares.checked = settings.scares;
    motion.checked = settings.reduceMotion;
    sound.checked = settings.sound;
    const start = byId<HTMLButtonElement>('start');
    start.textContent = t('start');
    start.addEventListener('click', () =>
      actions.onStart({
        scares: scares.checked,
        reduceMotion: motion.checked,
        sound: sound.checked,
      }),
    );
    byId('retry').addEventListener('click', actions.onRetry);
    byId('replay').addEventListener('click', actions.onReplay);

    this.#buttons = {
      doorLeft: this.#controlButton('btn-door-left', t('doorLeft'), () =>
        controller.toggleDoor('left'),
      ),
      lightLeft: this.#controlButton('btn-light-left', t('lightLeft'), () => {
        actions.onLook('left');
        controller.toggleLight('left');
      }),
      monitor: this.#controlButton('btn-monitor', t('monitor'), () => controller.toggleMonitor()),
      lightRight: this.#controlButton('btn-light-right', t('lightRight'), () => {
        actions.onLook('right');
        controller.toggleLight('right');
      }),
      doorRight: this.#controlButton('btn-door-right', t('doorRight'), () =>
        controller.toggleDoor('right'),
      ),
    };

    const list = byId('cctv-buttons');
    for (const room of this.#params.rooms) {
      if (!room.camera) continue;
      const camera = room.camera;
      const button = create('button', {
        className: 'cam',
        text: camera,
        attrs: { type: 'button', 'aria-pressed': 'false', title: room.label },
      });
      button.addEventListener('click', () => controller.selectCamera(camera));
      this.#cameraButtons.set(camera, button);
      list.append(button);
    }

    controller.store.subscribe((state) => this.render(state));
    this.render(controller.store.state);
  }

  #controlButton(id: string, label: string, onClick: () => void): HTMLButtonElement {
    const button = byId<HTMLButtonElement>(id);
    button.textContent = label;
    button.addEventListener('click', onClick);
    return button;
  }

  caption(roomId: string): void {
    const text = this.#texts.captions[roomId];
    if (!text) return;
    this.#captions.textContent = text;
    this.#captions.dataset['visible'] = 'true';
    window.clearTimeout(this.#captionTimer);
    this.#captionTimer = window.setTimeout(() => {
      this.#captions.dataset['visible'] = 'false';
    }, 4000);
  }

  render(state: NightViewState): void {
    const { night } = state;
    const { ups } = this.#params;
    const t = this.#texts.texts;
    // El estado cambia 10 veces por segundo: solo se toca el DOM cuando un valor visible cambia.
    setHidden(this.#intro, state.phase !== 'intro');
    setHidden(this.#hud, state.phase === 'intro');

    const clock = clockText(clockMinutes(night, this.#params));
    setText(this.#clock, clock);
    const percent = batteryPercent(night, ups);
    const width = `${Math.round(percent * 2) / 2}%`;
    if (this.#batteryBar.style.width !== width) this.#batteryBar.style.width = width;
    const level = percent < 20 ? 'low' : percent < 50 ? 'mid' : 'ok';
    if (this.#batteryBar.dataset['level'] !== level) this.#batteryBar.dataset['level'] = level;
    setText(this.#battery, fillTemplate(t.battery, { percent: Math.round(percent) }));
    setText(this.#load, fillTemplate(t.load, { kw: formatNumber(loadKw(night, ups), 2) }));
    const hours = autonomyHours(night, ups);
    setText(
      this.#autonomy,
      fillTemplate(t.autonomy, { hours: Number.isFinite(hours) ? formatNumber(hours, 1) : '—' }),
    );
    setHidden(this.#blackout, !night.blackout);
    setText(this.#blackout, t.blackout);

    const pressed: Record<string, boolean> = {
      doorLeft: night.doors.left,
      lightLeft: night.lights.left,
      monitor: night.monitorOpen,
      lightRight: night.lights.right,
      doorRight: night.doors.right,
    };
    const disabled = state.phase !== 'playing' || night.blackout;
    for (const [key, button] of Object.entries(this.#buttons)) {
      setAttribute(button, 'aria-pressed', String(pressed[key] ?? false));
      if (button.disabled !== disabled) button.disabled = disabled;
    }

    setHidden(this.#cctv, !night.monitorOpen || state.phase !== 'playing');
    const room = this.#params.rooms.find((candidate) => candidate.camera === night.camera);
    setText(this.#cameraLabel, `${night.camera} · ${room?.label ?? ''} · ${clock}`);
    for (const [camera, button] of this.#cameraButtons) {
      setAttribute(button, 'aria-pressed', String(camera === night.camera));
    }

    if (state.phase === 'ended' && this.#ending.hidden && this.#endingTimer === undefined) {
      this.#endingTimer = window.setTimeout(() => {
        this.#endingTimer = undefined;
        this.#showEnding();
      }, ENDING_DELAY_MS);
    }
    if (state.phase !== 'ended') {
      window.clearTimeout(this.#endingTimer);
      this.#endingTimer = undefined;
      this.#ending.hidden = true;
    }
  }

  #showEnding(): void {
    const state = this.#controller.store.state;
    const t = this.#texts.texts;
    const won = state.night.status === 'won';
    const room = this.#params.rooms.find((candidate) => candidate.id === state.night.threatRoom);
    byId('ending-title').textContent = won ? t.wonTitle : t.lostTitle;
    byId('ending-text').textContent = won
      ? t.wonText
      : fillTemplate(t.lostText, { side: room?.door === 'right' ? t.sideRight : t.sideLeft });
    byId('ending-seed').textContent = `${t.seedLabel}: ${state.seedCode}`;
    this.#ending.hidden = false;
    byId<HTMLButtonElement>('replay').focus();
  }
}
