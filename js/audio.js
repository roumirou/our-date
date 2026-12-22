// All sound is synthesised here: quiet lake noise and small effects. The song, if any, plays low so it never covers the call.
import { MUSIC } from './content.js';

let ctx, master, song, muted = false;

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

function pluck(m, t, vol, len = 1.6) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle'; o.frequency.value = hz(m);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(master); o.start(t); o.stop(t + len);
}

function noise(seconds) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = b; return s;
}

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.6; master.connect(ctx.destination);
  const n = noise(4), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  n.loop = true; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0.05;
  lfo.frequency.value = 0.16; lg.gain.value = 0.03; lfo.connect(lg).connect(g.gain); lfo.start();
  n.connect(f).connect(g).connect(master); n.start();
  if (MUSIC) {
    song = new Audio(MUSIC); song.loop = true;
    const vol = ctx.createGain(); vol.gain.value = 0.3; // iPhones ignore audio.volume, so the level is set here
    ctx.createMediaElementSource(song).connect(vol).connect(master);
    song.play().catch((e) => console.warn('music did not start:', e.message));
  }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.6, ctx.currentTime, 0.08);
  return muted;
}

export const songState = () => song && { playing: !song.paused, at: song.currentTime, length: song.duration, gain: master.gain.value };

export function chime() {
  if (!ctx) return;
  [76, 79, 84, 88].forEach((m, i) => pluck(m, ctx.currentTime + i * 0.08, 0.12, 1.4));
}

export function boom() {
  if (!ctx) return;
  const n = noise(1), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
  f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(80, t + 0.9);
  g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
  n.connect(f).connect(g).connect(master); n.start();
}
