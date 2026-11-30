/**
 * synth.js — plays a note out loud when the user clicks/taps a key.
 * play(midi) starts immediately and returns {release()}: call release() on key-up for a damper-like fade
 * (never sooner than MIN_NOTE_S after key-down). Uses recorded piano samples (SampleBank) when loaded,
 * otherwise a simple oscillator voice. Both honour the user's A4 so the sound matches their piano's tuning.
 */
const MIN_NOTE_S = 0.3, DAMPER_TC = 0.12, SYNTH_DECAY_S = 5;

export class Synth {
  constructor(hub, tuning, bank) { this.hub = hub; this.tuning = tuning; this.bank = bank; }
  play(midi) {
    const ctx = this.hub.ctx; ctx.resume();
    return this.bank.ready ? this._sample(ctx, midi) : this._osc(ctx, midi);
  }
  _release(ctx, t, gain, sources) {
    return { release: () => { const r = Math.max(ctx.currentTime, t + MIN_NOTE_S); gain.gain.setTargetAtTime(0, r, DAMPER_TC); sources.forEach(s => s.stop(r + 1)); } };
  }
  /** Recorded piano: nearest sample, resampled by playbackRate (also applies A4/440). */
  _sample(ctx, midi) {
    const t = ctx.currentTime, { midi: base, buf } = this.bank.nearest(midi);
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf; src.playbackRate.value = 2 ** ((midi - base) / 12) * (this.tuning.config.a4 / 440); gain.gain.value = .9;
    src.connect(gain); gain.connect(ctx.destination); src.start(t);
    return this._release(ctx, t, gain, [src]);
  }
  /** Fallback voice: triangle + octave sine with a slow exponential decay. */
  _osc(ctx, midi) {
    const t = ctx.currentTime, f = this.tuning.freq(midi);
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), env = ctx.createGain(), rel = ctx.createGain(), g2 = ctx.createGain();
    o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2; g2.gain.value = .25;
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(.35, t + .01); env.gain.exponentialRampToValueAtTime(.001, t + SYNTH_DECAY_S);
    o.connect(env); o2.connect(g2).connect(env); env.connect(rel); rel.connect(ctx.destination);
    o.start(t); o2.start(t); o.stop(t + SYNTH_DECAY_S + .1); o2.stop(t + SYNTH_DECAY_S + .1);
    return this._release(ctx, t, rel, [o, o2]);
  }
}
