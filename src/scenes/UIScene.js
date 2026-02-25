import Phaser from 'phaser';
import { Config } from '../config';

export default class UIScene extends Phaser.Scene {
    constructor() {
        super({ key: 'UIScene' });
    }

    create(data) {
        this.gameScene = data.gameScene;
        this.scoreSystem = data.scoreSystem;
        this.fielderSystem = data.fielderSystem;

        this.createPanels();
        this.createMinimap();
        this.createPiP();

        // Listen for events from GameScene
        this.gameScene.events.on('updateUI', this.updateUI, this);
        this.gameScene.events.on('showOverlay', this.showOverlay, this);
        this.gameScene.events.on('updateMinimap', this.updateMinimap, this);

        this.updateUI();
    }

    createPanels() {
        // Top Left: Match Info
        this.add.graphics().fillStyle(0xffffff, 0.9).fillRoundedRect(10, 10, 200, 80, 10)
            .lineStyle(4, 0x333333).strokeRoundedRect(10, 10, 200, 80, 10);
        this.matchInfoText = this.add.text(20, 20, '', { fontSize: '18px', fill: '#000', fontStyle: 'bold' });

        // Bottom Left: Batter Stats
        this.add.graphics().fillStyle(0xffffff, 0.9).fillRoundedRect(10, 450, 220, 140, 10)
            .lineStyle(4, 0x0000ff).strokeRoundedRect(10, 450, 220, 140, 10);
        this.add.rectangle(120, 470, 200, 30, 0x0000ff).setOrigin(0.5);
        this.add.text(120, 470, 'BATTER', { fontSize: '16px', fill: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
        this.batterStatsText = this.add.text(20, 495, '', { fontSize: '16px', fill: '#000', lineHeight: 24 });

        // Top Right: Current Strikers (Simplified)
        this.add.graphics().fillStyle(0xffffff, 0.9).fillRoundedRect(570, 10, 220, 80, 10)
            .lineStyle(4, 0x333333).strokeRoundedRect(570, 10, 220, 80, 10);
        this.strikerText = this.add.text(580, 20, '', { fontSize: '16px', fill: '#000' });
        this.nonStrikerText = this.add.text(580, 50, '', { fontSize: '16px', fill: '#555' });

        // Status Text (Center)
        this.statusText = this.add.text(400, 300, 'Press Space to Bowl', { fontSize: '36px', fill: '#fff', fontStyle: 'bold', stroke: '#000', strokeThickness: 6 }).setOrigin(0.5);
    }

    createMinimap() {
        // Bottom Right
        this.minimapContainer = this.add.container(680, 480);

        // Field bg
        const field = this.add.circle(0, 0, 100, 0x4CAF50).setStrokeStyle(4, 0xffffff);
        const infield = this.add.circle(0, 0, 40, 0x8BC34A).setStrokeStyle(1, 0xffffff, 0.5);
        const pitch = this.add.rectangle(0, 0, 10, 40, 0xe2c695);

        this.minimapContainer.add([field, infield, pitch]);
        this.minimapDots = this.add.group();

        // Ball indicator for minimap
        this.minimapBall = this.add.circle(0, 0, 3, 0xff0000).setVisible(false);
        this.minimapContainer.add(this.minimapBall);
    }

    createPiP() {
        // Picture in Picture for running
        this.pipContainer = this.add.container(400, 50).setVisible(false);
        const bg = this.add.graphics().fillStyle(0x000000, 0.8).fillRoundedRect(-100, -20, 200, 40, 8)
            .lineStyle(2, 0xffffff).strokeRoundedRect(-100, -20, 200, 40, 8);
        this.pipText = this.add.text(0, 0, 'RUNNING...', { fontSize: '16px', fill: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
        this.pipContainer.add([bg, this.pipText]);
    }

    updateUI() {
        const runsNeeded = this.scoreSystem.targetScore - this.scoreSystem.score;
        let secondLine = `Target: ${this.scoreSystem.targetScore}`;
        if (runsNeeded > 0) {
            secondLine += ` (${runsNeeded} needed)`;
        } else {
            secondLine = `Target Reached!`;
        }

        this.matchInfoText.setText(`IND ${this.scoreSystem.score}/${this.scoreSystem.wickets}\n${secondLine}\n${this.scoreSystem.overs}.${this.scoreSystem.ballsInOver} OVERS / ${Config.game.maxOvers}`);

        const striker = this.scoreSystem.striker;
        this.batterStatsText.setText(`Name:\nRuns:\nBalls:\nFours:\nSixes:`);
        this.add.text(120, 495, `${striker.name}\n${striker.score}\n${striker.balls}\n${striker.fours}\n${striker.sixes}`, { fontSize: '16px', fill: '#000', lineHeight: 24, fontStyle: 'bold' }).setName('batterVals');
        // Clear previous batter values specifically to prevent overlap
        this.children.list.filter(c => c.name === 'batterVals').forEach((c, i, a) => { if (i < a.length - 1) c.destroy(); });

        this.strikerText.setText(`► ${striker.name} (${striker.score})`);
        this.nonStrikerText.setText(`  ${this.scoreSystem.nonStriker.name} (${this.scoreSystem.nonStriker.score})`);
    }

    showOverlay(text, duration = 2000) {
        this.statusText.setText(text).setVisible(true);
        if (duration > 0) {
            this.time.delayedCall(duration, () => {
                if (this.gameScene.gameState === 'READY') {
                    this.statusText.setText('Press Space to Bowl');
                } else if (this.gameScene.gameState !== 'GAMEOVER') {
                    this.statusText.setVisible(false);
                }
            });
        }
    }

    showPiPRunning(runs) {
        if (runs <= 0 || runs >= 4) return;
        this.pipContainer.setVisible(true);
        this.pipText.setText(`TAKING ${runs} RUN${runs > 1 ? 'S' : ''}...`);
        this.time.delayedCall(1500, () => {
            this.pipContainer.setVisible(false);
        });
    }

    updateMinimap(ballPos) {
        this.minimapDots.clear(true, true);
        const scale = 100 / Config.pitch.boundaryRadius; // 100px radius map / 950px game boundary

        this.fielderSystem.fielders.forEach(f => {
            const mx = (f.x - Config.world.centerX) * scale;
            const my = (f.y - Config.world.centerY) * scale;
            const dot = this.add.circle(mx, my, 3, 0x0000ff);
            this.minimapContainer.add(dot);
            this.minimapDots.add(dot);
        });

        if (ballPos) {
            this.minimapBall.setVisible(true);
            this.minimapBall.x = (ballPos.x - Config.world.centerX) * scale;
            this.minimapBall.y = (ballPos.y - Config.world.centerY) * scale;
        } else {
            this.minimapBall.setVisible(false);
        }
    }
}
