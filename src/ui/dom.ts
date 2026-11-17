import { fillTemplate } from '../app/format';
import type { UiTextKey, UiTextsData } from '../data/schemas';

export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Falta el elemento #${id} en index.html`);
  return element as T;
}

interface CreateOptions {
  readonly className?: string;
  readonly text?: string;
  readonly attrs?: Readonly<Record<string, string>>;
}

/** Crea elementos sin innerHTML: todo texto entra como textContent. */
export function create<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options: CreateOptions = {},
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (options.className) element.className = options.className;
  if (options.text !== undefined) element.textContent = options.text;
  for (const [name, value] of Object.entries(options.attrs ?? {}))
    element.setAttribute(name, value);
  return element;
}

export type Translate = (
  key: UiTextKey,
  values?: Readonly<Record<string, string | number>>,
) => string;

export function createTranslator(texts: UiTextsData): Translate {
  return (key, values = {}) => fillTemplate(texts.texts[key], values);
}
