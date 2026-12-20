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
import facilityJson from '../data/facility/nodo-tomebamba.json';
import rowMissionJson from '../data/missions/ch01-row-c.json';
import nightJson from '../data/missions/night-01.json';
import difficultiesJson from '../data/shifts/difficulties.json';
import chapter0ShiftJson from '../data/shifts/chapter-0.json';
import chapter1ShiftJson from '../data/shifts/chapter-1.json';
import chapter2ShiftJson from '../data/shifts/chapter-2.json';
import chapter3ShiftJson from '../data/shifts/chapter-3.json';
import chapter4ShiftJson from '../data/shifts/chapter-4.json';
import chapter5ShiftJson from '../data/shifts/chapter-5.json';
import chapter6ShiftJson from '../data/shifts/chapter-6.json';
import chapter7ShiftJson from '../data/shifts/chapter-7.json';
import chapter8ShiftJson from '../data/shifts/chapter-8.json';
import practiceShiftJson from '../data/shifts/shift-01.json';
import ashraeJson from '../data/standards/ashrae-tc99-2021.json';
import charactersJson from '../data/ui/characters.json';
import nightTextsJson from '../data/ui/night-texts.es.json';
import voiceLinesJson from '../data/audio/voice-lines.json';
import chaptersJson from '../data/story/chapters.json';
import chapter0StoryJson from '../story/chapters/chapter-0.ink';
import chapter1StoryJson from '../story/chapters/chapter-1.ink';
import chapter2StoryJson from '../story/chapters/chapter-2.ink';
import chapter3StoryJson from '../story/chapters/chapter-3.ink';
import chapter4StoryJson from '../story/chapters/chapter-4.ink';
import chapter5StoryJson from '../story/chapters/chapter-5.ink';
import chapter6StoryJson from '../story/chapters/chapter-6.ink';
import chapter7StoryJson from '../story/chapters/chapter-7.ink';
import chapter8StoryJson from '../story/chapters/chapter-8.ink';
import practiceStoryJson from '../story/shift-01.ink';
import { atmosphereFor } from './app/atmosphere';
import { campaignOptions, chosenOption, doneKnot, missionKnot, stepKnot } from './app/campaign';
import { buildContent } from './app/content';
import { fillTemplate, formatNumber } from './app/format';
import { currentObjective, guideDestination, missionViews, powerView } from './app/hud-model';
import { isIdle, shiftReport, type GameContent, type LocationId } from './app/session';
import { SessionController, type GameViewState } from './app/session-controller';
import { storyVariables } from './app/story-vars';
import { NightAudio } from './audio/night-audio';
import { Narrator } from './audio/voice';
import {
  CharactersSchema,
  NightMissionSchema,
  NightSfxSchema,
  NightTextsSchema,
  VoiceLinesSchema,
} from './data/schemas';
import { ChaptersSchema } from './data/story-schemas';
import { browserStorage, loadSave, writeSave, type SaveData } from './save/save-game';
import type { NightParams } from './sim/night';
import { decodeSeed, encodeSeed, SEED_SPACE } from './sim/seed';
import { clockLabel } from './sim/shift';
import { DialogueDirector, type TagEffects } from './story/dialogue-director';
import { InkRunner } from './story/ink-runner';
import { NightView } from './three/night-view';
import { DialogueView } from './ui/dialogue-view';
import { GameHud } from './ui/game-hud';

