# 🗝️ KEYSOUL — *Echoes of the Heart*

An original, browser-based **action-RPG** inspired by the spirit of classic key-bearer adventures
(real-time combat, magic, leveling, themed worlds linked by a hub, and boss battles).

> **Note on originality:** KEYSOUL is an **original work**. It is *not* affiliated with, endorsed by,
> or derived from any existing commercial game. All characters, world names, art, music, and story
> are original and generated procedurally in code (Canvas drawing + the Web Audio API). No copyrighted
> assets are used.

Built with **vanilla JavaScript + HTML5 Canvas** — no build step, no dependencies. Deploys to Vercel
as a static site in seconds.

---

## ▶️ Play

### Online
Deploy to Vercel (see below) or open the live URL.

### Locally
Because the game uses ES modules, it must be served over HTTP (opening `index.html` directly via
`file://` will be blocked by the browser).

```bash
# any static server works; the bundled npm script uses `serve`
npm run dev
# → open http://localhost:3000
```

Or with Python:

```bash
python3 -m http.server 3000
# → open http://localhost:3000
```

---

## 🎮 Controls

| Action        | Keyboard                  | Touch              |
|---------------|---------------------------|--------------------|
| Move          | **WASD** / Arrow keys     | Left stick         |
| Attack (combo)| **J**                     | ⚔ button           |
| Magic (cast)  | **K**                     | ✦ button           |
| Cycle spell   | **Q / E**                 | —                  |
| Dodge roll    | **Shift / Space**         | ↻ button           |
| Lock-on       | **L**                     | ◎ button           |
| Use Elixir    | **R**                     | —                  |
| Interact / Confirm | **Enter / E**        | ⏎ button           |
| Pause / Menu  | **Esc / P**               | —                  |
| Mute          | **M**                     | —                  |

Magic costs **MP**, which refills as you land melee hits. Dodging grants brief invulnerability.

---

## 🌍 The Game

- **Hub:** *The Waystation* — travel between worlds through Gateways.
- **Worlds:** *Shimmer Shore*, *Verdant Hollow*, and *Cogspire* — each with unique foes and a boss.
- **Finale:** *The Hollow Throne* — face the Hollow King.
- **Progression:** earn XP and **Lumen**, level up (more HP/MP/strength), and collect Elixir Vials.
- **Save:** progress auto-saves on world transitions and can be saved manually from the pause menu
  (stored in your browser via `localStorage`).

---

## 🚀 Deploy to Vercel

This is a zero-config static site.

**Option A — Dashboard**
1. Push this repo to GitHub.
2. In Vercel, **Add New… → Project**, import the repo.
3. Framework Preset: **Other**. Build Command: *(none)*. Output Directory: `.` (root).
4. **Deploy.**

**Option B — CLI**
```bash
npm i -g vercel
vercel        # preview
vercel --prod # production
```

`vercel.json` is included with sensible caching/security headers. No environment variables are
required.

---

## 🗂️ Project structure

```
.
├── index.html            # entry; loads the ES-module game
├── styles.css            # page chrome, loading screen, touch controls
├── vercel.json           # static hosting config + headers
├── src/
│   ├── main.js           # boot, game loop, scene/state machine
│   ├── engine/
│   │   ├── utils.js      # math, RNG, geometry, color helpers
│   │   ├── input.js      # keyboard / gamepad / touch input
│   │   ├── audio.js      # Web Audio synth (music + SFX), all original
│   │   ├── sprites.js    # procedural character/effect rendering
│   │   └── save.js       # localStorage save/load
│   ├── game/
│   │   ├── player.js     # hero: movement, combat, magic, stats
│   │   ├── enemy.js      # enemy + boss AI
│   │   ├── projectile.js # spells & enemy shots
│   │   ├── particle.js   # particle/FX system
│   │   ├── world.js      # area loading, collision, rendering
│   │   ├── camera.js     # follow camera + screen shake
│   │   ├── ui.js         # HUD, menus, dialogue, title
│   │   └── floattext.js  # floating damage / pickup numbers
│   └── data/
│       ├── worlds.js     # area/level definitions
│       ├── enemies.js    # enemy + boss stat tables
│       └── story.js      # original dialogue & cutscene text
└── tools/check.js        # syntax check for all source modules
```

## 🧰 Tech

- HTML5 Canvas 2D, ES modules, Web Audio API, `requestAnimationFrame` game loop with fixed-timestep
  updates and interpolated rendering.
- No external runtime dependencies.

## 📄 License

MIT — see [`LICENSE`](./LICENSE). All original art/audio/story © its author, released under MIT
along with the code.
