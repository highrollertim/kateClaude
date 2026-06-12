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
