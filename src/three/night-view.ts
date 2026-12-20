import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { atmosphereFor, flicker, heartbeatEnvelope } from '../app/atmosphere';
import { circuitViews, thermalView } from '../app/hud-model';
import { THREAT_AWAKE_DREAD } from '../app/session';
import type { GameViewState, SessionController } from '../app/session-controller';
import {
  canStand,
  routeTo,
  SEAT,
  slide,
  zoneAt,
  type Destination,
  type Point,
  type ZoneId,
} from '../app/walkable';
import type { DoorSide, NightParams } from '../sim/night';
import { powerSource } from '../sim/power';
import type { StepTarget } from '../sim/shift';
import { applyAtmosphere, createAtmospherePass, resizeAtmosphere } from './atmosphere-pass';
import { buildOperator, type Operator } from './operator';
import { buildStations, type StationAction, type Stations } from './stations';
import { buildThreatFigure, type ThreatFigure } from './threat-figure';
import { buildWorld, type World } from './world';

// Sentado en el escritorio del NOC (vista clásica de vigilancia).
const YAW_LIMIT = 1.3;
const DOOR_YAW = 1.15;
const KEY_TURN_SPEED = 1.8;
const DRAG_SENSITIVITY = 0.005;
// Caminando.
const LOOK_SENSITIVITY = 0.0042;
const PITCH_UP = 0.6;
const PITCH_DOWN = -0.9;
const WALK_SPEED = 2.4;
const RUN_SPEED = 4.0;
const AUTO_SPEED = 3.0;
const BODY_RADIUS = 0.26;
const EYE_HEIGHT = 1.62;
const THIRD_PERSON_DISTANCE = 2.6;
/** Distancia máxima para usar un objeto (metros desde el cuerpo del operador). */
const REACH = 2.4;
const STICK_RADIUS_PX = 60;
const CLICK_SLOP_PX = 6;
const SCARE_SECONDS = 1.4;
const FADE_SECONDS = 1.6;
const PLAYER_EXPOSURE = 1.1;
/** Cada cuántos metros suena un paso del operador. */
const STEP_LENGTH = 0.62;
/** Dónde se hace cada paso de una tarea (la baliza guía hasta ahí). */
const GUIDE_SPOTS: Record<StepTarget, Point> = {
  desk: { x: 0, z: 1.6 },
  'cold-aisle': { x: 0, z: -6.2 },
  'rack-d3': { x: 0.6, z: -5.7 },
  'electrical-room': { x: 11.4, z: -6.4 },
  switchboard: { x: 14.2, z: -10.4 },
  ats: { x: 12.8, z: -10.4 },
  logbook: { x: 15.4, z: 2.75 },
};
const MENU_EXPOSURE = 1.6;
const OPENING_EXPOSURE = 1.8;
/** Las cámaras de seguridad ven con infrarrojo: más exposición que el ojo del jugador. */
const CCTV_EXPOSURE = 3.4;
const MAX_PIXEL_RATIO = 1.5;
const QUALITY_STEPS = [1, 0.75, 0.5] as const;
const SLOW_FRAME_MS = 28;
const FAST_FRAME_MS = 14;
/** Modo liviano (pruebas sin GPU): resolución interna fija y baja. */
const LIGHT_PIXEL_RATIO = 0.25;
/** Cinemática de apertura: recepción → pasillo de servicio → NOC (segundos). */
const OPENING_SECONDS = 13;
const OPENING_CUES = [0, 0.33, 0.66] as const;
const OPENING_PATH: ReadonlyArray<readonly [THREE.Vector3, THREE.Vector3]> = [
  [new THREE.Vector3(16.6, 1.65, 3.6), new THREE.Vector3(17.9, 1.4, 1.0)],
  [new THREE.Vector3(13.4, 1.6, 0.9), new THREE.Vector3(6.0, 1.4, 0.9)],
  [new THREE.Vector3(6.2, 1.55, 0.9), new THREE.Vector3(2.0, 1.3, 1.0)],
  [new THREE.Vector3(2.0, 1.4, 1.3), new THREE.Vector3(0, 1.0, -1.5)],
  [new THREE.Vector3(0, 1.32, 1.6), new THREE.Vector3(0, 1.15, -2.0)],
];
const DOOR_SPOTS: Record<DoorSide, Point> = {
  left: { x: -2.6, z: 0.8 },
  right: { x: 2.6, z: 0.8 },
};
const NO_DOORS: ReadonlySet<DoorSide> = new Set();

export type CameraMode = 'first' | 'third';

export interface ViewCallbacks {
  /** Lo que se puede usar ahora mismo (para el aviso en pantalla), o `null`. */
  readonly onFocus: (target: StationAction | null) => void;
  /** "Ir a" no encontró paso: las puertas del NOC están cerradas. */
  readonly onBlocked: () => void;
  /** Palanca virtual táctil: centro y desplazamiento en píxeles, o `null` al soltar. */
  readonly onStick: (stick: { x: number; y: number; dx: number; dy: number } | null) => void;
  /** Un paso del operador (para el sonido de las pisadas). */
  readonly onStep: () => void;
}

export interface ViewOptions {
  /**
   * Modo liviano para las pruebas de punta a punta en CI (3D por software, sin GPU):
   * resolución baja y sin efectos de posproceso. El juego normal no lo usa.
   */
  readonly light?: boolean;
}