/** Turnos que ya se pueden jugar: su hoja de turno, su guion y el nudo que cierra el día. */
interface PlayableShift {
  readonly shift: unknown;
  readonly story: string;
  /** Nudo que se lee en el informe final cuando se sobrevive el turno. */
  readonly closing: string;
}
const PRACTICE_ID = 'shift-01';
const PLAYABLE: Readonly<Record<string, PlayableShift>> = {
  'chapter-0': { shift: chapter0ShiftJson, story: chapter0StoryJson, closing: 'closing' },
  'chapter-1': { shift: chapter1ShiftJson, story: chapter1StoryJson, closing: 'closing' },
  'chapter-2': { shift: chapter2ShiftJson, story: chapter2StoryJson, closing: 'closing' },
  'chapter-3': { shift: chapter3ShiftJson, story: chapter3StoryJson, closing: 'closing' },
  'chapter-4': { shift: chapter4ShiftJson, story: chapter4StoryJson, closing: 'closing' },
  'chapter-5': { shift: chapter5ShiftJson, story: chapter5StoryJson, closing: 'closing' },
  'chapter-6': { shift: chapter6ShiftJson, story: chapter6StoryJson, closing: 'closing' },
  'chapter-7': { shift: chapter7ShiftJson, story: chapter7StoryJson, closing: 'closing' },
  'chapter-8': { shift: chapter8ShiftJson, story: chapter8StoryJson, closing: 'closing' },
  [PRACTICE_ID]: { shift: practiceShiftJson, story: practiceStoryJson, closing: 'dawn' },
};

const FONT_TIMEOUT_MS = 3000;
/** Con menos de estos minutos de batería, el UPS pita más seguido. */
const UPS_FAST_BEEP_MINUTES = 15;
/** La voz avisa una vez cuando la luz baja de la mitad. */
const DARKNESS_WARNING = 0.5;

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

/** Salas desde las que se oyen los pasos de la amenaza: las puertas y las salas vecinas. */
function audibleRooms(night: NightParams): Set<string> {
  const doors = new Set(night.rooms.filter((room) => room.door).map((room) => room.id));
  const near = new Set(doors);
  for (const edge of night.edges) if (doors.has(edge.to)) near.add(edge.from);
  return near;
}

