import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { atmosphereFor, flicker, heartbeatEnvelope } from '../app/atmosphere';
import type { GameViewState, SessionController } from '../app/session-controller';
import { powerSource } from '../sim/power';
import type { DoorSide, NightParams } from '../sim/night';
import { applyAtmosphere, createAtmospherePass, resizeAtmosphere } from './atmosphere-pass';
import { buildThreatFigure, type ThreatFigure } from './threat-figure';
import { buildWorld, type World } from './world';

const YAW_LIMIT = 1.3;
const DOOR_YAW = 1.15;
const KEY_TURN_SPEED = 1.8;
const DRAG_SENSITIVITY = 0.005;
const SCARE_SECONDS = 1.4;
const FADE_SECONDS = 1.6;
/** Las cámaras de seguridad ven con infrarrojo: más exposición que el ojo del jugador. */
const PLAYER_EXPOSURE = 1.25;
const CCTV_EXPOSURE = 3.4;
const MAX_PIXEL_RATIO = 1.5;
const QUALITY_STEPS = [1, 0.75, 0.5] as const;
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

interface OpeningRun {
  readonly startedAt: number;
  readonly onCue: (index: number) => void;
  readonly onDone: () => void;
  cue: number;
}
const SLOW_FRAME_MS = 28;
const FAST_FRAME_MS = 14;

/**
 * Vista 3D de la noche: dibuja el estado del controlador y traduce el arrastre del dedo
 * o del ratón en giros de la cabeza del jugador. No contiene reglas del juego.
 */
export class NightView {
  readonly #controller: SessionController;
  readonly #params: NightParams;
  readonly #container: HTMLElement;
  readonly #renderer: THREE.WebGLRenderer;
  readonly #composer: EffectComposer;
  readonly #renderPass: RenderPass;
  readonly #atmosphere = createAtmospherePass();
  readonly #world: World;
  readonly #figure: ThreatFigure;
  readonly #player: THREE.PerspectiveCamera;
  readonly #timer = new THREE.Timer();
  readonly #pressed = new Set<string>();
  #yaw = 0;
  #targetYaw = 0;
  #dragX: number | null = null;
  #lastCamera = '';
  #lastMonitor = false;
  #static = 0;
  #endedAt = -1;
  #quality = 0;
  #frameSeconds = 0;
  #frames = 0;
  #qualityCheckAt = 2;
  #opening: OpeningRun | null = null;
  #openingRequest: Omit<OpeningRun, 'startedAt' | 'cue'> | null = null;
  readonly #openingPositions = new THREE.CatmullRomCurve3(OPENING_PATH.map(([p]) => p.clone()));
  readonly #openingTargets = new THREE.CatmullRomCurve3(OPENING_PATH.map(([, l]) => l.clone()));

  constructor(container: HTMLElement, controller: SessionController) {
    this.#container = container;
    this.#controller = controller;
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
    this.#figure = buildThreatFigure();
    this.#world.scene.add(this.#figure.group);
    for (const room of this.#params.rooms) {
      if (!this.#world.anchors.has(room.id))
        throw new Error(`La sala ${room.id} no tiene lugar en el mundo 3D`);
      if (room.camera && !this.#world.cameras.has(room.camera)) {
        throw new Error(`La cámara ${room.camera} no existe en el mundo 3D`);
      }
    }

    this.#player = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 60);
    this.#player.position.copy(this.#world.seat);
    this.#composer = new EffectComposer(this.#renderer);
    this.#composer.setPixelRatio(this.#pixelRatio());
    this.#renderPass = new RenderPass(this.#world.scene, this.#player);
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
    return Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO) * (QUALITY_STEPS[this.#quality] ?? 1);
  }

  /**
   * Resolución adaptativa: si el equipo no sostiene los cuadros por segundo, se dibuja
   * a menor resolución interna en vez de ir lento (celulares modestos).
   */
  #adaptQuality(delta: number, time: number): void {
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
    this.#resetSeat();
    done?.();
  }

  #resetSeat(): void {
    this.#player.position.copy(this.#world.seat);
    this.#yaw = 0;
    this.#targetYaw = 0;
    this.#player.rotation.set(0, 0, 0);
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
    this.#player.position.copy(this.#openingPositions.getPoint(eased));
    this.#player.lookAt(this.#openingTargets.getPoint(eased));
  }

  /** Gira la vista hacia una puerta (lo usan los atajos y los botones de luz). */
  lookAt(side: DoorSide | 'center'): void {
    this.#targetYaw = side === 'left' ? DOOR_YAW : side === 'right' ? -DOOR_YAW : 0;
  }

