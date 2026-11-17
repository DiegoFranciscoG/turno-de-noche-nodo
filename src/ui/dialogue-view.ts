import type { CharactersData } from '../data/schemas';
import type { StoryChoice, StoryLine } from '../story/ink-runner';
import { byId, create } from './dom';

export interface DialogueHandlers {
  /** Se llama al mostrar cada línea: ahí se aplican sus etiquetas. */
  readonly onLine: (line: StoryLine) => void;
  readonly onChoose: (index: number) => void;
  readonly onEnd: () => void;
}

/** Caja de diálogo en DOM: subtítulos siempre visibles y opciones como botones reales. */
export class DialogueView {
  readonly #continueLabel: string;
  readonly #characters: CharactersData['characters'];
  readonly #root = byId('dialogue');
  readonly #speaker = byId('dialogue-speaker');
  readonly #text = byId('dialogue-text');
  readonly #actions = byId('dialogue-actions');

  constructor(continueLabel: string, characters: CharactersData['characters']) {
    this.#continueLabel = continueLabel;
    this.#characters = characters;
    this.#root.hidden = true;
  }

  play(
    lines: readonly StoryLine[],
    choices: readonly StoryChoice[],
    handlers: DialogueHandlers,
  ): void {
    const visible = lines.filter((line) => line.text.length > 0);
    // Las etiquetas de líneas sin texto se aplican de inmediato.
    for (const line of lines) if (line.text.length === 0) handlers.onLine(line);
    this.#root.hidden = false;
    this.#show(visible, 0, choices, handlers);
  }

  #show(
    lines: readonly StoryLine[],
    index: number,
    choices: readonly StoryChoice[],
    handlers: DialogueHandlers,
  ): void {
    const line = lines[index];
    if (line) {
      handlers.onLine(line);
      const character = line.speaker ? this.#characters[line.speaker] : undefined;
      this.#speaker.textContent = character?.name ?? '';
      this.#speaker.hidden = !character;
      this.#text.textContent = line.text;
    }
    const isLast = index >= lines.length - 1;
    if (!isLast) {
      this.#setActions([
        this.#continueButton(() => this.#show(lines, index + 1, choices, handlers)),
      ]);
    } else if (choices.length > 0) {
      this.#setActions(
        choices.map((choice) => {
          const button = create('button', {
            className: 'choice',
            text: choice.text,
            attrs: { type: 'button' },
          });
          button.addEventListener('click', () => handlers.onChoose(choice.index));
          return button;
        }),
      );
    } else {
      this.#setActions([
        this.#continueButton(() => {
          this.#root.hidden = true;
          handlers.onEnd();
        }),
      ]);
    }
  }

  #continueButton(onClick: () => void): HTMLButtonElement {
    const button = create('button', {
      className: 'continue',
      text: this.#continueLabel,
      attrs: { type: 'button' },
    });
    button.addEventListener('click', onClick);
    return button;
  }

  #setActions(buttons: readonly HTMLButtonElement[]): void {
    this.#actions.replaceChildren(...buttons);
    buttons[0]?.focus({ preventScroll: true });
  }
}