async function boot(): Promise<void> {
  const { seedPrefix } = v.parse(NightMissionSchema, nightJson);
  // Mismo edificio para todos los turnos; cambia la hoja de turno. Todo se valida al arrancar.
  const building = {
    difficulties: difficultiesJson,
    night: nightJson,
    facility: facilityJson,
    ashrae: ashraeJson,
    rowMission: rowMissionJson,
  };
  const contents = new Map<string, GameContent>(
    Object.entries(PLAYABLE).map(([id, entry]) => [
      id,
      buildContent({ ...building, shift: entry.shift }),
    ]),
  );
  const contentOf = (id: string): GameContent => {
    const found = contents.get(id);
    if (!found) throw new RangeError(`Turno desconocido: ${id}`);
    return found;
  };
  const playableOf = (id: string): PlayableShift => {
    const found = PLAYABLE[id];
    if (!found) throw new RangeError(`Turno desconocido: ${id}`);
    return found;
  };
  const texts = v.parse(NightTextsSchema, nightTextsJson);
  const t = texts.texts;
  const sfx = v.parse(NightSfxSchema, nightSfxJson);
  const { characters } = v.parse(CharactersSchema, charactersJson);
  const { chapters } = v.parse(ChaptersSchema, chaptersJson);
  const options = campaignOptions(
    chapters,
    new Set(contents.keys()),
    { id: PRACTICE_ID, title: contentOf(PRACTICE_ID).shift.title },
    t.chapterLabel,
  );
  await waitForFonts();

  // Progreso y ajustes guardados en el dispositivo (nada personal).
  const storage = browserStorage();
  let save: SaveData = loadSave(storage).data;
  let current = chosenOption(options, save.settings.shift);
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const query = new URLSearchParams(window.location.search);
  const fromUrl = query.get('semilla');
  const seed = (fromUrl ? decodeSeed(fromUrl, seedPrefix) : null) ?? randomSeed();
  const controller = new SessionController(
    contentOf(current.id),
    seed,
    encodeSeed(seed, seedPrefix),
    {
      ...save.settings,
      reduceMotion: save.settings.reduceMotion || prefersReducedMotion,
      shift: current.id,
    },
  );
  const viewport = document.getElementById('viewport');
  if (!viewport) throw new Error('Falta #viewport');
  const audio = new NightAudio(sfx);
  const narrator = new Narrator(v.parse(VoiceLinesSchema, voiceLinesJson).lines);
  narrator.setEnabled(save.settings.voice);

  // La vista y la interfaz se necesitan entre sí: la vista avisa por estas funciones.
  let hudRef: GameHud | null = null;
  const view = new NightView(
    viewport,
    controller,
    {
      onFocus: (target) => hudRef?.setFocus(target),
      onBlocked: () => hudRef?.toast(t.blockedTitle, t.blockedText, 'bad'),
      onStick: (stick) => hudRef?.setStick(stick),
      onStep: () => audio.play('footstep', 0.55),
    },
    { light: query.has('ligero') },
  );

  /** "Llévame": camina hasta donde se hace el paso que toca ahora. */
  const guide = (): void => {
    const state = controller.store.state;
    const objective = currentObjective(missionViews(state.session, controller.content));
    const target = objective?.step.target;
    if (!target) return;
    const destination = guideDestination(target);
    if (destination === 'noc' && state.session.player.seated) return;
    view.walkTo(destination);
  };

  const hud: GameHud = new GameHud(
    texts,
    controller,
    {
      onBoot: () => {
        audio.start(controller.store.state.settings.sound);
        audio.startMusic();
      },
      onStart: (settings) => {
        audio.start(settings.sound);
        audio.stopMusic();
        narrator.setEnabled(settings.voice);
        controller.updateSettings(settings);
        // El turno elegido en el menú: su hoja de turno y su guion.
        current = chosenOption(options, settings.shift);
        controller.load(contentOf(current.id));
        loadStory(current.id);
        save = { ...save, settings };
        writeSave(storage, save);
        controller.beginOpening();
        view.playOpening(
          (index) => {
            hud.openingCue(index);
            const line = [t.opening1, t.opening2, t.opening3][index];
            if (line) narrator.speak(line);
          },
          () => {
            // Antes de que corra el reloj: la introducción del turno.
            controller.start();
            controller.setPaused(true);
            hud.showBriefing();
            view.setInputLocked(true);
            narrator.speak(hud.briefingTexts().join(' '));
          },
        );
      },
      onBriefingDone: () => {
        hud.hideBriefing();
        view.setInputLocked(false);
        narrator.cancel();
        controller.setPaused(false);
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
      onWalkTo: (destination) => {
        view.walkTo(destination);
      },
      onGuide: guide,
    },
    options,
    Object.fromEntries(Object.entries(save.shifts).map(([id, p]) => [id, p.bestScore])),
  );
  hudRef = hud;

  // Guion: cada tarea abre su nudo; el reloj del turno se detiene mientras se lee.
  // Pistas del misterio: se anotan una vez en el expediente del dispositivo y se avisan.
  const clueText = new Map(
    chapters.flatMap((chapter) => chapter.clues.map((clue) => [clue.id, clue.text] as const)),
  );
  const noteClue = (id: string): void => {
    const textOfClue = clueText.get(id);
    if (!textOfClue) return;
    audio.play('chime', 0.7);
    hud.toast(t.clueNoted, textOfClue, 'info', true);
    if (save.dossier.includes(id)) return;
    save = { ...save, dossier: [...save.dossier, id] };
    writeSave(storage, save);
  };

  const dialogueView = new DialogueView(t.dialogueContinue, characters);
  const pendingKnots: string[] = [];
  let dialogueOpen = false;
  const effects: TagEffects = {
    onTag: (key, value) => {
      if (key === 'entrega' && value === 'leida') controller.markHandoverRead();
      if (key === 'pista') noteClue(value);
    },
    onSay: (line) => narrator.speak(line.text, { speaker: line.speaker }),
    onEnd: () => {
      dialogueOpen = false;
      narrator.cancel();
      const next = pendingKnots.shift();
      if (next) playKnot(next);
      else controller.setPaused(false);
    },
  };
  let runner = new InkRunner(playableOf(current.id).story);
  let director = new DialogueDirector(runner, dialogueView, effects);
  /** Cada turno trae su propio guion. */
  function loadStory(id: string): void {
    runner = new InkRunner(playableOf(id).story);
    director = new DialogueDirector(runner, dialogueView, effects);
    pendingKnots.length = 0;
  }
  function playKnot(knot: string): void {
    dialogueOpen = true;
    controller.setPaused(true);
    // Los valores del guion ({limite_max}…) salen de la partida en curso.
    runner.setVariables(storyVariables(controller.store.state.session, controller.content));
    director.jumpTo(knot);
  }
  const requestKnot = (knot: string): void => {
    if (!runner.hasKnot(knot)) return;
    if (dialogueOpen) pendingKnots.push(knot);
    else playKnot(knot);
  };
  /** Epílogo del fin de turno: se lee en el informe final, no en la caja de diálogo. */
  const epilogue = (): string[] => {
    runner.setVariables(storyVariables(controller.store.state.session, controller.content));
    runner.goTo(playableOf(current.id).closing);
    return runner.continueToChoice().map((line) => {
      const name = line.speaker ? characters[line.speaker]?.name : undefined;
      return name ? `${name}: ${line.text}` : line.text;
    });
  };

  /** Guarda el resultado del turno: intentos, mejor puntaje y misiones cumplidas. */
  const recordResult = (state: GameViewState): void => {
    const report = shiftReport(state.session, controller.content);
    const previous = save.shifts[current.id];
    const completed = report.lines.filter((line) => line.status === 'completed');
    const progress = {
      attempts: (previous?.attempts ?? 0) + 1,
      bestScore: Math.max(previous?.bestScore ?? 0, report.score),
      completedMissions: [
        ...new Set([...(previous?.completedMissions ?? []), ...completed.map((l) => l.missionId)]),
      ],
      survived: (previous?.survived ?? false) || state.session.status === 'won',
    };
    save = { ...save, shifts: { ...save.shifts, [current.id]: progress } };
    writeSave(storage, save);
    hud.setBestScore(current.id, progress.bestScore);
  };

  /** Zona del jugador (fuera del NOC) donde está la amenaza despierta, o null. */
  const hunted = (state: GameViewState): LocationId | null => {
    const { player } = state.session;
    if (player.location === 'noc') return null;
    return state.night.threatRoom === player.location && state.session.shift.dread >= 0.35
      ? player.location
      : null;
  };

  // Sonidos, voz, guía, alarma del UPS y monitores del NOC según lo que cambió.
  const near = audibleRooms(controller.content.night);
  const log: string[] = [];
  let warned = false;
  let previous: GameViewState = controller.store.state;
  controller.store.subscribe((state) => {
    const before = previous.night;
    const now = state.night;
    const was = previous;
    previous = state;
    audio.setEnabled(state.settings.sound);
    narrator.setEnabled(state.settings.voice);
    if (state.phase === 'ended' && was.phase === 'playing') {
      recordResult(state);
      if (state.session.status === 'won') hud.setEpilogue(epilogue());
    }
    if (state.phase === 'playing' && was.phase !== 'playing') {
      pendingKnots.length = 0;
      warned = false;
      hud.setEpilogue([]);
    }
    if (state.phase !== 'playing' && state.phase !== 'ended') return;

    const { shift } = controller.content;
    const clock = clockLabel(state.session.shift.minute, shift.startHour);
    for (const event of state.events) {
      const mission = shift.missions.find((m) => m.id === event.missionId);
      if (!mission) continue;
      if (event.type === 'mission-started') {
        audio.play(mission.kind === 'incident' ? 'ring' : 'chime');
        log.unshift(`${clock} ${mission.title}`);
        const knot = missionKnot(mission.id);
        // Fuera de la notificación en curso: el diálogo pausa el reloj con otra actualización.
        queueMicrotask(() => requestKnot(knot));
      } else if (event.type === 'step-completed') {
        // Un paso puede tener su propio diálogo (por ejemplo, al llegar a la sala eléctrica).
        const knot = stepKnot(mission.id, event.stepId);
        queueMicrotask(() => requestKnot(knot));
      } else if (event.type === 'mission-completed') {
        audio.play('success');
        narrator.speak(fillTemplate(t.voiceCompleted, { title: mission.title }));
        log.unshift(`${clock} OK ${mission.title}`);
        const knot = doneKnot(mission.id);
        queueMicrotask(() => requestKnot(knot));
      } else if (event.type === 'mission-failed') {
        audio.play('fail');
        narrator.speak(fillTemplate(t.voiceFailed, { title: mission.title }));
        log.unshift(`${clock} VENCIDA ${mission.title}`);
      }
    }
    log.length = Math.min(log.length, 2);

    // Sonidos de cada acción sobre los equipos.
    const s = state.session;
    const p = was.session;
    if (s.power.circuitsOn !== p.power.circuitsOn) audio.play('breaker');
    if (s.power.atsMode !== p.power.atsMode) audio.play('switch');
    if (s.thermalRow.tiles !== p.thermalRow.tiles) audio.play('tile');
    if (s.thermalRow.racks !== p.thermalRow.racks) audio.play('panel');
    if (s.thermalMeasured && !p.thermalMeasured) audio.play('measure');
    if (s.backup.linkUp && !p.backup.linkUp) audio.play('cable');
    if (s.player.registered && !p.player.registered) audio.play('click');
    if (s.floorPlan.marked !== p.floorPlan.marked) audio.play('click');

    // Sin tareas en curso el reloj se adelanta: se avisa con texto cada vez que empieza.
    if (state.phase === 'playing' && isIdle(s) && !isIdle(p) && s.shift.minute > 0) {
      hud.caption(t.clockFast);
    }

    // La voz avisa cuando la luz baja de la mitad (una vez por bajada).
    if (state.phase === 'playing' && s.shift.dread >= DARKNESS_WARNING && !warned) {
      warned = true;
      audio.play('warning');
      narrator.speak(t.darknessWarning, { queue: true });
      hud.caption(t.darknessWarning);
    } else if (s.shift.dread < DARKNESS_WARNING - 0.1) {
      warned = false;
    }

    const objective =
      state.phase === 'playing' ? currentObjective(missionViews(s, controller.content)) : null;
    view.setGuide(objective?.step.target ?? null);

    const power = powerView(s, controller.content);
    const look = atmosphereFor(s.shift.dread, {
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
        t[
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
      const awake = s.shift.dread >= 0.35;
      if (awake && now.lastMove && now.lastMove !== before.lastMove && near.has(now.lastMove.to)) {
        const atDoor = controller.content.night.rooms.some(
          (room) => room.id === now.lastMove?.to && room.door,
        );
        audio.play('step', atDoor ? 1 : 0.55);
        hud.roomCaption(now.lastMove.to);
      }
      if (now.blackout && !before.blackout) audio.play('blackout');
      if (alarm !== 'off' && p.power.utilityOk) hud.caption(t.upsBeep);
      // Fuera del NOC no hay puertas: si la amenaza llega a tu zona, se oye y se avisa.
      const here = hunted(state);
      if (here && !hunted(was)) {
        audio.play('step', 1);
        hud.warnThreat(here);
      }
    }
    if (s.status !== p.status && s.status === 'lost') {
      if (s.lossReason === 'darkness') audio.play('blackout');
      else
        audio.play(state.settings.scares ? 'scare' : 'blackout', state.settings.scares ? 1 : 0.5);
    }
    if (s.status === 'won' && p.status !== 'won') audio.play('dawn');
  });

  /** ¿Ya se cerró la introducción? (mientras está abierta no se juega). */
  const hudBriefingClosed = (): boolean => document.getElementById('briefing')?.hidden !== false;

  // Un clic suave en cada botón de la interfaz.
  document.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('button')) audio.play('click', 0.6);
  });

  // Atajos de teclado (también hay botones para todo).
  window.addEventListener('keydown', (event) => {
    const state = controller.store.state;
    if (state.phase === 'opening' && event.key === 'Escape') {
      view.skipOpening();
      return;
    }
    if (state.phase !== 'playing' || event.repeat) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)
      return;
    const player = state.session.player;
    const key = event.key.toLowerCase();
    // Levantarse siempre se puede, incluso mientras alguien habla por radio.
    if (key === 'r' && player.seated) {
      controller.stand();
      return;
    }
    if (dialogueOpen || !hudBriefingClosed()) return;
    if (key === 'g') {
      guide();
      return;
    }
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
      if (controller.content.night.rooms.some((room) => room.camera === camera))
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
