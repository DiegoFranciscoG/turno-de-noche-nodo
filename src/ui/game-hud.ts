import { chosenOption, type CampaignOption } from '../app/campaign';
import { fillTemplate, formatDuration, formatNumber } from '../app/format';
import {
  activeViews,
  currentObjective,
  dreadStage,
  missionViews,
  nextUpcoming,
  powerView,
  shiftProgress,
  thermalView,
  type DreadStage,
  type MissionView,
} from '../app/hud-model';
import { shiftReport, type LocationId } from '../app/session';
import type { GameSettings, GameViewState, SessionController } from '../app/session-controller';
import type { Destination } from '../app/walkable';
import type { NightTextKey, NightTextsData } from '../data/schemas';
import type { Difficulty } from '../save/save-game';
import type { DoorSide, NightParams } from '../sim/night';
import type { AtsMode, PowerSource } from '../sim/power';
import { clockLabel, type MissionStatus, type ShiftEvent } from '../sim/shift';
import type { CameraMode } from '../three/night-view';
import type { StationAction } from '../three/stations';
import { byId, create } from './dom';
import { MonitorConsole } from './monitor-console';
import { StationPanels } from './station-panels';

const ENDING_DELAY_MS = 1600;
const TOAST_MS = 7000;
const LONG_TOAST_MS = 11000;
const MAX_TOASTS = 3;
const DIFFICULTIES: readonly Difficulty[] = ['aprendiz', 'operador', 'turno-real'];
const MENU_PANELS = ['chapters', 'difficulty', 'settings', 'howto', 'credits'] as const;

const DIFFICULTY_TEXT: Record<Difficulty, readonly [NightTextKey, NightTextKey]> = {
  aprendiz: ['difficultyAprendiz', 'difficultyAprendizText'],
  operador: ['difficultyOperador', 'difficultyOperadorText'],
  'turno-real': ['difficultyTurnoReal', 'difficultyTurnoRealText'],
};
export const LOCATION_TEXT: Record<LocationId, NightTextKey> = {
  noc: 'locationNoc',
  'cold-aisle': 'locationColdAisle',
  'electrical-room': 'locationElectrical',
  'row-c': 'locationRowC',
  reception: 'locationReception',
  'service-corridor': 'locationServiceCorridor',
  'left-door': 'locationLeftDoor',
  'right-door': 'locationRightDoor',
};
const STAGE_TEXT: Record<DreadStage, NightTextKey> = {
  calm: 'lightFull',
  uneasy: 'lightLow',
  tense: 'lightWeak',
  panic: 'lightGone',
};
const SOURCE_TEXT: Record<PowerSource, NightTextKey> = {
  utility: 'powerUtility',
  battery: 'powerBattery',
  generator: 'powerGenerator',
  none: 'powerNone',
};
const STATUS_TEXT: Record<MissionStatus, NightTextKey> = {
  upcoming: 'statusUpcoming',
  active: 'statusActive',
  completed: 'statusCompleted',
  failed: 'statusFailed',
};
const ATS_TEXT: Record<AtsMode, NightTextKey> = {
  auto: 'atsAuto',
  manual: 'atsManual',
  off: 'atsOff',
};
const OPENING_TEXT: readonly NightTextKey[] = ['opening1', 'opening2', 'opening3'];

