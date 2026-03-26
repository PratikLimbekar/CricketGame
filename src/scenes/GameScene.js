import Phaser from 'phaser';
import { Config } from '../config';
import { BallSystem } from '../systems/BallSystem';
import { InputSystem } from '../systems/InputSystem';
import { ShotSystem } from '../systems/ShotSystem';
import { ScoreSystem } from '../systems/ScoreSystem';
import { FielderSystem } from '../systems/FielderSystem';
import { StorageSystem } from '../systems/StorageSystem';

const BOWLER_Y = Config.pitch.spawnY - 15;     // Non-striker home Y
const CX = Config.world.centerX;
const GUARD_OFFSET = 15; // Batsman stands slightly on the leg side of the stumps (RHB)
const CREASE_Y = Config.pitch.creaseY - 15;   // Batsman (striker) home Y

export default class GameScene extends Phaser.Scene {
    constructor() {
        super('GameScene');
        this.ballSystem = new BallSystem(this);
        this.inputSystem = new InputSystem(this);
        this.shotSystem = new ShotSystem(this);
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
        this.hasBounced = false;

        this.isRunning = false;
        this.runnerProgress = 0;
        this.runsAttempted = 0;
        this.isThrowing = false;
        this.shouldShowScorecard = false;

        // Per-over bowler type
        this._currentBowlerType = Math.random() > 0.5 ? 'Fast' : 'Spin';
        this._lastBowlerOver = -1;
    }

    init(data) {
        this.gameMode = data.mode || 'quick';
        this.slotIndex = data.slotIndex;
        this.saveData = data.saveData;
        this.opponent = data.opponent;
        this.userIndex = data.userIndex !== undefined ? data.userIndex : -1;

        this.myColor = 0x1a73e8; // India blue
        this.theirColor = 0xfcd116; // Aus yellow
        if (this.gameMode === 'career' && this.saveData && this.opponent) {
            this.myColor = typeof this.saveData.country.color === 'string' ? parseInt(this.saveData.country.color.replace('#', '0x')) : this.saveData.country.color;
            this.theirColor = typeof this.opponent.color === 'string' ? parseInt(this.opponent.color.replace('#', '0x')) : this.opponent.color;
        }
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
        this.batsman = this.add.container(CX + GUARD_OFFSET, CREASE_Y).setDepth(5);
        const body = this.add.rectangle(0, 0, 24, 32, this.myColor, 1).setStrokeStyle(2, 0xffffff);
        const head = this.add.circle(0, -22, 10, 0xffcc99).setStrokeStyle(1, 0x000000);
        const padL = this.add.rectangle(-8, 16, 8, 20, 0xffffff).setStrokeStyle(1, 0xcccccc);
        const padR = this.add.rectangle(8, 16, 8, 20, 0xffffff).setStrokeStyle(1, 0xcccccc);
        this.batsman.add([padL, padR, body, head]);

        // The bat is now positioned at the bottom of the container to swing in an arc
        this.bat = this.add.rectangle(0, 10, 5, 30, 0x8b4513).setOrigin(2, 0).setDepth(6);
        this.batsman.add(this.bat);
        this.bat.angle = 20; // Default stance angle

        // Non-striker
        this.nonStrikerSprite = this.add.container(CX - 18, BOWLER_Y).setDepth(5);
        const nsBody = this.add.rectangle(0, 0, 22, 30, this.myColor, 1).setStrokeStyle(2, 0xffffff);
        const nsHead = this.add.circle(0, -20, 9, 0xffcc99).setStrokeStyle(1, 0x000000);
        this.nonStrikerSprite.add([nsBody, nsHead]);

        // Stamina Bar
        this.staminaBg = this.add.rectangle(0, -45, 40, 6, 0x440000).setDepth(6);
        this.staminaFill = this.add.rectangle(-20, -45, 40, 6, 0x00ff00).setOrigin(0, 0.5).setDepth(7);
        this.batsman.add([this.staminaBg, this.staminaFill]);

        // Camera: show both wickets at once (pitchMidpoint + lower zoom)
        const midY = (Config.pitch.creaseY + Config.pitch.spawnY) / 2;
        this.pitchAnchor = this.add.rectangle(CX, midY, 1, 1, 0, 0);
        this.cameras.main.setZoom(1.1); // Increased zoom for horizontally wider pitch view
        this.cameras.main.startFollow(this.pitchAnchor, true, 0.08, 0.08);

        // Init systems
        this.scoreSystem = new ScoreSystem(this.gameMode, this.userIndex, this.saveData);
        this.ballSystem.create();
        this.inputSystem.create();
        this.fielderSystem.create(this.theirColor);

        // Launch UI overlay
        this.scene.launch('UIScene', {
            gameScene: this,
            scoreSystem: this.scoreSystem,
            fielderSystem: this.fielderSystem
        });

        this.events.on('shotAttempt', this.handleShot, this);
        this.events.on('ballPassed', this.handleBallPassed, this);

        this.input.keyboard.on('keydown-SPACE', () => {
            if (this.gameState === 'SIMULATING' || this.isSimulatingPartner) return;

            // Always dismiss wicket card first if visible
            this.events.emit('hideWicketCard');

            if (this.gameState === 'READY') {
                if (this.isSimulatingPartner) return; // Prevent space spam during this
                // Determine if user is batting
                const isUserBatting = this.scoreSystem.striker && this.scoreSystem.striker.isUser;
                if (isUserBatting || this.gameMode !== 'career') {
                    this.bowl();
                }
            } else if (this.gameState === 'MILESTONE') {
                const ui = this.scene.get('UIScene');
                if (ui) ui.dismissMilestone();
            } else if (this.gameState === 'RESOLVED') {
                if (this.isSimulatingPartner) return;

                if (this.shouldShowScorecard) {
                    this.showScorecard(this.scoreSystem.isGameOver());
                } else {
                    const isUserBatting = this.scoreSystem.striker && this.scoreSystem.striker.isUser;
                    if (isUserBatting) {
                        this.nextBall();
                    }
                }
            } else if (this.gameState === 'SCORECARD') {
                if (this.scoreSystem.isGameOver()) {
                    this.showFinalResult();
                } else {
                    this.afterScorecard();
                }
            } else if (this.gameState === 'GAMEOVER') {
                this.returnToHub();
            }
        });

        this.updateStaminaBar();
        this.events.emit('showOverlay', 'Press Space to Bowl', -1);
        this.checkCareerAutomation();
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
        this.events.emit('clearOverlay');

        const speedBump = this.scoreSystem.overs * 12;
        const bowlerType = this._getBowlerType();
        this.events.emit('updateUI');

        // Unified zoom level (1.1) for both bowler types
        this.cameras.main.zoomTo(1.1, 1000, 'Sine.easeInOut');

        const baseRange = bowlerType === 'Fast' ? Config.ball.fastSpeedRange : Config.ball.spinSpeedRange;

        this.ballSystem.deliver({
            min: baseRange.min + speedBump,
            max: baseRange.max + speedBump
        }, bowlerType);

        this.hasHitBall = false;
        this.batsman.x = CX + GUARD_OFFSET;
        this.bat.angle = -20;
        this.updateStaminaBar();
    }

