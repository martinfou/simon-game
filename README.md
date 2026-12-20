# Simon's Sketchbook — Christmas Edition

A browser platformer built from hand-drawn sketches my son Simon made when he was little.
Every hero, platform, button and boss in the game comes straight from those pages.

**Play now:** https://martinfou.github.io/simon-game/

## What's in it

- **4-page campaign** across 3 acts (the 10 stairs, the chasm & wavy rail, the summit boss rush)
- **3 original heroes**, picked from the sketchbook: Crowned Reaper, Solaris Angel, Pyro-Glitch
- **Local 2-player modes**: Dad vs. Simon 1v1 cliff duel, and a co-op run where a teammate can revive you
- **Christmas Winter Raid**: snow, Santa hats, candy-cane scythe and a 2x-speed boss rush remix
- **Origin Gallery**: zoom and pan the original drawings
- **Sketch X-Ray** (TAB) to see the hand-drawn layer, graphite skin, victory card PNG export
- **Difficulty**: Normal or Nightmare
- **10 procedural soundtracks** and pencil SFX, generated live with the Web Audio API (no audio files)
- **English / French**, keyboard, gamepad and touch controls
- A few secret codes, including one that starts with `SIMON`

## Controls

| Action | Player 1 (Simon) | Player 2 (Dad) |
|---|---|---|
| Move | A / D or Arrows | Arrows |
| Jump | W / Up / Space | Up |
| Attack | F (or Z / click) | K / Enter |
| Special | G (or X / right-click) | L / . |
| Dash | Left Shift | Right Shift |

Global: `TAB` sketch X-ray, `R` restart, `ESC` menu.

## Run locally

```bash
npm install
npm run dev      # local dev server
npm run build    # production build into dist/
```

No game engine and no image or audio assets: Canvas 2D, TypeScript and Vite only.

## Deploy

`main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.

## Credits

- **Art director**: Simon, from his 2023 sketchbook (`simon_2023_dessin_*.pdf` in this repo)
- **Built by**: Dad, Christmas 2026