export interface HudActions {
  /** Primer gesto del jugador (necesario para el audio del navegador). */
  readonly onBoot: () => void;
  readonly onStart: (settings: GameSettings) => void;
  readonly onSkipOpening: () => void;
  readonly onRetry: () => void;
  readonly onReplay: () => void;
  readonly onLook: (side: DoorSide) => void;
  readonly onStand: () => void;
  readonly onInteract: () => void;
  readonly onToggleCamera: () => void;
  readonly onWalkTo: (destination: Destination) => void;
  /** "Llévame": caminar directo al paso que toca. */
  readonly onGuide: () => void;
  /** Cierra la introducción y arranca el reloj del turno. */
  readonly onBriefingDone: () => void;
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

function urgencyLevel(urgency: number): 'low' | 'mid' | 'high' {
  if (urgency >= 0.75) return 'high';
  return urgency >= 0.45 ? 'mid' : 'low';
}

/**
 * Interfaz en DOM sobre el canvas 3D: advertencia, menú, hoja de turno, tareas con su plazo,
 * energía, tensión y controles. Accesible con teclado y lector de pantalla; sin reglas del juego.
 */
export class GameHud {
  readonly #texts: NightTextsData;
  readonly #controller: SessionController;
  readonly #params: NightParams;
  readonly #boot = byId('boot');
  readonly #intro = byId('intro');
  readonly #opening = byId('opening');
  readonly #openingText = byId('opening-text');
  readonly #hud = byId('hud');
  readonly #ending = byId('ending');
  readonly #clock = byId('clock');
  readonly #location = byId('location');
  readonly #tension = byId('tension');
  readonly #tensionLabel = byId('tension-label');
  readonly #tensionFill = byId('tension-fill');
  readonly #progress = byId('progress');
  readonly #progressLabel = byId('progress-label');
  readonly #progressFill = byId('progress-fill');
  readonly #objective = byId('objective');
  readonly #guide = byId<HTMLButtonElement>('guide');
  readonly #briefing = byId('briefing');
  readonly #reticle = byId('reticle');
  readonly #powerSource = byId('power-source');
  readonly #batteryBar = byId('battery-fill');
  readonly #battery = byId('battery-text');
  readonly #load = byId('load-text');
  readonly #autonomy = byId('autonomy-text');
  readonly #blackout = byId('blackout');
  readonly #cards = byId('mission-cards');
  readonly #next = byId('agenda-next');
  readonly #agendaToggle = byId<HTMLButtonElement>('agenda-toggle');
  readonly #agendaList = byId('agenda-list');
  readonly #toasts = byId('toasts');
  readonly #cctv = byId('cctv');
  readonly #cameraLabel = byId('cctv-label');
  readonly #cameraButtons = new Map<string, HTMLButtonElement>();
  readonly #buttons: Record<string, HTMLButtonElement>;
  readonly #nocControls = byId('controls-noc');
  readonly #travel = byId('travel');
  readonly #cameraToggle = byId<HTMLButtonElement>('camera-toggle');
  readonly #interact = byId<HTMLButtonElement>('interact');
  readonly #interactLabel = byId('interact-label');
  readonly #stick = byId('stick');
  readonly #stickKnob = byId('stick-knob');
  readonly #captions = byId('captions');
  readonly #difficulty = new Map<Difficulty, HTMLInputElement>();
  readonly #chapters = new Map<string, HTMLInputElement>();
  readonly #options: readonly CampaignOption[];
  readonly #menuItems = new Map<string, HTMLButtonElement>();
  readonly #stations: StationPanels;
  readonly #console: MonitorConsole;
  #booted = false;
  readonly #bestScores: Map<string, number>;
  #epilogue: readonly string[] = [];
  #focus: StationAction | null = null;
  #cameraMode: CameraMode = 'third';
  #cardsKey = '';
  #agendaKey = '';
  #feedbackSerial = 0;
  #endingTimer: number | undefined;
  #captionTimer: number | undefined;

