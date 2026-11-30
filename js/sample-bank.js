/**
 * sample-bank.js — real piano recordings (Salamander Grand Piano by Alexander Holm, CC BY 3.0), as hosted for
 * Tone.js at tonejs.github.io/audio/salamander/. One mp3 every minor third (A, C, D#, F# per octave, 30 files);
 * Synth plays the nearest sample, pitch-shifted by at most ~1.5 semitones. Loads in the background after the page
 * opens; until then (or if offline) Synth uses its built-in oscillator voice.
 */
const BASE_URL = 'https://tonejs.github.io/audio/salamander/';

export class SampleBank {
  constructor(hub) { this.hub = hub; this.samples = []; this.ready = false; this.onStatus = () => {}; }
  /** [[midi, filename], ...] for the sampled notes. */
  static manifest() {
    const m = [[21, 'A0']];
    for (let o = 1; o <= 7; o++) { const c = 12 * (o + 1); m.push([c, 'C' + o], [c + 3, 'Ds' + o], [c + 6, 'Fs' + o], [c + 9, 'A' + o]); }
    m.push([108, 'C8']); return m;
  }
  async load() {
    const list = SampleBank.manifest(); let done = 0;
    this.onStatus('Loading piano sounds…');
    await Promise.all(list.map(async ([midi, f]) => {
      try {
        const r = await fetch(BASE_URL + f + '.mp3'); if (!r.ok) throw Error(r.status);
        this.samples.push({ midi, buf: await this.hub.ctx.decodeAudioData(await r.arrayBuffer()) });
      } catch (e) { /* skip this file; nearest() copes with gaps */ }
      this.onStatus(`Loading piano sounds… ${++done}/${list.length}`);
    }));
    this.ready = this.samples.length > 0;
    this.onStatus(this.ready ? 'Piano sounds: Salamander Grand samples loaded.' : 'Could not load piano samples (internet needed); using the built-in synth.');
  }
  /** @returns {{midi:number, buf:AudioBuffer}} sample closest in pitch to `midi` */
  nearest(midi) { let b = this.samples[0]; for (const s of this.samples) if (Math.abs(s.midi - midi) < Math.abs(b.midi - midi)) b = s; return b; }
}
