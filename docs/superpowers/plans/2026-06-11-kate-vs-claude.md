# Kate vs. Claude Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Chrome-dino-style endless runner where Kate jumps boulders and collects Claude tokens ($1,000 each) until she wins at $85,000, with procedural Web Audio music and speechSynthesis voice lines.

**Architecture:** Static site, zero dependencies, no build step — plain `<script>` tags so it runs from `file://`. Pure game logic lives in `js/world.js` (node-testable via `module.exports`), all canvas rendering in `js/art.js`, procedural audio in `js/audio.js`, voice lines in `js/speech.js`, and the loop/state machine in `js/main.js`. Spec: `docs/superpowers/specs/2026-06-11-kate-vs-claude-design.md`.

**Tech Stack:** HTML5 Canvas 2D, Web Audio API, speechSynthesis, localStorage. Tests: plain Node (`node tests/world.test.js`) with a tiny inline assert helper — no test framework.

**Working directory:** `/Volumes/Dock/Code/kateClaude` (already a git repo). All paths below are relative to it.

**Conventions that MUST stay consistent across tasks:**
- Virtual coordinates: the canvas is scaled so the virtual height is `World.VIRTUAL_H` (420). Ground line is `World.GROUND_Y` (360). The player's fixed screen x is `World.PLAYER_X` (110).
- World-space vs screen-space: obstacles, tokens, particles, popups store **world-space** x. Screen x = `obj.x - world.distance`. The player stores **screen-space** x.
- `world.events` is an array of strings (`'jump'`, `'land'`, `'pickup'`, `'die'`, `'win'`) cleared at the start of every `World.update` and consumed by `main.js` after each update.
- Global objects (browser): `World`, `Art`, `AudioEngine`, `Speech`.

---

### Task 1: Scaffold — index.html and css/style.css

**Files:**
- Create: `index.html`
- Create: `css/style.css`

The HTML references all five JS files up front. Until later tasks create them, the browser logs 404s for the missing scripts — that's expected and harmless.

- [ ] **Step 1: Create `index.html`**

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Kate vs. Claude</title>
<link rel="stylesheet" href="css/style.css">
</head>
<body>
<canvas id="game"></canvas>

<div id="overlay-title" class="overlay">
  <h1>Kate <span class="vs">vs.</span> Claude</h1>
  <p class="tagline">Collect $85,000 in Claude tokens. Don't hit the rocks.</p>
  <p class="hint">Press <kbd>Space</kbd> to start &middot; <kbd>Space</kbd> to jump</p>
</div>

<div id="overlay-gameover" class="overlay hidden">
  <h1>Ouch.</h1>
  <p id="finalScore" class="big"></p>
  <p id="bestScore" class="tagline"></p>
  <p class="hint">Press <kbd>Space</kbd> to try again</p>
</div>

<div id="overlay-win" class="overlay hidden">
  <div id="winMascot">
    <svg viewBox="0 0 220 170" role="img" aria-label="Claude mascot celebrating">
      <defs>
        <linearGradient id="mascotBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#E8895F"/><stop offset="1" stop-color="#CE6A42"/>
        </linearGradient>
        <radialGradient id="mascotGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color="#FFB388" stop-opacity="0.9"/>
          <stop offset="1" stop-color="#FFB388" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="110" cy="88" r="62" fill="url(#mascotGlow)"/>
      <g transform="translate(110,92)">
        <!-- arms up, celebrating -->
        <ellipse cx="-48" cy="-30" rx="7" ry="11" fill="#D97757" transform="rotate(-40 -48 -30)"/>
        <ellipse cx="48" cy="-30" rx="7" ry="11" fill="#D97757" transform="rotate(40 48 -30)"/>
        <ellipse cx="-17" cy="32" rx="9" ry="5.5" fill="#B5572F"/>
        <ellipse cx="17" cy="32" rx="9" ry="5.5" fill="#B5572F"/>
        <path d="M-42 -30 Q-42 -40 -32 -40 L32 -40 Q42 -40 42 -30 L42 18 Q42 30 30 30 L-30 30 Q-42 30 -42 18 Z" fill="url(#mascotBody)"/>
        <path d="M-32 -31 Q-32 -35 -28 -35 L-6 -35 Q-1 -35 -1 -30.5 Q-1 -26 -6 -26 L-25 -26 Q-32 -26 -32 -31 Z" fill="#F4A77E" opacity="0.8"/>
        <path d="M-42 14 Q0 27 42 14 L42 18 Q42 30 30 30 L-30 30 Q-42 30 -42 18 Z" fill="#B5572F" opacity="0.45"/>
        <path d="M-19 -16 q6 -8 12 0" stroke="#2E2A33" stroke-width="3.2" fill="none" stroke-linecap="round"/>
        <path d="M7 -16 q6 -8 12 0" stroke="#2E2A33" stroke-width="3.2" fill="none" stroke-linecap="round"/>
        <path d="M-6 -4 Q0 3 6 -4 Q3 6 0 6 Q-3 6 -6 -4 Z" fill="#2E2A33"/>
        <circle cx="-26" cy="-4" r="4.5" fill="#F0A37F"/>
        <circle cx="26" cy="-4" r="4.5" fill="#F0A37F"/>
        <g transform="translate(0,15)" stroke="#FFF6F0" stroke-width="2.8" stroke-linecap="round" opacity="0.95">
          <path d="M0 -8 V8 M-8 0 H8 M-5.7 -5.7 L5.7 5.7 M5.7 -5.7 L-5.7 5.7"/>
        </g>
      </g>
    </svg>
  </div>
  <h1>$85,000!</h1>
  <p id="winMessage" class="tagline"></p>
  <p class="hint">Press <kbd>Space</kbd> to run it back</p>
</div>

<button id="muteBtn" title="Mute">&#x1F50A;</button>

<script src="js/world.js"></script>
<script src="js/art.js"></script>
<script src="js/audio.js"></script>
<script src="js/speech.js"></script>
<script src="js/main.js"></script>
</body>
</html>
```

- [ ] **Step 2: Create `css/style.css`**

```css
* { margin: 0; padding: 0; box-sizing: border-box; }

html, body { height: 100%; overflow: hidden; }

body {
  background: #1a1a2e;
  font-family: "Trebuchet MS", "Segoe UI", sans-serif;
}

#game { display: block; }

.overlay {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  text-align: center;
  color: #5b2d0e;
  background: rgba(255, 243, 233, 0.55);
  backdrop-filter: blur(3px);
  transition: opacity 0.3s;
}

.overlay.hidden { opacity: 0; pointer-events: none; }

.overlay h1 {
  font-size: clamp(40px, 8vw, 84px);
  letter-spacing: 1px;
  color: #7a3d12;
  text-shadow: 0 3px 0 rgba(255, 255, 255, 0.6);
}

.overlay h1 .vs { color: #d97757; font-style: italic; }

.tagline {
  font-size: clamp(16px, 2.4vw, 22px);
  max-width: 640px;
  line-height: 1.4;
}

.big {
  font-size: clamp(28px, 5vw, 48px);
  font-weight: 700;
  color: #d97757;
}

.hint { font-size: 15px; opacity: 0.75; }

kbd {
  background: #fff;
  border-radius: 6px;
  border: 1px solid #d9b18e;
  box-shadow: 0 2px 0 #d9b18e;
  padding: 2px 8px;
  font-family: inherit;
  font-weight: 700;
}

#muteBtn {
  position: fixed;
  bottom: 16px;
  right: 16px;
  z-index: 10;
  font-size: 20px;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.85);
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

#winMascot svg { width: clamp(120px, 18vw, 200px); height: auto; }
```

- [ ] **Step 3: Commit**

```bash
git add index.html css/style.css
git commit -m "feat: scaffold page shell, overlays, and styling"
```

---

### Task 2: world.js — player physics core (TDD)

**Files:**
- Create: `js/world.js`
- Test: `tests/world.test.js`

`world.js` is pure logic: no canvas, no DOM, no audio. It exports via `module.exports` under node and attaches `window.World` in the browser.

- [ ] **Step 1: Write the failing tests**

Create `tests/world.test.js`:

```js
'use strict';
const World = require('../js/world.js');

