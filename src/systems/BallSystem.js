/**
 * BallSystem.js
 * Controls the delivery of the bowled ball: spawning, trajectory calculation,
 * bounce point, spin deviation, visual scale-with-height, and the pitch marker UI.
 *
 * Supports two bowler types:
 *   Fast  – higher speed, tight line, no lateral spin after bounce
 *   Spin  – slower, wider initial line, deviates laterally after bouncing
 *
 * Exports: BallSystem
 */

import Phaser from 'phaser';
import { Config } from '../config';

export class BallSystem {
    /**
     * @param {Phaser.Scene} scene - The parent GameScene.
     */
    constructor(scene) {
        this.scene = scene;
        this.ball = null;          // Phaser circle representing the ball
        this.isDelivered = false;        // True once a delivery has started
        this.hasBounced = false;        // True after the ball has pitched
        this.isResolved = false;        // True once the ball has passed the stumps or been hit
        this.speed = 0;           // Current travel speed in pixels/second
        this.targetX = 0;           // X target on the batsman crease (determines line)
        this.bounceY = 0;           // Y world coordinate where the ball pitches
        this.trajectory = { x: 0, y: 0 }; // Normalised per-pixel movement vector
        this.bowlerType = 'Fast';      // 'Fast' | 'Spin'
        this.spinFactor = 0;           // Lateral drift added to trajectory.x on bounce (Spin only)

        // New Z-axis physics properties
        this.ballHeight = 0;
        this.ballVelZ = 0;
        this.groundX = 0;
        this.groundY = 0;
    }

    /**
     * Creates the ball circle and the yellow pitch marker and adds them to the scene.
     * Both start hidden; they become visible when a delivery begins.
     */
    create() {
        // Ball: a small red circle at the bowler's end, depth 10 (above field but below UI)
        this.ball = this.scene.add.circle(
            Config.world.centerX, Config.pitch.spawnY,
            Config.ball.radius, Config.ball.color
        );
        this.ball.setDepth(10);
        this.ball.setVisible(false);

        // Pitch marker: semi-transparent yellow circle shown before the ball pitches.
        // It telegraphs the bounce point so the batsman can read the length.
        this.pitchMarker = this.scene.add.circle(0, 0, 8, 0xffff00, 0.5);
        this.pitchMarker.setStrokeStyle(2, 0xffff00, 1);
        this.pitchMarker.setVisible(false);
        this.pitchMarker.setDepth(4); // Above pitch surface, below ball
    }

    /**
     * Starts a new delivery from the bowler's crease toward the batsman.
     *
     * Steps:
     *  1. Randomise the starting X slightly (realistic variation in release point).
     *  2. Compute bounce Y based on a random length (good/short/full).
     *  3. Set speed and lateral parameters based on bowler type.
     *  4. Calculate the per-step trajectory vector.
     *  5. Place and show the pitch marker at the computed bounce position.
     *
     * @param {{ min: number, max: number }} speedRange  - Ball speed range (px/s).
     * @param {'Fast'|'Spin'}               bowlerType   - Determines ball behaviour.
     */
    deliver(speedRangeOverride = null, bowlerType = 'Fast') {
        const startX = Config.world.centerX + (Math.random() * 20 - 10);
        this.groundX = startX;
        this.groundY = Config.pitch.spawnY;
        this.ball.setPosition(startX, Config.pitch.spawnY); // Placeholder visual pos
        this.ball.setVisible(true);
        this.ball.setScale(1);

        this.bowlerType = bowlerType;

        // Reset state
        this.isDelivered = true;
        this.hasBounced = false;
        this.isResolved = false;

        this.bounceY = Config.pitch.spawnY - (180 + Math.random() * 140); // Slightly more varied length

        if (this.bowlerType === 'Fast') {
            const range = speedRangeOverride || Config.ball.fastSpeedRange;
            this.speed = range.min + Math.random() * (range.max - range.min);
            this.targetX = Config.world.centerX + (Math.random() * 40 - 20);
            this.spinFactor = 0;
        } else {
            const range = speedRangeOverride || Config.ball.spinSpeedRange;
            this.speed = range.min + Math.random() * (range.max - range.min);
            this.targetX = Config.world.centerX + (Math.random() * 60 - 30); // Wider line for spin
            this.spinFactor = (Math.random() > 0.5 ? 1 : -1) * (0.12 + Math.random() * 0.06);
        }

        // Apply Difficulty Modifier
        this.speed *= Config.difficulty.currentSettings.ballSpeedMult;

        // Trajectory vector: normalised so one step moves (x, y) proportionally.
        // y is always -1 (ball moves up-screen toward batsman crease).
        const totalYDist = Config.pitch.creaseY - Config.pitch.spawnY; // negative value
        this.trajectory = {
            x: (this.targetX - startX) / Math.abs(totalYDist), // lateral drift per px of Y
            y: -1                                               // always moves toward batsman
        };

        // ── Height Physics Initialization ────────────────────────
        this.ballHeight = Config.physics.bowlerReleaseHeight;

        // Time to reach bounce point: distance / Y speed
        const tToBounce = (this.groundY - this.bounceY) / this.speed;

        // v_iz = (h_f - h_i - 0.5 * g * t^2) / t
        // h_f is 0 at bounce.
        const g = Config.physics.gravity;
        this.ballVelZ = (0 - this.ballHeight + 0.5 * g * tToBounce * tToBounce) / tToBounce;

        // Pre-calculate where the ball will pitch and show the marker there
        const bounceDistY = Config.pitch.spawnY - this.bounceY;
        const bounceX = startX + this.trajectory.x * bounceDistY;
        this.pitchMarker.setPosition(bounceX, this.bounceY);
        this.pitchMarker.setVisible(true);
    }

