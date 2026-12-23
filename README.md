# 🏁 Turbo Typers

A multiplayer typing race for the typing club. Everyone types their name, picks a car color, and races to type the same text the fastest.

## Run it (same as the other games)

1. Unzip this folder and open it in VS Code.
2. Open the terminal in VS Code (**Terminal → New Terminal**) and run:
   ```
   npm install
   npm start
   ```
3. Open **http://localhost:3000** in your browser.
4. To let the kids join from their iPads, open a **second** terminal and run:
   ```
   cloudflared tunnel --url http://localhost:3000
   ```
   Share the `https://….trycloudflare.com` link it prints.

## Two games

- **🏁 Classic Race** — everyone types the same text; first across the finish line wins.
- **⏱️ 30-Second Sprint** — everyone types for 30 seconds. **Score = speed (WPM) × accuracy.** Cars move by score, so careless fast typing doesn't win. Highest score wins.

The race leader picks the game in the waiting room. (Change the sprint length with `SPRINT_MS` at the top of `server.js`.)

## Armenian typing (no Armenian keyboard needed)

When the text is Armenian (the Հայերեն category, or Custom Text with Armenian in it), the site turns each key press into an Armenian letter itself, using the Windows **Armenian Phonetic** layout. The iPad keyboard can stay on English (US).

- An on-screen keyboard shows the Armenian letter on each key. The **glowing key is the next letter** to type (Shift glows too for capitals; ⌫ delete glows after a mistake).
- English texts type normally, with no conversion.
- **Check the mapping before class:** open `http://localhost:3000/keyboard-test` (or the cloudflared link + `/keyboard-test`), tap the box, and press every key.
- **Fix a letter:** edit `public/armenianPhonetic.js`. Each line is one key, e.g. `KeyA: ['ա', 'Ա'],` (normal, with Shift). Save and refresh the page.

Some keys to know: ջ = 5, ր = 8, ռ = R, ժ = =, խ = [, ծ = ], շ = \, ւ = U (or 6), և = 7, ։ = Shift + ;

## How a race works

- The first person to join is the **race leader 👑** (join first on your own computer so it's you).
- The leader picks a text type — Home Row, Easy English, Challenge English, Հայերեն, or Custom Text (paste anything, e.g. this week's drill) — and presses **Start race!**
- 3… 2… 1… GO! Kids type into the box. A wrong letter turns the box red and they must fix it before moving on.
- Cars move along the track as each word is finished. Places, WPM and accuracy show at the end.
- Kids who join mid-race watch, and are in the next one.
- The leader can hand the 👑 to someone else by tapping the crown next to their name.

## Where to change things

| What | File |
|---|---|
| Race passages and categories | `texts.js` |
| Armenian key-to-letter mapping | `public/armenianPhonetic.js` |
| Colors and look | `public/style.css` (top of file) |
| Site name | `public/index.html` (search for TURBO) |
| Race time limit, countdown length | top of `server.js` |
| Reset the Hall of Fame | delete `leaderboard.json` and restart |
