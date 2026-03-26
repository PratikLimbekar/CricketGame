import Phaser from 'phaser';
import { Config } from '../config';

const FONT_FAMILY = Config.game.globalFont || 'Arial';

export default class UIScene extends Phaser.Scene {
    constructor() {
        super({ key: 'UIScene' });
    }

    create(data) {
        this.gameScene = data.gameScene;
        this.scoreSystem = data.scoreSystem;
        this.fielderSystem = data.fielderSystem;

        this.cx = Config.canvas.width / 2;
        this.cy = Config.canvas.height / 2;

        this.createTicker();
        this.createBatsmanPanel();
        this.createTimingMeter();
        this.createMinimap();
        this.createRunnerPiP();
        this.createScorecardOverlay();
        this.createWicketCard();
        this.createMilestoneOverlay();
        this.createOverlayText();
        this.createWinLossScreen();

        this.messageQueue = [];
        this.isProcessingQueue = false;
        this.isWaitingForSpace = false;

        this.scorecardPage = 'SUMMARY';

        this.gameScene.events.on('updateUI', this.updateUI, this);
        this.gameScene.events.on('showOverlay', this.showOverlay, this);
        this.gameScene.events.on('clearOverlay', this.clearOverlay, this);
        this.gameScene.events.on('updateMinimap', this.updateMinimap, this);
        this.gameScene.events.on('updateRunnerPiP', this.updateRunnerPiP, this);
        this.gameScene.events.on('showOverScorecard', this.showOverScorecard, this);
        this.gameScene.events.on('hideOverScorecard', this.hideOverScorecard, this);
        this.gameScene.events.on('showTiming', this.showTimingFeedback, this);
        this.gameScene.events.on('showWicketCard', this.showWicketCard, this);
        this.gameScene.events.on('hideWicketCard', this.hideWicketCard, this);
        this.gameScene.events.on('showMilestone', this.showMilestone, this);
        this.gameScene.events.on('showWinLossScreen', this.showWinLossScreen, this);

        this.input.keyboard.on('keydown-LEFT', () => this.toggleScorecardPage('SUMMARY'));
        this.input.keyboard.on('keydown-RIGHT', () => this.toggleScorecardPage('BATTING'));

        this.updateUI();
        this.updateMinimap();
    }

    createTicker() {
        const h = 45;
        const tickerY = Config.canvas.height - (h / 2);
        this.tickerContainer = this.add.container(this.cx, tickerY).setDepth(100);

        const w = Config.canvas.width;
        const bg = this.add.graphics();
        bg.fillStyle(0x1a202c, 1).fillRect(-w / 2, -h / 2, w, h);
        bg.lineStyle(2, 0x2d3748, 1).strokeRect(-w / 2, -h / 2, w, h);
        bg.fillStyle(0xd4af37, 1).fillRect(-w / 2, -h / 2, w, 2); // subtle gold top border

        const textStyle = { fontFamily: FONT_FAMILY, fontSize: '18px', fill: '#e2e8f0' };
        const highlightStyle = { fontFamily: FONT_FAMILY, fontSize: '18px', fill: '#d4af37', fontStyle: 'bold' };

        this.scoreValue = this.add.text(-w / 2 + 30, 0, 'Score: 0/0', highlightStyle).setOrigin(0, 0.5);
        this.oversValue = this.add.text(-w / 2 + 180, 0, 'Overs: 0.0', textStyle).setOrigin(0, 0.5);
        this.crrValue = this.add.text(-w / 2 + 320, 0, 'Crr: 0.00', textStyle).setOrigin(0, 0.5);
        this.rrrValue = this.add.text(-w / 2 + 450, 0, 'Rrr: 0.00', textStyle).setOrigin(0, 0.5);

        this.equationValue = this.add.text(w / 2 - 180, 0, '120 Needed', highlightStyle).setOrigin(1, 0.5);
        this.bowlerTickerValue = this.add.text(w / 2 - 20, 0, 'Bowler: Fast', textStyle).setOrigin(1, 0.5);

        this.tickerContainer.add([bg, this.scoreValue, this.oversValue, this.crrValue, this.rrrValue, this.equationValue, this.bowlerTickerValue]);
    }

