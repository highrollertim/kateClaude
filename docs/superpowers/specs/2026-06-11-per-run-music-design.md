# Per-Run Procedural Music — Design

**Date:** 2026-06-11
**Status:** Approved
**Scope:** `js/audio.js` only. No other files change.

## Goal

Every run of Kate vs. Claude (including instant retries) plays a different tune
with the same upbeat arcade vibe. Today `js/audio.js` plays one fixed loop
(125 BPM, C–G–Am–F, fixed arp/bass/drum patterns).

## Design

### Song spec

`buildSong()` rolls a song spec with `Math.random()` (music is cosmetic; it
does not use the world's deterministic RNG):

- **tempo:** integer 112–140 BPM. `STEP` (16th-note seconds) derives from it.
- **key:** semitone offset 0–11 applied to all pitch tables.
- **progression:** one of seven four-chord loops in major scale degrees:
  I–V–vi–IV, I–vi–IV–V, vi–IV–I–V, I–IV–vi–V, I–iii–vi–IV, vi–V–IV–V, I–V–IV–V.
- **arp pattern:** one of five 8-slot index shapes (up, down, up-down,
  broken thirds, pedal-bounce) into the chord's 4-note voicing.
- **lead waveform:** 'square' (cutoff 2400) or 'sawtooth' (cutoff 1800 —
  saws are brighter, so filtered harder).
- **bass style:** straight eighths, or octave-bounce (octave up on
  inBar % 8 === 4, as today).
- **hat density:** eighths or sixteenths. Snare stays on beats 2 & 4;
  kick stays on every beat.

### Pitch derivation

A helper converts (degree, key offset) to frequencies: major-scale semitone
table [0, 2, 4, 5, 7, 9, 11], chord = root + third + fifth + octave voicing,
bass = chord root two octaves down. Frequencies computed from
440 × 2^((midi − 69)/12) with C4 = midi 60 as the un-transposed tonic base.
This replaces the hardcoded `PROG` Hz arrays.

### Lifecycle

- `start()` calls `buildSong()` whenever it actually (re)starts music
  (inside the existing `!musicOn` branch), storing the spec in a module-level
  `song` variable that `scheduleStep()` reads.
- Scheduler mechanics are untouched: 30 ms interval, 0.18 s lookahead,
  throttled-tab catch-up clamp (which already reads `STEP` — it must read the
  per-song step value).
- Death sting and win fanfare remain fixed — they are recognition cues.
- Mute, duck, SFX: unchanged.

### Testing

- Expose `buildSong` on the `AudioEngine` object. Extend the node test suite
  (or a small standalone check run the same way) to roll 1,000 songs and
  assert: tempo within 112–140; all chord/bass frequencies finite, positive,
  and within 20 Hz–8 kHz; arp pattern indices within the voicing length;
  every spec field present. To make `js/audio.js` loadable under node, switch
  its IIFE wrapper to the same dual-export pattern `world.js` uses
  (`typeof window !== 'undefined' ? window : globalThis` + `module.exports`).
  This is safe: every AudioEngine method already bails when no AudioContext
  exists.
- `node --check js/audio.js`; human listen across several restarts confirms
  variety and musicality.

## Out of scope

Distinct genre kits, melody generation beyond patterned arps, per-run drum
sound design, changing stings, seeding music from the world RNG.
