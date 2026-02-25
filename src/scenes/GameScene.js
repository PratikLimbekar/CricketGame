import Phaser from 'phaser';
import { Config } from '../config';
import { BallSystem } from '../systems/BallSystem';
import { InputSystem } from '../systems/InputSystem';
import { ShotSystem } from '../systems/ShotSystem';
import { ScoreSystem } from '../systems/ScoreSystem';
import { FielderSystem } from '../systems/FielderSystem';

const CREASE_Y = Config.pitch.creaseY - 15;   // Batsman (striker) home Y
const BOWLER_Y = Config.pitch.spawnY - 15;     // Non-striker home Y
const CX = Config.world.centerX;

export default class GameScene extends Phaser.Scene {
    constructor() {
        super('GameScene');
        this.ballSystem = new BallSystem(this);
        this.inputSystem = new InputSystem(this);
        this.shotSystem = new ShotSystem(this);
        this.scoreSystem = new ScoreSystem();
        this.fielderSystem = new FielderSystem(this);

        this.gameState = 'READY';
        this.hasHitBall = false;
        this.hitBallObj = null;
        this.ballShadow = null;

        // Ground-position tracking (separate from visual display Y)
        this.ballGX = 0; this.ballGY = 0;
        this.ballVX = 0; this.ballVY = 0;
        this.ballHeight = 0; this.ballVelZ = 0;
        this.ballIsAirborne = false;

        // Per-over bowler type
        this._currentBowlerType = Math.random() > 0.5 ? 'Fast' : 'Spin';
        this._lastBowlerOver = -1;
    }

    create() {
        this.physics.world.setBounds(0, 0, Config.world.width, Config.world.height);

        // Field + boundary + pitch
        this.add.rectangle(CX, Config.world.centerY, Config.world.width, Config.world.height, 0x4CAF50);
        this.add.graphics().lineStyle(4, 0xffffff, 0.8)
            .strokeCircle(CX, Config.world.centerY, Config.pitch.boundaryRadius);
        this.add.rectangle(CX, Config.world.centerY, Config.pitch.width, Config.pitch.height, 0xe2c695);

        // Creases
        const g = this.add.graphics().lineStyle(3, 0xffffff, 1);
        g.lineBetween(CX - 40, Config.pitch.creaseY, CX + 40, Config.pitch.creaseY);
        g.lineBetween(CX - 40, Config.pitch.spawnY, CX + 40, Config.pitch.spawnY);

        // Stumps (both ends)
        this.add.rectangle(CX, Config.pitch.stumpsY, 15, 6, 0x8B5E3C).setDepth(3);
        this.add.rectangle(CX, Config.pitch.spawnY + 20, 15, 6, 0x8B5E3C).setDepth(3);

        // Striker (Modern Graphic)
        this.batsman = this.add.container(CX, CREASE_Y).setDepth(5);
        const body = this.add.rectangle(0, 0, 24, 32, 0x1a73e8, 1).setStrokeStyle(2, 0xffffff);
        const head = this.add.circle(0, -22, 10, 0xffcc99).setStrokeStyle(1, 0x000000);
        const padL = this.add.rectangle(-8, 16, 8, 20, 0xffffff).setStrokeStyle(1, 0xcccccc);
        const padR = this.add.rectangle(8, 16, 8, 20, 0xffffff).setStrokeStyle(1, 0xcccccc);
        this.batsman.add([padL, padR, body, head]);

        this.bat = this.add.rectangle(0, 15, 4, 24, 0x8b4513).setOrigin(0.5, 0).setDepth(6);
        this.batsman.add(this.bat);

        // Non-striker
        this.nonStrikerSprite = this.add.container(CX - 18, BOWLER_Y).setDepth(5);
        const nsBody = this.add.rectangle(0, 0, 22, 30, 0xe67e22, 1).setStrokeStyle(2, 0xffffff);
        const nsHead = this.add.circle(0, -20, 9, 0xffcc99).setStrokeStyle(1, 0x000000);
        this.nonStrikerSprite.add([nsBody, nsHead]);

        // Stamina Bar
        this.staminaBg = this.add.rectangle(0, -45, 40, 6, 0x440000).setDepth(6);
        this.staminaFill = this.add.rectangle(-20, -45, 40, 6, 0x00ff00).setOrigin(0, 0.5).setDepth(7);
        this.batsman.add([this.staminaBg, this.staminaFill]);

        // Camera: show both wickets at once (pitchMidpoint + lower zoom)
        const midY = (Config.pitch.creaseY + Config.pitch.spawnY) / 2;
        this.pitchAnchor = this.add.rectangle(CX, midY, 1, 1, 0, 0);
        this.cameras.main.setZoom(0.85);
        this.cameras.main.startFollow(this.pitchAnchor, true, 0.08, 0.08);

        // Init systems
        this.ballSystem.create();
        this.inputSystem.create();
        this.fielderSystem.create();

        // Launch UI overlay
        this.scene.launch('UIScene', {
            gameScene: this,
            scoreSystem: this.scoreSystem,
            fielderSystem: this.fielderSystem
        });

        this.events.on('shotAttempt', this.handleShot, this);
        this.events.on('ballPassed', this.handleBallPassed, this);

        this.input.keyboard.on('keydown-SPACE', () => {
            if (this.gameState === 'READY') this.bowl();
            else if (this.gameState === 'RESOLVED') this.nextBall();
            else if (this.gameState === 'SCORECARD') this.afterScorecard();
        });

        this.updateStaminaBar();
        this.events.emit('showOverlay', 'Press Space to Bowl', -1);
    }