    createBatsmanPanel() {
        this.batsmanPanel = this.add.container(20, 20);
        const bg = this.add.graphics()
            .fillStyle(0x0a192f, 0.8)
            .fillRoundedRect(0, 0, 300, 95, 10)
            .lineStyle(2, 0xffd700, 0.4)
            .strokeRoundedRect(0, 0, 300, 95, 10);

        const header = this.add.text(150, 15, 'Batsmen', {
            fontFamily: FONT_FAMILY, fontSize: '13px', fill: '#ffd700', fontStyle: 'bold', letterSpacing: 2
        }).setOrigin(0.5, 0);

        this.strikerName = this.add.text(20, 38, 'ROHIT SHARMA', { fontFamily: FONT_FAMILY, fontSize: '17px', fill: '#ffffff', fontStyle: 'bold' });
        this.strikerScoreDisplay = this.add.text(280, 38, '0(0)', { fontFamily: FONT_FAMILY, fontSize: '17px', fill: '#ffd700', fontStyle: 'bold' }).setOrigin(1, 0);

        this.nsText = this.add.text(20, 65, 'V. Kohli 0(0)', { fontFamily: FONT_FAMILY, fontSize: '15px', fill: '#a0aec0' });

        this.batsmanPanel.add([bg, header, this.strikerName, this.strikerScoreDisplay, this.nsText]);
    }

    createTimingMeter() {
        this.timingMeter = this.add.container(Config.canvas.width - 100, Config.canvas.height - 110).setVisible(false);
        const bg = this.add.graphics()
            .fillStyle(0x0a192f, 0.85)
            .fillRoundedRect(-80, -18, 160, 36, 4)
            .lineStyle(1, 0xffffff, 0.3).strokeRoundedRect(-80, -18, 160, 36, 4);

        this.timingText = this.add.text(0, 0, 'Perfect', {
            fontFamily: FONT_FAMILY, fontSize: '16px', fill: '#00ff00', fontStyle: 'bold'
        }).setOrigin(0.5);

        this.timingMeter.add([bg, this.timingText]);
    }

    showTimingFeedback(label, color) {
        this.timingText.setText(label).setFill(color || '#ffffff');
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
        this.statusText = this.add.text(this.cx, 320, '', {
            fontFamily: FONT_FAMILY, fontSize: '42px', fill: '#ffffff', fontStyle: '900', stroke: '#000000', strokeThickness: 6,
            align: 'center', shadow: { offsetX: 0, offsetY: 0, color: '#ffd700', blur: 15, fill: true }
        }).setOrigin(0.5).setVisible(false);

        this.subtitleText = this.add.text(this.cx, 370, '', {
            fontFamily: FONT_FAMILY, fontSize: '22px', fill: '#ffd700', fontStyle: 'bold'
        }).setOrigin(0.5).setVisible(false);
    }

    createMinimap() {
        this.minimapContainer = this.add.container(Config.canvas.width - 90, 100);
        const outer = this.add.circle(0, 0, 80, 0x0a192f, 0.6).setStrokeStyle(2, 0xffffff, 0.3);
        const infield = this.add.circle(0, 0, 38, 0xffffff, 0.1).setStrokeStyle(1, 0xffffff, 0.2);
        const pitch = this.add.rectangle(0, 0, 7, 34, 0xe2c695, 0.8);
        this.minimapContainer.add([outer, infield, pitch]);
        this.minimapDots = this.add.group();
        this.minimapBall = this.add.circle(0, 0, 4.5, 0xff2222).setVisible(false).setDepth(1);
        this.minimapBall.setStrokeStyle(1, 0xffffff);
        this.minimapContainer.add(this.minimapBall);
    }

    createRunnerPiP() {
        this.runnerPiP = this.add.container(this.cx, 130).setVisible(false);
        const bg = this.add.graphics()
            .fillStyle(0x0a192f, 0.7)
            .fillRoundedRect(-120, -30, 240, 60, 10)
            .lineStyle(2, 0xffffff, 0.2)
            .strokeRoundedRect(-120, -30, 240, 60, 10);

        const pitch = this.add.graphics()
            .lineStyle(4, 0xe2c695, 0.8)
            .lineBetween(-85, 0, 85, 0);

        const c1 = this.add.rectangle(-85, 0, 3, 16, 0xffffff);
        const c2 = this.add.rectangle(85, 0, 3, 16, 0xffffff);

        this.runner1 = this.add.circle(-85, 0, 6, 0x1a73e8).setStrokeStyle(1.5, 0xffffff);
        this.runner2 = this.add.circle(85, 0, 6, 0xe67e22).setStrokeStyle(1.5, 0xffffff);

        this.runningText = this.add.text(0, 18, 'Running...', {
            fontFamily: FONT_FAMILY, fontSize: '13px', fill: '#ffd700', fontStyle: 'bold'
        }).setOrigin(0.5, 0);

        this.runnerPiP.add([bg, pitch, c1, c2, this.runner1, this.runner2, this.runningText]);
    }