    // ─── Shot handling ─────────────────────────────────────────
    handleShot(shotData) {
        if (this.gameState !== 'BOWLING' || this.hasHitBall) return;

        this.hasHitBall = true;
        this.executeBatSwing(shotData);

        const ballPos = this.ballSystem.getPosition();
        const batsmanPos = { x: this.batsman.x, y: this.batsman.y };
        const stamina = this.scoreSystem.striker.stamina;
        const result = this.shotSystem.evaluateShot(ballPos, shotData, batsmanPos, stamina, this.scoreSystem.striker.stats);

        this.scoreSystem.striker.stamina = Phaser.Math.Clamp(stamina + result.staminaChange, 0, 100);
        this.updateStaminaBar();

        if (result.timingRating !== 'Miss!') {
            const colors = { 'Perfect': '#ffd700', 'Early': '#00ff00', 'Late': '#00ff00', 'Very Early': '#ff5500', 'Very Late': '#ff5500' };
            this.events.emit('showTiming', result.timingRating, colors[result.timingRating] || '#ffffff');
            this.events.emit('showOverlay', result.timingRating + '!', Config.fielder.shortMessageDuration);
        }

        if (result.outcome === 'Bowled') {
            // Delay Wicket call to allow ball to actually "touch" the stumps visually
            this.time.delayedCall(100, () => this.handleWicket('BOWLED'));
        } else if (result.outcome === 'Miss') {
            this.showFeedbackText('Missed!', '#ff0000');
        } else {
            this.hitBall(result);
        }
    }

