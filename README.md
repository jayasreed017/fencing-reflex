# 🥇 G0222 – Fencing Reflex

A fast-paced 2D fencing sports game built using **HTML5, CSS, and Vanilla JavaScript**. Test your reflexes, defend against incoming attacks, and defeat AI opponents across three challenging levels.

## 🎮 About the Game

Fencing Reflex is a browser-based sports game where players compete against AI-controlled fencing opponents.

The player must move forward and backward, block incoming attacks, identify opportunities, and perform counterattacks to score points.

The game features three levels with increasing difficulty, introducing faster opponents, environmental switches, and challenging championship matches.

## ✨ Features

- Three playable levels with increasing difficulty and distinct arenas.
- AI-controlled fencing opponents with telegraph indicators, combos, counter-AI, and feints.
- High, middle, and low attack and block lines with distance-based footwork.
- Health, stamina management, and limited special guards.
- Perfect parry and block bonuses that open the opponent for counterattacks.
- Environmental floor switches (**A: Slow Lights**, **B: Power Surge**) in Levels 2 and 3.
- Persistent level unlocks and best score via `localStorage`.
- Pause, restart, resume, and sound mute controls.
- Menu, level intro, level complete, game over, paused, and championship victory screens.
- Responsive sports-themed user interface with keyboard focus indicators.

## 🕹️ Keyboard Controls

| Key | Action |
|---|---|
| `W` / `↑` | Move Forward |
| `S` / `↓` | Move Backward |
| `A` | High Block |
| `D` | Middle Block |
| `F` | Low Block |
| `J` | High Attack |
| `K` | Middle Attack |
| `L` | Low Attack |
| `E` | Activate Environmental Switch (when standing on a pad) |
| `Space` | Special Guard |
| `Esc` | Pause / Resume |
| `Enter` | Start / Begin / Next / Retry / Resume |

**Tip:** Watch the glowing telegraph ring to match the incoming line (`A`/`D`/`F`). A blocked attack or whiffed lunge leaves the opponent **OPEN** at the green marker—step into range and counterattack with the matching key (`J`/`K`/`L`).

## 🏆 Game Levels

### Level 1 – Beginner's Duel (Easy)
- **Arena:** Training Hall | **Target:** 60 points | **Time:** 2:00
- Learn footwork, blocking, and counterattacks against a slower AI (`1.05s` telegraph).
- Single attacks only with on-screen hints and a green `NOW!` timing cue.
- Generous stamina (`100`, `35/s` regen, free blocks) and `3` special guards.
- Glancing hits still award `5` points if you attack the wrong zone on an opening.

### Level 2 – Tactical Duel (Medium)
- **Arena:** Professional Arena | **Target:** 80 points | **Time:** 1:55
- Faster opponent with two-strike combinations and counter-AI (`0.8s` telegraph).
- Limited stamina (`90`, `14/s` regen; attacks cost `14`, blocks cost `6`) and `3` special guards.
- Introduces environmental floor pads (`12s` cooldown):
  - **Pad A – Slow Lights:** Dims the arena and slows the opponent for `6s`.
  - **Pad B – Power Surge:** Refills stamina, boosts regen for `5s`, and grants `+1` bonus special guard (once per match).
- Glancing hits award `3` points.

### Level 3 – Championship Duel (Hard)
- **Arena:** Championship Arena | **Target:** 100 points | **Time:** 1:50
- Fastest AI with three-strike combinations, `35%` feints (indicator swaps lines mid-telegraph), and arena strobe flashes (`0.62s` telegraph).
- Strict stamina (`70`, `10/s` regen; attacks cost `16`, blocks cost `8`) and `2` special guards.
- Environmental pads recharge every `16s` (Slow Lights lasts `4s`).
- Hints are turned off, and hitting the wrong zone on an opening is deflected (no glancing points) and leaves you stunned.

## 🛠️ Technologies Used

- **HTML5** – Game structure and Canvas.
- **CSS3** – Styling, responsive layout, and user interface.
- **JavaScript (ES6+)** – Game logic, animations, AI, Web Audio synthesis, and controls.
- **HTML5 Canvas** – 2D arena, fencer, and effect rendering.

## 📁 Project Structure

```text
fencing-reflex/
│
├── index.html
├── style.css
├── script.js
└── README.md
```

## 🚀 How to Run the Game

1. Download or clone this repository.
2. Open the project folder in Visual Studio Code.
3. Make sure all files are in the same folder.
4. Open `index.html`.
5. Right-click and select **Open with Live Server**.

You can also open `index.html` directly in a modern web browser since the game has no external dependencies or build step.

## 🌐 Run Locally Using Git

Clone the repository:

```bash
git clone https://github.com/jayasreed017/fencing-reflex.git
```

Move into the project directory:

```bash
cd fencing-reflex
```

Open the folder in Visual Studio Code:

```bash
code .
```

## 🎯 Objective

The main objective is to defeat all three AI opponents by using quick reflexes, accurate defence, and well-timed attacks.

Complete all three levels and become the **Fencing Reflex Champion!**

## 👩‍💻 Developer

Developed as a 2D sports game project using HTML, CSS, and JavaScript.

---

**Fencing Reflex – React Fast. Defend Smart. Strike at the Right Moment!** 🥇