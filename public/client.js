// ============================================================
//  TURBO TYPERS — browser code
//  Handles the join screen, the race track, and the typing.
// ============================================================

const socket = io();
const $ = id => document.getElementById(id);

const COLORS = ['#ffd23f', '#ff4d8d', '#3de0ff', '#3ddc84', '#ff8a3d', '#a66bff', '#ff5a5f', '#f5f5f5'];

let state = null;          // latest room state from the server
let joined = false;
let myName = '';
let myColor = COLORS[0];

// ---------- little helpers ----------
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
};
const fmtTime = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');

function carSVG(color) {
  return `<svg viewBox="0 0 72 32" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 22 L4 18 Q4 15 8 14 L18 12 L26 5 Q28 4 31 4 L44 4 Q48 4 51 7 L56 12 L64 13 Q69 14 69 19 L69 22 Z" fill="${color}"/>
    <path d="M28 7 L42 7 L42 12 L22 12 Z" fill="#cfe8ff" opacity=".9"/>
    <path d="M45 7 Q48 7 50 9 L53 12 L45 12 Z" fill="#cfe8ff" opacity=".9"/>
    <rect x="62" y="15" width="6" height="3" rx="1.5" fill="#fff6b0"/>
    <rect x="4" y="15" width="4" height="3" rx="1" fill="#ff4040"/>
    <path d="M10 18 L60 18" stroke="rgba(0,0,0,.25)" stroke-width="1.5"/>
    <circle cx="18" cy="23" r="6" fill="#111"/><circle cx="18" cy="23" r="2.6" fill="#999"/>
    <circle cx="55" cy="23" r="6" fill="#111"/><circle cx="55" cy="23" r="2.6" fill="#999"/>
  </svg>`;
}

// ============================================================
//  JOIN SCREEN
// ============================================================
myName = store.get('tt-name') || '';
myColor = store.get('tt-color') || COLORS[Math.floor(Math.random() * COLORS.length)];
$('name-input').value = myName;

function drawColorPicker() {
  $('color-picker').innerHTML = COLORS.map(c =>
    `<button class="swatch ${c === myColor ? 'selected' : ''}" style="background:${c};color:${c}" data-color="${c}" aria-label="color ${c}"></button>`
  ).join('');
  $('car-preview').innerHTML = carSVG(myColor);
}
$('color-picker').addEventListener('click', e => {
  const c = e.target.dataset.color;
  if (c) { myColor = c; drawColorPicker(); }
});
drawColorPicker();

function join() {
  const name = $('name-input').value.trim();
  if (!name) { $('name-input').focus(); $('name-input').placeholder = 'Please type your name first!'; return; }
  myName = name.slice(0, 16);
  store.set('tt-name', myName);
  store.set('tt-color', myColor);
  joined = true;
  socket.emit('join', { name: myName, color: myColor });
  $('join-screen').classList.remove('active');
  $('game-screen').classList.add('active');
}
$('join-btn').addEventListener('click', join);
$('name-input').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });

// If the connection drops and comes back, rejoin automatically
socket.on('connect', () => { if (joined) socket.emit('join', { name: myName, color: myColor }); });

ArmenianKeyboard.renderDiagram($('kb-diagram'));

// ============================================================
//  TYPING ENGINE
// ============================================================
const race = {
  active: false,      // am I typing right now?
  setUp: false,       // has this race's text been loaded?
  text: '',
  words: [],
  wordIdx: 0,
  charsDone: 0,       // characters of fully finished words (incl. spaces)
  typed: '',          // what's in the input box
  keys: 0,            // total characters typed
  errors: 0,          // wrong characters typed
  start: 0,
  finished: false,
  countdownEnd: 0,
  armenian: false,    // true when the text is Armenian → key presses become Armenian letters
  sprint: false,      // true in 30-Second Sprint mode
  sprintEnd: 0        // when the sprint's time runs out
};

const input = $('type-input');