let fails = 0;
function ok(cond, msg) {
  if (cond) { console.log('ok - ' + msg); }
  else { fails++; console.error('FAIL - ' + msg); }
}
const input = (over) => Object.assign({ jumpPressed: false, jumpHeld: false }, over || {});
const mk = (opts) => World.createWorld(Object.assign({ seed: 42 }, opts || {}));

// --- physics ---------------------------------------------------------------

let w = mk();
ok(w.score === 0 && w.status === 'running', 'new world starts running with score 0');
ok(w.player.onGround === true && w.player.y === World.GROUND_Y, 'player starts on the ground');

w = mk();
World.update(w, 1 / 60, input({ jumpPressed: true, jumpHeld: true }), 960);
ok(!w.player.onGround && w.player.vy < 0, 'jump leaves the ground with upward velocity');
ok(w.events.includes('jump'), 'jump emits a jump event');

for (let i = 0; i < 240; i++) World.update(w, 1 / 60, input(), 960);
ok(w.player.onGround && w.player.y === World.GROUND_Y, 'gravity returns the player to the ground');

function apex(hold) {
  const w2 = mk();
  World.update(w2, 1 / 60, input({ jumpPressed: true, jumpHeld: hold }), 960);
  let minY = w2.player.y;
  for (let i = 0; i < 200 && !w2.player.onGround; i++) {
    World.update(w2, 1 / 60, input({ jumpHeld: hold }), 960);
    minY = Math.min(minY, w2.player.y);
  }
  return World.GROUND_Y - minY;
}
ok(apex(true) > apex(false) + 30, 'held jump rises noticeably higher than a tap');
ok(apex(true) > 64 + 40, 'held jump clears the tallest obstacle (64) with margin');

w = mk();
const before = w.distance;
World.update(w, 1 / 60, input(), 960);
ok(w.distance > before, 'world scrolls forward each update');
ok(w.speed >= World.BASE_SPEED && w.speed <= World.MAX_SPEED, 'speed stays within [BASE_SPEED, MAX_SPEED]');

// --- summary ----------------------------------------------------------------
if (fails) { console.error(fails + ' test(s) failed'); process.exit(1); }
console.log('All world tests passed.');
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node tests/world.test.js`
Expected: FAIL — `Error: Cannot find module '../js/world.js'`

- [ ] **Step 3: Create `js/world.js` with the physics core**

```js
// js/world.js — pure game logic. No canvas, no DOM, no audio.
// Plain script in the browser (window.World); module.exports under node for tests.
(function (root) {
  'use strict';

  // --- virtual coordinate system --------------------------------------------
  const VIRTUAL_H = 420;      // renderer scales the canvas so this is the height
  const GROUND_Y = 360;       // y of the ground line (player feet)
  const PLAYER_X = 110;       // player's fixed screen x

  // --- physics ---------------------------------------------------------------
  const GRAVITY = 2400;
  const HOLD_GRAVITY = 1500;  // gentler gravity while rising with jump held
  const JUMP_VY = -880;

  // --- pacing ----------------------------------------------------------------
  const BASE_SPEED = 330;     // px/s
  const MAX_SPEED = 620;
  const RAMP = 1.15;          // px/s gained per second of running

  const TOKEN_VALUE = 1000;
  const DEFAULT_GOAL = 85000;

  const OBSTACLES = {
    rockS:  { w: 44, h: 36 },
    rockL:  { w: 62, h: 56 },
    cactus: { w: 34, h: 64 },
    roller: { w: 40, h: 40, vx: -130 },  // rolls toward the player
  };
  const OBSTACLE_KEYS = ['rockS', 'rockL', 'cactus', 'roller'];

  // Deterministic RNG so tests can replay runs.
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function minObstacleGap(speed) {
    return speed * 0.95 + 240;
  }

  function aabbOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
           a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function playerBox(p) {
    // forgiving: slimmer than the sprite
    return { x: PLAYER_X - 12, y: p.y - 56, w: 24, h: 56 };
  }

  function obstacleBox(o) {
    return { x: o.x + 6, y: o.y + 5, w: o.w - 12, h: o.h - 5 };
  }

  function tokenBox(t) {
    return { x: t.x - 14, y: t.y - 14, w: 28, h: 28 };
  }

  function createWorld(opts) {
    opts = opts || {};
    const seed = opts.seed === undefined
      ? ((Date.now() ^ (Math.random() * 1e9)) >>> 0)
      : opts.seed;
    return {
      goal: opts.goal || DEFAULT_GOAL,
      rng: mulberry32(seed),
      time: 0,
      speed: BASE_SPEED,
      distance: 0,            // world-space camera x
      score: 0,
      status: 'running',      // 'running' | 'dead' | 'won'
      deathTimer: 0,
      winTimer: 0,
      dustAcc: 0,
      player: {
        x: PLAYER_X, y: GROUND_Y, vy: 0,
        onGround: true, runPhase: 0, landTimer: 0,
      },
      obstacles: [],          // {type, x(world), y(top), w, h, vx, roll}
      tokens: [],             // {kind:'coin'|'mascot', x(world), y(center), bobSeed}
      particles: [],          // {x(world), y, vx, vy, grav, life, spin, vspin, size, color, kind}
      popups: [],             // {x(world), y, life}
      nextObstacleX: 900,     // world-space spawn cursors
      nextTokenX: 520,
      events: [],
    };
  }

  function update(world, dt, input, viewW) {
    world.events.length = 0;

    if (world.status === 'dead') {
      world.deathTimer += dt;
      world.player.vy += GRAVITY * dt;
      world.player.y += world.player.vy * dt;
      updateParticles(world, dt);
      return;
    }
    if (world.status === 'won') {
      world.winTimer += dt;
      updateParticles(world, dt);
      return;
    }

    world.time += dt;
    world.speed = Math.min(MAX_SPEED, BASE_SPEED + RAMP * world.time);
    world.distance += world.speed * dt;

    const p = world.player;
    if (input.jumpPressed && p.onGround) {
      p.vy = JUMP_VY;
      p.onGround = false;
      world.events.push('jump');
    }
    if (!p.onGround) {
      const g = (input.jumpHeld && p.vy < 0) ? HOLD_GRAVITY : GRAVITY;
      p.vy += g * dt;
      p.y += p.vy * dt;
      if (p.y >= GROUND_Y) {
        p.y = GROUND_Y;
        p.vy = 0;
        p.onGround = true;
        p.landTimer = 0.12;
        world.events.push('land');
      }
    } else {
      p.runPhase += dt * (world.speed / 26);
      if (p.landTimer > 0) p.landTimer -= dt;
    }

    updateParticles(world, dt);
  }

  function updateParticles(world, dt) {
    for (const q of world.particles) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vy += q.grav * dt;
      q.spin += q.vspin * dt;
      q.life -= dt;
    }
    world.particles = world.particles.filter(q => q.life > 0);
    for (const u of world.popups) { u.y -= 55 * dt; u.life -= dt * 0.9; }
    world.popups = world.popups.filter(u => u.life > 0);
  }

  const World = {
    VIRTUAL_H, GROUND_Y, PLAYER_X,
    BASE_SPEED, MAX_SPEED, JUMP_VY, GRAVITY, HOLD_GRAVITY, TOKEN_VALUE,
    OBSTACLES, OBSTACLE_KEYS,
    createWorld, update, aabbOverlap, minObstacleGap,
    playerBox, obstacleBox, tokenBox,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = World;
  else root.World = World;
})(typeof window !== 'undefined' ? window : globalThis);
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node tests/world.test.js`
Expected: PASS — every line starts with `ok -`, ends with `All world tests passed.`

- [ ] **Step 5: Commit**

```bash
git add js/world.js tests/world.test.js
git commit -m "feat: world physics core with deterministic RNG (TDD)"
```

---

### Task 3: world.js — spawning, collision, scoring, win/death (TDD)

**Files:**
- Modify: `js/world.js`
- Test: `tests/world.test.js`

- [ ] **Step 1: Append the failing tests**

In `tests/world.test.js`, insert the following block **immediately above** the `// --- summary` line:

