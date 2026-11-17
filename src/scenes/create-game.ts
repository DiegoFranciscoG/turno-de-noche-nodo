import Phaser from 'phaser';
import type { GameController } from '../app/game-controller';
import { LAYOUT } from './layout';
import { ServerRoomScene, type SceneOptions } from './server-room-scene';

export function createGame(controller: GameController, options: SceneOptions): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#060912',
    banner: false,
    // El audio del prototipo lo maneja ZzFX; Phaser no necesita su propio sistema de sonido.
    audio: { noAudio: true },
    render: { antialias: true },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: LAYOUT.width,
      height: LAYOUT.height,
    },
    scene: [new ServerRoomScene(controller, options)],
  });
}