  constructor(
    texts: NightTextsData,
    controller: SessionController,
    actions: HudActions,
    options: readonly CampaignOption[],
    bestScores: Readonly<Record<string, number>>,
  ) {
    this.#texts = texts;
    this.#controller = controller;
    this.#params = controller.nightParams;
    this.#options = options;
    this.#bestScores = new Map(Object.entries(bestScores));
    const t = (key: NightTextKey): string => texts.texts[key];

    const staticTexts: ReadonlyArray<readonly [string, NightTextKey]> = [
      ['boot-kicker', 'bootKicker'],
      ['boot-warning', 'warning'],
      ['boot-continue', 'bootContinue'],
      ['intro-kicker', 'menuKicker'],
      ['intro-title', 'title'],
      ['intro-subtitle', 'subtitle'],
      ['start', 'start'],
      ['menu-chapters', 'menuChapters'],
      ['chapters-title', 'chaptersTitle'],
      ['chapters-legend', 'chaptersTitle'],
      ['menu-difficulty', 'menuDifficulty'],
      ['menu-settings', 'menuSettings'],
      ['menu-howto', 'menuHowto'],
      ['menu-credits', 'menuCredits'],
      ['difficulty-title', 'difficultyTitle'],
      ['difficulty-legend', 'difficultyTitle'],
      ['settings-title', 'settingsTitle'],
      ['controls-title', 'controlsTitle'],
      ['controls-text', 'controlsText'],
      ['learn-title', 'learnTitle'],
      ['learn-text', 'learnText'],
      ['credits-title', 'creditsTitle'],
      ['credits-text', 'creditsText'],
      ['label-scares', 'settingScares'],
      ['label-motion', 'settingMotion'],
      ['label-sound', 'settingSound'],
      ['disclaimer', 'disclaimer'],
      ['skip', 'skip'],
      ['rec', 'recording'],
      ['retry', 'retry'],
      ['replay', 'replay'],
      ['report-title', 'reportTitle'],
      ['agenda-toggle', 'agendaToggle'],
      ['btn-stand', 'standUp'],
      ['interact-key', 'useKey'],
      ['guide-key', 'guideKey'],
      ['guide-label', 'guide'],
      ['label-voice', 'settingVoice'],
      ['briefing-kicker', 'subtitle'],
      ['briefing-title', 'briefingTitle'],
      ['briefing-text-1', 'briefingText1'],
      ['briefing-text-2', 'briefingText2'],
      ['briefing-text-3', 'briefingText3'],
      ['briefing-controls', 'briefingControls'],
      ['briefing-start', 'briefingStart'],
    ];
    for (const [id, key] of staticTexts) byId(id).textContent = t(key);
    byId('cctv').setAttribute('aria-label', t('camerasNav'));
    byId('menu-list').setAttribute('aria-label', t('menuLabel'));

    // Advertencia de contenido: cualquier tecla o toque pasa al menú.
    const dismissBoot = (): void => {
      if (this.#booted) return;
      this.#booted = true;
      actions.onBoot();
      this.render(controller.store.state);
      byId<HTMLButtonElement>('start').focus({ preventScroll: true });
    };
    this.#boot.addEventListener('click', dismissBoot);
    window.addEventListener('keydown', (event) => {
      if (!this.#booted && !event.repeat) dismissBoot();
    });

    // Menú: una sección abierta a la vez.
    for (const panel of MENU_PANELS) {
      const item = byId<HTMLButtonElement>(`menu-${panel}`);
      this.#menuItems.set(panel, item);
      item.addEventListener('click', () => {
        const open = item.getAttribute('aria-expanded') !== 'true';
        for (const [name, other] of this.#menuItems) {
          other.setAttribute('aria-expanded', String(open && name === panel));
          byId(`panel-${name}`).hidden = !(open && name === panel);
        }
      });
    }

    const settings = controller.store.state.settings;
    // Capítulos: los que todavía no se juegan se ven, pero no se pueden elegir.
    const chosen = chosenOption(options, settings.shift).id;
    const chapterList = byId('chapter-options');
    for (const option of options) {
      const input = create('input', {
        attrs: { type: 'radio', name: 'shift', value: option.id, id: `shift-${option.id}` },
      });
      input.checked = option.id === chosen;
      input.disabled = !option.playable;
      input.addEventListener('change', () => this.#renderMenuFooter());
      const label = create('label', { className: 'difficulty-option', attrs: { for: input.id } });
      label.append(input, create('span', { className: 'difficulty-name', text: option.label }));
      if (!option.playable) {
        label.append(create('span', { className: 'difficulty-text', text: t('chapterSoon') }));
      }
      chapterList.append(label);
      this.#chapters.set(option.id, input);
    }
    const difficultyList = byId('difficulty-options');
    for (const difficulty of DIFFICULTIES) {
      const [labelKey, textKey] = DIFFICULTY_TEXT[difficulty];
      const input = create('input', {
        attrs: {
          type: 'radio',
          name: 'difficulty',
          value: difficulty,
          id: `difficulty-${difficulty}`,
        },
      });
      input.checked = difficulty === settings.difficulty;
      input.addEventListener('change', () => this.#renderMenuFooter());
      const label = create('label', { className: 'difficulty-option', attrs: { for: input.id } });
      label.append(
        input,
        create('span', { className: 'difficulty-name', text: t(labelKey) }),
        create('span', { className: 'difficulty-text', text: t(textKey) }),
      );
      difficultyList.append(label);
      this.#difficulty.set(difficulty, input);
    }
    this.#renderMenuFooter();

    const scares = byId<HTMLInputElement>('setting-scares');
    const motion = byId<HTMLInputElement>('setting-motion');
    const sound = byId<HTMLInputElement>('setting-sound');
    const voice = byId<HTMLInputElement>('setting-voice');
    voice.checked = settings.voice;
    scares.checked = settings.scares;
    motion.checked = settings.reduceMotion;
    sound.checked = settings.sound;
    byId('start').addEventListener('click', () => {
      actions.onStart({
        scares: scares.checked,
        reduceMotion: motion.checked,
        sound: sound.checked,
        voice: voice.checked,
        difficulty: this.#chosenDifficulty(),
        shift: this.#chosenShift().id,
      });
    });
    byId('skip').addEventListener('click', actions.onSkipOpening);
    byId('retry').addEventListener('click', actions.onRetry);
    byId('replay').addEventListener('click', actions.onReplay);
    this.#agendaToggle.addEventListener('click', () => {
      const open = this.#agendaToggle.getAttribute('aria-expanded') !== 'true';
      this.#agendaToggle.setAttribute('aria-expanded', String(open));
      this.#agendaList.hidden = !open;
    });
    this.#interact.addEventListener('click', actions.onInteract);
    this.#guide.addEventListener('click', actions.onGuide);
    byId('briefing-start').addEventListener('click', actions.onBriefingDone);
    this.#cameraToggle.addEventListener('click', actions.onToggleCamera);
    byId('btn-stand').addEventListener('click', actions.onStand);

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

    this.#stations = new StationPanels(texts, controller, actions.onWalkTo);
    this.#console = new MonitorConsole(texts, controller);
    controller.store.subscribe((state) => this.render(state));
    this.render(controller.store.state);
  }

  #controlButton(id: string, label: string, onClick: () => void): HTMLButtonElement {
    const button = byId<HTMLButtonElement>(id);
    button.textContent = label;
    button.addEventListener('click', onClick);
    return button;
  }

  #t(key: NightTextKey): string {
    return this.#texts.texts[key];
  }