    // ─── Stamina Bar ───────────────────────────────────────────
    updateStaminaBar() {
        if (!this.scoreSystem?.striker) return;
        const st = this.scoreSystem.striker.stamina;
        this.staminaFill.width = (st / 100) * 40;
        this.staminaFill.fillColor = st > 60 ? 0x00ff00 : st > 30 ? 0xffff00 : 0xff5500;
        // Positions are now relative to the batsman container
        this.staminaBg.x = 0;
        this.staminaFill.x = -20;
    }

    // ─── Bowler Type (per-over) ────────────────────────────────
    _getBowlerType() {
        const over = this.scoreSystem.overs;
        if (over !== this._lastBowlerOver) {
            this._currentBowlerType = Math.random() > 0.5 ? 'Fast' : 'Spin';
            this._lastBowlerOver = over;
        }
        return this._currentBowlerType;
    }

    // ─── Bowl ──────────────────────────────────────────────────
    bowl() {
        this.gameState = 'BOWLING';
        this.events.emit('showOverlay', '', 0);

        const speedBump = this.scoreSystem.overs * 12;
        const bowlerType = this._getBowlerType();

        const baseRange = bowlerType === 'Fast' ? Config.ball.fastSpeedRange : Config.ball.spinSpeedRange;

        this.ballSystem.deliver({
            min: baseRange.min + speedBump,
            max: baseRange.max + speedBump
        }, bowlerType);

        this.events.emit('showOverlay', `${bowlerType} Bowler`, 1200);
        this.hasHitBall = false;
        this.batsman.x = CX;
        this.updateStaminaBar();
    }

