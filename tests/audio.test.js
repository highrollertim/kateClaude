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
    const semis = c.notes.map(f => Math.round(12 * Math.log2(f / c.notes[0])));
    const third = semis[1], fifth = semis[2], oct = semis[3];
    if (!((third === 3 || third === 4) && fifth === 7 && oct === 12)) {
      PROBLEMS.push('bad chord intervals: ' + JSON.stringify(semis)); break;
    }
    const bassSemis = Math.round(12 * Math.log2(c.notes[0] / c.bass));
    if (bassSemis % 12 !== 0 || c.bass > 135) {
      PROBLEMS.push('bass not a sub-octave of root or above ~C3: ' + c.bass.toFixed(1)); break;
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
