import * as THREE from 'three';
import type { DoorSide } from '../sim/night';
import {
  monitorTexture,
  perforatedTileTexture,
  rackDoorTexture,
  raisedFloorTexture,
  signTexture,
} from './textures';

/**
 * El edificio del Nodo Tomebamba, construido con geometría simple y texturas generadas
 * (sin modelos ni imágenes externas). Unidades en metros; Y hacia arriba; el NOC está en el origen.
 */

export interface Anchor {
  readonly position: THREE.Vector3;
  /** Punto hacia el que mira la figura en esa sala. */
  readonly faces: THREE.Vector3;
}

export interface World {
  readonly scene: THREE.Scene;
  readonly cameras: ReadonlyMap<string, THREE.PerspectiveCamera>;
  readonly anchors: ReadonlyMap<string, Anchor>;
  /** Punto de vista del jugador, sentado en el NOC. */
  readonly seat: THREE.Vector3;
  setDoor(side: DoorSide, closed: boolean): void;
  setDoorLight(side: DoorSide, on: boolean): void;
  /** Qué alumbra el tablero: oficinas (circuito no crítico), emergencia y apagón total. */
  setPower(power: WorldPower): void;
  /** Densidad de la niebla y brillo relativo de las luces según la tensión. */
  /** Oscuridad de 0 (día pleno) a 1 (negro) y oscilación suave de las luces. */
  setDread(darkness: number, flicker: number): void;
  /** Textos de los monitores del NOC (energía y bitácora). */
  setScreens(power: readonly string[], log: readonly string[]): void;
  update(time: number, delta: number, reduceMotion: boolean): void;
}

export interface WorldPower {
  readonly officeLights: boolean;
  readonly emergency: boolean;
  readonly blackout: boolean;
}

const mat = {
  wall: new THREE.MeshLambertMaterial({ color: 0x4a5160 }),
  wallDark: new THREE.MeshLambertMaterial({ color: 0x343a46 }),
  ceiling: new THREE.MeshLambertMaterial({ color: 0x3c424d }),
  vinyl: new THREE.MeshLambertMaterial({ color: 0x454b56 }),
  desk: new THREE.MeshLambertMaterial({ color: 0x5a5f69 }),
  frame: new THREE.MeshLambertMaterial({ color: 0x0a0b0e }),
  rack: new THREE.MeshLambertMaterial({ color: 0x14171d }),
  tray: new THREE.MeshLambertMaterial({ color: 0x2b2f38 }),
  metal: new THREE.MeshLambertMaterial({ color: 0x3a3f4a }),
  ups: new THREE.MeshLambertMaterial({ color: 0x2a2e36 }),
  battery: new THREE.MeshLambertMaterial({ color: 0x1c1f26 }),
  door: new THREE.MeshLambertMaterial({ color: 0x59606d }),
  glass: new THREE.MeshBasicMaterial({
    color: 0x6f8fb8,
    transparent: true,
    opacity: 0.06,
    depthWrite: false,
  }),
};

function box(
  parent: THREE.Object3D,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

/** Suelo con la textura indicada, ocupando el rectángulo [x0,x1]×[z0,z1]. */
function floor(
  parent: THREE.Object3D,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  material: THREE.Material,
  y = 0,
): void {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  parent.add(mesh);
}

function ceiling(
  parent: THREE.Object3D,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  y: number,
): void {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat.ceiling);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  parent.add(mesh);
}

function sign(
  parent: THREE.Object3D,
  text: string,
  color: string,
  background: string,
  position: [number, number, number],
  rotationY: number,
  width = 1.2,
): void {
  const material = new THREE.MeshBasicMaterial({ map: signTexture(text, color, background) });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), material);
  mesh.position.set(...position);
  mesh.rotation.y = rotationY;
  parent.add(mesh);
}

function cctv(
  position: [number, number, number],
  target: [number, number, number],
): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.05, 60);
  camera.position.set(...position);
  camera.lookAt(new THREE.Vector3(...target));
  return camera;
}

function anchor(position: [number, number, number], faces: [number, number, number]): Anchor {
  return { position: new THREE.Vector3(...position), faces: new THREE.Vector3(...faces) };
}

