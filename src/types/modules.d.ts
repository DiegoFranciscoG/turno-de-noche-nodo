/** Un guion .ink llega al bundle ya compilado a JSON (plugin vite-plugins/ink.ts). */
declare module '*.ink' {
  const storyJson: string;
  export default storyJson;
}

/** ZzFX no publica tipos: se declaran solo las partes que usa el juego. */
declare module 'zzfx' {
  export function zzfx(...parameters: number[]): AudioBufferSourceNode;
  export const ZZFX: {
    volume: number;
    readonly audioContext: AudioContext;
  };
}