    // ─── Shot handling ─────────────────────────────────────────
    handleShot(shotData) {
        if (this.gameState !== 'BOWLING' || this.hasHitBall) return;

        if (shotData.direction.x === -1) { this.batsman.x = CX - 10; this.bat.angle = 45; }
        else if (shotData.direction.x === 1) { this.batsman.x = CX + 10; this.bat.angle = -45; }
        else { this.batsman.x = CX; this.bat.angle = 0; }
        this.bat.x = this.batsman.x;

        const ballPos = this.ballSystem.getPostion();
        const batsmanPos = { x: this.batsman.x, y: this.batsman.y };
        const stamina = this.scoreSystem.striker.stamina;
        const result = this.shotSystem.evaluateShot(ballPos, shotData, batsmanPos, stamina);

        this.scoreSystem.striker.stamina = Phaser.Math.Clamp(stamina + result.staminaChange, 0, 100);
        this.updateStaminaBar();
        this.hasHitBall = true;

        if (result.timingRating !== 'Miss!') {
            const colors = { 'Perfect': '#ffd700', 'Early': '#00ff00', 'Late': '#00ff00', 'Very Early': '#ff5500', 'Very Late': '#ff5500' };
            this.events.emit('showTiming', result.timingRating, colors[result.timingRating] || '#ffffff');
            this.events.emit('showOverlay', result.timingRating + '!', Config.fielder.shortMessageDuration);
        }

        if (result.outcome === 'Bowled') this.handleWicket('BOWLED');
        else if (result.outcome === 'Miss') this.showFeedbackText('Missed!', '#ff0000');
        else this.hitBall(result);
    }

    showFeedbackText(text, color) {
        const t = this.add.text(this.batsman.x, this.batsman.y - 60, text, {
            fontSize: '28px', fill: color, fontStyle: 'bold', stroke: '#000', strokeThickness: 5
        }).setOrigin(0.5).setDepth(20);
        this.tweens.add({ targets: t, y: t.y - 80, alpha: 0, duration: 1200, ease: 'Power2', onComplete: () => t.destroy() });
    }

    // ─── Hit Ball (Z-axis) ─────────────────────────────────────
    hitBall(result) {
        this.gameState = 'BALL_HIT';
        this.ballSystem.isResolved = true;
        this.ballSystem.ball.setVisible(false);
        this.ballSystem.pitchMarker.setVisible(false);

        const sp = this.ballSystem.getPostion();

        // Ground position trackers (these are the TRUE positions on the ground)
        this.ballGX = sp.x;
        this.ballGY = sp.y;
        // Increased speed cap (from 900 to 1400) to allow sixes to clear boundary effectively
        const speed = Math.min(result.trajectory.power * 68, 1200);
        this.ballVX = Math.cos(result.trajectory.angle) * speed;
        this.ballVY = Math.sin(result.trajectory.angle) * speed;

        // Z-axis: make velZ depend on trajectory power so stamina visibly changes arc height
        this.ballHeight = 0;
        // Airborne: velZ scales with power. 
        // Ground shots (X) now have much lower lift (max 45) to stay grounded.
        this.ballVelZ = result.isAirborne
            ? Math.min(result.trajectory.power * 88, 580)
            : Math.min(result.trajectory.power * 8, 45);
        this.ballIsAirborne = result.isAirborne;

        // Shadow stays on the ground plane
        this.ballShadow = this.add.ellipse(sp.x, sp.y, 18, 9, 0x000000, 0.5).setDepth(3);

        // Visual ball (will be offset upward by ballHeight each frame)
        this.hitBallObj = this.add.circle(sp.x, sp.y, Config.ball.radius, 0xffffff).setDepth(12);

        // Camera follows the ground shadow so we never see an empty sky
        this.cameras.main.startFollow(this.ballShadow, true, 0.05, 0.05);
        this.cameras.main.zoomTo(0.65, 1000, 'Sine.easeInOut');

        // Safety 8s auto-resolve
        this._ballTimeout = this.time.delayedCall(8000, () => {
            if (this.gameState === 'BALL_HIT') {
                const shotSide = this.ballGX > CX + 20 ? 'OFF' : (this.ballGX < CX - 20 ? 'LEG' : null);
                this.scoreSystem.recordBall(1, false, shotSide);
                this.events.emit('showOverlay', '+1 Run', Config.fielder.messageDuration);
                this._cleanupBall();
                this.resolveEndBall();
            }
        });
    }

