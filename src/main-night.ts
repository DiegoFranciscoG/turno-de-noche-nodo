// Solo el subconjunto latino de las fuentes: cubre el español y aligera el sitio.
import '@fontsource/cormorant-garamond/latin-300.css';
import '@fontsource/cormorant-garamond/latin-300-italic.css';
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/jost/latin-300.css';
import '@fontsource/jost/latin-400.css';
import '@fontsource/jost/latin-500.css';
import './styles/night.css';
import * as v from 'valibot';
import nightSfxJson from '../data/audio/night-sfx.json';
import charactersJson from '../data/ui/characters.json';
import facilityJson from '../data/facility/nodo-tomebamba.json';
import rowMissionJson from '../data/missions/ch01-row-c.json';
import nightJson from '../data/missions/night-01.json';
import difficultiesJson from '../data/shifts/difficulties.json';
import shiftJson from '../data/shifts/shift-01.json';
import ashraeJson from '../data/standards/ashrae-tc99-2021.json';
import nightTextsJson from '../data/ui/night-texts.es.json';
import storyJson from '../story/shift-01.ink';
import { atmosphereFor } from './app/atmosphere';
import { buildContent } from './app/content';
import { formatNumber } from './app/format';
import { powerView } from './app/hud-model';
import { shiftReport, type LocationId } from './app/session';
import { SessionController, type GameViewState } from './app/session-controller';
import { NightAudio } from './audio/night-audio';
import {
  CharactersSchema,
  NightMissionSchema,
  NightSfxSchema,
  NightTextsSchema,
} from './data/schemas';
import { browserStorage, loadSave, writeSave, type SaveData } from './save/save-game';
import type { NightParams } from './sim/night';
import { decodeSeed, encodeSeed, SEED_SPACE } from './sim/seed';
import { clockLabel } from './sim/shift';
import { DialogueDirector } from './story/dialogue-director';
import { InkRunner } from './story/ink-runner';
import { NightView } from './three/night-view';
import { DialogueView } from './ui/dialogue-view';
import { GameHud } from './ui/game-hud';

const FONT_TIMEOUT_MS = 3000;
/** Con menos de estos minutos de batería, el UPS pita más seguido. */
const UPS_FAST_BEEP_MINUTES = 15;

function randomSeed(): number {
  const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
  return value % SEED_SPACE;
}