/** NOC: escritorio, monitores, ventana a la sala de cómputo y dos puertas corredizas. */
function buildNoc(scene: THREE.Scene): THREE.MeshBasicMaterial[] {
  floor(scene, -3, 3, -1, 3, mat.vinyl);
  ceiling(scene, -3, 3, -1, 3, 3);
  // Pared frontal con ventana hacia la sala de cómputo.
  // La ventana se acorta: a su derecha, una puerta de vidrio con lector de tarjeta lleva
  // directo a la sala de cómputo (x 1,8 a 3,0). La amenaza no la usa: no tiene tarjeta.
  box(scene, [4.8, 1, 0.12], [-0.6, 0.5, -1], mat.wall);
  box(scene, [6, 0.7, 0.12], [0, 2.65, -1], mat.wall);
  box(scene, [0.8, 1.3, 0.12], [-2.6, 1.65, -1], mat.wall);
  box(scene, [0.4, 1.3, 0.12], [1.6, 1.65, -1], mat.wall);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.3), mat.glass);
  glass.position.set(-0.4, 1.65, -1);
  const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.25), mat.glass);
  doorGlass.position.set(2.4, 1.13, -1.03);
  scene.add(doorGlass);
  box(scene, [0.06, 0.12, 0.04], [1.88, 1.2, -0.93], mat.metal);
  sign(scene, 'SALA DE CÓMPUTO', '#9fb3d9', '#10141c', [2.4, 2.48, -0.93], 0, 1.0);
  scene.add(glass);
  box(scene, [6, 3, 0.12], [0, 1.5, 3], mat.wall);
  // Paredes laterales con vano de puerta (z 0.2–1.4, altura 2.2).
  for (const x of [-3, 3]) {
    box(scene, [0.12, 3, 1.2], [x, 1.5, -0.4], mat.wall);
    box(scene, [0.12, 3, 1.6], [x, 1.5, 2.2], mat.wall);
    box(scene, [0.12, 0.8, 1.2], [x, 2.6, 0.8], mat.wall);
  }
  // Escritorio y monitores.
  box(scene, [2.8, 0.06, 0.8], [0, 0.75, 0.4], mat.desk);
  box(scene, [2.8, 0.7, 0.05], [0, 0.38, 0.02], mat.desk);
  const screens: Array<[number, number, number, string[], string]> = [
    [-0.78, 0.48, 0.38, ['ENERGÍA', 'RED ELÉCTRICA', 'UPS 100 %'], '#f2b84b'],
    [0, 0.34, 0, ['CCTV · 5 CÁMARAS', 'REC ●', 'TURNO DE NOCHE'], '#8fd3ff'],
    [0.78, 0.48, -0.38, ['BITÁCORA', '22:00 inicio de turno', ''], '#9be7a6'],
  ];
  const materials: THREE.MeshBasicMaterial[] = [];
  for (const [x, z, rot, lines, tint] of screens) {
    const group = new THREE.Group();
    group.position.set(x, 0.98, z - 0.1);
    group.rotation.y = rot;
    box(group, [0.64, 0.4, 0.03], [0, 0, 0], mat.frame);
    const material = new THREE.MeshBasicMaterial({ map: monitorTexture(lines, tint) });
    materials.push(material);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.34), material);
    screen.position.z = 0.017;
    group.add(screen);
    box(group, [0.06, 0.28, 0.06], [0, -0.3, -0.02], mat.frame);
    scene.add(group);
  }
  sign(scene, 'NOC', '#9fb3d9', '#10141c', [0, 2.45, 2.93], Math.PI, 0.8);
  return materials;
}

interface RackField {
  readonly leds: THREE.InstancedMesh;
  readonly ledOn: Float32Array;
}

