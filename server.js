// ============================================================
//  TURBO TYPERS — server
//  Runs the website and keeps everyone's race in sync.
//  Start it with:  npm start   then open http://localhost:3000
// ============================================================

const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');
const TEXTS = require('./texts');

const PORT = process.env.PORT || 3000;
const COUNTDOWN_MS = 4000;          // 3… 2… 1… GO!
const MAX_RACE_MS = 3 * 60 * 1000;  // a race ends after 3 minutes no matter what
const SPRINT_MS = 30 * 1000;        // length of a Sprint (change 30 to make it longer/shorter)

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

// Page for checking the Armenian keyboard mapping before class
app.get('/keyboard-test', (req, res) => res.sendFile(path.join(__dirname, 'public', 'keyboard-test.html')));

// ------------------------------------------------------------
//  Leaderboard (best scores) — saved to leaderboard.json so it
//  survives restarts. Delete that file to reset the board.
// ------------------------------------------------------------
const LB_FILE = path.join(__dirname, 'leaderboard.json');
let leaderboard = [];
try { leaderboard = JSON.parse(fs.readFileSync(LB_FILE, 'utf8')); } catch (e) { leaderboard = []; }

function recordScore(player, category) {
  leaderboard.push({
    mode: room.mode,
    score: player.score,
    name: player.name,
    color: player.color,
    wpm: player.wpm,
    accuracy: player.accuracy,
    category: (room.mode === 'sprint' ? '30s Sprint · ' : '') + (TEXTS[category] ? TEXTS[category].label : 'Custom'),
    date: new Date().toISOString()
  });
  leaderboard.sort((a, b) => b.wpm - a.wpm);
  leaderboard = leaderboard.slice(0, 50);
  fs.writeFile(LB_FILE, JSON.stringify(leaderboard, null, 2), () => {});
}

// ------------------------------------------------------------
//  The one race room everybody shares
// ------------------------------------------------------------
const room = {
  phase: 'lobby',
  mode: 'race',          // 'race' = first to finish the text wins, 'sprint' = best score in 30 seconds        // lobby → countdown → racing → results → (lobby or countdown again)
  hostId: null,          // the "race leader" who picks texts and presses Start
  category: 'easy',
  customText: '',
  text: '',
  lastText: '',
  raceStart: 0,
  finishCount: 0,
  players: new Map(),    // socket id → player object
  timers: []
};

function clearTimers() {
  room.timers.forEach(clearTimeout);
  room.timers = [];
}

function categoriesForClient() {
  const list = Object.entries(TEXTS).map(([key, c]) => ({ key, label: c.label, emoji: c.emoji }));
  list.push({ key: 'custom', label: 'Custom Text', emoji: '✏️' });
  return list;
}

// What every browser receives whenever something changes
function publicState() {
  return {
    phase: room.phase,
    mode: room.mode,
    sprintMs: SPRINT_MS,
    hostId: room.hostId,
    category: room.category,
    customText: room.customText,
    categories: categoriesForClient(),
    text: room.phase === 'lobby' ? '' : room.text,
    countdownLeft: room.phase === 'countdown' ? Math.max(0, room.raceStart - Date.now()) : 0,
    raceTimeLeft: room.phase === 'racing' ? Math.max(0, room.raceStart + (room.mode === 'sprint' ? SPRINT_MS : MAX_RACE_MS) - Date.now()) : 0,
    players: [...room.players.values()],
    leaderboard: leaderboard.slice(0, 10)
  };
}

function broadcast() {
  io.emit('state', publicState());
}

// Sprint mode needs lots of text so nobody runs out in 30 seconds:
// shuffle the passages and chain them together.
function pickSprintText() {
  let pool;
  if (room.category === 'custom' && room.customText.trim()) pool = [room.customText.trim().replace(/\s+/g, ' ')];
  else pool = (TEXTS[room.category] || TEXTS.easy).passages;
  let text = '';
  while (text.length < 900) {
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    text += (text ? ' ' : '') + shuffled.join(' ');
  }
  return text;
}

function pickText() {
  if (room.mode === 'sprint') return pickSprintText();
  if (room.category === 'custom' && room.customText.trim()) {
    return room.customText.trim().replace(/\s+/g, ' ');
  }
  const cat = TEXTS[room.category] || TEXTS.easy;
  let options = cat.passages.filter(p => p !== room.lastText);
  if (options.length === 0) options = cat.passages;
  return options[Math.floor(Math.random() * options.length)];
}

function startRace() {
  clearTimers();
  room.text = pickText();
  room.lastText = room.text;
  room.finishCount = 0;
  room.phase = 'countdown';
  room.raceStart = Date.now() + COUNTDOWN_MS;

  // Everyone currently in the room joins this race
  for (const p of room.players.values()) {
    Object.assign(p, { inRace: true, progress: 0, wpm: 0, accuracy: 100, score: 0, finished: false, place: null, timeMs: null });
  }

  room.timers.push(setTimeout(() => {
    room.phase = 'racing';
    broadcast();
  }, COUNTDOWN_MS));

  // Sprint: end 2 seconds after time is up (gives browsers time to send final scores)
  const length = room.mode === 'sprint' ? SPRINT_MS + 2000 : MAX_RACE_MS;
  room.timers.push(setTimeout(endRace, COUNTDOWN_MS + length));
  broadcast();
}