    // ─── Ball-passed (no shot / missed) ───────────────────────
    handleBallPassed() {
        if (this.gameState !== 'BOWLING') return;
        if (!this.hasHitBall) {
            const bp = this.ballSystem.getPostion();
            const hitsStumps = Math.abs(bp.x - CX) <= 7.5 + Config.ball.radius;
            if (hitsStumps) {
                this.handleWicket('BOWLED');
            } else {
                this.scoreSystem.recordBall(0);
                this.events.emit('showOverlay', 'Dot Ball', Config.fielder.shortMessageDuration);
                this.resolveEndBall();
            }
        } else {
            this.scoreSystem.recordBall(0);
            this.resolveEndBall();
        }
    }

    handleWicket(reason) {
        this._cleanupBall();
        this.gameState = 'RESOLVED';
        this.scoreSystem.recordBall(0, true);
        this.events.emit('showOverlay', `OUT!\n${reason}`, -1);
        this._resetSprites();
        this.resolveEndBall();
    }

    // ─── Throw ball to stumps (fielder stays, throw animates) ─
    _throwBallToStumps(fielder, runs, onComplete) {
        // CRITICAL: set state immediately so the update loop doesn't re-enter this
        this.gameState = 'THROWING';
        this._cleanupBall();

        // Determine nearest stump to throw toward
        let targetStump = { x: CX, y: Config.pitch.stumpsY };
        if (fielder) {
            const dStriker = Phaser.Math.Distance.Between(fielder.x, fielder.y, CX, Config.pitch.stumpsY);
            const dBowler = Phaser.Math.Distance.Between(fielder.x, fielder.y, CX, Config.pitch.spawnY + 20);
            targetStump = dStriker < dBowler
                ? { x: CX, y: Config.pitch.stumpsY }
                : { x: CX, y: Config.pitch.spawnY + 20 };
        }

        const fromX = fielder ? fielder.x : CX;
        const fromY = fielder ? fielder.y : Config.world.centerY;

        // Create a throw projectile (bright yellow small circle)
        const throwBall = this.add.circle(fromX, fromY, 5, 0xffee44).setDepth(15);
        const throwShadow = this.add.ellipse(fromX, fromY, 12, 6, 0x000000, 0.35).setDepth(3);

        const throwDuration = 600; // ms — fast throw

        // Arc the throw ball toward the stump using two tweens:
        // One for X/Y ground travel, one for the upward arc via the visual Y offset
        let progress = 0;
        let done = false; // Guard: onComplete must fire exactly once
        const throwTimer = this.time.addEvent({
            delay: 16,
            repeat: Math.ceil(throwDuration / 16),
            callback: () => {
                if (done) return;
                progress = Math.min(progress + 16 / throwDuration, 1);
                const tx = Phaser.Math.Linear(fromX, targetStump.x, progress);
                const ty = Phaser.Math.Linear(fromY, targetStump.y, progress);
                // Parabolic arc: sin(progress*PI) peaks at halfway
                const arcH = Math.sin(progress * Math.PI) * 80;
                throwBall.setPosition(tx, ty - arcH);
                throwShadow.setPosition(tx, ty);
                const shadowS = Math.max(0.2, 1 - arcH / 120);
                throwShadow.setScale(shadowS);
                throwShadow.setAlpha(shadowS * 0.5);

                if (progress >= 1) {
                    done = true;
                    throwBall.destroy();
                    throwShadow.destroy();
                    this.events.emit('updateUI');

                    // AI Field Adjustment: check every few balls
                    if (this.scoreSystem.ballsInOver % 2 === 0) {
                        this.fielderSystem.adjustFieldBasedOnHistory(this.scoreSystem.shotHistory, this.scoreSystem.overs);
                    }

                    onComplete();
                }
            }
        });

        // Camera back to pitch view during throw
        this.cameras.main.startFollow(this.pitchAnchor, true, 0.1, 0.1);
        this.cameras.main.zoomTo(0.85, 400, 'Sine.easeInOut');
    }

