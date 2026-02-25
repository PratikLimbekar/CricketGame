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
| **Ball Speed Cap** | `1400` | `GameScene` | Maximum world speed of a hit ball. | **CRITICAL:** Higher allows "Sixes" to clear boundary. Lower makes boundaries impossible. |

### 🏃 Fielder & Fielding Metrics
| Metric | Default | Location | Impact | Effect of Changing |
| :--- | :--- | :--- | :--- | :--- |
| `speed` | `165` | `fielder` | How fast fielders run to the ball. | Higher = harder to score 2s/3s. Lower = gaps are easier to exploit. |
| `catchRadius` | `28` | `fielder` | horizontal "reach" for catching. | Higher = "Magnetic" feel where AI catches far balls. Lower = Realistic. |
| `maxCatchHeight` | `85` | `fielder` | Vertical reach limit (leaping). | **CRITICAL:** Lower makes it easier to "clear" fielders for sixes. |
| `CHASE_RANGE` | `1400` | `FielderSystem` | Radius at which fielders react. | Lower = fielders "sleep" until the ball is near them. |

### 🕒 Timing & Batting Metrics
| Metric | Default | Location | Impact | Effect of Changing |
| :--- | :--- | :--- | :--- | :--- |
| `perfect` | `0.1` | `timing` | Window for "Perfect" contact (ms). | Smaller = Extremely difficult pro-mode; Larger = casual feel. |
| `ground[power]` | `1.9` | `shots` | Multiplier for 'X' shots. | Higher = ground strokes reach boundary faster. |
| `lofted[power]` | `3.2` | `shots` | Multiplier for 'C' shots. | Base power for clearing the infield. |

---

## 3. Gameplay Systems Deep-Dive

### 🛡️ Tactical AI Fielding
The AI adapts to the match phase and the player's behavior:
1.  **Phase Identification:** The game tracks `Powerplay` (Overs 0–5), `Middle` (6–13), and `Death` (14–20).
2.  **Tendency Detection:** The `ScoreSystem` records the direction of the last 4 shots ('OFF' or 'LEG').
3.  **Preset Switching:**
    *   If you hit 3+ shots to the Off-side, the AI switches to an **"Off-Side Trap"** (more fielders deep on off).
    *   During Powerplays, it uses fixed restrictions (max 2 fielders deep).
    *   During Death overs, it shifts to boundary protection (e.g., `Wide Yorker` or `Yorker Leg` fields).

### 🧤 Advanced Catching Logic
Catching is no longer guaranteed. When the ball enters `catchRadius`:
- **One-Time Roll:** The game rolls for success **exactly once** per fielder interaction. This prevents the fielder from re-rolling every frame.
- **Altitude Safety Check:** If `ballHeight > maxCatchHeight`, the fielder cannot catch it. This rewards high-power lofted hits.
- **Fumble Recovery:** If a catch is dropped, the fielder is **stunned for 1.2 seconds**, allowing the user to steal extra runs.
- **Probability:** Airborne balls are harder to catch (75% base) than ground balls (92%). High ball speed further reduces these chances.

### 🚀 Six-Hitting Mechanics
A "Six" is determined by **Trajectory Power** and **Air Friction**:
- **The Boost:** If a lofted shot has `Stamina > 85%` and `Perfect/Good Timing`, a **1.6x Power Boost** is applied (85% chance).
- **Reduced Air Friction:** While the ball is airborne (`ballHeight > 0`), friction is set to `0.996` (minimal loss). Once it hits the grass, friction spikes to `0.984`.
- **Result:** This ensures that well-timed power hits sail over the fielders and carry 950+ pixels to the boundary.

---

## 4. UI & Information Display

### 📺 Broadcast Overlay (UIScene)
- **Unified Batsman Panel (Top-Left):** Combines Striker (with score/stamina) and Non-Striker into a single tactical view.
- **Equation Ticker (Bottom):** Displays Score, Overs, CRR (Current Run Rate), RRR (Required Run Rate), and the "Runs needed in X balls" match equation.
- **Timing Feedback (Bottom-Right):** A temporary meter showing "PERFECT" (Gold), "EARLY/LATE" (Green), or "VERY EARLY/LATE" (Red) immediately after contact.
- **Minimap (Top-Right):** Scaled representation of the 30-yard infield vs Boundary, with real-time dots for 9 fielders and the ball position.

---

## 5. Developer Tuning Guide
Want to change the game's feel? Follow these shortcuts:

- **Make it harder to hit boundaries?** Lower `Config.ballSpeedCap` or increase ground friction in `GameScene.js`.
- **Make AI fielders "Pro"?** Increase `Config.fielder.catchRadius` and `catchChance` in `FielderSystem.js`.
- **Make timings tighter?** Decrease `Config.timing.earlyLate` window.
- **Change match length?** Change `Config.game.maxOvers`.
- **Help the batsman clear the infield?** Lower `Config.fielder.maxCatchHeight`.

---
*Documentation Version: 2.1 (Refined Fielding & Physics Update)*
