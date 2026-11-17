/** Clases térmicas de equipos de TI según ASHRAE TC 9.9 (F27). */
export type ThermalClassId = 'A1' | 'A2' | 'A3' | 'A4' | 'H1';

export interface RangeC {
  readonly min: number;
  readonly max: number;
}

export type TileKind = 'solid' | 'perforated';

/**
 * Un nivel del rack (un bloque de unidades).
 * - `server`: equipo registrado en el inventario.
 * - `hidden`: equipo no registrado, oculto detrás de lo que parece un panel ciego.
 * - `empty`: hueco, con o sin panel ciego.
 */
export type Slot =
  | { readonly kind: 'server'; readonly id: string; readonly powerKw: number }
  | { readonly kind: 'hidden'; readonly id: string; readonly powerKw: number }
  | { readonly kind: 'empty'; readonly blanked: boolean };

export interface Rack {
  readonly id: string;
  /** El índice 0 es el nivel inferior. */
  readonly slots: readonly Slot[];
}

export interface Row {
  readonly racks: readonly Rack[];
  /** Una baldosa del piso técnico frente a cada rack, en el mismo orden. */
  readonly tiles: readonly TileKind[];
}
