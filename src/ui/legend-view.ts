import { formatNumber } from '../app/format';
import type { GameController, GameState } from '../app/game-controller';
import { byId, type Translate } from './dom';

/** Escala de colores de la cámara térmica con la franja del rango objetivo. */
export class LegendView {
  readonly #legend = byId('legend');
  readonly #band = byId('legend-band');

  constructor(t: Translate, controller: GameController) {
    const { palette } = controller.data;
    const { range } = controller.store.state;
    byId('legend-title').textContent = t('legendTitle');
    byId('legend-min').textContent = formatNumber(palette.scaleC.min);
    byId('legend-max').textContent = formatNumber(palette.scaleC.max);
    byId('legend-target').textContent = t('legendTarget', {
      min: formatNumber(range.min),
      max: formatNumber(range.max),
    });
    // Estilos asignados por CSSOM: permitidos por la CSP sin 'unsafe-inline'.
    byId('legend-bar').style.backgroundImage =
      `linear-gradient(to right, ${palette.stops.join(', ')})`;
    const span = palette.scaleC.max - palette.scaleC.min;
    this.#band.style.left = `${((range.min - palette.scaleC.min) / span) * 100}%`;
    this.#band.style.width = `${((range.max - range.min) / span) * 100}%`;
    controller.store.subscribe((state) => this.render(state));
    this.render(controller.store.state);
  }

  render(state: GameState): void {
    this.#legend.hidden = !state.cameraOn;
  }
}
