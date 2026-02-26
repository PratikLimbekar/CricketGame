import { Config } from '../config';

export class ScoreSystem {
    constructor() {
        this.score = 0;
        this.wickets = 0;
        this.overs = 0;
        this.ballsInOver = 0;

        this.squadIndex = 2;
        this.striker = { ...Config.squad[0], score: 0, balls: 0, fours: 0, sixes: 0, stamina: 100 };
        this.nonStriker = { ...Config.squad[1], score: 0, balls: 0, fours: 0, sixes: 0, stamina: 100 };

        this.history = [];
        this.overHistory = [];
        this.overJustCompleted = false;

        this.targetScore = Math.floor(Config.game.maxOvers * (8 + Math.random() * 4));

        // Track last few shots for AI fielding (Off-side vs Leg-side)
        // Values: 'OFF' or 'LEG'
        this.shotHistory = [];
    }

    recordBall(runs, isWicket = false, shotDirection = null) {
        this.striker.balls += 1;

        // Increase non-striker stamina by 5 points for each ball the striker plays
        this.nonStriker.stamina = Math.min(100, this.nonStriker.stamina + 15);

        this.overJustCompleted = false;

        if (shotDirection) {
            this.shotHistory.push(shotDirection);
            if (this.shotHistory.length > 4) this.shotHistory.shift(); // Keep last 4 shots
        }

        if (isWicket) {
            this.wickets += 1;
            this.history.push('W');
            if (this.wickets < 10 && this.squadIndex < Config.squad.length) {
                this.striker = { ...Config.squad[this.squadIndex], score: 0, balls: 0, fours: 0, sixes: 0, stamina: 100 };
                this.squadIndex++;
            }
        } else {
            this.score += runs;
            this.striker.score += runs;
            if (runs === 4) this.striker.fours += 1;
            if (runs === 6) this.striker.sixes += 1;
            this.history.push(runs);

            if (runs % 2 !== 0) {
                this.rotateStrike();
            }
        }

        this.ballsInOver += 1;
        if (this.ballsInOver >= Config.game.ballsPerOver) {
            this.ballsInOver = 0;
            this.overs += 1;
            this.overHistory.push([...this.history]);
            this.history = [];
            this.rotateStrike();
            this.overJustCompleted = true;
        }
    }

    rotateStrike() {
        const temp = this.striker;
        this.striker = this.nonStriker;
        this.nonStriker = temp;
    }

    isGameOver() {
        return this.wickets >= 10 || this.overs >= Config.game.maxOvers || this.score >= this.targetScore;
    }

    isGameWon() {
        return this.score >= this.targetScore;
    }

    getInningsStats() {
        return `Overs: ${this.overs}.${this.ballsInOver} | Total: ${this.score}/${this.wickets}`;
    }

    getBatsmanStats(b) {
        if (!b) return '';
        return `${b.name}: ${b.score} (${b.balls})`;
    }
}
