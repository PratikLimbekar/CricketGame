import Phaser from 'phaser';
import { Config } from '../config';
import { BallSystem } from '../systems/BallSystem';
import { InputSystem } from '../systems/InputSystem';
import { ShotSystem } from '../systems/ShotSystem';
import { ScoreSystem } from '../systems/ScoreSystem';
import { FielderSystem } from '../systems/FielderSystem';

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

        // Track per-over bowler type - only changes at over boundary
        this._currentBowlerType = Math.random() > 0.5 ? 'Fast' : 'Spin';
        this._lastBowlerOver = -1; // Force pick on first bowl
    }

    create() {
        this.physics.world.setBounds(0, 0, Config.world.width, Config.world.height);

        // Draw Field
        this.add.rectangle(Config.world.centerX, Config.world.centerY, Config.world.width, Config.world.height, 0x4CAF50);

        // Draw Boundary
        this.add.graphics()
            .lineStyle(4, 0xffffff, 0.8)
            .strokeCircle(Config.world.centerX, Config.world.centerY, Config.pitch.boundaryRadius);

        // Draw Pitch
        this.add.rectangle(Config.world.centerX, Config.world.centerY, Config.pitch.width, Config.pitch.height, 0xe2c695);

        // Creases
        const g = this.add.graphics();
        g.lineStyle(3, 0xffffff, 1);
        g.lineBetween(Config.world.centerX - 40, Config.pitch.creaseY, Config.world.centerX + 40, Config.pitch.creaseY);
        g.lineBetween(Config.world.centerX - 40, Config.pitch.spawnY, Config.world.centerX + 40, Config.pitch.spawnY);

        // Stumps
        this.add.rectangle(Config.world.centerX, Config.pitch.stumpsY, 15, 6, 0x000000);
        this.add.rectangle(Config.world.centerX, Config.pitch.spawnY + 20, 15, 6, 0x000000);

        // Batsman
        this.batsman = this.add.rectangle(Config.world.centerX, Config.pitch.creaseY - 15, Config.batsman.width, 30, 0x00a8ff);
        this.batsman.setDepth(5);
        this.bat = this.add.rectangle(Config.world.centerX, Config.pitch.creaseY, 4, 25, 0xffcc00).setOrigin(0.5, 0);
        this.bat.setDepth(6);

        // Stamina Bar
        this.staminaBg = this.add.rectangle(Config.world.centerX, Config.pitch.creaseY - 45, 40, 6, 0xff0000).setDepth(6);
        this.staminaFill = this.add.rectangle(Config.world.centerX - 20, Config.pitch.creaseY - 45, 40, 6, 0x00ff00).setOrigin(0, 0.5).setDepth(7);

        // Camera Setup
        this.cameras.main.setZoom(1.3);
        this.cameras.main.startFollow(this.batsman, true, 0.1, 0.1);
        this.cameras.main.setLerp(0.1, 0.1);

        // Initialize Systems
        this.ballSystem.create();
        this.inputSystem.create();
        this.fielderSystem.create();

        // Launch UI
        this.scene.launch('UIScene', {
            gameScene: this,
            scoreSystem: this.scoreSystem,
            fielderSystem: this.fielderSystem
        });

        // Event Listeners
        this.events.on('shotAttempt', this.handleShot, this);
        this.events.on('ballPassed', this.handleBallPassed, this);

        this.input.keyboard.on('keydown-SPACE', () => {
            if (this.gameState === 'READY') this.bowl();
            else if (this.gameState === 'RESOLVED') this.nextBall();
        });

        this.updateStaminaBar();
    }

    updateStaminaBar() {
        if (!this.scoreSystem || !this.scoreSystem.striker) return;

        const currentStamina = this.scoreSystem.striker.stamina;
        const fillWidth = (currentStamina / 100) * 40;
        this.staminaFill.width = fillWidth;

        if (currentStamina > 60) this.staminaFill.fillColor = 0x00ff00;
        else if (currentStamina > 30) this.staminaFill.fillColor = 0xffff00;
        else this.staminaFill.fillColor = 0xffa500;

        this.staminaBg.x = this.batsman.x;
        this.staminaFill.x = this.batsman.x - 20;
    }

    _getBowlerType() {
        // Only pick a new bowler type when the over has changed
        const currentOver = this.scoreSystem.overs;
        if (currentOver !== this._lastBowlerOver) {
            this._currentBowlerType = Math.random() > 0.5 ? 'Fast' : 'Spin';
            this._lastBowlerOver = currentOver;
        }
        return this._currentBowlerType;
    }

    bowl() {
        this.gameState = 'BOWLING';
        this.events.emit('showOverlay', '', 0);

        const speedBump = this.scoreSystem.overs * 15;
        const bowlerType = this._getBowlerType();
        this.ballSystem.deliver({
            min: Config.ball.speedRange.min + speedBump,
            max: Config.ball.speedRange.max + speedBump
        }, bowlerType);

        this.events.emit('showOverlay', `${bowlerType} Bowler`, 800);
        this.hasHitBall = false;

        this.batsman.x = Config.world.centerX;
        this.bat.x = Config.world.centerX;
        this.updateStaminaBar();
    }

    handleShot(shotData) {
        if (this.gameState !== 'BOWLING' || this.hasHitBall) return;

        // Visual aiming feedback
        if (shotData.direction.x === -1) {
            this.batsman.x = Config.world.centerX - 10;
            this.bat.angle = 45;
        } else if (shotData.direction.x === 1) {
            this.batsman.x = Config.world.centerX + 10;
            this.bat.angle = -45;
        } else {
            this.batsman.x = Config.world.centerX;
            this.bat.angle = 0;
        }
        this.bat.x = this.batsman.x;

        const ballPos = this.ballSystem.getPostion();
        const batsmanPos = { x: this.batsman.x, y: this.batsman.y };
        const currentStamina = this.scoreSystem.striker.stamina;
        const result = this.shotSystem.evaluateShot(ballPos, shotData, batsmanPos, currentStamina);

        this.scoreSystem.striker.stamina = Phaser.Math.Clamp(this.scoreSystem.striker.stamina + result.staminaChange, 0, 100);
        this.updateStaminaBar();

        this.hasHitBall = true;

        if (result.timingRating !== 'Miss!') {
            this.events.emit('showOverlay', result.timingRating + "!", 1000);
        }

        if (result.outcome === 'Bowled') {
            this.handleWicket('BOWLED');
        } else if (result.outcome === 'Miss') {
            this.showFeedbackText("Missed!", '#ff0000');
        } else {
            this.hitBall(result);
        }
    }

    showFeedbackText(textStr, colorStr) {
        const text = this.add.text(this.batsman.x, this.batsman.y - 60, textStr, {
            fontSize: '28px',
            fill: colorStr,
            fontStyle: 'bold',
            stroke: '#000',
            strokeThickness: 5
        }).setOrigin(0.5).setDepth(20);

        this.tweens.add({
            targets: text,
            y: text.y - 80,
            alpha: 0,
            duration: 1200,
            ease: 'Power2',
            onComplete: () => text.destroy()
        });
    }

    hitBall(result) {
        this.gameState = 'BALL_HIT';
        this.ballSystem.isResolved = true;
        this.ballSystem.ball.setVisible(false);
        this.ballSystem.pitchMarker.setVisible(false);

        const startPos = this.ballSystem.getPostion();

        // --- Z-Axis Setup ---
        // The shadow sits at the ground position (actual x,y)
        this.ballShadow = this.add.ellipse(startPos.x, startPos.y, 16, 8, 0x000000, 0.45);
        this.ballShadow.setDepth(3);

        // The visible ball is offset upward based on ballHeight
        this.hitBallObj = this.add.circle(startPos.x, startPos.y, Config.ball.radius, 0xffffff);
        this.hitBallObj.setDepth(12);
        this.hitBallObj.isAirborne = result.isAirborne;

        const speed = Math.min(result.trajectory.power * 60, 900);
        this.hitBallObj.velocity = {
            x: Math.cos(result.trajectory.angle) * speed,
            y: Math.sin(result.trajectory.angle) * speed
        };

        // Z-axis: lofted airborne shots arc high, ground shots get a small hop
        this.hitBallObj.ballHeight = 0;
        if (result.isAirborne) {
            this.hitBallObj.velZ = 450; // high arc - risk of catch
        } else {
            // Scale hop with shot power: harder ground shots bounce further
            this.hitBallObj.velZ = Math.min(result.trajectory.power * 20, 120);
        }

        // Safety: auto-resolve after 8s
        this._ballTimeout = this.time.delayedCall(8000, () => {
            if (this.gameState === 'BALL_HIT') {
                this.scoreSystem.recordBall(1);
                this.events.emit('showOverlay', '+1 Run', 2000);
                this.resolveEndBall();
            }
        });

        this.cameras.main.startFollow(this.hitBallObj, true, 0.05, 0.05);
        this.cameras.main.zoomTo(0.9, 1000, 'Sine.easeInOut');
    }

    handleBallPassed() {
        if (this.gameState === 'BOWLING' && !this.hasHitBall) {
            const ballPos = this.ballSystem.getPostion();
            const hitsStumps = Math.abs(ballPos.x - Config.world.centerX) <= (7.5 + Config.ball.radius);

            if (hitsStumps) {
                this.handleWicket('BOWLED');
            } else {
                this.scoreSystem.recordBall(0);
                this.events.emit('showOverlay', 'Dot Ball', 2000);
                this.resolveEndBall();
            }
        } else if (this.gameState === 'BOWLING' && this.hasHitBall) {
            this.scoreSystem.recordBall(0);
            this.resolveEndBall();
        }
    }

    handleWicket(reason) {
        this.gameState = 'RESOLVED';
        this.scoreSystem.recordBall(0, true);
        this.events.emit('showOverlay', `OUT!\n${reason}`, -1);
        this.resolveEndBall();
    }

    resolveEndBall() {
        this.gameState = 'RESOLVED';
        this.events.emit('updateUI');

        if (this.hitBallObj) {
            this.hitBallObj.destroy();
            this.hitBallObj = null;
        }
        if (this.ballShadow) {
            this.ballShadow.destroy();
            this.ballShadow = null;
        }

        this.cameras.main.startFollow(this.batsman, true, 0.1, 0.1);
        this.cameras.main.zoomTo(1.3, 1000, 'Sine.easeInOut');

        if (this._ballTimeout) {
            this._ballTimeout.remove();
            this._ballTimeout = null;
        }

        if (this.scoreSystem.isGameOver()) {
            if (this.scoreSystem.isGameWon()) {
                this.events.emit('showOverlay', 'YOU WIN!', -1);
            } else {
                this.events.emit('showOverlay', 'MATCH OVER', -1);
            }
        }
    }

    nextBall() {
        if (this.scoreSystem.isGameOver()) return;
        this.gameState = 'READY';
        this.events.emit('showOverlay', 'Press Space to Bowl', -1);
        this.ballSystem.reset();

        this.bat.angle = 0;
        this.batsman.x = Config.world.centerX;
        this.bat.x = Config.world.centerX;
        this.updateStaminaBar();

        this.fielderSystem.resetFielders();
        this.fielderSystem.updateFielders(this.scoreSystem.overs);
        this.events.emit('updateMinimap', null);
    }

    update(time, delta) {
        this.ballSystem.update(time, delta);
        this.inputSystem.update();

        if (this.gameState === 'BALL_HIT' && this.hitBallObj && this.hitBallObj.velocity) {
            const dt = delta / 1000;

            // --- Ground position movement ---
            this.hitBallObj.x += this.hitBallObj.velocity.x * dt;
            this.hitBallObj.y += this.hitBallObj.velocity.y * dt;

            // Clamp to world
            this.hitBallObj.x = Phaser.Math.Clamp(this.hitBallObj.x, 50, Config.world.width - 50);
            this.hitBallObj.y = Phaser.Math.Clamp(this.hitBallObj.y, 50, Config.world.height - 50);
            if (this.hitBallObj.x <= 50 || this.hitBallObj.x >= Config.world.width - 50) this.hitBallObj.velocity.x *= -0.5;
            if (this.hitBallObj.y <= 50 || this.hitBallObj.y >= Config.world.height - 50) this.hitBallObj.velocity.y *= -0.5;

            // Friction
            this.hitBallObj.velocity.x *= 0.985;
            this.hitBallObj.velocity.y *= 0.985;

            // --- Z-Axis (height) ---
            const GRAVITY = 600; // px/s²
            if (this.hitBallObj.velZ !== undefined) {
                this.hitBallObj.velZ -= GRAVITY * dt;
                this.hitBallObj.ballHeight += this.hitBallObj.velZ * dt;

                if (this.hitBallObj.ballHeight <= 0) {
                    this.hitBallObj.ballHeight = 0;
                    if (Math.abs(this.hitBallObj.velZ) > 60) {
                        // Bounce: lose 40% energy
                        this.hitBallObj.velZ = Math.abs(this.hitBallObj.velZ) * 0.4;
                        // Ground friction on bounce
                        this.hitBallObj.velocity.x *= 0.85;
                        this.hitBallObj.velocity.y *= 0.85;
                    } else {
                        this.hitBallObj.velZ = 0;
                        this.hitBallObj.isAirborne = false;
                    }
                }
            }

            const ballH = this.hitBallObj.ballHeight || 0;
            this.hitBallObj.isAirborne = ballH > Config.fielder.groundHeight;

            // --- Visual: offset ball upward by height, scale shadow ---
            this.hitBallObj.setPosition(this.hitBallObj.x, this.hitBallObj.y - ballH * 0.5);

            if (this.ballShadow) {
                this.ballShadow.setPosition(this.hitBallObj.x, this.hitBallObj.y + ballH * 0.5);
                const shadowScale = Math.max(0.3, 1 - ballH / 500);
                this.ballShadow.setScale(shadowScale);
                this.ballShadow.setAlpha(shadowScale * 0.6);
            }

            this.events.emit('updateMinimap', { x: this.hitBallObj.x, y: this.hitBallObj.y + ballH * 0.5 });

            // --- Fielding Check (uses ground position internally) ---
            // Pass the ground position to fielder system via a proxy
            const groundProxy = {
                x: this.hitBallObj.x,
                y: this.hitBallObj.y + ballH * 0.5,
                velocity: this.hitBallObj.velocity,
                ballHeight: ballH,
                isAirborne: this.hitBallObj.isAirborne
            };
            const fieldResult = this.fielderSystem.update(time, delta, groundProxy);

            if (fieldResult.fielded) {
                if (fieldResult.caught) {
                    this.handleWicket(`Caught by ${fieldResult.fielderName}`);
                } else {
                    const distFromCenter = Phaser.Math.Distance.Between(groundProxy.x, groundProxy.y, Config.world.centerX, Config.world.centerY);
                    let runs = 1;
                    if (distFromCenter > 600) runs = 3;
                    else if (distFromCenter > 400) runs = 2;

                    this.events.emit('showOverlay', `Fielded by ${fieldResult.fielderName}\n+${runs} Runs`, 3000);
                    this.scene.get('UIScene').showPiPRunning(runs);
                    this.scoreSystem.recordBall(runs);
                    this.resolveEndBall();
                }
                return;
            }

            // --- Boundary Check (use ground position) ---
            const groundX = this.hitBallObj.x;
            const groundY = this.hitBallObj.y + ballH * 0.5;
            const distFromCenter = Phaser.Math.Distance.Between(groundX, groundY, Config.world.centerX, Config.world.centerY);

            if (distFromCenter >= Config.pitch.boundaryRadius) {
                // 6 if ball is still airborne (never landed), otherwise 4
                const runs = (ballH > Config.fielder.groundHeight) ? 6 : 4;
                this.events.emit('showOverlay', `${runs} RUNS!`, 3000);
                this.scoreSystem.recordBall(runs);
                this.resolveEndBall();
            } else if (Math.abs(this.hitBallObj.velocity.x) < 5 && Math.abs(this.hitBallObj.velocity.y) < 5 && ballH === 0) {
                this.events.emit('showOverlay', `+2 Runs`, 3000);
                this.scene.get('UIScene').showPiPRunning(2);
                this.scoreSystem.recordBall(2);
                this.resolveEndBall();
            }
        }
    }
}

