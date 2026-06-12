# Kate vs. Claude — Endless Runner Design

**Date:** 2026-06-11
**Status:** Approved

## Concept

A Chrome-dino-style endless runner for the web. The runner, Kate, collects Claude
tokens worth $1,000 each while jumping over obstacles. Reaching $85,000 wins the
game; hitting an obstacle ends the run. Playful tone: while she runs, synthesized
voice lines deliver her AI-skeptic commentary over upbeat procedural music.

## Gameplay

- Side-view runner. Kate stays near the left edge; the world scrolls left.
- **Controls:** Space starts the game from the title screen. During play, Space
  (or click/tap) jumps. Holding the key slightly extends the jump arc. Space
  restarts from the game-over and win screens.
- **Obstacles:** boulders (small and large), cacti, and occasional rolling
  boulders. All ground-based and clearable with a jump. Spawn logic guarantees
  a clearable gap between consecutive obstacles at the current speed.
- **Collectibles:** two visual types, identical value (+$1,000):
  - *Starburst coin* — Claude-orange coin with the starburst mark and soft glow.
  - *Mascot buddy* — short, wide, rounded-square orange creature with big oval
    white eyes, blush, stubby arms/feet, and the starburst on its belly.
  They appear solo or in short arcs; some at run height, some reachable only
  mid-jump. Pickup triggers a sparkle burst and a floating "+$1,000" popup.
- **Score:** displayed as dollars. Goal is **$85,000** (85 pickups).
- **Difficulty:** world speed and obstacle frequency ramp gradually. Token
  density and ramp are tuned so a winning run takes **~3–4 minutes** with
  moderate challenge (a decent player wins within a handful of attempts).
- **Game over:** collision → tumble animation, screen shake, sad audio sting.
  Screen shows final score, distance, and best score (persisted in
  `localStorage`). Space retries.
- **Win at $85,000:** gameplay stops, confetti falls, the mascot celebrates,
  and a message displays (single editable constant in `main.js`):
  > "KATE! That's $85,000 in Claude tokens. Still want to make games like
  > it's 2005… or should we talk?"

## Visuals

Canvas 2D, all art drawn procedurally in code — no image assets. Quality bar is
the approved mockup (`.superpowers/brainstorm/*/content/art-style-v2.html` and
`mascot-v3.html`).

- **Style:** flat vector with depth — gradients, soft shadows, glow.
- **Scene:** warm desert palette. Gradient sky (#FFF3E9 → #F6C39A), glowing sun,
  drifting clouds, two parallax dune layers, textured ground strip. Layers
  scroll at different speeds.
- **Kate:** ~22, short dark bob with highlight streak, green eyes, piercings
  (brow, nose, lip, ear), dark red choker, black top with lace-hem hint, plum
  skirt, dark boots. Animated run cycle (pumping arms/legs), distinct jump and
  tumble poses.
- **Polish:** squash-and-stretch on jump/land, dust puffs while running,
  pickup sparkles, score popups, screen shake on death.
- **HUD:** white pill with mini-coin + dollar score (top-left), $85,000
  progress bar (top-center), goal pill (top-right), mute toggle.
- **Canvas:** fills the window, devicePixelRatio-aware for crisp rendering.

Claude brand orange #D97757 anchors the collectible/accent palette.

## Audio — all generated in-browser, zero audio files

- **Music (Web Audio API):** upbeat synth loop ~125 BPM — bassline, chord
  stabs, arpeggiated lead, light noise-based percussion. Built from
  oscillator/gain nodes scheduled ahead of time. Starts on the first Space
  press (satisfies autoplay gesture rules). Death plays a short sad sting;
  win plays a fanfare.
- **SFX:** jump blip, pickup chime, collision thud — short synthesized tones.
- **Voice lines (`speechSynthesis`):** spoken at random 12–18 s intervals
  during play, never overlapping; music volume ducks while a line plays.
  Lines, verbatim:
  1. "I'm not sure how I feel about Claude"
  2. "Claude is boring, anime is life"
  3. "If I do Claude, when will I cosplay"
  4. "I'm not sure, AI art is not really art"
  5. "Actually, I don't really like money"
  6. "No, I want to make games like it's 2005!"
  Prefer a female-sounding en voice when available. If `speechSynthesis` is
  missing, skip lines silently — the game must not break.
- **Mute button** silences music, SFX, and speech together.

## Architecture

Static site, no build step, no dependencies. Plain `<script>` tags (not ES
modules) so the game runs from `file://` with a double-click.

```
kateClaude/
  index.html        # canvas + script tags
  css/style.css     # page chrome, HUD font, overlay styling
  js/audio.js       # AudioEngine: music loop, SFX, duck/mute
  js/speech.js      # SpeechManager: line scheduling around speechSynthesis
  js/art.js         # all draw functions (background, Kate, obstacles,
                    # collectibles, particles, HUD) — pure rendering
  js/world.js       # World: scrolling, spawning, collision, difficulty,
                    # scoring — pure logic, no rendering
  js/main.js        # boot, input, game loop, state machine, win message const
```

- **State machine:** `TITLE → RUNNING → GAMEOVER | WIN`, all transitions on
  Space/click.
- **Separation:** `world.js` holds game state and logic with no canvas calls;
  `art.js` renders a given world state. Collision uses axis-aligned boxes that
  are slightly forgiving (smaller than sprites).
- **Loop:** `requestAnimationFrame` with delta-time physics so speed is
  framerate-independent.

## Error handling & compatibility

- Audio context created/resumed only on first user gesture.
- `speechSynthesis` and `localStorage` wrapped in feature checks; absence
  degrades gracefully (no lines / no best score).
- Modern evergreen browsers, desktop-first; click/tap jump makes it playable
  on mobile but mobile is not a tuning target.

## Testing & verification

- Logic in `world.js` is pure-function-friendly (collision, spawn gaps, score
  math) for quick console sanity checks.
- Manual verification in a real browser before completion: title → start,
  jump, collect (score +$1,000), collide (game over + retry), reach $85,000
  via a debug-tunable goal, win screen, no console errors, audio starts after
  gesture, mute works.

## Out of scope (YAGNI)

- Ducking/sliding, power-ups, multiple levels or biomes, leaderboards,
  touch-optimized UI, settings menu, sprite/image assets, build tooling.