    _cleanupBall() {
        if (this.hitBallObj) { this.hitBallObj.destroy(); this.hitBallObj = null; }
        if (this.ballShadow) { this.ballShadow.destroy(); this.ballShadow = null; }
        if (this._ballTimeout) { this._ballTimeout.remove(); this._ballTimeout = null; }
    }

    _resetSprites() {
        // Snap batsmen back to correct ends
        this.batsman.setPosition(CX, CREASE_Y);
        this.bat.angle = 0;
        this.nonStrikerSprite.setPosition(CX - 18, BOWLER_Y);
        this.updateStaminaBar();
    }

    // ─── Resolve end of ball ───────────────────────────────────
    resolveEndBall() {
        this.gameState = 'RESOLVED';
        this.events.emit('updateUI');
        this._cleanupBall();

        this.cameras.main.startFollow(this.pitchAnchor, true, 0.1, 0.1);
        this.cameras.main.zoomTo(0.85, 800, 'Sine.easeInOut');

        if (this.scoreSystem.isGameOver()) {
            const msg = this.scoreSystem.isGameWon() ? 'YOU WIN! 🏆' : 'MATCH OVER';
            this.events.emit('showOverlay', msg, -1);
            this.gameState = 'GAMEOVER';
            return;
        }

        if (this.scoreSystem.overJustCompleted) {
            this.scoreSystem.overJustCompleted = false;
            this.gameState = 'SCORECARD';
            const lastOvHistory = this.scoreSystem.overHistory[this.scoreSystem.overHistory.length - 1];
            this.events.emit('showOverScorecard', lastOvHistory, this.scoreSystem.overs);
        }
    }

    afterScorecard() {
        this.events.emit('hideOverScorecard');
        this.gameState = 'READY';
        this.events.emit('showOverlay', 'Press Space to Bowl', -1);
    }

    // ─── Next Ball ────────────────────────────────────────────
    nextBall() {
        if (this.scoreSystem.isGameOver()) return;
        this._resetSprites();
        this.gameState = 'READY';
        this.events.emit('showOverlay', 'Press Space to Bowl', -1);
        this.ballSystem.reset();
        this.fielderSystem.resetFielders();
        this.fielderSystem.updateFielders(this.scoreSystem.overs);
        this.events.emit('updateMinimap', null);
    }

