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
  const finalDistanceEl = document.getElementById('finalDistance');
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
      const hidden = k !== name;
      overlays[k].classList.toggle('hidden', hidden);
      overlays[k].setAttribute('aria-hidden', String(hidden));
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
  window.addEventListener('pointercancel', () => { input.jumpHeld = false; });
  window.addEventListener('blur', () => { input.jumpHeld = false; });

  if (window.Speech && window.AudioEngine) {
    Speech.onDuck = (on) => AudioEngine.duck(on);
  }

  muteBtn.addEventListener('click', () => {
    const m = !(window.AudioEngine && AudioEngine.isMuted());
    if (window.AudioEngine) AudioEngine.setMuted(m);
    if (window.Speech) Speech.setMuted(m);
    muteBtn.textContent = m ? '\u{1F507}' : '\u{1F50A}';
    muteBtn.setAttribute('aria-pressed', String(m));
    muteBtn.title = m ? 'Unmute' : 'Mute';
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
        finalDistanceEl.textContent = 'Distance: ' + Math.round(world.distance / 10) + ' m';
        bestScoreEl.textContent = 'Best: $' + readBest().toLocaleString('en-US');
        state = 'gameover';
        // locks must outlast the overlay reveal delays below (700>650, 1200>900)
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
