/**
 * note-detector.js — base class / contract for note-detection engines. Everything else in the app
 * (PressTracker, Ui, main.js) depends only on this contract, so engines are interchangeable.
 *
 * CONTRACT (what the rest of the app uses):
 *   .notes     Set<number>  MIDI notes (21..108) sounding right now; replaced each analysis
 *   .onStatus  (text)=>void set by main.js; shows load/progress/error text in settings
 *   .load()    Promise      loads the model, then starts periodic analysis
 *
 * TO WRITE A NEW ENGINE: extend this class, call super(config, mic, {name, everyMs}) and implement
 *   async _load()    load libraries/model (throw on failure; set this.setupHelp to a hint for the user)
 *   async _detect()  return a Set of MIDI notes for the most recent audio; use this.audioWindow(rate, n)
 * then register it in detectors/index.js. Silence skipping, busy-guarding, timing, errors and A4 compensation
 * are handled here.
 */
export class NoteDetector {
  constructor(config, mic, { name, everyMs = 120, silenceRms = 0.002, idleRatio = 0 }) {
    Object.assign(this, { config, mic, name, everyMs, silenceRms, idleRatio });
    this.info = '';    // short text appended to the status line (e.g. 'background thread, webgl')
    this.nextAt = 0;   // throttle: with idleRatio>0 the next analysis waits idleRatio x the last one's duration (keeps the UI responsive for main-thread engines)
    this.notes = new Set(); this.ready = false; this.busy = false; this.runs = 0;
    this.setupHelp = ''; this.onStatus = () => {};
  }
  async load() {
    try {
      this.onStatus('Loading ' + this.name + '…'); await this._load(); this.ready = true;
      this.onStatus(this.status()); setInterval(() => this._tick(), this.everyMs);
    } catch (e) { this.onStatus('Could not start ' + this.name + ': ' + e.message + ' ' + this.setupHelp); }
  }
  status(ms) { return this.name + ' ready' + (this.info ? ' (' + this.info + ')' : '') + (ms ? ' · ' + Math.round(ms) + ' ms per analysis' : '.'); }
  async _load() {}
  async _detect() { return new Set(); }

  async _tick() {
    const mic = this.mic;
    if (this.busy || !this.ready || !mic.ready || mic.filled < mic.buffer.length * .5 || performance.now() < this.nextAt) return;
    this.busy = true;
    try {
      if (mic.rms(.25) < this.silenceRms) { this.notes = new Set(); return; }   // too quiet: skip the model
      const t0 = performance.now(); this.notes = await this._detect();
      const ms = performance.now() - t0; this.nextAt = performance.now() + ms * this.idleRatio;
      if (++this.runs % 10 === 0) this.onStatus(this.status(ms));
    } catch (e) { this.onStatus(this.name + ' error: ' + e.message); }
    finally { this.busy = false; }
  }

  /**
   * The newest `n` samples of mic audio resampled to `rate` Hz, zero-padded at the start if short.
   * TUNING: the audio is treated as sampled at micRate*440/A4, which speeds a flat piano up (and slows a sharp one
   * down) so models trained on A440 hear the right pitches. Don't invert this ratio — it doubles the error.
   */
  audioWindow(rate, n) {
    const mic = this.mic, from = mic.sampleRate * 440 / this.config.a4;
    const need = Math.ceil(n * from / rate) + 2;
    const x0 = NoteDetector.resample(mic.buffer.subarray(Math.max(0, mic.buffer.length - need)), from, rate);
    if (x0.length >= n) return x0.subarray(x0.length - n);
    const z = new Float32Array(n); z.set(x0, n - x0.length); return z;
  }
  /** Box-filter resample: treats `b` as sampled at `from` Hz and returns samples at `to` Hz. */
  static resample(b, from, to) {
    const r = from / to, n = Math.floor(b.length / r), o = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i * r), z = Math.min(b.length, Math.floor((i + 1) * r)); let s = 0;
      for (let j = a; j < z; j++) s += b[j]; o[i] = s / Math.max(1, z - a);
    }
    return o;
  }
}