function currentTarget() {
  const w = race.words[race.wordIdx] || '';
  return race.wordIdx < race.words.length - 1 ? w + ' ' : w;
}

function normalize(val, target) {
  // iPads like to turn ' and " into curly quotes — treat them as the same
  let out = val.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
  // Accept a normal colon for the Armenian full stop ։
  out = [...out].map((ch, i) => (ch === ':' && target[i] === '։') ? '։' : ch).join('');
  return out;
}

function correctPrefix(val, target) {
  let i = 0;
  while (i < val.length && i < target.length && val[i] === target[i]) i++;
  return i;
}

function score() {
  return Math.round(wpm() * accuracy() / 100);
}

function wpm() {
  const minutes = (Date.now() - race.start) / 60000;
  if (minutes <= 0) return 0;
  const chars = race.charsDone + correctPrefix(race.typed, currentTarget());
  return Math.round((chars / 5) / minutes);
}
function accuracy() {
  return race.keys === 0 ? 100 : Math.max(0, Math.round((race.keys - race.errors) / race.keys * 100));
}

function setupRace(text, countdownLeft, mode) {
  Object.assign(race, {
    sprint: mode === 'sprint', sprintEnd: 0, armenian: ArmenianKeyboard.hasArmenian(text),
    active: false, setUp: true, text, words: text.split(' '), wordIdx: 0, charsDone: 0,
    typed: '', keys: 0, errors: 0, start: 0, finished: false,
    countdownEnd: Date.now() + countdownLeft
  });
  input.value = '';
  lastLen = 0;
  input.disabled = true;
  input.classList.remove('error');
  $('finished-note').classList.add('hidden');
  $('hy-panel').classList.toggle('hidden', !race.armenian);
  renderText();
  updateStats();
  runCountdown();
}

let countdownTimer = null;
function runCountdown() {
  clearInterval(countdownTimer);
  const box = $('countdown');
  box.classList.remove('hidden', 'go');
  let shown = null;
  const tick = () => {
    const left = race.countdownEnd - Date.now();
    const n = Math.ceil(left / 1000) - 1;   // 3, 2, 1, then GO
    const label = n >= 1 ? String(n) : 'GO!';
    if (label !== shown) {
      shown = label;
      box.innerHTML = `<span class="pop">${label}</span>`;
      box.classList.toggle('go', label === 'GO!');
    }
    if (left <= 0) {
      clearInterval(countdownTimer);
      beginTyping();
      setTimeout(() => box.classList.add('hidden'), 600);
    }
  };
  tick();
  countdownTimer = setInterval(tick, 100);
}

function beginTyping() {
  if (race.active || race.finished || !race.setUp) return;
  race.active = true;
  race.start = Date.now();
  if (race.sprint) race.sprintEnd = race.start + (state ? state.sprintMs : 30000);
  input.disabled = false;
  input.focus();
}

let lastLen = 0;
// Armenian mode: turn physical key presses into Armenian letters
ArmenianKeyboard.attach(input, () => race.armenian && race.active && !race.finished, () => onTyped());

input.addEventListener('input', onTyped);

function onTyped() {
  if (!race.active || race.finished) return;
  const target = currentTarget();
  let val = normalize(input.value, target);
  if (val.length > target.length + 8) val = val.slice(0, target.length + 8); // don't let mistakes run on forever

  // Count new keystrokes and mistakes (only the first wrong letter counts, not the ones after it)
  if (val.length > lastLen) {
    for (let i = lastLen; i < val.length; i++) {
      race.keys++;
      if (val.slice(0, i) === target.slice(0, i) && val[i] !== target[i]) race.errors++;
    }
  }

  if (val === target) {
    // Word complete!
    race.charsDone += target.length;
    race.wordIdx++;
    val = '';
    if (race.wordIdx >= race.words.length) {
      finishRace();
    } else {
      socket.emit('progress', { progress: race.charsDone / race.text.length, wpm: wpm(), accuracy: accuracy() });
    }
  }

  race.typed = val;
  lastLen = val.length;
  if (input.value !== val) input.value = val;
  input.classList.toggle('error', correctPrefix(val, target) < val.length);
  renderText();
  updateStats();
}
input.addEventListener('paste', e => e.preventDefault());   // no copy-paste cheating 😄
input.addEventListener('drop', e => e.preventDefault());
$('text-box').addEventListener('click', () => { if (race.active) input.focus(); });

