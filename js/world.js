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