```js
// --- spawning ----------------------------------------------------------------

w = mk();
World.update(w, 1 / 60, input(), 20000);   // huge viewport forces many spawns
ok(w.obstacles.length > 10, 'obstacles spawn ahead of the camera');
ok(w.tokens.length > 10, 'tokens spawn ahead of the camera');
let gapsOk = true;
for (let i = 0; i + 1 < w.obstacles.length; i++) {
  const gap = w.obstacles[i + 1].x - (w.obstacles[i].x + w.obstacles[i].w);
  if (gap < World.minObstacleGap(World.BASE_SPEED) - 5) gapsOk = false;
}
ok(gapsOk, 'every obstacle gap is clearable at spawn-time speed');
ok(w.obstacles.every(o => o.h <= 64), 'no obstacle is taller than 64');
ok(w.tokens.every(t => t.y < World.GROUND_Y - 30), 'tokens float above the ground line');

const wA = World.createWorld({ seed: 7 });
const wB = World.createWorld({ seed: 7 });
World.update(wA, 1 / 60, input(), 5000);
World.update(wB, 1 / 60, input(), 5000);
ok(JSON.stringify(wA.obstacles) === JSON.stringify(wB.obstacles), 'same seed spawns identical obstacles');

// --- collision / scoring ------------------------------------------------------

w = mk();
w.obstacles.push({ type: 'rockL', x: w.distance + World.PLAYER_X - 10, y: World.GROUND_Y - 56, w: 62, h: 56, vx: 0, roll: 0 });
World.update(w, 1 / 60, input(), 960);
ok(w.status === 'dead', 'hitting an obstacle kills the run');
ok(w.events.includes('die'), 'death emits a die event');

w = mk();
w.tokens.push({ kind: 'coin', x: w.distance + World.PLAYER_X, y: World.GROUND_Y - 40, bobSeed: 0 });
World.update(w, 1 / 60, input(), 960);
ok(w.score === 1000, 'collecting a token adds $1,000');
ok(w.events.includes('pickup'), 'pickup emits a pickup event');
ok(w.popups.length === 1, 'pickup spawns a +$1,000 popup');
ok(w.particles.length > 0, 'pickup spawns sparkle particles');

w = mk({ goal: 2000 });
w.tokens.push({ kind: 'coin', x: w.distance + World.PLAYER_X, y: World.GROUND_Y - 40, bobSeed: 0 });
World.update(w, 1 / 60, input(), 960);
ok(w.status === 'running' && w.score === 1000, 'first token does not win a $2,000 goal');
w.tokens.push({ kind: 'mascot', x: w.distance + World.PLAYER_X, y: World.GROUND_Y - 40, bobSeed: 0 });
World.update(w, 1 / 60, input(), 960);
ok(w.status === 'won' && w.events.includes('win'), 'reaching the goal wins the game');
```

- [ ] **Step 2: Run tests to verify the new ones fail**

Run: `node tests/world.test.js`
Expected: FAIL — spawning assertions fail (`obstacles spawn ahead of the camera` etc.) because `update` never spawns or collides yet. The Task 2 physics tests still pass.

- [ ] **Step 3: Implement spawning, collision, and scoring**

In `js/world.js`, insert these functions **immediately above** `function updateParticles`:

```js
  function spawnObstacles(world, viewW) {
    while (world.nextObstacleX < world.distance + viewW + 300) {
      const type = OBSTACLE_KEYS[Math.floor(world.rng() * OBSTACLE_KEYS.length)];
      const def = OBSTACLES[type];
      world.obstacles.push({
        type, x: world.nextObstacleX, y: GROUND_Y - def.h,
        w: def.w, h: def.h, vx: def.vx || 0, roll: 0,
      });
      const gap = minObstacleGap(world.speed) * (1 + world.rng() * 1.3);
      world.nextObstacleX += def.w + gap;
      if (type === 'roller') world.nextObstacleX += 280; // rollers close distance on their own
    }
  }

  function spawnTokens(world, viewW) {
    while (world.nextTokenX < world.distance + viewW + 300) {
      const count = 1 + Math.floor(world.rng() * 3);          // 1–3 in a row
      const kind = world.rng() < 0.25 ? 'mascot' : 'coin';
      let x = world.nextTokenX;
      for (let i = 0; i < count; i++) {
        const nearObstacle = world.obstacles.some(o => Math.abs((o.x + o.w / 2) - x) < 150);
        const baseY = nearObstacle
          ? GROUND_Y - 175                                     // on the jump line over the obstacle
          : (world.rng() < 0.6 ? GROUND_Y - 48 : GROUND_Y - 130);
        const arc = (count === 3 && i === 1) ? -26 : 0;        // slight arc for triples
        world.tokens.push({ kind, x, y: baseY + arc, bobSeed: world.rng() * Math.PI * 2 });
        x += 58;
      }
      world.nextTokenX = x + 420 + world.rng() * 480;
    }
  }

  function spawnSparkle(world, x, y) {
    for (let i = 0; i < 12; i++) {
      const a = world.rng() * Math.PI * 2;
      const s = 60 + world.rng() * 160;
      world.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
        grav: 220, life: 0.45 + world.rng() * 0.3, spin: 0, vspin: 0,
        size: 2.5 + world.rng() * 2.5,
        color: world.rng() < 0.5 ? '#FFD9A8' : '#D97757',
        kind: 'spark',
      });
    }
  }

  function spawnConfetti(world, viewW) {
    if (world.particles.length > 160) return;
    const COLORS = ['#D97757', '#FFD9A8', '#6E4D66', '#5E8C5A', '#FFF6F0'];
    for (let i = 0; i < 4; i++) {
      world.particles.push({
        x: world.distance + world.rng() * viewW, y: -10,
        vx: (world.rng() - 0.5) * 60, vy: 80 + world.rng() * 120,
        grav: 30, life: 2.4 + world.rng() * 1.4,
        spin: world.rng() * Math.PI, vspin: (world.rng() - 0.5) * 8,
        size: 5 + world.rng() * 5,
        color: COLORS[Math.floor(world.rng() * COLORS.length)],
        kind: 'confetti',
      });
    }
  }
```

Then **replace the entire `update` function** with:

