import Phaser from 'phaser';
import { Config } from '../config';
import { StorageSystem } from '../systems/StorageSystem';

export default class PlayerCreationScene extends Phaser.Scene {
    constructor() {
        super('PlayerCreationScene');
        this.styles = Object.keys(Config.battingStyles);
        this.countries = Config.countries;
    }

    init(data) {
        this.slotIndex = data.slotIndex;
        this.playerName = 'Player';
        this.jerseyNumber = '99';
        this.styleIndex = 0;
        this.countryIndex = 0;
    }

    create() {
        const cx = Config.canvas.width / 2;
        const cy = Config.canvas.height / 2;

        this.add.rectangle(0, 0, Config.canvas.width, Config.canvas.height, 0x111111).setOrigin(0, 0);
        this.add.text(cx, 50, 'Create Your Player', { fontFamily: Config.game.globalFont || 'Arial', fontSize: '38px', color: '#fff', fontStyle: 'bold' }).setOrigin(0.5);

        // --- LEFT PANEL (Avatar & Stats) ---
        const leftBg = this.add.rectangle(cx - 240, cy + 30, 420, 540, 0x222222);
        leftBg.setStrokeStyle(2, 0x444444);

        // Sprite
        this.avatarContainer = this.add.container(cx - 240, cy - 120);
        this.drawAvatar();

        this.statsTexts = {};
        const statNames = ['Hitting', 'Power', 'Defense', 'Running'];
        statNames.forEach((stat, i) => {
            const y = cy + 60 + i * 40;
            this.add.text(cx - 400, y, stat, { fontFamily: Config.game.globalFont || 'Arial', fontSize: '22px', color: '#aaa' }).setOrigin(0, 0.5);
            this.statsTexts[stat.toLowerCase()] = this.add.text(cx - 80, y, '0', { fontFamily: Config.game.globalFont || 'Arial', fontSize: '24px', color: '#fff', fontStyle: 'bold' }).setOrigin(1, 0.5);
        });

        // --- RIGHT PANEL (Options) ---
        const rightBg = this.add.rectangle(cx + 240, cy + 30, 440, 540, 0x222222);
        rightBg.setStrokeStyle(2, 0x444444);

        const createOption = (y, label, getValue, onClick) => {
            this.add.text(cx + 60, y, label, { fontFamily: Config.game.globalFont || 'Arial', fontSize: '20px', color: '#aaa' }).setOrigin(0, 0.5);
            const valueText = this.add.text(cx + 420, y, getValue(), { fontFamily: Config.game.globalFont || 'Arial', fontSize: '22px', color: '#fff', fontStyle: 'bold' }).setOrigin(1, 0.5);
            const btnBg = this.add.rectangle(cx + 240, y, 400, 45, 0xffffff, 0).setInteractive({ useHandCursor: true });

            btnBg.on('pointerdown', () => {
                onClick();
                valueText.setText(getValue());
                this.updatePreview();
            });
            btnBg.on('pointerover', () => btnBg.setFillStyle(0xffffff, 0.1));
            btnBg.on('pointerout', () => btnBg.setFillStyle(0xffffff, 0));
            return valueText;
        };

        createOption(cy - 160, 'Name', () => this.playerName, () => {
            const name = prompt('Enter Player Name:', this.playerName);
            if (name) this.playerName = name.substring(0, 15);
        });

        createOption(cy - 90, 'Jersey Number', () => this.jerseyNumber, () => {
            const num = prompt('Enter Jersey Number:', this.jerseyNumber);
            if (num && !isNaN(num)) this.jerseyNumber = num.substring(0, 3);
        });

        createOption(cy - 20, 'Batting Style', () => this.styles[this.styleIndex], () => {
            this.styleIndex = (this.styleIndex + 1) % this.styles.length;
        });

        createOption(cy + 50, 'Country', () => this.countries[this.countryIndex].name, () => {
            this.countryIndex = (this.countryIndex + 1) % this.countries.length;
        });

        // Save Button
        const saveBtn = this.add.rectangle(cx + 240, cy + 180, 280, 60, 0x4CAF50).setInteractive({ useHandCursor: true });
        this.add.text(cx + 240, cy + 180, 'Save & Continue', { fontFamily: Config.game.globalFont || 'Arial', fontSize: '22px', color: '#fff', fontStyle: 'bold' }).setOrigin(0.5);

        saveBtn.on('pointerdown', () => this.savePlayer());
        saveBtn.on('pointerover', () => saveBtn.setFillStyle(0x45a049));
        saveBtn.on('pointerout', () => saveBtn.setFillStyle(0x4CAF50));

        const backBtn = this.add.text(50, 40, '← Back', { fontFamily: Config.game.globalFont || 'Arial', fontSize: '24px', color: '#fff' }).setInteractive({ useHandCursor: true });
        backBtn.on('pointerdown', () => this.scene.start('CareerSaveScene'));

        this.updatePreview();
    }

    drawAvatar() {
        this.avatarContainer.removeAll(true);
        const color = typeof this.countries[this.countryIndex].color === 'number'
            ? this.countries[this.countryIndex].color
            : parseInt(this.countries[this.countryIndex].color.replace('#', '0x'));

        const body = this.add.rectangle(0, 0, 48, 64, color, 1).setStrokeStyle(2, 0xffffff);
        const head = this.add.circle(0, -44, 20, 0xffcc99).setStrokeStyle(2, 0x000000);
        const padL = this.add.rectangle(-16, 32, 16, 40, 0xffffff).setStrokeStyle(2, 0xcccccc);
        const padR = this.add.rectangle(16, 32, 16, 40, 0xffffff).setStrokeStyle(2, 0xcccccc);
        const bat = this.add.rectangle(25, 20, 10, 60, 0x8b4513).setOrigin(0.5, 0).setAngle(20);

        this.avatarContainer.add([padL, padR, body, head, bat]);
    }

    updatePreview() {
        this.drawAvatar();

        const styleName = this.styles[this.styleIndex];
        const stats = Config.battingStyles[styleName];

        this.statsTexts.hitting.setText(stats.hitting);
        this.statsTexts.power.setText(stats.power);
        this.statsTexts.defense.setText(stats.defense);
        this.statsTexts.running.setText(stats.running);
    }

    savePlayer() {
        if (!this.playerName.trim()) return alert("Please enter a name");

        const styleName = this.styles[this.styleIndex];
        const baseStats = Config.battingStyles[styleName];

        const playerData = {
            name: this.playerName,
            jersey: this.jerseyNumber,
            style: styleName,
            country: this.countries[this.countryIndex],
            stats: { ...baseStats },
            career: {
                matchesPlayed: 0,
                seriesState: {
                    opponentIndex: 0,
                    matchesInSeries: 0,
                    won: 0,
                    lost: 0
                },
                stats: {
                    runs: 0,
                    balls: 0,
                    fifties: 0,
                    hundreds: 0,
                    sixes: 0,
                    hs: 0,
                    innings: 0,
                    outs: 0
                }
            }
        };

        StorageSystem.saveCareer(this.slotIndex, playerData);
        this.scene.start('CareerHubScene', { slotIndex: this.slotIndex, saveData: playerData });
    }
}
