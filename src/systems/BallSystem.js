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
    }

    create() {
        this.ball = this.scene.add.circle(Config.world.centerX, Config.pitch.spawnY, Config.ball.radius, Config.ball.color);
        this.ball.setDepth(10);
        this.ball.setVisible(false);
    }

    deliver(speedRange = Config.ball.speedRange) {
        const startX = Config.world.centerX + (Math.random() * 20 - 10);
        this.ball.setPosition(startX, Config.pitch.spawnY);
        this.ball.setVisible(true);
        this.ball.setScale(1);

        this.speed = speedRange.min + Math.random() * (speedRange.max - speedRange.min);
        this.targetX = Config.world.centerX + (Math.random() * 60 - 30);
        this.bounceY = Config.pitch.spawnY - (200 + Math.random() * 100);

        this.isDelivered = true;
        this.hasBounced = false;
        this.isResolved = false;

        const totalYDist = Config.pitch.creaseY - Config.pitch.spawnY;
        this.trajectory = {
            x: (this.targetX - startX) / Math.abs(totalYDist),
            y: -1
        };
    }

    update(time, delta) {
        if (!this.isDelivered || this.isResolved) return;

        const distance = (this.speed * delta) / 1000;
        this.ball.x += this.trajectory.x * distance;
        this.ball.y += this.trajectory.y * distance;

        if (this.ball.y <= this.bounceY && !this.hasBounced) {
            this.hasBounced = true;
        }

        let heightScale = 1;
        if (this.ball.y > this.bounceY) {
            heightScale = 1 + ((this.ball.y - this.bounceY) / (Config.pitch.spawnY - this.bounceY)) * 0.5;
        } else {
            const distFromBounce = this.bounceY - this.ball.y;
            heightScale = 1 + (distFromBounce / (this.bounceY - Config.pitch.creaseY)) * 0.2;
        }
        this.ball.setScale(heightScale);

        if (this.ball.y < Config.pitch.stumpsY - 20) {
            this.isResolved = true;
            this.scene.events.emit('ballPassed');
        }
    }

    reset() {
        this.isDelivered = false;
        this.ball.setVisible(false);
        this.ball.setPosition(Config.world.centerX, Config.pitch.spawnY);
    }

    getPostion() {
        return { x: this.ball.x, y: this.ball.y };
    }
}