```js
  function update(world, dt, input, viewW) {
    world.events.length = 0;

    if (world.status === 'dead') {
      world.deathTimer += dt;
      world.player.vy += GRAVITY * dt;
      world.player.y += world.player.vy * dt;
      updateParticles(world, dt);
      return;
    }
    if (world.status === 'won') {
      world.winTimer += dt;
      spawnConfetti(world, viewW);
      updateParticles(world, dt);
      return;
    }

    world.time += dt;
    world.speed = Math.min(MAX_SPEED, BASE_SPEED + RAMP * world.time);
    world.distance += world.speed * dt;

    const p = world.player;
    if (input.jumpPressed && p.onGround) {
      p.vy = JUMP_VY;
      p.onGround = false;
      world.events.push('jump');
    }
    if (!p.onGround) {
      const g = (input.jumpHeld && p.vy < 0) ? HOLD_GRAVITY : GRAVITY;
      p.vy += g * dt;
      p.y += p.vy * dt;
      if (p.y >= GROUND_Y) {
        p.y = GROUND_Y;
        p.vy = 0;
        p.onGround = true;
        p.landTimer = 0.12;
        world.events.push('land');
      }
    } else {
      p.runPhase += dt * (world.speed / 26);
      if (p.landTimer > 0) p.landTimer -= dt;
      world.dustAcc += dt;
      if (world.dustAcc > 0.09) {
        world.dustAcc = 0;
        world.particles.push({
          x: world.distance + PLAYER_X - 14, y: GROUND_Y - 3,
          vx: -40, vy: -30 - world.rng() * 30,
          grav: 60, life: 0.35, spin: 0, vspin: 0,
          size: 3 + world.rng() * 2, color: 'rgba(200,140,90,0.5)', kind: 'spark',
        });
      }
    }

    spawnObstacles(world, viewW);
    spawnTokens(world, viewW);

    // rollers move on their own; drop everything behind the camera
    for (const o of world.obstacles) {
      if (o.vx) { o.x += o.vx * dt; o.roll += dt * 6; }
    }
    world.obstacles = world.obstacles.filter(o => o.x + o.w > world.distance - 100);
    world.tokens = world.tokens.filter(t => t.x > world.distance - 100);

    // collisions: player box converted to world space
    const pb = playerBox(p);
    pb.x += world.distance;
    for (const o of world.obstacles) {
      if (aabbOverlap(pb, obstacleBox(o))) {
        world.status = 'dead';
        p.vy = -420;                       // bounce into the tumble
        world.events.push('die');
        return;
      }
    }

    for (const t of world.tokens) {
      if (!t.collected && aabbOverlap(pb, tokenBox(t))) {
        t.collected = true;
        world.score += TOKEN_VALUE;
        world.events.push('pickup');
        spawnSparkle(world, t.x, t.y);
        world.popups.push({ x: t.x, y: t.y - 22, life: 1 });
        if (world.score >= world.goal) {
          world.status = 'won';
          world.events.push('win');
          return;
        }
      }
    }
    world.tokens = world.tokens.filter(t => !t.collected);

    updateParticles(world, dt);
  }
```

Note: the dust-puff branch above replaces the plain `p.runPhase += ...` else-branch from Task 2 — make sure there is only one `else` block for the on-ground case.

- [ ] **Step 4: Run tests to verify everything passes**

Run: `node tests/world.test.js`
Expected: PASS — all lines `ok -`, ends `All world tests passed.`

- [ ] **Step 5: Commit**

```bash
git add js/world.js tests/world.test.js
git commit -m "feat: spawning, collision, scoring, win/death logic (TDD)"
```

---

### Task 4: art.js — all rendering

**Files:**
- Create: `js/art.js`

Pure rendering: reads world state, never mutates it. Quality bar is the approved brainstorm mockups (gradient desert, parallax dunes, detailed Kate, glowing collectibles). Browser-only code — verified by `node --check` (syntax) here and visually in Task 5.

- [ ] **Step 1: Create `js/art.js` — helpers, background, ground**

```js
// js/art.js — all canvas rendering. Reads world state, never mutates it.
// Virtual coords: World.VIRTUAL_H high, ground at World.GROUND_Y.
(function (root) {
  'use strict';

  const ORANGE = '#D97757';
  const SKIN = '#F6DCC6', HAIR = '#262129', HAIR_HI = '#4A4154',
        TOP = '#26222B', SKIRT = '#6E4D66', LEG = '#5C4458',
        BOOT = '#2E2A33', EYE = '#3E5C50', METAL = '#C9CDD3', CHOKER = '#7A2B33';

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function dot(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (n >> 16) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function drawStarburst(ctx, x, y, r, color, lw) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 4) * i;
      ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(-Math.cos(a) * r, -Math.sin(a) * r);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawBackground(ctx, viewW, camX, time) {
    const H = World.VIRTUAL_H;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#FFF3E9');
    sky.addColorStop(0.65, '#FBD9BC');
    sky.addColorStop(1, '#F6C39A');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, viewW, H);

    const sunX = viewW * 0.8, sunY = 84;
    const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 90);
    halo.addColorStop(0, 'rgba(255,217,168,0.95)');
    halo.addColorStop(1, 'rgba(255,201,135,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 90, sunY - 90, 180, 180);
    ctx.fillStyle = '#FFCE96';
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();

    drawClouds(ctx, viewW, camX, time);
    drawDunes(ctx, viewW, camX * 0.25, 250, 60, '#F0B186', '#E8A172');
    drawDunes(ctx, viewW, camX * 0.5, 292, 42, '#E0905C', '#D5824D');
  }

  function blobCloud(ctx, x, y, s) {
    ctx.beginPath();
    ctx.ellipse(x, y, 44 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 30 * s, y - 8 * s, 26 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawClouds(ctx, viewW, camX, time) {
    ctx.fillStyle = 'rgba(255,239,224,0.85)';
    const SPAN = 520;
    const off = (camX * 0.12 + time * 6) % SPAN;
    for (let x = -off; x < viewW + 80; x += SPAN) {
      blobCloud(ctx, x + 60, 64, 1);
      blobCloud(ctx, x + 320, 110, 0.7);
    }
  }

  function drawDunes(ctx, viewW, off, baseY, amp, c1, c2) {
    const H = World.VIRTUAL_H;
    const WAVE = 300;
    const g = ctx.createLinearGradient(0, baseY - amp, 0, H);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    const shift = off % WAVE;
    ctx.moveTo(-shift - WAVE, baseY);
    for (let x = -shift - WAVE; x < viewW + WAVE; x += WAVE) {
      ctx.quadraticCurveTo(x + WAVE / 2, baseY - amp, x + WAVE, baseY);
    }
    ctx.lineTo(viewW + WAVE * 2, H);
    ctx.lineTo(-WAVE * 2, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround(ctx, viewW, camX) {
    const H = World.VIRTUAL_H, GY = World.GROUND_Y;
    const g = ctx.createLinearGradient(0, GY, 0, H);
    g.addColorStop(0, '#C9763F');
    g.addColorStop(1, '#B5662F');
    ctx.fillStyle = g;
    ctx.fillRect(0, GY, viewW, H - GY);

    ctx.strokeStyle = 'rgba(163,90,40,0.55)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const SPAN = 180;
    const off = camX % SPAN;
    ctx.beginPath();
    for (let x = -off; x < viewW; x += SPAN) {
      const k = Math.round((x + camX) / SPAN);
      const y = GY + 14 + (((k % 3) + 3) % 3) * 11;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 26, y);
    }
    ctx.stroke();
  }
```

(Leave the IIFE open — the next steps append to this file. The closing lines come in Step 4.)

- [ ] **Step 2: Append Kate (run/jump/dead poses)**

Append to `js/art.js`:

