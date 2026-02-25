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
    deliver(speedRange = Config.ball.speedRange, bowlerType = 'Fast') {
        // Slight horizontal variation in release point (±10px from centre)
        const startX = Config.world.centerX + (Math.random() * 20 - 10);
        this.ball.setPosition(startX, Config.pitch.spawnY);
        this.ball.setVisible(true);
        this.ball.setScale(1);

        this.bowlerType = bowlerType;

        // Bounce Y: between spawnY-150 (back-of-a-length) and spawnY-270 (short)
        // Lower Y = further from batsman = shorter delivery
        this.bounceY = Config.pitch.spawnY - (150 + Math.random() * 120);

        if (this.bowlerType === 'Fast') {
            // Fast: full speed range, tight line (±20px from centre), no spin
            this.speed = speedRange.min + Math.random() * (speedRange.max - speedRange.min);
            this.targetX = Config.world.centerX + (Math.random() * 40 - 20);
            this.spinFactor = 0;
        } else {
            // Spin: 70% of base speed, slightly wider line (±25px), adds lateral drift after bounce
            this.speed = (speedRange.min * 0.7) + Math.random() * 50;
            this.targetX = Config.world.centerX + (Math.random() * 50 - 25);
            // Spin direction is random (off-spin or leg-spin); magnitude 0.2–0.3
            this.spinFactor = (Math.random() > 0.5 ? 1 : -1) * (0.2 + Math.random() * 0.1);
        }

        this.isDelivered = true;
        this.hasBounced = false;
        this.isResolved = false;

        // Trajectory vector: normalised so one step moves (x, y) proportionally.
        // y is always -1 (ball moves up-screen toward batsman crease).
        const totalYDist = Config.pitch.creaseY - Config.pitch.spawnY; // negative value
        this.trajectory = {
            x: (this.targetX - startX) / Math.abs(totalYDist), // lateral drift per px of Y
            y: -1                                               // always moves toward batsman
        };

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

        // Advance ball by speed × time (pixels-per-frame)
        const distance = (this.speed * delta) / 1000;
        this.ball.x += this.trajectory.x * distance; // horizontal drift
        this.ball.y += this.trajectory.y * distance; // always upward (−Y)

        // ── Bounce ──────────────────────────────────────────────────────────────
        // When the ball reaches its pitched Y coordinate for the first time:
        if (this.ball.y <= this.bounceY && !this.hasBounced) {
            this.hasBounced = true;
            this.pitchMarker.setVisible(false); // hide marker once ball has pitched

            // Spin deviation: add lateral drift to trajectory after pitching
            if (this.bowlerType === 'Spin') {
                this.trajectory.x += this.spinFactor;
            }
        }

        // ── Line clamp ───────────────────────────────────────────────────────────
        // Hard cap on lateral position: ball can never drift beyond batsman's reach.
        // Prevents extreme spin or random variance making the ball unhittable.
        const maxBallX = Config.world.centerX + Config.batsman.reach + 10;
        const minBallX = Config.world.centerX - Config.batsman.reach - 10;
        this.ball.x = Phaser.Math.Clamp(this.ball.x, minBallX, maxBallX);

        // Once clamped, zero out horizontal drift so it doesn't keep pushing against the wall
        if (this.ball.x === maxBallX || this.ball.x === minBallX) {
            this.trajectory.x = 0;
        }

        // ── Size / height illusion ───────────────────────────────────────────────
        // Scale the ball sprite to simulate a simple perspective projection:
        //   Larger when at bowler end (far from camera), slightly smaller at crease.
        let heightScale = 1;
        if (this.ball.y > this.bounceY) {
            // Pre-bounce: ball appears to shrink as it approaches pitch (top-down illusion)
            heightScale = 1 + ((this.ball.y - this.bounceY) / (Config.pitch.spawnY - this.bounceY)) * 0.5;
        } else {
            // Post-bounce: slight scale-up for the 'shooting off the pitch' feel
            const distFromBounce = this.bounceY - this.ball.y;
            heightScale = 1 + (distFromBounce / (this.bounceY - Config.pitch.creaseY)) * 0.2;
        }
        this.ball.setScale(heightScale);

        // ── Passed stumps ────────────────────────────────────────────────────────
        // If the ball passes the batsman crease without being hit, fire `ballPassed`.
        if (this.ball.y < Config.pitch.stumpsY - 20 && !this.isResolved) {
            this.isResolved = true;
            this.pitchMarker.setVisible(false);
            this.scene.events.emit('ballPassed'); // triggers no-shot / dot-ball / bowled check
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
    }

    /**
     * Returns the current world position of the ball.
     * Used by GameScene to check contact with the batsman.
     * @returns {{ x: number, y: number }}
     */
    getPostion() {
        return { x: this.ball.x, y: this.ball.y };
    }
}
