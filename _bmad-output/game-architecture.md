# Game Architecture — Simon's 2023 Sketchbook Web Game

**Target Release:** Christmas 2026 (Dec 25, 2026)  
**Stack:** Vite + TypeScript + HTML5 Canvas 2D + Procedural Web Audio API (zero external audio/image CDNs, works online on Vercel/GitHub Pages and offline)

## 1. Module Layout (`src/`)

```text
src/
├── main.ts                  # Entry point, canvas resize/DPR scaling, RAF game loop
├── style.css                # Minimal full-viewport canvas + accessible overlay styling
├── game/
│   ├── types.ts             # Shared interfaces (HeroId, GameMode, Entity, Platform, InputState)
│   ├── i18n.ts              # EN / FR bilingual strings (default EN, live Settings toggle)
│   ├── storage.ts           # localStorage persistence (title, best times, medals, unlocks, settings)
│   ├── input.ts             # Unified Keyboard (P1 + P2), Gamepad API, and Mobile Touch controls
│   ├── audio.ts             # Procedural Web Audio synth (pencil foley, combat SFX, looping beat)
│   ├── effects.ts           # Juice engine (hitstop, screen shake, flash, particles, comic popups)
│   ├── art.ts               # Boiling-line hand-drawn vector renderer for 3 heroes, bosses, Santa hats, HUD
│   ├── level.ts             # Faithful level geometry from 2023 sketch (10 stairs, cliff, chasm, wavy rail)
│   ├── combat.ts            # Player & Boss state machines, hitboxes, coyote time, jump buffer, specials
│   └── engine.ts            # Top-level scene state machine:
│                            #   ARCHIVE_REVEAL -> MAIN_MENU -> PLAYING (Campaign / Event / Duel)
│                            #   + Character Select, Event Hub, Settings, Origin Gallery, Victory Card
```

## 2. Faithful 2023 Sketch Mapping

| 2023 Drawing | In-Game Realization |
| :--- | :--- |
| `menu-2023.png` | Exact layout: dotted grass ground (playable live sandbox!), editable blank pill title (`SIMON'S SKETCHBOOK` default), big `PLAY` pill, top-center/right `EVENT` box, right-side `Settings` gear + `Character` avatar icons |
| `level-2023.png` | **Act 1:** 10 ascending shrinking/rising stairs with musical arpeggio notes → **Act 2:** curved cliff platform + chasm leap + rideable wavy lightning/wind rail → **Act 3:** summit arena where the Boss Rush unfolds (and 1v1 Couch Duel takes place) |
| `characters-2023.png` | 3 playable/boss kits rendered with animated 6fps "boiling-line" vector art + neon glow:<br>• **Crowned Reaper:** Scythe slash (heavy arc), Scythe Grapple/Lunge (`X`), Soul Dash (`Shift`), floating crown drops on hit<br>• **Winged Angel:** Spear thrust/beam (`Z`), Split-Halo Boomerang (`X`), Wing Glide/Double-Jump (`Space`/`Shift`)<br>• **Flame Glitch:** Rapid ember combo (`Z`), Homing Pixel-Square Burst (`X`), Phase-Shift Dash (`Shift`) |

## 3. Modes & Core Features

- **2023 Archive Reveal:** Opens as a framed Christmas archive card of his 3 PDF scans; after ~2.8s (or click), the paper tears open with a burst of neon energy into the live interactive Main Menu.
- **Campaign (Normal & Hard/Nightmare):** Pick 1 hero → climb the 10 stairs & chasm → defeat the other 2 drawn heroes + a final **Shadow Mirror** boss (with Phase 2 fake-out!). Millisecond speedrun timer, instant `R` restart, medals (Bronze/Silver/Gold/Dad-Time), downloadable Victory Card PNG.
- **Event Hub (`EVENT` button):**
  - **Christmas 2026 Limited Event:** Falling snow, festive crimson/gold/ice palette, Santa hats on all blocky heads, candy-cane scythe, 2x boss speed remix.
  - **1v1 Local Couch Duel (Dad vs. Simon):** P1 (`WASD` + `F/G/Shift`) vs P2 (`Arrows` + `K/L/Right-Shift`) or 2 Gamepads on the summit chasm cliff, first to 3 KOs!
- **X-Ray Sketch Mode (`TAB`) & Origin Gallery:** Hold/toggle `TAB` anytime during gameplay to overlay the real translucent 2023 PDF scan over the live level; unlockable Gallery compares the 3 original PNG scans side-by-side with live animated characters.
