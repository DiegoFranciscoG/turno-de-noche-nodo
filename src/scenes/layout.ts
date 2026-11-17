/** Medidas de la escena en el sistema de coordenadas interno (se escala con FIT). */
export const LAYOUT = {
  width: 1280,
  height: 720,
  rackWidth: 150,
  rackGap: 64,
  rackTop: 96,
  framePadding: 10,
  slotHeight: 50,
  slotGap: 4,
  floorY: 540,
  tileTop: 552,
  tileHeight: 54,
} as const;

/** Colores de la sala de noche (presentación; no son reglas del dominio). */
export const PALETTE = {
  wallTop: 0x070b18,
  wallBottom: 0x111a33,
  floor: 0x0c1222,
  frame: 0x1a2133,
  frameStroke: 0x2e3a52,
  server: 0x232c40,
  serverGrill: 0x31405c,
  hole: 0x020306,
  panel: 0x394158,
  screw: 0x8792ab,
  ledOk: 0x3ddc97,
  ledAlert: 0xff4d6d,
  label: '#9fb3d9',
  selection: 0xffd166,
  tileSolid: 0x242c3d,
  tilePerforated: 0x34557a,
  tileDot: 0x9cc7f0,
  heatText: '#0b0f1a',
  heatTextLight: '#ffffff',
} as const;

export function rackLeft(index: number, count: number): number {
  const total = count * LAYOUT.rackWidth + (count - 1) * LAYOUT.rackGap;
  return (LAYOUT.width - total) / 2 + index * (LAYOUT.rackWidth + LAYOUT.rackGap);
}

/** Rectángulo de un nivel del rack (el nivel 0 está abajo). */
export function slotRect(
  rackIndex: number,
  rackCount: number,
  level: number,
  levels: number,
): { x: number; y: number; width: number; height: number } {
  const x = rackLeft(rackIndex, rackCount) + LAYOUT.framePadding;
  const y = LAYOUT.rackTop + LAYOUT.framePadding + (levels - 1 - level) * LAYOUT.slotHeight;
  return {
    x,
    y,
    width: LAYOUT.rackWidth - 2 * LAYOUT.framePadding,
    height: LAYOUT.slotHeight - LAYOUT.slotGap,
  };
}

export function rackFrameHeight(levels: number): number {
  return levels * LAYOUT.slotHeight + 2 * LAYOUT.framePadding;
}
