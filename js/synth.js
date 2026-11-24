/**
 * synth.js — plays a note out loud when the user clicks/taps a key.
 * play(midi) starts immediately and returns {release()}: call release() on key-up for a damper-like fade
 * (never sooner than MIN_NOTE_S after key-down). A held note decays slowly over ~5 s, like a piano.
 */
const MIN_NOTE_S = 0.3, DECAY_S = 5;

export class Synth {
  constructor(hub, tuning) { this.hub = hub; this.tuning = tuning; }
  play(midi) {
    const ctx = this.hub.ctx; ctx.resume();
    const t = ctx.currentTime, f = this.tuning.freq(midi);
    const o = ctx.createOscillator(), o2 = ctx.createOscillator();      // fundamental + octave overtone
    const env = ctx.createGain(), rel = ctx.createGain(), g2 = ctx.createGain();
    o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2; g2.gain.value = .25;
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(.35, t + .01); env.gain.exponentialRampToValueAtTime(.001, t + DECAY_S);
    o.connect(env); o2.connect(g2).connect(env); env.connect(rel); rel.connect(ctx.destination);
    o.start(t); o2.start(t); o.stop(t + DECAY_S + .1); o2.stop(t + DECAY_S + .1);
    return { release: () => { const r = Math.max(ctx.currentTime, t + MIN_NOTE_S); rel.gain.setTargetAtTime(0, r, .1); o.stop(r + 1); o2.stop(r + 1); } };
  }
}
