# Kate vs. Claude

A Chrome-dino-style endless runner. Kate jumps boulders and collects Claude
tokens — $1,000 each. Reach **$85,000** and she wins. Voice lines and music are
generated live in the browser (Web Audio + speechSynthesis); there are no
asset files at all.

## Play

Open `index.html` in any modern browser (or serve the folder with any static
server). **Space** to start, **Space** to jump (hold to jump higher), click
also works. Mute button bottom-right.

Dev shortcut: `?goal=3000` in the URL lowers the win goal for quick testing.

## Layout

- `js/world.js` — pure game logic (node-testable: `node tests/world.test.js`)
- `js/art.js` — all canvas rendering
- `js/audio.js` — procedural music + SFX, new tune each run (`node tests/audio.test.js`)
- `js/speech.js` — voice lines
- `js/main.js` — loop, input, state machine (win message constant lives here)
