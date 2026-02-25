import Phaser from 'phaser';
import { Config } from '../config';

export class BallSystem {
    constructor(scene) {
        this.scene = scene;
        this.ball = null;
        this.isDelivered = false;
        this.hasBounced = false;
        this.isResolved = false;
        this.speed = 0;
        this.targetX = 0;
        this.bounceY = 0;
        this.trajectory = { x: 0, y: 0 };
        this.bowlerType = 'Fast';
        this.spinFactor = 0;
    }

    create() {
        this.ball = this.scene.add.circle(Config.world.centerX, Config.pitch.spawnY, Config.ball.radius, Config.ball.color);
        this.ball.setDepth(10);
        this.ball.setVisible(false);

        this.pitchMarker = this.scene.add.circle(0, 0, 8, 0xffff00, 0.5);
        this.pitchMarker.setStrokeStyle(2, 0xffff00, 1);
        this.pitchMarker.setVisible(false);
        this.pitchMarker.setDepth(4);
    }

    deliver(speedRange = Config.ball.speedRange, bowlerType = 'Fast') {
        const startX = Config.world.centerX + (Math.random() * 20 - 10);
        this.ball.setPosition(startX, Config.pitch.spawnY);
        this.ball.setVisible(true);
        this.ball.setScale(1);

        this.bowlerType = bowlerType;
        this.bounceY = Config.pitch.spawnY - (150 + Math.random() * 120);

        if (this.bowlerType === 'Fast') {
            this.speed = speedRange.min + Math.random() * (speedRange.max - speedRange.min);
            this.targetX = Config.world.centerX + (Math.random() * 40 - 20);
            this.spinFactor = 0;
        } else {
            this.speed = (speedRange.min * 0.7) + Math.random() * 50;
            // Keep initial line tighter so spin doesn't start off-pitch
            this.targetX = Config.world.centerX + (Math.random() * 50 - 25);
            this.spinFactor = (Math.random() > 0.5 ? 1 : -1) * (0.2 + Math.random() * 0.1);
        }

        this.isDelivered = true;
        this.hasBounced = false;
        this.isResolved = false;

        const totalYDist = Config.pitch.creaseY - Config.pitch.spawnY;
        this.trajectory = {
            x: (this.targetX - startX) / Math.abs(totalYDist),
            y: -1
        };

        const bounceDistY = Config.pitch.spawnY - this.bounceY;
        const bounceX = startX + this.trajectory.x * bounceDistY;
        this.pitchMarker.setPosition(bounceX, this.bounceY);
        this.pitchMarker.setVisible(true);
    }

    update(time, delta) {
        if (!this.isDelivered || this.isResolved) return;

        const distance = (this.speed * delta) / 1000;
        this.ball.x += this.trajectory.x * distance;
        this.ball.y += this.trajectory.y * distance;

        if (this.ball.y <= this.bounceY && !this.hasBounced) {
            this.hasBounced = true;
            this.pitchMarker.setVisible(false);
            if (this.bowlerType === 'Spin') {
                this.trajectory.x += this.spinFactor;
            }
        }

        // Clamp ball X so it can never go wider than the batsman can reach
        // This prevents spin/swing balls from flying completely out of the hitting zone
        const maxBallX = Config.world.centerX + Config.batsman.reach + 10;
        const minBallX = Config.world.centerX - Config.batsman.reach - 10;
        this.ball.x = Phaser.Math.Clamp(this.ball.x, minBallX, maxBallX);

        if (this.ball.x === maxBallX || this.ball.x === minBallX) {
            this.trajectory.x = 0; // Stop further drift once clamped
        }

        let heightScale = 1;
        if (this.ball.y > this.bounceY) {
            heightScale = 1 + ((this.ball.y - this.bounceY) / (Config.pitch.spawnY - this.bounceY)) * 0.5;
        } else {
            const distFromBounce = this.bounceY - this.ball.y;
            heightScale = 1 + (distFromBounce / (this.bounceY - Config.pitch.creaseY)) * 0.2;
        }
        this.ball.setScale(heightScale);

        if (this.ball.y < Config.pitch.stumpsY - 20 && !this.isResolved) {
            this.isResolved = true;
            this.pitchMarker.setVisible(false);
            this.scene.events.emit('ballPassed');
        }
    }

    reset() {
        this.isDelivered = false;
        this.ball.setVisible(false);
        this.pitchMarker.setVisible(false);
        this.ball.setPosition(Config.world.centerX, Config.pitch.spawnY);
    }

    getPostion() {
        return { x: this.ball.x, y: this.ball.y };
    }
}
