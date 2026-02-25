# 🏏 High-Performance Cricket Simulator: Project Documentation

This document provides a comprehensive breakdown of the cricket simulator's architecture, metrics, and gameplay mechanics. It is designed to help developers and designers understand how every value influences the game and how the systems interact.

---

## 1. Core Architecture Overview
The game is built using **Phaser 3** and follows a modular system-based architecture to separate concerns:

- **`GameScene.js`**: The orchestrator. Handles the main game loop, physics (gravity, friction), and coordinates between systems.
- **`Config.js`**: The central brain. Contains all constants, presets, and balancing metrics.
- **`ShotSystem.js`**: Evaluates timing, stamina, and shot type to determine travel power, altitude, and quality.
- **`FielderSystem.js`**: Manages 9 AI fielders, tactical presets, chasing logic, and catch probability.
- **`BallSystem.js`**: Handles the delivery of the ball, including spin, bounce, and visual markers.
- **`ScoreSystem.js`**: Tracks runs, wickets, overs, match history, and batsman statistics.
- **`UIScene.js`**: Manages the broadcast-style overlay, minimap, ticker, and timing feedback.

---

## 2. Key Metrics & Configuration
All tunable parameters are located in `src/config.js`.

### ⚾ Ball Physics Metrics
| Metric | Default | Location | Impact | Effect of Changing |
| :--- | :--- | :--- | :--- | :--- |
| `fastSpeedRange` | `380–620` | `ball` | Base speed for fast bowlers. | Higher = harder to time; Lower = easier "tutorial" feel. |
| `spinSpeedRange` | `320–480` | `ball` | Base speed for spinners. | Spinners give more time but move more horizontally. |
| `visualBounceScale`| `1.5` | `ball` | Visual arc height during delivery. | Affects how "high" the ball looks vs its true pitch position. |
| **Ball Speed Cap** | `1200` | `GameScene` | Maximum world speed of a hit ball. | **CRITICAL:** Higher allows "Sixes" to clear boundary. Lower makes boundaries impossible. |

### 🏃 Fielder & Fielding Metrics
| Metric | Default | Location | Impact | Effect of Changing |
| :--- | :--- | :--- | :--- | :--- |
| `speed` | `250` | `fielder` | How fast fielders run to the ball. | Higher = harder to score 2s/3s. Lower = gaps are easier to exploit. |
| `catchRadius` | `28` | `fielder` | horizontal "reach" for catching. | Higher = "Magnetic" feel where AI catches far balls. Lower = Realistic. |
| `maxCatchHeight` | `85` | `fielder` | Vertical reach limit (leaping). | **CRITICAL:** Lower makes it easier to "clear" fielders for sixes. |
| `CHASE_RANGE` | `1200` | `FielderSystem` | Radius at which fielders react. | Lower = fielders "sleep" until the ball is near them. |

### 🕒 Timing & Batting Metrics
| Metric | Default | Location | Impact | Effect of Changing |
| :--- | :--- | :--- | :--- | :--- |
| `perfect` | `0.02` | `timing` | Window for "Perfect" contact (ms). | Extremely tight window. Requires precise reaction. |
| `earlyLate` | `0.10` | `timing` | Window for "Good" contact. | Affects how much power is lost on slightly off-time shots. |
| `ground[power]` | `1.0` | `shots` | Multiplier for 'X' shots. | Base power for ground drives. |
| `lofted[power]` | `1.8` | `shots` | Multiplier for 'C' shots. | Base power for lofted hits. |

---

## 3. Gameplay Systems Deep-Dive

### 🛡️ Predictive AI Fielding & Interception
The AI is no longer "blindly following" the ball. It now uses **trajectory prediction**:
1.  **Interception Point:** Fielders calculate where the ball will be in ~0.7 seconds based on its velocity.
2.  **Landing Zone:** If the ball is airborne, fielders estimate the landing coordinate using the ball's vertical velocity and gravity (`t = 2*vZ/g`) and race directly to that spot.
3.  **Fumble & Stun:** If a catch is dropped, the fielder is **stunned for 0.5 seconds**. During this time, they stop chasing, allowing the user to capitalize on the mistake.

### 🧤 Advanced Catching & Altitude
Catching logic factors in both horizontal reach and vertical height:
- **Chipped Ground Shots:** Ground strokes (X) are no longer 100% safe. If timed poorly with high stamina, they can become "chipped" (slightly airborne), creating catching opportunities for the infield.
- **Altitude Safety Check:** If `ballHeight > maxCatchHeight`, the fielder cannot catch it. This rewards high-power lofted hits that clear the infield.
- **Probability:** The chance of a successful catch decreases as the ball speed increases. High-speed "hot" shots are frequently fumbled.

### 🚀 Six-Hitting Mechanics
A "Six" is a rare reward for high stamina and elite timing:
- **The 1.6x Power Boost:** Located in `ShotSystem.js`, this boost is applied if `Stamina > 85%` and timing is `Perfect/Good`. It multiplies the final travel power by **1.6x** to ensure the ball clears the 950px boundary.
- **Reduced Air Resistance:** Airborne balls carry their momentum significantly better than balls rolling on the turf.

---

## 4. UI & Information Display

### 📺 Broadcast Overlay (UIScene)
- **Strike Indicator:** The `►` pointer in the top-left panel now correctly points to the **Striker** (the batsman currently facing the ball). The non-striker is marked with a subtle `•`.
- **Equation Ticker (Bottom):** Displays Score, Overs, CRR, RRR, and the specific match equation (Runs needed vs Balls left).
- **Timing Feedback:** Instant visual confirmation of timing quality on the bottom right.

---

## 5. Developer Tuning Guide
Want to adjust the game? Use these variables:

- **Fielder Interception:** Adjust `lookAhead` in `FielderSystem.js` to make fielders anticipate more or less.
- **Boundary Clearance:** Tune the `1.6` multiplier in `ShotSystem.js` or the speed cap in `GameScene.js`.
- **Chipped Shot Frequency:** Adjust the `(1 - timingAccuracy) * 0.45` weight in `ShotSystem.js`.
- **Fielder Speed:** Modify `Config.fielder.speed`.

---
*Documentation Version: 2.2 (Predictive AI & UI Refinement Update)*
