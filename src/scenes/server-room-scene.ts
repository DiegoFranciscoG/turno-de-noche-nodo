import Phaser from 'phaser';
import { colorForTemperature, formatNumber } from '../app/format';
import type { GameController, GameState } from '../app/game-controller';
import { surfaceTemperatureC } from '../sim/thermal';
import type { Slot } from '../sim/types';
import { LAYOUT, PALETTE, rackFrameHeight, rackLeft, slotRect } from './layout';

export interface SceneOptions {
  readonly reduceMotion: boolean;
}

interface SlotView {
  readonly face: Phaser.GameObjects.Image;
  readonly heat: Phaser.GameObjects.Rectangle;
  readonly label: Phaser.GameObjects.Text;
}

const MONO = '"JetBrains Mono", monospace';

/** Texturas generadas una sola vez: dibujarlas en cada cuadro costaba FPS en celulares. */
const TEXTURE = {
  room: 'tdn-room',
  server: 'tdn-face-server',
  panel: 'tdn-face-panel',
  hole: 'tdn-face-hole',
  tileSolid: 'tdn-tile-solid',
  tilePerforated: 'tdn-tile-perforated',
} as const;

const SLOT_W = LAYOUT.rackWidth - 2 * LAYOUT.framePadding;
const SLOT_H = LAYOUT.slotHeight - LAYOUT.slotGap;

/**
 * Sala de cómputo de noche: la fila C con sus racks, el piso técnico y la cámara térmica.
 * Es una capa delgada: dibuja el estado y traduce toques en acciones del controlador.
 * Capas: base (racks y piso) → detalle (LED) → calor (cámara) → selección.
 */
export class ServerRoomScene extends Phaser.Scene {
  readonly #controller: GameController;
  readonly #options: SceneOptions;
  #baseLayer!: Phaser.GameObjects.Container;
  #detailLayer!: Phaser.GameObjects.Container;
  #heatLayer!: Phaser.GameObjects.Container;
  #selection!: Phaser.GameObjects.Rectangle;
  #slots: SlotView[][] = [];
  #tiles: Phaser.GameObjects.Image[] = [];
  #builtSeed: number | null = null;
  #unsubscribe: (() => void) | null = null;

  constructor(controller: GameController, options: SceneOptions) {
    super('server-room');
    this.#controller = controller;
    this.#options = options;
  }

  create(): void {
    this.#createTextures();
    this.add.image(0, 0, TEXTURE.room).setOrigin(0);
    this.#baseLayer = this.add.container(0, 0);
    this.#detailLayer = this.add.container(0, 0);
    this.#heatLayer = this.add.container(0, 0);
    this.#selection = this.add.rectangle(0, 0, 1, 1).setOrigin(0).setFillStyle(0x000000, 0);
    this.#unsubscribe = this.#controller.store.subscribe((state) => this.#render(state));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.#unsubscribe?.());
    this.#render(this.#controller.store.state);
  }

  #createTextures(): void {
    if (this.textures.exists(TEXTURE.room)) return;
    const g = this.make.graphics({}, false);

    // Pared en bandas de color (funciona igual en WebGL y Canvas), luces y piso técnico.
    const bands = 24;
    const top = Phaser.Display.Color.ValueToColor(PALETTE.wallTop);
    const bottom = Phaser.Display.Color.ValueToColor(PALETTE.wallBottom);
    for (let i = 0; i < bands; i++) {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(top, bottom, bands - 1, i);
      g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
      g.fillRect(0, (LAYOUT.floorY / bands) * i, LAYOUT.width, LAYOUT.floorY / bands + 1);
    }
    g.fillStyle(0x9fb3d9, 0.08);
    for (let x = 160; x < LAYOUT.width; x += 320) g.fillRect(x, 24, 160, 6);
    g.fillStyle(PALETTE.floor, 1);
    g.fillRect(0, LAYOUT.floorY, LAYOUT.width, LAYOUT.height - LAYOUT.floorY);
    g.lineStyle(1, 0x1d2740, 1);
    for (let x = 0; x <= LAYOUT.width; x += 64) g.lineBetween(x, LAYOUT.floorY, x, LAYOUT.height);
    g.generateTexture(TEXTURE.room, LAYOUT.width, LAYOUT.height);

