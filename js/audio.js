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
  const MUSIC_LEVEL = 0.9;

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
    if (nextTime < ctx.currentTime) {
      // tab was throttled; skip the missed steps instead of bursting them
      const behind = Math.ceil((ctx.currentTime - nextTime) / STEP);
      step += behind;
      nextTime += behind * STEP;
    }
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
      musicBus.gain.setValueAtTime(MUSIC_LEVEL, ctx.currentTime);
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

  root.AudioEngine = AudioEngine;
})(window);
