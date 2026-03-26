/**
 * FielderSystem.js  —  AI-Driven Adaptive Fielding
 *
 * Heat-map driven. No presets. Fielders adapt where the batsman hits.
 *
 * Fielding restrictions (enforced every recompute):
 *  - Powerplay (overs 0-5) : up to 2 fielders OUTSIDE the 30-yard ring.
 *                             If batsman plays only defensive shots, heat stays low → 0 outside.
 *  - Middle/Death (overs 6+): up to 5 fielders OUTSIDE.
 *
 * Deep slots are determined PURELY by the heat-map: whichever roles cover
 * the hottest sectors get pushed to the boundary first.
 *
 * Fielder Chase AI: predicted target is clamped inside the boundary rope so
 * fielders never step over it.
 */

import Phaser from 'phaser';
import { Config } from '../config';

const CX = Config.world.centerX;
const CY = Config.world.centerY;   // Must match the visual boundary drawn in GameScene (world centre)
const INFIELD_R = Config.pitch.infieldRadius;
const BOUNDARY_R = Config.pitch.boundaryRadius;
const DEEP_R = BOUNDARY_R * 0.95;         // comfortable boundary position
const INNER_MAX = INFIELD_R - 35;           // must stay this far inside rope

/** Convert polar (degrees, radius) → world {x,y} relative to CX/CY */
function polar(angleDeg, r) {
    const rad = Phaser.Math.DegToRad(angleDeg);
    return { x: CX + Math.cos(rad) * r, y: CY + Math.sin(rad) * r };
}

/**
 * Clamp a world {x,y} point to within the boundary circle.
 * If inside, returns the original point.
 * If outside (or too close to edge), projects it onto the rope.
 */
function clampToBoundary(x, y, margin = 25) {
    const dx = x - CX;
    const dy = y - CY;
    const d = Math.sqrt(dx * dx + dy * dy);
    const maxR = BOUNDARY_R - margin;
    if (d <= maxR) return { x, y };
    const scale = maxR / d;
    return { x: CX + dx * scale, y: CY + dy * scale };
}

// Named fielding roles: angle=default sector, r=default radius, fixed=never moves
//
// Geometry reminder (CY=world.centerY=1000):
//   Batsman crease at y=880 → 120px ABOVE CY → angle=270°, r=120 sits exactly at crease
//   WK must be at y<880 → r > 120 (using 160 → y=840, comfortably behind stumps)
//   Bowler/non-striker at y≈1235 → 235px BELOW CY → angle=90°, r=235
//   Point (off-side)  → angle=0°   (right of CX)
//   Mid-On (leg-side) → angle=120° (lower-left, forward leg)
//   Square Leg        → angle=180° (directly left)
//   Fine Leg          → angle=230° (lower-left, behind square)
const ROLES = [
    { name: 'Wicket Keeper', angle: 270, r: 200, fixed: true, deep: false },
    { name: 'Slip', angle: 302, r: 170, fixed: false, deep: false },
    { name: 'Gully', angle: 325, r: INNER_MAX * 0.58, fixed: false, deep: false },
    { name: 'Point', angle: 0, r: INNER_MAX * 0.88, fixed: false, deep: false },
    { name: 'Cover', angle: 38, r: INNER_MAX * 0.82, fixed: false, deep: false },
    { name: 'Mid Off', angle: 62, r: INNER_MAX * 0.78, fixed: false, deep: false },
    { name: 'Mid On', angle: 118, r: INNER_MAX * 0.78, fixed: false, deep: false },
    { name: 'Mid Wicket', angle: 142, r: INNER_MAX * 0.82, fixed: false, deep: false },
    { name: 'Square Leg', angle: 180, r: INNER_MAX * 0.88, fixed: false, deep: false },
    { name: 'Fine Leg', angle: 230, r: INNER_MAX * 0.58, fixed: false, deep: false },
];

export class FielderSystem {
    constructor(scene) {
        this.scene = scene;
        this.fielders = [];
        this.infieldGraphic = null;

        // Heat map over 8 sectors (0=point dir, going clockwise)
        this._heat = new Array(8).fill(0.5);
        this._targetAngles = ROLES.map(r => r.angle);
        this._targetRadii = ROLES.map(r => r.r);
        this._currentOver = 0;
    }

    create(fielderColor = 0x1a6bcc) {
        this.fielderColor = fielderColor;
        this.infieldGraphic = this.scene.add.graphics().setDepth(2);
        this.infieldGraphic.lineStyle(2, 0xffffff, 0.3);
        this.infieldGraphic.strokeCircle(CX, CY, INFIELD_R);
        this._spawnFielders();
    }

