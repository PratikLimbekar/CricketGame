import { Config } from '../config';

export class ScoreSystem {
    constructor(gameMode = 'quick', userIndex = -1, saveData = null) {
        this.score = 0;
        this.wickets = 0;
        this.overs = 0;
        this.ballsInOver = 0;

        let currentSquad = [...Config.squad];
        if (gameMode === 'career' && userIndex >= 0 && saveData) {
            currentSquad[userIndex] = {
                id: 'USER',
                name: saveData.name,
                isUser: true,
                stats: saveData.stats // { hitting, power, defense, running }
            };
        }

        // Track all batsmen for the full scorecard
        this.battingCard = currentSquad.map(player => ({
            ...player,
            score: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            stamina: 100,
            out: false,
            dismissal: '',
            isDNB: true, // Did Not Bat
            shots: [], // For Wagon Wheel: { angle: rad, runs: int }
            lastMilestone: 0
        }));

        this.strikerIndex = 0;
        this.nonStrikerIndex = 1;

        this.battingCard[0].isDNB = false;
        this.battingCard[1].isDNB = false;

        this.history = [];
        this.overHistory = [];
        this.overJustCompleted = false;

        this.targetScore = Math.floor(Config.game.maxOvers * (8 + Math.random() * 4));
        this.shotHistory = [];
    }

    get striker() { return this.battingCard[this.strikerIndex]; }
    get nonStriker() { return this.battingCard[this.nonStrikerIndex]; }

    recordBall(runs, isWicket = false, shotDirection = null, shotAngle = null) {
        const batsman = this.striker;
        batsman.balls += 1;

        // Increase non-striker stamina
        this.nonStriker.stamina = Math.min(100, this.nonStriker.stamina + 15);
        this.overJustCompleted = false;

        if (shotDirection) {
            this.shotHistory.push(shotDirection);
            if (this.shotHistory.length > 4) this.shotHistory.shift();
        }

        if (isWicket) {
            this.wickets += 1;
            batsman.out = true;
            batsman.dismissal = 'Out'; // Can be refined later (Caught, Bowled)
            this.history.push('W');

            // Bring in next batsman
            const nextIdx = Math.max(this.strikerIndex, this.nonStrikerIndex) + 1;
            if (this.wickets < 10 && nextIdx < this.battingCard.length) {
                this.strikerIndex = nextIdx;
                this.striker.isDNB = false;
            }
        } else {
            this.score += runs;
            batsman.score += runs;
            if (runs === 4) batsman.fours += 1;
            if (runs === 6) batsman.sixes += 1;
            this.history.push(runs);

            // Record shot for Wagon Wheel
            if (shotAngle !== null && runs > 0) {
                batsman.shots.push({ angle: shotAngle, runs: runs });
            }

            // Milestone Check
            if (batsman.score >= batsman.lastMilestone + 50) {
                batsman.lastMilestone = Math.floor(batsman.score / 50) * 50;

                if (batsman.isUser) {
                    const statsKeys = ['hitting', 'power', 'defense', 'running'];
                    const randomStat = statsKeys[Math.floor(Math.random() * statsKeys.length)];
                    const bonus = Math.random() > 0.5 ? 5 : 10;
                    batsman.stats[randomStat] = Math.min(100, batsman.stats[randomStat] + bonus);
                    batsman.latestBonus = { stat: randomStat, amount: bonus };
                }

                this.lastMilestoneBatsman = batsman;
            }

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
        const temp = this.strikerIndex;
        this.strikerIndex = this.nonStrikerIndex;
        this.nonStrikerIndex = temp;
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
