export class InputSystem {
    constructor(scene) {
        this.scene = scene;
        this.keys = null;
    }

    create() {
        this.keys = this.scene.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,Z,X,C');

        // Use explicit keyup/keydown events on the key objects to fix Z-button issue
        this.keys.Z.on('down', () => this.triggerShot('defense'));
        this.keys.X.on('down', () => this.triggerShot('ground'));
        this.keys.C.on('down', () => this.triggerShot('lofted'));
    }

    triggerShot(type) {
        if (this.scene.gameState !== 'BOWLING' || this.scene.isSimulatingPartner) return;

        let dirX = 0;
        let dirY = 0;

        if (this.keys.LEFT.isDown) dirX = -1;
        else if (this.keys.RIGHT.isDown) dirX = 1;

        if (this.keys.UP.isDown) dirY = -1;
        else if (this.keys.DOWN.isDown) dirY = 1;

        // Default to STRAIGHT (Up) if no direction is held
        if (dirX === 0 && dirY === 0) {
            dirY = -1;
        }

        this.scene.events.emit('shotAttempt', { type, direction: { x: dirX, y: dirY } });
    }

    update() { }
}