async function waitForFonts(): Promise<void> {
  const loads = Promise.all([
    document.fonts.load('300 16px "Cormorant Garamond"'),
    document.fonts.load('400 16px "Jost"'),
    document.fonts.load('500 16px "Jost"'),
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
  const { characters } = v.parse(CharactersSchema, charactersJson);
  await waitForFonts();

  // Progreso y ajustes guardados en el dispositivo (nada personal).
  const storage = browserStorage();
  let save: SaveData = loadSave(storage).data;
  const shiftId = content.shift.id;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const fromUrl = new URLSearchParams(window.location.search).get('semilla');
  const seed = (fromUrl ? decodeSeed(fromUrl, seedPrefix) : null) ?? randomSeed();
  const controller = new SessionController(content, seed, encodeSeed(seed, seedPrefix), {
    ...save.settings,
    reduceMotion: save.settings.reduceMotion || prefersReducedMotion,
  });
  const viewport = document.getElementById('viewport');
  if (!viewport) throw new Error('Falta #viewport');
  const audio = new NightAudio(sfx);
  // La vista y la interfaz se necesitan entre sí: la vista avisa por estas funciones.
  let hudRef: GameHud | null = null;
  const view = new NightView(viewport, controller, {
    onFocus: (target) => hudRef?.setFocus(target),
    onBlocked: () => hudRef?.toast(texts.texts.blockedTitle, texts.texts.blockedText, 'bad'),
    onStick: (stick) => hudRef?.setStick(stick),
  });

  const hud = new GameHud(
    texts,
    controller,
    {
      onBoot: () => audio.start(controller.store.state.settings.sound),
      onStart: (settings) => {
        audio.start(settings.sound);
        controller.updateSettings(settings);
        save = { ...save, settings };
        writeSave(storage, save);
        controller.beginOpening();
        view.playOpening(
          (index) => hud.openingCue(index),
          () => controller.start(),
        );
      },
      onSkipOpening: () => view.skipOpening(),
      onRetry: () => {
        const next = randomSeed();
        controller.restart(next, encodeSeed(next, seedPrefix));
      },
      onReplay: () => {
        const { seed: same, seedCode } = controller.store.state;
        controller.restart(same, seedCode);
      },
      onLook: (side) => view.lookAt(side),
      onStand: () => controller.stand(),
      onInteract: () => view.interact(),
      onToggleCamera: () => hud.setCameraMode(view.toggleCamera()),
      onWalkTo: (destination) => view.walkTo(destination),
    },
    save.shifts[shiftId]?.bestScore ?? null,
  );
  hudRef = hud;

  // Guion: cada tarea abre su nudo; el reloj del turno se detiene mientras se lee.
  const runner = new InkRunner(storyJson);
  runner.setVariable('limite_max', formatNumber(content.thermal.range.max));
  const dialogueView = new DialogueView(texts.texts.dialogueContinue, characters);
  const pendingKnots: string[] = [];
  let dialogueOpen = false;
  const director = new DialogueDirector(runner, dialogueView, {
    onTag: (key, value) => {
      if (key === 'entrega' && value === 'leida') controller.markHandoverRead();
    },
    onEnd: () => {
      dialogueOpen = false;
      const next = pendingKnots.shift();
      if (next) playKnot(next);
      else controller.setPaused(false);
    },
  });
  function playKnot(knot: string): void {
    dialogueOpen = true;
    controller.setPaused(true);
    director.jumpTo(knot);
  }
  const requestKnot = (knot: string): void => {
    if (dialogueOpen) pendingKnots.push(knot);
    else playKnot(knot);
  };
  /** Epílogo de la mañana: se lee en el informe final, no en la caja de diálogo. */
  const epilogue = (): string[] => {
    runner.goTo('dawn');
    return runner.continueToChoice().map((line) => {
      const name = line.speaker ? characters[line.speaker]?.name : undefined;
      return name ? `${name}: ${line.text}` : line.text;
    });
  };

  /** Guarda el resultado del turno: intentos, mejor puntaje y misiones cumplidas. */
  const recordResult = (state: GameViewState): void => {
    const report = shiftReport(state.session, content);
    const previous = save.shifts[shiftId];
    const completed = report.lines.filter((line) => line.status === 'completed');
    const progress = {
      attempts: (previous?.attempts ?? 0) + 1,
      bestScore: Math.max(previous?.bestScore ?? 0, report.score),
      completedMissions: [
        ...new Set([...(previous?.completedMissions ?? []), ...completed.map((l) => l.missionId)]),
      ],
      survived: (previous?.survived ?? false) || state.session.status === 'won',
    };
    save = { ...save, shifts: { ...save.shifts, [shiftId]: progress } };
    writeSave(storage, save);
    hud.setBestScore(progress.bestScore);
  };

  /** Zona del jugador (fuera del NOC) donde está la amenaza, o null. */
  const hunted = (state: GameViewState): LocationId | null => {
    const { player } = state.session;
    if (player.location === 'noc') return null;
    return state.night.threatRoom === player.location ? player.location : null;
  };

  // Sonidos, subtítulos, alarma del UPS y monitores del NOC según lo que cambió.
  const near = audibleRooms(content.night);
  const log: string[] = [];
  let previous: GameViewState = controller.store.state;
  controller.store.subscribe((state) => {
    const before = previous.night;
    const now = state.night;
    const was = previous;
    previous = state;
    audio.setEnabled(state.settings.sound);
    if (state.phase === 'ended' && was.phase === 'playing') {
      recordResult(state);
      if (state.session.status === 'won') hud.setEpilogue(epilogue());
    }
    if (state.phase === 'playing' && was.phase !== 'playing') {
      pendingKnots.length = 0;
      hud.setEpilogue([]);
    }
    if (state.phase !== 'playing' && state.phase !== 'ended') return;

    const clock = clockLabel(state.session.shift.minute, content.shift.startHour);
    for (const event of state.events) {
      const mission = content.shift.missions.find((m) => m.id === event.missionId);
      if (!mission) continue;
      if (event.type === 'mission-started') {
        audio.play(mission.kind === 'incident' ? 'ring' : 'chime');
        log.unshift(`${clock} ${mission.title}`);
        const knot = mission.id.replaceAll('-', '_');
        // Fuera de la notificación en curso: el diálogo pausa el reloj con otra actualización.
        queueMicrotask(() => requestKnot(knot));
      } else if (event.type === 'mission-completed') {
        audio.play('success');
        log.unshift(`${clock} OK ${mission.title}`);
      } else if (event.type === 'mission-failed') {
        audio.play('fail');
        log.unshift(`${clock} VENCIDA ${mission.title}`);
      }
    }
    log.length = Math.min(log.length, 2);

    const power = powerView(state.session, content);
    const look = atmosphereFor(state.session.shift.dread, {
      reduceMotion: state.settings.reduceMotion,
      blackout: now.blackout,
    });
    audio.setTension(look.droneGain, look.heartbeatBpm, look.heartbeatGain);
    const alarm =
      state.phase !== 'playing' || power.minutesLeft === null
        ? 'off'
        : power.minutesLeft < UPS_FAST_BEEP_MINUTES
          ? 'fast'
          : 'slow';
    audio.setAlarm(alarm);
    audio.update();
    view.setScreens(
      [
        'ENERGÍA',
        texts.texts[
          power.source === 'utility'
            ? 'powerUtility'
            : power.source === 'battery'
              ? 'powerBattery'
              : power.source === 'generator'
                ? 'powerGenerator'
                : 'powerNone'
        ].toUpperCase(),
        `UPS ${formatNumber(power.percent, 0)} %`,
      ],
      ['BITÁCORA', ...log],
    );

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
        hud.roomCaption(now.lastMove.to);
      }
      if (now.blackout && !before.blackout) audio.play('blackout');
      // Fuera del NOC no hay puertas: si la amenaza llega a tu zona, se oye y se avisa.
      const here = hunted(state);
      if (here && !hunted(was)) {
        audio.play('step', 1);
        hud.warnThreat(here);
      }
      if (alarm !== 'off' && was.session.power.utilityOk) hud.caption(texts.texts.upsBeep);
    }
    if (now.status !== before.status) {
      if (now.status === 'lost')
        audio.play(state.settings.scares ? 'scare' : 'blackout', state.settings.scares ? 1 : 0.5);
    }
    if (state.session.status === 'won' && was.session.status !== 'won') audio.play('dawn');
  });

  // Atajos de teclado (también hay botones para todo).
  window.addEventListener('keydown', (event) => {
    const state = controller.store.state;
    if (state.phase === 'opening' && event.key === 'Escape') {
      view.skipOpening();
      return;
    }
    if (state.phase !== 'playing' || event.repeat || dialogueOpen) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)
      return;
    const player = state.session.player;
    const key = event.key.toLowerCase();
    // Caminando: usar lo que está enfrente y cambiar de cámara.
    if (!player.seated) {
      if (key === 'e') view.interact();
      else if (key === 'v') hud.setCameraMode(view.toggleCamera());
      return;
    }
    // Sentado en el escritorio del NOC: puertas, luces, monitor y cámaras.
    if (key === 'r') controller.stand();
    else if (key === 'q') controller.toggleDoor('left');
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
