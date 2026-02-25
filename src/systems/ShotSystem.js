/**
 * ShotSystem.js
 * Evaluates each batting shot attempt by computing timing accuracy,
 * shot quality, stamina impact, and trajectory output.
 *
 * Exports: ShotSystem
 */

import { Config } from '../config';

export class ShotSystem {
    /**
     * Creates a ShotSystem instance.
     * @param {Phaser.Scene} scene - The parent GameScene.
     */
    constructor(scene) {
        this.scene = scene;
    }

    /**
     * Evaluates a batting shot and returns its outcome, quality, and trajectory.
     *
     * The core formula is:
     *   shotQuality = timingAccuracy × shotType.power × staminaModifier
     *
     * Stamina directly scales every shot — a tired batsman hits shorter and weaker.
     *
     * @param {{ x: number, y: number }} ballPos      - Current world position of the ball.
     * @param {{ type: string, direction: { x: number, y: number } }} shotData
     *        - Shot type ('defense'|'ground'|'lofted') and aimed 8-direction vector.
     * @param {{ x: number, y: number }} batsmanPos   - Batsman's current position.
     * @param {number} [currentStamina=100]            - Batsman stamina 0–100.
     * @returns {{
     *   quality: number,
     *   timingRating: string,
     *   outcome: string,
     *   isAirborne: boolean,
     *   trajectory: { angle: number, power: number },
     *   staminaChange: number
     * }}
     */
    evaluateShot(ballPos, shotData, batsmanPos, currentStamina = 100) {

        // ── Timing ──────────────────────────────────────────────────────────────
        // How close the ball Y position is to the ideal contact point (batsman crease).
        // Normalised to a 0-1 range by dividing by 1000 world units.
        const contactY = ballPos.y;
        const idealY = Config.pitch.creaseY;
        const timingDiff = Math.abs(contactY - idealY) / 1000;

        // ── Line / Reach check ───────────────────────────────────────────────────
        // Ball must be within the batsman's horizontal reach to make contact.
        const distX = ballPos.x - batsmanPos.x; // +ve = ball on off side
        const distSq = Math.abs(distX);           // absolute lateral gap
        const maxReach = Config.batsman.reach;       // max hittable width (px)

        // Cross-bat direction check: penalise shots aimed the wrong way across the line.
        let isAimingCorrectly = true;
        if (distX > 15 && shotData.direction.x === -1) isAimingCorrectly = false; // ball outside off, aiming to leg
        if (distX < -15 && shotData.direction.x === 1) isAimingCorrectly = false; // ball on leg, aiming to off

        let outcome = 'Miss';

        // Does the ball trajectory hit the stumps if missed?
        const hitsStumps = Math.abs(ballPos.x - Config.world.centerX) <= (7.5 + Config.ball.radius);

        // If aim is wrong OR ball is too far away → immediate miss / bowled
        if (!isAimingCorrectly || distSq > maxReach) {
            if (hitsStumps) outcome = 'Bowled';
            return {
                quality: 0,
                timingRating: 'Miss!',
                outcome,
                isAirborne: false,
                trajectory: { angle: 0, power: 0 },
                staminaChange: 0  // no stamina cost for a clean miss
            };
        }

        // ── Timing quality bands ─────────────────────────────────────────────────
        // Each band maps a timing window to an accuracy multiplier and a display label.
        let timingAccuracy = 0;
        let timingRating = '';

        if (timingDiff <= Config.timing.perfect) {
            timingAccuracy = 1.0;            // ideal contact
            timingRating = 'Perfect';
        } else if (timingDiff <= Config.timing.earlyLate) {
            timingAccuracy = 0.7;            // slightly early or late
            timingRating = contactY > idealY ? 'Early' : 'Late';
        } else if (timingDiff <= Config.timing.veryEarlyLate) {
            timingAccuracy = 0.4;            // well off timing
            timingRating = contactY > idealY ? 'Very Early' : 'Very Late';
        } else {
            timingAccuracy = 0.1;            // terrible timing
            timingRating = 'Too Early/Late';
        }

        // ── Stamina impact ───────────────────────────────────────────────────────
        // staminaModifier linearly scales from 0.15 at 0% stamina to 1.0 at 100%.
        // This means a fully exhausted batsman hits at ~15% power — very visibly weak.
        const shotConfig = Config.shots[shotData.type];
        const staminaModifier = Math.max(0.15, currentStamina / 100);

        // Core quality formula: timing × shot_base_power × stamina_scale
        const shotQuality = timingAccuracy * shotConfig.power * staminaModifier;

        // Stamina cost/gain per shot type:
        //   Lofted : expensive (-25) — big swing costs energy
        //   Ground : cheap   (-5)  — controlled drive
        //   Defense: recovery (+15) — blocking lets batsman rest
        let staminaChange = 0;
        if (shotData.type === 'lofted') staminaChange = -25;
        else if (shotData.type === 'ground') staminaChange = -5;
        else if (shotData.type === 'defense') staminaChange = 15;

        // ── Outcome thresholds ──────────────────────────────────────────────────
        // Defense shots always result in a controlled block regardless of quality.
        // Other shots degrade from Clean Hit → Controlled → Edge → Miss/Bowled.
        if (shotData.type === 'defense') {
            outcome = 'Controlled'; // always connects; power is just very low
        } else if (shotQuality < 0.2) {
            outcome = hitsStumps ? 'Bowled' : 'Miss'; // mishit – no contact
        } else if (shotQuality < 0.45) {
            outcome = 'Edge';       // thin outside edge
        } else if (shotQuality < 0.8) {
            outcome = 'Controlled'; // hit but not free shot
        } else {
            outcome = 'Clean Hit';  // middle of bat
        }

        // ── Trajectory ──────────────────────────────────────────────────────────
        // Base angle from the 8-direction stick input, plus random scatter for bad timing.
        let angle = Math.atan2(shotData.direction.y, shotData.direction.x);
        // Poor timing adds more scatter; perfect timing adds none.
        angle += (Math.random() - 0.5) * (1 - timingAccuracy) * 0.5;

        // A lofted shot is airborne (catchable) only if quality is sufficient.
        // Low-stamina lofted shots fall short — unsafe edge territory.
        const isAirborne = shotData.type === 'lofted' && shotQuality > 0.4;

        // Power scales trajectory distance: shotQuality * 15 gives world-scale speed units.
        // Higher stamina → higher shotQuality → longer, faster shot.
        return {
            quality: shotQuality,
            timingRating,
            outcome,
            isAirborne,
            trajectory: {
                angle,
                power: shotQuality * 15  // world-scale power (used for both speed and velZ)
            },
            staminaChange
        };
    }
}