    updateRunnerPiP(progress, isRunning) {
        this.runnerPiP.setVisible(isRunning);
        if (!isRunning) return;

        const startX = -85;
        const endX = 85;

        this.runner1.x = startX + (endX - startX) * progress;
        this.runner2.x = endX - (endX - startX) * progress;
    }

    createScorecardOverlay() {
        this.scorecardOverlay = this.add.container(this.cx, this.cy).setVisible(false).setDepth(200);
        const bg = this.add.graphics()
            .fillStyle(0x0a192f, 0.98)
            .fillRoundedRect(-340, -280, 680, 560, 20)
            .lineStyle(4, 0xffd700).strokeRoundedRect(-340, -280, 680, 560, 20);

        this.scorecardTitle = this.add.text(0, -235, 'Match Summary', {
            fontFamily: FONT_FAMILY, fontSize: '34px', fill: '#ffd700', fontStyle: 'bold'
        }).setOrigin(0.5);

        this.summaryContent = this.add.container(0, 0);
        this.scorecardBody = this.add.text(0, -120, '', {
            fontFamily: FONT_FAMILY, fontSize: '22px', fill: '#ffffff', align: 'center', lineSpacing: 18
        }).setOrigin(0.5, 0);
        this.summaryContent.add(this.scorecardBody);

        this.battingContent = this.add.container(0, 0).setVisible(false);
        this.scorecardNav = this.add.text(0, 205, 'Batting Card ►', {
            fontFamily: FONT_FAMILY, fontSize: '16px', fill: '#ffd700', fontStyle: 'bold'
        }).setOrigin(0.5);

        this.scorecardContinue = this.add.text(0, 240, 'Press Space To Continue', {
            fontFamily: FONT_FAMILY, fontSize: '19px', fill: '#ffffff', fontStyle: 'bold'
        }).setOrigin(0.5);

        this.scorecardOverlay.add([bg, this.scorecardTitle, this.summaryContent, this.battingContent, this.scorecardNav, this.scorecardContinue]);
    }

    createWinLossScreen() {
        this.winLossScreen = this.add.container(this.cx, this.cy).setVisible(false).setDepth(300);

        const overlayBg = this.add.rectangle(0, 0, Config.canvas.width, Config.canvas.height, 0x000000, 0.9);

        this.wlGraphic = this.add.graphics();

        this.wlTitle = this.add.text(0, -80, 'Outcome', {
            fontFamily: FONT_FAMILY, fontSize: '72px', fill: '#fff', fontStyle: '900', shadow: { offsetX: 0, offsetY: 0, color: '#000', blur: 10, fill: true }
        }).setOrigin(0.5);

        this.wlSubtitle = this.add.text(0, 0, '', {
            fontFamily: FONT_FAMILY, fontSize: '28px', fill: '#aaa'
        }).setOrigin(0.5);

        this.wlContinue = this.add.text(0, 150, 'Press Space To Continue', {
            fontFamily: FONT_FAMILY, fontSize: '24px', fill: '#fff', fontStyle: 'bold'
        }).setOrigin(0.5);

        this.tweens.add({
            targets: this.wlContinue,
            alpha: 0.3, duration: 800, yoyo: true, repeat: -1
        });

        this.winLossScreen.add([overlayBg, this.wlGraphic, this.wlTitle, this.wlSubtitle, this.wlContinue]);
    }

    showWinLossScreen(won, stats) {
        this.scorecardOverlay.setVisible(false); // Hide the standard generic scorecard

        this.wlTitle.setText(won ? 'Victory!' : 'Defeat!');
        this.wlTitle.setFill(won ? '#4CAF50' : '#f44336');

        this.wlSubtitle.setText(stats); // Show final match stats/overs

        this.winLossScreen.setVisible(true).setAlpha(0);
        this.tweens.add({ targets: this.winLossScreen, alpha: 1, duration: 600, ease: 'Power2' });
    }

