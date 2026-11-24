/**
 * basic-pitch.js — Spotify Basic Pitch via TensorFlow.js (small, general-instrument, 88 outputs).
 * Needs ./model.json + .bin next to index.html. Every run: last ~2 s -> 22.05 kHz -> model -> "note" frames
 * LAG_FRAMES before the end (the newest frames lack future context) -> notes above config.confidence %.
 */
import { NoteDetector } from './note-detector.js';
import { loadScript } from '../script-loader.js';

const TFJS_URL = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
const MODEL_URL = './model.json';
const MODEL_SAMPLES = 43844, MODEL_RATE = 22050, LAG_FRAMES = 6;

export class BasicPitchDetector extends NoteDetector {
  constructor(config, mic) {
    super(config, mic, { name: 'Basic Pitch', everyMs: 120 });
    this.setupHelp = 'Serve this folder over http (python3 -m http.server) with model.json and group1-shard1of1.bin beside index.html.';
  }
  async _load() {
    if (typeof tf === 'undefined') await loadScript(TFJS_URL);
    await tf.ready(); this.model = await tf.loadGraphModel(MODEL_URL);
  }
  async _detect() {
    const input = tf.tensor(this.audioWindow(MODEL_RATE, MODEL_SAMPLES), [1, MODEL_SAMPLES, 1]);
    const out = await this.model.executeAsync(input); input.dispose();
    const r = [];   // 88-wide outputs: "note" and "onset" (contour is 264 wide and ignored)
    for (const o of (Array.isArray(out) ? out : [out])) {
      if (o.shape[o.shape.length - 1] === 88) r.push({ d: await o.data(), nf: o.shape[o.shape.length - 2] });
      o.dispose();
    }
    if (r.length < 2) throw Error('unexpected model outputs');
    // "note" frames stay active through a held note; "onset" only spikes, so it has the smaller total.
    const sum = d => { let s = 0; for (let i = 0; i < d.length; i++) s += d[i]; return s; };
    const note = sum(r[0].d) >= sum(r[1].d) ? r[0] : r[1];
    const hi = Math.max(0, note.nf - LAG_FRAMES), lo = Math.max(0, hi - 3), th = this.config.confidence / 100, s = new Set();
    for (let i = 0; i < 88; i++) {
      let v = 0; for (let t = lo; t <= hi; t++) v = Math.max(v, note.d[t * 88 + i]);
      if (v >= (this.notes.has(21 + i) ? th * .7 : th)) s.add(21 + i);   // hysteresis: easier to stay on than to turn on
    }
    return s;
  }
}
