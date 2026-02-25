export const Config = {
    canvas: {
        width: 800,
        height: 600,
        backgroundColor: '#4CAF50' // Lighter grass green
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
        color: '#e2c695', // Pitch color
        creaseY: 850,     // Top crease (Batsman)
        stumpsY: 820,     // Top stumps
        spawnY: 1200,     // Bottom crease (Bowler)
        infieldRadius: 400,
        boundaryRadius: 950
    },
    batsman: {
        width: 20,
        reach: 40,        // Max distance from center of batsman to hit the ball
    },
    fielder: {
        speed: 150,       // Pixels per second
        throwSpeed: 400,
        catchRadius: 15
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
        defense: { power: 0.1, elevation: 0, risk: 0.01 },
        ground: { power: 0.6, elevation: 0, risk: 0.05 },
        lofted: { power: 1.8, elevation: 1, risk: 0.3 }
    },
    game: {
        maxOvers: 10,
        ballsPerOver: 6,
        powerplayOvers: 3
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
        presets: {
            // Updated relative to world center (1000, 1000)
            powerplay: [
                { id: 1, name: 'Mid On', x: 900, y: 1000 },
                { id: 2, name: 'Mid Off', x: 1100, y: 1000 },
                { id: 3, name: 'Point', x: 1250, y: 850 },
                { id: 4, name: 'Cover', x: 1200, y: 950 },
                { id: 5, name: 'Square Leg', x: 750, y: 850 },
                { id: 6, name: 'Fine Leg', x: 700, y: 600, isDeep: true },
                { id: 7, name: 'Third Man', x: 1300, y: 600, isDeep: true },
                { id: 8, name: 'Wicket Keeper', x: 1000, y: 780 },
                { id: 9, name: 'Bowler', x: 1000, y: 1250 }
            ],
            standard: [
                { id: 1, name: 'Mid On', x: 950, y: 1000 },
                { id: 2, name: 'Mid Off', x: 1050, y: 1000 },
                { id: 3, name: 'Deep Mid Wicket', x: 400, y: 1300, isDeep: true },
                { id: 4, name: 'Deep Point', x: 1600, y: 1000, isDeep: true },
                { id: 5, name: 'Long On', x: 800, y: 1500, isDeep: true },
                { id: 6, name: 'Long Off', x: 1200, y: 1500, isDeep: true },
                { id: 7, name: 'Square Leg', x: 750, y: 850 },
                { id: 8, name: 'Wicket Keeper', x: 1000, y: 780 },
                { id: 9, name: 'Bowler', x: 1000, y: 1250 }
            ]
        }
    }
};