  #chosenDifficulty(): Difficulty {
    return DIFFICULTIES.find((d) => this.#difficulty.get(d)?.checked) ?? 'operador';
  }

  /** El turno marcado en el menú (o el primero que se pueda jugar). */
  #chosenShift(): CampaignOption {
    const marked = [...this.#chapters].find(([, input]) => input.checked)?.[0] ?? '';
    return chosenOption(this.#options, marked);
  }

  #renderMenuFooter(): void {
    const option = this.#chosenShift();
    setText(byId('intro-subtitle'), option.label);
    setText(byId('menu-chapter-current'), option.label);
    const name = this.#t(DIFFICULTY_TEXT[this.#chosenDifficulty()][0]);
    byId('menu-difficulty-current').textContent = fillTemplate(this.#t('difficultyCurrent'), {
      name,
    });
    const best = byId('best-score');
    const score = this.#bestScores.get(option.id);
    best.hidden = score === undefined;
    if (score !== undefined) best.textContent = fillTemplate(this.#t('bestScore'), { score });
  }

  /** Líneas finales del guion para el informe (solo al sobrevivir el turno). */
  setEpilogue(lines: readonly string[]): void {
    this.#epilogue = lines;
  }

  /** Mejor puntaje de un turno (capítulo o práctica) en este dispositivo. */
  setBestScore(shiftId: string, score: number): void {
    this.#bestScores.set(shiftId, score);
    this.#renderMenuFooter();
  }