/** Sala de cómputo: filas C y D con pasillo frío, bandejas de cable y salida de emergencia. */
function buildDataHall(scene: THREE.Scene): RackField {
  const floorMat = new THREE.MeshLambertMaterial({ map: raisedFloorTexture(26, 25) });
  floor(scene, -8, 8, -16, -1.06, floorMat);
  ceiling(scene, -8, 8, -16, -1.06, 3.4);
  box(scene, [0.12, 3.4, 15], [-8, 1.7, -8.5], mat.wallDark);
  box(scene, [16, 3.4, 0.12], [0, 1.7, -16], mat.wallDark);
  box(scene, [0.12, 3.4, 6.2], [8, 1.7, -4.1], mat.wallDark);
  box(scene, [0.12, 3.4, 7.2], [8, 1.7, -12.4], mat.wallDark);
  // Frente de la sala (fuera de la ventana del NOC).
  // Vano entre el pasillo izquierdo y la sala de cómputo (x −6,7 a −5,7).
  box(scene, [1.3, 3.4, 0.12], [-7.35, 1.7, -1.06], mat.wallDark);
  box(scene, [2.7, 3.4, 0.12], [-4.35, 1.7, -1.06], mat.wallDark);
  box(scene, [1.0, 1.2, 0.12], [-6.2, 2.8, -1.06], mat.wallDark);
  sign(scene, 'SALA DE CÓMPUTO', '#9fb3d9', '#10141c', [-6.2, 2.45, -0.99], 0, 1.0);
  box(scene, [5, 3.4, 0.12], [5.5, 1.7, -1.06], mat.wallDark);

  // Baldosas perforadas del pasillo frío.
  const tileMat = new THREE.MeshLambertMaterial({ map: perforatedTileTexture() });
  for (let z = -4.5; z > -10.6; z -= 1.2) {
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), tileMat);
    tile.rotation.x = -Math.PI / 2;
    tile.position.set(0, 0.005, z);
    scene.add(tile);
  }

  // Racks instanciados: una sola llamada de dibujo para los 20 cuerpos y otra para las puertas.
  const perRow = 10;
  const bodies = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.1, 2.1, 0.6),
    mat.rack,
    perRow * 2,
  );
  const doors = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.56, 2.0),
    new THREE.MeshLambertMaterial({ map: rackDoorTexture() }),
    perRow * 2,
  );
  const dummy = new THREE.Object3D();
  const ledPositions: THREE.Vector3[] = [];
  let index = 0;
  for (const row of [-1, 1]) {
    const x = row * 1.6;
    for (let i = 0; i < perRow; i++) {
      const z = -4.5 - i * 0.6;
      dummy.position.set(x, 1.05, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bodies.setMatrixAt(index, dummy.matrix);
      dummy.position.set(x - row * 0.556, 1.05, z);
      dummy.rotation.set(0, row < 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      dummy.updateMatrix();
      doors.setMatrixAt(index, dummy.matrix);
      const count = 5 + ((i * 7 + (row > 0 ? 3 : 0)) % 6);
      for (let k = 0; k < count; k++) {
        const y = 0.3 + ((k * 0.37 + i * 0.13) % 1.6);
        ledPositions.push(new THREE.Vector3(x - row * 0.565, y, z + 0.2 - ((k * 0.11) % 0.38)));
      }
      index += 1;
    }
  }
  scene.add(bodies, doors);

  const leds = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.022, 0.016, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    ledPositions.length + 1,
  );
  const ledOn = new Float32Array(ledPositions.length + 1);
  const green = new THREE.Color(0x35e28f);
  ledPositions.forEach((position, i) => {
    dummy.position.copy(position);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    leds.setMatrixAt(i, dummy.matrix);
    leds.setColorAt(i, i % 5 === 0 ? new THREE.Color(0x4cc3ff) : green);
    ledOn[i] = 1;
  });
  // C7 (fila C, posición 7): LED rojo arriba, la primera pista visible desde el NOC.
  dummy.position.set(-1.6 + 0.565, 1.95, -4.5 - 6 * 0.6);
  dummy.updateMatrix();
  leds.setMatrixAt(ledPositions.length, dummy.matrix);
  leds.setColorAt(ledPositions.length, new THREE.Color(0xff2d4a));
  ledOn[ledPositions.length] = 1;
  scene.add(leds);

  // Bandejas de cable sobre las filas y letrero de salida.
  for (const x of [-1.6, 1.6]) box(scene, [0.4, 0.08, 6.6], [x, 2.65, -7.2], mat.tray);
  sign(scene, 'SALIDA', '#7dffa8', '#06240f', [0, 2.7, -15.9], 0, 1.0);
  sign(scene, 'FILA C', '#9fb3d9', '#10141c', [-1.6, 2.35, -3.9], 0, 0.8);
  sign(scene, 'FILA D', '#9fb3d9', '#10141c', [1.6, 2.35, -3.9], 0, 0.8);
  return { leds, ledOn };
}

/** Pasillo izquierdo (sala de cómputo → puerta izquierda del NOC). */
function buildLeftPassage(scene: THREE.Scene): void {
  floor(scene, -7.6, -3, -1.06, 1.6, mat.vinyl);
  ceiling(scene, -7.6, -3, -1.06, 1.6, 3);
  box(scene, [4.6, 3, 0.12], [-5.3, 1.5, 1.6], mat.wallDark);
  box(scene, [0.12, 3, 2.7], [-7.6, 1.5, 0.27], mat.wallDark);
}