function finishRace() {
  race.finished = true;
  race.active = false;
  input.disabled = true;
  input.value = '';
  input.blur();
  if (race.sprint) {
    // Time's up! Send the final speed and accuracy
    const finalWpm = wpm();
    socket.emit('finish', { wpm: finalWpm, accuracy: accuracy() });
    $('stat-wpm').textContent = finalWpm;
    $('stat-score').textContent = score();
    $('stat-time').textContent = '0:00';
    $('finished-note').textContent = `⏰ Time's up! Your score: ${score()}`;
    $('finished-note').classList.remove('hidden');
    renderText();
    return;
  }
  const finalWpm = Math.round((race.text.length / 5) / ((Date.now() - race.start) / 60000));
  socket.emit('finish', { wpm: finalWpm, accuracy: accuracy() });
  $('stat-wpm').textContent = finalWpm;
  $('finished-note').textContent = 'You crossed the finish line! 🎉';
  $('finished-note').classList.remove('hidden');
}

function renderText() {
  const box = $('text-box');
  if (!race.setUp) { box.innerHTML = ''; return; }
  const done = race.words.slice(0, race.wordIdx).join(' ') + (race.wordIdx > 0 ? ' ' : '');
  if (race.wordIdx >= race.words.length) { box.innerHTML = `<span class="done">${esc(race.text)}</span>`; return; }

  const target = currentTarget();
  const word = race.words[race.wordIdx];
  const ok = correctPrefix(race.typed, target);
  const bad = Math.min(race.typed.length - ok, target.length - ok);
  const rest = race.words.slice(race.wordIdx + 1).join(' ');

  const part = (from, to, cls) => {
    let html = '';
    for (let i = from; i < to; i++) {
      const inWord = i < word.length;
      html += `<span class="${cls}${inWord ? ' cur' : ''}">${esc(target[i])}</span>`;
    }
    return html;
  };
  box.innerHTML =
    `<span class="done">${esc(done)}</span>` +
    part(0, ok, 'cur-ok') +
    part(ok, ok + bad, 'cur-bad') +
    (race.active ? '<span class="caret"></span>' : '') +
    part(ok + bad, target.length, '') +
    esc(rest);

  // Armenian mode: light up the next key (or delete if there's a mistake)
  if (race.armenian) {
    const nextKey = bad > 0 || race.typed.length > ok ? 'Backspace' : target[ok];
    ArmenianKeyboard.highlight($('kb-diagram'), race.active ? nextKey : target[0]);
  }

  // Long Sprint texts: scroll so the line being typed stays in view
  const caret = box.querySelector('.caret') || box.querySelector('.cur');
  if (caret) box.scrollTop = Math.max(0, caret.offsetTop - box.offsetTop - 50);
  else box.scrollTop = 0;
}

function updateStats() {
  $('stat-score-box').classList.toggle('hidden', !race.sprint);
  $('stat-time-label').textContent = race.sprint ? 'Time left' : 'Time';
  if (!race.finished) {
    $('stat-wpm').textContent = race.active ? wpm() : 0;
    $('stat-score').textContent = race.active ? score() : 0;
    if (race.sprint) {
      const left = race.active ? Math.max(0, race.sprintEnd - Date.now()) : (state ? state.sprintMs : 30000);
      $('stat-time').textContent = fmtTime(left + 999);
      $('stat-time').parentElement.classList.toggle('low', race.active && left < 5000);
    } else {
      $('stat-time').textContent = race.active ? fmtTime(Date.now() - race.start) : '0:00';
      $('stat-time').parentElement.classList.remove('low');
    }
  }
  $('stat-acc').textContent = accuracy() + '%';
}
setInterval(() => {
  if (!race.active) return;
  updateStats();
  if (race.sprint && Date.now() >= race.sprintEnd) finishRace();
}, 250);