    /**
     * Called every frame to move the ball and handle bounce logic.
     * Stops updating once `isResolved` is true.
     *
     * @param {number} time  - Phaser timestamp (ms).
     * @param {number} delta - Time since last frame (ms).
     */
    update(time, delta) {
        if (!this.isDelivered || this.isResolved) return;

        const dt = delta / 1000;

        // Advance ground position by speed × time
        const distance = this.speed * dt;
        this.groundX += this.trajectory.x * distance;
        this.groundY += this.trajectory.y * distance;

        // Update Height (Z-axis)
        this.ballVelZ -= Config.physics.gravity * dt;
        this.ballHeight += this.ballVelZ * dt;

        // ── Bounce ──────────────────────────────────────────────────────────────
        // Check for ground impact at OR BEFORE the bounce point
        if (this.ballHeight <= 0) {
            this.ballHeight = 0;

            if (!this.hasBounced) {
                this.hasBounced = true;
                this.pitchMarker.setVisible(false);

                // Apply spin deviation
                if (this.bowlerType === 'Spin') {
                    this.trajectory.x += this.spinFactor;
                }

                // Bounce restitution
                this.ballVelZ = Math.abs(this.ballVelZ) * Config.physics.ballRestitution;
            } else {
                // Secondary bounces
                this.ballVelZ = Math.abs(this.ballVelZ) * 0.3;
                if (this.ballVelZ < 20) this.ballVelZ = 0;
            }
        }

        // ── Line clamp ───────────────────────────────────────────────────────────
        const maxBallX = Config.world.centerX + Config.batsman.reach + 10;
        const minBallX = Config.world.centerX - Config.batsman.reach - 10;
        this.groundX = Phaser.Math.Clamp(this.groundX, minBallX, maxBallX);

        if (this.groundX === maxBallX || this.groundX === minBallX) {
            this.trajectory.x = 0;
        }

        // ── Visual update ────────────────────────────────────────────────────────
        // Perspective: ball Y visual = ground Y - (height * 0.5)
        this.ball.x = this.groundX;
        this.ball.y = this.groundY - (this.ballHeight * 0.5);

        // Visual scale: ball gets slightly larger as it comes closer to user (optional, but keep for depth)
        // Let's make it 1.0 baseline plus a height bonus
        const heightScale = 1 + (this.ballHeight / 200);
        this.ball.setScale(heightScale);

        // ── Passed stumps ────────────────────────────────────────────────────────
        if (this.groundY < Config.pitch.stumpsY - 20 && !this.isResolved) {
            this.isResolved = true;
            this.pitchMarker.setVisible(false);
            this.scene.events.emit('ballPassed');
        }
    }

    /**
     * Resets the ball to the bowler's end and hides all visual elements.
     * Called between deliveries.
     */
    reset() {
        this.isDelivered = false;
        this.ball.setVisible(false);
        this.pitchMarker.setVisible(false);
        this.ball.setPosition(Config.world.centerX, Config.pitch.spawnY);
        this.ballHeight = 0;
        this.ballVelZ = 0;
    }

    /**
     * Returns the current world position of the ball.
     * Used by GameScene to check contact with the batsman.
     * @returns {{ x: number, y: number, z: number }}
     */
    getPosition() {
        return {
            x: this.groundX,
            y: this.groundY,
            z: this.ballHeight
        };
    }
}