```js
  // pose: 'run' | 'jump' | 'dead' | 'idle'
  function drawKate(ctx, x, footY, phase, pose, deathTimer, squash) {
    ctx.save();
    ctx.translate(x, footY);

    if (pose !== 'dead') {
      ctx.fillStyle = 'rgba(142,74,27,0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 26, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (pose === 'dead') {
      ctx.translate(0, -34);
      ctx.rotate(Math.min(deathTimer * 7, Math.PI * 0.55));
      ctx.translate(0, 34);
    }

    const run = pose === 'run';
    const swing = run ? Math.sin(phase) : 0;
    const bob = run ? Math.abs(Math.cos(phase)) * 3 : 0;
    const sq = squash || 0;
    ctx.scale(1 + sq * 0.8, 1 - sq * 0.8);
    ctx.translate(0, -bob);

    const hipY = -34, shoulderY = -62;

    drawArm(ctx, -swing * 0.9, shoulderY, true);
    drawLeg(ctx, -swing, hipY, pose, true);

    // skirt
    ctx.fillStyle = SKIRT;
    ctx.beginPath();
    ctx.moveTo(-13, -40);
    ctx.lineTo(13, -40);
    ctx.lineTo(17, -24);
    ctx.quadraticCurveTo(0, -18, -17, -24);
    ctx.closePath();
    ctx.fill();

    // torso: black top with lace-hem hint
    ctx.fillStyle = TOP;
    roundRectPath(ctx, -13, shoulderY - 2, 26, 28, 6);
    ctx.fill();
    ctx.strokeStyle = '#3C3545';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, -40);
    ctx.quadraticCurveTo(-6, -37, -2, -40);
    ctx.quadraticCurveTo(3, -37, 7, -40);
    ctx.quadraticCurveTo(10, -38, 11, -40);
    ctx.stroke();

    drawLeg(ctx, swing, hipY, pose, false);
    drawArm(ctx, swing * 0.9, shoulderY, false);

    // neck + choker
    ctx.fillStyle = SKIN;
    ctx.fillRect(-4, shoulderY - 8, 8, 8);
    ctx.fillStyle = CHOKER;
    roundRectPath(ctx, -5.5, shoulderY - 7, 11, 4, 2);
    ctx.fill();

    drawHead(ctx, shoulderY - 8, pose);

    ctx.restore();
  }

  function drawLeg(ctx, swing, hipY, pose, back) {
    const a = pose === 'jump' ? -0.9 + (back ? 0.35 : 0) : swing * 0.7;
    ctx.save();
    ctx.translate(back ? -4 : 4, hipY + 6);
    ctx.rotate(a);
    ctx.fillStyle = back ? shade(LEG, -16) : LEG;
    roundRectPath(ctx, -5, 0, 10, 28, 5);
    ctx.fill();
    ctx.fillStyle = back ? shade(BOOT, -10) : BOOT;
    roundRectPath(ctx, -6, 26, 13, 9, 4);
    ctx.fill();
    ctx.restore();
  }

  function drawArm(ctx, angle, shoulderY, back) {
    ctx.save();
    ctx.translate(back ? -10 : 10, shoulderY + 4);
    ctx.rotate(angle);
    ctx.fillStyle = back ? shade(TOP, 22) : TOP;
    roundRectPath(ctx, -4.5, -2, 9, 22, 4.5);
    ctx.fill();
    ctx.fillStyle = SKIN;
    dot(ctx, 0, 22, 4);
    ctx.restore();
  }

  function drawHead(ctx, neckTop, pose) {
    const cy = neckTop - 10;
    ctx.save();
    ctx.translate(0, cy);

    // face
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.ellipse(1, 0, 12, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // bob: crown + sides
    ctx.fillStyle = HAIR;
    ctx.beginPath();
    ctx.moveTo(-13, 2);
    ctx.quadraticCurveTo(-15, -14, 0, -14.5);
    ctx.quadraticCurveTo(14, -14, 13, 0);
    ctx.quadraticCurveTo(13.5, 6, 10, 8);
    ctx.quadraticCurveTo(12, -6, 1, -8);
    ctx.quadraticCurveTo(-9, -8, -9, 4);
    ctx.quadraticCurveTo(-9, 8, -7, 10);
    ctx.quadraticCurveTo(-13, 7, -13, 2);
    ctx.closePath();
    ctx.fill();
    // bangs
    ctx.beginPath();
    ctx.moveTo(-9, -4);
    ctx.quadraticCurveTo(-4, -10, 3, -9);
    ctx.quadraticCurveTo(9, -8, 11, -3);
    ctx.quadraticCurveTo(6, -6, 0, -5.5);
    ctx.quadraticCurveTo(-5, -5, -9, -1);
    ctx.closePath();
    ctx.fill();
    // highlight streak
    ctx.strokeStyle = HAIR_HI;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -11);
    ctx.quadraticCurveTo(0, -13.5, 7, -12);
    ctx.stroke();

    if (pose === 'dead') {
      ctx.strokeStyle = EYE;
      ctx.lineWidth = 1.8;
      for (const ex of [-4, 5]) {
        ctx.beginPath();
        ctx.moveTo(ex - 2, -2); ctx.lineTo(ex + 2, 2);
        ctx.moveTo(ex + 2, -2); ctx.lineTo(ex - 2, 2);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = EYE;
      ctx.beginPath(); ctx.ellipse(-4, 0, 1.8, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(5, 0, 1.8, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#B06A52';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-1, 6.5);
      ctx.quadraticCurveTo(1.5, 8.2, 4, 6.5);
      ctx.stroke();
    }

    // piercings: brow, nose, lip, ear ring
    ctx.fillStyle = METAL;
    dot(ctx, 7.5, -4.5, 1);
    dot(ctx, 2.5, 3.5, 0.9);
    dot(ctx, 0.5, 8, 0.9);
    dot(ctx, -11, 2, 1.2);

    ctx.restore();
  }
```

- [ ] **Step 3: Append obstacles, tokens, and the mascot**

Append to `js/art.js`:

```js
  function drawObstacle(ctx, o, screenX) {
    const x = screenX, y = o.y;
    ctx.save();
    ctx.fillStyle = 'rgba(142,74,27,0.35)';
    ctx.beginPath();
    ctx.ellipse(x + o.w / 2, World.GROUND_Y + 3, o.w * 0.62, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (o.type === 'cactus') {
      ctx.fillStyle = '#5E8C5A';
      roundRectPath(ctx, x + o.w * 0.32, y, o.w * 0.36, o.h, 8); ctx.fill();
      roundRectPath(ctx, x, y + o.h * 0.25, o.w * 0.26, o.h * 0.3, 6); ctx.fill();
      ctx.fillStyle = '#527E4F';
      roundRectPath(ctx, x + o.w * 0.74, y + o.h * 0.35, o.w * 0.26, o.h * 0.26, 6); ctx.fill();
      ctx.strokeStyle = '#4C7349';
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(x + o.w * 0.45, y + 8); ctx.lineTo(x + o.w * 0.45, y + o.h - 6);
      ctx.moveTo(x + o.w * 0.56, y + 6); ctx.lineTo(x + o.w * 0.56, y + o.h - 4);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      const cx = x + o.w / 2, cy = y + o.h / 2;
      ctx.save();
      if (o.type === 'roller') {
        ctx.translate(cx, cy);
        ctx.rotate(o.roll);
        ctx.translate(-cx, -cy);
      }
      const g = ctx.createLinearGradient(x, y, x + o.w * 0.6, y + o.h);
      g.addColorStop(0, '#A89B93');
      g.addColorStop(1, '#7E726B');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x + o.w * 0.08, y + o.h * 0.75);
      ctx.quadraticCurveTo(x - o.w * 0.04, y + o.h * 0.2, x + o.w * 0.4, y + o.h * 0.05);
      ctx.quadraticCurveTo(x + o.w * 0.85, y - o.h * 0.08, x + o.w * 0.97, y + o.h * 0.45);
      ctx.quadraticCurveTo(x + o.w * 1.02, y + o.h * 0.85, x + o.w * 0.7, y + o.h * 0.97);
      ctx.quadraticCurveTo(x + o.w * 0.25, y + o.h * 1.05, x + o.w * 0.08, y + o.h * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(194,182,174,0.7)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + o.w * 0.28, y + o.h * 0.22);
      ctx.quadraticCurveTo(x + o.w * 0.5, y + o.h * 0.1, x + o.w * 0.68, y + o.h * 0.16);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(102,91,85,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + o.w * 0.45, y + o.h * 0.5);
      ctx.lineTo(x + o.w * 0.62, y + o.h * 0.65);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawMascot(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);

    ctx.fillStyle = ORANGE;
    ctx.save(); ctx.translate(-46, 0); ctx.rotate(0.35);
    ctx.beginPath(); ctx.ellipse(0, 0, 7, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(46, 0); ctx.rotate(-0.35);
    ctx.beginPath(); ctx.ellipse(0, 0, 7, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#B5572F';
    ctx.beginPath(); ctx.ellipse(-17, 32, 9, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(17, 32, 9, 5.5, 0, 0, Math.PI * 2); ctx.fill();

    const body = ctx.createLinearGradient(0, -40, 0, 30);
    body.addColorStop(0, '#E8895F');
    body.addColorStop(1, '#CE6A42');
    ctx.fillStyle = body;
    roundRectPath(ctx, -42, -40, 84, 70, 16);
    ctx.fill();
    ctx.fillStyle = 'rgba(244,167,126,0.8)';
    roundRectPath(ctx, -32, -35, 31, 9, 4.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(181,87,47,0.45)';
    roundRectPath(ctx, -42, 14, 84, 16, 14);
    ctx.fill();

    ctx.fillStyle = '#FFF8F2';
    ctx.beginPath(); ctx.ellipse(-13, -14, 7.5, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(13, -14, 7.5, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2E2A33';
    ctx.beginPath(); ctx.ellipse(-11.3, -12, 3.6, 4.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(14.7, -12, 3.6, 4.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFF';
    dot(ctx, -10, -14.5, 1.3);
    dot(ctx, 16, -14.5, 1.3);
    ctx.strokeStyle = '#2E2A33';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.quadraticCurveTo(0, 1, 4, -2);
    ctx.stroke();
    ctx.fillStyle = '#F0A37F';
    dot(ctx, -26, -4, 4.5);
    dot(ctx, 26, -4, 4.5);
    drawStarburst(ctx, 0, 13, 8, '#FFF6F0', 2.8);

    ctx.restore();
  }

  function drawToken(ctx, t, screenX, time) {
    const y = t.y + Math.sin(time * 3 + t.bobSeed) * 5;
    const x = screenX;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 30);
    glow.addColorStop(0, 'rgba(255,179,136,0.9)');
    glow.addColorStop(1, 'rgba(255,179,136,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 30, y - 30, 60, 60);

    if (t.kind === 'coin') {
      ctx.fillStyle = ORANGE;
      ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#C2643F';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,163,127,0.8)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(x, y, 11.5, 0, Math.PI * 2); ctx.stroke();
      drawStarburst(ctx, x, y, 8, '#FFF6F0', 2.4);
    } else {
      drawMascot(ctx, x, y, 0.42);
    }
  }
```

