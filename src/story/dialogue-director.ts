import type { DialogueView } from '../ui/dialogue-view';
import type { InkRunner, StoryLine } from './ink-runner';

export interface TagEffects {
  readonly onTag: (key: string, value: string, line: StoryLine) => void;
  /** Se llama cuando el jugador cierra la última línea del nudo. */
  readonly onEnd: () => void;
  /** Cada línea con texto que se muestra (para leerla en voz alta). */
  readonly onSay?: ((line: StoryLine) => void) | undefined;
}

/** Conecta el guion con la caja de diálogo y traduce las etiquetas en efectos del juego. */
export class DialogueDirector {
  readonly #runner: InkRunner;
  readonly #view: DialogueView;
  readonly #effects: TagEffects;

  constructor(runner: InkRunner, view: DialogueView, effects: TagEffects) {
    this.#runner = runner;
    this.#view = view;
    this.#effects = effects;
  }

  start(): void {
    this.#advance();
  }

  jumpTo(path: string): void {
    this.#runner.goTo(path);
    this.#advance();
  }

  #advance(): void {
    const lines = this.#runner.continueToChoice();
    this.#view.play(lines, this.#runner.choices, {
      onLine: (line) => {
        for (const [key, value] of Object.entries(line.tags)) this.#effects.onTag(key, value, line);
        if (line.text.length > 0) this.#effects.onSay?.(line);
      },
      onChoose: (index) => {
        this.#runner.choose(index);
        this.#advance();
      },
      onEnd: () => this.#effects.onEnd(),
    });
  }
}
