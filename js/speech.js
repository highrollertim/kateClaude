// js/speech.js — Kate's voice lines via the browser's speechSynthesis.
(function (root) {
  'use strict';

  const LINES = [
    "I'm not sure how I feel about Claude",
    "Claude is boring, anime is life",
    "If I do Claude, when will I cosplay",
    "I'm not sure, AI art is not really art",
    "Actually, I don't really like money",
    "No, I want to make games like it's 2005!",
    "I don't know, can Claude make me Korean corn cheese?",
    "AI is just a fad, it'll go away soon I'm sure",
    "It's giving delulu, no cap. I am gonna stand on business while AI lives rent free in everyone else's head",
  ];

  const synth = root.speechSynthesis || null;
  let timer = null;
  let running = false;
  let muted = false;
  let bag = [];
  let current = null;

  function pickVoice() {
    const voices = synth.getVoices().filter(v => /^en/i.test(v.lang));
    if (!voices.length) return null;
    const fem = voices.find(v =>
      /female|samantha|victoria|karen|ava|allison|zira|tessa|moira|fiona|serena/i.test(v.name));
    return fem || voices[0];
  }

  function nextLine() {
    if (!bag.length) {
      bag = LINES.slice();
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp;
      }
    }
    return bag.pop();
  }

  function schedule(delayMs) {
    clearTimeout(timer);
    timer = setTimeout(speak, delayMs);
  }

  function speak() {
    if (!running) return;
    if (muted || synth.speaking) {
      schedule(4000);
      return;
    }
    const u = new SpeechSynthesisUtterance(nextLine());
    current = u;
    const v = pickVoice();
    if (v) u.voice = v;
    u.rate = 1.0;
    u.pitch = 1.15;
    u.volume = 1.0;
    u.onstart = () => { if (Speech.onDuck) Speech.onDuck(true); };
    const done = () => {
      current = null;
      if (Speech.onDuck) Speech.onDuck(false);
      if (running) schedule(12000 + Math.random() * 6000);
    };
    u.onend = done;
    u.onerror = done;
    synth.speak(u);
  }

  const Speech = {
    onDuck: null,
    start() {
      if (!synth) return;          // no speech support: degrade silently
      running = true;
      schedule(2500 + Math.random() * 3000);
    },
    stop() {
      running = false;
      clearTimeout(timer);
      current = null;
      if (synth) synth.cancel();
      if (Speech.onDuck) Speech.onDuck(false);
    },
    setMuted(m) {
      muted = m;
      if (m && synth) synth.cancel();
    },
  };

  root.Speech = Speech;
})(window);