- [ ] **Step 4: Append particles, HUD, render(), and close the module**

Append to `js/art.js`:

```js
  function drawParticles(ctx, world, camX) {
    for (const q of world.particles) {
      const x = q.x - camX;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, q.life * 2));
      ctx.fillStyle = q.color;
      if (q.kind === 'confetti') {
        ctx.translate(x, q.y);
        ctx.rotate(q.spin);
        ctx.fillRect(-q.size / 2, -q.size / 4, q.size, q.size / 2);
      } else {
        ctx.beginPath();
        ctx.arc(x, q.y, q.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '700 17px "Trebuchet MS", sans-serif';
    for (const u of world.popups) {
      ctx.globalAlpha = Math.max(0, u.life);
      ctx.fillStyle = '#7A3D12';
      ctx.fillText('+$1,000', u.x - camX, u.y);
    }
    ctx.restore();
  }

  function drawHUD(ctx, viewW, score, goal) {
    ctx.save();
    ctx.textBaseline = 'middle';

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    roundRectPath(ctx, 16, 14, 158, 36, 18);
    ctx.fill();
    ctx.fillStyle = ORANGE;
    dot(ctx, 38, 32, 11);
    drawStarburst(ctx, 38, 32, 6, '#FFF', 1.8);
    ctx.fillStyle = '#7A3D12';
    ctx.font = '700 19px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('$' + score.toLocaleString('en-US'), 56, 33);

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    roundRectPath(ctx, viewW - 170, 14, 154, 36, 18);
    ctx.fill();
    ctx.fillStyle = '#B5662F';
    ctx.font = '700 13px "Trebuchet MS", sans-serif';
    ctx.fillText('GOAL  $' + goal.toLocaleString('en-US'), viewW - 154, 33);

    const barW = Math.min(360, viewW - 380);
    if (barW > 80) {
      const bx = (viewW - barW) / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      roundRectPath(ctx, bx, 24, barW, 14, 7);
      ctx.fill();
      const f = Math.max(0.04, Math.min(1, score / goal));
      ctx.fillStyle = ORANGE;
      roundRectPath(ctx, bx, 24, barW * f, 14, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  function render(ctx, world, viewW, shake, time) {
    const camX = world.distance;
    ctx.save();
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    drawBackground(ctx, viewW, camX, time);
    drawGround(ctx, viewW, camX);

    for (const t of world.tokens) {
      const sx = t.x - camX;
      if (sx > -60 && sx < viewW + 60) drawToken(ctx, t, sx, time);
    }
    for (const o of world.obstacles) {
      const sx = o.x - camX;
      if (sx > -120 && sx < viewW + 120) drawObstacle(ctx, o, sx);
    }

    const p = world.player;
    const pose = world.status === 'dead' ? 'dead'
      : world.status === 'won' ? 'idle'
      : p.onGround ? 'run' : 'jump';
    const squash = (p.onGround && p.landTimer > 0) ? p.landTimer : 0;
    drawKate(ctx, p.x, p.y, p.runPhase, pose, world.deathTimer, squash);

    drawParticles(ctx, world, camX);
    drawHUD(ctx, viewW, world.score, world.goal);
    ctx.restore();
  }

  root.Art = { render };
})(window);
```

- [ ] **Step 5: Syntax check**

Run: `node --check js/art.js`
Expected: no output (exit 0). (`node --check` only parses — `window` being undefined in node is fine.)

- [ ] **Step 6: Commit**

```bash
git add js/art.js
git commit -m "feat: full canvas rendering - scene, Kate, obstacles, tokens, HUD"
```

---

### Task 5: main.js — game loop, input, state machine (playable, silent)

**Files:**
- Create: `js/main.js`

`main.js` calls `AudioEngine`/`Speech` only behind `window.X` guards, so the game is fully playable before Tasks 6–7 exist (the script 404s are harmless).

- [ ] **Step 1: Create `js/main.js`**

```js
// js/main.js — boot, input, state machine, game loop.
(function () {
  'use strict';

  const WIN_MESSAGE =
    "KATE! That's $85,000 in Claude tokens. " +
    "Still want to make games like it's 2005… or should we talk?";

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const overlays = {
    title: document.getElementById('overlay-title'),
    gameover: document.getElementById('overlay-gameover'),
    win: document.getElementById('overlay-win'),
  };
  const finalScoreEl = document.getElementById('finalScore');
  const bestScoreEl = document.getElementById('bestScore');
  const winMessageEl = document.getElementById('winMessage');
  const muteBtn = document.getElementById('muteBtn');

  winMessageEl.textContent = WIN_MESSAGE;

  // ?goal=5000 shortens the run for testing the win path
  const goalParam = parseInt(new URLSearchParams(location.search).get('goal'), 10);
  const GOAL = goalParam > 0 ? goalParam : 85000;

  const BEST_KEY = 'kateClaude.best';

  let state = 'title';            // title | running | gameover | win
  let world = World.createWorld({ goal: GOAL });
  let viewW = 960;
  let scale = 1;
  let shake = 0;
  let lastT = 0;
  let restartLockUntil = 0;
  const input = { jumpPressed: false, jumpHeld: false };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    scale = canvas.height / World.VIRTUAL_H;
    viewW = canvas.width / scale;
  }
  window.addEventListener('resize', resize);
  resize();

  function show(name) {
    for (const k in overlays) {
      overlays[k].classList.toggle('hidden', k !== name);
    }
  }

  function readBest() {
    try { return parseInt(localStorage.getItem(BEST_KEY), 10) || 0; }
    catch (e) { return 0; }
  }

  function writeBest(score) {
    try {
      if (score > readBest()) localStorage.setItem(BEST_KEY, String(score));
    } catch (e) { /* private browsing: best score just doesn't persist */ }
  }

  function startRun() {
    world = World.createWorld({ goal: GOAL });
    state = 'running';
    shake = 0;
    show(null);
    if (window.AudioEngine) AudioEngine.start();
    if (window.Speech) Speech.start();
  }

  function action() {
    if (state === 'title') {
      startRun();
    } else if (state === 'running') {
      input.jumpPressed = true;
      input.jumpHeld = true;
    } else if (performance.now() > restartLockUntil) {
      startRun();
    }
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (!e.repeat) action();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') input.jumpHeld = false;
  });
  document.addEventListener('pointerdown', (e) => {
    if (e.target === muteBtn) return;
    action();
  });
  window.addEventListener('pointerup', () => { input.jumpHeld = false; });

  if (window.Speech && window.AudioEngine) {
    Speech.onDuck = (on) => AudioEngine.duck(on);
  }

  muteBtn.addEventListener('click', () => {
    const m = !(window.AudioEngine && AudioEngine.isMuted());
    if (window.AudioEngine) AudioEngine.setMuted(m);
    if (window.Speech) Speech.setMuted(m);
    muteBtn.textContent = m ? '\u{1F507}' : '\u{1F50A}';
  });

  function handleEvents(events) {
    for (const ev of events) {
      if (ev === 'jump') {
        if (window.AudioEngine) AudioEngine.jump();
      } else if (ev === 'pickup') {
        if (window.AudioEngine) AudioEngine.pickup();
      } else if (ev === 'die') {
        shake = 16;
        if (window.AudioEngine) AudioEngine.die();
        if (window.Speech) Speech.stop();
        writeBest(world.score);
        finalScoreEl.textContent = '$' + world.score.toLocaleString('en-US');
        bestScoreEl.textContent = 'Best: $' + readBest().toLocaleString('en-US');
        state = 'gameover';
        restartLockUntil = performance.now() + 700;
        // let the tumble read before the overlay drops in
        setTimeout(() => { if (state === 'gameover') show('gameover'); }, 650);
      } else if (ev === 'win') {
        if (window.AudioEngine) AudioEngine.win();
        if (window.Speech) Speech.stop();
        writeBest(world.score);
        state = 'win';
        restartLockUntil = performance.now() + 1200;
        setTimeout(() => { if (state === 'win') show('win'); }, 900);
      }
    }
  }

  function frame(t) {
    const dt = Math.min((t - lastT) / 1000 || 0, 0.05);
    lastT = t;

    if (state !== 'title') {
      World.update(world, dt, input, viewW);
      handleEvents(world.events);
    }
    input.jumpPressed = false;
    shake = Math.max(0, shake - dt * 30);

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    Art.render(ctx, world, viewW, shake, t / 1000);

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
```

