// js/audio.js — procedural music + SFX via Web Audio. No audio files.
(function (root) {
  'use strict';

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
    let bassMidi = root - 24;
    while (bassMidi > 48) bassMidi -= 12;     // fold into ~G1–C3 so every roll keeps low end
    return {
      bass: midiToFreq(bassMidi),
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
    musicBus.gain.value = MUSIC_LEVEL;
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

  const AudioEngine = {
    buildSong,
    start() {
      ensureCtx();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume();
      musicBus.gain.cancelScheduledValues(ctx.currentTime);
      musicBus.gain.setValueAtTime(MUSIC_LEVEL, ctx.currentTime);
      if (!musicOn) {
        musicOn = true;
        song = buildSong();              // new tune every run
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
      musicBus.gain.setTargetAtTime(on ? 0.3 : MUSIC_LEVEL, ctx.currentTime, 0.08);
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
      AudioEngine.stopMusic();
      const t = ctx.currentTime;
      noise({ t, dur: 0.25, gain: 0.4, dest: sfxBus, filterType: 'lowpass', freq: 500 });
      [392, 329.63, 261.63, 196].forEach((f, i) => {
        tone({ freq: f, type: 'triangle', t: t + 0.15 + i * 0.21, dur: 0.3, gain: 0.2, dest: sfxBus });
      });
    },
    win() {
      if (!ctx) return;
      AudioEngine.stopMusic();
      const t = ctx.currentTime;
      const NOTES = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
      NOTES.forEach((f, i) => {
        tone({ freq: f, type: 'square', t: t + i * 0.13, dur: i === NOTES.length - 1 ? 0.7 : 0.16, gain: 0.13, dest: sfxBus, cutoff: 3200 });
        tone({ freq: f / 2, type: 'triangle', t: t + i * 0.13, dur: 0.2, gain: 0.16, dest: sfxBus });
      });
    },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = AudioEngine;
  else root.AudioEngine = AudioEngine;
})(typeof window !== 'undefined' ? window : globalThis);