// In a Sprint, send my live speed & accuracy every second so the cars keep moving
setInterval(() => {
  if (race.active && race.sprint) {
    socket.emit('progress', { progress: race.charsDone / race.text.length, wpm: wpm(), accuracy: accuracy() });
  }
}, 1000);

// Race time-left clock in the track header
let raceEndsAt = 0;
setInterval(() => {
  const el = $('race-timer');
  if (state && state.phase === 'racing' && raceEndsAt) el.textContent = '⏱ ' + fmtTime(Math.max(0, raceEndsAt - Date.now())) + ' left';
  else el.textContent = '';
}, 500);

// ============================================================
//  DRAWING THE PAGE FROM THE SERVER'S STATE
// ============================================================
let lastPhase = null;

socket.on('state', s => {
  state = s;
  if (!joined) return;
  const me = s.players.find(p => p.id === socket.id);
  const iAmRacing = me && me.inRace;

  // A new race just began counting down
  if (s.phase === 'countdown' && (lastPhase !== 'countdown') && iAmRacing) setupRace(s.text, s.countdownLeft, s.mode);
  // Safety net: server says GO but my countdown hasn't finished
  if (s.phase === 'racing' && iAmRacing && race.setUp && !race.active && !race.finished) {
    clearInterval(countdownTimer); $('countdown').classList.add('hidden'); beginTyping();
  }
  if (s.phase === 'racing') { if (lastPhase !== 'racing' || !raceEndsAt) raceEndsAt = Date.now() + s.raceTimeLeft; }
  else raceEndsAt = 0;
  if (s.phase === 'lobby' || s.phase === 'results') {
    race.active = false; input.disabled = true; race.setUp = s.phase === 'results' ? race.setUp : false;
    clearInterval(countdownTimer); $('countdown').classList.add('hidden');
  }
  lastPhase = s.phase;

  // Finish-line message with my place
  if (me && me.finished && me.place) {
    $('finished-note').textContent = s.mode === 'sprint'
      ? `You came ${ordinal(me.place)}! 🎉  Score ${me.score} (${me.wpm} WPM × ${me.accuracy}%)`
      : `You finished ${ordinal(me.place)}! 🎉  ${me.wpm} WPM`;
  }

  drawMe(me);
  drawTrack(s);
  drawPanels(s, me);
  drawPlayers(s);
  drawLeaderboard(s);
});

function drawMe(me) {
  $('me-badge').innerHTML = `<span class="dot" style="background:${myColor}"></span>${esc(myName)}${me && me.id === state.hostId ? ' 👑' : ''}`;
}

