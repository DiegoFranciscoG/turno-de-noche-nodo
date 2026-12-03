import { fillTemplate, formatDuration } from '../app/format';
import { accessLogView, backupView } from '../app/hud-model';
import type { GameViewState, SessionController } from '../app/session-controller';
import type { NightTextKey, NightTextsData } from '../data/schemas';
import type { Level } from '../sim/itsm';
import { byId, create } from './dom';
import { renderExercise } from './exercise-view';

type TabId = 'cameras' | 'tasks' | 'backups' | 'access' | 'ticket' | 'plan';

const TABS: ReadonlyArray<readonly [TabId, NightTextKey]> = [
  ['cameras', 'tabCameras'],
  ['tasks', 'tabTasks'],
  ['backups', 'tabBackups'],
  ['access', 'tabAccess'],
  ['ticket', 'tabTicket'],
  ['plan', 'tabPlan'],
];
const LEVELS: readonly Level[] = ['alto', 'medio', 'bajo'];
const LEVEL_TEXT: Record<Level, NightTextKey> = {
  alto: 'levelAlto',
  medio: 'levelMedio',
  bajo: 'levelBajo',
};
const CATEGORY_TEXT: Readonly<Record<string, NightTextKey>> = {
  'acceso-fisico': 'categoryAccesoFisico',
  energia: 'categoryEnergia',
  enfriamiento: 'categoryEnfriamiento',
  red: 'categoryRed',
  respaldo: 'categoryRespaldo',
};

function isLevel(value: string): value is Level {
  return (LEVELS as readonly string[]).includes(value);
}

/**
 * Aplicaciones del monitor del NOC: cámaras, consola de respaldos, bitácora de accesos y
 * mesa de servicio (tickets). Cada acción pasa por el controlador; aquí no hay reglas.
 */
export class MonitorConsole {
  readonly #texts: NightTextsData;
  readonly #controller: SessionController;
  readonly #tabs = new Map<TabId, HTMLButtonElement>();
  readonly #panels = new Map<TabId, HTMLElement>();
  #active: TabId = 'cameras';
  #backupKey = '';
  #accessKey = '';
  #ticketKey = '';
  #planKey = '';
  #tasksKey = '';
  #planShift = '';

  constructor(texts: NightTextsData, controller: SessionController) {
    this.#texts = texts;
    this.#controller = controller;
    const t = (key: NightTextKey): string => texts.texts[key];
    const tablist = byId('monitor-tabs');
    for (const [id, key] of TABS) {
      const panel = byId(`panel-${id}`);
      const tab = create('button', {
        text: t(key),
        attrs: {
          type: 'button',
          role: 'tab',
          id: `tab-${id}`,
          'aria-controls': panel.id,
          'aria-selected': String(id === this.#active),
        },
      });
      panel.setAttribute('aria-labelledby', tab.id);
      tab.addEventListener('click', () => this.select(id));
      tablist.append(tab);
      this.#tabs.set(id, tab);
      this.#panels.set(id, panel);
    }

    byId('label-category').textContent = t('ticketCategory');
    byId('label-impact').textContent = t('ticketImpact');
    byId('label-urgency').textContent = t('ticketUrgency');
    byId('plan-help').textContent = t('planHelp');
    byId('ticket-submit').textContent = t('ticketSubmit');
    byId('ticket-matrix-title').textContent = t('ticketMatrix');
    const category = byId<HTMLSelectElement>('ticket-category');
    for (const id of controller.content.itsm.categories) {
      const key = CATEGORY_TEXT[id];
      category.append(create('option', { text: key ? t(key) : id, attrs: { value: id } }));
    }
    for (const selectId of ['ticket-impact', 'ticket-urgency']) {
      const select = byId<HTMLSelectElement>(selectId);
      for (const level of LEVELS) {
        select.append(create('option', { text: t(LEVEL_TEXT[level]), attrs: { value: level } }));
      }
      select.value = 'bajo';
    }
    byId('ticket-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const impact = byId<HTMLSelectElement>('ticket-impact').value;
      const urgency = byId<HTMLSelectElement>('ticket-urgency').value;
      if (!isLevel(impact) || !isLevel(urgency)) return;
      controller.submitTicket({ category: category.value, impact, urgency });
    });
    this.#renderMatrix();
  }