    createMilestoneOverlay() {
        this.milestoneOverlay = this.add.container(this.cx, 250).setVisible(false).setDepth(200);
        const bg = this.add.graphics()
            .fillStyle(0x000000, 0.85)
            .fillRect(-this.cx, -60, Config.canvas.width, 120);

        this.milestoneText = this.add.text(0, -10, '', {
            fontFamily: FONT_FAMILY, fontSize: '42px', fill: '#ffd700', fontStyle: 'bold', stroke: '#000000', strokeThickness: 5
        }).setOrigin(0.5);

        this.milestoneSub = this.add.text(0, 35, '', {
            fontFamily: FONT_FAMILY, fontSize: '20px', fill: '#ffffff', fontStyle: 'bold'
        }).setOrigin(0.5);

        this.milestoneOverlay.add([bg, this.milestoneText, this.milestoneSub]);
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
        this.scorecardTitle.setText(isBatting ? 'Batting Card' : 'Match Summary');

        this.scorecardNav.setText(isBatting ? '◄ Summary' : 'Batting Card ►');

        if (isBatting) {
            this.renderBattingCard();
        }
    }

    renderBattingCard() {
        this.battingContent.removeAll(true);
        const players = this.scoreSystem.battingCard;
        const headerStyle = { fontFamily: FONT_FAMILY, fontSize: '16px', fill: '#ffd700', fontStyle: 'bold' };
        const rowStyle = { fontFamily: FONT_FAMILY, fontSize: '15px', fill: '#ffffff' };
        const userStyle = { fontFamily: FONT_FAMILY, fontSize: '15px', fill: '#ffd700', fontStyle: 'bold' };
        const dnbStyle = { fontFamily: FONT_FAMILY, fontSize: '14px', fill: '#555555', fontStyle: 'italic' };

        const startY = -185;
        const col = { name: -290, r: -5, b: 50, f: 105, s: 155, sr: 260 };

        // Header
        this.battingContent.add([
            this.add.text(col.name, startY, 'Player', headerStyle),
            this.add.text(col.r, startY, 'R', headerStyle).setOrigin(1, 0),
            this.add.text(col.b, startY, 'B', headerStyle).setOrigin(1, 0),
            this.add.text(col.f, startY, '4s', headerStyle).setOrigin(1, 0),
            this.add.text(col.s, startY, '6s', headerStyle).setOrigin(1, 0),
            this.add.text(col.sr, startY, 'SR', headerStyle).setOrigin(1, 0)
        ]);

        players.forEach((p, i) => {
            const y = startY + 32 + i * 25;
            const isAtCrease = (this.scoreSystem.striker && p.name === this.scoreSystem.striker.name) ||
                (this.scoreSystem.nonStriker && p.name === this.scoreSystem.nonStriker.name);

            let style = p.isUser ? userStyle : rowStyle;
            let displayName = p.name;
            if (isAtCrease) {
                displayName = `▸ ${p.name}`;
                style = { ...style, fill: '#00d2ff', fontStyle: 'bold' }; // Highlight current strikers with blue hue
            }

            this.battingContent.add(this.add.text(col.name, y, displayName, style));

            if (p.isDNB) {
                this.battingContent.add(this.add.text(col.r, y, 'Yet to Bat', dnbStyle));
            } else {
                this.battingContent.add([
                    this.add.text(col.r, y, p.score, style).setOrigin(1, 0),
                    this.add.text(col.b, y, p.balls, style).setOrigin(1, 0),
                    this.add.text(col.f, y, p.fours, style).setOrigin(1, 0),
                    this.add.text(col.s, y, p.sixes, style).setOrigin(1, 0)
                ]);
                const srValue = (p.balls > 0 ? (p.score / p.balls * 100) : 0).toFixed(1);
                this.battingContent.add(this.add.text(col.sr, y, srValue, style).setOrigin(1, 0));
            }
        });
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

        this.scoreValue.setText(`Score: ${score}/${wickets}`);
        this.oversValue.setText(`Overs: ${overs}.${balls}`);
        this.crrValue.setText(`Crr: ${crr.toFixed(2)}`);
        this.rrrValue.setText(`Rrr: ${rrr.toFixed(2)}`);

        if (this.gameScene._currentBowlerType) {
            const bt = this.gameScene._currentBowlerType;
            this.bowlerTickerValue.setText(`Bowler: ${bt.charAt(0).toUpperCase() + bt.slice(1)}`);
        } else {
            this.bowlerTickerValue.setText('');
        }

        if (runsNeeded > 0 && ballsLeft > 0) {
            this.equationValue.setText(`${runsNeeded} Needed IN ${ballsLeft} Balls`);
        } else if (runsNeeded <= 0) {
            this.equationValue.setText(`Target Reached`);
        } else {
            this.equationValue.setText(`Innings Completed`);
        }

        const striker = this.scoreSystem.striker;
        this.strikerName.setText(`► ${striker.name}`);
        this.strikerScoreDisplay.setText(`${striker.score} (${striker.balls})`);

        const nonStriker = this.scoreSystem.nonStriker;
        this.nsText.setText(`• ${nonStriker.name} ${nonStriker.score}(${nonStriker.balls})`);
    }

