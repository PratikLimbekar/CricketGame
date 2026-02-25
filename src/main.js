import Phaser from 'phaser';
import GameScene from './scenes/GameScene';
import UIScene from './scenes/UIScene';
import { Config } from './config';

const phaserConfig = {
  type: Phaser.AUTO,
  width: Config.canvas.width,
  height: Config.canvas.height,
  parent: 'game-container',
  backgroundColor: Config.canvas.backgroundColor,
  scene: [GameScene, UIScene],
  physics: {
    default: 'arcade',
    arcade: { debug: false }
  }
};

new Phaser.Game(phaserConfig);
