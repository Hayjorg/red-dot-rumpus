# Red Dot Rumpus

A party game for a TV or laptop where everyone's phone is a laser pointer and the cats can't resist. 1 to 4 players.

- **Point** your phone at the screen like a remote. **Hold** the big button to shine your laser.
- Cats notice a moving dot, wiggle their rear and pounce where it's going. Your phone buzzes when a cat catches your dot.
- **Shake** your phone (or tap Treats) to rattle the treat bag: nearby cats come running.
- **Bedtime** rooms: lead every cat into a bed, then let go so they curl up. **Mischief** rooms: get cats onto counters to knock things off. **Versus**: cats loafing on your cushion score for you.

No phone: mouse (move, hold click, right click or Space for treats), a gamepad (stick, hold A, X for treats) or arrow keys + Enter (Right Shift for treats). M mutes, F full screen, Esc pauses.

## Files
- `index.html`, `js/main.js`: big screen (menus, pairing, inputs, effects)
- `phone.html`: the phone controller (pointing, laser button, treats, shake, buzz)
- `js/sim.js`: cat brains and room rules (pure logic, tested in Node)
- `js/rooms.js`: five rooms plus the versus room
- `js/draw.js`: all art, drawn in code; `js/sound.js`: all sound, made in code
- `js/bot.js`: a herder used by tests and the title screen's demo
- `js/phonepad.js`, `js/peerjs.min.js` (MIT): PhonePad kit, direct link first and public relay as backup
- `vendor/qrcode.js` (MIT)

Phone pairing needs the game on a normal web address (like GitHub Pages); it can't connect from inside a sandboxed preview.

## Tests
```
node tests/balance.test.mjs          # bots clear every room, doing nothing fails
DEV=<folder with jsdom + @napi-rs/canvas> node tests/smoke.test.mjs
CANVAS=<same>/x.js node tests/render.mjs   # PNGs in shots/
```
All art and sound are original, made in code for this game.