/** Pasillo de servicio, recepción y sala eléctrica (lado derecho del edificio). */
function buildEastWing(scene: THREE.Scene): void {
  // Pasillo de servicio (puerta derecha del NOC → recepción).
  floor(scene, 3, 12, 0.2, 1.6, mat.vinyl);
  ceiling(scene, 3, 12, 0.2, 1.6, 2.8);
  box(scene, [9, 2.8, 0.12], [7.5, 1.4, 0.2], mat.wall);
  box(scene, [9, 2.8, 0.12], [7.5, 1.4, 1.6], mat.wall);

  // Recepción.
  floor(scene, 12, 18, -3, 5, mat.vinyl);
  ceiling(scene, 12, 18, -3, 5, 3.2);
  box(scene, [6, 3.2, 0.12], [15, 1.6, 5], mat.wall);
  box(scene, [0.12, 3.2, 8], [18, 1.6, 1], mat.wallDark);
  box(scene, [0.12, 3.2, 2.2], [12, 1.6, -1.9], mat.wall);
  box(scene, [0.12, 3.2, 3.4], [12, 1.6, 3.3], mat.wall);
  box(scene, [2.4, 1.05, 0.7], [15.6, 0.52, 3.6], mat.desk);
  for (const z of [0.2, 1.1, 2.0]) box(scene, [0.9, 1.0, 0.12], [14.2, 0.5, z], mat.metal);
  sign(scene, 'NODO TOMEBAMBA', '#e8edf7', '#0d1220', [15, 2.5, 4.93], Math.PI, 2.4);
  const rain = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 2.4),
    new THREE.MeshBasicMaterial({ color: 0x0b1a33 }),
  );
  rain.position.set(17.93, 1.4, 1);
  rain.rotation.y = -Math.PI / 2;
  scene.add(rain);

  // Sala eléctrica: UPS, baterías y tablero de transferencia.
  floor(scene, 8, 15, -12, -3, mat.vinyl);
  ceiling(scene, 8, 15, -12, -3, 3.2);
  box(scene, [7, 3.2, 0.12], [11.5, 1.6, -12], mat.wallDark);
  box(scene, [0.12, 3.2, 9], [15, 1.6, -7.5], mat.wallDark);
  box(scene, [4, 3.2, 0.12], [10, 1.6, -3], mat.wall);
  for (let i = 0; i < 3; i++) box(scene, [0.9, 2.0, 0.8], [9.2 + i * 1.0, 1.0, -11.4], mat.ups);
  const display = new THREE.MeshBasicMaterial({
    map: monitorTexture(['EN BATERÍA', '68 %'], '#f2b84b'),
  });
  for (let i = 0; i < 3; i++) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.25), display);
    panel.position.set(9.2 + i * 1.0, 1.5, -10.99);
    scene.add(panel);
  }
  const batteries = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.3, 0.25, 0.45),
    mat.battery,
    36,
  );
  const dummy = new THREE.Object3D();
  let n = 0;
  for (let shelf = 0; shelf < 4; shelf++) {
    for (let k = 0; k < 9; k++) {
      dummy.position.set(14.4, 0.25 + shelf * 0.45, -10.5 + k * 0.5);
      dummy.updateMatrix();
      batteries.setMatrixAt(n, dummy.matrix);
      n += 1;
    }
  }
  scene.add(batteries);
  box(scene, [1.6, 2.1, 0.4], [12.8, 1.05, -11.6], mat.metal);
  sign(scene, 'SALA ELÉCTRICA', '#f2b84b', '#1a1306', [11.5, 2.7, -11.93], 0, 1.8);
}

interface DoorRig {
  readonly panel: THREE.Mesh;
  readonly light: THREE.SpotLight;
  readonly closedZ: number;
  readonly openZ: number;
  closed: boolean;
}

function buildDoor(scene: THREE.Scene, side: DoorSide): DoorRig {
  const x = side === 'left' ? -2.93 : 2.93;
  const panel = box(scene, [0.06, 2.2, 1.24], [x, 1.1, 2.0], mat.door);
  box(panel, [0.08, 0.06, 1.0], [0, 0.3, 0], mat.metal);
  const light = new THREE.SpotLight(0xffe0b0, 0, 8, Math.PI / 3.2, 0.5, 1.2);
  const outside = side === 'left' ? -3.9 : 3.9;
  light.position.set(outside, 2.6, 0.8);
  light.target.position.set(outside, 0, 0.8);
  scene.add(light, light.target);
  return { panel, light, closedZ: 0.8, openZ: 2.0, closed: false };
}

