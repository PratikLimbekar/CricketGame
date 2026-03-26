import Phaser from 'phaser';
import { Config } from '../config';

export default class StartScene extends Phaser.Scene {
    constructor() {
        super('StartScene');
    }

    create() {
        const cx = Config.canvas.width / 2;
        const cy = Config.canvas.height / 2;

        this.add.rectangle(0, 0, Config.canvas.width, Config.canvas.height, 0x111111).setOrigin(0, 0);

        this.add.text(cx, cy - 120, 'Cricket Batting Simulator', {
            fontFamily: Config.game.globalFont || 'Arial', fontSize: '50px', color: '#ffffff', fontStyle: 'bold', shadow: { offsetX: 0, offsetY: 0, color: '#4CAF50', blur: 15, fill: true }
        }).setOrigin(0.5);

        const createBtn = (x, y, text, callback) => {
            const btn = this.add.rectangle(x, y, 360, 65, 0x4CAF50).setInteractive({ useHandCursor: true });
            btn.setStrokeStyle(3, 0x81c784);
            const label = this.add.text(x, y, text, { fontFamily: Config.game.globalFont || 'Arial', fontSize: '28px', color: '#fff', fontStyle: 'bold' }).setOrigin(0.5);

            btn.on('pointerdown', callback);
            btn.on('pointerover', () => {
                btn.setFillStyle(0x45a049);
                this.tweens.add({ targets: btn, scaleX: 1.05, scaleY: 1.05, duration: 100 });
            });
            btn.on('pointerout', () => {
                btn.setFillStyle(0x4CAF50);
                this.tweens.add({ targets: btn, scaleX: 1, scaleY: 1, duration: 100 });
            });
            return btn;
        };

        createBtn(cx, cy + 20, 'Career Mode', () => {
            this.scene.start('CareerSaveScene');
        });

        // createBtn(cx, cy + 110, 'Quick Match Mode', () => {
        //     this.scene.start('GameScene', { mode: 'quick' });
        // });
    }
}
