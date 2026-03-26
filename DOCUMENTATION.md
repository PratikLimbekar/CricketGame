# 🏏 High-Performance Cricket Simulator: Project Documentation

This document provides a comprehensive breakdown of the cricket simulator's architecture, metrics, and gameplay mechanics. It is designed to help developers and designers understand how every value influences the game and how the systems interact.

---

## 1. Core Architecture Overview
The game is built using **Phaser 3** and follows a modular system-based architecture:

- **`GameScene.js`**: The orchestrator. Handles physics, automatic predetermined running, 8-directional technical bat animations, and match flow.
- **`Config.js`**: Central brain for balancing and constants.
- **`ShotSystem.js`**: Evaluates timing with a steep exponential penalty curve (`pow(2.8)`). Features an explicit stump-range check for "Bowled" outcomes.
- **`FielderSystem.js`**: AI fielders with predictive interception.
- **`ScoreSystem.js`**: Tracks scores, wickets, overs, and individual batsman stamina.
- **`UIScene.js`**: Broadcast overlay, Runner PiP, and scorecard.

---

## 2. Advanced Stamina Management
Both the **Striker** and **Non-Striker** maintain individual stamina values which directly influence shot power and timing window precision.

- **Stamina Depletion:** 
    *   **Lofted Shots:** -30 Stamina.
    *   **Ground Strokes:** 0 Stamina (No depletion).
    *   **Defensive Blocks:** +15 Stamina (Momentary rest).
- **Stamina Recovery:** The non-striker end recovers **15 stamina points** for every ball processed.
- **Cap:** Stamina is strictly capped at a maximum of 100.
- **Tactical Strategy:** Use strike rotation (singles/threes) to move tired batsmen to the non-striker end for rapid recovery.

---

## 3. Technical Shot Animations (Right-Handed Batsman - RHB)

The batting system uses professional 8-directional mapping for a Right-Handed Batsman.

| Hit Direction (Input) | Shot Name | Mechanical Description |
| :--- | :--- | :--- |
| **UP** | Straight Drive | Vertical bat swing through the line (Down the ground). |
| **TOP RIGHT / RIGHT** | Square Cut | Horizontal cross-batted slash moving from right to left through the off-side. |
| **BOTTOM RIGHT** | Cover Drive | High-elbow technical vertical drive through the off-side. |
| **BOTTOM LEFT** | Lofted Shot | Slanted explosive arc moving towards the leg-side. |
| **LEFT** | Pull Shot | Horizontal "across-the-line" swipe to the leg-side. |
| **TOP LEFT** | Sweep Shot | Low-profile rolling wrist rotation towards fine-leg. |

---

## 4. Automatic Predetermined Running & Scoring
- **Predetermined Logic:** `Total Runs = floor((Ball Time + Return Time) / 2.2s)`.
- **Safety Protocol:** Batsmen will not complete a run if the fielder return time is too short; they will turn back and stay at the safe crease.
- **Dot Ball Rule:** Hits that don't allow for a full 2.2-second run-cycle result in a "Dot Ball" overlay.

---

## 5. Customization & Calibration (Config.js)

Most gameplay balances and UI timings are controlled via `src/config.js`.

### 5.1 UI Message & Notification Durations
The game uses a global overlay system for match updates (e.g., "Rohit hits a Six!").
- **Configuration Location:** `Config.fielder` object.
- **Key Parameters:**
    *   `messageDuration`: Default **3000ms**. Used for significant match events.
    *   `shortMessageDuration`: Default **2500ms**. Used for timing feedback (Perfect!, Early!) and ball outcomes.
- **How to Change:** Increase or decrease these integer values in milliseconds to adjust how long text remains on screen in the `src/config.js` file.

### 5.2 Simulation & Automation Speeds
Simulation speeds vary based on the context (Partner vs. Fast Forward).
- **Partner Automation (while user is non-striker):** Transitions are governed by `time.delayedCall` cycles in `GameScene.js`. Currently set to **500ms** to start a ball and **800ms** to resolve an outcome for maximum snappiness.
- **Fast Forwarding (after user is out):** Batches 5 balls every **16ms** (1 frame) using an asynchronous recursion loop to prevent browser hang. 
- **Visibility Delay:** A **2000ms** (2 second) buffer is implemented after the user gets out before Fast Forwarding starts, ensuring the "Wicket Card" and "Out!" message are legible.

---

## 6. End-Game Flow & Scoring Transitions
The match concludes through a specific 4-step sequence to ensure all data is captured and displayed:

1.  **Match Over Overlay:** Triggered in `resolveEndBall`. Pauses the game loop.
2.  **Final Scorecard:** Triggered by `SPACE` input. Shows the full 11-man batting lineup.
3.  **Result Screen:** Triggered by `SPACE` from the scorecard. Displays the **Win/Loss 🏆** graphic and final match stats.
4.  **Career Hub Return:** Final `SPACE` input saves all stats to LocalStorage and returns the user to the Career Hub.

---

## 7. Metrics & Balancing Tuning
- **Fielding AI:** Fielders are fast (Speed: 300) and cover a wide area (Radius: 60), but have a narrow catch window (Radius: 18), rewarding precise placement.
- **Spin Bowling:** Moderate spin factors (0.12 - 0.18) and controlled speeds (270 - 430).
- **Timing:** Steep penalty curve (pow 2.8) ensures that only well-timed shots reach the boundary.
- **AI Fielding Dynamism:** 
    *   **Heat Map Memory:** Patterns are recognized within 2-3 balls.
    *   **Adaptive Drifting:** Fielders drift laterally to block common scoring gaps.
    *   **Boundary Plays:** Aggressive deep fielding shifts based on run-rate.

---
*Documentation Version: 3.1 (Simulation Logic & Configuration Guide)*
