// ============================================================
//  ARMENIAN KEYBOARD HELPERS
//  - turns a key press into an Armenian letter (using the map
//    in armenianPhonetic.js)
//  - draws the on-screen keyboard and highlights the next key
//  You shouldn't need to edit this file to fix a letter —
//  edit armenianPhonetic.js instead.
// ============================================================

(function () {
  const MAP = window.ARMENIAN_PHONETIC;

  // What is printed on each key of a US keyboard [normal, shift].
  // Used for the small Latin labels and as a backup when a
  // browser doesn't report the physical key.
  const US = {
    Backquote: ['`', '~'], Digit1: ['1', '!'], Digit2: ['2', '@'], Digit3: ['3', '#'], Digit4: ['4', '$'],
    Digit5: ['5', '%'], Digit6: ['6', '^'], Digit7: ['7', '&'], Digit8: ['8', '*'], Digit9: ['9', '('],
    Digit0: ['0', ')'], Minus: ['-', '_'], Equal: ['=', '+'],
    KeyQ: ['q', 'Q'], KeyW: ['w', 'W'], KeyE: ['e', 'E'], KeyR: ['r', 'R'], KeyT: ['t', 'T'], KeyY: ['y', 'Y'],
    KeyU: ['u', 'U'], KeyI: ['i', 'I'], KeyO: ['o', 'O'], KeyP: ['p', 'P'], BracketLeft: ['[', '{'],
    BracketRight: [']', '}'], Backslash: ['\\', '|'],
    KeyA: ['a', 'A'], KeyS: ['s', 'S'], KeyD: ['d', 'D'], KeyF: ['f', 'F'], KeyG: ['g', 'G'], KeyH: ['h', 'H'],
    KeyJ: ['j', 'J'], KeyK: ['k', 'K'], KeyL: ['l', 'L'], Semicolon: [';', ':'], Quote: ["'", '"'],
    KeyZ: ['z', 'Z'], KeyX: ['x', 'X'], KeyC: ['c', 'C'], KeyV: ['v', 'V'], KeyB: ['b', 'B'], KeyN: ['n', 'N'],
    KeyM: ['m', 'M'], Comma: [',', '<'], Period: ['.', '>'], Slash: ['/', '?']
  };
  const US_KEY_TO_CODE = {};
  Object.entries(US).forEach(([code, [n, s]]) => {
    if (!(n in US_KEY_TO_CODE)) US_KEY_TO_CODE[n] = { code, shift: false };
    if (!(s in US_KEY_TO_CODE)) US_KEY_TO_CODE[s] = { code, shift: true };
  });

  // Keyboard rows for the on-screen diagram
  const ROWS = [
    ['Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'Backspace'],
    ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', 'Backslash'],
    ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'],
    ['ShiftLeft', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash', 'ShiftRight'],
    ['Space']
  ];
  const SPECIAL_LABELS = { Backspace: '⌫ delete', ShiftLeft: '⇧ shift', ShiftRight: '⇧ shift', Space: 'space' };

  // Armenian character → which key (and whether Shift is needed).
  // Letter rows go first so "ւ" points to U (not 6).
  const CHAR_TO_KEY = { ' ': { code: 'Space', shift: false } };
  [...ROWS.slice(1), ROWS[0]].flat().forEach(code => {
    const pair = MAP[code];
    if (!pair) return;
    if (!(pair[0] in CHAR_TO_KEY)) CHAR_TO_KEY[pair[0]] = { code, shift: false };
    if (!(pair[1] in CHAR_TO_KEY)) CHAR_TO_KEY[pair[1]] = { code, shift: true };
  });

  // Returns the Armenian character for a keydown event, or null if
  // the key should behave normally (Space, Backspace, arrows, shortcuts…)
  function convertKeyEvent(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return null;
    let code = e.code;
    let shift = e.shiftKey;
    if (!MAP[code]) {
      // Backup: some browsers don't report the physical key — use the US letter instead
      const hit = US_KEY_TO_CODE[e.key];
      if (!hit || !MAP[hit.code]) return null;
      code = hit.code;
      shift = hit.shift;
    }
    const [normal, shifted] = MAP[code];
    const isLetter = normal !== shifted && normal.toUpperCase() === shifted;
    if (isLetter && e.getModifierState && e.getModifierState('CapsLock')) shift = !shift;
    return shift ? shifted : normal;
  }

  // Makes an <input> type Armenian while isOn() returns true.
  // onChange is called after each inserted letter.
  function attach(input, isOn, onChange) {
    input.addEventListener('keydown', e => {
      if (!isOn()) return;
      const ch = convertKeyEvent(e);
      if (ch === null) return;
      e.preventDefault();
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      input.value = input.value.slice(0, start) + ch + input.value.slice(end);
      input.setSelectionRange(start + ch.length, start + ch.length);
      if (onChange) onChange(ch, e);
    });
  }

  // Draws the keyboard into a container element
  function renderDiagram(container) {
    container.innerHTML = ROWS.map((row, r) =>
      `<div class="kb-row kb-row-${r}">` + row.map(code => {
        if (SPECIAL_LABELS[code]) {
          return `<div class="kb-key kb-wide kb-${code}" data-code="${code}"><span class="kb-hy">${SPECIAL_LABELS[code]}</span></div>`;
        }
        const pair = MAP[code] || ['', ''];
        const lat = (US[code] || [''])[0].toUpperCase();
        const shiftHint = pair[1] !== pair[0] && pair[0].toUpperCase() !== pair[1] ? `<span class="kb-sh">${pair[1]}</span>` : '';
        return `<div class="kb-key" data-code="${code}"><span class="kb-lat">${lat}</span>${shiftHint}<span class="kb-hy">${pair[0]}</span></div>`;
      }).join('') + '</div>'
    ).join('');
  }

  function clearHighlight(container) {
    container.querySelectorAll('.kb-next, .kb-press').forEach(k => k.classList.remove('kb-next', 'kb-press'));
  }

  // Lights up the key for a character (or 'Backspace')
  function highlight(container, ch) {
    clearHighlight(container);
    if (ch == null) return;
    const codes = [];
    if (ch === 'Backspace') codes.push('Backspace');
    else {
      const k = CHAR_TO_KEY[ch];
      if (!k) return;
      codes.push(k.code);
      if (k.shift) codes.push('ShiftLeft', 'ShiftRight');
    }
    codes.forEach(c => { const el = container.querySelector(`[data-code="${c}"]`); if (el) el.classList.add('kb-next'); });
  }

  // Briefly flashes a key (used on the test page)
  function flash(container, code) {
    const el = container.querySelector(`[data-code="${code}"]`);
    if (!el) return;
    el.classList.add('kb-press');
    setTimeout(() => el.classList.remove('kb-press'), 250);
  }

  const hasArmenian = text => /[Ա-֏]/.test(text || '');

  window.ArmenianKeyboard = { convertKeyEvent, attach, renderDiagram, highlight, flash, hasArmenian, CHAR_TO_KEY, US, ROWS };
})();