    showOverlay(text, duration = 1500) {
        if (!text) return;
        this.messageQueue.push({ type: 'OVERLAY', text, duration });
        this.processQueue();
    }

    clearOverlay() {
        this.messageQueue = [];
        this.isProcessingQueue = false;
        this.statusText.setVisible(false).setAlpha(0);
        this.subtitleText.setVisible(false).setAlpha(0);
        this.tweens.killTweensOf([this.statusText, this.subtitleText]);
        if (this._overlayTimer) this._overlayTimer.remove();
    }

    _displayOverlay(text, duration) {
        const parts = text.split('\n');
        this.statusText.setText(parts[0]).setVisible(true);
        if (parts[1]) {
            this.subtitleText.setText(parts[1]).setVisible(true);
        } else {
            this.subtitleText.setVisible(false);
        }

        this.statusText.setScale(0.5).setAlpha(0);
        this.tweens.add({
            targets: [this.statusText, this.subtitleText],
            scale: 1, alpha: 1, duration: 300, ease: 'Back.easeOut'
        });

        if (duration > 0) {
            this._overlayTimer = this.time.delayedCall(duration, () => {
                this.tweens.add({
                    targets: [this.statusText, this.subtitleText],
                    alpha: 0, duration: 500,
                    onComplete: () => {
                        this.statusText.setVisible(false);
                        this.subtitleText.setVisible(false);
                        this.isProcessingQueue = false;
                        this.processQueue();
                    }
                });
            });
        }
    }

    processQueue() {
        if (this.isProcessingQueue || this.messageQueue.length === 0) return;

        this.isProcessingQueue = true;
        const msg = this.messageQueue.shift();

        if (msg.type === 'OVERLAY') {
            this._displayOverlay(msg.text, msg.duration);
        } else if (msg.type === 'MILESTONE') {
            this._displayMilestone(msg.batsman);
        }
    }

    showMilestone(batsman) {
        this.messageQueue.push({ type: 'MILESTONE', batsman });
        this.processQueue();
    }

    _displayMilestone(batsman) {
        this.isWaitingForSpace = true;
        this.milestoneText.setText(`${batsman.score} Reached!`);

        let sub = `${batsman.name} • ${batsman.balls} Balls`;
        if (batsman.latestBonus) {
            sub += `\n+${batsman.latestBonus.amount} ${batsman.latestBonus.stat.toUpperCase()} BONUS!`;
            batsman.latestBonus = null;
        }
        sub += `\n\n(Press Space to Continue)`;

        this.milestoneSub.setText(sub);

        this.milestoneOverlay.setVisible(true).setAlpha(0).setScale(1.5);
        this.tweens.add({
            targets: this.milestoneOverlay,
            alpha: 1, scale: 1, duration: 500, ease: 'Back.easeOut'
        });

        // Let GameScene know to handle celebration
        this.gameScene.startMilestoneCelebration();
    }

    dismissMilestone() {
        if (!this.isWaitingForSpace) return;
        this.isWaitingForSpace = false;

        this.tweens.add({
            targets: this.milestoneOverlay,
            alpha: 0, scale: 0.8, duration: 400,
            onComplete: () => {
                this.milestoneOverlay.setVisible(false);
                this.isProcessingQueue = false;
                this.gameScene.stopMilestoneCelebration();
                this.processQueue();
            }
        });
    }