interface OpeningRun {
  readonly startedAt: number;
  readonly onCue: (index: number) => void;
  readonly onDone: () => void;
  cue: number;
}

function forward(yaw: number): Point {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}

function angleTowards(current: number, target: number, step: number): number {
  let difference = target - current;
  while (difference > Math.PI) difference -= Math.PI * 2;
  while (difference < -Math.PI) difference += Math.PI * 2;
  return current + Math.max(-step, Math.min(step, difference));
}

/**
 * Vista 3D del turno: menú, cinemática, el escritorio del NOC y el operador caminando en
 * primera o tercera persona. Traduce teclado, ratón y toques en acciones del controlador;
 * no contiene reglas del juego.
 */
export class NightView {
  readonly #controller: SessionController;
  readonly #callbacks: ViewCallbacks;
  readonly #params: NightParams;
  readonly #container: HTMLElement;
  readonly #renderer: THREE.WebGLRenderer;
  readonly #composer: EffectComposer;
  readonly #renderPass: RenderPass;
  readonly #atmosphere = createAtmospherePass();
  readonly #world: World;
  readonly #stations: Stations;
  readonly #figure: ThreatFigure;
  readonly #operator: Operator;
  readonly #flashlight = new THREE.SpotLight(0xfff1d6, 0, 16, 0.5, 0.6, 1.3);
  readonly #camera: THREE.PerspectiveCamera;
  readonly #timer = new THREE.Timer();
  readonly #keys = new Set<string>();
  readonly #raycaster = new THREE.Raycaster();
  // Caminando.
  #position: Point = SEAT;
  #bodyYaw = 0;
  #yaw = 0;
  #pitch = -0.08;
  #speed = 0;
  #mode: CameraMode = 'third';
  #route: Point[] | null = null;
  #routeDestination: Destination | null = null;
  #zone: ZoneId = 'noc';
  #wasSeated = true;
  #focusKey = '';
  #focus: StationAction | null = null;
  #stepDistance = 0;
  #locked = false;
  #guide: StepTarget | null = null;
  readonly #focusFrame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    new THREE.LineBasicMaterial({ color: 0xd9b26f }),
  );
  readonly #beaconMaterial = new THREE.MeshBasicMaterial({
    color: 0xd9b26f,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  readonly #beacon = new THREE.Group();
  // Sentado.
  #seatYaw = 0;
  #seatTarget = 0;
  // Punteros: mirar con arrastre, palanca virtual en el lado izquierdo de la pantalla táctil.
  #lookPointer: number | null = null;
  #lookLast = { x: 0, y: 0 };
  #down: { readonly x: number; readonly y: number } | null = null;
  #stickPointer: number | null = null;
  #stickOrigin = { x: 0, y: 0 };
  #stick: Point = { x: 0, z: 0 };
  // Efectos.
  #lastCamera = '';
  #lastMonitor = false;
  #static = 0;
  #endedAt = -1;
  readonly #scareBase = new THREE.Vector3();
  #quality = 0;
  readonly #light: boolean;
  #frameSeconds = 0;
  #frames = 0;
  #qualityCheckAt = 2;
  #thermalRow: unknown = null;
  #thermalMeasured = false;
  #circuitsOn: unknown = null;
  #atsKey = '';
  #opening: OpeningRun | null = null;
  #openingRequest: Omit<OpeningRun, 'startedAt' | 'cue'> | null = null;
  readonly #openingPositions = new THREE.CatmullRomCurve3(OPENING_PATH.map(([p]) => p.clone()));
  readonly #openingTargets = new THREE.CatmullRomCurve3(OPENING_PATH.map(([, l]) => l.clone()));

  constructor(
    container: HTMLElement,
    controller: SessionController,
    callbacks: ViewCallbacks,
    options: ViewOptions = {},
  ) {
    this.#light = options.light ?? false;
    this.#container = container;
    this.#controller = controller;
    this.#callbacks = callbacks;
    this.#params = controller.nightParams;
    this.#renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.#renderer.setPixelRatio(this.#pixelRatio());
    this.#renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.#renderer.toneMappingExposure = PLAYER_EXPOSURE;
    container.appendChild(this.#renderer.domElement);

    this.#world = buildWorld();
    const { spec } = controller.content.thermal;
    this.#stations = buildStations(
      this.#world.scene,
      spec.rackIds.length,
      spec.levels,
      controller.content.power.circuits.map((circuit) => circuit.id),
    );
    this.#figure = buildThreatFigure();
    this.#world.scene.add(this.#figure.group);
    this.#operator = buildOperator();
    this.#operator.group.visible = false;
    this.#focusFrame.visible = false;
    this.#beacon.visible = false;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.46, 40), this.#beaconMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 2.6, 10, 1, true),
      this.#beaconMaterial,
    );
    column.position.y = 1.3;
    this.#beacon.add(ring, column);
    this.#world.scene.add(this.#focusFrame, this.#beacon);
    this.#world.scene.add(this.#operator.group, this.#flashlight, this.#flashlight.target);
    for (const room of this.#params.rooms) {
      if (!this.#world.anchors.has(room.id))
        throw new Error(`La sala ${room.id} no tiene lugar en el mundo 3D`);
      if (room.camera && !this.#world.cameras.has(room.camera)) {
        throw new Error(`La cámara ${room.camera} no existe en el mundo 3D`);
      }
    }

    this.#camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 60);
    this.#camera.rotation.order = 'YXZ';
    this.#camera.position.copy(this.#world.seat);
    this.#composer = new EffectComposer(this.#renderer);
    this.#composer.setPixelRatio(this.#pixelRatio());
    this.#renderPass = new RenderPass(this.#world.scene, this.#camera);
    this.#composer.addPass(this.#renderPass);
    // Primero el tono y el espacio de color; el grano y la viñeta se aplican después, en sRGB,
    // para que el ruido no se amplifique en las zonas oscuras.
    this.#composer.addPass(new OutputPass());
    this.#composer.addPass(this.#atmosphere);

    this.#bindInput();
    new ResizeObserver(() => this.#resize()).observe(container);
    this.#resize();
  }

  #pixelRatio(): number {
    if (this.#light) return LIGHT_PIXEL_RATIO;
    return Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO) * (QUALITY_STEPS[this.#quality] ?? 1);
  }

  /**
   * Resolución adaptativa: si el equipo no sostiene los cuadros por segundo, se dibuja
   * a menor resolución interna en vez de ir lento (celulares modestos).
   */
  #adaptQuality(delta: number, time: number): void {
    if (this.#light) return;
    this.#frameSeconds += delta;
    this.#frames += 1;
    if (time < this.#qualityCheckAt) return;
    this.#qualityCheckAt = time + 2;
    const averageMs = (this.#frameSeconds / Math.max(1, this.#frames)) * 1000;
    this.#frameSeconds = 0;
    this.#frames = 0;
    let next = this.#quality;
    if (averageMs > SLOW_FRAME_MS && next < QUALITY_STEPS.length - 1) next += 1;
    else if (averageMs < FAST_FRAME_MS && next > 0) next -= 1;
    if (next === this.#quality) return;
    this.#quality = next;
    this.#renderer.setPixelRatio(this.#pixelRatio());
    this.#composer.setPixelRatio(this.#pixelRatio());
    this.#resize();
  }

  start(): void {
    // Al volver de otra pestaña no se acumula un salto de tiempo.
    this.#timer.connect(document);
    this.#renderer.setAnimationLoop((timestamp) => this.#frame(timestamp));
  }

  get cameraMode(): CameraMode {
    return this.#mode;
  }

  /** Alterna primera y tercera persona (al caminar). */
  toggleCamera(): CameraMode {
    this.#mode = this.#mode === 'third' ? 'first' : 'third';
    if (this.#mode === 'first') this.#yaw = this.#bodyYaw;
    return this.#mode;
  }

  /** Textos de los monitores del NOC (los arma la interfaz, que tiene los textos). */
  setScreens(power: readonly string[], log: readonly string[]): void {
    this.#world.setScreens(power, log);
  }

  /** Recorrido de apertura con letreros; `skipOpening` lo termina de inmediato. */
  playOpening(onCue: (index: number) => void, onDone: () => void): void {
    this.#openingRequest = { onCue, onDone };
  }

  skipOpening(): void {
    // También si se salta antes del primer cuadro (la solicitud aún no empezó).
    const done = this.#opening?.onDone ?? this.#openingRequest?.onDone;
    this.#opening = null;
    this.#openingRequest = null;
    this.#resetToSeat();
    done?.();
  }

  /** Sentado: gira la vista hacia una puerta (atajos y botones de luz). */
  lookAt(side: DoorSide | 'center'): void {
    this.#seatTarget = side === 'left' ? DOOR_YAW : side === 'right' ? -DOOR_YAW : 0;
  }

  /** "Ir a": el operador camina solo hasta el destino. Devuelve `false` si no hay paso. */
  walkTo(destination: Destination): boolean {
    const state = this.#controller.store.state;
    if (state.phase !== 'playing') return false;
    const closed = this.#closedDoors(state);
    const path = routeTo(this.#position, destination, closed);
    if (!path) {
      this.#callbacks.onBlocked();
      return false;
    }
    if (state.session.player.seated) this.#controller.stand();
    this.#route = path;
    this.#routeDestination = destination;
    return true;
  }

  /** Bloquea el movimiento mientras se lee la introducción (pantalla encima). */
  setInputLocked(locked: boolean): void {
    this.#locked = locked;
    if (locked) this.#keys.clear();
  }

  /** Marca con la baliza dónde se hace el paso actual de la tarea (o nada). */
  setGuide(target: StepTarget | null): void {
    this.#guide = target;
  }

  /** Usa lo que el operador tiene enfrente (tecla E o el botón del aviso). */
  interact(): void {
    if (this.#focus) this.#perform(this.#focus);
  }

  #resetToSeat(): void {
    this.#camera.position.copy(this.#world.seat);
    this.#camera.rotation.set(0, 0, 0);
    this.#seatYaw = 0;
    this.#seatTarget = 0;
    this.#position = SEAT;
    this.#bodyYaw = 0;
    this.#yaw = 0;
    this.#pitch = -0.08;
    this.#zone = 'noc';
    this.#route = null;
  }

  #updateOpening(time: number, reduceMotion: boolean): void {
    if (this.#openingRequest) {
      this.#opening = { ...this.#openingRequest, startedAt: time, cue: -1 };
      this.#openingRequest = null;
    }
    const run = this.#opening;
    if (!run) return;
    const progress = Math.min(1, (time - run.startedAt) / OPENING_SECONDS);
    const cue = OPENING_CUES.reduce<number>(
      (last, at, index) => (progress >= at ? index : last),
      0,
    );
    if (cue !== run.cue) {
      run.cue = cue;
      run.onCue(cue);
    }
    if (progress >= 1) {
      this.skipOpening();
      return;
    }
    // Con "reducir movimiento" son tres planos fijos con cortes, sin desplazamiento.
    const eased = reduceMotion ? ([0, 0.5, 1][cue] ?? 1) : progress * progress * (3 - 2 * progress);
    this.#camera.position.copy(this.#openingPositions.getPoint(eased));
    this.#camera.lookAt(this.#openingTargets.getPoint(eased));
  }

  /** Menú principal: la cámara avanza muy lento por el pasillo frío; al fondo, algo espera. */
  #updateMenu(time: number, reduceMotion: boolean): void {
    const t = reduceMotion ? 20 : time;
    const z = -5.8 + 3.0 * Math.sin(t * 0.06);
    this.#camera.position.set(0.12 * Math.sin(t * 0.11), 1.62, z);
    this.#camera.lookAt(0.35 * Math.sin(t * 0.045), 1.32, z - 6);
    this.#figure.place(new THREE.Vector3(0, 0, -13.8), this.#camera.position);
    this.#figure.group.visible = true;
    this.#figure.setRevealed(true);
    this.#figure.watch(this.#camera.position);
  }

  #closedDoors(state: GameViewState): ReadonlySet<DoorSide> {
    const closed = new Set<DoorSide>();
    if (state.night.doors.left) closed.add('left');
    if (state.night.doors.right) closed.add('right');
    return closed;
  }

  #bindInput(): void {
    const canvas = this.#renderer.domElement;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (event) => {
      const state = this.#controller.store.state;
      const walking = state.phase === 'playing' && !state.session.player.seated;
      canvas.setPointerCapture(event.pointerId);
      if (
        event.pointerType === 'touch' &&
        walking &&
        event.clientX < canvas.clientWidth * 0.4 &&
        this.#stickPointer === null
      ) {
        this.#stickPointer = event.pointerId;
        this.#stickOrigin = { x: event.clientX, y: event.clientY };
        this.#callbacks.onStick({ x: event.clientX, y: event.clientY, dx: 0, dy: 0 });
        return;
      }
      this.#lookPointer = event.pointerId;
      this.#lookLast = { x: event.clientX, y: event.clientY };
      this.#down = { x: event.clientX, y: event.clientY };
    });
    canvas.addEventListener('pointermove', (event) => {
      if (event.pointerId === this.#stickPointer) {
        let dx = event.clientX - this.#stickOrigin.x;
        let dy = event.clientY - this.#stickOrigin.y;
        const length = Math.hypot(dx, dy);
        if (length > STICK_RADIUS_PX) {
          dx = (dx / length) * STICK_RADIUS_PX;
          dy = (dy / length) * STICK_RADIUS_PX;
        }
        this.#stick = { x: dx / STICK_RADIUS_PX, z: -dy / STICK_RADIUS_PX };
        this.#callbacks.onStick({ ...this.#stickOrigin, dx, dy });
        return;
      }
      if (event.pointerId !== this.#lookPointer) {
        canvas.style.cursor = this.#pick(event.clientX, event.clientY) ? 'pointer' : '';
        return;
      }
      const dx = event.clientX - this.#lookLast.x;
      const dy = event.clientY - this.#lookLast.y;
      this.#lookLast = { x: event.clientX, y: event.clientY };
      const state = this.#controller.store.state;
      if (state.night.monitorOpen) return;
      if (state.session.player.seated) {
        this.#seatTarget = THREE.MathUtils.clamp(
          this.#seatTarget + dx * DRAG_SENSITIVITY,
          -YAW_LIMIT,
          YAW_LIMIT,
        );
      } else {
        this.#yaw -= dx * LOOK_SENSITIVITY;
        this.#pitch = THREE.MathUtils.clamp(
          this.#pitch - dy * LOOK_SENSITIVITY * 0.8,
          PITCH_DOWN,
          PITCH_UP,
        );
      }
    });
    const release = (event: PointerEvent, cancelled: boolean): void => {
      if (event.pointerId === this.#stickPointer) {
        this.#stickPointer = null;
        this.#stick = { x: 0, z: 0 };
        this.#callbacks.onStick(null);
        return;
      }
      if (event.pointerId !== this.#lookPointer) return;
      this.#lookPointer = null;
      const down = this.#down;
      this.#down = null;
      if (cancelled || !down) return;
      if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > CLICK_SLOP_PX) return;
      const action = this.#pick(event.clientX, event.clientY);
      if (action) this.#perform(action);
    };
    canvas.addEventListener('pointerup', (event) => release(event, false));
    canvas.addEventListener('pointercancel', (event) => release(event, true));
    const typing = (event: KeyboardEvent): boolean =>
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLSelectElement ||
      event.target instanceof HTMLTextAreaElement;
    window.addEventListener('keydown', (event) => {
      if (!typing(event)) this.#keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => this.#keys.delete(event.code));
    window.addEventListener('blur', () => this.#keys.clear());
  }

  /** Objeto tocable bajo el puntero y al alcance del operador. */
  #pick(clientX: number, clientY: number): StationAction | null {
    const state = this.#controller.store.state;
    if (state.phase !== 'playing' || state.session.player.seated) return null;
    const rect = this.#renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    return this.#hitAt(pointer)?.action ?? null;
  }

  #hitAt(pointer: THREE.Vector2): { action: StationAction; object: THREE.Object3D } | null {
    this.#raycaster.setFromCamera(pointer, this.#camera);
    for (const hit of this.#raycaster.intersectObjects([...this.#stations.pickables], false)) {
      const reach = Math.hypot(hit.point.x - this.#position.x, hit.point.z - this.#position.z);
      const action = hit.object.userData['action'] as StationAction | undefined;
      if (reach <= REACH && action) return { action, object: hit.object };
    }
    return null;
  }

  #perform(action: StationAction): void {
    const controller = this.#controller;
    switch (action.kind) {
      case 'tile':
        controller.pressTile(action.rack);
        break;
      case 'slot':
        controller.pressSlot(action.rack, action.level);
        break;
      case 'ats':
        controller.pressAts(action.mode);
        break;
      case 'circuit': {
        const on = controller.store.state.session.power.circuitsOn[action.id] !== false;
        controller.pressCircuit(action.id, !on);
        break;
      }
      case 'sit':
        this.#route = null;
        controller.sit();
        break;
      case 'door':
        controller.toggleDoor(action.side);
        break;
      case 'cable':
        controller.connectCable();
        break;
      case 'measure':
        controller.measureThermal();
        break;
      case 'logbook':
        controller.registerAtGate();
        break;
    }
  }

  #resize(): void {
    const width = Math.max(1, this.#container.clientWidth);
    const height = Math.max(1, this.#container.clientHeight);
    this.#renderer.setSize(width, height);
    this.#composer.setSize(width, height);
    resizeAtmosphere(this.#atmosphere, width, height);
    const aspect = width / height;
    for (const camera of [this.#camera, ...this.#world.cameras.values()]) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
  }

  /** Teclado (WASD o flechas) y palanca táctil, relativos a hacia dónde mira la cámara. */
  #manualInput(): Point {
    const keys = this.#keys;
    const ahead =
      Number(keys.has('KeyW') || keys.has('ArrowUp')) -
      Number(keys.has('KeyS') || keys.has('ArrowDown'));
    const side = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    return { x: side + this.#stick.x, z: ahead + this.#stick.z };
  }

  #updateWalking(delta: number, state: GameViewState): void {
    const closed = this.#closedDoors(state);
    if (this.#keys.has('ArrowLeft')) this.#yaw += KEY_TURN_SPEED * delta;
    if (this.#keys.has('ArrowRight')) this.#yaw -= KEY_TURN_SPEED * delta;
    const input = this.#manualInput();
    let direction: Point | null = null;
    let speed = 0;
    if (input.x !== 0 || input.z !== 0) {
      this.#route = null;
      const ahead = forward(this.#yaw);
      const right = { x: Math.cos(this.#yaw), z: -Math.sin(this.#yaw) };
      const x = ahead.x * input.z + right.x * input.x;
      const z = ahead.z * input.z + right.z * input.x;
      const length = Math.hypot(x, z);
      direction = { x: x / length, z: z / length };
      const running = this.#keys.has('ShiftLeft') || this.#keys.has('ShiftRight');
      speed = (running ? RUN_SPEED : WALK_SPEED) * Math.min(1, length);
    } else if (this.#route) {
      const target = this.#route[0];
      if (target) {
        const dx = target.x - this.#position.x;
        const dz = target.z - this.#position.z;
        const distance = Math.hypot(dx, dz);
        if (distance < 0.18) {
          this.#route.shift();
        } else {
          direction = { x: dx / distance, z: dz / distance };
          speed = Math.min(AUTO_SPEED, distance / Math.max(delta, 1e-3));
          // La cámara acompaña el recorrido.
          this.#yaw = angleTowards(this.#yaw, Math.atan2(-dx, -dz), delta * 2.5);
        }
      }
      if (this.#route.length === 0) {
        const arrivedAt = this.#routeDestination;
        this.#route = null;
        this.#routeDestination = null;
        if (arrivedAt === 'noc') this.#controller.sit();
      }
    }

    const previous = this.#position;
    if (direction && speed > 0) {
      const next = {
        x: previous.x + direction.x * speed * delta,
        z: previous.z + direction.z * speed * delta,
      };
      // Si una puerta se cerró encima del operador, se le deja salir del vano.
      const blocking = canStand(previous, BODY_RADIUS, closed) ? closed : NO_DOORS;
      this.#position = slide(previous, next, BODY_RADIUS, blocking);
      this.#bodyYaw = angleTowards(
        this.#bodyYaw,
        Math.atan2(-direction.x, -direction.z),
        delta * 10,
      );
    }
    const moved = Math.hypot(this.#position.x - previous.x, this.#position.z - previous.z);
    this.#speed = delta > 0 ? moved / delta : 0;
    this.#stepDistance += moved;
    if (this.#stepDistance >= STEP_LENGTH) {
      this.#stepDistance = 0;
      this.#callbacks.onStep();
    }
    if (this.#mode === 'first') this.#bodyYaw = this.#yaw;

    const zone = zoneAt(this.#position);
    if (zone && zone !== this.#zone) {
      this.#zone = zone;
      this.#controller.enterZone(zone);
    }
    this.#updateFocus(state);
  }

  /** Qué puede usar el operador: lo que mira (al alcance) o lo que tiene al lado. */
  #updateFocus(state: GameViewState): void {
    const hit = this.#hitAt(new THREE.Vector2(0, 0));
    let target = hit?.action ?? null;
    // Un marco fino encuadra lo que se va a usar.
    this.#focusFrame.visible = hit !== null;
    if (hit) {
      const box = new THREE.Box3().setFromObject(hit.object);
      box.getCenter(this.#focusFrame.position);
      const size = box.getSize(new THREE.Vector3());
      this.#focusFrame.scale.set(size.x + 0.05, size.y + 0.05, size.z + 0.05);
    }
    if (!target) {
      const near = (point: Point, radius: number): boolean =>
        Math.hypot(point.x - this.#position.x, point.z - this.#position.z) < radius;
      if (this.#zone === 'noc' && near(SEAT, 1.0)) target = { kind: 'sit' };
      else if (this.#zone === 'noc' && near(DOOR_SPOTS.left, 0.9))
        target = { kind: 'door', side: 'left' };
      else if (this.#zone === 'noc' && near(DOOR_SPOTS.right, 0.9))
        target = { kind: 'door', side: 'right' };
      else if (this.#zone === 'cold-aisle' && !state.session.thermalMeasured)
        target = { kind: 'measure' };
    }
    const key = JSON.stringify(target);
    if (key === this.#focusKey) return;
    this.#focusKey = key;
    this.#focus = target;
    this.#callbacks.onFocus(target);
  }

  #clearFocus(): void {
    this.#focusFrame.visible = false;
    if (this.#focusKey === 'null') return;
    this.#focusKey = 'null';
    this.#focus = null;
    this.#callbacks.onFocus(null);
  }

  #placeWalkingCamera(): void {
    const head = new THREE.Vector3(this.#position.x, EYE_HEIGHT, this.#position.z);
    this.#operator.group.position.set(this.#position.x, 0, this.#position.z);
    this.#operator.group.rotation.y = this.#bodyYaw;
    if (this.#mode === 'first') {
      this.#camera.position.copy(head);
      this.#camera.rotation.set(this.#pitch, this.#yaw, 0);
      return;
    }
    // Tercera persona: detrás y un poco a la derecha del hombro; se acerca si choca con una pared.
    const ahead = new THREE.Vector3(
      -Math.sin(this.#yaw) * Math.cos(this.#pitch),
      Math.sin(this.#pitch),
      -Math.cos(this.#yaw) * Math.cos(this.#pitch),
    );
    const right = new THREE.Vector3(Math.cos(this.#yaw), 0, -Math.sin(this.#yaw));
    const pivot = new THREE.Vector3(this.#position.x, 1.5, this.#position.z);
    const camera = new THREE.Vector3();
    let distance = THIRD_PERSON_DISTANCE;
    for (; distance >= 0.5; distance -= 0.15) {
      camera
        .copy(pivot)
        .addScaledVector(ahead, -distance)
        .addScaledVector(right, 0.5 * (distance / THIRD_PERSON_DISTANCE));
      camera.y += 0.25;
      if (canStand({ x: camera.x, z: camera.z }, 0.12, NO_DOORS)) break;
    }
    // En espacios estrechos (el NOC) la cámara sube y mira por encima del hombro.
    const closeness = 1 - Math.max(0, distance) / THIRD_PERSON_DISTANCE;
    camera.y = THREE.MathUtils.clamp(camera.y + closeness * 0.6, 0.4, 2.8);
    this.#camera.position.copy(camera);
    this.#camera.rotation.set(this.#pitch, this.#yaw, 0);
  }

  #updateFlashlight(on: boolean): void {
    this.#flashlight.intensity = on ? 28 : 0;
    if (!on) return;
    const dirX = -Math.sin(this.#yaw) * Math.cos(this.#pitch);
    const dirZ = -Math.cos(this.#yaw) * Math.cos(this.#pitch);
    this.#flashlight.position.set(
      this.#position.x + dirX * 0.3,
      1.35,
      this.#position.z + dirZ * 0.3,
    );
    this.#flashlight.target.position.set(
      this.#flashlight.position.x + dirX * 4,
      1.35 + Math.sin(this.#pitch) * 4,
      this.#flashlight.position.z + dirZ * 4,
    );
    this.#flashlight.target.updateMatrixWorld();
  }

  #frame(timestamp: number): void {
    this.#timer.update(timestamp);
    const delta = Math.min(this.#timer.getDelta(), 0.1);
    const time = this.#timer.getElapsed();
    this.#adaptQuality(delta, time);
    this.#controller.tick(delta);
    const state = this.#controller.store.state;
    const reduceMotion = state.settings.reduceMotion;
    const { phase } = state;
    const seated = state.session.player.seated;
    const walking = (phase === 'playing' || phase === 'ended') && !seated;

    if (phase === 'intro') {
      this.#updateMenu(time, reduceMotion);
    } else if (phase === 'opening') {
      this.#updateOpening(time, reduceMotion);
    } else if (seated) {
      if (!this.#wasSeated) this.#resetToSeat();
      // Libre albedrío: avanzar (W o flecha arriba) levanta al operador del escritorio.
      const wantsToWalk = ['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'].some((key) =>
        this.#keys.has(key),
      );
      if (phase === 'playing' && !this.#locked && wantsToWalk) this.#controller.stand();
      if (!state.night.monitorOpen && phase === 'playing') {
        if (this.#keys.has('ArrowLeft')) this.#seatTarget += KEY_TURN_SPEED * delta;
        if (this.#keys.has('ArrowRight')) this.#seatTarget -= KEY_TURN_SPEED * delta;
        this.#seatTarget = THREE.MathUtils.clamp(this.#seatTarget, -YAW_LIMIT, YAW_LIMIT);
      }
      const smoothing = reduceMotion ? 1 : Math.min(1, delta * 8);
      this.#seatYaw += (this.#seatTarget - this.#seatYaw) * smoothing;
      if (this.#endedAt < 0) {
        this.#camera.position.copy(this.#world.seat);
        this.#camera.rotation.set(0, this.#seatYaw, 0);
      }
    } else {
      if (this.#wasSeated) {
        // Se levanta junto al asiento, mirando al escritorio.
        this.#position = SEAT;
        this.#bodyYaw = 0;
        this.#yaw = 0;
        this.#pitch = -0.08;
      }
      if (phase === 'playing' && !this.#locked) this.#updateWalking(delta, state);
      if (this.#endedAt < 0) this.#placeWalkingCamera();
    }
    if (phase === 'playing' || phase === 'opening' || phase === 'intro') this.#wasSeated = seated;
    if (!walking || phase !== 'playing') this.#clearFocus();

    this.#operator.group.visible = walking && this.#mode === 'third' && this.#endedAt < 0;
    this.#operator.update(delta, walking ? this.#speed : 0, reduceMotion);
    this.#updateFlashlight(walking && phase === 'playing');
    if (phase !== 'intro') this.#syncWorld(state, walking);
    this.#syncStations(state);
    this.#world.update(time, delta, reduceMotion);
    this.#figure.update(time, delta, reduceMotion);

    const cctv = phase === 'playing' && state.night.monitorOpen;
    const camera = cctv ? this.#world.cameras.get(state.night.camera) : undefined;
    this.#renderPass.camera = camera ?? this.#camera;
    this.#renderer.toneMappingExposure = camera
      ? CCTV_EXPOSURE
      : phase === 'intro'
        ? MENU_EXPOSURE
        : phase === 'opening'
          ? OPENING_EXPOSURE
          : PLAYER_EXPOSURE;
    if (cctv && (state.night.camera !== this.#lastCamera || !this.#lastMonitor)) {
      this.#static = reduceMotion ? 0 : 1;
    }
    this.#lastCamera = state.night.camera;
    this.#lastMonitor = cctv;
    this.#static = Math.max(0, this.#static - delta * 4);

    // Oscuridad: en el menú, penumbra; jugando, la tensión del turno (tareas descuidadas).
    const darkness =
      phase === 'intro' ? 0.6 : phase === 'opening' ? 0.15 : state.session.shift.dread;
    const look = atmosphereFor(darkness, { reduceMotion, blackout: state.night.blackout });
    this.#world.setDread(darkness, flicker(time, look.flickerDepth));
    this.#updateBeacon(state, walking, time, reduceMotion);
    // Cerca del límite ya casi no se ve nada; al llegar, el turno se pierde.
    const nightfall = phase === 'playing' ? Math.min(1, Math.max(0, (darkness - 0.82) / 0.18)) : 0;
    const fade = Math.max(this.#ending(state, time, reduceMotion), nightfall * 0.96);
    applyAtmosphere(this.#atmosphere, time, {
      mode: cctv ? 1 : 0,
      noise: cctv ? 0.07 : look.noise,
      vignette: cctv ? 0.6 : look.vignette,
      staticAmount: this.#static,
      fade,
      desaturate: cctv ? 0 : look.desaturate,
      tint: cctv ? 0 : look.tint,
      pulse: cctv ? 0 : look.pulseDepth,
      beat: heartbeatEnvelope(time, look.heartbeatBpm),
    });
    if (this.#light) this.#renderer.render(this.#world.scene, this.#renderPass.camera);
    else this.#composer.render(delta);
  }

  #updateBeacon(state: GameViewState, walking: boolean, time: number, reduceMotion: boolean): void {
    const target = state.phase === 'playing' ? this.#guide : null;
    const spot = target ? GUIDE_SPOTS[target] : null;
    const seatedAtDesk = target === 'desk' && state.session.player.seated;
    const near =
      spot !== null &&
      walking &&
      Math.hypot(spot.x - this.#position.x, spot.z - this.#position.z) < 0.9;
    this.#beacon.visible = spot !== null && !seatedAtDesk && !near;
    if (!spot) return;
    this.#beacon.position.set(spot.x, 0, spot.z);
    // Respira lento (menos de un ciclo por segundo), sin destellos.
    this.#beaconMaterial.opacity = reduceMotion ? 0.35 : 0.28 + 0.12 * Math.sin(time * 2.4);
  }

  /** Paneles, baldosas, palancas, ATS y el cable del rack D3 siguen al estado. */
  #syncStations(state: GameViewState): void {
    const { session } = state;
    const content = this.#controller.content;
    this.#stations.syncCable(session.backup.linkUp);
    this.#stations.syncLogbook(session.player.registered);
    if (
      this.#thermalRow !== session.thermalRow ||
      this.#thermalMeasured !== session.thermalMeasured
    ) {
      this.#thermalRow = session.thermalRow;
      this.#thermalMeasured = session.thermalMeasured;
      this.#stations.syncThermal(thermalView(session, content));
    }
    const source = powerSource(session.power);
    const atsKey = `${session.power.atsMode}|${source}`;
    if (this.#circuitsOn !== session.power.circuitsOn || this.#atsKey !== atsKey) {
      this.#circuitsOn = session.power.circuitsOn;
      this.#atsKey = atsKey;
      this.#stations.syncElectrical(circuitViews(session, content), session.power.atsMode, source);
    }
  }

  #syncWorld(state: GameViewState, walking: boolean): void {
    const { night } = state;
    this.#world.setDoor('left', night.doors.left);
    this.#world.setDoor('right', night.doors.right);
    this.#world.setDoorLight('left', night.lights.left);
    this.#world.setDoorLight('right', night.lights.right);
    const { power } = state.session;
    this.#world.setPower({
      officeLights: power.circuitsOn['office-lights'] !== false,
      emergency: powerSource(power) !== 'utility',
      blackout: night.blackout,
    });

    if (this.#endedAt >= 0 && state.session.status === 'lost' && state.settings.scares) return;
    const room = this.#params.rooms.find((candidate) => candidate.id === night.threatRoom);
    const spot = this.#world.anchors.get(night.threatRoom);
    if (!room || !spot) return;
    this.#figure.place(spot.position, spot.faces);
    // Con luz la figura duerme y no se ve: solo aparece cuando la oscuridad avanza.
    this.#figure.group.visible = state.session.shift.dread >= THREAT_AWAKE_DREAD || night.blackout;
    // Fuera del NOC no hay puertas: si la figura está en la misma zona, se ve y te mira.
    const sameZone = walking && night.threatRoom === state.session.player.location;
    const litDoor = room.door !== null && night.lights[room.door];
    this.#figure.setRevealed(night.monitorOpen || litDoor || sameZone);
    const watchedCamera = room.camera ? this.#world.cameras.get(room.camera) : undefined;
    if (night.monitorOpen && room.camera === night.camera && watchedCamera) {
      this.#figure.watch(watchedCamera.position);
    } else if (sameZone) {
      this.#figure.watch(new THREE.Vector3(this.#position.x, EYE_HEIGHT, this.#position.z));
    } else if (room.door !== null) {
      this.#figure.watch(this.#world.seat);
    } else {
      this.#figure.watch(null);
    }
  }

  /** Secuencia final: susto (si está activado) o fundido a negro; amanecer si ganas. */
  #ending(state: GameViewState, time: number, reduceMotion: boolean): number {
    if (state.phase !== 'ended') {
      this.#endedAt = -1;
      return 0;
    }
    const lost = state.session.status === 'lost';
    if (this.#endedAt < 0) {
      this.#endedAt = time;
      this.#scareBase.copy(this.#camera.position);
      if (lost && state.settings.scares) this.#placeScare(state);
    }
    const elapsed = time - this.#endedAt;
    if (lost && state.settings.scares) {
      const base = this.#scareBase;
      if (!reduceMotion && elapsed < 0.8) {
        this.#camera.position.set(
          base.x + (Math.random() - 0.5) * 0.04,
          base.y + (Math.random() - 0.5) * 0.04,
          base.z,
        );
      } else {
        this.#camera.position.copy(base);
      }
      return elapsed < SCARE_SECONDS ? 0 : Math.min(1, (elapsed - SCARE_SECONDS) / 0.4);
    }
    return Math.min(1, elapsed / FADE_SECONDS);
  }

  /** La figura aparece de golpe frente al jugador: por la puerta del NOC o donde camina. */
  #placeScare(state: GameViewState): void {
    let eye: THREE.Vector3;
    let yaw: number;
    if (state.session.player.seated) {
      const room = this.#params.rooms.find((candidate) => candidate.id === state.night.threatRoom);
      const side: DoorSide = room?.door ?? 'left';
      this.#seatYaw = side === 'left' ? DOOR_YAW : -DOOR_YAW;
      this.#seatTarget = this.#seatYaw;
      eye = this.#world.seat.clone();
      yaw = this.#seatYaw;
    } else {
      eye = new THREE.Vector3(this.#position.x, EYE_HEIGHT, this.#position.z);
      yaw = this.#bodyYaw;
    }
    this.#camera.position.copy(eye);
    this.#camera.rotation.set(0, yaw, 0);
    this.#scareBase.copy(eye);
    const ahead = forward(yaw);
    const position = new THREE.Vector3(eye.x + ahead.x * 0.75, 0, eye.z + ahead.z * 0.75);
    this.#figure.place(position, eye);
    this.#figure.group.rotateX(-0.28);
    this.#figure.setRevealed(true);
    this.#figure.watch(eye);
  }
}
