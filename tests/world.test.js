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

{ // isolated scope: fresh world, no obstacles, pure gravity test
  const wGrav = mk();
  wGrav.nextObstacleX = 1e9; wGrav.nextTokenX = 1e9; // suppress spawning
  World.update(wGrav, 1 / 60, input({ jumpPressed: true }), 960);
  for (let i = 0; i < 240; i++) World.update(wGrav, 1 / 60, input(), 960);
  ok(wGrav.player.onGround && wGrav.player.y === World.GROUND_Y, 'gravity returns the player to the ground');
}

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

// --- input contract -----------------------------------------------------------

w = mk();
World.update(w, 1 / 60, input({ jumpPressed: true, jumpHeld: true }), 960);
World.update(w, 1 / 60, input({ jumpPressed: true, jumpHeld: true }), 960);
ok(!w.events.includes('jump'), 'jump press mid-air does not double-jump');
ok(!w.player.onGround && w.player.vy < 1, 'still airborne after second press');

w = mk();
World.update(w, 1 / 60, input({ jumpPressed: true }), 960);
World.update(w, 1 / 60, input(), 960);
ok(!w.events.includes('jump'), 'events are cleared between frames');

// --- long-run smoke -------------------------------------------------------------

w = mk();
let smokeOk = true;
for (let i = 0; i < 60 * 400; i++) {
  World.update(w, 1 / 60, input({ jumpPressed: i % 40 === 0, jumpHeld: i % 40 < 12 }), 960);
  if (!isFinite(w.distance) || !isFinite(w.player.y) || w.speed > World.MAX_SPEED) { smokeOk = false; break; }
  if (w.status === 'dead') break; // dying in the smoke run is fine — physics stayed sane
}
ok(smokeOk, '400s run: speed capped, no NaN drift');

// --- fairness bot sim ----------------------------------------------------------
// A simple reaction bot: jumps when the nearest obstacle is < 0.35s away.
// If it ever dies, spawning produced an unfair pattern at that viewport width.
function botRun(seed, viewW) {
  const wb = World.createWorld({ seed, goal: Infinity });
  for (let i = 0; i < 60 * 120; i++) {
    let press = false;
    if (wb.player.onGround) {
      const px = wb.distance + World.PLAYER_X;
      for (const o of wb.obstacles) {
        const closing = wb.speed - (o.vx || 0);
        const tta = (o.x - px) / closing;
        if (tta > 0 && tta < 0.35) { press = true; break; }
      }
    }
    World.update(wb, 1 / 60, input({ jumpPressed: press, jumpHeld: press }), viewW);
    if (wb.status === 'dead') return false;
  }
  return true;
}
let survivals = 0;
const BOT_RUNS = 40;
for (let s = 0; s < BOT_RUNS; s++) {
  if (botRun(1000 + s, 960)) survivals++;
  if (botRun(2000 + s, 1800)) survivals++;
}
ok(survivals === BOT_RUNS * 2,
  'reaction bot survives 120s at narrow and wide viewports (' + survivals + '/' + (BOT_RUNS * 2) + ')');

// --- summary ----------------------------------------------------------------
if (fails) { console.error(fails + ' test(s) failed'); process.exit(1); }
console.log('All world tests passed.');
