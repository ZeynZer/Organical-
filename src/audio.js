// Sons synthétisés en direct (aucun fichier) : discrets, organiques, jamais criards.
let ac = null, master = null, muted = false, lastDig = 0, birdT = 3, cricketT = 1;
try { muted = localStorage.getItem('organical-mute') === '1'; } catch (e) { /* stockage indisponible */ }
export const isMuted = () => muted;
export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.55; master.connect(ac.destination); } catch (e) { ac = null; }
}
export function setMuted(m) { muted = m; try { localStorage.setItem('organical-mute', m ? '1' : '0'); } catch (e) { /* ignore */ } if (master) master.gain.setTargetAtTime(m ? 0 : 0.55, ac.currentTime, 0.05); }

function tone(f, t0, dur, type = 'sine', vol = 0.15, f2 = 0, att = 0.005) {
  if (!ac || muted) return;
  const t = ac.currentTime + t0, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
let nbuf = null;
function noise(t0, dur, vol, fc, q = 1, fc2 = 0, type = 'bandpass') {
  if (!ac || muted) return;
  if (!nbuf) { nbuf = ac.createBuffer(1, ac.sampleRate * 0.6, ac.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + t0, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = nbuf; f.type = type; f.frequency.setValueAtTime(fc, t); if (fc2) f.frequency.exponentialRampToValueAtTime(fc2, t + dur); f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.02);
}
export const sfx = {
  tap() { tone(740, 0, 0.07, 'sine', 0.05); },
  send() { noise(0, 0.18, 0.12, 500, 0.8, 200); tone(220, 0, 0.14, 'triangle', 0.06, 140); },
  dig() { if (!ac) return; const n = ac.currentTime; if (n - lastDig < 0.11) return; lastDig = n; noise(0, 0.05, 0.035, 500 + Math.random() * 500, 0.9); },
  find() { tone(880, 0, 0.12, 'triangle', 0.07); tone(1320, 0.06, 0.18, 'sine', 0.06); },
  drop() { noise(0, 0.07, 0.1, 900, 1.4); tone(300, 0, 0.09, 'triangle', 0.06, 180); },
  load() { tone(520, 0, 0.06, 'sine', 0.04, 620); },
  forge() { noise(0, 0.35, 0.05, 2400, 3, 900); tone(980, 0.02, 0.16, 'sine', 0.04); },
  sell(n) { const k = Math.min(9, 2 + n); for (let i = 0; i < k; i++) { tone(1180 + i * 70, i * 0.055, 0.16, 'sine', 0.07); tone(2360 + i * 140, i * 0.055 + 0.01, 0.1, 'sine', 0.025); } },
  coin() { tone(1560, 0, 0.09, 'sine', 0.03); },
  whoosh(inward) { noise(0, 0.6, 0.12, inward ? 300 : 2400, 0.7, inward ? 2400 : 300); tone(inward ? 180 : 360, 0, 0.5, 'sine', 0.05, inward ? 360 : 160, 0.15); },
  glass() { tone(2093, 0, 0.25, 'sine', 0.035); tone(3136, 0.02, 0.2, 'sine', 0.02); },
  evolve() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.3, 'triangle', 0.07)); tone(2093, 0.3, 0.5, 'sine', 0.03); },
  // t : rareté (0 commun, 1 rare, 2 précieux) ; plus le minerai est rare, plus l'accord est ample.
  discover(t = 0) {
    [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, i * 0.08, 0.45 + t * 0.2, 'sine', 0.06)); noise(0.1, 0.6 + t * 0.4, 0.03, 6000, 2);
    if (t >= 1) { [392, 494, 587].forEach((f) => tone(f, 0, 0.9 + t * 0.3, 'triangle', 0.045)); [2349, 2637, 3136].forEach((f, i) => tone(f, 0.45 + i * 0.07, 0.6, 'sine', 0.025)); }
    if (t >= 2) { tone(98, 0, 1.6, 'sine', 0.12, 196, 0.3); [1047, 1319, 1568, 2093, 2637, 3136].forEach((f, i) => tone(f, 0.6 + i * 0.06, 0.9, 'sine', 0.035)); noise(0, 1.4, 0.035, 300, 0.7, 3000); }
  },
  biome() { tone(130, 0, 1.4, 'sine', 0.1, 196, 0.25); [392, 523, 659].forEach((f, i) => tone(f, 0.15 + i * 0.12, 1, 'triangle', 0.04)); noise(0, 1.2, 0.025, 400, 0.6, 1800); },
  boost() { tone(380, 0, 0.25, 'sawtooth', 0.025, 900); tone(760, 0.05, 0.2, 'sine', 0.05, 1500); },
  claim() { [659, 831, 988, 1319].forEach((f, i) => tone(f, i * 0.06, 0.35, 'triangle', 0.07)); },
  event() { tone(220, 0, 0.6, 'triangle', 0.05, 330); [660, 880].forEach((f, i) => tone(f, 0.12 + i * 0.1, 0.35, 'sine', 0.045)); noise(0, 0.5, 0.025, 1200, 1.2, 3000); },
  hit() { noise(0, 0.08, 0.12, 1800 + Math.random() * 800, 2); tone(160 + Math.random() * 40, 0, 0.08, 'triangle', 0.06, 110); },
  rebirth() { tone(65, 0, 2.2, 'sine', 0.14, 130, 0.4); [262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2 + i * 0.12, 1.4, 'triangle', 0.045)); noise(0, 2, 0.04, 200, 0.6, 5000); },
  nope() { tone(220, 0, 0.12, 'triangle', 0.05, 180); },
};
// Ambiance : oiseaux le jour, grillons la nuit.
export function ambient(dt, day, night) {
  if (!ac || muted) return;
  if (day > 0.5 && (birdT -= dt) <= 0) { birdT = 4 + Math.random() * 7; const b = 2600 + Math.random() * 1400, n = 2 + ((Math.random() * 3) | 0); for (let i = 0; i < n; i++) tone(b, i * 0.11, 0.08, 'sine', 0.018, b * 1.35); }
  if (night > 0.5 && (cricketT -= dt) <= 0) { cricketT = 0.7 + Math.random() * 1.4; for (let i = 0; i < 3; i++) tone(4300, i * 0.045, 0.03, 'sine', 0.012); }
}