function endRace() {
  if (room.phase !== 'racing' && room.phase !== 'countdown') return;
  clearTimers();
  room.phase = 'results';
  if (room.mode === 'sprint') {
    // Places go by score (speed × accuracy), highest first
    const racers = [...room.players.values()].filter(p => p.inRace);
    racers.forEach(p => { if (!p.finished) { p.finished = true; if (p.score > 0) recordScore(p, room.category); } });
    racers.sort((a, b) => b.score - a.score || b.accuracy - a.accuracy);
    racers.forEach((p, i) => { p.place = p.score > 0 ? i + 1 : null; });
  }
  const winner = [...room.players.values()].find(p => p.place === 1);
  if (winner) winner.wins += 1;
  broadcast();
}

function checkEveryoneDone() {
  const racers = [...room.players.values()].filter(p => p.inRace);
  if (room.phase === 'racing' && racers.length > 0 && racers.every(p => p.finished)) {
    endRace();
  }
  if ((room.phase === 'racing' || room.phase === 'countdown') && racers.length === 0) {
    clearTimers();
    room.phase = 'lobby';
  }
}

// ------------------------------------------------------------
//  Messages from browsers
// ------------------------------------------------------------
io.on('connection', socket => {
  socket.emit('hello', { id: socket.id });
  socket.emit('state', publicState());

  socket.on('join', ({ name, color } = {}) => {
    name = String(name || '').trim().slice(0, 16);
    if (!name) return;
    color = /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#ffd23f';

    room.players.set(socket.id, {
      id: socket.id, name, color,
      inRace: false, progress: 0, wpm: 0, accuracy: 100, score: 0,
      finished: false, place: null, timeMs: null, wins: 0
    });
    if (!room.hostId || !room.players.has(room.hostId)) room.hostId = socket.id;
    broadcast();
  });

  const isHost = () => socket.id === room.hostId;

  socket.on('settings', ({ category, customText, mode } = {}) => {
    if (!isHost() || room.phase === 'countdown' || room.phase === 'racing') return;
    if (category === 'custom' || TEXTS[category]) room.category = category;
    if (mode === 'race' || mode === 'sprint') room.mode = mode;
    if (typeof customText === 'string') room.customText = customText.slice(0, 1000);
    broadcast();
  });

  socket.on('start', () => {
    if (!isHost() || room.phase === 'countdown' || room.phase === 'racing') return;
    if (room.category === 'custom' && !room.customText.trim()) return;
    startRace();
  });

  socket.on('lobby', () => {
    if (!isHost() || room.phase !== 'results') return;
    room.phase = 'lobby';
    for (const p of room.players.values()) Object.assign(p, { inRace: false, progress: 0, finished: false, place: null });
    broadcast();
  });

  socket.on('makeHost', targetId => {
    if (!isHost() || !room.players.has(targetId)) return;
    room.hostId = targetId;
    broadcast();
  });

  // Sent each time a racer finishes a word
  socket.on('progress', ({ progress, wpm, accuracy } = {}) => {
    const p = room.players.get(socket.id);
    if (!p || !p.inRace || p.finished || room.phase !== 'racing') return;
    p.progress = Math.min(0.999, Math.max(0, Number(progress) || 0));
    p.wpm = Math.min(300, Math.round(Number(wpm) || 0));
    p.accuracy = Math.min(100, Math.max(0, Math.round(Number(accuracy) || 0)));
    p.score = Math.round(p.wpm * p.accuracy / 100);
    broadcast();
  });

  socket.on('finish', ({ wpm, accuracy } = {}) => {
    const p = room.players.get(socket.id);
    if (!p || !p.inRace || p.finished || room.phase !== 'racing') return;
    p.finished = true;
    p.wpm = Math.min(300, Math.round(Number(wpm) || 0));
    p.accuracy = Math.min(100, Math.max(0, Math.round(Number(accuracy) || 0)));
    p.score = Math.round(p.wpm * p.accuracy / 100);
    p.timeMs = Date.now() - room.raceStart;
    if (room.mode === 'race') {
      p.progress = 1;
      p.place = ++room.finishCount;   // Sprint places are decided at the end
    }
    if (p.score > 0) recordScore(p, room.category);
    checkEveryoneDone();
    broadcast();
  });

  socket.on('disconnect', () => {
    room.players.delete(socket.id);
    if (room.hostId === socket.id) {
      const next = room.players.keys().next();
      room.hostId = next.done ? null : next.value;
    }
    checkEveryoneDone();
    broadcast();
  });
});

server.listen(PORT, () => {
  console.log(`\n🏁  Turbo Typers is running!  Open http://localhost:${PORT}\n`);
  console.log(`   Armenian keyboard test page: http://localhost:${PORT}/keyboard-test\n`);
  console.log(`   To share it, open a second terminal and run:`);
  console.log(`   cloudflared tunnel --url http://localhost:${PORT}\n`);
});
