export const Config = {
    canvas: {
        width: 800,
        height: 600,
        backgroundColor: '#4CAF50'
    },
    world: {
        width: 2000,
        height: 2000,
        centerX: 1000,
        centerY: 1000
    },
    pitch: {
        width: 80,
        height: 400,
        color: '#e2c695',
        creaseY: 880,
        stumpsY: 850,
        spawnY: 1250,
        infieldRadius: 520,
        boundaryRadius: 950,
        // fieldCentreY: the visual and logical pivot point — must equal world.centerY
        // Both the boundary circle draw and the Distance check in GameScene use this.
        get fieldCentreY() { return Config.world.centerY; }
    },
    batsman: {
        width: 20,
        reach: 50,
    },
    fielder: {
        radius: 60,
        speed: 300,
        catchRadius: 18,
        groundHeight: 12,
        maxCatchHeight: 85,
        messageDuration: 3000,
        shortMessageDuration: 2500
    },
    ball: {
        radius: 6,
        color: 0xee2222,
        fastSpeedRange: { min: 380, max: 620 },
        spinSpeedRange: { min: 270, max: 430 },
        bounceFactor: 1,
        visualBounceScale: 2
    },
    timing: {
        perfect: 0.02,
        earlyLate: 0.1,
        veryEarlyLate: 0.25
    },
    shots: {
        defense: { power: 0.4, elevation: 0, risk: 0.01 },
        ground: { power: 1, elevation: 0.2, risk: 0.05 },
        lofted: { power: 1.6, elevation: 1, risk: 0.3 }
    },
    game: {
        maxOvers: 20,
        ballsPerOver: 6,
        powerplayOvers: 6
    },
    physics: {
        gravity: 630,
        ballRestitution: 0.45,
        bowlerReleaseHeight: 100,
        stumpsHeight: 42
    },
    squad: [
        { id: 1, name: 'Rohit Sharma' },
        { id: 2, name: 'Yashasvi Jaiswal' },
        { id: 3, name: 'Shubman Gill' },
        { id: 4, name: 'Virat Kohli' },
        { id: 5, name: 'Rishabh Pant' },
        { id: 6, name: 'KL Rahul' },
        { id: 7, name: 'Ravindra Jadeja' },
        { id: 8, name: 'Washington Sundar' },
        { id: 9, name: 'R. Ashwin' },
        { id: 10, name: 'Jasprit Bumrah' },
        { id: 11, name: 'Mohammed Siraj' }
    ],
    // AI-driven adaptive fielding: no presets needed.
    // FielderSystem.js manages positions dynamically via heat-map.
    fielding: {},

    difficulty: {
        current: 'easy',
        levels: {
            easy: {
                ballSpeedMult: 0.85,
                timingWindowMult: 1.3,
                fielderSpeedMult: 0.85,
                riskMult: 0.7
            },
            normal: {
                ballSpeedMult: 1.0,
                timingWindowMult: 1.0,
                fielderSpeedMult: 1.0,
                riskMult: 1.0
            },
            hard: {
                ballSpeedMult: 1.15,
                timingWindowMult: 0.8,
                fielderSpeedMult: 1.15,
                riskMult: 1.3
            }
        },
        get currentSettings() {
            return this.levels[this.current];
        }
    }
};
