import type { Rack, Row, Slot, TileKind } from './types';

export function countPerforated(row: Row): number {
  return row.tiles.filter((tile) => tile === 'perforated').length;
}

export function openHoles(rack: Rack): number {
  return rack.slots.filter((slot) => slot.kind === 'empty' && !slot.blanked).length;
}

export type TileToggleResult =
  | { readonly changed: true; readonly row: Row }
  | { readonly changed: false; readonly row: Row; readonly reason: 'no-tiles-left' };

/** Pone o quita la baldosa perforada frente a un rack, sin superar las disponibles. */
export function toggleTile(row: Row, rackIndex: number, maxPerforated: number): TileToggleResult {
  const current = row.tiles[rackIndex];
  if (current === undefined) throw new RangeError(`No existe la baldosa ${rackIndex}`);
  if (current === 'solid' && countPerforated(row) >= maxPerforated) {
    return { changed: false, row, reason: 'no-tiles-left' };
  }
  const next: TileKind = current === 'solid' ? 'perforated' : 'solid';
  const tiles = row.tiles.map((tile, index) => (index === rackIndex ? next : tile));
  return { changed: true, row: { ...row, tiles } };
}

/** Coloca las baldosas perforadas exactamente en las posiciones indicadas. */
export function setTiles(row: Row, perforated: readonly number[]): Row {
  const chosen = new Set(perforated);
  return {
    ...row,
    tiles: row.tiles.map((_, index): TileKind => (chosen.has(index) ? 'perforated' : 'solid')),
  };
}

export type BlankToggleResult =
  | { readonly changed: true; readonly row: Row }
  | { readonly changed: false; readonly row: Row; readonly reason: 'occupied' | 'fixed-panel' };

function replaceSlot(row: Row, rackIndex: number, level: number, slot: Slot): Row {
  return {
    ...row,
    racks: row.racks.map((rack, index) =>
      index === rackIndex
        ? { ...rack, slots: rack.slots.map((current, l) => (l === level ? slot : current)) }
        : rack,
    ),
  };
}

/**
 * Pone o quita un panel ciego en un hueco. Un equipo oculto parece un panel ciego,
 * pero no se puede retirar: está atornillado por dentro (pista del misterio).
 */
export function toggleBlank(row: Row, rackIndex: number, level: number): BlankToggleResult {
  const slot = row.racks[rackIndex]?.slots[level];
  if (!slot) throw new RangeError(`No existe el nivel ${level} del rack ${rackIndex}`);
  if (slot.kind === 'hidden') return { changed: false, row, reason: 'fixed-panel' };
  if (slot.kind === 'server') return { changed: false, row, reason: 'occupied' };
  return {
    changed: true,
    row: replaceSlot(row, rackIndex, level, { kind: 'empty', blanked: !slot.blanked }),
  };
}

/** Instala paneles ciegos en todos los huecos del rack indicado (o de toda la fila). */
export function blankAllHoles(row: Row, rackIndex?: number): Row {
  return {
    ...row,
    racks: row.racks.map((rack, index) =>
      rackIndex === undefined || index === rackIndex
        ? {
            ...rack,
            slots: rack.slots.map((slot): Slot =>
              slot.kind === 'empty' ? { kind: 'empty', blanked: true } : slot,
            ),
          }
        : rack,
    ),
  };
}
