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
        creaseY: 850,     // Top crease (Batsman)
        stumpsY: 820,     // Top stumps
        spawnY: 1200,     // Bottom crease (Bowler)
        infieldRadius: 400,
        boundaryRadius: 950
    },
    batsman: {
        width: 20,
        reach: 40,
    },
    fielder: {
        speed: 180,        // Pixels per second
        throwSpeed: 400,
        catchRadius: 18,
        groundHeight: 40   // Ball height (px) below which fielder can field/catch
    },
    ball: {
        radius: 6,
        color: 0xff0000,
        speedRange: { min: 400, max: 700 },
        bounceFactor: 0.8,
        visualBounceScale: 1.5
    },
    timing: {
        perfect: 0.1,
        earlyLate: 0.2,
        veryEarlyLate: 0.4
    },
    shots: {
        defense: { power: 0.4, elevation: 0, risk: 0.01 },   // Boosted from 0.1
        ground: { power: 1.8, elevation: 0.2, risk: 0.05 },   // Boosted from 0.6
        lofted: { power: 3, elevation: 1, risk: 0.3 }    // Boosted from 1.8
    },
    game: {
        maxOvers: 20,
        ballsPerOver: 6,
        powerplayOvers: 6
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
    fielding: {
        // All coords relative to world center (1000, 1000)
        // Batsman at Y=835, bowler end at Y=1200
        // Leg side = lower X, Off side = higher X
        // In front (toward bowler) = higher Y, Behind = lower Y
        presets: {
            // POWERPLAY (overs 0-2): Max 2 fielders outside 30-yard ring
            powerplay: [
                { id: 1, name: 'Wicket Keeper', x: 1000, y: 775, isDeep: false },
                { id: 2, name: '1st Slip', x: 1060, y: 770, isDeep: false },
                { id: 3, name: 'Point', x: 1280, y: 845, isDeep: false },
                { id: 4, name: 'Cover', x: 1200, y: 960, isDeep: false },
                { id: 5, name: 'Mid Off', x: 1120, y: 1100, isDeep: false },
                { id: 6, name: 'Mid On', x: 880, y: 1100, isDeep: false },
                { id: 7, name: 'Square Leg', x: 720, y: 845, isDeep: false },
                { id: 8, name: 'Fine Leg', x: 680, y: 450, isDeep: true },
                { id: 9, name: 'Third Man', x: 1320, y: 450, isDeep: true }
            ],
            // MIDDLE OVERS (overs 3-6): Mixed attacking/defensive
            middle: [
                { id: 1, name: 'Wicket Keeper', x: 1000, y: 775, isDeep: false },
                { id: 2, name: 'Point', x: 1350, y: 845, isDeep: false },
                { id: 3, name: 'Cover Point', x: 1280, y: 940, isDeep: false },
                { id: 4, name: 'Mid Off', x: 1120, y: 1080, isDeep: false },
                { id: 5, name: 'Mid On', x: 880, y: 1080, isDeep: false },
                { id: 6, name: 'Square Leg', x: 680, y: 845, isDeep: false },
                { id: 7, name: 'Long On', x: 820, y: 1780, isDeep: true },
                { id: 8, name: 'Long Off', x: 1180, y: 1780, isDeep: true },
                { id: 9, name: 'Fine Leg', x: 680, y: 400, isDeep: true }
            ],
            // DEATH OVERS (overs 7+): Defensive, boundary protection
            death: [
                { id: 1, name: 'Wicket Keeper', x: 1000, y: 775, isDeep: false },
                { id: 2, name: 'Mid Off', x: 1100, y: 1060, isDeep: false },
                { id: 3, name: 'Mid On', x: 900, y: 1060, isDeep: false },
                { id: 4, name: 'Long On', x: 820, y: 1800, isDeep: true },
                { id: 5, name: 'Long Off', x: 1180, y: 1800, isDeep: true },
                { id: 6, name: 'Deep Mid Wicket', x: 530, y: 1380, isDeep: true },
                { id: 7, name: 'Deep Point', x: 1680, y: 845, isDeep: true },
                { id: 8, name: 'Fine Leg', x: 650, y: 380, isDeep: true },
                { id: 9, name: 'Third Man', x: 1350, y: 380, isDeep: true }
            ]
        }
    }
};
