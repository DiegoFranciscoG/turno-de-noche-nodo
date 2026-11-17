// Solo el subconjunto latino: cubre el español (tildes, ñ, ¿, ¡, °) y aligera el sitio.
import '@fontsource/atkinson-hyperlegible-next/latin-400.css';
import '@fontsource/atkinson-hyperlegible-next/latin-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import './styles/main.css';
import storyJson from '../story/ch01-row-c.ink';
import { formatNumber } from './app/format';
import { GameController } from './app/game-controller';
import { SoundEffects } from './audio/sfx';
import { loadGameData } from './data/load';
import { createGame } from './scenes/create-game';
import { decodeSeed, SEED_SPACE } from './sim/seed';
import { DialogueDirector } from './story/dialogue-director';
import { InkRunner } from './story/ink-runner';
import { DialogueView } from './ui/dialogue-view';
import { byId, createTranslator } from './ui/dom';
import { HudView } from './ui/hud-view';
import { LegendView } from './ui/legend-view';
import { RackPanel } from './ui/rack-panel';

const FONT_TIMEOUT_MS = 3000;

function randomSeed(): number {
  const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
  return value % SEED_SPACE;
}

/** `?semilla=C1-XXXX` repite un escenario exacto (útil para docentes y pruebas). */
function seedFromUrl(search: string, prefix: string): number | null {
  const code = new URLSearchParams(search).get('semilla');
  return code ? decodeSeed(code, prefix) : null;
}

/** Espera las fuentes autoalojadas para que el canvas no dibuje con una fuente de reemplazo. */
async function waitForFonts(): Promise<void> {
  const loads = Promise.all([
    document.fonts.load('400 16px "Atkinson Hyperlegible Next"'),
    document.fonts.load('400 16px "JetBrains Mono"'),
  ]);
  const timeout = new Promise((resolve) => window.setTimeout(resolve, FONT_TIMEOUT_MS));
  await Promise.race([loads, timeout]);
}

async function boot(): Promise<void> {
  const data = loadGameData();
  const t = createTranslator(data.texts);
  await waitForFonts();

  const sound = new SoundEffects(data.sfx);
  const unlockAudio = (): void => sound.unlock();
  document.addEventListener('pointerdown', unlockAudio, { once: true });
  document.addEventListener('keydown', unlockAudio, { once: true });

  const seed = seedFromUrl(window.location.search, data.mission.seedPrefix) ?? randomSeed();
  const controller = new GameController(data, seed, sound);
  const hud = new HudView(t, controller, randomSeed);
  new RackPanel(t, controller);
  new LegendView(t, controller);
  byId('rotate-hint').textContent = t('rotateHint');
  byId('disclaimer').textContent = t('disclaimer');

  const runner = new InkRunner(storyJson);
  runner.setVariable('limite_max', formatNumber(controller.store.state.range.max));
  const director = new DialogueDirector(runner, new DialogueView(t, data.characters.characters), {
    onTag: (key, value) => {
      if (key === 'mecanica') controller.enableMechanic(value);
      if (key === 'pista') {
        const clue = data.texts.clues[value];
        if (clue) hud.showToast(t('clueSaved', { clue }));
      }
    },
  });
  controller.onCompleted(() => director.jumpTo('resuelto'));

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  createGame(controller, { reduceMotion });
  director.start();
}

boot().catch((error: unknown) => {
  console.error(error);
  const fatal = document.getElementById('fatal');
  if (fatal) fatal.hidden = false;
});
