import { Story } from 'inkjs';

export interface StoryLine {
  readonly speaker: string | null;
  readonly text: string;
  readonly tags: Readonly<Record<string, string>>;
}

export interface StoryChoice {
  readonly index: number;
  readonly text: string;
}

/** Un parlamento empieza con el identificador del personaje en mayúsculas: "ROSA: …". */
const SPEAKER_PREFIX = /^([A-ZÁÉÍÓÚÑ]+):\s*(.*)$/s;

export function parseLine(raw: string): { speaker: string | null; text: string } {
  const text = raw.trim();
  const match = SPEAKER_PREFIX.exec(text);
  if (!match) return { speaker: null, text };
  return { speaker: match[1] ?? null, text: (match[2] ?? '').trim() };
}

/** Convierte etiquetas "clave: valor" en un objeto; una etiqueta sin ":" queda con valor vacío. */
export function parseTags(tags: readonly string[] | null): Record<string, string> {
  const parsed: Record<string, string> = {};
  for (const tag of tags ?? []) {
    const separator = tag.indexOf(':');
    if (separator < 0) parsed[tag.trim()] = '';
    else parsed[tag.slice(0, separator).trim()] = tag.slice(separator + 1).trim();
  }
  return parsed;
}

/** Puente delgado entre el guion compilado y el juego: no contiene lógica de la simulación. */
export class InkRunner {
  readonly #story: Story;
  readonly #errors: string[] = [];

  constructor(json: string) {
    this.#story = new Story(json);
    this.#story.onError = (message) => {
      this.#errors.push(message);
    };
  }

  get errors(): readonly string[] {
    return this.#errors;
  }

  setVariable(name: string, value: string | number | boolean): void {
    this.#story.variablesState.$(name, value);
  }

  /** Escribe solo las variables que el guion declara con VAR; las demás se ignoran. */
  setVariables(values: Readonly<Record<string, string | number | boolean>>): void {
    for (const [name, value] of Object.entries(values)) {
      if (this.#story.variablesState.GlobalVariableExistsWithName(name)) {
        this.setVariable(name, value);
      }
    }
  }

  /** ¿El guion tiene este nudo? Los nudos de paso y de cierre de misión son opcionales. */
  hasKnot(name: string): boolean {
    return this.#story.KnotContainerWithName(name) !== null;
  }

  /** Avanza hasta la próxima decisión o hasta el final y devuelve las líneas producidas. */
  continueToChoice(): StoryLine[] {
    const lines: StoryLine[] = [];
    while (this.#story.canContinue) {
      const { speaker, text } = parseLine(this.#story.Continue() ?? '');
      const tags = parseTags(this.#story.currentTags);
      if (text.length > 0 || Object.keys(tags).length > 0) lines.push({ speaker, text, tags });
    }
    return lines;
  }

  get choices(): StoryChoice[] {
    return this.#story.currentChoices.map((choice) => ({ index: choice.index, text: choice.text }));
  }

  choose(index: number): void {
    this.#story.ChooseChoiceIndex(index);
  }

  goTo(path: string): void {
    this.#story.ChoosePathString(path);
  }

  get ended(): boolean {
    return !this.#story.canContinue && this.#story.currentChoices.length === 0;
  }
}
