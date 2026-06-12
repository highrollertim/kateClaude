# Per-Run Procedural Music Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every run of Kate vs. Claude plays a different procedurally-rolled tune (tempo, key, progression, arp shape, lead timbre, bass style, hat density) while keeping the same arcade vibe.

**Architecture:** All changes live in `js/audio.js`: a `buildSong()` factory rolls a song spec from curated pools, `scheduleStep()`/`tick()` read the spec instead of module constants, and `start()` rolls a fresh song whenever music actually (re)starts. The file gains the same dual node/browser export `js/world.js` uses so a node test can sanity-check 1,000 rolled songs.

**Tech Stack:** Web Audio API, plain Node for tests (no framework).

**Working directory:** `/Volumes/Dock/Code/kateClaude` (git repo). Spec: `docs/superpowers/specs/2026-06-11-per-run-music-design.md`.

---

### Task 1: Song generator + per-run wiring (TDD)

**Files:**
- Modify: `js/audio.js`
- Create: `tests/audio.test.js`
- Modify: `README.md` (test command mention)

Line references below are to `js/audio.js` as of commit 999156f.

- [ ] **Step 1: Write the failing test — create `tests/audio.test.js`:**

```js
'use strict';
const AudioEngine = require('../js/audio.js');

let fails = 0;
function ok(cond, msg) {
  if (cond) { console.log('ok - ' + msg); }
  else { fails++; console.error('FAIL - ' + msg); }
}

ok(typeof AudioEngine.buildSong === 'function', 'AudioEngine exposes buildSong');

const PROBLEMS = [];
const seenTempos = new Set();
const seenProgs = new Set();
for (let i = 0; i < 1000; i++) {
  const s = AudioEngine.buildSong();
  if (!(Number.isInteger(s.tempo) && s.tempo >= 112 && s.tempo <= 140)) {
    PROBLEMS.push('tempo out of range: ' + s.tempo); break;
  }
  if (!(s.step > 0 && Math.abs(s.step - 60 / s.tempo / 4) < 1e-9)) {
    PROBLEMS.push('step does not match tempo'); break;
  }
  if (!(Array.isArray(s.chords) && s.chords.length === 4)) {
    PROBLEMS.push('chords must be 4 entries'); break;
  }
  for (const c of s.chords) {
    const freqs = [c.bass].concat(c.notes);
    if (c.notes.length !== 4 ||
        freqs.some(f => !Number.isFinite(f) || f < 20 || f > 8000)) {
      PROBLEMS.push('bad chord frequencies: ' + JSON.stringify(c)); break;
    }
  }
  if (!(Array.isArray(s.arp) && s.arp.length === 8 &&
        s.arp.every(ix => Number.isInteger(ix) && ix >= 0 && ix < 4))) {
    PROBLEMS.push('bad arp pattern: ' + JSON.stringify(s.arp)); break;
  }
  if (!((s.lead.type === 'square' && s.lead.cutoff === 2400) ||
        (s.lead.type === 'sawtooth' && s.lead.cutoff === 1800))) {
    PROBLEMS.push('bad lead: ' + JSON.stringify(s.lead)); break;
  }
  if (typeof s.bassOctaves !== 'boolean' || typeof s.hatSixteenths !== 'boolean') {
    PROBLEMS.push('bass/hat flags must be booleans'); break;
  }
  seenTempos.add(s.tempo);
  seenProgs.add(s.chords.map(c => Math.round(c.bass)).join(','));
}
ok(PROBLEMS.length === 0, '1000 rolled songs are well-formed' + (PROBLEMS[0] ? ' — ' + PROBLEMS[0] : ''));
ok(seenTempos.size > 5, 'tempos actually vary across rolls (' + seenTempos.size + ' distinct)');
ok(seenProgs.size > 5, 'progressions/keys actually vary across rolls (' + seenProgs.size + ' distinct)');

if (fails) { console.error(fails + ' test(s) failed'); process.exit(1); }
console.log('All audio tests passed.');
```

- [ ] **Step 2: Run to verify it fails**

Run: `node tests/audio.test.js`
Expected: FAIL — `ReferenceError: window is not defined` (audio.js still closes with `})(window);`)

- [ ] **Step 3: Implement in `js/audio.js`**

**3a.** Replace the constants block (lines 5–15: `TEMPO`, `STEP`, the `PROG` array, and `ARP` — keep `BAR` and `MUSIC_LEVEL`) with:

