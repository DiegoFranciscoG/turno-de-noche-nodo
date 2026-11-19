/**
 * Voz narrada. Cada frase del guion y de la interfaz está grabada de antemano con una voz
 * neuronal (Kokoro-82M, Apache-2.0) y se reproduce como audio del propio sitio: suena humana
 * en cualquier navegador y sin conexión. Si una frase no tiene grabación, se usa la síntesis
 * de voz del navegador como respaldo (prefiere voces locales: el texto no sale del equipo).
 */

const NARRATOR = 'NARRADOR';
const PREFERRED_LANGS = ['es-EC', 'es-419', 'es-MX', 'es-US', 'es-CO', 'es-ES'];

export interface SpeakOptions {
  /** Personaje que habla (ROSA, WILSON…); sin personaje habla el narrador. */
  readonly speaker?: string | null;
  /** Esperar a que termine lo que se está diciendo en vez de interrumpirlo. */
  readonly queue?: boolean;
}

export class Narrator {
  readonly #lines: Readonly<Record<string, string>>;
  readonly #synth: SpeechSynthesis | null;
  #voice: SpeechSynthesisVoice | null = null;
  #audio: HTMLAudioElement | null = null;
  #pending: string[] = [];
  #enabled = true;

  /** `lines`: "PERSONAJE|texto" → archivo de audio (data/audio/voice-lines.json). */
  constructor(lines: Readonly<Record<string, string>>) {
    this.#lines = lines;
    this.#synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
    if (!this.#synth) return;
    const pick = (): void => {
      const voices = this.#synth?.getVoices() ?? [];
      const spanish = voices.filter((voice) => voice.lang.toLowerCase().startsWith('es'));
      const rank = (voice: SpeechSynthesisVoice): number => {
        const index = PREFERRED_LANGS.findIndex(
          (lang) => lang.toLowerCase() === voice.lang.toLowerCase(),
        );
        return (voice.localService ? 0 : 100) + (index < 0 ? 50 : index);
      };
      this.#voice = [...spanish].sort((a, b) => rank(a) - rank(b))[0] ?? null;
    };
    pick();
    this.#synth.addEventListener('voiceschanged', pick);
  }

  setEnabled(enabled: boolean): void {
    this.#enabled = enabled;
    if (!enabled) this.cancel();
  }

  /** Dice una frase: con su grabación si existe; si no, con la voz del navegador. */
  speak(text: string, options: SpeakOptions = {}): void {
    const clean = text.trim();
    if (!this.#enabled || clean.length === 0) return;
    const file = this.#lines[`${options.speaker ?? NARRATOR}|${clean}`];
    if (file) this.#play(file, options.queue === true);
    else this.#synthesize(clean, options);
  }

  cancel(): void {
    this.#pending = [];
    if (this.#audio) {
      this.#audio.pause();
      this.#audio = null;
    }
    this.#synth?.cancel();
  }

  #play(file: string, queue: boolean): void {
    const current = this.#audio;
    if (queue && current && !current.paused && !current.ended) {
      this.#pending.push(file);
      return;
    }
    this.cancel();
    const audio = new Audio(file);
    audio.volume = 0.95;
    audio.addEventListener('ended', () => {
      const next = this.#pending.shift();
      if (next) this.#play(next, false);
    });
    this.#audio = audio;
    // Si el navegador bloquea el audio (sin gesto previo), el juego sigue en silencio.
    void audio.play().catch(() => undefined);
  }

  #synthesize(text: string, options: SpeakOptions): void {
    const synth = this.#synth;
    if (!synth) return;
    if (!options.queue) this.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = this.#voice?.lang ?? 'es-ES';
    if (this.#voice) utterance.voice = this.#voice;
    synth.speak(utterance);
  }
}
