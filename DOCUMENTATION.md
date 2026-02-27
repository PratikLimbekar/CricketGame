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

## 5. Balancing & Physics Tuning
- **Fielding AI:** Fielders are fast (Speed: 300) and cover a wide area (Radius: 60), but have a narrow catch window (Radius: 18), rewarding precise placement.
- **Spin Bowling:** Moderate spin factors (0.12 - 0.18) and controlled speeds (270 - 430) provide a tactical challenge for timing.
- **Timing:** Steep penalty curve (pow 2.8) ensures that only well-timed shots reach the boundary.
- **AI Fielding Dynamism (v3.0):** 
    *   **Heat Map Memory:** High interpolation (0.6) ensures the AI reacts to patterns within 2-3 balls.
    *   **Adaptive Drifting:** Fielders drift laterally towards hot-zones with high sensitivity (0.5 factor) to block gaps.
    *   **Proactive Boundary Plays:** Reduced thresholds (0.68 in Powerplay, 0.55 in Middle) trigger deep fielding shifts much sooner.
    *   **Snappy Response:** 700ms movement tweens for more reactive field shifts.

---
*Documentation Version: 3.0 (AI Fielding Dynamism & Difficulty Overhaul)*
