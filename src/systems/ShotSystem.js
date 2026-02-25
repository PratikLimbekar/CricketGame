import { Config } from '../config';

export class ShotSystem {
    constructor(scene) {
        this.scene = scene;
    }

    evaluateShot(ballPos, shotData, batsmanPos, currentStamina = 100) {
        const contactY = ballPos.y;
        const idealY = Config.pitch.creaseY;
        const timingDiff = Math.abs(contactY - idealY) / 1000;

        // Line and Width check
        const distX = ballPos.x - batsmanPos.x;
        const distSq = Math.abs(distX);
        const maxReach = Config.batsman.reach;

        let isAimingCorrectly = true;
        // Ball is on the right (off side for RHB), aiming left
        if (distX > 15 && shotData.direction.x === -1) isAimingCorrectly = false;
        // Ball is on the left (leg side for RHB), aiming right
        if (distX < -15 && shotData.direction.x === 1) isAimingCorrectly = false;

        let outcome = 'Miss';
        const hitsStumps = Math.abs(ballPos.x - Config.world.centerX) <= (7.5 + Config.ball.radius);

        if (!isAimingCorrectly || distSq > maxReach) {
            if (hitsStumps) {
                outcome = 'Bowled';
            }
            return {
                quality: 0,
                timingRating: 'Miss!',
                outcome: outcome,
                isAirborne: false,
                trajectory: { angle: 0, power: 0 },
                staminaChange: 0
            };
        }

        let timingAccuracy = 0;
        let timingRating = '';

        if (timingDiff <= Config.timing.perfect) {
            timingAccuracy = 1.0;
            timingRating = 'Perfect';
        } else if (timingDiff <= Config.timing.earlyLate) {
            timingAccuracy = 0.7;
            timingRating = contactY > idealY ? 'Early' : 'Late';
        } else if (timingDiff <= Config.timing.veryEarlyLate) {
            timingAccuracy = 0.4;
            timingRating = contactY > idealY ? 'Very Early' : 'Very Late';
        } else {
            timingAccuracy = 0.1;
            timingRating = 'Too Early/Late';
        }

        const shotConfig = Config.shots[shotData.type];

        let staminaChange = 0;
        if (shotData.type === 'lofted') staminaChange = -25;
        else if (shotData.type === 'ground') staminaChange = -5;
        else if (shotData.type === 'defense') staminaChange = 15;

        const staminaModifier = Math.max(0.4, currentStamina / 100);
        const shotQuality = timingAccuracy * shotConfig.power * staminaModifier;

        // Defense shots are always Controlled — their purpose is to block, not score
        if (shotData.type === 'defense') {
            outcome = 'Controlled';
        } else if (shotQuality < 0.2) {
            outcome = hitsStumps ? 'Bowled' : 'Miss';
        } else if (shotQuality < 0.35) {
            outcome = 'Edge';
        } else if (shotQuality < 0.6) {
            outcome = 'Controlled';
        } else {
            outcome = 'Clean Hit';
        }

        // 8-direction trajectory
        let angle = Math.atan2(shotData.direction.y, shotData.direction.x);

        // Add random scatter based on bad timing
        angle += (Math.random() - 0.5) * (1 - timingAccuracy) * 0.5;

        // Lofted shots are airborne initially, giving risk of being caught
        const isAirborne = shotData.type === 'lofted' && shotQuality > 0.4;

        return {
            quality: shotQuality,
            timingRating,
            outcome,
            isAirborne,
            trajectory: {
                angle,
                power: shotQuality * 15 // Scale power for bigger world
            },
            staminaChange
        };
    }
}