function drawTrack(s) {
  const racing = s.phase !== 'lobby';
  const list = racing ? s.players.filter(p => p.inRace) : s.players;
  const sprint = s.mode === 'sprint';
  $('track-title').textContent = {
    lobby: '🏎️ Starting grid', countdown: '🚦 Get ready…',
    racing: sprint ? '⏱️ Sprint in progress' : '🔥 Race in progress', results: '🏁 Final positions'
  }[s.phase];
  // In a Sprint, cars move by score (speed × accuracy). The leader sits near the
  // finish line and everyone else is placed compared to them.
  const topScore = Math.max(0, ...list.map(p => p.score || 0));
  const scale = Math.max(40, topScore * 1.1);

  if (list.length === 0) { $('track').innerHTML = '<div class="track-empty">No racers yet…</div>'; return; }

  // Keep existing lane elements so the cars slide smoothly
  const track = $('track');
  if (track.querySelector('.track-empty')) track.innerHTML = '';
  const existing = new Map([...track.children].map(el => [el.dataset.id, el]));
  const wanted = new Set(list.map(p => p.id));
  existing.forEach((el, id) => { if (!wanted.has(id)) el.remove(); });

  list.forEach(p => {
    let lane = existing.get(p.id);
    if (!lane) {
      lane = document.createElement('div');
      lane.className = 'lane';
      lane.dataset.id = p.id;
      lane.innerHTML = `<div class="lane-road"><div class="car"><div class="car-name"></div><div class="car-body"></div></div></div><div class="lane-info"></div>`;
      track.appendChild(lane);
    } else {
      track.appendChild(lane); // keeps order consistent
    }
    lane.classList.toggle('me', p.id === socket.id);
    lane.querySelector('.car-name').textContent = p.name + (p.id === socket.id ? ' (you)' : '');
    const body = lane.querySelector('.car-body');
    if (body.dataset.color !== p.color) { body.innerHTML = carSVG(p.color); body.dataset.color = p.color; }
    const progress = !racing ? 0 : sprint ? Math.min(1, (p.score || 0) / scale) : p.progress;
    lane.querySelector('.car').style.left = `calc((100% - 72px) * ${progress})`;

    const info = lane.querySelector('.lane-info');
    if (sprint && racing && s.phase !== 'countdown') {
      info.innerHTML = p.place && s.phase === 'results'
        ? `<span class="place-badge p${p.place}">${ordinal(p.place)}</span><div>${p.score} pts</div>`
        : `<div class="score">${p.score || 0}</div>${p.accuracy}%`;
    } else if (p.place) info.innerHTML = `<span class="place-badge p${p.place}">${ordinal(p.place)}</span><div>${p.wpm} wpm</div>`;
    else if (racing && s.phase !== 'countdown') info.innerHTML = `<div class="wpm">${p.wpm}</div>wpm`;
    else info.innerHTML = '';
  });
}

function drawPanels(s, me) {
  const isHost = me && s.hostId === socket.id;
  const host = s.players.find(p => p.id === s.hostId);
  const show = (id, on) => $(id).classList.toggle('hidden', !on);

  show('lobby-panel', s.phase === 'lobby');
  show('race-panel', s.phase === 'countdown' || s.phase === 'racing');
  show('results-panel', s.phase === 'results');

  // ---- Lobby ----
  if (s.phase === 'lobby') {
    show('host-controls', isHost);
    show('guest-wait', !isHost);
    $('host-name').textContent = host ? host.name : 'the race leader';
    const cat = s.categories.find(c => c.key === s.category);
    $('guest-category').textContent = cat ? `${cat.emoji} ${cat.label}` : '';
    $('guest-mode').textContent = s.mode === 'sprint' ? '⏱️ 30-Second Sprint' : '🏁 Classic Race';
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('selected', b.dataset.mode === s.mode));
    $('start-btn').textContent = s.mode === 'sprint' ? 'Start sprint! ⏱️' : 'Start race! 🏁';

    $('category-buttons').innerHTML = s.categories.map(c =>
      `<button class="cat-btn ${c.key === s.category ? 'selected' : ''}" data-cat="${c.key}">${c.emoji} ${esc(c.label)}</button>`
    ).join('');
    show('custom-text', s.category === 'custom');
    if (document.activeElement !== $('custom-text')) $('custom-text').value = s.customText;
    $('start-btn').disabled = s.category === 'custom' && !s.customText.trim();
  }

  // ---- Racing ----
  if (s.phase === 'countdown' || s.phase === 'racing') {
    const spectator = !(me && me.inRace);
    show('spectator-note', spectator);
    input.classList.toggle('hidden', spectator);
    if (spectator) { $('text-box').innerHTML = esc(s.text); $('countdown').classList.add('hidden'); $('hy-panel').classList.add('hidden'); }
  }

  // ---- Results ----
  if (s.phase === 'results') {
    const sprint = s.mode === 'sprint';
    const racers = s.players.filter(p => p.inRace).sort((a, b) => {
      if (a.place && b.place) return a.place - b.place;
      if (a.place) return -1;
      if (b.place) return 1;
      return b.progress - a.progress;
    });
    const top = racers.filter(p => p.place && p.place <= 3);
    const order = [2, 1, 3].map(n => top.find(p => p.place === n)).filter(Boolean);
    $('podium').innerHTML = order.map(p => `
      <div class="podium-spot p${p.place}">
        <div class="car-mini">${carSVG(p.color)}</div>
        <div class="pname">${esc(p.name)}</div>
        <div class="pwpm">${sprint ? p.score + ' pts' : p.wpm + ' WPM'}</div>
        <div class="podium-block">${p.place}</div>
      </div>`).join('');
    $('results-list').innerHTML = racers.map(p => `
      <div class="result-row ${p.id === socket.id ? 'me' : ''}">
        <span class="rplace">${p.place ? ordinal(p.place) : '—'}</span>
        <span class="rname"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</span>
        <span>${sprint ? p.score + ' pts' : p.place ? p.wpm + ' WPM' : Math.round(p.progress * 100) + '% done'}</span>
        <span class="muted">${p.accuracy}% acc</span>
        <span class="muted">${sprint ? p.wpm + ' WPM' : p.timeMs ? fmtTime(p.timeMs) : 'DNF'}</span>
      </div>`).join('') || '<p class="empty">Nobody finished this one!</p>';
    show('results-host', isHost);
    show('results-guest', !isHost);
  }
}

