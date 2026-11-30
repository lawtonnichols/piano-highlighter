/**
 * config.js — persistent user settings.
 * Owns everything saved in localStorage: A4 reference pitch, detection confidence, highlight colours.
 * Zoom/pan are intentionally NOT saved (the app always starts showing the whole keyboard).
 * Other classes read these values live (e.g. config.a4), so changes apply immediately.
 */
export const HIGHLIGHT_COLORS = ['#ef4444','#f97316','#eab308','#22c55e','#14b8a6','#3b82f6','#8b5cf6','#ec4899'];

export class Config {
  static STORAGE_KEY = 'pianoCfg';
  constructor() {
    this.a4 = 440;            // Hz of the piano's A4; used by Tuning, Synth, detector and tuner
    this.engine = 'basic-pitch'; // note-detection engine id (see detectors/index.js); changing it reloads the page
    this.useWorker = true;       // run detection in a background Web Worker when the engine supports it
    this.confidence = 30;     // 15..80: Basic Pitch note threshold in percent (higher = fewer stray notes)
    this.keyColors = {};      // single-key highlights: {midi: '#hex'}
    this.noteColors = {};     // every-octave highlights: {pitchClass 0..11: '#hex'}
    this.load();
  }
  load() {
    try {
      const d = JSON.parse(localStorage.getItem(Config.STORAGE_KEY) || '{}');
      if (d.a4) this.a4 = d.a4;
      if (d.th) this.confidence = d.th;
      if (d.eng) this.engine = d.eng;
      if (d.wk === false) this.useWorker = false;
      Object.assign(this.keyColors, d.k); Object.assign(this.noteColors, d.n);
    } catch (e) { /* storage unavailable or corrupt: keep defaults */ }
  }
  save() {
    try { localStorage.setItem(Config.STORAGE_KEY, JSON.stringify({ a4: this.a4, th: this.confidence, eng: this.engine, wk: this.useWorker, k: this.keyColors, n: this.noteColors })); } catch (e) {}
  }
  /** @returns {boolean} false if the value was out of range and ignored */
  setA4(v) { if (!(v >= 400 && v <= 480)) return false; this.a4 = v; this.save(); return true; }
  setConfidence(v) { this.confidence = v; this.save(); }
  setEngine(id) { this.engine = id; this.save(); }
  setUseWorker(v) { this.useWorker = !!v; this.save(); }

  /** Highlight colour for a MIDI note, or null. A single-key highlight beats an every-octave one. */
  highlightFor(midi) { return this.keyColors[midi] || this.noteColors[midi % 12] || null; }
  /** @param {'key'|'note'} scope  @param {number} id MIDI number (key) or pitch class 0..11 (note) */
  setHighlight(scope, id, color) { (scope === 'key' ? this.keyColors : this.noteColors)[id] = color; this.save(); }
  removeHighlight(scope, id) { delete (scope === 'key' ? this.keyColors : this.noteColors)[id]; this.save(); }
  clearHighlights() { this.keyColors = {}; this.noteColors = {}; this.save(); }
  /** @returns {{scope:string,id:string,color:string}[]} every saved highlight, for the settings list */
  highlightList() {
    const rows = [];
    for (const [id, color] of Object.entries(this.noteColors)) rows.push({ scope: 'note', id, color });
    for (const [id, color] of Object.entries(this.keyColors)) rows.push({ scope: 'key', id, color });
    return rows;
  }
}
