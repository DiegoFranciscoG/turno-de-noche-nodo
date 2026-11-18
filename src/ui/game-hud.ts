import { fillTemplate, formatDuration, formatNumber } from '../app/format';
import {
  activeViews,
  dreadStage,
  missionViews,
  nextUpcoming,
  powerView,
  type DreadStage,
  type MissionView,
} from '../app/hud-model';
import { shiftReport, type LocationId } from '../app/session';
import type { GameSettings, GameViewState, SessionController } from '../app/session-controller';
import type { NightTextKey, NightTextsData } from '../data/schemas';
import type { Difficulty } from '../save/save-game';
import type { DoorSide, NightParams } from '../sim/night';
import type { PowerSource } from '../sim/power';
import { clockLabel, type MissionStatus, type ShiftEvent } from '../sim/shift';
import { byId, create } from './dom';
import { MonitorConsole } from './monitor-console';
import { StationPanels } from './station-panels';

const ENDING_DELAY_MS = 1600;
const TOAST_MS = 7000;
const LONG_TOAST_MS = 11000;
const MAX_TOASTS = 3;
const DIFFICULTIES: readonly Difficulty[] = ['aprendiz', 'operador', 'turno-real'];

const DIFFICULTY_TEXT: Record<Difficulty, readonly [NightTextKey, NightTextKey]> = {
  aprendiz: ['difficultyAprendiz', 'difficultyAprendizText'],
  operador: ['difficultyOperador', 'difficultyOperadorText'],
  'turno-real': ['difficultyTurnoReal', 'difficultyTurnoRealText'],
};
const LOCATION_TEXT: Record<LocationId, NightTextKey> = {
  noc: 'locationNoc',
  'cold-aisle': 'locationColdAisle',
  'electrical-room': 'locationElectrical',
};
const STAGE_TEXT: Record<DreadStage, NightTextKey> = {
  calm: 'tensionCalm',
  uneasy: 'tensionUneasy',
  tense: 'tensionTense',
  panic: 'tensionPanic',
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
const OPENING_TEXT: readonly NightTextKey[] = ['opening1', 'opening2', 'opening3'];

export interface HudActions {
  readonly onStart: (settings: GameSettings) => void;
  readonly onSkipOpening: () => void;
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

function urgencyLevel(urgency: number): 'low' | 'mid' | 'high' {
  if (urgency >= 0.75) return 'high';
  return urgency >= 0.45 ? 'mid' : 'low';
}

/**
 * Interfaz en DOM sobre el canvas 3D: hoja de turno, tareas con su plazo, energía, tensión
 * y controles. Accesible con teclado y lector de pantalla; no contiene reglas del juego.
 */
export class GameHud {
  readonly #texts: NightTextsData;
  readonly #controller: SessionController;
  readonly #params: NightParams;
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
  readonly #captions = byId('captions');
  readonly #difficulty = new Map<Difficulty, HTMLInputElement>();
  readonly #nocControls = byId('controls-noc');
  readonly #stations: StationPanels;
  readonly #console: MonitorConsole;
  #bestScore: number | null;
  #epilogue: readonly string[] = [];
  #cardsKey = '';
  #agendaKey = '';
  #feedbackSerial = 0;
  #endingTimer: number | undefined;
  #captionTimer: number | undefined;

  constructor(
    texts: NightTextsData,
    controller: SessionController,
    actions: HudActions,
    bestScore: number | null,
  ) {
    this.#texts = texts;
    this.#controller = controller;
    this.#params = controller.nightParams;
    this.#bestScore = bestScore;
    const t = (key: NightTextKey): string => texts.texts[key];

    const staticTexts: ReadonlyArray<readonly [string, NightTextKey]> = [
      ['intro-title', 'title'],
      ['intro-subtitle', 'subtitle'],
      ['intro-warning', 'warning'],
      ['difficulty-title', 'difficultyTitle'],
      ['controls-title', 'controlsTitle'],
      ['controls-text', 'controlsText'],
      ['learn-title', 'learnTitle'],
      ['learn-text', 'learnText'],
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
    ];
    for (const [id, key] of staticTexts) byId(id).textContent = t(key);
    byId('cctv').setAttribute('aria-label', t('camerasNav'));

    const settings = controller.store.state.settings;
    const options = byId('difficulty-options');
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
      const label = create('label', { className: 'difficulty-option', attrs: { for: input.id } });
      label.append(
        input,
        create('span', { className: 'difficulty-name', text: t(labelKey) }),
        create('span', { className: 'difficulty-text', text: t(textKey) }),
      );
      options.append(label);
      this.#difficulty.set(difficulty, input);
    }
    this.#renderBestScore();

    const scares = byId<HTMLInputElement>('setting-scares');
    const motion = byId<HTMLInputElement>('setting-motion');
    const sound = byId<HTMLInputElement>('setting-sound');
    scares.checked = settings.scares;
    motion.checked = settings.reduceMotion;
    sound.checked = settings.sound;
    const start = byId<HTMLButtonElement>('start');
    start.textContent = t('start');
    start.addEventListener('click', () => {
      const chosen = DIFFICULTIES.find((d) => this.#difficulty.get(d)?.checked) ?? 'operador';
      actions.onStart({
        scares: scares.checked,
        reduceMotion: motion.checked,
        sound: sound.checked,
        difficulty: chosen,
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

    this.#stations = new StationPanels(texts, controller);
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

  /** Líneas finales del guion para el informe (solo al sobrevivir el turno). */
  setEpilogue(lines: readonly string[]): void {
    this.#epilogue = lines;
  }

  setBestScore(score: number | null): void {
    this.#bestScore = score;
    this.#renderBestScore();
  }

  #renderBestScore(): void {
    const best = byId('best-score');
    best.hidden = this.#bestScore === null;
    if (this.#bestScore !== null) {
      best.textContent = fillTemplate(this.#t('bestScore'), { score: this.#bestScore });
    }
  }

  /** La amenaza entró a la zona del jugador fuera del NOC: aviso visible y para lector. */
  warnThreat(location: LocationId): void {
    const text = fillTemplate(this.#t('threatHereText'), {
      place: this.#t(LOCATION_TEXT[location]),
    });
    this.toast(this.#t('threatHereTitle'), text, 'bad');
    this.caption(text);
  }

  /** Letrero de la cinemática de apertura. */
  openingCue(index: number): void {
    const key = OPENING_TEXT[index];
    if (key) setText(this.#openingText, this.#t(key));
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

  render(state: GameViewState): void {
    const { night, session } = state;
    const content = this.#controller.content;
    const t = this.#texts.texts;
    // El estado cambia 10 veces por segundo: solo se toca el DOM cuando un valor visible cambia.
    setHidden(this.#intro, state.phase !== 'intro');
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
    const travel = session.player.travel;
    setText(
      this.#location,
      travel
        ? fillTemplate(t.travelling, { place: this.#t(LOCATION_TEXT[travel.to]) })
        : this.#t(LOCATION_TEXT[session.player.location]),
    );

    const stage = dreadStage(session.shift.dread);
    const stageText = this.#t(STAGE_TEXT[stage]);
    setText(this.#tensionLabel, `${t.tensionLabel}: ${stageText}`);
    setAttribute(this.#tension, 'aria-label', `${t.tensionLabel}: ${stageText}`);
    setAttribute(this.#tension, 'data-stage', stage);
    const tensionWidth = `${Math.round(session.shift.dread * 100)}%`;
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

    this.#renderMissions(state);
    this.#stations.render(state);
    this.#console.render(state);

    const inNoc = session.player.location === 'noc' && !travel;
    const pressed: Record<string, boolean> = {
      doorLeft: night.doors.left,
      lightLeft: night.lights.left,
      monitor: night.monitorOpen,
      lightRight: night.lights.right,
      doorRight: night.doors.right,
    };
    setHidden(this.#nocControls, !inNoc);
    const disabled = state.phase !== 'playing' || night.blackout || !inNoc;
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
            create('span', { className: 'agenda-status', text: this.#t(STATUS_TEXT[view.status]) }),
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
    card.append(header, bar, steps, details);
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
    byId('ending-title').textContent = won ? t.wonTitle : t.lostTitle;
    const away = state.session.player.location;
    byId('ending-text').textContent = won
      ? [t.wonText, ...this.#epilogue].join(' ')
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
    best.hidden = this.#bestScore === null;
    if (this.#bestScore !== null)
      best.textContent = fillTemplate(t.reportBest, { score: this.#bestScore });
    byId('ending-seed').textContent = `${t.seedLabel}: ${state.seedCode}`;
    this.#ending.hidden = false;
    byId<HTMLButtonElement>('replay').focus();
  }
}
