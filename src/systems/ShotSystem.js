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
     * @param {Object} [stats=null]                    - Batsman stats (hitting, power, defense, running).
     * @returns {{
     *   quality: number,
     *   timingRating: string,
     *   outcome: string,
     *   isAirborne: boolean,
     *   trajectory: { angle: number, power: number },
     *   staminaChange: number
     * }}
     */
    evaluateShot(ballPos, shotData, batsmanPos, currentStamina = 100, stats = null) {

        let statMods = { hitting: 50, power: 50, defense: 50, running: 50 };
        if (stats) statMods = stats;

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
        const stumpWidth = 15;
        const hitZone = (stumpWidth / 2) + Config.ball.radius;
        const leftEdge = Config.world.centerX - hitZone;
        const rightEdge = Config.world.centerX + hitZone;

        const hitsStumps = ballPos.x >= leftEdge && ballPos.x <= rightEdge;
        const belowStumps = (ballPos.z || 0) <= Config.physics.stumpsHeight; // Height check for stumps

        // If aim is wrong OR ball is too far away → immediate miss / bowled
        if (!isAimingCorrectly || distSq > maxReach) {
            if (hitsStumps && belowStumps) outcome = 'Bowled';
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
        let timingAccuracy = 0;
        let timingRating = '';
        const diffSettings = Config.difficulty.currentSettings;

        const hitMod = 0.5 + (statMods.hitting / 100);

        if (timingDiff <= Config.timing.perfect * diffSettings.timingWindowMult * hitMod) {
            timingAccuracy = 1.0;            // ideal contact
            timingRating = 'Perfect';
        } else if (timingDiff <= Config.timing.earlyLate * diffSettings.timingWindowMult * hitMod) {
            timingAccuracy = 0.75;           // slightly early or late
            timingRating = contactY > idealY ? 'Early' : 'Late';
        } else if (timingDiff <= Config.timing.veryEarlyLate * diffSettings.timingWindowMult * hitMod) {
            timingAccuracy = 0.45;           // well off timing
            timingRating = contactY > idealY ? 'Very Early' : 'Very Late';
        } else {
            timingAccuracy = 0.15;           // terrible timing
            timingRating = 'Too Early/Late';
        }

        if (statMods.defense > 50) {
            timingAccuracy = Math.min(1.0, timingAccuracy + (statMods.defense - 50) * 0.002);
        }

        // ── Stamina impact ───────────────────────────────────────────────────────
        // staminaModifier scales from 0.2 at 0% stamina to 1.1 at 100%.
        // We give a slight bonus (1.1) for high stamina to make those "big hits" possible.
        const shotConfig = Config.shots[shotData.type];
        const staminaModifier = Math.max(0.2, (currentStamina / 100) * 1.1);

        // Core quality formula: timing × shot_base_power × stamina_scale
        // We use a MUCH steeper non-linear scale (pow 2.8) to punish off-timing.
        // This ensures "Early" hits (0.75) lose ~55% power compared to Perfect.
        const timingWeight = Math.pow(timingAccuracy, 2.8);
        const shotQuality = timingWeight * shotConfig.power * staminaModifier;

        // Stamina cost/gain
        let staminaChange = 0;
        if (shotData.type === 'lofted') staminaChange = -30;
        else if (shotData.type === 'ground') staminaChange = -10;
        else if (shotData.type === 'defense') staminaChange = 20;

        // ── Outcome thresholds ──────────────────────────────────────────────────
        if (shotData.type === 'defense') {
            outcome = 'Controlled';
        } else if (shotQuality < 0.25) {
            outcome = hitsStumps ? 'Bowled' : 'Miss';
        } else if (shotQuality < 0.5) {
            outcome = 'Edge';
        } else if (shotQuality < 0.85) {
            outcome = 'Controlled';
        } else {
            outcome = 'Clean Hit';
        }

        // ── Trajectory & Altitude ───────────────────────────────────────────────
        let angle = Math.atan2(shotData.direction.y, shotData.direction.x);
        // Poor timing adds scatter
        angle += (Math.random() - 0.5) * (1 - timingAccuracy) * 0.6;

        // Altitude Logic: 
        // A lofted shot is always airborne. 
        // Ground shots (X) can be slightly airborne ("chipped") if timing is poor but stamina is high.
        let isAirborne = shotData.type === 'lofted';
        if (shotData.type === 'ground' && timingAccuracy < 0.7 && currentStamina > 60) {
            // Chance based on how "bad" the timing is - represents a leading edge or chipped drive
            if (Math.random() < (1 - timingAccuracy) * 0.45) {
                isAirborne = true;
            }
        }

        // Six Chance Logic: 
        // If stamina is high (>85) and timing is good (>0.85), boost power to ensure it can reach boundary.
        // --- THIS IS THE 1.6x POWER BOOST APPLICATION ---
        const powerMod = 0.6 + (statMods.power / 100) * 0.8;
        let finalPower = shotQuality * 13 * powerMod;
        if (shotData.type === 'lofted' && currentStamina > 85 && timingAccuracy > 0.85) {
            // 85% chance of a "Big Six" boost for high stamina/good timing
            if (Math.random() < 0.85) {
                finalPower *= 1.2; // <--- 1.6x Power Boost applied here
            }
        }

        return {
            quality: shotQuality,
            timingRating,
            outcome,
            isAirborne,
            trajectory: {
                angle,
                power: finalPower
            },
            staminaChange
        };
    }
}
