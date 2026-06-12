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
    return { x: p.x - 12, y: p.y - 56, w: 24, h: 56 };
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
      goal: opts.goal === undefined ? DEFAULT_GOAL : opts.goal,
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

  function spawnObstacles(world, viewW) {
    while (world.nextObstacleX < world.distance + viewW + 300) {
      const type = OBSTACLE_KEYS[Math.floor(world.rng() * OBSTACLE_KEYS.length)];
      const def = OBSTACLES[type];
      if (type === 'roller') {
        // a roller closes ~130px/s of the gap ahead of it during its approach;
        // pad its spawn position so the encounter-time gap stays clearable
        world.nextObstacleX += 130 * (world.nextObstacleX - (world.distance + PLAYER_X)) / world.speed;
      }
      world.obstacles.push({
        type, x: world.nextObstacleX, y: GROUND_Y - def.h,
        w: def.w, h: def.h, vx: def.vx || 0, roll: 0,
      });
      const gap = minObstacleGap(world.speed) * (1 + world.rng() * 1.3);
      world.nextObstacleX += def.w + gap;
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
      world.nextTokenX = x + 650 + world.rng() * 600;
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

  function update(world, dt, input, viewW) {
    input = input || {};
    world.events.length = 0;

    if (world.status === 'dead') {
      world.deathTimer += dt;
      world.player.onGround = false;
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
        break;
      }
    }

    if (world.status === 'running') {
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
            break;
          }
        }
      }
      world.tokens = world.tokens.filter(t => !t.collected);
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
