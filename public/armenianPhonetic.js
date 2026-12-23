// ============================================================
//  ARMENIAN PHONETIC KEYBOARD MAP
//  Windows "Armenian Phonetic" layout (KLID 0002042B)
//
//  Each line is one PHYSICAL key on the keyboard:
//      KeyCode:  [ 'normal letter', 'letter with Shift' ]
//
//  The key code is the key's POSITION on a US keyboard
//  (KeyA = the key with "A" printed on it), so this works no
//  matter what language the iPad is set to.
//
//  To fix a letter, just change the character in quotes and
//  save. Check your change at  /keyboard-test
//
//  Keys NOT listed here (Space, Backspace, Enter, Tab…) work
//  normally.
// ============================================================

window.ARMENIAN_PHONETIC = {

  // ----- Number row:  ` 1 2 3 4 5 6 7 8 9 0 - = -----
  Backquote:    ['՝', '՜'],   // Armenian comma / Armenian exclamation mark
  Digit1:       ['է', 'Է'],
  Digit2:       ['թ', 'Թ'],
  Digit3:       ['փ', 'Փ'],
  Digit4:       ['ձ', 'Ձ'],
  Digit5:       ['ջ', 'Ջ'],
  Digit6:       ['ւ', 'Ւ'],
  Digit7:       ['և', 'և'],   // ligature "ev" (same with or without Shift)
  Digit8:       ['ր', 'Ր'],
  Digit9:       ['չ', 'Չ'],
  Digit0:       ['ճ', 'Ճ'],
  Minus:        ['-', '—'],   // hyphen / long dash
  Equal:        ['ժ', 'Ժ'],

  // ----- Top row:  Q W E R T Y U I O P [ ] \ -----
  KeyQ:         ['ք', 'Ք'],
  KeyW:         ['ո', 'Ո'],
  KeyE:         ['ե', 'Ե'],
  KeyR:         ['ռ', 'Ռ'],
  KeyT:         ['տ', 'Տ'],
  KeyY:         ['ը', 'Ը'],
  KeyU:         ['ւ', 'Ւ'],
  KeyI:         ['ի', 'Ի'],
  KeyO:         ['օ', 'Օ'],
  KeyP:         ['պ', 'Պ'],
  BracketLeft:  ['խ', 'Խ'],
  BracketRight: ['ծ', 'Ծ'],
  Backslash:    ['շ', 'Շ'],

  // ----- Home row:  A S D F G H J K L ; ' -----
  KeyA:         ['ա', 'Ա'],
  KeyS:         ['ս', 'Ս'],
  KeyD:         ['դ', 'Դ'],
  KeyF:         ['ֆ', 'Ֆ'],
  KeyG:         ['գ', 'Գ'],
  KeyH:         ['հ', 'Հ'],
  KeyJ:         ['յ', 'Յ'],
  KeyK:         ['կ', 'Կ'],
  KeyL:         ['լ', 'Լ'],
  Semicolon:    [';', '։'],   // Shift + ;  =  Armenian full stop ։
  Quote:        ['՛', '"'],   // Armenian emphasis mark / quote

  // ----- Bottom row:  Z X C V B N M , . / -----
  KeyZ:         ['զ', 'Զ'],
  KeyX:         ['ղ', 'Ղ'],
  KeyC:         ['ց', 'Ց'],
  KeyV:         ['վ', 'Վ'],
  KeyB:         ['բ', 'Բ'],
  KeyN:         ['ն', 'Ն'],
  KeyM:         ['մ', 'Մ'],
  Comma:        [',', '<'],
  Period:       ['․', '>'],   // Armenian-style dot
  Slash:        ['/', '՞'],   // Shift + /  =  Armenian question mark ՞

  // ----- Extra key some keyboards have next to Left Shift -----
  IntlBackslash: ['»', '«']
};