    // Frente de un servidor: rejilla de ventilación.
    g.clear();
    g.fillStyle(PALETTE.server, 1).fillRect(0, 0, SLOT_W, SLOT_H);
    g.lineStyle(2, PALETTE.serverGrill, 1);
    for (let x = 10; x < SLOT_W - 28; x += 8) g.lineBetween(x, 10, x, SLOT_H - 10);
    g.generateTexture(TEXTURE.server, SLOT_W, SLOT_H);

    // Panel ciego con dos tornillos (el equipo oculto usa la misma textura).
    g.clear();
    g.fillStyle(PALETTE.panel, 1).fillRect(0, 0, SLOT_W, SLOT_H);
    g.fillStyle(PALETTE.screw, 1);
    g.fillCircle(8, SLOT_H / 2, 3).fillCircle(SLOT_W - 8, SLOT_H / 2, 3);
    g.generateTexture(TEXTURE.panel, SLOT_W, SLOT_H);

    g.clear();
    g.fillStyle(PALETTE.hole, 1).fillRect(0, 0, SLOT_W, SLOT_H);
    g.generateTexture(TEXTURE.hole, SLOT_W, SLOT_H);

    // Baldosas del piso técnico: sólida y perforada.
    const tileW = LAYOUT.rackWidth;
    const tileH = LAYOUT.tileHeight;
    for (const perforated of [false, true]) {
      g.clear();
      g.fillStyle(perforated ? PALETTE.tilePerforated : PALETTE.tileSolid, 1);
      g.fillRect(0, 0, tileW, tileH);
      g.lineStyle(2, PALETTE.frameStroke, 1).strokeRect(1, 1, tileW - 2, tileH - 2);
      if (perforated) {
        g.fillStyle(PALETTE.tileDot, 0.75);
        for (let y = 10; y < tileH - 6; y += 12) {
          for (let x = 12; x < tileW - 8; x += 14) g.fillCircle(x, y, 2.5);
        }
      }
      g.generateTexture(perforated ? TEXTURE.tilePerforated : TEXTURE.tileSolid, tileW, tileH);
    }
    g.destroy();
  }

  /** Reconstruye los objetos cuando cambia la semilla; en otro caso solo se actualizan. */
  #build(state: GameState): void {
    for (const layer of [this.#baseLayer, this.#detailLayer, this.#heatLayer]) {
      layer.removeAll(true);
    }
    this.tweens.killAll();
    this.#slots = [];
    this.#tiles = [];
    const count = state.row.racks.length;
    const levels = state.row.racks[0]?.slots.length ?? 0;

    state.row.racks.forEach((rack, r) => {
      const left = rackLeft(r, count);
      const frame = this.add
        .rectangle(left, LAYOUT.rackTop, LAYOUT.rackWidth, rackFrameHeight(levels), PALETTE.frame)
        .setOrigin(0)
        .setStrokeStyle(2, PALETTE.frameStroke)
        .setInteractive({ useHandCursor: true });
      frame.on('pointerup', () => this.#controller.selectRack(r));
      const label = this.add
        .text(left + LAYOUT.rackWidth / 2, LAYOUT.rackTop - 30, rack.id, {
          fontFamily: MONO,
          fontSize: '26px',
          color: PALETTE.label,
        })
        .setOrigin(0.5)
        .setResolution(2)
        .setInteractive({ useHandCursor: true });
      label.on('pointerup', () => this.#controller.selectRack(r));
      this.#baseLayer.add([frame, label]);

      const views: SlotView[] = [];
      rack.slots.forEach((_, level) => {
        const box = slotRect(r, count, level, levels);
        const face = this.add
          .image(box.x, box.y, TEXTURE.hole)
          .setOrigin(0)
          .setInteractive({ useHandCursor: true });
        face.on('pointerup', () => this.#controller.slotTapped(r, level));
        const heat = this.add
          .rectangle(box.x, box.y, box.width, box.height, 0x000000, 0.9)
          .setOrigin(0);
        const text = this.add
          .text(box.x + box.width / 2, box.y + box.height / 2, '', {
            fontFamily: MONO,
            fontSize: '26px',
            color: PALETTE.heatText,
          })
          .setOrigin(0.5)
          .setResolution(2);
        this.#baseLayer.add(face);
        this.#heatLayer.add([heat, text]);
        views.push({ face, heat, label: text });
      });
      this.#slots.push(views);

      const tile = this.add
        .image(left, LAYOUT.tileTop, TEXTURE.tileSolid)
        .setOrigin(0)
        .setInteractive({ useHandCursor: true });
      tile.on('pointerup', () => this.#controller.toggleTile(r));
      this.#tiles.push(tile);
      this.#baseLayer.add(tile);
    });

    this.#addLeds(state);
    this.#selection
      .setSize(LAYOUT.rackWidth + 8, rackFrameHeight(levels) + 8)
      .setStrokeStyle(3, PALETTE.selection);
    this.children.bringToTop(this.#selection);
    this.#builtSeed = state.seed;
  }

  /** LED de estado con parpadeo lento (sin destellos rápidos; se detiene con "reducir movimiento"). */
  #addLeds(state: GameState): void {
    const count = state.row.racks.length;
    const levels = state.row.racks[0]?.slots.length ?? 0;
    state.row.racks.forEach((rack, r) => {
      rack.slots.forEach((slot, level) => {
        if (slot.kind !== 'server') return;
        const box = slotRect(r, count, level, levels);
        const led = this.add.rectangle(box.x + box.width - 14, box.y + 10, 6, 6, PALETTE.ledOk);
        this.#detailLayer.add(led);
        this.#blink(led, 1800 + ((r * 7 + level * 13) % 9) * 150);
      });
      if (rack.slots.some((slot) => slot.kind === 'hidden')) {
        const alert = this.add.rectangle(
          rackLeft(r, count) + LAYOUT.rackWidth - 12,
          LAYOUT.rackTop + 6,
          7,
          7,
          PALETTE.ledAlert,
        );
        this.#detailLayer.add(alert);
        this.#blink(alert, 1200);
      }
    });
  }

  #blink(target: Phaser.GameObjects.Rectangle, duration: number): void {
    if (this.#options.reduceMotion) return;
    this.tweens.add({
      targets: target,
      alpha: { from: 1, to: 0.35 },
      duration,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  #render(state: GameState): void {
    if (this.#builtSeed !== state.seed) this.#build(state);
    const { thermal } = this.#controller.data.mission.row;
    const palette = this.#controller.data.palette;
    const outline = Number.parseInt(palette.outOfRangeOutline.slice(1), 16);
    const count = state.row.racks.length;

    // Con la cámara encendida los LED no se ven: se pausan para no gastar CPU.
    this.#detailLayer.setVisible(!state.cameraOn);
    this.#heatLayer.setVisible(state.cameraOn);
    if (state.cameraOn) this.tweens.pauseAll();
    else this.tweens.resumeAll();

    state.row.racks.forEach((rack, r) => {
      rack.slots.forEach((slot, level) => {
        const view = this.#slots[r]?.[level];
        if (!view) return;
        view.face.setTexture(this.#faceTexture(slot));
        if (!state.cameraOn) return;
        const surface = surfaceTemperatureC(state.row, r, level, thermal);
        view.heat.setFillStyle(colorForTemperature(surface, palette.scaleC, palette.stops), 0.9);
        const reading = state.objective.readings.find(
          (item) => item.rackIndex === r && item.level === level,
        );
        const out = reading ? !reading.inRange : false;
        view.heat.setStrokeStyle(out ? 5 : 0, outline);
        view.label.setVisible(Boolean(reading));
        if (reading) {
          view.label
            .setText(`${out ? '!' : ''}${formatNumber(reading.temperatureC)}°`)
            .setColor(surface < 24 ? PALETTE.heatTextLight : PALETTE.heatText);
        }
      });
      this.#tiles[r]?.setTexture(
        state.row.tiles[r] === 'perforated' ? TEXTURE.tilePerforated : TEXTURE.tileSolid,
      );
    });

    this.#selection.setPosition(rackLeft(state.selectedRack, count) - 4, LAYOUT.rackTop - 4);
  }

  #faceTexture(slot: Slot): string {
    if (slot.kind === 'server') return TEXTURE.server;
    if (slot.kind === 'hidden') return TEXTURE.panel;
    return slot.blanked ? TEXTURE.panel : TEXTURE.hole;
  }
}