    // ── Called after every ball with the ball's final world position ─────────
    onBallLanded(ballX, ballY, currentOver) {
        this._currentOver = currentOver;

        // Update heat map
        const shotAngle = Phaser.Math.RadToDeg(Math.atan2(ballY - CY, ballX - CX));
        const SECTORS = 8;
        const secSize = 360 / SECTORS;
        const hotSector = Math.floor(((shotAngle + 360) % 360) / secSize);

        for (let i = 0; i < SECTORS; i++) {
            const diff = Math.min(Math.abs(i - hotSector), SECTORS - Math.abs(i - hotSector));
            const boost = Math.max(0, 1 - diff * 0.5);
            this._heat[i] = Phaser.Math.Linear(this._heat[i], 0.5 + boost * 0.5, 0.6);
        }

        this._recomputeTargets(currentOver);
        this._tweenFieldersToTargets();
    }

    // ── Core AI: compute target angles + radii from heat ────────────────────
    _recomputeTargets(currentOver) {
        const isPowerplay = currentOver < Config.game.powerplayOvers;
        const maxOutside = isPowerplay ? 2 : 5;

        const SECTORS = 8;
        const secSize = 360 / SECTORS;

        // Score each non-fixed role by heat in its sector
        const roleScores = ROLES.map((role, idx) => {
            if (role.fixed) return { idx, heat: -1 };
            const sector = Math.floor(((role.angle + 360) % 360) / secSize);
            const adjSector = (sector + 1) % SECTORS;
            const heat = (this._heat[sector] * 0.7 + this._heat[adjSector] * 0.3);
            return { idx, heat };
        }).filter(e => e.heat >= 0)
            .sort((a, b) => b.heat - a.heat); // hottest first

        // Reset all deep flags
        ROLES.forEach((r, i) => { if (!r.fixed) ROLES[i].deep = false; });

        let outsideCount = 0;

        for (const { idx, heat } of roleScores) {
            const role = ROLES[idx];
            const sector = Math.floor(((role.angle + 360) % 360) / secSize);
            const sectorCentre = sector * secSize + secSize / 2;

            // Drift angle toward hottest neighbouring sector (max 40° shift) - Double sensitivity (0.5)
            const newAngle = Phaser.Math.Angle.WrapDegrees(
                Phaser.Math.Linear(role.angle, sectorCentre, heat * 0.5)
            );
            this._targetAngles[idx] = newAngle;

            // Depth threshold (Reduced for faster reaction):
            //  - Powerplay: go deep only if heat > 0.68 (hard hitting) AND slot is free
            //  - Middle/Death: go deep if heat > 0.55
            const deepThreshold = isPowerplay ? 0.55 : 0.30;
            const canGoDeep = heat > deepThreshold && outsideCount < maxOutside;

            if (canGoDeep) {
                // Push to boundary
                const deepFraction = Phaser.Math.Clamp((heat - deepThreshold) / (1 - deepThreshold), 0, 1);
                this._targetRadii[idx] = Phaser.Math.Linear(INNER_MAX, DEEP_R, deepFraction);
                ROLES[idx].deep = true;
                outsideCount++;
            } else {
                // Stay inside; shift radius proportionally to heat
                const innerFrac = Phaser.Math.Clamp((heat - 0.3) / 0.5, 0, 1);
                this._targetRadii[idx] = Phaser.Math.Clamp(
                    Phaser.Math.Linear(role.r * 0.7, INNER_MAX, innerFrac),
                    50, INNER_MAX
                );
                ROLES[idx].deep = false;
            }
        }

        // In death overs, if we still have budget, push more fielders deep
        if (!isPowerplay && outsideCount < maxOutside) {
            const remaining = roleScores.filter(e => !ROLES[e.idx].deep);
            for (const { idx } of remaining) {
                if (outsideCount >= maxOutside) break;
                this._targetRadii[idx] = DEEP_R * 0.93;
                ROLES[idx].deep = true;
                outsideCount++;
            }
        }
    }

    // ── Smooth tween fielders to their new positions ─────────────────────────
    _tweenFieldersToTargets() {
        this.fielders.forEach((f, idx) => {
            if (ROLES[idx].fixed) return;
            const pos = polar(this._targetAngles[idx], this._targetRadii[idx]);
            f.originX = pos.x;
            f.originY = pos.y;
            f.isDeep = ROLES[idx].deep;

            this.scene.tweens.add({
                targets: f,
                x: pos.x,
                y: pos.y,
                duration: 700,
                ease: 'Cubic.easeInOut'
            });
        });
        this.scene.events.emit('updateMinimap', null);
    }