  #t(key: NightTextKey): string {
    return this.#texts.texts[key];
  }

  select(tab: TabId): void {
    this.#active = tab;
    for (const [id, button] of this.#tabs) button.setAttribute('aria-selected', String(id === tab));
    for (const [id, panel] of this.#panels) panel.hidden = id !== tab;
    if (tab === 'backups') this.#controller.openBackupConsole();
    if (tab === 'plan') this.#controller.openPlan();
  }

  #renderMatrix(): void {
    const { matrix } = this.#controller.content.itsm;
    const table = byId('ticket-matrix');
    const head = create('tr');
    head.append(create('th', { text: '', attrs: { scope: 'col' } }));
    for (const urgency of LEVELS) {
      head.append(create('th', { text: this.#t(LEVEL_TEXT[urgency]), attrs: { scope: 'col' } }));
    }
    const rows = LEVELS.map((impact) => {
      const row = create('tr');
      row.append(create('th', { text: this.#t(LEVEL_TEXT[impact]), attrs: { scope: 'row' } }));
      for (const urgency of LEVELS)
        row.append(create('td', { text: String(matrix[impact][urgency]) }));
      return row;
    });
    table.replaceChildren(create('thead'), create('tbody'));
    table.querySelector('thead')?.append(head);
    table.querySelector('tbody')?.append(...rows);
  }

  render(state: GameViewState): void {
    this.#syncPlanTab();
    if (!state.night.monitorOpen) return;
    if (this.#active === 'plan') this.#renderPlan(state);
    if (this.#active === 'tasks') this.#renderTasks(state);
    if (this.#active === 'backups') this.#renderBackups(state);
    if (this.#active === 'access') this.#renderAccess(state);
    if (this.#active === 'ticket') this.#renderTickets(state);
  }

  /** La pestaña Plano solo aparece en los turnos que la usan (capítulo 0). */
  #syncPlanTab(): void {
    const content = this.#controller.content;
    if (content.shift.id === this.#planShift) return;
    this.#planShift = content.shift.id;
    this.#planKey = '';
    const used = content.shift.missions.some((mission) =>
      mission.steps.some((step) => step.check.fact.startsWith('map.')),
    );
    const tab = this.#tabs.get('plan');
    if (tab) tab.hidden = !used;
    if (!used && this.#active === 'plan') this.select('cameras');
    this.#tasksKey = '';
    const tasks = (content.shift.exercises ?? []).some((exercise) => exercise.place === 'desk');
    const tasksTab = this.#tabs.get('tasks');
    if (tasksTab) tasksTab.hidden = !tasks;
    if (!tasks && this.#active === 'tasks') this.select('cameras');
  }

  /** Ejercicios del escritorio: datos para leer y una decisión (capítulos 2 a 8). */
  #renderTasks(state: GameViewState): void {
    const { session } = state;
    const exercises = (this.#controller.content.shift.exercises ?? []).filter(
      (exercise) => exercise.place === 'desk',
    );
    const key = `${this.#controller.content.shift.id}|${state.seed}|${session.solved.join(',')}`;
    if (key === this.#tasksKey) return;
    this.#tasksKey = key;
    byId('panel-tasks').replaceChildren(
      ...exercises.map((exercise) =>
        renderExercise(exercise, state.seed, session.solved.includes(exercise.id), (option) =>
          this.#controller.answerExercise(exercise.id, option),
        ),
      ),
    );
  }

  #renderPlan(state: GameViewState): void {
    const plan = state.session.floorPlan;
    const key = JSON.stringify([plan.letters, plan.marked]);
    if (key === this.#planKey) return;
    this.#planKey = key;
    const { zones } = this.#controller.content.floorPlan;
    const letterOf = (zoneId: string): string => plan.letters[zoneId] ?? '';

    // Dibujo del edificio: cada zona en su lugar, marcada solo con su letra.
    const svgNs = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNs, 'svg');
    svg.setAttribute('viewBox', '0 0 100 64');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', this.#t('planLabel'));
    for (const zone of zones) {
      const rect = document.createElementNS(svgNs, 'rect');
      rect.setAttribute('x', String(zone.x));
      rect.setAttribute('y', String(zone.y));
      rect.setAttribute('width', String(zone.width));
      rect.setAttribute('height', String(zone.height));
      rect.setAttribute('class', zone.id in plan.marked ? 'plan-zone plan-zone-done' : 'plan-zone');
      const letter = document.createElementNS(svgNs, 'text');
      letter.setAttribute('x', String(zone.x + zone.width / 2));
      letter.setAttribute('y', String(zone.y + zone.height / 2 + 2));
      letter.setAttribute('class', 'plan-letter');
      letter.textContent = letterOf(zone.id);
      svg.append(rect, letter);
    }
    byId('plan-map').replaceChildren(svg);

    // Una lista por letra: qué zona es (las ya marcadas quedan fijas).
    const rows = [...zones]
      .sort((a, b) => letterOf(a.id).localeCompare(letterOf(b.id)))
      .map((zone) => {
        const letter = letterOf(zone.id);
        const done = plan.marked[letter];
        const item = create('li');
        const label = create('label', { className: 'plan-row' });
        const select = create('select', {
          attrs: { 'aria-label': fillTemplate(this.#t('planLetter'), { letter }) },
        });
        select.append(create('option', { text: this.#t('planChoose'), attrs: { value: '' } }));
        for (const option of zones) {
          select.append(create('option', { text: option.label, attrs: { value: option.id } }));
        }
        select.value = done ?? '';
        select.disabled = done !== undefined;
        select.addEventListener('change', () => {
          if (select.value) this.#controller.markPlanZone(letter, select.value);
          if (!this.#controller.store.state.session.floorPlan.marked[letter]) select.value = '';
        });
        label.append(create('span', { className: 'plan-row-letter', text: letter }), select);
        item.append(label);
        return item;
      });
    byId('plan-list').replaceChildren(...rows);
    byId('plan-progress').textContent = fillTemplate(this.#t('planProgress'), {
      count: Object.keys(plan.marked).length,
      total: zones.length,
    });
  }

  #renderBackups(state: GameViewState): void {
    const view = backupView(state.session, this.#controller.content);
    const key = JSON.stringify(view);
    if (key === this.#backupKey) return;
    this.#backupKey = key;
    const t = this.#texts.texts;
    const rule = byId('backup-rule');
    rule.textContent = `${fillTemplate(t.backupRule, {
      copies: view.rule.copies,
      media: view.rule.media,
      offsite: view.rule.offsite,
    })} · ${view.rule.met ? t.backupMet : t.backupNotMet}`;
    rule.dataset['met'] = String(view.rule.met);
    byId('backup-jobs').replaceChildren(
      ...view.jobs.map((job) => {
        const item = create('li', { attrs: { 'data-status': job.status } });
        const status =
          job.status === 'ok'
            ? t.jobOk
            : job.status === 'running'
              ? fillTemplate(t.jobRunning, { time: formatDuration(job.minutesLeft ?? 0) })
              : fillTemplate(t.jobFailed, { reason: job.failure ?? '' });
        item.append(
          create('span', { className: 'console-main', text: job.label }),
          create('span', {
            className: 'console-detail',
            text: `${job.media} · ${job.offsite ? t.offsiteYes : t.offsiteNo} · ${status}`,
          }),
        );
        if (job.status === 'failed') {
          const rerun = create('button', { text: t.jobRerun, attrs: { type: 'button' } });
          rerun.addEventListener('click', () => this.#controller.rerunBackup(job.id));
          item.append(rerun);
        }
        return item;
      }),
    );
  }

  #renderAccess(state: GameViewState): void {
    const entries = accessLogView(state.session, this.#controller.content);
    const reviewed = state.session.itsm.accessLogReviewed;
    const key = `${entries.length}:${reviewed}`;
    if (key === this.#accessKey) return;
    this.#accessKey = key;
    const t = this.#texts.texts;
    const list = byId('access-list');
    if (entries.length === 0) {
      list.replaceChildren(create('li', { text: t.accessEmpty }));
      return;
    }
    list.replaceChildren(
      ...entries.map((entry) => {
        const item = create('li', { attrs: { 'data-suspicious': String(entry.suspicious) } });
        item.append(
          create('span', {
            className: 'console-main',
            text: `${entry.time} · ${entry.zone} · tarjeta ${entry.badge}`,
          }),
          create('span', {
            className: 'console-detail',
            text: `${entry.holder} · ${entry.workOrder ?? t.accessNoOrder}`,
          }),
        );
        if (entry.suspicious) {
          if (reviewed) {
            item.append(create('span', { className: 'console-detail', text: t.accessReviewed }));
          } else {
            const review = create('button', { text: t.accessReview, attrs: { type: 'button' } });
            review.addEventListener('click', () => this.#controller.reviewAccessLog());
            item.append(review);
          }
        }
        return item;
      }),
    );
  }

  #renderTickets(state: GameViewState): void {
    const { tickets } = state.session.itsm;
    const key = String(tickets.length);
    if (key === this.#ticketKey) return;
    this.#ticketKey = key;
    byId('ticket-list').replaceChildren(
      ...tickets.map((ticket, index) =>
        create('li', {
          text: fillTemplate(this.#t('ticketFiled'), {
            number: `INC-${String(index + 1).padStart(4, '0')}`,
            priority: String(ticket.priority),
          }),
        }),
      ),
    );
  }
}