Note: `show(null)` hides all overlays (no key matches `null`).

- [ ] **Step 2: Syntax check**

Run: `node --check js/main.js`
Expected: no output (exit 0).

- [ ] **Step 3: Verify the game is playable in a browser**

```bash
python3 -m http.server 8765 --directory /Volumes/Dock/Code/kateClaude &
```

Open `http://localhost:8765` (use Playwright browser tools if available in your session, otherwise ask the user to check). Verify, in order:

1. Title overlay shows "Kate vs. Claude" over a rendered desert scene with Kate standing.
2. Press Space → overlay disappears, Kate runs (legs/arms animate), dunes parallax.
3. Press Space mid-run → she jumps; holding Space jumps higher.
4. Coins/mascots drift past and disappear on touch, score pill increases by $1,000 each, "+$1,000" popups float up, progress bar grows.
5. Run into a rock → tumble + screen shake → "Ouch." overlay with final and best score. Space restarts.
6. Open `http://localhost:8765/?goal=3000` and collect 3 tokens → win overlay with mascot SVG, "$85,000!" headline, message text, and confetti falling behind it.
7. Browser console: the only errors allowed are 404s for `js/audio.js` and `js/speech.js`.

Expected: all 7 checks pass. Fix anything broken before committing. Kill the server (`kill %1`) when done.

- [ ] **Step 4: Commit**

```bash
git add js/main.js
git commit -m "feat: game loop, input, state machine - playable silent game"
```

---

### Task 6: audio.js — procedural music and SFX

**Files:**
- Create: `js/audio.js`

- [ ] **Step 1: Create `js/audio.js`**

```js
// js/audio.js — procedural music + SFX via Web Audio. No audio files.
(function (root) {
  'use strict';

  const TEMPO = 125;
  const STEP = 60 / TEMPO / 4;            // 16th-note duration in seconds
  const BAR = 16;                          // steps per bar
  // C — G — Am — F, one bar each
  const PROG = [
    { bass: 65.41, notes: [261.63, 329.63, 392.00, 523.25] },
    { bass: 49.00, notes: [246.94, 293.66, 392.00, 493.88] },
    { bass: 55.00, notes: [261.63, 329.63, 440.00, 523.25] },
    { bass: 43.65, notes: [261.63, 349.23, 440.00, 523.25] },
  ];
  const ARP = [0, 1, 2, 3, 2, 1, 2, 3];    // chord-note index per eighth note

  let ctx = null;
  let master = null, musicBus = null, sfxBus = null;
  let noiseBuf = null;
  let muted = false;
  let musicOn = false;
  let timer = null;
  let step = 0;
  let nextTime = 0;

  function ensureCtx() {
    if (ctx) return;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.9;
    musicBus.connect(master);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function tone(opts) {
    // {freq, type, t, dur, gain, dest, slideTo?, cutoff?}
    const osc = ctx.createOscillator();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, opts.t);
    if (opts.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(opts.slideTo, opts.t + opts.dur);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, opts.t);
    g.gain.linearRampToValueAtTime(opts.gain, opts.t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, opts.t + opts.dur);
    let head = osc;
    if (opts.cutoff) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = opts.cutoff;
      osc.connect(f);
      head = f;
    }
    head.connect(g);
    g.connect(opts.dest);
    osc.start(opts.t);
    osc.stop(opts.t + opts.dur + 0.05);
  }

  function noise(opts) {
    // {t, dur, gain, dest, filterType, freq}
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = opts.filterType;
    f.frequency.value = opts.freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(opts.gain, opts.t);
    g.gain.exponentialRampToValueAtTime(0.0008, opts.t + opts.dur);
    src.connect(f);
    f.connect(g);
    g.connect(opts.dest);
    src.start(opts.t);
    src.stop(opts.t + opts.dur + 0.02);
  }

  function scheduleStep(s, t) {
    const chord = PROG[Math.floor(s / BAR) % PROG.length];
    const inBar = s % BAR;

    if (inBar % 4 === 0) {           // kick on every beat
      tone({ freq: 150, slideTo: 48, type: 'sine', t, dur: 0.16, gain: 0.5, dest: musicBus });
    }
    if (inBar === 4 || inBar === 12) { // snare on 2 & 4
      noise({ t, dur: 0.12, gain: 0.22, dest: musicBus, filterType: 'bandpass', freq: 1900 });
    }
    if (inBar % 2 === 0) {           // hats on eighths, accents off-beat
      noise({ t, dur: 0.035, gain: inBar % 4 === 2 ? 0.1 : 0.055, dest: musicBus, filterType: 'highpass', freq: 6500 });
    }
    if (inBar % 2 === 0) {           // bass eighths with octave bounce
      const oct = (inBar % 8 === 4) ? 2 : 1;
      tone({ freq: chord.bass * oct, type: 'triangle', t, dur: STEP * 1.8, gain: 0.34, dest: musicBus });
    }
    if (inBar % 2 === 0) {           // arp lead on eighths
      const n = chord.notes[ARP[(inBar / 2) % ARP.length]];
      tone({ freq: n, type: 'square', t, dur: STEP * 1.6, gain: 0.07, dest: musicBus, cutoff: 2400 });
    }
  }

  function tick() {
    while (nextTime < ctx.currentTime + 0.18) {
      scheduleStep(step, nextTime);
      step++;
      nextTime += STEP;
    }
  }

  const AudioEngine = {
    start() {
      ensureCtx();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume();
      musicBus.gain.cancelScheduledValues(ctx.currentTime);
      musicBus.gain.setValueAtTime(0.9, ctx.currentTime);
      if (!musicOn) {
        musicOn = true;
        step = 0;
        nextTime = ctx.currentTime + 0.06;
        timer = setInterval(tick, 30);
      }
    },
    stopMusic() {
      if (!musicOn) return;
      musicOn = false;
      clearInterval(timer);
      timer = null;
    },
    duck(on) {
      if (!ctx) return;
      musicBus.gain.cancelScheduledValues(ctx.currentTime);
      musicBus.gain.setTargetAtTime(on ? 0.3 : 0.9, ctx.currentTime, 0.08);
    },
    setMuted(m) {
      muted = m;
      if (ctx) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.02);
    },
    isMuted() { return muted; },
    jump() {
      if (!ctx) return;
      tone({ freq: 320, slideTo: 560, type: 'square', t: ctx.currentTime, dur: 0.12, gain: 0.12, dest: sfxBus, cutoff: 1800 });
    },
    pickup() {
      if (!ctx) return;
      const t = ctx.currentTime;
      tone({ freq: 1318.5, type: 'sine', t, dur: 0.09, gain: 0.22, dest: sfxBus });
      tone({ freq: 1760, type: 'sine', t: t + 0.08, dur: 0.18, gain: 0.22, dest: sfxBus });
    },
    die() {
      if (!ctx) return;
      this.stopMusic();
      const t = ctx.currentTime;
      noise({ t, dur: 0.25, gain: 0.4, dest: sfxBus, filterType: 'lowpass', freq: 500 });
      [392, 329.63, 261.63, 196].forEach((f, i) => {
        tone({ freq: f, type: 'triangle', t: t + 0.15 + i * 0.21, dur: 0.3, gain: 0.2, dest: sfxBus });
      });
    },
    win() {
      if (!ctx) return;
      this.stopMusic();
      const t = ctx.currentTime;
      const NOTES = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
      NOTES.forEach((f, i) => {
        tone({ freq: f, type: 'square', t: t + i * 0.13, dur: i === NOTES.length - 1 ? 0.7 : 0.16, gain: 0.13, dest: sfxBus, cutoff: 3200 });
        tone({ freq: f / 2, type: 'triangle', t: t + i * 0.13, dur: 0.2, gain: 0.16, dest: sfxBus });
      });
    },
  };

  root.AudioEngine = AudioEngine;
})(window);
```