    // ─── Main Update Loop ─────────────────────────────────────
    update(time, delta) {
        this.ballSystem.update(time, delta);
        this.inputSystem.update();

        if (this.gameState !== 'BALL_HIT' || !this.hitBallObj) return;

        const dt = delta / 1000;

        // ── Ground position movement ──
        this.ballGX += this.ballVX * dt;
        this.ballGY += this.ballVY * dt;

        // World edge clamping + bounce
        this.ballGX = Phaser.Math.Clamp(this.ballGX, 50, Config.world.width - 50);
        this.ballGY = Phaser.Math.Clamp(this.ballGY, 50, Config.world.height - 50);
        if (this.ballGX <= 50 || this.ballGX >= Config.world.width - 50) this.ballVX *= -0.5;
        if (this.ballGY <= 50 || this.ballGY >= Config.world.height - 50) this.ballVY *= -0.5;

        // Ground friction: Only apply significant friction when the ball is on the grass
        const friction = this.ballHeight > 0 ? 0.996 : 0.984; // much less friction in the air
        this.ballVX *= friction;
        this.ballVY *= friction;

        // ── Z-axis (gravity) ──
        this.ballVelZ -= 620 * dt;
        this.ballHeight += this.ballVelZ * dt;

        if (this.ballHeight <= 0) {
            this.ballHeight = 0;
            if (Math.abs(this.ballVelZ) > 55) {
                // Bounce with energy loss
                this.ballVelZ = Math.abs(this.ballVelZ) * 0.38;
                this.ballVX *= 0.83;
                this.ballVY *= 0.83;
            } else {
                this.ballVelZ = 0;
            }
        }

        this.ballIsAirborne = this.ballHeight > Config.fielder.groundHeight;

        // ── Visual update ──
        // Ball visual Y is offset UPWARD by half the height (perspective projection)
        this.hitBallObj.setPosition(this.ballGX, this.ballGY - this.ballHeight * 0.5);
        // Scale ball up slightly when high in the air for visual clarity
        const ballScale = 1 + this.ballHeight / 600;
        this.hitBallObj.setScale(ballScale);

        if (this.ballShadow) {
            this.ballShadow.setPosition(this.ballGX, this.ballGY);
            const shadowScale = Math.max(0.2, 1 - this.ballHeight / 450);
            this.ballShadow.setScale(shadowScale);
            this.ballShadow.setAlpha(shadowScale * 0.55);
        }

        this.events.emit('updateMinimap', { x: this.ballGX, y: this.ballGY });

        // ── Fielding check uses GROUND position ──
        const groundProxy = {
            x: this.ballGX, y: this.ballGY,
            velocity: { x: this.ballVX, y: this.ballVY },
            ballHeight: this.ballHeight,
            isAirborne: this.ballIsAirborne
        };
        const fieldResult = this.fielderSystem.update(time, delta, groundProxy);

        if (fieldResult.fielded) {
            if (fieldResult.caught) {
                this.handleWicket(`Caught by ${fieldResult.fielderName}`);
            } else {
                // Runs based on how far the ball is from stumps:
                // Simulates whether batsmen have time to complete 1, 2, or 3 runs
                // before the throw returns. 3 runs are intentionally very rare —
                // only possible on very long hits AND a low-probability roll (15%).
                const dist = Phaser.Math.Distance.Between(this.ballGX, this.ballGY, CX, Config.world.centerY);
                let runs;
                if (dist > 680 && Math.random() < 0.15) {
                    runs = 3;
                } else if (dist > 420) {
                    runs = 2;
                } else {
                    runs = 1;
                }

                const shotSide = this.ballGX > CX + 25 ? 'OFF' : (this.ballGX < CX - 25 ? 'LEG' : null);
                this.events.emit('showOverlay', `Fielded!  +${runs} Run${runs > 1 ? 's' : ''}`, Config.fielder.messageDuration);
                this._throwBallToStumps(fieldResult.fielder, runs, () => {
                    this.scoreSystem.recordBall(runs, false, shotSide);
                    this.resolveEndBall();
                });
            }
            return;
        }

        // ── Boundary check ──
        const dist = Phaser.Math.Distance.Between(this.ballGX, this.ballGY, CX, Config.world.centerY);
        if (dist >= Config.pitch.boundaryRadius) {
            // 6 if still airborne when it crosses, else 4
            const runs = this.ballIsAirborne ? 6 : 4;
            const shotSide = this.ballGX > CX + 50 ? 'OFF' : (this.ballGX < CX - 50 ? 'LEG' : null);
            this.events.emit('showOverlay', `${runs} RUNS!`, Config.fielder.messageDuration);
            this.scoreSystem.recordBall(runs, false, shotSide);
            this._cleanupBall();
            this.resolveEndBall();
            return;
        }

        // ── Ball stopped on ground ──
        // When the ball rolls to a stop, award 1 or 2 runs based on how far it
        // has come to rest from the stumps. 3 runs are never given for a stopped
        // ball — there is always time for the fielder to return it.
        if (Math.abs(this.ballVX) < 5 && Math.abs(this.ballVY) < 5 && this.ballHeight === 0) {
            const runs = dist > 480 ? 2 : 1;
            const shotSide = this.ballGX > CX + 20 ? 'OFF' : (this.ballGX < CX - 20 ? 'LEG' : null);
            this.events.emit('showOverlay', `+${runs} Run${runs > 1 ? 's' : ''}`, Config.fielder.messageDuration);
            this._throwBallToStumps(null, runs, () => {
                this.scoreSystem.recordBall(runs, false, shotSide);
                this.resolveEndBall();
            });
        }
    }
}
