import { zzfx, ZZFX } from 'zzfx';
import type { SoundName, SoundPlayer } from '../app/game-controller';
import type { SfxData } from '../data/schemas';

/**
 * Efectos sintetizados con ZzFX: sin archivos de audio ni licencias de terceros.
 * Los navegadores móviles exigen un gesto del usuario para activar el audio.
 */
export class SoundEffects implements SoundPlayer {
  readonly #sounds: SfxData['sounds'];

  constructor(data: SfxData) {
    this.#sounds = data.sounds;
    ZZFX.volume = data.masterVolume;
  }

  /** Debe llamarse dentro del manejador de un toque o tecla (requisito de iOS y Chrome). */
  unlock(): void {
    if (ZZFX.audioContext.state === 'suspended') void ZZFX.audioContext.resume();
  }

  play(name: SoundName): void {
    const parameters = this.#sounds[name];
    if (!parameters || ZZFX.audioContext.state !== 'running') return;
    try {
      zzfx(...parameters);
    } catch {
      // Sin audio disponible: el juego sigue funcionando en silencio.
    }
  }
}
