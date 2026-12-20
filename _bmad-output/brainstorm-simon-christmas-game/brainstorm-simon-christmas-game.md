# Intent & Game Brief: Simon's Childhood Drawings Web Game

**Target Release:** December 25, 2026 (5-day sprint)
**Audience:** Simon (age 16) — Christmas surprise bringing his 3 hand-drawn game sketches from age 10–12 (2023) to life.

---

## 1. Vision
Turn Simon's 2023 pencil sketches (Main Menu, stepped cliff/chasm level, and 3 blocky characters) into a fast, skill-based web action platformer and boss rush. The emotional hook is nostalgia, but the retention hook is **16-year-old respect**: Celeste-tight movement, crisp combat juice, readable boss patterns, speedrun replayability, and a local 1v1 Dad-vs-Simon couch duel.

---

## 2. Locked Decisions
- **Core Genre:** Action Platformer + Boss Rush (climb the 10-step staircase, cross the chasm/wavy rail, fight summit bosses, millisecond speedrun timer).
- **Character Structure (Triad Reuse):** Pick 1 of 3 heroes (Crowned Reaper, Winged Angel, Flame Glitch) via Character Select; the other 2 + a Shadow Mirror of your pick serve as the 3 summit bosses. The same 3 rigs power the 1v1 local duel mode.
- **Visual Style:** Sketchbook-to-Neon Awakening — starts in grayscale pencil-on-notebook-paper and bursts into glowing neon color on PLAY; procedural "boiling-line" vector art (6 Hz jitter) for characters/UI; hold `TAB` for **X-Ray Sketch Mode** overlaying the translucent 2023 PDF scans; unlockable **Origin Gallery** with before/after comparison slider.
- **Opening Reveal:** 3-second "2023 Scan Archive" tear-open reveal where the pencil characters step off the scanned paper into a faithful interactive recreation of Simon's Main Menu PDF (playable dotted grass strip + editable blank title pill).
- **EVENT Button:** Opens an **Event Hub** with two modes:
  1. **Christmas 2026 Limited Event** — same stage with snow particles, festive palette swap, Santa hats on blocky heads, and 2x speed boss remix.
  2. **1v1 Local Couch Duel (Dad vs. Simon)** — 2-player hotseat (`WASD` vs `Arrows`, or Gamepads) on the cliff/chasm stage.
- **Language:** English UI by default (matching the 2023 drawings) with an **EN/FR toggle** in Settings.
- **Platform & Controls:** Desktop Web (Keyboard + plug-and-play Gamepad API with rumble) + Mobile Touch controls; zero-install static web app (Vercel / GitHub Pages + offline self-contained bundle backup).

---

## 3. Core Loop & Triad Heroes

### 3-Act Single-Stage Loop (5–10 min first clear, infinite speedrun replay)
1. **Act 1 — The 10-Step Staircase Gauntlet:** Fast vertical climb up the perspective shrinking steps with rising momentum.
2. **Act 2 — The Chasm & Wavy Rail:** Leap the curved cliff overhang and ride the squiggly line as a grind/wind rail across the chasm.
3. **Act 3 — Summit Boss Rush:** 3-boss duel on the cliff arena against the two unpicked heroes + a Shadow Mirror, using state-machine AI with clear glowing telegraphs and recovery windows.

### The Triad Heroes (3-Move Kit Each)
Every hero uses a unified 3-button combat/movement kit: **Primary Attack** (`Z`/Left-Click), **Special Ability** (`X`/Right-Click), **Movement Skill** (`Shift`/Space).
- **Crowned Reaper:** Heavy scythe melee, soul dash / scythe cliff-hook, floating crown mechanic.
- **Winged Angel:** Double-jump glide, split-halo boomerang / sparking triangle spear beam.
- **Flame Glitch:** High-speed pixel dash/phase, floating pixel-square homing embers, fire trail.

