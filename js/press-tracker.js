/**
 * press-tracker.js — "which keys look pressed right now, and what trails exist".
 * Merges three sources: keys heard by the detector, keys held by a pointer, and a brief afterglow
 * after a pointer release. Also records the trail bars (start/end time per press) the Renderer draws.
 * Pure state; knows nothing about canvases, audio or the DOM.
 */
const DETECTOR_HOLD_MS = 90;   // keep a heard key lit this long after the detector stops reporting it
const MIN_TAP_VISUAL_MS = 300; // pointer presses stay visually down at least this long

export class PressTracker {
  constructor() {
    this.heard = {};      // {midi: bool} detector says it's sounding
    this.lastHeard = {};  // {midi: ms} last time the detector reported it
    this.held = {};       // {midi: count} pointers currently holding it
    this.tapUntil = {};   // {midi: ms} afterglow after a pointer release
    this.trails = [];     // [{m, t0, t1|null}] t1 null while still pressed
    this.open = {};       // {midi: trail} the trail currently growing for that key
  }
  /** Call every frame with the detector's current set of MIDI notes. */
  update(detectedNotes, now) {
    for (let m = 21; m <= 108; m++) {
      const c = detectedNotes.has(m);
      if (c) this.lastHeard[m] = now;
      const on = !!(c || (this.heard[m] && now - (this.lastHeard[m] || -1e9) < DETECTOR_HOLD_MS));
      if (on !== !!this.heard[m]) { this.heard[m] = on; this._trail(m, on, now); }
    }
  }
  _trail(m, on, t) {
    if (on && !this.open[m]) { this.open[m] = { m, t0: t, t1: null }; this.trails.push(this.open[m]); }
    else if (!on && this.open[m]) { this.open[m].t1 = t; this.open[m] = null; }
  }
  /** Pointer went down on a key. */
  hold(m) { this.held[m] = (this.held[m] || 0) + 1; }
  /** Pointer released; downTime is when it went down (performance.now()). */
  release(m, now, downTime) { this.held[m]--; this.tapUntil[m] = now + Math.max(0, MIN_TAP_VISUAL_MS - (now - downTime)); }
  isPressed(m, now) { return !!this.heard[m] || this.tapUntil[m] > now || this.held[m] > 0; }
  /** Drop trails that have scrolled off the top. */
  pruneTrails(now, maxAgeMs) { this.trails = this.trails.filter(t => !t.t1 || now - t.t1 < maxAgeMs); }
}
