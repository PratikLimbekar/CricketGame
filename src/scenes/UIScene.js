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
        this.createScorecardOverlay();

        this.gameScene.events.on('updateUI', this.updateUI, this);
        this.gameScene.events.on('showOverlay', this.showOverlay, this);
        this.gameScene.events.on('updateMinimap', this.updateMinimap, this);
        this.gameScene.events.on('showOverScorecard', this.showOverScorecard, this);
        this.gameScene.events.on('hideOverScorecard', this.hideOverScorecard, this);

        this.updateUI();
    }

    createPanels() {
        // Top Left: Match Info
        this.add.graphics().fillStyle(0xffffff, 0.9).fillRoundedRect(10, 10, 220, 90, 10)
            .lineStyle(4, 0x333333).strokeRoundedRect(10, 10, 220, 90, 10);
        this.matchInfoText = this.add.text(20, 18, '', { fontSize: '16px', fill: '#000', fontStyle: 'bold' });

        // Bottom Left: Batter Stats
        this.add.graphics().fillStyle(0xffffff, 0.9).fillRoundedRect(10, 450, 220, 140, 10)
            .lineStyle(4, 0x0000ff).strokeRoundedRect(10, 450, 220, 140, 10);
        this.add.rectangle(120, 470, 200, 30, 0x0000ff).setOrigin(0.5);
        this.add.text(120, 470, 'BATTER', { fontSize: '16px', fill: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
        this.batterStatsText = this.add.text(20, 495, '', { fontSize: '16px', fill: '#000', lineHeight: 24 });

        // Top Right: Strikers
        this.add.graphics().fillStyle(0xffffff, 0.9).fillRoundedRect(560, 10, 230, 80, 10)
            .lineStyle(4, 0x333333).strokeRoundedRect(560, 10, 230, 80, 10);
        this.strikerText = this.add.text(570, 20, '', { fontSize: '15px', fill: '#0044aa' });
        this.nonStrikerText = this.add.text(570, 50, '', { fontSize: '15px', fill: '#cc5500' });

        // Status Text (Center)
        this.statusText = this.add.text(400, 300, 'Press Space to Bowl', {
            fontSize: '34px', fill: '#fff', fontStyle: 'bold', stroke: '#000', strokeThickness: 6
        }).setOrigin(0.5);
    }

    createMinimap() {
        this.minimapContainer = this.add.container(700, 490);
        const field = this.add.circle(0, 0, 90, 0x4CAF50).setStrokeStyle(4, 0xffffff);
        const infield = this.add.circle(0, 0, 36, 0x8BC34A).setStrokeStyle(1, 0xffffff, 0.5);
        const pitch = this.add.rectangle(0, 0, 8, 36, 0xe2c695);
        this.minimapContainer.add([field, infield, pitch]);
        this.minimapDots = this.add.group();
        this.minimapBall = this.add.circle(0, 0, 3, 0xff0000).setVisible(false);
        this.minimapContainer.add(this.minimapBall);
    }

    createPiP() {
        this.pipContainer = this.add.container(400, 50).setVisible(false);
        const bg = this.add.graphics().fillStyle(0x000000, 0.8).fillRoundedRect(-120, -22, 240, 44, 8)
            .lineStyle(2, 0xffffff).strokeRoundedRect(-120, -22, 240, 44, 8);
        this.pipText = this.add.text(0, 0, 'RUNNING...', { fontSize: '18px', fill: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
        this.pipContainer.add([bg, this.pipText]);
    }

    createScorecardOverlay() {
        // Full-screen dark overlay for end-of-over scorecard
        this.scorecardOverlay = this.add.container(400, 300).setVisible(false).setDepth(50);
        const bg = this.add.graphics()
            .fillStyle(0x000000, 0.85)
            .fillRoundedRect(-280, -200, 560, 400, 16)
            .lineStyle(3, 0xffd700)
            .strokeRoundedRect(-280, -200, 560, 400, 16);
        this.scorecardTitle = this.add.text(0, -175, 'END OF OVER', {
            fontSize: '26px', fill: '#ffd700', fontStyle: 'bold', stroke: '#000', strokeThickness: 4
        }).setOrigin(0.5);
        this.scorecardBody = this.add.text(0, -110, '', {
            fontSize: '18px', fill: '#ffffff', align: 'left', lineSpacing: 8
        }).setOrigin(0.5, 0);
        this.scorecardContinue = this.add.text(0, 170, 'Press SPACE to continue', {
            fontSize: '20px', fill: '#aaffaa', fontStyle: 'italic'
        }).setOrigin(0.5);
        this.scorecardOverlay.add([bg, this.scorecardTitle, this.scorecardBody, this.scorecardContinue]);

        // Blink the continue text
        this.tweens.add({
            targets: this.scorecardContinue,
            alpha: 0.2,
            yoyo: true,
            repeat: -1,
            duration: 600
        });
    }

    showOverScorecard(ballHistory, overNumber) {
        this.scorecardTitle.setText(`END OF OVER ${overNumber}`);

        // Build ball-by-ball line
        const balls = (ballHistory || []).map(b => b === 'W' ? 'W' : `${b}`).join('  ');
        const overTotal = (ballHistory || []).reduce((sum, b) => {
            return sum + (b === 'W' ? 0 : (typeof b === 'number' ? b : 0));
        }, 0);

        const lines = [
            `Balls:   ${balls}`,
            `Over Runs: ${overTotal}`,
            `─────────────────────────────`,
            `Total:   ${this.scoreSystem.score}/${this.scoreSystem.wickets}`,
            `Target:  ${this.scoreSystem.targetScore}  (${Math.max(0, this.scoreSystem.targetScore - this.scoreSystem.score)} needed)`,
            `Overs:   ${this.scoreSystem.overs} / ${Config.game.maxOvers}`,
            `─────────────────────────────`,
            `► ${this.scoreSystem.striker.name}  ${this.scoreSystem.striker.score} (${this.scoreSystem.striker.balls})`,
            `  ${this.scoreSystem.nonStriker.name}  ${this.scoreSystem.nonStriker.score} (${this.scoreSystem.nonStriker.balls})`
        ];

        this.scorecardBody.setText(lines.join('\n'));
        this.scorecardOverlay.setVisible(true);
        this.statusText.setVisible(false);
    }

    hideOverScorecard() {
        this.scorecardOverlay.setVisible(false);
    }

    updateUI() {
        const runsNeeded = this.scoreSystem.targetScore - this.scoreSystem.score;
        let secondLine = `Target: ${this.scoreSystem.targetScore}`;
        secondLine += runsNeeded > 0 ? ` (${runsNeeded} needed)` : ` ✓`;

        this.matchInfoText.setText(
            `IND ${this.scoreSystem.score}/${this.scoreSystem.wickets}\n${secondLine}\n${this.scoreSystem.overs}.${this.scoreSystem.ballsInOver} OVERS / ${Config.game.maxOvers}`
        );

        const striker = this.scoreSystem.striker;
        this.batterStatsText.setText(`Name:\nRuns:\nBalls:\nFours:\nSixes:`);
        this.add.text(120, 495, `${striker.name}\n${striker.score}\n${striker.balls}\n${striker.fours}\n${striker.sixes}`, {
            fontSize: '16px', fill: '#000', lineHeight: 24, fontStyle: 'bold'
        }).setName('batterVals');
        this.children.list.filter(c => c.name === 'batterVals').forEach((c, i, a) => { if (i < a.length - 1) c.destroy(); });

        this.strikerText.setText(`► ${striker.name} (${striker.score})`);
        this.nonStrikerText.setText(`  ${this.scoreSystem.nonStriker.name} (${this.scoreSystem.nonStriker.score})`);
    }

    showOverlay(text, duration = 2000) {
        this.statusText.setText(text).setVisible(true);
        if (duration > 0) {
            this.time.delayedCall(duration, () => {
                const gs = this.gameScene.gameState;
                if (gs === 'READY') {
                    this.statusText.setText('Press Space to Bowl');
                } else if (gs !== 'GAMEOVER' && gs !== 'SCORECARD') {
                    this.statusText.setVisible(false);
                }
            });
        }
    }

    showPiPRunning(runs) {
        if (runs <= 0 || runs >= 4) return;
        this.pipContainer.setVisible(true);
        this.pipText.setText(`TAKING ${runs} RUN${runs > 1 ? 'S' : ''}...`);
        this.time.delayedCall(2000, () => { this.pipContainer.setVisible(false); });
    }

    updateMinimap(ballPos) {
        this.minimapDots.clear(true, true);
        const scale = 90 / Config.pitch.boundaryRadius;

        this.fielderSystem.fielders.forEach(f => {
            const mx = (f.x - Config.world.centerX) * scale;
            const my = (f.y - Config.world.centerY) * scale;
            const dot = this.add.circle(mx, my, 3, 0x1a6bcc);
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
