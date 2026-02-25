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
        creaseY: 880,     // Pushed down slightly for more batsman space
        stumpsY: 850,
        spawnY: 1250,     // Pushed back bowler end
        infieldRadius: 520, // Increased from 400 (matches 30 yards better in scale)
        boundaryRadius: 950
    },
    batsman: {
        width: 20,
        reach: 45,        // Slightly increased reach
    },
    fielder: {
        radius: 40,
        speed: 165,
        catchRadius: 28,      // Reduced for more realistic reach
        groundHeight: 12,
        maxCatchHeight: 85,   // Lower reach makes it easier to clear fielders with lofted shots
        messageDuration: 3500,
        shortMessageDuration: 1800
    },
    ball: {
        radius: 6,
        color: 0xee2222,
        fastSpeedRange: { min: 380, max: 620 }, // Reduced (was 400-700)
        spinSpeedRange: { min: 320, max: 480 }, // Adjusted (was base * 0.7)
        bounceFactor: 0.8,
        visualBounceScale: 1.5
    },
    timing: {
        perfect: 0.1,
        earlyLate: 0.22,
        veryEarlyLate: 0.45
    },
    shots: {
        defense: { power: 0.4, elevation: 0, risk: 0.01 },
        ground: { power: 1.9, elevation: 0.2, risk: 0.05 },
        lofted: { power: 3.2, elevation: 1, risk: 0.3 }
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
        presets: {
            // --- POWERPLAY (6 fielders must be inside) ---
            powerplay_attacking: [
                { name: 'Wicket Keeper', x: 1000, y: 760, isDeep: false },
                { name: '1st Slip', x: 1060, y: 765, isDeep: false },
                { name: '2nd Slip', x: 1100, y: 775, isDeep: false },
                { name: 'Gully', x: 1180, y: 820, isDeep: false },
                { name: 'Point', x: 1380, y: 880, isDeep: false },
                { name: 'Cover', x: 1250, y: 1050, isDeep: false },
                { name: 'Mid Off', x: 1120, y: 1200, isDeep: false },
                { name: 'Mid On', x: 880, y: 1200, isDeep: false },
                { name: 'Fine Leg', x: 650, y: 350, isDeep: true }
            ],
            powerplay_off_trap: [
                { name: 'Wicket Keeper', x: 1000, y: 760, isDeep: false },
                { name: 'Point', x: 1400, y: 880, isDeep: false },
                { name: 'Cover Point', x: 1350, y: 980, isDeep: false },
                { name: 'Extra Cover', x: 1250, y: 1080, isDeep: false },
                { name: 'Mid Off', x: 1150, y: 1180, isDeep: false },
                { name: 'Mid On', x: 850, y: 1150, isDeep: false },
                { name: 'Square Leg', x: 650, y: 900, isDeep: false },
                { name: 'Third Man', x: 1450, y: 350, isDeep: true },
                { name: 'Fine Leg', x: 650, y: 350, isDeep: true }
            ],
            powerplay_leg_trap: [
                { name: 'Wicket Keeper', x: 1000, y: 760, isDeep: false },
                { name: 'Short Leg', x: 920, y: 820, isDeep: false },
                { name: 'Square Leg', x: 650, y: 880, isDeep: false },
                { name: 'Mid Wicket', x: 750, y: 1050, isDeep: false },
                { name: 'Mid On', x: 880, y: 1200, isDeep: false },
                { name: 'Mid Off', x: 1120, y: 1200, isDeep: false },
                { name: 'Point', x: 1380, y: 880, isDeep: false },
                { name: 'Deep Square Leg', x: 250, y: 880, isDeep: true },
                { name: 'Fine Leg', x: 650, y: 350, isDeep: true }
            ],
            powerplay_balanced: [
                { name: 'Wicket Keeper', x: 1000, y: 760, isDeep: false },
                { name: 'Point', x: 1400, y: 880, isDeep: false },
                { name: 'Cover', x: 1300, y: 1050, isDeep: false },
                { name: 'Mid Off', x: 1150, y: 1180, isDeep: false },
                { name: 'Mid On', x: 850, y: 1180, isDeep: false },
                { name: 'Square Leg', x: 600, y: 880, isDeep: false },
                { name: 'Fine Leg', x: 650, y: 350, isDeep: true },
                { name: 'Deep Mid Wicket', x: 400, y: 1400, isDeep: true },
                { name: 'Mid Wicket', x: 720, y: 1000, isDeep: false }
            ],
            powerplay_ring: [
                { name: 'Wicket Keeper', x: 1000, y: 760, isDeep: false },
                { name: 'Point', x: 1450, y: 880, isDeep: false },
                { name: 'Cover', x: 1350, y: 1050, isDeep: false },
                { name: 'Extra Cover', x: 1200, y: 1150, isDeep: false },
                { name: 'Mid Off', x: 1100, y: 1200, isDeep: false },
                { name: 'Mid On', x: 900, y: 1200, isDeep: false },
                { name: 'Mid Wicket', x: 700, y: 1150, isDeep: false },
                { name: 'Square Leg', x: 550, y: 880, isDeep: false },
                { name: 'Third Man', x: 1450, y: 400, isDeep: true }
            ],

            // --- MIDDLE OVERS (4 fielders outside) ---
            middle_standard: [
                { name: 'Wicket Keeper', x: 1000, y: 760, isDeep: false },
                { name: 'Point', x: 1450, y: 880, isDeep: false },
                { name: 'Cover', x: 1300, y: 1050, isDeep: false },
                { name: 'Mid Off', x: 1150, y: 1150, isDeep: false },
                { name: 'Mid On', x: 850, y: 1150, isDeep: false },
                { name: 'Long On', x: 900, y: 1850, isDeep: true },
                { name: 'Long Off', x: 1100, y: 1850, isDeep: true },
                { name: 'Deep Mid Wicket', x: 350, y: 1400, isDeep: true },
                { name: 'Third Man', x: 1400, y: 400, isDeep: true }
            ],
            middle_off_heavy: [
                { name: 'Wicket Keeper', x: 1000, y: 760, isDeep: false },
                { name: 'Point', x: 1400, y: 880, isDeep: false },
                { name: 'Cover', x: 1300, y: 1050, isDeep: false },
                { name: 'Mid Off', x: 1150, y: 1150, isDeep: false },
                { name: 'Long Off', x: 1200, y: 1850, isDeep: true },
                { name: 'Deep Point', x: 1800, y: 880, isDeep: true },
                { name: 'Deep Cover', x: 1650, y: 1300, isDeep: true },
                { name: 'Third Man', x: 1350, y: 350, isDeep: true },
                { name: 'Mid On', x: 880, y: 1150, isDeep: false }
            ],
            middle_leg_heavy: [
                { name: 'Wicket Keeper', x: 1000, y: 760, isDeep: false },
                { name: 'Square Leg', x: 600, y: 880, isDeep: false },
                { name: 'Mid Wicket', x: 750, y: 1050, isDeep: false },
                { name: 'Mid On', x: 850, y: 1150, isDeep: false },
                { name: 'Long On', x: 800, y: 1850, isDeep: true },
                { name: 'Deep Mid Wicket', x: 350, y: 1500, isDeep: true },
                { name: 'Deep Square Leg', x: 250, y: 900, isDeep: true },
                { name: 'Fine Leg', x: 700, y: 350, isDeep: true },
                { name: 'Mid Off', x: 1120, y: 1150, isDeep: false }
            ],
            middle_attacking_spin: [
                { name: 'Wicket Keeper', x: 1000, y: 760, isDeep: false },
                { name: 'Slip', x: 1070, y: 770, isDeep: false },
                { name: 'Silly Mid Off', x: 1080, y: 950, isDeep: false },
                { name: 'Silly Mid On', x: 920, y: 950, isDeep: false },
                { name: 'Point', x: 1400, y: 880, isDeep: false },
                { name: 'Long On', x: 900, y: 1850, isDeep: true },
                { name: 'Long Off', x: 1100, y: 1850, isDeep: true },
                { name: 'Deep Mid Wicket', x: 350, y: 1400, isDeep: true },
                { name: 'Deep Square Leg', x: 300, y: 800, isDeep: true }
            ],
            middle_defensive: [
                { name: 'Wicket Keeper', x: 1000, y: 760, isDeep: false },
                { name: 'Mid Off', x: 1150, y: 1150, isDeep: false },
                { name: 'Mid On', x: 850, y: 1150, isDeep: false },
                { name: 'Deep Point', x: 1750, y: 880, isDeep: true },
                { name: 'Deep Square Leg', x: 250, y: 880, isDeep: true },
                { name: 'Long On', x: 900, y: 1850, isDeep: true },
                { name: 'Long Off', x: 1100, y: 1850, isDeep: true },
                { name: 'Third Man', x: 1400, y: 400, isDeep: true },
                { name: 'Fine Leg', x: 600, y: 400, isDeep: true }
            ],

            // --- DEATH OVERS (5 fielders outside) ---
            death_standard: [
                { name: 'Wicket Keeper', x: 1000, y: 760, isDeep: false },
                { name: 'Mid Off', x: 1100, y: 1060, isDeep: false },
                { name: 'Mid On', x: 900, y: 1060, isDeep: false },
                { name: 'Long On', x: 850, y: 1850, isDeep: true },
                { name: 'Long Off', x: 1150, y: 1850, isDeep: true },
                { name: 'Deep Mid Wicket', x: 400, y: 1550, isDeep: true },
                { name: 'Deep Point', x: 1700, y: 950, isDeep: true },
                { name: 'Third Man', x: 1400, y: 350, isDeep: true },
                { name: 'Deep Square Leg', x: 300, y: 950, isDeep: true }
            ],
            death_off_trap: [
                { name: 'Wicket Keeper', x: 1000, y: 760, isDeep: false },
                { name: 'Extra Cover', x: 1250, y: 1150, isDeep: false },
                { name: 'Mid Off', x: 1100, y: 1180, isDeep: false },
                { name: 'Long Off', x: 1150, y: 1880, isDeep: true },
                { name: 'Deep Cover', x: 1750, y: 1250, isDeep: true },
                { name: 'Deep Point', x: 1850, y: 880, isDeep: true },
                { name: 'Deep Extra Cover', x: 1600, y: 1500, isDeep: true },
                { name: 'Third Man', x: 1400, y: 380, isDeep: true },
                { name: 'Mid On', x: 880, y: 1120, isDeep: false }
            ],
            death_leg_trap: [
                { name: 'Wicket Keeper', x: 1000, y: 760, isDeep: false },
                { name: 'Mid Wicket', x: 700, y: 1100, isDeep: false },
                { name: 'Mid On', x: 880, y: 1150, isDeep: false },
                { name: 'Long On', x: 850, y: 1880, isDeep: true },
                { name: 'Deep Mid Wicket', x: 400, y: 1600, isDeep: true },
                { name: 'Deep Square Leg', x: 250, y: 950, isDeep: true },
                { name: 'Deep Backward Square', x: 350, y: 700, isDeep: true },
                { name: 'Fine Leg', x: 700, y: 380, isDeep: true },
                { name: 'Mid Off', x: 1120, y: 1120, isDeep: false }
            ],
            death_wide_yorker: [
                { name: 'Wicket Keeper', x: 1000, y: 750, isDeep: false },
                { name: 'Point', x: 1450, y: 880, isDeep: false },
                { name: 'Cover', x: 1350, y: 1100, isDeep: false },
                { name: 'Deep Point', x: 1850, y: 880, isDeep: true },
                { name: 'Deep Cover', x: 1750, y: 1300, isDeep: true },
                { name: 'Long Off', x: 1150, y: 1880, isDeep: true },
                { name: 'Long On', x: 850, y: 1880, isDeep: true },
                { name: 'Deep Mid Wicket', x: 400, y: 1550, isDeep: true },
                { name: 'Square Leg', x: 550, y: 880, isDeep: false }
            ],
            death_yorker_leg: [
                { name: 'Wicket Keeper', x: 1000, y: 750, isDeep: false },
                { name: 'Square Leg', x: 550, y: 880, isDeep: false },
                { name: 'Mid On', x: 880, y: 1150, isDeep: false },
                { name: 'Deep Square Leg', x: 250, y: 880, isDeep: true },
                { name: 'Deep Mid Wicket', x: 400, y: 1600, isDeep: true },
                { name: 'Long On', x: 850, y: 1880, isDeep: true },
                { name: 'Long Off', x: 1150, y: 1880, isDeep: true },
                { name: 'Fine Leg', x: 650, y: 350, isDeep: true },
                { name: 'Point', x: 1400, y: 880, isDeep: false }
            ]
        }
    }
};
