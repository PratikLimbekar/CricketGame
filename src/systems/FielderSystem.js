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
     * Recreates fielder sprites using a specific preset name.
     * @param {string} presetName - Key from Config.fielding.presets
     */
    setPreset(presetName) {
        const preset = Config.fielding.presets[presetName] || Config.fielding.presets.standard;

        // Remove old sprites
        this.fielders.forEach(f => f.destroy());
        this.fielders = [];

        preset.forEach(fPos => {
            const fielder = this.scene.add.circle(fPos.x, fPos.y, 9, 0x1a6bcc);
            fielder.setStrokeStyle(2, 0xffffff);
            fielder.name = fPos.name;
            fielder.isDeep = fPos.isDeep || false;
            fielder.originX = fPos.x;
            fielder.originY = fPos.y;
            this.fielders.push(fielder);
        });

        console.log(`AI Fielding: Switched to ${presetName}`);
    }

    /**
     * Analyzes shot history and tactical situation to select from 15 new presets.
     * @param {string[]} history - Array of 'OFF' or 'LEG'
     * @param {number} currentOver - Used to check match phase
     */
    adjustFieldBasedOnHistory(history, currentOver) {
        let phase = 'middle';
        if (currentOver < Config.game.powerplayOvers) phase = 'powerplay';
        else if (currentOver >= 14) phase = 'death';

        // Count tendencies in last 4 shots
        const offCount = history.filter(h => h === 'OFF').length;
        const legCount = history.filter(h => h === 'LEG').length;

        let presetToSet = `${phase}_standard`;

        if (phase === 'powerplay') {
            if (offCount >= 3) presetToSet = 'powerplay_off_trap';
            else if (legCount >= 3) presetToSet = 'powerplay_leg_trap';
            else {
                const options = ['powerplay_attacking', 'powerplay_balanced', 'powerplay_ring'];
                presetToSet = options[Math.floor(Math.random() * options.length)];
            }
        } else if (phase === 'middle') {
            if (offCount >= 3) presetToSet = 'middle_off_heavy';
            else if (legCount >= 3) presetToSet = 'middle_leg_heavy';
            else {
                const options = ['middle_standard', 'middle_attacking_spin', 'middle_defensive'];
                presetToSet = options[Math.floor(Math.random() * options.length)];
            }
        } else { // death
            if (offCount >= 3) presetToSet = 'death_off_trap';
            else if (legCount >= 3) presetToSet = 'death_leg_trap';
            else {
                const options = ['death_standard', 'death_wide_yorker', 'death_yorker_leg'];
                presetToSet = options[Math.floor(Math.random() * options.length)];
            }
        }

        this.setPreset(presetToSet);
    }

    /**
     * Initial setup for the overs phase.
     * @param {number} currentOver 
     */
    updateFielders(currentOver) {
        let phase = 'middle_standard';
        if (currentOver < Config.game.powerplayOvers) phase = 'powerplay_balanced';
        else if (currentOver >= 14) phase = 'death_standard';
        this.setPreset(phase);
    }

    /**
     * Snaps all fielders back to their starting positions for this over.
     * Called between deliveries so fielders who chased return to their spots.
     */
    resetFielders() {
        this.fielders.forEach(f => {
            f.x = f.originX;
            f.y = f.originY;
            f.hasCheckedCatch = false;
            f.isFumbling = false;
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
            // New height-based safety check:
            // If the ball is flying very high (power hit), fielders cannot reach/catch it.
            // This rewards good timing and high stamina with safe, high-flying shots.
            if (ballHeight > Config.fielder.maxCatchHeight) continue;

            if (dist < activeCatch) {
                // Ball is within catching range.
                // One-time catch check per ball interaction to avoid multi-frame rolls
                if (fielder.hasCheckedCatch) continue;
                fielder.hasCheckedCatch = true;

                const isCaught = isAirborne;

                // Catch Probability: even if in range, fielders can drop it
                const ballSpeed = Math.sqrt(hitBallObj.velocity.x ** 2 + hitBallObj.velocity.y ** 2);
                let catchChance = isAirborne ? 0.72 : 0.90; // Airborne is harder
                if (ballSpeed > 550) catchChance -= 0.12;

                const success = Math.random() < catchChance;

                if (!success) {
                    // Fumble: Fielder misses/drops and is momentarily stunned
                    fielder.isFumbling = true;
                    this.scene.time.delayedCall(1200, () => { fielder.isFumbling = false; });
                    return { fielded: false };
                }

                return {
                    fielded: true,
                    caught: isCaught,
                    fielderName: fielder.name,
                    fielder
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
            if (fielder.isFumbling) continue; // fumbling fielders don't chase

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
