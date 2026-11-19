import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  campaignOptions,
  chosenOption,
  doneKnot,
  missionKnot,
  stepKnot,
} from '../../src/app/campaign';
import { buildContent } from '../../src/app/content';
import type { GameContent } from '../../src/app/session';
import { SessionController } from '../../src/app/session-controller';
import { InkRunner } from '../../src/story/ink-runner';
import { compileInk } from '../../vite-plugins/ink';
import { readJson } from './fixtures';

const practice = buildContent({
  shift: readJson('data/shifts/shift-01.json'),
  difficulties: readJson('data/shifts/difficulties.json'),
  night: readJson('data/missions/night-01.json'),
  facility: readJson('data/facility/nodo-tomebamba.json'),
  ashrae: readJson('data/standards/ashrae-tc99-2021.json'),
  rowMission: readJson('data/missions/ch01-row-c.json'),
});

const chapters = [
  { number: 1, id: 'chapter-1', title: 'Calor en la fila C' },
  { number: 0, id: 'chapter-0', title: 'Primer turno' },
  { number: 2, id: 'chapter-2', title: 'El corte' },
];
const LABEL = 'Capítulo {number} · {title}';

describe('turnos del menú', () => {
  const options = campaignOptions(
    chapters,
    new Set(['chapter-0', 'chapter-1']),
    { id: 'shift-01', title: 'Turno de práctica · El corte' },
    LABEL,
  );

  it('los capítulos van en orden y el turno de práctica va al final', () => {
    expect(options.map((option) => option.id)).toEqual([
      'chapter-0',
      'chapter-1',
      'chapter-2',
      'shift-01',
    ]);
    expect(options[0]?.label).toBe('Capítulo 0 · Primer turno');
    expect(options.map((option) => option.playable)).toEqual([true, true, false, true]);
  });

  it('se juega el turno pedido; si todavía no se puede, el primero disponible', () => {
    expect(chosenOption(options, 'chapter-1').id).toBe('chapter-1');
    expect(chosenOption(options, 'chapter-2').id).toBe('chapter-0');
    expect(chosenOption(options, 'otro').id).toBe('chapter-0');
    expect(() => chosenOption([], 'chapter-0')).toThrow(RangeError);
  });

  it('los nudos se nombran con el id de la misión y del paso', () => {
    expect(missionKnot('zones-map')).toBe('zones_map');
    expect(stepKnot('tour', 'electrical-room')).toBe('tour_electrical_room');
    expect(doneKnot('tiles-panels')).toBe('tiles_panels_done');
  });
});

describe('guion de cada turno', () => {
  const url = new URL('../../story/shift-01.ink', import.meta.url);
  const json = compileInk(readFileSync(url, 'utf8'), fileURLToPath(url)).json;

  it('sabe qué nudos existen: los de paso y cierre son opcionales', () => {
    const runner = new InkRunner(json);
    expect(runner.hasKnot('handover')).toBe(true);
    expect(runner.hasKnot('handover_listen')).toBe(false);
  });

  it('escribe solo las variables que el guion declara', () => {
    const runner = new InkRunner(json);
    runner.setVariables({ limite_max: '25,0', no_declarada: 'x' });
    runner.continueToChoice();
    runner.choose(0);
    const text = runner
      .continueToChoice()
      .map((line) => line.text)
      .join(' ');
    expect(text).toContain('25,0 °C');
    expect(runner.errors).toEqual([]);
  });
});

describe('cambio de turno', () => {
  const settings = {
    scares: false,
    reduceMotion: true,
    sound: false,
    voice: false,
    difficulty: 'operador',
    shift: 'shift-01',
  } as const;

  it('cargar otro turno cambia la hoja de turno y deja la partida lista para empezar', () => {
    const shorter: GameContent = {
      ...practice,
      shift: { ...practice.shift, id: 'chapter-0', missions: practice.shift.missions.slice(0, 2) },
    };
    const controller = new SessionController(practice, 7, 'N1-0007', settings);
    controller.start();
    controller.tick(1);
    controller.load(shorter);
    const state = controller.store.state;
    expect(controller.content).toBe(shorter);
    expect(state.phase).toBe('intro');
    expect(state.session.shift.minute).toBe(0);
    expect(state.session.shift.missions.map((mission) => mission.id)).toEqual([
      'handover',
      'cooling-round',
    ]);
    controller.start();
    controller.tick(0.2);
    expect(controller.store.state.session.shift.minute).toBeGreaterThan(0);
  });
});
