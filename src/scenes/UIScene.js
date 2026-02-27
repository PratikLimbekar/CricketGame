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

        // Modern UI layout
        this.createTicker();
        this.createBatsmanPanel();
        this.createTimingMeter();
        this.createMinimap();
        this.createRunnerPiP();
        this.createScorecardOverlay();
        this.createWicketCard();
        this.createMilestoneOverlay();
        this.createOverlayText();

        this.scorecardPage = 'SUMMARY'; // SUMMARY or BATTING

        this.gameScene.events.on('updateUI', this.updateUI, this);
        this.gameScene.events.on('showOverlay', this.showOverlay, this);
        this.gameScene.events.on('updateMinimap', this.updateMinimap, this);
        this.gameScene.events.on('updateRunnerPiP', this.updateRunnerPiP, this);
        this.gameScene.events.on('showOverScorecard', this.showOverScorecard, this);
        this.gameScene.events.on('hideOverScorecard', this.hideOverScorecard, this);
        this.gameScene.events.on('showTiming', this.showTimingFeedback, this);
        this.gameScene.events.on('showWicketCard', this.showWicketCard, this);
        this.gameScene.events.on('hideWicketCard', this.hideWicketCard, this);
        this.gameScene.events.on('showMilestone', this.showMilestone, this);

        this.input.keyboard.on('keydown-LEFT', () => this.toggleScorecardPage('SUMMARY'));
        this.input.keyboard.on('keydown-RIGHT', () => this.toggleScorecardPage('BATTING'));

        this.updateUI();
        this.updateMinimap();
    }

    createTicker() {
        // Bottom Broadcast Ticker (Glassmorphism)
        const tickerY = 550;
        this.tickerContainer = this.add.container(400, tickerY);

        const bg = this.add.graphics();
        bg.fillStyle(0x0a192f, 0.9).fillRoundedRect(-380, -25, 760, 50, 8);
        bg.fillStyle(0xffd700, 1).fillRect(-380, 20, 760, 5);
        bg.lineStyle(1, 0xffffff, 0.2).strokeRoundedRect(-380, -25, 760, 50, 8);

        // Group 1: Score & Overs
        this.scoreValue = this.add.text(-360, 0, '0/0', {
            fontSize: '28px', fill: '#ffd700', fontStyle: 'bold'
        }).setOrigin(0, 0.5);

        this.oversValue = this.add.text(-280, 0, '0.0 OVS', {
            fontSize: '18px', fill: '#ffffff', fontStyle: 'bold'
        }).setOrigin(0, 0.5);

        // Group 2: Run Rate Info
        this.crrValue = this.add.text(-120, -10, 'CRR: 0.00', {
            fontSize: '14px', fill: '#a0aec0', fontStyle: 'bold'
        }).setOrigin(0, 0.5);
        this.rrrValue = this.add.text(-120, 10, 'RRR: 0.00', {
            fontSize: '14px', fill: '#ffd700', fontStyle: 'bold'
        }).setOrigin(0, 0.5);

        // Group 3: Target & Equation
        this.equationValue = this.add.text(360, 0, '120 NEEDED IN 120 BALLS', {
            fontSize: '18px', fill: '#ffffff', fontStyle: 'bold'
        }).setOrigin(1, 0.5);

        this.tickerContainer.add([bg, this.scoreValue, this.oversValue, this.crrValue, this.rrrValue, this.equationValue]);
    }

    createBatsmanPanel() {
        // Combined Batsmen Panel at Top Left
        this.batsmanPanel = this.add.container(20, 20);
        const bg = this.add.graphics()
            .fillStyle(0x0a192f, 0.8)
            .fillRoundedRect(0, 0, 240, 80, 10)
            .lineStyle(2, 0xffd700, 0.4)
            .strokeRoundedRect(0, 0, 240, 80, 10);

        // Header
        const header = this.add.text(120, 12, 'BATSMEN', {
            fontSize: '11px', fill: '#ffd700', fontStyle: 'bold', letterSpacing: 2
        }).setOrigin(0.5, 0);

        this.strikerName = this.add.text(15, 30, 'ROHIT SHARMA', { fontSize: '14px', fill: '#ffffff', fontStyle: 'bold' });
        this.strikerScoreDisplay = this.add.text(225, 30, '0(0)', { fontSize: '14px', fill: '#ffd700', fontStyle: 'bold' }).setOrigin(1, 0);

        this.nsText = this.add.text(15, 52, 'V. Kohli 0(0)', { fontSize: '13px', fill: '#a0aec0' });

        this.batsmanPanel.add([bg, header, this.strikerName, this.strikerScoreDisplay, this.nsText]);
    }

    createTimingMeter() {
        // Bottom Right Timing Feedback
        this.timingMeter = this.add.container(710, 500).setVisible(false);
        const bg = this.add.graphics()
            .fillStyle(0x0a192f, 0.85)
            .fillRoundedRect(-70, -15, 140, 30, 4)
            .lineStyle(1, 0xffffff, 0.3).strokeRoundedRect(-70, -15, 140, 30, 4);

        this.timingText = this.add.text(0, 0, 'PERFECT', {
            fontSize: '14px', fill: '#00ff00', fontStyle: 'bold'
        }).setOrigin(0.5);

        this.timingMeter.add([bg, this.timingText]);
    }

    showTimingFeedback(label, color) {
        this.timingText.setText(label.toUpperCase()).setFill(color || '#ffffff');
        this.timingMeter.setVisible(true).setAlpha(0);
        this.tweens.add({
            targets: this.timingMeter,
            alpha: 1,
            duration: 200,
            yoyo: true,
            hold: 1200,
            onComplete: () => this.timingMeter.setVisible(false)
        });
    }

    createOverlayText() {
        this.statusText = this.add.text(400, 280, '', {
            fontSize: '48px', fill: '#ffffff', fontStyle: '900', stroke: '#000000', strokeThickness: 8,
            align: 'center', shadow: { offsetX: 0, offsetY: 0, color: '#ffd700', blur: 15, fill: true }
        }).setOrigin(0.5).setVisible(false);

        this.subtitleText = this.add.text(400, 330, '', {
            fontSize: '22px', fill: '#ffd700', fontStyle: 'bold'
        }).setOrigin(0.5).setVisible(false);
    }
    createMinimap() {
        this.minimapContainer = this.add.container(710, 80);
        const outer = this.add.circle(0, 0, 70, 0x0a192f, 0.6).setStrokeStyle(2, 0xffffff, 0.3);
        const infield = this.add.circle(0, 0, 32, 0xffffff, 0.1).setStrokeStyle(1, 0xffffff, 0.2);
        const pitch = this.add.rectangle(0, 0, 6, 30, 0xe2c695, 0.8);
        this.minimapContainer.add([outer, infield, pitch]);
        this.minimapDots = this.add.group();
        this.minimapBall = this.add.circle(0, 0, 3.5, 0xff2222).setVisible(false).setDepth(1);
        this.minimapBall.setStrokeStyle(1, 0xffffff);
        this.minimapContainer.add(this.minimapBall);
    }

    createRunnerPiP() {
        // Picture-in-Picture for Running between wickets
        this.runnerPiP = this.add.container(400, 100).setVisible(false);
        const bg = this.add.graphics()
            .fillStyle(0x0a192f, 0.7)
            .fillRoundedRect(-100, -25, 200, 50, 10)
            .lineStyle(2, 0xffffff, 0.2)
            .strokeRoundedRect(-100, -25, 200, 50, 10);

        // Mini pitch line
        const pitch = this.add.graphics()
            .lineStyle(3, 0xe2c695, 0.8)
            .lineBetween(-70, 0, 70, 0);

        // Crease markers
        const c1 = this.add.rectangle(-70, 0, 2, 12, 0xffffff);
        const c2 = this.add.rectangle(70, 0, 2, 12, 0xffffff);

        // Batsmen dots
        this.runner1 = this.add.circle(-70, 0, 5, 0x1a73e8).setStrokeStyle(1, 0xffffff);
        this.runner2 = this.add.circle(70, 0, 5, 0xe67e22).setStrokeStyle(1, 0xffffff);

        this.runningText = this.add.text(0, 15, 'RUNNING...', {
            fontSize: '10px', fill: '#ffd700', fontStyle: 'bold'
        }).setOrigin(0.5, 0);

        this.runnerPiP.add([bg, pitch, c1, c2, this.runner1, this.runner2, this.runningText]);
    }

    updateRunnerPiP(progress, isRunning) {
        this.runnerPiP.setVisible(isRunning);
        if (!isRunning) return;

        // progress is 0 to 1
        const startX = -70;
        const endX = 70;

        // Runner 1 starts at -70, moves to 70
        this.runner1.x = startX + (endX - startX) * progress;
        // Runner 2 starts at 70, moves to -70
        this.runner2.x = endX - (endX - startX) * progress;
    }

    createScorecardOverlay() {
        this.scorecardOverlay = this.add.container(400, 300).setVisible(false).setDepth(100);
        const bg = this.add.graphics()
            .fillStyle(0x0a192f, 0.95)
            .fillRoundedRect(-250, -180, 500, 360, 12)
            .lineStyle(2, 0xffd700).strokeRoundedRect(-250, -180, 500, 360, 12);

        this.scorecardTitle = this.add.text(0, -150, 'MATCH SUMMARY', {
            fontSize: '24px', fill: '#ffd700', fontStyle: 'bold'
        }).setOrigin(0.5);

        // Container for Summary
        this.summaryContent = this.add.container(0, 0);
        this.scorecardBody = this.add.text(0, -100, '', {
            fontSize: '16px', fill: '#ffffff', align: 'center', lineSpacing: 10
        }).setOrigin(0.5, 0);
        this.summaryContent.add(this.scorecardBody);

        // Container for Batting Card
        this.battingContent = this.add.container(0, 0).setVisible(false);
        this.battingTable = this.add.text(0, -115, '', {
            fontSize: '13px', fill: '#ffffff', lineSpacing: 5, fontStyle: 'bold'
        }).setOrigin(0.5, 0);

        this.battingContent.add([this.battingTable]);

        this.scorecardNav = this.add.text(0, 115, 'BATTING CARD ►', {
            fontSize: '12px', fill: '#ffd700', fontStyle: 'bold'
        }).setOrigin(0.5);

        this.scorecardContinue = this.add.text(0, 150, 'PRESS SPACE TO CONTINUE', {
            fontSize: '14px', fill: '#ffd700', fontStyle: 'bold'
        }).setOrigin(0.5);

        this.scorecardOverlay.add([bg, this.scorecardTitle, this.summaryContent, this.battingContent, this.scorecardNav, this.scorecardContinue]);
    }

    createMilestoneOverlay() {
        this.milestoneOverlay = this.add.container(400, 200).setVisible(false).setDepth(200);
        const bg = this.add.graphics()
            .fillStyle(0x000000, 0.85)
            .fillRect(-400, -50, 800, 100);

        this.milestoneText = this.add.text(0, 0, '', {
            fontSize: '32px', fill: '#ffd700', fontStyle: 'bold', stroke: '#000000', strokeThickness: 4
        }).setOrigin(0.5);

        this.milestoneSub = this.add.text(0, 35, '', {
            fontSize: '16px', fill: '#ffffff', fontStyle: 'bold'
        }).setOrigin(0.5);

        this.milestoneOverlay.add([bg, this.milestoneText, this.milestoneSub]);
    }

    showMilestone(batsman) {
        this.milestoneText.setText(`${batsman.score} REACHED!`);
        this.milestoneSub.setText(`${batsman.name.toUpperCase()} • ${batsman.balls} BALLS`);

        this.milestoneOverlay.setVisible(true).setAlpha(0).setScale(1.5);
        this.tweens.add({
            targets: this.milestoneOverlay,
            alpha: 1,
            scale: 1,
            duration: 500,
            ease: 'Back.easeOut'
        });

        this.time.delayedCall(3000, () => {
            this.tweens.add({
                targets: this.milestoneOverlay,
                alpha: 0,
                duration: 500,
                onComplete: () => this.milestoneOverlay.setVisible(false)
            });
        });
    }

    toggleScorecardPage(page) {
        if (!this.scorecardOverlay.visible) return;
        this.scorecardPage = page;
        this.updateScorecardView();
    }

    updateScorecardView() {
        const isBatting = this.scorecardPage === 'BATTING';
        this.summaryContent.setVisible(!isBatting);
        this.battingContent.setVisible(isBatting);
        this.scorecardTitle.setText(isBatting ? 'BATTING CARD' : 'MATCH SUMMARY');

        this.scorecardNav.setText(isBatting ? '◄ SUMMARY' : 'BATTING CARD ►');

        if (isBatting) {
            this.renderBattingCard();
        }
    }

    renderBattingCard() {
        const players = this.scoreSystem.battingCard;
        let table = 'PLAYER            R    B    4s   6s   SR\n';
        table += '--------------------------------------------\n';

        players.forEach(p => {
            const name = p.name.padEnd(16, ' ').substring(0, 16);

            if (p.isDNB) {
                table += `${name}  (Yet to Bat)\n`;
            } else {
                const r = p.score.toString().padStart(4, ' ');
                const b = p.balls.toString().padStart(4, ' ');
                const f = p.fours.toString().padStart(4, ' ');
                const s = p.sixes.toString().padStart(4, ' ');
                const sr = (p.balls > 0 ? (p.score / p.balls * 100) : 0).toFixed(1).padStart(6, ' ');
                table += `${name}  ${r} ${b} ${f} ${s} ${sr}\n`;
            }
        });

        this.battingTable.setText(table);
    }

    updateUI() {
        const score = this.scoreSystem.score;
        const wickets = this.scoreSystem.wickets;
        const overs = this.scoreSystem.overs;
        const balls = this.scoreSystem.ballsInOver;
        const target = this.scoreSystem.targetScore;

        const totalBallsBowled = (overs * 6) + balls;
        const totalBallsMax = Config.game.maxOvers * 6;
        const ballsLeft = Math.max(0, totalBallsMax - totalBallsBowled);
        const runsNeeded = Math.max(0, target - score);

        const crr = totalBallsBowled > 0 ? (score / (totalBallsBowled / 6)) : 0;
        const rrr = ballsLeft > 0 ? (runsNeeded / (ballsLeft / 6)) : 0;

        this.scoreValue.setText(`${score}/${wickets}`);
        this.oversValue.setText(`${overs}.${balls} OVERS`);
        this.crrValue.setText(`CRR: ${crr.toFixed(2)}`);
        this.rrrValue.setText(`RRR: ${rrr.toFixed(2)}`);

        if (runsNeeded > 0 && ballsLeft > 0) {
            this.equationValue.setText(`${runsNeeded} NEEDED IN ${ballsLeft} BALLS`);
        } else if (runsNeeded <= 0) {
            this.equationValue.setText(`TARGET REACHED`);
        } else {
            this.equationValue.setText(`INNINGS COMPLETED`);
        }

        const striker = this.scoreSystem.striker;
        this.strikerName.setText(`► ${striker.name.toUpperCase()}`);
        this.strikerScoreDisplay.setText(`${striker.score} (${striker.balls})`);

        const nonStriker = this.scoreSystem.nonStriker;
        this.nsText.setText(`• ${nonStriker.name} ${nonStriker.score}(${nonStriker.balls})`);
    }

    showOverlay(text, duration = 3000) {
        if (!text) {
            this.statusText.setVisible(false);
            this.subtitleText.setVisible(false);
            return;
        }

        // Clean up text
        const parts = text.split('\n');
        this.statusText.setText(parts[0].toUpperCase()).setVisible(true);
        if (parts[1]) {
            this.subtitleText.setText(parts[1]).setVisible(true);
        } else {
            this.subtitleText.setVisible(false);
        }

        // Animation
        this.statusText.setScale(0.5).setAlpha(0);
        this.tweens.add({
            targets: [this.statusText, this.subtitleText],
            scale: 1,
            alpha: 1,
            duration: 300,
            ease: 'Back.easeOut'
        });

        if (duration > 0) {
            this.time.delayedCall(duration, () => {
                this.tweens.add({
                    targets: [this.statusText, this.subtitleText],
                    alpha: 0,
                    duration: 500,
                    onComplete: () => {
                        this.statusText.setVisible(false);
                        this.subtitleText.setVisible(false);
                    }
                });
            });
        }
    }

    showOverScorecard(ballHistory, overNumber, isFinal = false) {
        if (isFinal) {
            const won = this.scoreSystem.isGameWon();
            this.scorecardTitle.setText(won ? 'VICTORY!' : 'MATCH OVER');
            this.scorecardContinue.setText('PRESS SPACE TO PLAY AGAIN');
        } else {
            this.scorecardTitle.setText(`END OF OVER ${overNumber}`);
            this.scorecardContinue.setText('PRESS SPACE TO CONTINUE');
        }

        const balls = (ballHistory || []).map(b => b === 'W' ? 'W' : `${b}`).join('  ');
        const overTotal = (ballHistory || []).reduce((sum, b) => sum + (b === 'W' ? 0 : (typeof b === 'number' ? b : 0)), 0);

        const lines = [
            `BALLS: ${balls}`,
            `OVER RUNS: ${overTotal}`,
            `--------------------------`,
            `SCORE: ${this.scoreSystem.score}/${this.scoreSystem.wickets}`,
            `TARGET: ${this.scoreSystem.targetScore} (${Math.max(0, this.scoreSystem.targetScore - this.scoreSystem.score)} NEEDED)`,
            `--------------------------`,
            `${this.scoreSystem.striker.name.toUpperCase()} - ${this.scoreSystem.striker.score} (${this.scoreSystem.striker.balls})`,
            `${this.scoreSystem.nonStriker.name.toUpperCase()} - ${this.scoreSystem.nonStriker.score} (${this.scoreSystem.nonStriker.balls})`
        ];

        this.scorecardBody.setText(lines.join('\n'));
        this.scorecardOverlay.setVisible(true);
        this.scorecardPage = 'SUMMARY';
        this.updateScorecardView();
    }

    hideOverScorecard() {
        this.scorecardOverlay.setVisible(false);
    }

    createWicketCard() {
        // Centred dismissal card, hidden by default
        this.wicketCard = this.add.container(400, 270).setVisible(false).setDepth(100);

        const W = 340, H = 200;
        const bg = this.add.graphics();
        bg.fillStyle(0x0a0a1a, 0.94).fillRoundedRect(-W / 2, -H / 2, W, H, 14);
        bg.lineStyle(2, 0xd4af37, 0.9).strokeRoundedRect(-W / 2, -H / 2, W, H, 14);
        bg.lineStyle(1, 0xffffff, 0.08).strokeRoundedRect(-W / 2 + 4, -H / 2 + 4, W - 8, H - 8, 11);

        const redBar = this.add.graphics();
        redBar.fillStyle(0xcc2233, 1).fillRoundedRect(-W / 2, -H / 2, W, 36, { tl: 14, tr: 14, bl: 0, br: 0 });

        this.wcHeader = this.add.text(0, -H / 2 + 18, 'WICKET!', {
            fontSize: '15px', fill: '#ffffff', fontStyle: 'bold', letterSpacing: 4
        }).setOrigin(0.5);

        this.wcName = this.add.text(0, -H / 2 + 58, '', {
            fontSize: '20px', fill: '#ffd700', fontStyle: 'bold'
        }).setOrigin(0.5);

        this.wcDismissal = this.add.text(0, -H / 2 + 82, '', {
            fontSize: '13px', fill: '#a0aec0'
        }).setOrigin(0.5);

        this.wcStats = this.add.text(0, -H / 2 + 118, '', {
            fontSize: '15px', fill: '#ffffff', align: 'center', lineSpacing: 6
        }).setOrigin(0.5);

        this.wcSR = this.add.text(0, -H / 2 + 158, '', {
            fontSize: '13px', fill: '#a0aec0'
        }).setOrigin(0.5);

        this.wicketCard.add([bg, redBar, this.wcHeader, this.wcName, this.wcDismissal, this.wcStats, this.wcSR]);
    }

    showWicketCard(batsman, reason) {
        if (!batsman) return;
        const sr = batsman.balls > 0 ? ((batsman.score / batsman.balls) * 100).toFixed(1) : '0.0';

        this.wcName.setText(batsman.name.toUpperCase());
        this.wcDismissal.setText(reason || 'OUT');
        this.wcStats.setText(`${batsman.score} (${batsman.balls})     4s: ${batsman.fours || 0}     6s: ${batsman.sixes || 0}`);
        this.wcSR.setText(`STRIKE RATE: ${sr}`);

        this.wicketCard.setAlpha(0).setVisible(true);
        this.tweens.add({
            targets: this.wicketCard,
            alpha: 1,
            duration: 350,
            ease: 'Back.easeOut'
        });

        // Auto-hide after 4 seconds
        if (this._wcTimer) this._wcTimer.remove();
        this._wcTimer = this.time.delayedCall(4000, () => {
            this.hideWicketCard();
        });
    }

    hideWicketCard() {
        if (!this.wicketCard.visible) return;
        if (this._wcTimer) { this._wcTimer.remove(); this._wcTimer = null; }
        this.tweens.add({
            targets: this.wicketCard,
            alpha: 0,
            duration: 300,
            onComplete: () => this.wicketCard.setVisible(false)
        });
    }

    updateMinimap(ballPos) {
        this.minimapDots.clear(true, true);
        const scale = 70 / Config.pitch.boundaryRadius;

        this.fielderSystem.fielders.forEach(f => {
            const mx = (f.x - Config.world.centerX) * scale;
            const my = (f.y - Config.world.centerY) * scale;
            const dot = this.add.circle(mx, my, 2.5, 0x1a73e8); // Professional blue dots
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