function drawPlayers(s) {
  $('player-count').textContent = s.players.length;
  const iAmHost = s.hostId === socket.id;
  $('player-list').innerHTML = s.players.map(p => {
    let tag = '';
    if (s.phase === 'racing' || s.phase === 'countdown') tag = !p.inRace ? 'watching' : p.finished ? '🏁 done' : '⌨️ typing';
    const crown = p.id === s.hostId ? '👑'
      : iAmHost ? `<button class="crown-btn" data-host="${p.id}" title="Make ${esc(p.name)} the race leader">👑</button>` : '';
    return `<li><span class="dot" style="background:${p.color}"></span>
      <span class="pname">${esc(p.name)}${p.id === socket.id ? ' (you)' : ''}</span>
      ${p.wins ? `<span class="tag">🏆${p.wins}</span>` : ''}<span class="tag">${tag}</span>${crown}</li>`;
  }).join('');
}

function drawLeaderboard(s) {
  $('leaderboard').innerHTML = s.leaderboard.length
    ? s.leaderboard.map((e, i) => `
      <li><span class="lb-rank">${i + 1}</span>
        <span class="lb-name">${esc(e.name)}<small>${esc(e.category)} · ${e.accuracy}%</small></span>
        <span class="lb-wpm">${e.wpm}</span></li>`).join('')
    : '<li class="empty">Finish a race to get on the board!</li>';
}

// ============================================================
//  RACE LEADER BUTTONS
// ============================================================
$('mode-buttons').addEventListener('click', e => {
  const btn = e.target.closest('[data-mode]');
  if (btn) socket.emit('settings', { mode: btn.dataset.mode });
});
$('category-buttons').addEventListener('click', e => {
  const btn = e.target.closest('[data-cat]');
  if (btn) socket.emit('settings', { category: btn.dataset.cat });
});
let customTimer = null;
$('custom-text').addEventListener('input', () => {
  clearTimeout(customTimer);
  customTimer = setTimeout(() => socket.emit('settings', { customText: $('custom-text').value }), 300);
});
$('start-btn').addEventListener('click', () => {
  clearTimeout(customTimer);
  if (state && state.category === 'custom') socket.emit('settings', { customText: $('custom-text').value });
  socket.emit('start');
});
$('again-btn').addEventListener('click', () => socket.emit('start'));
$('lobby-btn').addEventListener('click', () => socket.emit('lobby'));
$('player-list').addEventListener('click', e => {
  const btn = e.target.closest('[data-host]');
  if (btn) socket.emit('makeHost', btn.dataset.host);
});