  setCameraMode(mode: CameraMode): void {
    this.#cameraMode = mode;
    this.render(this.#controller.store.state);
  }

  /** Lo que el operador puede usar ahora (aviso "E · …"), o nada. */
  setFocus(target: StationAction | null): void {
    this.#focus = target;
    this.#renderFocus(this.#controller.store.state);
  }

  /** Palanca virtual táctil (solo un dibujo; la vista calcula el movimiento). */
  setStick(stick: { x: number; y: number; dx: number; dy: number } | null): void {
    this.#stick.hidden = stick === null;
    if (!stick) return;
    this.#stick.style.left = `${stick.x}px`;
    this.#stick.style.top = `${stick.y}px`;
    this.#stickKnob.style.transform = `translate(${stick.dx}px, ${stick.dy}px)`;
  }

  /** Introducción del turno: qué se hace, cómo se gana y cómo se pierde. */
  showBriefing(): void {
    setText(byId('briefing-kicker'), this.#chosenShift().label);
    this.#briefing.hidden = false;
    byId<HTMLButtonElement>('briefing-start').focus({ preventScroll: true });
  }

  hideBriefing(): void {
    this.#briefing.hidden = true;
  }

  /** Textos de la introducción, para leerlos en voz alta. */
  briefingTexts(): string[] {
    const t = this.#texts.texts;
    return [t.briefingText1, t.briefingText2, t.briefingText3];
  }

  /** Letrero de la cinemática de apertura. */
  openingCue(index: number): void {
    const key = OPENING_TEXT[index];
    if (key) setText(this.#openingText, this.#t(key));
  }

  /** La amenaza entró a la zona del jugador fuera del NOC: aviso visible y para lector. */
  warnThreat(location: LocationId): void {
    const text = fillTemplate(this.#t('threatHereText'), {
      place: this.#t(LOCATION_TEXT[location]),
    });
    this.toast(this.#t('threatHereTitle'), text, 'bad');
    this.caption(text);
  }

  caption(text: string): void {
    this.#captions.textContent = text;
    this.#captions.dataset['visible'] = 'true';
    window.clearTimeout(this.#captionTimer);
    this.#captionTimer = window.setTimeout(() => {
      this.#captions.dataset['visible'] = 'false';
    }, 4000);
  }

  roomCaption(roomId: string): void {
    const text = this.#texts.captions[roomId];
    if (text) this.caption(text);
  }

  /** Aviso breve (tarea nueva, cumplida, vencida o error) con su explicación. */
  toast(title: string, body: string, tone: 'info' | 'ok' | 'bad', long = false): void {
    const item = create('div', { className: 'toast', attrs: { 'data-tone': tone } });
    item.append(create('p', { className: 'toast-title', text: title }));
    if (body) item.append(create('p', { className: 'toast-body', text: body }));
    this.#toasts.prepend(item);
    while (this.#toasts.children.length > MAX_TOASTS) this.#toasts.lastElementChild?.remove();
    window.setTimeout(() => item.remove(), long ? LONG_TOAST_MS : TOAST_MS);
  }

  #announce(events: readonly ShiftEvent[]): void {
    const content = this.#controller.content;
    for (const event of events) {
      const mission = content.shift.missions.find((m) => m.id === event.missionId);
      if (!mission) continue;
      const title = { title: mission.title };
      if (event.type === 'mission-started') {
        this.toast(fillTemplate(this.#t('toastStarted'), title), mission.briefing, 'info', true);
      } else if (event.type === 'mission-completed') {
        this.toast(fillTemplate(this.#t('toastCompleted'), title), mission.debrief, 'ok', true);
      } else if (event.type === 'mission-failed') {
        this.toast(
          fillTemplate(this.#t('toastFailed'), title),
          mission.expire.consequence,
          'bad',
          true,
        );
      } else if (event.type === 'hint-available') {
        this.toast(this.#t('hintReady'), mission.title, 'info');
      }
    }
  }

  #focusLabel(target: StationAction, state: GameViewState): string {
    const t = this.#texts.texts;
    const side = (s: DoorSide): string => (s === 'left' ? t.sideLeft : t.sideRight);
    switch (target.kind) {
      case 'sit':
        return t.focusSit;
      case 'measure':
        return t.focusMeasure;
      case 'cable':
        return t.focusCable;
      case 'logbook':
        return state.session.player.registered ? t.focusLogbookDone : t.focusLogbook;
      case 'door':
        return fillTemplate(state.night.doors[target.side] ? t.focusDoorOpen : t.focusDoorClose, {
          side: side(target.side),
        });
      case 'ats':
        return fillTemplate(t.focusAts, { mode: this.#t(ATS_TEXT[target.mode]) });
      case 'circuit': {
        const circuit = this.#controller.content.power.circuits.find((c) => c.id === target.id);
        const on = state.session.power.circuitsOn[target.id] !== false;
        return fillTemplate(t.focusCircuit, {
          label: circuit?.label ?? target.id,
          state: on ? t.circuitOn : t.circuitOff,
        });
      }
      case 'tile': {
        const rack = thermalView(state.session, this.#controller.content).racks[target.rack];
        return fillTemplate(t.focusTile, {
          rack: rack?.id ?? '',
          state: rack?.tile === 'perforated' ? t.tilePerforated : t.tileSolid,
        });
      }
      case 'slot': {
        const rack = thermalView(state.session, this.#controller.content).racks[target.rack];
        const slot = rack?.slots[target.level];
        const look =
          slot?.inletC !== null && slot?.inletC !== undefined
            ? `${formatNumber(slot.inletC)} °C`
            : slot?.look === 'open'
              ? t.slotOpen
              : slot?.look === 'server'
                ? t.slotServer
                : t.slotPanel;
        return fillTemplate(t.focusSlot, {
          rack: rack?.id ?? '',
          level: target.level + 1,
          state: look,
        });
      }
    }
  }

  #renderFocus(state: GameViewState): void {
    const target = state.phase === 'playing' ? this.#focus : null;
    setHidden(this.#interact, target === null);
    if (target) setText(this.#interactLabel, this.#focusLabel(target, state));
  }

  render(state: GameViewState): void {
    const { night, session } = state;
    const content = this.#controller.content;
    const t = this.#texts.texts;
    // El estado cambia 10 veces por segundo: solo se toca el DOM cuando un valor visible cambia.
    setHidden(this.#boot, this.#booted);
    setHidden(this.#intro, !this.#booted || state.phase !== 'intro');
    setHidden(this.#opening, state.phase !== 'opening');
    setHidden(this.#hud, state.phase === 'intro' || state.phase === 'opening');
    if (state.phase === 'intro' || state.phase === 'opening') return;

    if (state.events.length > 0) this.#announce(state.events);
    const feedback = session.feedback;
    if (feedback && feedback.serial !== this.#feedbackSerial) {
      this.#feedbackSerial = feedback.serial;
      const mission = content.shift.missions.find((m) => m.id === feedback.missionId);
      const text = mission?.feedback[feedback.mistakeId];
      if (text) this.toast(t.toastMistake, text, 'bad', true);
    } else if (!feedback) {
      this.#feedbackSerial = 0;
    }

    const clock = clockLabel(session.shift.minute, content.shift.startHour);
    setText(this.#clock, clock);
    setText(this.#location, this.#t(LOCATION_TEXT[session.player.location]));

    const stage = dreadStage(session.shift.dread);
    const stageText = this.#t(STAGE_TEXT[stage]);
    setText(this.#tensionLabel, `${t.tensionLabel} · ${stageText}`);
    setAttribute(this.#tension, 'aria-label', `${t.tensionLabel}: ${stageText}`);
    setAttribute(this.#tension, 'data-stage', stage);
    // La barra muestra la luz que queda: baja con cada tarea descuidada.
    const tensionWidth = `${Math.round((1 - session.shift.dread) * 100)}%`;
    if (this.#tensionFill.style.width !== tensionWidth)
      this.#tensionFill.style.width = tensionWidth;

    const power = powerView(session, content);
    setText(this.#powerSource, this.#t(SOURCE_TEXT[power.source]));
    setAttribute(this.#powerSource, 'data-source', power.source);
    const width = `${Math.round(power.percent * 2) / 2}%`;
    if (this.#batteryBar.style.width !== width) this.#batteryBar.style.width = width;
    const level = power.percent < 20 ? 'low' : power.percent < 50 ? 'mid' : 'ok';
    setAttribute(this.#batteryBar, 'data-level', level);
    setText(this.#battery, fillTemplate(t.battery, { percent: Math.round(power.percent) }));
    setText(this.#load, fillTemplate(t.load, { kw: formatNumber(power.loadKw, 2) }));
    setText(
      this.#autonomy,
      power.minutesLeft === null
        ? t.autonomyNone
        : fillTemplate(t.autonomy, { time: formatDuration(power.minutesLeft) }),
    );
    setHidden(this.#blackout, !night.blackout);
    setText(this.#blackout, t.blackout);

    const views = missionViews(session, content);
    const progress = shiftProgress(views);
    const progressText = fillTemplate(t.tasksLabel, { done: progress.done, total: progress.total });
    setText(this.#progressLabel, progressText);
    setAttribute(this.#progress, 'aria-label', progressText);
    const progressWidth = `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%`;
    if (this.#progressFill.style.width !== progressWidth)
      this.#progressFill.style.width = progressWidth;
    const objective = state.phase === 'playing' ? currentObjective(views) : null;
    setText(
      this.#objective,
      objective ? fillTemplate(t.objective, { step: objective.step.text }) : '',
    );
    setHidden(this.#guide, objective?.step.target === null || objective === null);

    this.#renderMissions(state);
    this.#stations.render(state);
    this.#console.render(state);
    this.#renderFocus(state);

    const playing = state.phase === 'playing';
    const atDesk = session.player.location === 'noc' && session.player.seated;
    setHidden(this.#nocControls, !atDesk);
    // Sentado manda el escritorio; de pie aparecen "Ir a" y la cámara.
    setHidden(this.#travel, !playing || session.player.seated);
    setHidden(this.#cameraToggle, !playing || session.player.seated);
    setHidden(this.#reticle, !playing || session.player.seated || this.#cameraMode !== 'first');
    setText(this.#cameraToggle, this.#cameraMode === 'third' ? t.cameraThird : t.cameraFirst);
    const pressed: Record<string, boolean> = {
      doorLeft: night.doors.left,
      lightLeft: night.lights.left,
      monitor: night.monitorOpen,
      lightRight: night.lights.right,
      doorRight: night.doors.right,
    };
    const disabled = !playing || night.blackout || !atDesk;
    for (const [key, button] of Object.entries(this.#buttons)) {
      setAttribute(button, 'aria-pressed', String(pressed[key] ?? false));
      if (button.disabled !== disabled) button.disabled = disabled;
    }

    setHidden(this.#cctv, !night.monitorOpen || !playing);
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

  #renderMissions(state: GameViewState): void {
    const content = this.#controller.content;
    const views = missionViews(state.session, content);
    const active = activeViews(views);
    const playing = state.phase === 'playing';

    // Tarjetas de las tareas en curso: se rearman solo si cambia su estructura.
    const cardsKey = active
      .map(
        (v) =>
          `${v.id}:${v.steps.map((s) => Number(s.done)).join('')}:${v.hintsUsed}:${v.hintsOffered}`,
      )
      .join('|');
    if (cardsKey !== this.#cardsKey) {
      this.#cardsKey = cardsKey;
      this.#cards.replaceChildren(...active.map((view) => this.#card(view)));
    }
    for (const view of active) {
      const card = this.#cards.querySelector<HTMLElement>(`[data-mission="${view.id}"]`);
      if (!card) continue;
      setAttribute(card, 'data-urgency', urgencyLevel(view.urgency));
      const countdown = card.querySelector<HTMLElement>('.countdown');
      const time = formatDuration(view.remaining ?? Number.POSITIVE_INFINITY);
      if (countdown) {
        setText(
          countdown,
          fillTemplate(view.deadlineIsBattery ? this.#t('timeLeftBattery') : this.#t('timeLeft'), {
            time,
          }),
        );
      }
      const bar = card.querySelector<HTMLElement>('.deadline-fill');
      const left = `${Math.round((1 - view.urgency) * 100)}%`;
      if (bar && bar.style.width !== left) bar.style.width = left;
      const hint = card.querySelector<HTMLButtonElement>('.hint-button');
      if (hint) hint.disabled = !playing || view.hintsUsed >= 3;
    }

    const upcoming = nextUpcoming(views);
    setText(
      this.#next,
      active.length > 0
        ? ''
        : upcoming
          ? `${this.#t('noMission')} ${fillTemplate(this.#t('nextMission'), {
              time: upcoming.startsAt,
              title: upcoming.title,
            })}`
          : this.#t('noMission'),
    );

    const agendaKey = views.map((v) => `${v.id}:${v.status}`).join('|');
    if (agendaKey !== this.#agendaKey) {
      this.#agendaKey = agendaKey;
      this.#agendaList.replaceChildren(
        ...views.map((view) => {
          const item = create('li', { attrs: { 'data-status': view.status } });
          item.append(
            create('span', { className: 'agenda-time', text: view.startsAt }),
            create('span', { className: 'agenda-title', text: view.title }),
            create('span', {
              className: 'agenda-status',
              text: this.#t(STATUS_TEXT[view.status]),
            }),
          );
          return item;
        }),
      );
    }
  }

  #card(view: MissionView): HTMLElement {
    const card = create('article', {
      className: 'mission-card',
      attrs: { 'data-mission': view.id, 'data-kind': view.kind, 'aria-label': view.title },
    });
    const header = create('header', { className: 'mission-head' });
    header.append(
      create('h3', { text: view.title }),
      create('p', { className: 'countdown', attrs: { 'aria-live': 'off' } }),
    );
    const bar = create('div', { className: 'deadline', attrs: { 'aria-hidden': 'true' } });
    bar.append(create('span', { className: 'deadline-fill' }));
    const steps = create('ol', { className: 'steps' });
    for (const step of view.steps) {
      steps.append(create('li', { text: step.text, attrs: { 'data-done': String(step.done) } }));
    }
    const details = create('details', { className: 'briefing' });
    details.append(
      create('summary', { text: this.#t('briefing') }),
      create('p', { text: view.briefing }),
    );
    const done = view.steps.filter((step) => step.done).length;
    const stepsProgress = create('p', {
      className: 'steps-progress',
      text: fillTemplate(this.#t('stepsProgress'), { done, total: view.steps.length }),
    });
    card.append(header, bar, stepsProgress, steps, details);
    for (const hint of view.hints) card.append(create('p', { className: 'hint', text: hint }));
    const hintButton = create('button', {
      className: 'hint-button',
      text: view.hintsUsed >= 3 ? this.#t('hintNone') : this.#t('hintAsk'),
      attrs: { type: 'button', 'data-offered': String(view.hintsOffered > view.hintsUsed) },
    });
    hintButton.addEventListener('click', () => this.#controller.askHint(view.id));
    card.append(hintButton);
    return card;
  }

  #showEnding(): void {
    const state = this.#controller.store.state;
    const content = this.#controller.content;
    const t = this.#texts.texts;
    const won = state.session.status === 'won';
    const room = this.#params.rooms.find((candidate) => candidate.id === state.night.threatRoom);
    const dark = state.session.lossReason === 'darkness';
    byId('ending-title').textContent = won ? t.wonTitle : dark ? t.lostDarkTitle : t.lostTitle;
    const away = state.session.player.location;
    byId('ending-text').textContent = won
      ? [t.wonText, ...this.#epilogue].join(' ')
      : dark
        ? t.lostDarkText
        : away !== 'noc'
          ? fillTemplate(t.lostAwayText, { place: this.#t(LOCATION_TEXT[away]) })
          : fillTemplate(t.lostText, { side: room?.door === 'right' ? t.sideRight : t.sideLeft });
    const report = shiftReport(state.session, content);
    byId('report-score').textContent = fillTemplate(t.reportScore, { score: report.score });
    byId('report-list').replaceChildren(
      ...report.lines.map((line) => {
        const item = create('li', { attrs: { 'data-status': line.status } });
        const status = this.#t(STATUS_TEXT[line.status as MissionStatus] ?? 'statusUpcoming');
        item.append(
          create('p', { className: 'report-line-title', text: `${line.title} · ${status}` }),
          create('p', {
            className: 'report-line-score',
            text: fillTemplate(t.reportMissionScore, { score: line.score }),
          }),
          create('p', { className: 'report-line-lesson', text: line.lesson }),
        );
        return item;
      }),
    );
    const best = byId('report-best');
    const score = this.#bestScores.get(state.settings.shift);
    best.hidden = score === undefined;
    if (score !== undefined) best.textContent = fillTemplate(t.reportBest, { score });
    byId('ending-seed').textContent = `${t.seedLabel}: ${state.seedCode}`;
    this.#ending.hidden = false;
    byId<HTMLButtonElement>('retry').focus();
  }
}