```js
  const BAR = 16;                          // steps per bar
  const MUSIC_LEVEL = 0.9;

  // --- per-run song generation ----------------------------------------------
  const SCALE = [0, 2, 4, 5, 7, 9, 11];    // major scale, semitones from tonic
  // four-chord loops as major scale degrees (0-based: 0=I, 4=V, 5=vi…)
  const PROGRESSIONS = [
    [0, 4, 5, 3],  // I V vi IV
    [0, 5, 3, 4],  // I vi IV V
    [5, 3, 0, 4],  // vi IV I V
    [0, 3, 5, 4],  // I IV vi V
    [0, 2, 5, 3],  // I iii vi IV
    [5, 4, 3, 4],  // vi V IV V
    [0, 4, 3, 4],  // I V IV V
  ];
  // 8-slot indices into a chord's 4-note voicing, one per eighth note
  const ARP_PATTERNS = [
    [0, 1, 2, 3, 0, 1, 2, 3],  // up
    [3, 2, 1, 0, 3, 2, 1, 0],  // down
    [0, 1, 2, 3, 2, 1, 2, 3],  // up-down
    [0, 2, 1, 3, 0, 2, 1, 3],  // broken thirds
    [0, 3, 0, 2, 0, 3, 1, 3],  // pedal-bounce
  ];

  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  // chord on a major-scale degree, transposed by `key` semitones; tonic = C4
  function chordSpec(degree, key) {
    const tonic = 60 + key;                // MIDI: C4 = 60
    const stepOf = (d) => tonic + SCALE[d % 7] + 12 * Math.floor(d / 7);
    const root = stepOf(degree);
    return {
      bass: midiToFreq(root - 24),
      notes: [root, stepOf(degree + 2), stepOf(degree + 4), root + 12].map(midiToFreq),
    };
  }

  function buildSong() {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const tempo = 112 + Math.floor(Math.random() * 29);   // 112–140 BPM
    const key = Math.floor(Math.random() * 12);
    return {
      tempo,
      step: 60 / tempo / 4,                               // 16th-note seconds
      chords: pick(PROGRESSIONS).map(d => chordSpec(d, key)),
      arp: pick(ARP_PATTERNS),
      lead: Math.random() < 0.5
        ? { type: 'square', cutoff: 2400 }
        : { type: 'sawtooth', cutoff: 1800 },
      bassOctaves: Math.random() < 0.5,
      hatSixteenths: Math.random() < 0.4,
    };
  }

  let song = buildSong();                  // replaced on every music (re)start
```

**3b.** Replace `scheduleStep` (lines 89–110) with:

```js
  function scheduleStep(s, t) {
    const chord = song.chords[Math.floor(s / BAR) % song.chords.length];
    const inBar = s % BAR;

    if (inBar % 4 === 0) {           // kick on every beat
      tone({ freq: 150, slideTo: 48, type: 'sine', t, dur: 0.16, gain: 0.5, dest: musicBus });
    }
    if (inBar === 4 || inBar === 12) { // snare on 2 & 4
      noise({ t, dur: 0.12, gain: 0.22, dest: musicBus, filterType: 'bandpass', freq: 1900 });
    }
    if (song.hatSixteenths || inBar % 2 === 0) {  // hats: eighths or sixteenths
      noise({ t, dur: 0.035, gain: inBar % 4 === 2 ? 0.1 : 0.055, dest: musicBus, filterType: 'highpass', freq: 6500 });
    }
    if (inBar % 2 === 0) {           // bass eighths, optional octave bounce
      const oct = (song.bassOctaves && inBar % 8 === 4) ? 2 : 1;
      tone({ freq: chord.bass * oct, type: 'triangle', t, dur: song.step * 1.8, gain: 0.34, dest: musicBus });
    }
    if (inBar % 2 === 0) {           // arp lead on eighths
      const n = chord.notes[song.arp[(inBar / 2) % song.arp.length]];
      tone({ freq: n, type: song.lead.type, t, dur: song.step * 1.6, gain: 0.07, dest: musicBus, cutoff: song.lead.cutoff });
    }
  }
```

**3c.** In `tick()` (lines 112–124), replace both uses of `STEP` with `song.step`:

```js
  function tick() {
    if (nextTime < ctx.currentTime) {
      // tab was throttled; skip the missed steps instead of bursting them
      const behind = Math.ceil((ctx.currentTime - nextTime) / song.step);
      step += behind;
      nextTime += behind * song.step;
    }
    while (nextTime < ctx.currentTime + 0.18) {
      scheduleStep(step, nextTime);
      step++;
      nextTime += song.step;
    }
  }
```

**3d.** In `start()`, roll a fresh song inside the `!musicOn` branch (line 133):

```js
      if (!musicOn) {
        musicOn = true;
        song = buildSong();              // new tune every run
        step = 0;
        nextTime = ctx.currentTime + 0.06;
        timer = setInterval(tick, 30);
      }
```

**3e.** Expose `buildSong` on the engine: in the `AudioEngine` object literal, add a line directly above `start() {`:

```js
    buildSong,
```

**3f.** Switch to the dual export. Replace the last two lines (188–189):

```js
  root.AudioEngine = AudioEngine;
})(window);
```

with:

```js
  if (typeof module !== 'undefined' && module.exports) module.exports = AudioEngine;
  else root.AudioEngine = AudioEngine;
})(typeof window !== 'undefined' ? window : globalThis);
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node tests/audio.test.js`
Expected: PASS — 4 ok-lines, `All audio tests passed.`

Run: `node --check js/audio.js && node tests/world.test.js | tail -1`
Expected: clean syntax; `All world tests passed.`

- [ ] **Step 5: Update README**

In `README.md`, change the world.js layout bullet's neighbor — replace:

```markdown
- `js/audio.js` — procedural music + SFX
```

with:

```markdown
- `js/audio.js` — procedural music + SFX, new tune each run (`node tests/audio.test.js`)
```

- [ ] **Step 6: Browser verification**

Serve `python3 -m http.server 8770 --directory /Volumes/Dock/Code/kateClaude` and with Playwright browser tools: load, press Space, confirm zero console errors (favicon 404 ok); die and restart twice; confirm zero errors across restarts. Human-ear check (flag for the user): each restart sounds like a different tune; tempo/key/lead audibly vary.

- [ ] **Step 7: Commit**

```bash
git add js/audio.js tests/audio.test.js README.md
git commit -m "feat: roll a new procedural tune every run"
```
