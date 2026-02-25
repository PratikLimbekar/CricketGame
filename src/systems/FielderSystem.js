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
        // Draw 30 yard circle relative to world center
        this.infieldGraphic.strokeCircle(Config.world.centerX, Config.pitch.creaseY, Config.pitch.infieldRadius);

        this.updateFielders(0);
    }

    updateFielders(currentOver) {
        this.fielders.forEach(f => f.destroy());
        this.fielders = [];

        const isPowerplay = currentOver < Config.game.powerplayOvers;
        const preset = isPowerplay ? Config.fielding.presets.powerplay : Config.fielding.presets.standard;

        preset.forEach(fPos => {
            // Draw fielders as small sprites or circles
            const fielder = this.scene.add.circle(fPos.x, fPos.y, 8, 0x0000ff);
            fielder.setStrokeStyle(2, 0xffffff);
            fielder.name = fPos.name;
            fielder.isDeep = fPos.isDeep || false;
            // Store original position to reset them later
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

        let result = { fielded: false };
        let closestFielder = null;
        let minDistance = Infinity;

        // Find closest fielder
        for (let fielder of this.fielders) {
            const dist = Phaser.Math.Distance.Between(hitBallObj.x, hitBallObj.y, fielder.x, fielder.y);
            if (dist < minDistance) {
                minDistance = dist;
                closestFielder = fielder;
            }

            // Catch check
            if (dist < Config.fielder.catchRadius) {
                const isCaught = hitBallObj.isAirborne && Math.random() < 0.3; // Only caught if in air (simplified)
                result = { fielded: true, caught: isCaught, fielderName: fielder.name, fielder: fielder };
                return result; // Stop processing, ball is fielded
            }
        }

        // Move closest fielder towards ball
        if (closestFielder && minDistance < 800) { // Only chase if within 800px
            const angle = Phaser.Math.Angle.Between(closestFielder.x, closestFielder.y, hitBallObj.x, hitBallObj.y);
            // Move faster if ball is moving fast (sprint)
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