    executeBatSwing(shotData) {
        // Technical Mapping for Right-Handed Batsman (RHB)
        // dx: -1 (Leg-Side/Left), 1 (Off-Side/Right)
        // dy: -1 (Forward/Up), 1 (Back/Down)
        const dx = shotData.direction.x;
        const dy = shotData.direction.y;

        // Defaults
        let footX = dx * 16;
        let footY = dy * 12;
        let duration = 250;
        let swing = { start: 20, end: -160, ease: 'Cubic.easeOut' }; // Mirror swing for RHB

        console.log("Dx: ", dx, " Dy: ", dy);
        // 8-Directional Technical Shot Map (RHB)
        if (dx === 0 && dy === 1) { // Straight Bat / Down the ground
            swing = { start: 10, end: -170, ease: 'Sine.easeOut' };
            footY = 18;
            footX = -18;
        } else if (dx === 1 && dy <= 0) { // Cut Shot (Top Right or Right) - Off-side
            // Moves horizontally from right to left (from body to outside)
            swing = { start: 150, end: -110, ease: 'Quint.easeOut' };
            footX = -20;
            footY = 12;
            duration = 180;
        } else if (dx === 1 && dy === 1) { // Cover Drive - Off-side (Bottom Right)
            swing = { start: 150, end: -110, ease: 'Cubic.easeOut' };
            footX = -18; footY = 12;
        } else if (dx === -1 && dy === 1) { // Lofted Shot (Bottom Left)
            // Slantingly from bottom right towards top left (mirrored)
            swing = { start: 120, end: 60, ease: 'Back.easeOut' };
            footX = -12; footY = 15;
            duration = 350;
        } else if (dx === -1 && dy === 0) { // Pull Shot (Left) - Leg-side
            swing = { start: 160, end: 40, ease: 'Quad.easeIn' };
            footX = -18;
        } else if (dx === -1 && dy === -1) { // Sweep Shot (Top Left) - Leg-side
            swing = { start: 140, end: 60, ease: 'Sine.easeInOut' };
            footX = -22; footY = 8;
            duration = 220;
        } else { // Backfoot Defense/Default
            swing = { start: 0, end: -150, ease: 'Power1.easeIn' };
            footY = 18;
        }



        // Move container (Footwork)
        this.tweens.add({
            targets: this.batsman,
            x: this.batsman.x + footX,
            y: this.batsman.y + footY,
            duration: 120,
            yoyo: true,
            hold: 300
        });

        // Swing bat
        this.bat.angle = swing.start;
        this.tweens.add({
            targets: this.bat,
            angle: swing.end,
            duration: duration,
            ease: swing.ease,
            onComplete: () => {
                this.tweens.add({
                    targets: this.bat,
                    angle: -20,
                    duration: 400,
                    delay: 500,
                    ease: 'Quad.easeInOut'
                });
            }
        });
    }

    showFeedbackText(text, color) {
        const t = this.add.text(this.batsman.x, this.batsman.y - 60, text, {
            fontSize: '20px', fill: color, fontStyle: 'bold', stroke: '#000', strokeThickness: 4
        }).setOrigin(0.5).setDepth(20);
        this.tweens.add({ targets: t, y: t.y - 60, alpha: 0, duration: 800, ease: 'Power2', onComplete: () => t.destroy() });
    }

