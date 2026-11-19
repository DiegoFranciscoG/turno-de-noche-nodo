import * as THREE from 'three';
import { colorForTemperature } from '../app/format';
import type { CircuitView, ThermalView } from '../app/hud-model';
import type { DoorSide } from '../sim/night';
import type { AtsMode, PowerSource } from '../sim/power';
import { signTexture } from './textures';

/** Lo que se puede tocar en la escena 3D (la misma acción que su botón accesible). */
export type StationAction =
  | { readonly kind: 'tile'; readonly rack: number }
  | { readonly kind: 'slot'; readonly rack: number; readonly level: number }
  | { readonly kind: 'circuit'; readonly id: string }
  | { readonly kind: 'ats'; readonly mode: AtsMode }
  | { readonly kind: 'sit' }
  | { readonly kind: 'door'; readonly side: DoorSide }
  | { readonly kind: 'measure' }
  | { readonly kind: 'cable' }
  | { readonly kind: 'logbook' };

export interface Stations {
  readonly pickables: readonly THREE.Object3D[];
  syncThermal(view: ThermalView): void;
  syncElectrical(circuits: readonly CircuitView[], ats: AtsMode, source: PowerSource): void;
  /** Cable de red del servidor de respaldo (rack D3): suelto o conectado. */
  syncCable(connected: boolean): void;
  /** Libro de ingreso de la garita: en blanco o con la firma del operador. */
  syncLogbook(signed: boolean): void;
}

/** Frente de la fila C (mira al pasillo frío) y primer rack del escenario: C5 es el quinto. */
const ROW_C_FRONT_X = -1.034;
const FIRST_RACK_POSITION = 4;
const RACK_SPACING = 0.6;
const FIRST_RACK_Z = -4.5;
const LEVEL_HEIGHT = 0.225;
const THERMAL_STOPS = ['#2c7bb6', '#abd9e9', '#ffffbf', '#fdae61', '#d7191c'];
const COLORS = {
  server: 0x1d2433,
  blank: 0x4a505c,
  open: 0x030304,
  tileSolid: 0x22272f,
  tilePerforated: 0x7fa9d6,
  on: 0x3ddc97,
  off: 0x59606c,
  critical: 0xff5a6e,
  atsActive: 0xffd166,
  atsIdle: 0x3a3f4a,
  lampOff: 0x1a1d24,
};
const SHORT_LABELS: Readonly<Record<string, string>> = {
  'racks-c-d': 'RACKS',
  cooling: 'CLIMA',
  'noc-base': 'NOC',
  'office-lights': 'LUCES',
  'comfort-ac': 'AIRE',
  outlets: 'TOMAS',
};
const ATS_MODES: readonly AtsMode[] = ['auto', 'manual', 'off'];
const ATS_LABELS: Record<AtsMode, string> = { auto: 'AUTO', manual: 'MAN', off: 'OFF' };

function place(object: THREE.Object3D, x: number, y: number, z: number, rotationY = 0): void {
  object.position.set(x, y, z);
  object.rotation.y = rotationY;
  object.updateMatrix();
  object.matrixAutoUpdate = false;
}

function label(
  scene: THREE.Scene,
  text: string,
  x: number,
  y: number,
  z: number,
  width: number,
  rotationY = 0,
): void {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width / 4),
    new THREE.MeshBasicMaterial({ map: signTexture(text, '#e8edf7', '#10141c') }),
  );
  place(mesh, x, y, z, rotationY);
  scene.add(mesh);
}

function rackZ(rack: number): number {
  return FIRST_RACK_Z - (FIRST_RACK_POSITION + rack) * RACK_SPACING;
}