    // ── Spawn sprites ─────────────────────────────────────────────────────────
    _spawnFielders() {
        this.fielders.forEach(f => f.destroy());
        this.fielders = [];

        ROLES.forEach((role, idx) => {
            const pos = polar(this._targetAngles[idx], this._targetRadii[idx]);
            const f = this.scene.add.circle(pos.x, pos.y, 9, this.fielderColor);
            f.setStrokeStyle(2, 0xffffff).setDepth(5);
            f.name = role.name;
            f.isDeep = role.deep;
            f.originX = pos.x;
            f.originY = pos.y;
            this.fielders.push(f);
        });
    }

    // ── Reset fielders between deliveries ─────────────────────────────────────
    resetFielders() {
        this.fielders.forEach(f => {
            f.x = f.originX;
            f.y = f.originY;
            f.hasCheckedCatch = false;
            f.isFumbling = false;
        });
    }

    /** Called when a new over starts — decay heat toward neutral */
    updateFielders(currentOver) {
        this._currentOver = currentOver;
        this._heat = this._heat.map(h => Phaser.Math.Linear(h, 0.5, 0.4));
        this._recomputeTargets(currentOver);
        this._tweenFieldersToTargets();
    }

    /** No-op shim — kept for call compatibility */
    adjustFieldBasedOnHistory() { }

    // ── Per-frame update: catch + chase ───────────────────────────────────────
    update(time, delta, hitBallObj) {
        if (!hitBallObj || !hitBallObj.velocity) return { fielded: false };

        const diffSettings = Config.difficulty.currentSettings;
        const ballHeight = hitBallObj.ballHeight || 0;
        const isAirborne = hitBallObj.isAirborne;
        const baseCatch = Config.fielder.catchRadius * diffSettings.fielderSpeedMult;
        const activeCatch = isAirborne ? baseCatch * 2 : baseCatch;

        const withDist = this.fielders
            .map(f => ({
                fielder: f,
                dist: Phaser.Math.Distance.Between(hitBallObj.x, hitBallObj.y, f.x, f.y)
            }))
            .sort((a, b) => a.dist - b.dist);

        // ── Catch / field check ──────────────────────────────────────────────
        for (const { fielder, dist } of withDist) {
            if (ballHeight > Config.fielder.maxCatchHeight) continue;
            if (dist < activeCatch) {
                if (fielder.hasCheckedCatch) continue;
                fielder.hasCheckedCatch = true;

                const isCaught = isAirborne;
                const ballSpeed = Math.sqrt(hitBallObj.velocity.x ** 2 + hitBallObj.velocity.y ** 2);
                let catchChance = isAirborne ? 0.72 : 0.90;
                if (ballSpeed > 550) catchChance -= 0.12;

                if (Math.random() > catchChance) {
                    fielder.isFumbling = true;
                    this.scene.time.delayedCall(500, () => { fielder.isFumbling = false; });
                    return { fielded: false };
                }

                return { fielded: true, caught: isCaught, fielderName: fielder.name, fielder };
            }
        }

        // ── Chase: 2 nearest fielders run toward the ball ────────────────────
        const CHASE_RANGE = 1400;
        let chasers = 0;

        for (const { fielder, dist } of withDist) {
            if (chasers >= 2) break;
            if (fielder.isFumbling || dist > CHASE_RANGE) continue;

            // Compute predicted intercept position
            let rawX = hitBallObj.x;
            let rawY = hitBallObj.y;

            const ballSpeed = Math.sqrt(hitBallObj.velocity.x ** 2 + hitBallObj.velocity.y ** 2);
            if (ballSpeed > 50) {
                let lookAhead = 0.7;
                if (hitBallObj.isAirborne && this.scene.ballVelZ > 0) {
                    const timeToLand = (2 * this.scene.ballVelZ) / 620;
                    lookAhead = Math.min(timeToLand, 1.2);
                }
                rawX += hitBallObj.velocity.x * lookAhead;
                rawY += hitBallObj.velocity.y * lookAhead;
            }

            // ── BOUNDARY CLAMP: never send fielder outside the rope ──────────
            const clamped = clampToBoundary(rawX, rawY, 20);
            const targetX = clamped.x;
            const targetY = clamped.y;

            const angle = Phaser.Math.Angle.Between(fielder.x, fielder.y, targetX, targetY);
            const speed = Config.fielder.speed * diffSettings.fielderSpeedMult * (delta / 1000);
            const nextX = fielder.x + Math.cos(angle) * speed;
            const nextY = fielder.y + Math.sin(angle) * speed;

            // Also clamp the fielder's NEXT position so they can't step over
            const clampedNext = clampToBoundary(nextX, nextY, 15);
            fielder.x = clampedNext.x;
            fielder.y = clampedNext.y;

            chasers++;
        }

        return { fielded: false };
    }

    getFielderPositions() {
        return this.fielders.map(f => ({ x: f.x, y: f.y, isDeep: f.isDeep }));
    }
}