    // ─── Hit Ball (Z-axis) ─────────────────────────────────────
    hitBall(result) {
        this.gameState = 'BALL_HIT';
        this.ballSystem.isResolved = true;
        this.ballSystem.ball.setVisible(false);
        this.ballSystem.pitchMarker.setVisible(false);

        const sp = this.ballSystem.getPosition();

        // Ground position trackers (these are the TRUE positions on the ground)
        this.ballGX = sp.x;
        this.ballGY = sp.y;
        // Increased speed cap (from 900 to 1400) to allow sixes to clear boundary effectively
        const speed = Math.min(result.trajectory.power * 68, 1200);
        this.ballVX = Math.cos(result.trajectory.angle) * speed;
        this.ballVY = Math.sin(result.trajectory.angle) * speed;

        // Z-axis: make velZ depend on trajectory power so stamina visibly changes arc height
        this.ballHeight = sp.z || 0;
        // Airborne: velZ scales with power. 
        // Ground shots (X) now have much lower lift (max 45) to stay grounded.
        this.ballVelZ = result.isAirborne
            ? Math.min(result.trajectory.power * 88, 580)
            : Math.min(result.trajectory.power * 8, 45);
        this.ballIsAirborne = result.isAirborne;
        this.hasBounced = false;
        this.hitStartTime = this.time.now; // Track time to calculate runs accurately
        this.targetRuns = -1; // Determined when ball is fielded/stops
        this.lastShotAngle = result.trajectory.angle; // Store for Wagon Wheel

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
            const bp = this.ballSystem.getPosition();
            const hitsStumps = Math.abs(bp.x - CX) <= 7.5 + Config.ball.radius;
            const belowStumps = bp.z <= Config.physics.stumpsHeight;

            if (hitsStumps && belowStumps) {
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
        this.isBallWicket = true;

        // Snap stats BEFORE rotation
        const dismissed = { ...this.scoreSystem.striker };
        this.scoreSystem.recordBall(0, true, null, this.lastShotAngle);

        this.events.emit('showWicketCard', dismissed, reason);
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
        this.batsman.setPosition(CX + GUARD_OFFSET, CREASE_Y);
        this.bat.angle = -20;
        this.nonStrikerSprite.setPosition(CX - 18, BOWLER_Y);
        this.updateStaminaBar();
    }

    // ─── Resolve end of ball ───────────────────────────────────
    resolveEndBall() {
        const wasSimulating = this.gameState === 'SIMULATING';
        this.gameState = 'RESOLVED';
        this.isRunning = false;
        this.isSimulatingPartner = false;
        this.runnerProgress = 0;
        this.events.emit('updateRunnerPiP', 0, false);
        this._resetSprites();
        this.events.emit('updateUI');
        this._cleanupBall();

        // Milestone Check
        if (this.scoreSystem.lastMilestoneBatsman) {
            const b = this.scoreSystem.lastMilestoneBatsman;
            if (b.isUser) {
                this.events.emit('showMilestone', b);
            } else {
                this.events.emit('showOverlay', `${b.name} crossed ${b.lastMilestone}!`, 2500);
            }
            this.scoreSystem.lastMilestoneBatsman = null;
        }

        this.cameras.main.startFollow(this.pitchAnchor, true, 0.1, 0.1);
        this.cameras.main.zoomTo(0.85, 800, 'Sine.easeInOut');

        if (wasSimulating) {
            // While fast forwarding, do NOT show the normal over complete UI
            if (this.scoreSystem.isGameOver()) {
                this.shouldShowScorecard = true;
                const won = this.scoreSystem.isGameWon();
                const msg = won ? 'You Win! 🏆' : 'Match Over';
                this.events.emit('showOverlay', msg + '\nPress Space For Summary', -1);
            }
            return;
        }

        if (this.scoreSystem.isGameOver()) {
            this.shouldShowScorecard = true;
            const won = this.scoreSystem.isGameWon();
            const msg = won ? 'You Win! 🏆' : 'Match Over';
            this.events.emit('showOverlay', msg + '\nPress Space For Summary', -1);
            this.gameState = 'RESOLVED'; // Keep it resolved so SPACE can trigger scorecard
            return;
        }

        if (this.scoreSystem.overJustCompleted) {
            this.shouldShowScorecard = true;
            if (!this.isBallWicket) {
                this.events.emit('showOverlay', 'Over Completed\nPress Space For Summary', -1);
            }
        }

        // Auto Advance / Prompt Next Ball logic
        if (!this.shouldShowScorecard && this.gameMode === 'career') {
            const isUserBatting = this.scoreSystem.striker && this.scoreSystem.striker.isUser;
            if (!isUserBatting) {
                // If user isn't striker, simulate next ball immediately (or fast forward deals with it)
                this.time.delayedCall(800, () => {
                    if (this.gameState === 'RESOLVED') this.nextBall();
                });
            } else {
                this.time.delayedCall(1200, () => {
                    if (this.gameState === 'RESOLVED') this.events.emit('showOverlay', 'Press Space To Continue', -1);
                });
            }
        } else if (!this.shouldShowScorecard) {
            this.time.delayedCall(1200, () => {
                if (this.gameState === 'RESOLVED') this.events.emit('showOverlay', 'Press Space To Continue', -1);
            });
        }
    }

    // Helper to resolve ball after running is complete
    checkResolveRunning(shotSide) {
        // Safety: don't resolve if already resolved or in scorecard
        if (this.gameState === 'RESOLVED' || this.gameState === 'SCORECARD' || this.gameState === 'READY') return;

        if (this.targetRuns === -1) this.targetRuns = 0;

        // Wait for running animation to complete OR return to crease
        const canResolve = (this.runsAttempted >= this.targetRuns && this.runnerProgress <= 0.05);

        if (!canResolve && this.isRunning) {
            this.time.delayedCall(100, () => this.checkResolveRunning(shotSide));
            return;
        }

        if (this.targetRuns === 0 && this.runsAttempted === 0) {
            this.events.emit('showOverlay', 'Dot Ball', 1000);
        }

        this.scoreSystem.recordBall(this.targetRuns, false, shotSide, this.lastShotAngle);
        this.resolveEndBall();
    }

    showScorecard(isFinal = false) {
        this.shouldShowScorecard = false;
        this.scoreSystem.overJustCompleted = false;
        this.isSimulatingPartner = false; // Reset to allow space input on scorecard
        this.gameState = 'SCORECARD';

        // Use current history if over not finished, else last over
        const history = this.scoreSystem.ballsInOver > 0
            ? this.scoreSystem.history
            : (this.scoreSystem.overHistory[this.scoreSystem.overHistory.length - 1] || []);

        this.events.emit('showOverScorecard', history, this.scoreSystem.overs, isFinal);
    }

    afterScorecard() {
        this.events.emit('hideOverScorecard');
        if (!this.scoreSystem.isGameOver()) {
            this.nextBall();
        }
    }

    // ─── Next Ball ────────────────────────────────────────────
    nextBall() {
        if (this.scoreSystem.isGameOver()) return;
        this.isBallWicket = false; // Reset wicket flag for new ball
        this._resetSprites();
        this.gameState = 'READY';

        this.ballSystem.reset();
        this.fielderSystem.resetFielders();
        this.fielderSystem.updateFielders(this.scoreSystem.overs);
        this.events.emit('updateMinimap', null);

        // Ensure simulation/fast-forward overlays are cleared when it's actually user's turn
        this.events.emit('clearOverlay');

        this.isSimulatingPartner = false; // Reset flag here before checking automation
        if (this.checkCareerAutomation()) return;

        // If we reach here, it's user's turn
        this.events.emit('showOverlay', 'Press Space To Start Ball', -1);
    }

    // ─── Main Update Loop ─────────────────────────────────────
    update(time, delta) {
        const dt = delta / 1000;
        this.ballSystem.update(time, delta);
        this.inputSystem.update();

        // ── Automatic Running Simulation ──
        // This must run even if gameState is THROWING to avoid freezing
        if (this.isRunning) {
            const runStat = this.scoreSystem.striker && this.scoreSystem.striker.stats ? this.scoreSystem.striker.stats.running : 50;
            const baseRunTime = 2.4 - (runStat / 100) * 0.8;
            const runSpeed = dt / baseRunTime;

            // If we have a target and reached it, or if target is 0, we should return to base progress (0)
            const shouldReturn = (this.targetRuns !== -1 && this.runsAttempted >= this.targetRuns);

            if (shouldReturn) {
                if (this.runnerProgress > 0) {
                    this.runnerProgress = Math.max(0, this.runnerProgress - runSpeed * 2.2); // return faster
                }
            } else {
                this.runnerProgress += runSpeed;
                if (this.runnerProgress >= 1) {
                    this.runnerProgress = 0;
                    this.runsAttempted++;
                    // Only show +1 overlay if we haven't determined final runs yet or if still under target
                    if (this.targetRuns === -1 || this.runsAttempted <= this.targetRuns) {
                        this.events.emit('showOverlay', `+${this.runsAttempted} RUN!`, 700);
                    }
                }
            }

            // Move sprites
            this.batsman.y = Phaser.Math.Linear(CREASE_Y, BOWLER_Y, this.runnerProgress);
            this.nonStrikerSprite.y = Phaser.Math.Linear(BOWLER_Y, CREASE_Y, this.runnerProgress);
            this.events.emit('updateRunnerPiP', this.runnerProgress, true);
        }

        if (this.gameState !== 'BALL_HIT' || !this.hitBallObj) return;

        // ── Ground position movement ──
        this.ballGX += this.ballVX * dt;
        this.ballGY += this.ballVY * dt;

        // World edge clamping + bounce
        this.ballGX = Phaser.Math.Clamp(this.ballGX, 50, Config.world.width - 50);
        this.ballGY = Phaser.Math.Clamp(this.ballGY, 50, Config.world.height - 50);
        if (this.ballGX <= 50 || this.ballGX >= Config.world.width - 50) this.ballVX *= -0.5;
        if (this.ballGY <= 50 || this.ballGY >= Config.world.height - 50) this.ballVY *= -0.5;

        // Ground friction: Only apply significant friction when the ball is on the grass
        const friction = this.ballHeight > 0 ? 0.994 : 0.984; // much less friction in the air
        this.ballVX *= friction;
        this.ballVY *= friction;

        // ── Z-axis (gravity) ──
        this.ballVelZ -= 620 * dt;
        this.ballHeight += this.ballVelZ * dt;

        if (this.ballHeight <= 0) {
            this.ballHeight = 0;
            this.hasBounced = true;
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

        if (fieldResult.fielded && !this.isThrowing) {
            if (fieldResult.caught) {
                this.handleWicket(`Caught by ${fieldResult.fielderName}`);
            } else {
                this.isThrowing = true;
                // Clear original ball visuals as it's now in fielder's hands
                if (this.hitBallObj) this.hitBallObj.setVisible(false);
                if (this.ballShadow) this.ballShadow.setVisible(false);
                // Feed AI fielding heat-map with where the ball was fielded
                this.fielderSystem.onBallLanded(this.ballGX, this.ballGY, this.scoreSystem.overs);

                const dist = Phaser.Math.Distance.Between(this.ballGX, this.ballGY, CX, Config.world.centerY);
                const throwTime = (dist / 650); // seconds
                const timeSinceHit = (this.time.now - this.hitStartTime) / 1000;

                // PREDETERMINED RUNS: (Time to reach ball + Time to return) / (2.2s per run)
                this.targetRuns = Math.min(3, Math.floor((timeSinceHit + throwTime) / 2.2));

                const shotSide = this.ballGX > CX + 25 ? 'OFF' : (this.ballGX < CX - 25 ? 'LEG' : null);
                this._throwBallToStumps(fieldResult.fielder, 0, () => {
                    this.isThrowing = false;
                    this.checkResolveRunning(shotSide);
                });
            }
            return;
        }

        // ── Boundary check ──
        const dist = Phaser.Math.Distance.Between(this.ballGX, this.ballGY, CX, Config.world.centerY);
        if (dist >= Config.pitch.boundaryRadius) {
            const runs = (!this.hasBounced && this.ballIsAirborne) ? 6 : 4;
            const shotSide = this.ballGX > CX + 50 ? 'OFF' : (this.ballGX < CX - 25 ? 'LEG' : null);
            this.events.emit('showOverlay', `+${runs} RUNS!`, Config.fielder.messageDuration);
            // Feed AI fielding heat-map
            this.fielderSystem.onBallLanded(this.ballGX, this.ballGY, this.scoreSystem.overs);
            this.scoreSystem.recordBall(runs, false, shotSide);
            this._cleanupBall();
            this.resolveEndBall();
            return;
        }

        // ── Ball stopped on ground ──
        if (Math.abs(this.ballVX) < 5 && Math.abs(this.ballVY) < 5 && this.ballHeight === 0 && !this.isThrowing) {
            this.isThrowing = true;
            if (this.hitBallObj) this.hitBallObj.setVisible(false);
            if (this.ballShadow) this.ballShadow.setVisible(false);
            // Feed AI fielding heat-map with where the ball stopped
            this.fielderSystem.onBallLanded(this.ballGX, this.ballGY, this.scoreSystem.overs);

            const dist = Phaser.Math.Distance.Between(this.ballGX, this.ballGY, CX, Config.world.centerY);
            const throwTime = (dist / 650);
            const timeSinceHit = (this.time.now - this.hitStartTime) / 1000;
            this.targetRuns = Math.min(3, Math.floor((timeSinceHit + throwTime) / 2.2));

            this._throwBallToStumps(null, 0, () => {
                this.isThrowing = false;
                const shotSide = this.ballGX > CX + 20 ? 'OFF' : (this.ballGX < CX - 20 ? 'LEG' : null);
                this.checkResolveRunning(shotSide);
            });
        }

        // ── Start Running Trigger ──
        if (!this.isRunning && dist > 170) {
            this.isRunning = true;
            this.runnerProgress = 0;
            this.runsAttempted = 0;
        }
    }

    // ─── Career Mode Automation ───

    checkCareerAutomation() {
        if (this.gameMode !== 'career') return false;

        const striker = this.scoreSystem.striker;
        const nonStriker = this.scoreSystem.nonStriker;

        const userIsStriker = striker && striker.isUser;
        const userIsNonStriker = nonStriker && nonStriker.isUser;
        const userIsOut = this.saveData && this.scoreSystem.battingCard[this.userIndex] && this.scoreSystem.battingCard[this.userIndex].out;
        const userIsDNB = this.saveData && this.scoreSystem.battingCard[this.userIndex] && this.scoreSystem.battingCard[this.userIndex].isDNB;

        if (userIsDNB || userIsOut) {
            // If user just got out, give some breathing room to see the wicket before fast-forwarding
            const delay = (userIsOut && !this.scoreSystem.isGameOver()) ? 2000 : 0;
            this.time.delayedCall(delay, () => this.fastForwardMatches());
            return true;
        } else if (userIsNonStriker) {
            this.isSimulatingPartner = true;
            // Removed persistent "Simulating Partner" message to show ball outcomes instead
            this.time.delayedCall(300, () => this.simulateSingleBall(true));
            return true;
        }

        return false;
    }

    fastForwardMatches() {
        this.gameState = 'SIMULATING';
        this.events.emit('showOverlay', 'Fast Forwarding...', -1);

        let iters = 0;
        // Batch simulations async to avoid freezing browser completely during large fast-forwards
        const simulateBatch = () => {
            for (let i = 0; i < 5; i++) {
                if (this.scoreSystem.isGameOver()) {
                    this.events.emit('clearOverlay'); // Clear "Fast Forwarding..."
                    this.events.emit('updateUI');
                    this.shouldShowScorecard = true;
                    this.resolveEndBall();
                    return;
                }

                const userCard = this.scoreSystem.battingCard[this.userIndex];
                if (!userCard.isDNB && !userCard.out) {
                    // User has arrived at the crease!
                    this.events.emit('updateUI');

                    if (iters > 0) {
                        this.shouldShowScorecard = true;
                        this.showScorecard(false);
                        this.events.emit('showOverlay', 'You Are Next In!', 2500);
                    } else {
                        this.nextBall();
                    }
                    return;
                }

                this.simulateSingleBall(false);
                iters++;
            }
            this.time.delayedCall(16, simulateBatch);
        };
        simulateBatch();
    }

    simulateSingleBall(withDelayAndUI = false) {
        const format = Config.game.maxOvers || 20;

        // Automation style based on format: 20 vs 50 overs
        let aggressive = true;
        if (format === 50) {
            const oversLeft = Config.game.maxOvers - this.scoreSystem.overs;
            if (oversLeft > 10) aggressive = false; // More passive in early/middle overs
        }

        const rand = Math.random() * 100;
        let outcome = 0;

        if (aggressive) {
            // T20 / Death Overs 50-over
            if (rand < 5) outcome = 'W';
            else if (rand < 35) outcome = 0;
            else if (rand < 65) outcome = 1;
            else if (rand < 75) outcome = 2;
            else if (rand < 90) outcome = 4;
            else outcome = 6;
        } else {
            // Middle overs 50-over
            if (rand < 3) outcome = 'W';
            else if (rand < 40) outcome = 0;
            else if (rand < 80) outcome = 1;
            else if (rand < 90) outcome = 2;
            else if (rand < 97) outcome = 4;
            else outcome = 6;
        }

        const striker = this.scoreSystem.striker;
        const msgDuration = this.isSimulatingPartner ? 900 : 1500; // Faster messages for partner simulation

        // Ensure player rotates correctly and UI respects the play
        if (outcome === 'W') {
            this.scoreSystem.recordBall(0, true, null);
            if (withDelayAndUI) this.events.emit('showOverlay', `${striker.name} is OUT!`, msgDuration);
        } else {
            this.scoreSystem.recordBall(outcome, false, null);
            if (withDelayAndUI) {
                let msg = `${striker.name} scored ${outcome}!`;
                if (outcome === 4) msg = `${striker.name} hits a FOUR!`;
                if (outcome === 6) msg = `${striker.name} smashes a SIX!`;
                if (outcome === 0) msg = `Dot ball for ${striker.name}.`;
                this.events.emit('showOverlay', msg, msgDuration);
            }
        }

        if (withDelayAndUI) {
            const nextBallDelay = this.isSimulatingPartner ? 350 : 500; // Faster transition for partner simulation
            this.time.delayedCall(nextBallDelay, () => {
                if (this.scoreSystem.isGameOver()) {
                    this.events.emit('updateUI');
                    this.shouldShowScorecard = true;
                    this.resolveEndBall();
                } else if (this.scoreSystem.overJustCompleted) {
                    this.events.emit('updateUI');
                    this.showScorecard(false);
                } else {
                    this.events.emit('updateUI');
                    this.nextBall();
                }
            });
        }
    }

    startMilestoneCelebration() {
        this.gameState = 'MILESTONE';
        this.prevGameState = 'RESOLVED';

        // Bat raise animation - alternating sides
        this.celebrationEvent = this.time.addEvent({
            delay: 500,
            callback: () => {
                const isLeft = this.bat.scaleX > 0;
                this.tweens.add({
                    targets: this.bat,
                    scaleX: isLeft ? -1 : 1,
                    angle: isLeft ? -75 : 75,
                    duration: 250,
                    ease: 'Back.easeOut'
                });
            },
            loop: true
        });
    }

    stopMilestoneCelebration() {
        if (this.celebrationEvent) {
            this.celebrationEvent.remove();
            this.celebrationEvent = null;
        }
        this.tweens.add({
            targets: this.bat,
            angle: 20,
            scaleX: 1,
            duration: 300
        });
        this.gameState = 'RESOLVED';
    }

    showFinalResult() {
        this.gameState = 'GAMEOVER';
        this.events.emit('showWinLossScreen', this.scoreSystem.isGameWon(), this.scoreSystem.getInningsStats());
    }

    returnToHub() {
        this.scene.stop('UIScene'); // Ensure all overlays and UI are closed

        if (this.gameMode === 'career') {
            // Merge stats into save profile
            const userMatchStats = this.scoreSystem.battingCard[this.userIndex];

            const cs = this.saveData.career.stats;
            cs.matchesPlayed = (cs.matchesPlayed || 0) + 1;
            cs.runs += userMatchStats.score;
            cs.balls += userMatchStats.balls;
            cs.fifties += userMatchStats.score >= 50 && userMatchStats.score < 100 ? 1 : 0;
            cs.hundreds += userMatchStats.score >= 100 ? 1 : 0;
            cs.sixes += userMatchStats.sixes;
            if (userMatchStats.score > cs.hs) cs.hs = userMatchStats.score;

            if (userMatchStats.out) {
                cs.outs = (cs.outs || 0) + 1;
            }
            if (!userMatchStats.isDNB) {
                cs.innings = (cs.innings || 0) + 1;
            }

            this.saveData.stats = userMatchStats.stats; // Update the user's attributes (reflect milestone bonuses)

            const seriesState = this.saveData.career.seriesState;
            const ss = seriesState.stats || { runs: 0, balls: 0, fifties: 0, hundreds: 0, innings: 0, outs: 0 };
            ss.runs += userMatchStats.score;
            ss.balls += userMatchStats.balls;
            ss.fifties += userMatchStats.score >= 50 && userMatchStats.score < 100 ? 1 : 0;
            ss.hundreds += userMatchStats.score >= 100 ? 1 : 0;
            if (userMatchStats.out) ss.outs += 1;
            if (!userMatchStats.isDNB) ss.innings += 1;
            seriesState.stats = ss;
            const won = this.scoreSystem.isGameWon();

            if (won) {
                seriesState.won++;
            } else {
                seriesState.lost++;
            }

            seriesState.matchesInSeries++;
            if (seriesState.matchesInSeries >= 5) {
                seriesState.matchesInSeries = 0;
                seriesState.opponentIndex++;
                seriesState.won = 0;
                seriesState.lost = 0;
            }

            this.saveData.career.matchesPlayed++;
            StorageSystem.saveCareer(this.slotIndex, this.saveData);

            this.scene.start('CareerHubScene', { slotIndex: this.slotIndex, saveData: this.saveData });
        } else {
            this.scene.start('StartScene');
        }
    }
}