### Feel & Replayability Pillars
- **Tight Platforming:** Coyote time, jump buffering, variable jump height, instant `R` zero-latency restart.
- **Combat Juice Pack:** ~60ms hitstop freeze frames, camera shake, impact flashes, graphite/neon particle bursts, pencil-sketched comic hit popups (`SLASH!`, `ZAP!`, `WHOOSH!`).
- **Challenge & Progression:** Normal + Hard/Nightmare ("16-Year-Old Mode"), `localStorage` best speedrun times, highest combo, medals, and downloadable Victory Trading Card PNG.

---

## 4. Level Geometry & Visual Identity
- **Faithful Geometry:** One deeply polished stage modeled directly on the 2023 level sketch: 10 perspective stairs -> curved cliff platform -> chasm -> rideable wavy rail -> summit arena.
- **Procedural Boiling-Line Vector Art:** Blocky geometric silhouettes rendered crisply in Canvas 2D at any resolution with subtle 6 Hz hand-drawn outline jitter on a procedural sketch-paper grain background.
- **Real 2023 Scans Integrated:** Convert the 3 source PDFs once to high-res PNGs for the opening reveal, `TAB` X-Ray overlay, and Origin Gallery before/after slider.
- **Audio:** Zero-asset Web Audio API procedural synth (upbeat looping chiptune/synth beat + punchy SFX + pencil-scratch UI cues).

---

## 5. Reveal, Main Menu & Event Hub
1. **Opening Reveal:** Opens as a minimal "2023 Scan Archive" viewing the 3 PDFs -> characters break free off the page and pull the Main Menu into view -> transitions from pencil grayscale to glowing neon on `PLAY`.
2. **Faithful Interactive Main Menu:** Mirrors the exact wobbly layout of Simon's menu sketch:
   - **Blank Title Oval:** Editable live title canvas (persisted in `localStorage`, defaults to a playful title / Christmas greeting).
   - **PLAY Button:** Launches the 3-Act run.
   - **EVENT Button:** Opens the Event Hub (Christmas 2026 Limited Event + 1v1 Couch Duel).
   - **Character Select Icon:** Pick Reaper, Angel, or Flame Glitch + toggle skins (including Original Pencil Graphite).
   - **Settings Gear:** EN/FR toggle, difficulty (Normal / Hard), audio volume, mutators/cheats easter egg.
   - **Dotted Grass Strip:** Live playable sandbox at the bottom of the menu so Simon can test movement and attacks immediately with zero text tutorial.

---

## 6. Technical & Delivery Constraints (Dec 25, 2026)
- **Stack:** HTML5 Canvas 2D + TypeScript + Vite. Zero heavy engine overhead, <1s load, 60fps.
- **Zero Backend:** All persistence (best times, custom title, unlocked skins/gallery) in `localStorage`; optional URL hash / PNG export for sharing runs.
- **Input Support:** `WASD` + Mouse, `Arrows` + `Z`/`X`/`Shift`, `navigator.getGamepads()` (Xbox/PS5/Switch Pro), and responsive mobile touch overlay.
- **Deployment & Gift Delivery:** Deploy static build to Vercel or GitHub Pages + keep an offline self-contained bundle backup on USB/local drive. Pair with a printed physical Christmas card featuring his 3 drawings and a QR code to the live URL.
- **5-Day Execution Plan:**
  - **Day 1:** Core platformer physics + exact level geometry (stairs, chasm, wavy rail, cliff).
  - **Day 2:** All 3 Triad Heroes + 3-move kits + combat juice pack.
  - **Day 3:** State-machine Boss AI (3-boss rush) + Event Hub (Christmas remix + 1v1 local duel).
  - **Day 4:** Faithful interactive Main Menu + 2023 Scan Reveal + `TAB` X-Ray/Gallery + Web Audio + EN/FR Settings.
  - **Day 5:** Playtest, difficulty tuning, static deploy + offline backup + print QR Christmas card.
