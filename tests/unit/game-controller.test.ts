import { describe, expect, it, vi } from 'vitest';
import { colorForTemperature, fillTemplate, formatNumber } from '../../src/app/format';
import { GameController, THERMAL_MECHANIC, type SoundName } from '../../src/app/game-controller';
import { loadGameData } from '../../src/data/load';
import { findTileSolution } from '../../src/sim/scenario';

const data = loadGameData();

function setup(seed = 4242) {
  const sounds: SoundName[] = [];
  const controller = new GameController(data, seed, { play: (name) => sounds.push(name) });
  return { controller, sounds };
}

/** Resuelve la fila con las mismas funciones puras de la simulación. */
function solve(controller: GameController): void {
  const { row, range } = controller.store.state;
  const solution = findTileSolution(row, data.mission.row, range);
  expect(solution).not.toBeNull();
  const wanted = new Set(solution);
  row.tiles.forEach((tile, index) => {
    if (tile === 'perforated' && !wanted.has(index)) controller.toggleTile(index);
  });
  row.tiles.forEach((tile, index) => {
    if (tile === 'solid' && wanted.has(index)) controller.toggleTile(index);
  });
  row.racks.forEach((_, index) => controller.blankAll(index));
}

describe('controlador del juego', () => {
  it('arranca con la mecánica bloqueada y el objetivo calculado por simulación', () => {
    const { controller } = setup();
    const state = controller.store.state;
    expect(state.seedCode).toMatch(/^C1-[0-9A-Z]{4}$/);
    expect(state.mechanicEnabled).toBe(false);
    expect(state.range).toEqual({ min: 18, max: 26.5 });
    expect(state.objective.outOfRange).toBeGreaterThanOrEqual(2);
  });

  it('bloquea las acciones hasta que el guion activa la mecánica', () => {
    const { controller } = setup();
    controller.toggleTile(0);
    expect(controller.store.state.message?.key).toBe('messageLocked');
    controller.enableMechanic('otra_mecanica');
    expect(controller.store.state.mechanicEnabled).toBe(false);
    controller.enableMechanic(THERMAL_MECHANIC);
    expect(controller.store.state).toMatchObject({ mechanicEnabled: true, cameraOn: true });
  });

  it('avisa cuando no quedan baldosas perforadas', () => {
    const { controller, sounds } = setup();
    controller.enableMechanic(THERMAL_MECHANIC);
    const solid = controller.store.state.row.tiles.findIndex((tile) => tile === 'solid');
    controller.toggleTile(solid);
    expect(controller.store.state.message?.key).toBe('messageNoTiles');
    expect(sounds).toContain('error');
  });

  it('el panel del equipo oculto no se puede retirar', () => {
    const { controller } = setup();
    controller.enableMechanic(THERMAL_MECHANIC);
    const c7 = controller.store.state.row.racks.findIndex((rack) => rack.id === 'C7');
    controller.slotTapped(c7, 5);
    expect(controller.store.state.message?.key).toBe('messageFixedPanel');
    expect(controller.store.state.selectedRack).toBe(c7);
  });

  it('completa la misión una sola vez cuando el estado simulado cumple el objetivo', () => {
    const { controller, sounds } = setup();
    const completed = vi.fn();
    controller.onCompleted(completed);
    controller.enableMechanic(THERMAL_MECHANIC);
    solve(controller);
    expect(controller.store.state.objective.met).toBe(true);
    expect(controller.store.state.completed).toBe(true);
    controller.blankAll(0);
    expect(completed).toHaveBeenCalledTimes(1);
    expect(sounds.filter((name) => name === 'success')).toHaveLength(1);
  });

  it('una nueva semilla genera otro escenario y conserva la mecánica activa', () => {
    const { controller } = setup();
    controller.enableMechanic(THERMAL_MECHANIC);
    controller.newScenario(99);
    expect(controller.store.state).toMatchObject({
      seed: 99,
      mechanicEnabled: true,
      completed: false,
    });
  });

  it('las pistas avanzan hasta el nivel 3', () => {
    const { controller } = setup();
    for (let i = 0; i < 5; i++) controller.nextHint();
    expect(controller.store.state.hintLevel).toBe(3);
  });
});

describe('formato para la interfaz', () => {
  it('usa coma decimal', () => {
    expect(formatNumber(26.5)).toBe('26,5');
    expect(fillTemplate('Entre {min} y {max} °C', { min: 18, max: 26.5 })).toBe(
      'Entre 18 y 26,5 °C',
    );
    expect(fillTemplate('{falta}', {})).toBe('{falta}');
  });

  it('interpola colores en los extremos y al medio de la escala', () => {
    const stops = ['#000000', '#ffffff'];
    expect(colorForTemperature(10, { min: 16, max: 34 }, stops)).toBe(0x000000);
    expect(colorForTemperature(40, { min: 16, max: 34 }, stops)).toBe(0xffffff);
    expect(colorForTemperature(25, { min: 16, max: 34 }, stops)).toBe(0x808080);
  });
});