/** Arma los objetos tocables del pasillo frío y de la sala eléctrica. */
export function buildStations(
  scene: THREE.Scene,
  racks: number,
  levels: number,
  circuitIds: readonly string[],
): Stations {
  const pickables: THREE.Object3D[] = [];
  const slots: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[][] = [];
  const tiles: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  const slotGeometry = new THREE.PlaneGeometry(0.5, 0.2);
  const tileGeometry = new THREE.PlaneGeometry(0.55, 0.55);

  for (let rack = 0; rack < racks; rack++) {
    const column: (typeof slots)[number] = [];
    for (let level = 0; level < levels; level++) {
      const plate = new THREE.Mesh(
        slotGeometry,
        new THREE.MeshBasicMaterial({ color: COLORS.blank }),
      );
      place(plate, ROW_C_FRONT_X, 0.3 + level * LEVEL_HEIGHT, rackZ(rack), Math.PI / 2);
      plate.userData['action'] = { kind: 'slot', rack, level } satisfies StationAction;
      scene.add(plate);
      pickables.push(plate);
      column.push(plate);
    }
    slots.push(column);
    const tile = new THREE.Mesh(
      tileGeometry,
      new THREE.MeshBasicMaterial({ color: COLORS.tileSolid }),
    );
    tile.rotation.x = -Math.PI / 2;
    tile.position.set(-0.45, 0.008, rackZ(rack));
    tile.updateMatrix();
    tile.matrixAutoUpdate = false;
    tile.userData['action'] = { kind: 'tile', rack } satisfies StationAction;
    scene.add(tile);
    pickables.push(tile);
    tiles.push(tile);
  }

  // Tablero de cargas: un gabinete con una palanca por circuito, junto al ATS.
  const cabinet = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 2.2, 0.4),
    new THREE.MeshLambertMaterial({ color: 0x2f343e }),
  );
  place(cabinet, 14.2, 1.1, -11.65);
  scene.add(cabinet);
  label(scene, 'TABLERO', 14.2, 2.05, -11.44, 0.9);
  const levers = new Map<string, THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>>();
  const leverGeometry = new THREE.BoxGeometry(0.22, 0.16, 0.06);
  circuitIds.forEach((id, i) => {
    const x = 13.88 + (i % 2) * 0.64;
    const y = 1.62 - Math.floor(i / 2) * 0.42;
    const lever = new THREE.Mesh(leverGeometry, new THREE.MeshBasicMaterial({ color: COLORS.on }));
    place(lever, x, y, -11.42);
    lever.userData['action'] = { kind: 'circuit', id } satisfies StationAction;
    scene.add(lever);
    pickables.push(lever);
    levers.set(id, lever);
    label(scene, SHORT_LABELS[id] ?? id.toUpperCase(), x, y + 0.15, -11.44, 0.4);
  });
  const criticalTags = new Map<string, THREE.Mesh>();
  for (const id of circuitIds) {
    const lever = levers.get(id);
    if (!lever) continue;
    const tag = new THREE.Mesh(
      new THREE.PlaneGeometry(0.06, 0.06),
      new THREE.MeshBasicMaterial({ color: COLORS.critical }),
    );
    place(tag, lever.position.x - 0.16, lever.position.y, -11.39);
    tag.visible = false;
    scene.add(tag);
    criticalTags.set(id, tag);
  }

  // Selector del ATS y luces de la fuente activa, sobre el gabinete de transferencia.
  label(scene, 'ATS', 12.8, 2.0, -11.38, 0.6);
  const atsButtons = new Map<AtsMode, THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>>();
  ATS_MODES.forEach((mode, i) => {
    const x = 12.42 + i * 0.38;
    const button = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.14, 0.05),
      new THREE.MeshBasicMaterial({ color: COLORS.atsIdle }),
    );
    place(button, x, 1.3, -11.37);
    button.userData['action'] = { kind: 'ats', mode } satisfies StationAction;
    scene.add(button);
    pickables.push(button);
    atsButtons.set(mode, button);
    label(scene, ATS_LABELS[mode], x, 1.46, -11.38, 0.32);
  });
  const lamps = new Map<PowerSource, THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>>();
  const lampColors: ReadonlyArray<readonly [PowerSource, number, string]> = [
    ['utility', 0x3ddc97, 'RED'],
    ['generator', 0xffd166, 'GEN'],
    ['battery', 0xff5a6e, 'UPS'],
  ];
  lampColors.forEach(([source, , text], i) => {
    const x = 12.42 + i * 0.38;
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.1, 0.04),
      new THREE.MeshBasicMaterial({ color: COLORS.lampOff }),
    );
    place(lamp, x, 1.72, -11.37);
    scene.add(lamp);
    lamps.set(source, lamp);
    label(scene, text, x, 1.84, -11.38, 0.3);
  });

  // Rack D3 (fila D, tercera posición): el puerto de red del servidor de respaldo, frente al
  // pasillo frío. Desconectado, el cable cuelga y la luz del puerto está roja.
  const d3Z = FIRST_RACK_Z - 2 * RACK_SPACING;
  const portPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x1b2230 }),
  );
  place(portPlate, 1.032, 1.22, d3Z, -Math.PI / 2);
  portPlate.userData['action'] = { kind: 'cable' } satisfies StationAction;
  scene.add(portPlate);
  pickables.push(portPlate);
  const portLight = new THREE.Mesh(
    new THREE.PlaneGeometry(0.035, 0.035),
    new THREE.MeshBasicMaterial({ color: COLORS.critical }),
  );
  place(portLight, 1.028, 1.26, d3Z - 0.12, -Math.PI / 2);
  scene.add(portLight);
  const cableMaterial = new THREE.MeshBasicMaterial({ color: 0x3b7bd6 });
  const looseCable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.55, 6),
    cableMaterial,
  );
  looseCable.position.set(0.98, 0.92, d3Z + 0.04);
  looseCable.rotation.z = 0.25;
  looseCable.updateMatrix();
  looseCable.matrixAutoUpdate = false;
  const pluggedCable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6),
    cableMaterial,
  );
  pluggedCable.position.set(0.95, 1.22, d3Z);
  pluggedCable.rotation.z = Math.PI / 2;
  pluggedCable.updateMatrix();
  pluggedCable.matrixAutoUpdate = false;
  pluggedCable.visible = false;
  scene.add(looseCable, pluggedCable);
  label(scene, 'D3 · RESPALDO', 1.03, 1.45, d3Z, 0.5, -Math.PI / 2);

  // Garita (recepción): el libro de ingreso abierto sobre el mostrador, mirando al visitante.
  const cover = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.025, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x5a1f24, roughness: 0.8 }),
  );
  place(cover, 15.4, 1.06, 3.42);
  cover.userData['action'] = { kind: 'logbook' } satisfies StationAction;
  scene.add(cover);
  pickables.push(cover);
  const pageMaterial = new THREE.MeshStandardMaterial({ color: 0xf1ede2, roughness: 0.95 });
  for (const x of [15.29, 15.51]) {
    const page = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.3), pageMaterial);
    page.rotation.x = -Math.PI / 2;
    page.position.set(x, 1.075, 3.42);
    page.updateMatrix();
    page.matrixAutoUpdate = false;
    scene.add(page);
  }
  const signature = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, 0.012),
    new THREE.MeshBasicMaterial({ color: 0x1c2a4a }),
  );
  signature.rotation.x = -Math.PI / 2;
  signature.position.set(15.5, 1.077, 3.36);
  signature.updateMatrix();
  signature.matrixAutoUpdate = false;
  signature.visible = false;
  scene.add(signature);
  label(scene, 'REGISTRO DE INGRESO', 15.4, 1.32, 3.7, 0.7, Math.PI);

  return {
    pickables,
    syncLogbook(signed) {
      signature.visible = signed;
    },
    syncCable(connected) {
      looseCable.visible = !connected;
      pluggedCable.visible = connected;
      portLight.material.color.setHex(connected ? COLORS.on : COLORS.critical);
    },
    syncThermal(view) {
      const scale = { min: view.range.min - 2, max: view.range.max + 4 };
      view.racks.forEach((rack, r) => {
        rack.slots.forEach((slot, level) => {
          const plate = slots[r]?.[level];
          if (!plate) return;
          let color: number;
          if (slot.look === 'server') {
            color =
              slot.inletC === null
                ? COLORS.server
                : colorForTemperature(slot.inletC, scale, THERMAL_STOPS);
          } else if (slot.look === 'open') {
            color = COLORS.open;
          } else if (slot.surfaceC !== null) {
            color = colorForTemperature(slot.surfaceC, scale, THERMAL_STOPS);
          } else {
            color = COLORS.blank;
          }
          plate.material.color.setHex(color);
        });
        tiles[r]?.material.color.setHex(
          rack.tile === 'perforated' ? COLORS.tilePerforated : COLORS.tileSolid,
        );
      });
    },
    syncElectrical(circuits, ats, source) {
      for (const circuit of circuits) {
        levers.get(circuit.id)?.material.color.setHex(circuit.on ? COLORS.on : COLORS.off);
        const tag = criticalTags.get(circuit.id);
        if (tag) tag.visible = circuit.critical;
      }
      for (const [mode, button] of atsButtons) {
        button.material.color.setHex(mode === ats ? COLORS.atsActive : COLORS.atsIdle);
      }
      for (const [lampSource, lamp] of lamps) {
        const color = lampColors.find(([s]) => s === lampSource)?.[1] ?? COLORS.lampOff;
        lamp.material.color.setHex(lampSource === source ? color : COLORS.lampOff);
      }
    },
  };
}
