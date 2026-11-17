import { describe, expect, it } from 'vitest';
import { colorForTemperature, fillTemplate, formatNumber } from '../../src/app/format';

describe('formato para la interfaz', () => {
  it('usa coma decimal, como se escribe en Ecuador', () => {
    expect(formatNumber(26.5)).toBe('26,5');
    expect(formatNumber(0.35, 2)).toBe('0,35');
  });

  it('rellena plantillas y deja intactas las marcas sin valor', () => {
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
