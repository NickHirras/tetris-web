# TETRIS '89

A faithful, from-scratch recreation of the classic 80s console Tetris experience — rendered on HTML5 Canvas with zero dependencies.

<img src="https://img.shields.io/badge/stack-vanilla%20JS-orange?style=flat-square" alt="" align="right"> <img src="https://img.shields.io/badge/size-3%20files-green?style=flat-square" alt="" align="right">

## Play it

🎮 **[Play it online →](https://nickhirras.github.io/tetris-web/)**

No build step, no install. Just open [`index.html`](index.html) in any modern browser — or run:

```sh
npx serve .        # or: python3 -m http.server
```

## Features

- **Authentic '89 look** — NES-style beveled blocks, original color palette, cabinet UI with score/level/line panels
- **NES scoring rules** — 100 / 300 / 500 / 800 × level, +1 soft drop, +2 hard drop, level bonus panel
- **Fast-fall gravity** — speed ramps up every 10 lines, just like the original
- **Ghost piece** — outlined landing preview
- **Next piece preview**
- **7-bag randomizer** — fair piece distribution, no bad luck streaks
- **Chip-tune sound** — square-wave bleeps and jingles synthesized live with the WebAudio API (toggle with `M`)
- **Persistent hi-score** — saved in `localStorage`
- **Mobile ready** — touch controls appear automatically on small screens

## Controls

| Action | Key | Original |
|---|---|---|
| Move left | `←` / `A` | `D` |
| Move right | `→` / `D` | `F` |
| Rotate | `↑` / `W` | `X` |
| Soft drop (+1/row) | `↓` / `S` | `S` |
| Hard drop (+2/row) | `Space` | — |
| Pause / resume | `P` | — |
| Sound on/off | `M` | — |
| Start / restart | `Enter` | — |

Wall kicks are supported when rotating near the edges.

## Tech

Pure vanilla JavaScript, CSS, and HTML — no frameworks, no packages, no build tooling.

- Canvas 2D rendering at 60 FPS via `requestAnimationFrame`
- WebAudio square-wave oscillators for all sound effects (created lazily on first user input, so autoplay policies are happy)
- `localStorage` for hi-score and mute preference

## Project structure

```
.
├── index.html   # cabinet UI, panels, touch controls
├── style.css    # NES-inspired styling
└── tetris.js    # game logic, rendering, sound (~800 lines)
```

## License

This is a personal tribute project. [Tetris](https://en.wikipedia.org/wiki/Tetris) and its associated elements are the property of their respective owners; no affiliation is implied. See [Tetris Guideline FAQ](https://en.wikipedia.org/wiki/Tetris_Guideline) for the history of the classic rules this game follows.