  #bindInput(): void {
    const canvas = this.#renderer.domElement;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (event) => {
      this.#dragX = event.clientX;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (this.#dragX === null || this.#controller.store.state.night.monitorOpen) return;
      this.#targetYaw = THREE.MathUtils.clamp(
        this.#targetYaw + (event.clientX - this.#dragX) * DRAG_SENSITIVITY,
        -YAW_LIMIT,
        YAW_LIMIT,
      );
      this.#dragX = event.clientX;
    });
    const release = (): void => {
      this.#dragX = null;
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    window.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') this.#pressed.add(event.key);
    });
    window.addEventListener('keyup', (event) => this.#pressed.delete(event.key));
  }

  #resize(): void {
    const width = Math.max(1, this.#container.clientWidth);
    const height = Math.max(1, this.#container.clientHeight);
    this.#renderer.setSize(width, height);
    this.#composer.setSize(width, height);
    resizeAtmosphere(this.#atmosphere, width, height);
    const aspect = width / height;
    for (const camera of [this.#player, ...this.#world.cameras.values()]) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
  }

  #frame(timestamp: number): void {
    this.#timer.update(timestamp);
    const delta = Math.min(this.#timer.getDelta(), 0.1);
    const time = this.#timer.getElapsed();
    this.#adaptQuality(delta, time);
    this.#controller.tick(delta);
    const state = this.#controller.store.state;
    const reduceMotion = state.settings.reduceMotion;
    const opening = state.phase === 'opening';
    if (opening) this.#updateOpening(time, reduceMotion);

    if (!opening && !state.night.monitorOpen && state.phase === 'playing') {
      if (this.#pressed.has('ArrowLeft')) this.#targetYaw += KEY_TURN_SPEED * delta;
      if (this.#pressed.has('ArrowRight')) this.#targetYaw -= KEY_TURN_SPEED * delta;
      this.#targetYaw = THREE.MathUtils.clamp(this.#targetYaw, -YAW_LIMIT, YAW_LIMIT);
    }
    if (!opening) {
      const smoothing = reduceMotion ? 1 : Math.min(1, delta * 8);
      this.#yaw += (this.#targetYaw - this.#yaw) * smoothing;
      this.#player.rotation.set(0, this.#yaw, 0);
    }

    this.#syncWorld(state);
    this.#world.update(time, delta, reduceMotion);
    this.#figure.update(time, delta, reduceMotion);

    const cctv = state.phase === 'playing' && state.night.monitorOpen;
    const camera = cctv ? this.#world.cameras.get(state.night.camera) : undefined;
    this.#renderPass.camera = camera ?? this.#player;
    this.#renderer.toneMappingExposure = camera ? CCTV_EXPOSURE : PLAYER_EXPOSURE;
    if (cctv && (state.night.camera !== this.#lastCamera || !this.#lastMonitor)) {
      this.#static = reduceMotion ? 0 : 1;
    }
    this.#lastCamera = state.night.camera;
    this.#lastMonitor = cctv;
    this.#static = Math.max(0, this.#static - delta * 4);

    const fade = this.#ending(state, time, reduceMotion);
    const look = atmosphereFor(opening ? 0 : state.session.shift.dread, {
      reduceMotion,
      blackout: state.night.blackout,
    });
    this.#world.setDread(look.fogDensity, flicker(time, look.flickerDepth));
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
    this.#composer.render(delta);
  }

  #syncWorld(state: GameViewState): void {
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

    if (this.#endedAt >= 0 && night.status === 'lost' && state.settings.scares) return;
    const room = this.#params.rooms.find((candidate) => candidate.id === night.threatRoom);
    const spot = this.#world.anchors.get(night.threatRoom);
    if (!room || !spot) return;
    this.#figure.place(spot.position, spot.faces);
    const litDoor = room.door !== null && night.lights[room.door];
    this.#figure.setRevealed(night.monitorOpen || litDoor);
    const watchedCamera = room.camera ? this.#world.cameras.get(room.camera) : undefined;
    if (night.monitorOpen && room.camera === night.camera && watchedCamera) {
      this.#figure.watch(watchedCamera.position);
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
    if (this.#endedAt < 0) {
      this.#endedAt = time;
      if (state.night.status === 'lost' && state.settings.scares) this.#placeScare(state);
    }
    const elapsed = time - this.#endedAt;
    if (state.night.status === 'lost' && state.settings.scares) {
      if (!reduceMotion && elapsed < 0.8) {
        this.#player.position.set(
          this.#world.seat.x + (Math.random() - 0.5) * 0.04,
          this.#world.seat.y + (Math.random() - 0.5) * 0.04,
          this.#world.seat.z,
        );
      } else {
        this.#player.position.copy(this.#world.seat);
      }
      return elapsed < SCARE_SECONDS ? 0 : Math.min(1, (elapsed - SCARE_SECONDS) / 0.4);
    }
    return Math.min(1, elapsed / FADE_SECONDS);
  }

  #placeScare(state: GameViewState): void {
    const room = this.#params.rooms.find((candidate) => candidate.id === state.night.threatRoom);
    const side: DoorSide = room?.door ?? 'left';
    this.#yaw = side === 'left' ? DOOR_YAW : -DOOR_YAW;
    this.#targetYaw = this.#yaw;
    this.#player.rotation.set(0, this.#yaw, 0);
    const forward = new THREE.Vector3(0, 0, -1).applyEuler(this.#player.rotation);
    const position = this.#world.seat.clone().addScaledVector(forward, 0.75);
    position.y = 0;
    this.#figure.place(position, this.#world.seat);
    this.#figure.group.rotateX(-0.28);
    this.#figure.setRevealed(true);
    this.#figure.watch(this.#world.seat);
  }
}
