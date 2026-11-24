/**
 * tuner.js — the tuning meter on the settings page. Plain spectrum analysis (NOT used for note detection).
 * read() finds the strongest steady tonal peak between 80 Hz and 2.1 kHz, smooths it with a median of the
 * last few readings and reports how far it is from the nearest note. Broad/noisy sounds (speech, coughs)
 * are rejected by requiring the peak to tower over the band average.
 */
import { noteName } from './music.js';

export class TuningMeter {
  constructor(mic, tuning) { this.mic = mic; this.tuning = tuning; this.est = []; this.bins = null; }
  /** @returns {{note:string, hz:number, cents:number, a4Hint:number}|null} null when no clear note */
  read() {
    const mic = this.mic; if (!mic.ready) return null;
    const an = mic.analyser; if (!this.bins) this.bins = new Float32Array(an.frequencyBinCount);
    const bins = this.bins; an.getFloatFrequencyData(bins);
    const bh = mic.sampleRate / an.fftSize, lo = Math.floor(80 / bh), hi = Math.ceil(2100 / bh);
    let p = -1, pv = -200, sum = 0;
    for (let i = lo; i <= hi; i++) { sum += Math.max(bins[i], -140); if (bins[i] > pv) { pv = bins[i]; p = i; } }
    const mean = sum / (hi - lo + 1);
    if (pv > -85 && pv - mean > 35 && bins[p] >= bins[p - 1] && bins[p] >= bins[p + 1]) {
      const a = bins[p - 1], b = bins[p], c = bins[p + 1], d = (a - c) / (2 * (a - 2 * b + c) || 1);   // parabolic interpolation
      this.est.push((p + d) * bh); if (this.est.length > 6) this.est.shift();
    } else if (this.est.length) this.est.shift();
    if (this.est.length < 3) return null;
    const s = [...this.est].sort((x, y) => x - y), hz = s[s.length >> 1];
    const mf = this.tuning.midiFloat(hz), m = Math.round(mf);
    return { note: noteName(m), hz, cents: (mf - m) * 100, a4Hint: this.tuning.config.a4 * (hz / this.tuning.freq(m)) };
  }
}
