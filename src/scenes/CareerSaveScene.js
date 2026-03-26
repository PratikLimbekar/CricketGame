import Phaser from 'phaser';
import { Config } from '../config';
import { StorageSystem } from '../systems/StorageSystem';

export default class CareerSaveScene extends Phaser.Scene {
    constructor() {
        super('CareerSaveScene');
    }

    create() {
        const cx = Config.canvas.width / 2;
        const cy = Config.canvas.height / 2;

        this.add.rectangle(0, 0, Config.canvas.width, Config.canvas.height, 0x222222).setOrigin(0, 0);

        this.add.text(cx, cy - 250, 'Select Save Slot', {
            fontFamily: Config.game.globalFont || 'Arial', fontSize: '42px', color: '#ffffff', fontStyle: 'bold'
        }).setOrigin(0.5);

        const saves = StorageSystem.getSaves();

        saves.forEach((saveData, i) => {
            const y = (cy - 120) + i * 110;
            const btnBg = this.add.rectangle(cx, y, 600, 90, 0x333333).setInteractive({ useHandCursor: true });
            btnBg.setStrokeStyle(2, 0x666666);

            btnBg.on('pointerover', () => {
                btnBg.setFillStyle(0x444444);
                this.tweens.add({ targets: btnBg, scaleX: 1.02, scaleY: 1.02, duration: 100 });
            });
            btnBg.on('pointerout', () => {
                btnBg.setFillStyle(0x333333);
                this.tweens.add({ targets: btnBg, scaleX: 1, scaleY: 1, duration: 100 });
            });
            btnBg.on('pointerdown', () => {
                if (saveData) {
                    this.scene.start('CareerHubScene', { slotIndex: i, saveData });
                } else {
                    this.scene.start('PlayerCreationScene', { slotIndex: i });
                }
            });

            if (saveData) {
                const pColor = saveData.country ? saveData.country.color : '#ffffff';
                const colorHash = typeof pColor === 'number' ? `#${pColor.toString(16).padStart(6, '0')}` : pColor;

                this.add.text(cx - 270, y, `[${i + 1}]`, { fontFamily: Config.game.globalFont || 'Arial', fontSize: '28px', color: '#888' }).setOrigin(0, 0.5);
                this.add.text(cx - 190, y - 20, `${saveData.name} (#${saveData.jersey})`, { fontFamily: Config.game.globalFont || 'Arial', fontSize: '26px', color: colorHash, fontStyle: 'bold' }).setOrigin(0, 0.5);

                const deleteBtn = this.add.text(cx + 250, y, '✖ Delete', { fontFamily: Config.game.globalFont || 'Arial', fontSize: '18px', color: '#ff5555', fontStyle: 'bold' }).setOrigin(1, 0.5).setInteractive({ useHandCursor: true });
                deleteBtn.on('pointerdown', (ptr) => {
                    ptr.event.stopPropagation(); // prevent clicking the main slot
                    if (window.confirm(`Are you sure you want to delete ${saveData.name}'s career?`)) {
                        StorageSystem.deleteCareer(i);
                        this.scene.restart();
                    }
                });
                deleteBtn.on('pointerover', () => deleteBtn.setColor('#ff0000'));
                deleteBtn.on('pointerout', () => deleteBtn.setColor('#ff5555'));

                const stats = saveData.career?.stats || { runs: 0, avg: 0, hs: 0 };
                const matchCount = saveData.career?.matchesPlayed || 0;
                this.add.text(cx - 190, y + 20, `Matches: ${matchCount} | Runs: ${stats.runs} | High Score: ${stats.hs}`, { fontFamily: Config.game.globalFont || 'Arial', fontSize: '18px', color: '#aaa' }).setOrigin(0, 0.5);
            } else {
                this.add.text(cx - 270, y, `[${i + 1}]`, { fontFamily: Config.game.globalFont || 'Arial', fontSize: '28px', color: '#888' }).setOrigin(0, 0.5);
                this.add.text(cx, y, '< Start a new journey >', { fontFamily: Config.game.globalFont || 'Arial', fontSize: '24px', color: '#888', fontStyle: 'italic' }).setOrigin(0.5);
            }
        });

        const backBtn = this.add.text(50, 50, '← Back', { fontFamily: Config.game.globalFont || 'Arial', fontSize: '28px', color: '#fff' }).setInteractive({ useHandCursor: true });
        backBtn.on('pointerdown', () => this.scene.start('StartScene'));
        backBtn.on('pointerover', () => backBtn.setColor('#4CAF50'));
        backBtn.on('pointerout', () => backBtn.setColor('#ffffff'));
    }
}