    showOverScorecard(ballHistory, overNumber, isFinal = false) {
        if (isFinal) {
            this.scorecardTitle.setText(`Innings Completed`);
        } else {
            this.scorecardTitle.setText(`End of Over ${overNumber}`);
        }
        this.scorecardContinue.setText('Press Space To Continue');

        const balls = (ballHistory || []).map(b => b === 'W' ? 'W' : `${b}`).join('  ');
        const overTotal = (ballHistory || []).reduce((sum, b) => sum + (b === 'W' ? 0 : (typeof b === 'number' ? b : 0)), 0);

        const lines = [
            `Balls: ${balls}`,
            `Over Runs: ${overTotal}`,
            `--------------------------`,
            `Score: ${this.scoreSystem.score}/${this.scoreSystem.wickets}`,
            `Target: ${this.scoreSystem.targetScore}`,
            `(${Math.max(0, this.scoreSystem.targetScore - this.scoreSystem.score)} Needed)`,
            `--------------------------`,
            ` `,
            `${this.scoreSystem.striker.name} - ${this.scoreSystem.striker.score} (${this.scoreSystem.striker.balls})`,
            `${this.scoreSystem.nonStriker.name} - ${this.scoreSystem.nonStriker.score} (${this.scoreSystem.nonStriker.balls})`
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
        this.wicketCard = this.add.container(this.cx, 320).setVisible(false).setDepth(100);

        const W = 380, H = 220;
        const bg = this.add.graphics();
        bg.fillStyle(0x0a0a1a, 0.94).fillRoundedRect(-W / 2, -H / 2, W, H, 14);
        bg.lineStyle(2, 0xd4af37, 0.9).strokeRoundedRect(-W / 2, -H / 2, W, H, 14);
        bg.lineStyle(1, 0xffffff, 0.08).strokeRoundedRect(-W / 2 + 4, -H / 2 + 4, W - 8, H - 8, 11);

        const redBar = this.add.graphics();
        redBar.fillStyle(0xcc2233, 1).fillRoundedRect(-W / 2, -H / 2, W, 42, { tl: 14, tr: 14, bl: 0, br: 0 });

        this.wcHeader = this.add.text(0, -H / 2 + 21, 'Wicket!', {
            fontFamily: FONT_FAMILY, fontSize: '18px', fill: '#ffffff', fontStyle: 'bold', letterSpacing: 4
        }).setOrigin(0.5);

        this.wcName = this.add.text(0, -H / 2 + 65, '', {
            fontFamily: FONT_FAMILY, fontSize: '24px', fill: '#ffd700', fontStyle: 'bold'
        }).setOrigin(0.5);

        this.wcDismissal = this.add.text(0, -H / 2 + 95, '', {
            fontFamily: FONT_FAMILY, fontSize: '15px', fill: '#a0aec0'
        }).setOrigin(0.5);

        this.wcStats = this.add.text(0, -H / 2 + 135, '', {
            fontFamily: FONT_FAMILY, fontSize: '18px', fill: '#ffffff', align: 'center', lineSpacing: 6
        }).setOrigin(0.5);

        this.wcSR = this.add.text(0, -H / 2 + 180, '', {
            fontFamily: FONT_FAMILY, fontSize: '15px', fill: '#a0aec0'
        }).setOrigin(0.5);

        this.wicketCard.add([bg, redBar, this.wcHeader, this.wcName, this.wcDismissal, this.wcStats, this.wcSR]);
    }

    showWicketCard(batsman, reason) {
        if (!batsman) return;
        const sr = batsman.balls > 0 ? ((batsman.score / batsman.balls) * 100).toFixed(1) : '0.0';

        this.wcName.setText(batsman.name);
        this.wcDismissal.setText(reason || 'Out');
        this.wcStats.setText(`${batsman.score} (${batsman.balls})     4s: ${batsman.fours || 0}     6s: ${batsman.sixes || 0}`);
        this.wcSR.setText(`Strike Rate: ${sr}`);

        this.wicketCard.setAlpha(0).setVisible(true);
        this.tweens.add({
            targets: this.wicketCard,
            alpha: 1,
            duration: 350,
            ease: 'Back.easeOut'
        });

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
        const scale = 80 / Config.pitch.boundaryRadius;

        this.fielderSystem.fielders.forEach(f => {
            const mx = (f.x - Config.world.centerX) * scale;
            const my = (f.y - Config.world.centerY) * scale;
            const dot = this.add.circle(mx, my, 2.5, this.fielderSystem.fielderColor);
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