- [ ] **Step 2: Syntax check**

Run: `node --check js/audio.js`
Expected: no output (exit 0).

- [ ] **Step 3: Verify in browser**

Serve as in Task 5 Step 3 and check (this needs a human ear or the user — flag it if you can't hear audio yourself):

1. No sound on the title screen; music starts on the first Space press.
2. Jump blip on jump, two-note chime on pickup.
3. Death: music stops, thud + descending sting. Restarting brings music back.
4. `?goal=3000` win: music stops, ascending fanfare plays.
5. Mute button silences everything immediately; unmute restores.

- [ ] **Step 4: Commit**

```bash
git add js/audio.js
git commit -m "feat: procedural Web Audio music engine and SFX"
```

---

### Task 7: speech.js — Kate's voice lines

**Files:**
- Create: `js/speech.js`

- [ ] **Step 1: Create `js/speech.js`**

```js
// js/speech.js — Kate's voice lines via the browser's speechSynthesis.
(function (root) {
  'use strict';

  const LINES = [
    "I'm not sure how I feel about Claude",
    "Claude is boring, anime is life",
    "If I do Claude, when will I cosplay",
    "I'm not sure, AI art is not really art",
    "Actually, I don't really like money",
    "No, I want to make games like it's 2005!",
  ];

  const synth = root.speechSynthesis || null;
  let timer = null;
  let running = false;
  let muted = false;
  let bag = [];

  function pickVoice() {
    const voices = synth.getVoices().filter(v => /^en/i.test(v.lang));
    if (!voices.length) return null;
    const fem = voices.find(v =>
      /female|samantha|victoria|karen|ava|allison|zira|tessa|moira|fiona|serena/i.test(v.name));
    return fem || voices[0];
  }

  function nextLine() {
    if (!bag.length) {
      bag = LINES.slice();
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp;
      }
    }
    return bag.pop();
  }

  function schedule(delayMs) {
    clearTimeout(timer);
    timer = setTimeout(speak, delayMs);
  }

  function speak() {
    if (!running) return;
    if (muted || synth.speaking) {
      schedule(4000);
      return;
    }
    const u = new SpeechSynthesisUtterance(nextLine());
    const v = pickVoice();
    if (v) u.voice = v;
    u.rate = 1.0;
    u.pitch = 1.15;
    u.volume = 1.0;
    u.onstart = () => { if (Speech.onDuck) Speech.onDuck(true); };
    const done = () => {
      if (Speech.onDuck) Speech.onDuck(false);
      if (running) schedule(12000 + Math.random() * 6000);
    };
    u.onend = done;
    u.onerror = done;
    synth.speak(u);
  }

  const Speech = {
    onDuck: null,
    start() {
      if (!synth) return;          // no speech support: degrade silently
      running = true;
      schedule(2500 + Math.random() * 3000);
    },
    stop() {
      running = false;
      clearTimeout(timer);
      if (synth) synth.cancel();
      if (Speech.onDuck) Speech.onDuck(false);
    },
    setMuted(m) {
      muted = m;
      if (m && synth) synth.cancel();
    },
  };

  root.Speech = Speech;
})(window);
```

- [ ] **Step 2: Syntax check**

Run: `node --check js/speech.js`
Expected: no output (exit 0).

- [ ] **Step 3: Verify in browser**

Serve as before. Within ~6 seconds of starting a run a spoken line plays; music audibly ducks during it and recovers after. Lines repeat every ~12–18 s without overlapping. Death/win stops any pending line. Mute silences speech too. (Needs a human ear — flag for the user if you can't verify audio.)

- [ ] **Step 4: Commit**

```bash
git add js/speech.js
git commit -m "feat: speechSynthesis voice lines with music ducking"
```

---

### Task 8: Final verification, tuning, README

**Files:**
- Create: `README.md`
- Possibly modify: `js/world.js` (tuning constants only)

- [ ] **Step 1: Run the full test suite**

Run: `node tests/world.test.js`
Expected: `All world tests passed.`

- [ ] **Step 2: Full playthrough checklist**

Serve the game and run the spec's verification list end-to-end:

1. Title → Space starts; music + speech begin only after the gesture.
2. Jump (incl. hold-jump), collect, die, retry — all correct with sounds.
3. Best score survives a page reload (localStorage).
4. `?goal=3000` → win screen: fanfare, confetti behind overlay, mascot SVG, win message, Space restarts at full goal logic (note: restart keeps `?goal=3000` — that's fine for testing).
5. Resize the window mid-run — canvas stays crisp and scaled, HUD adapts.
6. Zero console errors.

- [ ] **Step 3: Pacing sanity check**

Play (or have the user play) a real run at the default $85,000 goal for ~60 seconds and extrapolate: at roughly steady collection you should be on pace to win in ~3–4 minutes. If clearly off, adjust **only** these constants in `js/world.js` and re-run the tests:
- Token density: the `world.nextTokenX = x + 420 + world.rng() * 480;` respawn distance (lower = denser).
- Ramp: `RAMP` (higher = faster difficulty growth).
Re-run `node tests/world.test.js` after any change.

- [ ] **Step 4: Write `README.md`**

```markdown
# Kate vs. Claude

A Chrome-dino-style endless runner. Kate jumps boulders and collects Claude
tokens — $1,000 each. Reach **$85,000** and she wins. Voice lines and music are
generated live in the browser (Web Audio + speechSynthesis); there are no
asset files at all.

## Play

Open `index.html` in any modern browser (or serve the folder with any static
server). **Space** to start, **Space** to jump (hold to jump higher), click
also works. Mute button bottom-right.

Dev shortcut: `?goal=3000` in the URL lowers the win goal for quick testing.

## Layout

- `js/world.js` — pure game logic (node-testable: `node tests/world.test.js`)
- `js/art.js` — all canvas rendering
- `js/audio.js` — procedural music + SFX
- `js/speech.js` — voice lines
- `js/main.js` — loop, input, state machine (win message constant lives here)
```

- [ ] **Step 5: Final commit**

```bash
git add README.md js/world.js
git commit -m "docs: README and final pacing tuning"
```
