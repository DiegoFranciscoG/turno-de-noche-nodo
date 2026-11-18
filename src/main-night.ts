// Solo el subconjunto latino de las fuentes: cubre el español y aligera el sitio.
import '@fontsource/atkinson-hyperlegible-next/latin-400.css';
import '@fontsource/atkinson-hyperlegible-next/latin-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import './styles/night.css';
import * as v from 'valibot';
import nightSfxJson from '../data/audio/night-sfx.json';
import facilityJson from '../data/facility/nodo-tomebamba.json';
import rowMissionJson from '../data/missions/ch01-row-c.json';
import nightJson from '../data/missions/night-01.json';
import difficultiesJson from '../data/shifts/difficulties.json';
import shiftJson from '../data/shifts/shift-01.json';
import ashraeJson from '../data/standards/ashrae-tc99-2021.json';
import nightTextsJson from '../data/ui/night-texts.es.json';
import { buildContent } from './app/content';
import { SessionController, type GameViewState } from './app/session-controller';
import { NightAudio } from './audio/night-audio';
import { NightMissionSchema, NightSfxSchema, NightTextsSchema } from './data/schemas';
import type { NightParams } from './sim/night';
import { decodeSeed, encodeSeed, SEED_SPACE } from './sim/seed';
import { NightView } from './three/night-view';
import { NightHud } from './ui/night-hud';

const FONT_TIMEOUT_MS = 3000;

function randomSeed(): number {
  const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
  return value % SEED_SPACE;
}

async function waitForFonts(): Promise<void> {
  const loads = Promise.all([
    document.fonts.load('700 16px "Atkinson Hyperlegible Next"'),
    document.fonts.load('400 16px "JetBrains Mono"'),
  ]);
  await Promise.race([
    loads,
    new Promise((resolve) => window.setTimeout(resolve, FONT_TIMEOUT_MS)),
  ]);
}

/** Salas desde las que se oyen los pasos: las puertas y las salas conectadas a ellas. */
function audibleRooms(night: NightParams): Set<string> {
  const doors = new Set(night.rooms.filter((room) => room.door).map((room) => room.id));
  const near = new Set(doors);
  for (const edge of night.edges) if (doors.has(edge.to)) near.add(edge.from);
  return near;
}

async function boot(): Promise<void> {
  const { seedPrefix } = v.parse(NightMissionSchema, nightJson);
  const content = buildContent({
    shift: shiftJson,
    difficulties: difficultiesJson,
    night: nightJson,
    facility: facilityJson,
    ashrae: ashraeJson,
    rowMission: rowMissionJson,
  });
  const texts = v.parse(NightTextsSchema, nightTextsJson);
  const sfx = v.parse(NightSfxSchema, nightSfxJson);
  await waitForFonts();

  const fromUrl = new URLSearchParams(window.location.search).get('semilla');
  const seed = (fromUrl ? decodeSeed(fromUrl, seedPrefix) : null) ?? randomSeed();
  const controller = new SessionController(content, seed, encodeSeed(seed, seedPrefix), {
    scares: true,
    reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    sound: true,
    difficulty: 'operador',
  });
  const viewport = document.getElementById('viewport');
  if (!viewport) throw new Error('Falta #viewport');
  const view = new NightView(viewport, controller);
  const audio = new NightAudio(sfx);

  const hud = new NightHud(texts, controller, {
    onStart: (settings) => {
      audio.start(settings.sound);
      controller.updateSettings(settings);
      controller.start();
    },
    onRetry: () => {
      const next = randomSeed();
      controller.restart(next, encodeSeed(next, seedPrefix));
    },
    onReplay: () => {
      const { seed: same, seedCode } = controller.store.state;
      controller.restart(same, seedCode);
    },
    onLook: (side) => view.lookAt(side),
  });

  // Sonidos y subtítulos según lo que cambió en el estado.
  const near = audibleRooms(content.night);
  let previous: GameViewState = controller.store.state;
  controller.store.subscribe((state) => {
    const before = previous.night;
    const now = state.night;
    previous = state;
    audio.setEnabled(state.settings.sound);
    if (state.phase === 'playing' && before.status === 'playing') {
      if (now.doors.left !== before.doors.left || now.doors.right !== before.doors.right)
        audio.play('door');
      if (now.lights.left !== before.lights.left || now.lights.right !== before.lights.right)
        audio.play('light');
      if (now.monitorOpen && (!before.monitorOpen || now.camera !== before.camera))
        audio.play('static', 0.6);
      if (now.lastMove && now.lastMove !== before.lastMove && near.has(now.lastMove.to)) {
        const atDoor = content.night.rooms.some(
          (room) => room.id === now.lastMove?.to && room.door,
        );
        audio.play('step', atDoor ? 1 : 0.55);
        hud.caption(now.lastMove.to);
      }
      if (now.blackout && !before.blackout) audio.play('blackout');
    }
    if (now.status !== before.status) {
      if (now.status === 'lost')
        audio.play(state.settings.scares ? 'scare' : 'blackout', state.settings.scares ? 1 : 0.5);
      if (now.status === 'won') audio.play('dawn');
    }
  });

  // Atajos de teclado (también hay botones para todo).
  window.addEventListener('keydown', (event) => {
    if (controller.store.state.phase !== 'playing' || event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'q') controller.toggleDoor('left');
    else if (key === 'e') controller.toggleDoor('right');
    else if (key === 'a') {
      view.lookAt('left');
      controller.toggleLight('left');
    } else if (key === 'd') {
      view.lookAt('right');
      controller.toggleLight('right');
    } else if (key === ' ') {
      event.preventDefault();
      controller.toggleMonitor();
    } else if (/^[1-9]$/.test(key)) {
      const camera = `CAM ${key}`;
      if (content.night.rooms.some((room) => room.camera === camera))
        controller.selectCamera(camera);
    }
  });

  view.start();
}

boot().catch((error: unknown) => {
  console.error(error);
  const fatal = document.getElementById('fatal');
  if (fatal) fatal.hidden = false;
});
