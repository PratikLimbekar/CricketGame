import Phaser from 'phaser';
import { Config } from '../config';

const FONT_FAMILY = Config.game.globalFont || 'Arial';

export default class CareerHubScene extends Phaser.Scene {
    constructor() {
        super('CareerHubScene');
    }

    init(data) {
        this.slotIndex = data.slotIndex;
        this.saveData = data.saveData;
    }

    create() {
        const cx = Config.canvas.width / 2;
        const cy = Config.canvas.height / 2;

        this.add.rectangle(0, 0, Config.canvas.width, Config.canvas.height, 0x1a1a1a).setOrigin(0, 0);

        const pColor = typeof this.saveData.country.color === 'number'
            ? `#${this.saveData.country.color.toString(16).padStart(6, '0')}`
            : this.saveData.country.color;

        this.add.text(cx, 50, `Career Hub: ${this.saveData.name}`, { fontFamily: FONT_FAMILY, fontSize: '38px', color: pColor, fontStyle: 'bold' }).setOrigin(0.5);

        const opponents = Config.countries.filter(c => c.name !== this.saveData.country.name);
        const seriesState = this.saveData.career.seriesState;

        if (seriesState.opponentIndex >= opponents.length) {
            seriesState.opponentIndex = opponents.length - 1;
        }

        const currentOpponent = opponents[seriesState.opponentIndex];

        // --- LEFT PANEL (User Stats) ---
        const leftBg = this.add.rectangle(cx - 240, cy + 30, 420, 540, 0x222222);
        leftBg.setStrokeStyle(2, 0x444444);

        // Tabs
        this.tabOverall = this.add.text(cx - 350, cy - 200, 'Overall', { fontFamily: FONT_FAMILY, fontSize: '20px', color: '#ffd700', fontStyle: 'bold' }).setInteractive({ useHandCursor: true });
        this.tabSeries = this.add.text(cx - 210, cy - 200, 'Series', { fontFamily: FONT_FAMILY, fontSize: '20px', color: '#666', fontStyle: 'bold' }).setInteractive({ useHandCursor: true });

        const line = this.add.rectangle(cx - 240, cy - 165, 380, 2, 0x444444);

        // Groups
        this.overallGroup = this.add.group();
        this.seriesGroup = this.add.group();

        this.buildOverallStats(cx, cy);
        this.buildSeriesStats(cx, cy);

        this.seriesGroup.setVisible(false);

        this.tabOverall.on('pointerdown', () => {
            this.tabOverall.setColor('#ffd700');
            this.tabSeries.setColor('#666');
            this.overallGroup.setVisible(true);
            this.seriesGroup.setVisible(false);
        });

        this.tabSeries.on('pointerdown', () => {
            this.tabSeries.setColor('#ffd700');
            this.tabOverall.setColor('#666');
            this.seriesGroup.setVisible(true);
            this.overallGroup.setVisible(false);
        });

        // Attributes block (stays always visible)
        this.add.text(cx - 240, cy + 120, 'Core Attributes', { fontFamily: FONT_FAMILY, fontSize: '22px', color: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
        const attrText = [
            `Hitting: ${this.saveData.stats.hitting}`,
            `Power: ${this.saveData.stats.power}`,
            `Defense: ${this.saveData.stats.defense}`,
            `Running: ${this.saveData.stats.running}`
        ];
        attrText.forEach((at, i) => {
            this.add.text(cx - 410, cy + 160 + i * 30, at, { fontFamily: FONT_FAMILY, fontSize: '20px', color: '#ffcc00' });
        });

        // --- RIGHT PANEL (Series Schedule) ---
        const rightBg = this.add.rectangle(cx + 240, cy + 30, 420, 540, 0x222222);
        rightBg.setStrokeStyle(2, 0x444444);

        this.add.text(cx + 240, cy - 200, 'Current Series', { fontFamily: FONT_FAMILY, fontSize: '28px', color: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
        this.add.text(cx + 240, cy - 140, `${this.saveData.country.name} vs ${currentOpponent.name}`, { fontFamily: FONT_FAMILY, fontSize: '24px', color: pColor, fontStyle: 'bold' }).setOrigin(0.5);

        const matchesLeft = 5 - seriesState.matchesInSeries;
        this.add.text(cx + 240, cy - 80, `Match ${seriesState.matchesInSeries + 1} of 5`, { fontFamily: FONT_FAMILY, fontSize: '22px', color: '#aaa' }).setOrigin(0.5);

        this.add.text(cx + 240, cy - 30, `Won: ${seriesState.won} | Lost: ${seriesState.lost}\nTied/NR: ${seriesState.matchesInSeries - seriesState.won - seriesState.lost}`, { fontFamily: FONT_FAMILY, fontSize: '20px', color: '#fff', align: 'center', lineSpacing: 10 }).setOrigin(0.5);

        const startBtn = this.add.rectangle(cx + 240, cy + 140, 280, 70, 0x4CAF50).setInteractive({ useHandCursor: true });
        this.add.text(cx + 240, cy + 140, 'Start Match', { fontFamily: FONT_FAMILY, fontSize: '26px', color: '#fff', fontStyle: 'bold' }).setOrigin(0.5);

        startBtn.on('pointerover', () => startBtn.setFillStyle(0x45a049));
        startBtn.on('pointerout', () => startBtn.setFillStyle(0x4CAF50));
        startBtn.on('pointerdown', () => {
            this.showLineupSelection(cx, cy, currentOpponent);
        });

        const backBtn = this.add.text(50, 40, '← Main Menu', { fontFamily: FONT_FAMILY, fontSize: '24px', color: '#fff' }).setInteractive({ useHandCursor: true });
        backBtn.on('pointerdown', () => this.scene.start('StartScene'));
    }

    buildOverallStats(cx, cy) {
        const pStats = this.saveData.career.stats;
        let avg = pStats.runs;
        const totalOuts = pStats.outs || 0;
        if (totalOuts > 0) avg = pStats.runs / totalOuts;
        let sr = pStats.balls > 0 ? ((pStats.runs / pStats.balls) * 100).toFixed(1) : '0.0';

        const statsText = [
            `Matches Played: ${this.saveData.career.matchesPlayed || 0}`,
            `Innings: ${pStats.innings || 0}   Not Outs: ${(pStats.innings || 0) - totalOuts}`,
            `Total Runs: ${pStats.runs}`,
            `Average: ${avg.toFixed(2)}    SR: ${sr}`,
            `High Score: ${pStats.hs || 0}`,
            `50s: ${pStats.fifties}    100s: ${pStats.hundreds}`,
            `Fours: ${pStats.fours || 0}    Sixes: ${pStats.sixes}`
        ];

        statsText.forEach((st, i) => {
            const t = this.add.text(cx - 410, cy - 140 + i * 36, st, { fontFamily: FONT_FAMILY, fontSize: '20px', color: '#ccc' });
            this.overallGroup.add(t);
        });
    }

    buildSeriesStats(cx, cy) {
        // Fallbacks if seriesStats isn't tracking correctly yet
        const subStats = this.saveData.career.seriesState.stats || { runs: 0, balls: 0, fifties: 0, hundreds: 0, innings: 0, outs: 0 };

        let subAvg = subStats.runs;
        if (subStats.outs > 0) subAvg = subStats.runs / subStats.outs;
        let subSr = subStats.balls > 0 ? ((subStats.runs / subStats.balls) * 100).toFixed(1) : '0.0';

        const textLines = [
            `Current Series vs Opponent`,
            `--------------------------`,
            `Matches Played: ${this.saveData.career.seriesState.matchesInSeries || 0}`,
            `Series Runs: ${subStats.runs || 0}`,
            `Average: ${subAvg.toFixed(2)}    SR: ${subSr}`,
            `50s: ${subStats.fifties || 0}    100s: ${subStats.hundreds || 0}`
        ];

        textLines.forEach((st, i) => {
            const t = this.add.text(cx - 410, cy - 140 + i * 36, st, { fontFamily: FONT_FAMILY, fontSize: '20px', color: '#ccc' });
            this.seriesGroup.add(t);
        });
    }

    showLineupSelection(cx, cy, currentOpponent) {
        const popupGroup = this.add.group();

        const overlay = this.add.rectangle(0, 0, Config.canvas.width, Config.canvas.height, 0x000000, 0.85).setOrigin(0, 0).setInteractive();
        popupGroup.add(overlay);

        const title = this.add.text(cx, 100, 'Select Your Batting Position', { fontFamily: FONT_FAMILY, fontSize: '30px', color: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
        popupGroup.add(title);

        const listBg = this.add.rectangle(cx, cy + 20, 500, 520, 0x222222);
        listBg.setStrokeStyle(2, 0x555555);
        popupGroup.add(listBg);

        Config.squad.forEach((player, i) => {
            const y = (cy - 200) + i * 40;
            const btn = this.add.rectangle(cx, y, 460, 36, 0x333333).setInteractive({ useHandCursor: true });

            popupGroup.add(btn);

            btn.on('pointerover', () => btn.setFillStyle(0x555555));
            btn.on('pointerout', () => btn.setFillStyle(0x333333));
            btn.on('pointerdown', (ptr) => {
                ptr.event.stopPropagation();
                this.scene.start('GameScene', {
                    mode: 'career',
                    slotIndex: this.slotIndex,
                    saveData: this.saveData,
                    opponent: currentOpponent,
                    userIndex: i
                });
            });

            const indexText = this.add.text(cx - 200, y, `${i + 1}.`, { fontFamily: FONT_FAMILY, fontSize: '20px', color: '#aaa' }).setOrigin(0, 0.5);
            const nameText = this.add.text(cx - 150, y, player.name, { fontFamily: FONT_FAMILY, fontSize: '20px', color: '#fff' }).setOrigin(0, 0.5);
            const selectText = this.add.text(cx + 200, y, 'Select', { fontFamily: FONT_FAMILY, fontSize: '16px', color: '#4CAF50', fontStyle: 'bold' }).setOrigin(1, 0.5);
            popupGroup.addMultiple([indexText, nameText, selectText]);
        });

        const cancelBtn = this.add.text(cx, cy + 310, 'Cancel', { fontFamily: FONT_FAMILY, fontSize: '22px', color: '#ff5555', fontStyle: 'bold' }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        popupGroup.add(cancelBtn);

        cancelBtn.on('pointerdown', (ptr) => {
            ptr.event.stopPropagation();
            popupGroup.clear(true, true);
        });
    }
}
