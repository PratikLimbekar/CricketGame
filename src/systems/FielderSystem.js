/**
 * FielderSystem.js
 * Manages fielder sprites: positioning, per-over preset selection,
 * chasing the hit ball, and fielding / catching logic.
 *
 * Catch rules:
 *  - An airborne ball: if its GROUND position (shadow) passes within
 *    catchRadius × 2 of a fielder, the fielder catches it (OUT).
 *  - A ground ball (height < groundHeight): normal catch/field within
 *    catchRadius. Random chance of drop.
 *
 * Fielder movement:
 *  - The 2 fielders closest to the ball start chasing immediately on the
 *    same frame the ball is hit — wide sensing range of 1400px.
 *
 * Exports: FielderSystem
 */

import Phaser from 'phaser';
import { Config } from '../config';

export class FielderSystem {
    /**
     * @param {Phaser.Scene} scene - The parent GameScene.
     */
    constructor(scene) {
        this.scene = scene;
        this.fielders = [];       // Array of Phaser circle objects for each fielder
        this.infieldGraphic = null;     // Graphics object for the 30-yard circle overlay
    }

    /**
     * Creates the 30-yard circle graphic and places the default (powerplay) fielders.
     */
    create() {
        // Draw the infield (30-yard) circle as a subtle white ring on the field
        this.infieldGraphic = this.scene.add.graphics();
        this.infieldGraphic.lineStyle(2, 0xffffff, 0.3);
        this.infieldGraphic.strokeCircle(
            Config.world.centerX,
            Config.pitch.creaseY,
            Config.pitch.infieldRadius
        );

        // Place fielders for over 0 (powerplay by default)
        this.updateFielders(0);
    }

    /**
     * Returns the correct fielding preset based on the current over number.
     *
     * Presets:
     *   powerplay (overs 0–5) : Attacking, most fielders inside 30 yards
     *   middle    (overs 6–13): Mixed, some boundary protection
     *   death     (overs 14+) : Defensive, boundary-heavy
     *
     * @param {number} currentOver - Current completed-over count.
     * @returns {Array<{ id, name, x, y, isDeep }>} The fielding preset array.
     */
    _getPreset(currentOver) {
        if (currentOver < Config.game.powerplayOvers) {
            return Config.fielding.presets.powerplay; // max 2 fielders outside infield
        } else if (currentOver < 14) {
            return Config.fielding.presets.middle;    // mixed field
        } else {
            return Config.fielding.presets.death;     // boundary protection
        }
    }

    /**
     * Destroys existing fielder sprites and recreates them using the
     * appropriate over-based preset. Called at start of each new over.
     *
     * @param {number} currentOver - Current completed-over count.
     */
    updateFielders(currentOver) {
        // Remove old fielder circles from the scene
        this.fielders.forEach(f => f.destroy());
        this.fielders = [];

        const preset = this._getPreset(currentOver);

        preset.forEach(fPos => {
            // Each fielder is a blue circle with a white outline
            const fielder = this.scene.add.circle(fPos.x, fPos.y, 9, 0x1a6bcc);
            fielder.setStrokeStyle(2, 0xffffff);
            fielder.name = fPos.name;     // Used in "Caught by X" messages
            fielder.isDeep = fPos.isDeep || false; // Deep = outside 30-yard circle
            fielder.originX = fPos.x;         // Reset target stored for resetFielders()
            fielder.originY = fPos.y;
            this.fielders.push(fielder);
        });
    }

    /**
     * Snaps all fielders back to their starting positions for this over.
     * Called between deliveries so fielders who chased return to their spots.
     */
    resetFielders() {
        this.fielders.forEach(f => {
            f.x = f.originX;
            f.y = f.originY;
        });
    }

    /**
     * Per-frame fielding update. Handles two responsibilities:
     *
     *  1. CATCH CHECK: iterates fielders in order of distance and checks
     *     whether the ball (ground position) is within catching range.
     *     - Airborne ball: wider radius (catchRadius × 2) — fielder dives/reaches
     *     - Ground ball  : normal radius — standard pickup
     *
     *  2. CHASE: the 2 nearest fielders within 1400px begin running toward
     *     the ball's ground position on every frame (immediate reaction).
     *
     * @param {number} time       - Phaser timestamp (unused, reserved for future use).
     * @param {number} delta      - Time since last frame (ms).
     * @param {{
     *   x: number, y: number,
     *   velocity: { x: number, y: number },
     *   ballHeight: number,
     *   isAirborne: boolean
     * }} hitBallObj - Ground-position proxy of the hit ball (NOT the display object).
     * @returns {{ fielded: boolean, caught?: boolean, fielderName?: string, fielder?: object }}
     */
    update(time, delta, hitBallObj) {
        if (!hitBallObj || !hitBallObj.velocity) return { fielded: false };

        const ballHeight = hitBallObj.ballHeight || 0;

        // Determine appropriate catch radius based on whether the ball is in the air.
        // Airborne balls get a 2× wider window — fielder positions under the trajectory.
        const isAirborne = hitBallObj.isAirborne;
        const baseCatch = Config.fielder.catchRadius;
        const activeCatch = isAirborne ? baseCatch * 2 : baseCatch;

        // Sort all fielders by distance to the ball's GROUND position (shadow).
        // This allows both the catch check and the chase to operate on the same order.
        const withDist = this.fielders
            .map(f => ({
                fielder: f,
                dist: Phaser.Math.Distance.Between(hitBallObj.x, hitBallObj.y, f.x, f.y)
            }))
            .sort((a, b) => a.dist - b.dist); // nearest first

        // ── 1. Catch / field check ───────────────────────────────────────────────
        for (const { fielder, dist } of withDist) {
            if (dist < activeCatch) {
                // Ball is within catching range.
                // Only an AIRBORNE ball can result in a catch dismissal (OUT).
                // A ball rolling or bouncing on the ground is NEVER a catch —
                // it is always just fielded, and runs are awarded based on distance.
                const isCaught = isAirborne; // ground ball → fielded only, never OUT

                return {
                    fielded: true,
                    caught: isCaught,
                    fielderName: fielder.name,
                    fielder                       // reference needed for the throw animation
                };
            }
        }

        // ── 2. Chase ─────────────────────────────────────────────────────────────
        // Move the 2 closest fielders (within 1400px) toward the ball this frame.
        // 1400px covers the entire outfield, so fielders react the moment the ball is hit.
        const CHASE_RANGE = 1400;
        let chasers = 0;

        for (const { fielder, dist } of withDist) {
            if (chasers >= 2) break; // max 2 fielders actively chase

            if (dist < CHASE_RANGE) {
                // Calculate angle from fielder to ball and move at Config.fielder.speed (px/s)
                const angle = Phaser.Math.Angle.Between(
                    fielder.x, fielder.y,
                    hitBallObj.x, hitBallObj.y
                );
                const speed = Config.fielder.speed * (delta / 1000); // frame-rate independent
                fielder.x += Math.cos(angle) * speed;
                fielder.y += Math.sin(angle) * speed;
                chasers++;
            }
        }

        return { fielded: false };
    }

    /**
     * Returns a lightweight array of fielder positions for minimap rendering.
     * @returns {Array<{ x: number, y: number, isDeep: boolean }>}
     */
    getFielderPositions() {
        return this.fielders.map(f => ({ x: f.x, y: f.y, isDeep: f.isDeep }));
    }
}
