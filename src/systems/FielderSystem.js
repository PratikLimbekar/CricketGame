import Phaser from 'phaser';
import { Config } from '../config';

export class FielderSystem {
    constructor(scene) {
        this.scene = scene;
        this.fielders = [];
        this.infieldGraphic = null;
    }

    create() {
        this.infieldGraphic = this.scene.add.graphics();
        this.infieldGraphic.lineStyle(2, 0xffffff, 0.3);
        this.infieldGraphic.strokeCircle(Config.world.centerX, Config.pitch.creaseY, Config.pitch.infieldRadius);

        this.updateFielders(0);
    }

    _getPreset(currentOver) {
        if (currentOver < Config.game.powerplayOvers) {
            return Config.fielding.presets.powerplay;
        } else if (currentOver < 7) {
            return Config.fielding.presets.middle;
        } else {
            return Config.fielding.presets.death;
        }
    }

    updateFielders(currentOver) {
        this.fielders.forEach(f => f.destroy());
        this.fielders = [];

        const preset = this._getPreset(currentOver);

        preset.forEach(fPos => {
            const fielder = this.scene.add.circle(fPos.x, fPos.y, 9, 0x1a6bcc);
            fielder.setStrokeStyle(2, 0xffffff);
            fielder.name = fPos.name;
            fielder.isDeep = fPos.isDeep || false;
            fielder.originX = fPos.x;
            fielder.originY = fPos.y;
            this.fielders.push(fielder);
        });
    }

    resetFielders() {
        this.fielders.forEach(f => {
            f.x = f.originX;
            f.y = f.originY;
        });
    }

    update(time, delta, hitBallObj) {
        if (!hitBallObj || !hitBallObj.velocity) return { fielded: false };

        const ballHeight = hitBallObj.ballHeight || 0;
        const isNearGround = ballHeight < Config.fielder.groundHeight;

        let result = { fielded: false };
        let closestFielder = null;
        let minDistance = Infinity;

        for (let fielder of this.fielders) {
            // Distance is measured to the ball's ground position (x, y), not display position
            const dist = Phaser.Math.Distance.Between(hitBallObj.x, hitBallObj.y, fielder.x, fielder.y);
            if (dist < minDistance) {
                minDistance = dist;
                closestFielder = fielder;
            }

            // Can only field/catch if ball is close to ground
            if (dist < Config.fielder.catchRadius && isNearGround) {
                // Only a caught dismissal if truly airborne and height is still significant
                const isCaught = hitBallObj.isAirborne && ballHeight > 5 && Math.random() < 0.35;
                result = { fielded: true, caught: isCaught, fielderName: fielder.name, fielder: fielder };
                return result;
            }
        }

        // Move closest fielder toward the ground position of the ball
        if (closestFielder && minDistance < 900) {
            const angle = Phaser.Math.Angle.Between(closestFielder.x, closestFielder.y, hitBallObj.x, hitBallObj.y);
            const speed = Config.fielder.speed * (delta / 1000);
            closestFielder.x += Math.cos(angle) * speed;
            closestFielder.y += Math.sin(angle) * speed;
        }

        return result;
    }

    getFielderPositions() {
        return this.fielders.map(f => ({ x: f.x, y: f.y, isDeep: f.isDeep }));
    }
}