/** Construye el edificio completo, las cámaras de seguridad y los puntos donde aparece la figura. */
export function buildWorld(): World {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10141b);
  scene.fog = new THREE.FogExp2(0xb8c2d0, 0.012);

  const screenMaterials = buildNoc(scene);
  const racks = buildDataHall(scene);
  buildLeftPassage(scene);
  buildEastWing(scene);

  // Iluminación de noche durante el corte: luz de emergencia y el brillo de los monitores.
  // Turno de día: luz blanca de oficina y sol por la ventana de la recepción.
  const ambient = new THREE.AmbientLight(0xe4eaf3, 1.25);
  const sky = new THREE.HemisphereLight(0xeef3fb, 0x30343c, 0.9);
  const sun = new THREE.DirectionalLight(0xfff0d8, 0.9);
  sun.position.set(25, 9, 3);
  sun.target.position.set(10, 0, -4);
  const nocCeiling = new THREE.PointLight(0xf6f8ff, 12, 9, 1.3);
  nocCeiling.position.set(0, 2.8, 1.0);
  scene.add(ambient, sky, sun, sun.target, nocCeiling);
  const monitors = new THREE.PointLight(0x7fb2ff, 4.5, 6, 1.4);
  monitors.position.set(0, 1.2, 0.6);
  const nocEmergency = new THREE.PointLight(0xff3344, 3, 7, 1.3);
  nocEmergency.position.set(0, 2.8, 1.4);
  const hall = new THREE.PointLight(0xf0f5ff, 26, 20, 1.3);
  hall.position.set(0, 3.0, -6.5);
  const hallFar = new THREE.PointLight(0xf0f5ff, 18, 14, 1.3);
  hallFar.position.set(0, 2.8, -13.5);
  const electrical = new THREE.PointLight(0xfff3df, 14, 12, 1.3);
  electrical.position.set(11.5, 2.9, -7.5);
  const reception = new THREE.PointLight(0xfff6e6, 16, 12, 1.3);
  reception.position.set(15, 2.9, 1);
  const corridor = new THREE.PointLight(0xf2f6ff, 9, 9, 1.4);
  corridor.position.set(7.5, 2.6, 0.9);
  scene.add(monitors, nocEmergency, hall, hallFar, electrical, reception, corridor);

  const doors: Record<DoorSide, DoorRig> = {
    left: buildDoor(scene, 'left'),
    right: buildDoor(scene, 'right'),
  };

  const cameras = new Map<string, THREE.PerspectiveCamera>([
    ['CAM 1', cctv([-7.4, 2.9, -15.4], [-2.6, 0.9, -8.2])],
    ['CAM 2', cctv([0, 2.9, -11.4], [0, 1.0, -3.0])],
    ['CAM 3', cctv([14.5, 2.9, -3.6], [11.0, 0.9, -9.5])],
    ['CAM 4', cctv([17.4, 2.9, 4.4], [14.3, 0.9, 0.6])],
    ['CAM 5', cctv([11.6, 2.5, 0.9], [4.0, 1.0, 0.9])],
  ]);

  const anchors = new Map<string, Anchor>([
    ['reception', anchor([14.6, 0, 0.6], [17.4, 1.7, 4.4])],
    ['electrical-room', anchor([11.2, 0, -8.6], [14.5, 1.7, -3.6])],
    ['row-c', anchor([-2.7, 0, -8.0], [-7.4, 1.7, -15.4])],
    ['cold-aisle', anchor([0.1, 0, -7.6], [0, 1.7, 1.6])],
    ['service-corridor', anchor([6.8, 0, 0.9], [11.6, 1.6, 0.9])],
    ['left-door', anchor([-3.75, 0, 0.8], [0, 1.25, 1.6])],
    ['right-door', anchor([3.75, 0, 0.8], [0, 1.25, 1.6])],
  ]);

  // El edificio no se mueve: sus matrices se calculan una sola vez. Solo las puertas
  // (y la figura, que se agrega después) se actualizan en cada cuadro. Ahorra CPU en celulares.
  const moving = new Set<THREE.Object3D>([doors.left.panel, doors.right.panel]);
  scene.traverse((object) => {
    if (object === scene || moving.has(object) || moving.has(object.parent as THREE.Object3D)) {
      return;
    }
    object.updateMatrix();
    object.matrixAutoUpdate = false;
  });

  const dim = new THREE.Color(0x0a1a12);
  const tmp = new THREE.Color();
  let nextBlink = 0;
  let power: WorldPower = { officeLights: true, emergency: false, blackout: false };
  let lightFactor = 1;
  let corridorWave = 1;
  // Luces del edificio: las de oficinas (recepción y pasillo) cuelgan del circuito no crítico.
  const building: THREE.Light[] = [hall, hallFar, electrical, nocCeiling, ambient, sky, sun];
  const office = [reception, corridor];
  const base = new Map<THREE.Light, number>(
    [monitors, ...building, ...office].map((light) => [light, light.intensity]),
  );
  const fog = scene.fog;
  const dayFog = new THREE.Color(0xb8c2d0);
  const nightFog = new THREE.Color(0x020306);
  const applyLights = (): void => {
    const on = power.blackout ? 0 : 1;
    monitors.intensity = (base.get(monitors) ?? 0) * on;
    // En el apagón queda un resto de luz ambiente (5 %) para no perder del todo la orientación.
    for (const light of building) {
      const floor = light === ambient || light === sky ? 0.05 : 0;
      light.intensity = (base.get(light) ?? 0) * Math.max(on, floor) * lightFactor;
    }
    for (const light of office) {
      const wave = light === corridor ? corridorWave : 1;
      light.intensity =
        (base.get(light) ?? 0) * on * Number(power.officeLights) * lightFactor * wave;
    }
    nocEmergency.intensity = power.blackout ? 1.4 : power.emergency ? 3 : 0.5;
  };
  applyLights();
  const screenKeys = ['', ''];
  const screenTints = ['#f2b84b', '#9be7a6'];

  return {
    scene,
    cameras,
    anchors,
    seat: new THREE.Vector3(0, 1.32, 1.6),
    setDoor(side, closed) {
      doors[side].closed = closed;
    },
    setDoorLight(side, on) {
      doors[side].light.intensity = on ? 40 : 0;
    },
    setPower(next) {
      power = next;
      applyLights();
    },
    setDread(darkness, flickerFactor) {
      const d = Math.min(1, Math.max(0, darkness));
      if (fog instanceof THREE.FogExp2) {
        fog.density = 0.012 + 0.09 * d;
        fog.color.copy(dayFog).lerp(nightFog, Math.min(1, d * 1.4));
      }
      if (scene.background instanceof THREE.Color) {
        scene.background.setHex(0x10141b).lerp(nightFog, d);
      }
      // La luz cae con la oscuridad: al llegar a 1 casi no se ve nada.
      lightFactor = (1 - 0.94 * d) * flickerFactor;
      applyLights();
    },
    setScreens(powerLines, logLines) {
      [powerLines, logLines].forEach((lines, i) => {
        const key = lines.join('|');
        const material = screenMaterials[i === 0 ? 0 : 2];
        if (key === screenKeys[i] || !material) return;
        screenKeys[i] = key;
        material.map?.dispose();
        material.map = monitorTexture([...lines], screenTints[i] ?? '#9be7a6');
        material.needsUpdate = true;
      });
    },
    update(time, delta, reduceMotion) {
      // Puertas corredizas: se deslizan hacia su posición (animación suave).
      for (const rig of Object.values(doors)) {
        const target = rig.closed ? rig.closedZ : rig.openZ;
        rig.panel.position.z += (target - rig.panel.position.z) * Math.min(1, delta * 10);
      }
      corridorWave = reduceMotion
        ? 1
        : (2.2 + Math.sin(time * 1.7) * 0.6 + Math.sin(time * 0.37) * 0.4) / 3;
      applyLights();
      if (power.blackout || reduceMotion) return;
      // Parpadeo lento de LED (≤ 2 cambios por segundo; WCAG 2.3.1 permite hasta 3).
      if (time >= nextBlink) {
        nextBlink = time + 0.5;
        const count = racks.ledOn.length - 1;
        for (let k = 0; k < 6; k++) {
          const i = Math.floor((Math.sin(time * 97.13 + k * 13.7) * 0.5 + 0.5) * count);
          const on = racks.ledOn[i] === 1 ? 0 : 1;
          racks.ledOn[i] = on;
          racks.leds.getColorAt(i, tmp);
          racks.leds.setColorAt(i, on ? tmp.setHex(i % 5 === 0 ? 0x4cc3ff : 0x35e28f) : dim);
        }
        if (racks.leds.instanceColor) racks.leds.instanceColor.needsUpdate = true;
      }
    },
  };
}
