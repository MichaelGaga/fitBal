// Beeps, a buzz and a screen that stays on. A phone only allows these after a tap, so wakeUp is called from one.
import NoSleep from 'nosleep.js/dist/NoSleep.min.js';
import { beeps, spent } from '../model/clock.js';

const NOTES = { tick: [[660, 0, .11]], go: [[1100, 0, .45]], swap: [[880, 0, .16], [660, .2, .3]], end: [[880, 0, .16], [1100, .2, .16], [1320, .4, .5]] };
let audio = null, lock = null, held = false, planned = [];

export function wakeUp() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient'; // iPhone: play along with your music instead of stopping it
    const Audio = window.AudioContext || window.webkitAudioContext; if (!audio && Audio) audio = new Audio();
    if (audio && audio.state !== 'running') Promise.resolve(audio.resume()).catch(() => {});
  } catch { audio = null; }
}
export function stayOn(on) {
  if (on === held) return;
  held = on;
  try { lock = lock || new NoSleep(); if (on) Promise.resolve(lock.enable()).then(() => { if (!held) lock.disable(); }).catch(() => { held = false; }); else lock.disable(); } catch { /* the screen may switch off; the clock is still right after it */ }
}
export function hush() { for (const o of planned) { try { o.stop(); o.disconnect(); } catch { /* already over */ } } planned = []; }
// every beep is planned at once, so none comes late when the phone is busy
export function plan(clock, now) {
  hush(); if (!audio || !clock || clock.halt != null) return;
  const gone = spent(clock, now);
  for (const [at, kind] of beeps(clock)) if (at > gone) for (const [pitch, after, long] of NOTES[kind]) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at - gone + after;
    o.frequency.value = pitch; o.type = 'triangle'; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.7, t + .01); g.gain.setValueAtTime(.7, t + long - .04); g.gain.linearRampToValueAtTime(0, t + long);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + long); planned.push(o);
  }
}
export const buzz = (long) => { try { if (navigator.vibrate) navigator.vibrate(long ? [200, 100, 300] : 150); } catch { /* iPhones have none in a browser */ } };
