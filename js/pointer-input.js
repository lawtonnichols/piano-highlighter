/**
 * pointer-input.js — mouse/touch/wheel handling on the canvas.
 *  - pointer DOWN on a key plays it immediately (Synth) and marks it held (PressTracker); UP releases it.
 *  - dragging while zoomed pans; two fingers pinch-zoom; wheel/trackpad zooms (ctrl/pinch) or pans.
 *  - a tap on empty space above the keyboard calls onEmptyTap (toggles the toolbar).
 *  - a tap (no drag) on a key calls onKeyTap(midi) on release — used by highlight mode.
 *  - in highlight mode (isHighlightMode()) keys are silent.
 * Panning or pinching stops any note that was started by the same gesture.
 */
export class PointerInput {
  constructor(canvas, { renderer, viewport, synth, tracker, isHighlightMode, onKeyTap, onEmptyTap }) {
    Object.assign(this, { canvas, renderer, viewport, synth, tracker, isHighlightMode, onKeyTap, onEmptyTap });
    this.ptr = new Map(); this.pinch = null; this.moved = false;
    canvas.addEventListener('pointerdown', e => this.down(e));
    canvas.addEventListener('pointermove', e => this.move(e));
    canvas.addEventListener('pointerup', e => this.up(e));
    canvas.addEventListener('pointercancel', e => { this.endNote(this.ptr.get(e.pointerId)); this.ptr.delete(e.pointerId); this.pinch = null; });
    canvas.addEventListener('wheel', e => this.wheel(e), { passive: false });
  }
  endNote(p) {
    if (!p || !p.voice) return;
    p.voice.release(); this.tracker.release(p.midi, performance.now(), p.t0); p.voice = null;
  }
  down(e) {
    this.canvas.setPointerCapture(e.pointerId);
    const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, voice: null, midi: null, t0: performance.now() };
    this.ptr.set(e.pointerId, p); this.moved = false;
    if (this.ptr.size === 2) {                                   // second finger: pinch, stop any playing notes
      this.ptr.forEach(q => this.endNote(q));
      const [a, b] = [...this.ptr.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.viewport.zoom };
    } else if (!this.isHighlightMode()) {
      const m = this.renderer.hit(e.clientX, e.clientY);
      if (m !== null) { p.midi = m; p.voice = this.synth.play(m); this.tracker.hold(m); }
    }
  }
  move(e) {
    const p = this.ptr.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x; p.x = e.clientX; p.y = e.clientY;
    const W = this.renderer.width, vp = this.viewport;
    if (this.ptr.size === 2 && this.pinch) {
      const [a, b] = [...this.ptr.values()];
      vp.setZoomAbout(this.pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / this.pinch.d, (a.x + b.x) / 2, W); this.moved = true;
    } else if (this.ptr.size === 1) {
      if (Math.hypot(p.x - p.sx, p.y - p.sy) > 8) this.moved = true;
      if (this.moved && vp.zoom > 1) { this.endNote(p); vp.panByPixels(-dx, W); }
    }
  }
  up(e) {
    const p = this.ptr.get(e.pointerId); this.ptr.delete(e.pointerId); this.endNote(p);
    if (this.ptr.size < 2) this.pinch = null;
    if (!p || this.moved) return;
    const m = this.renderer.hit(e.clientX, e.clientY);
    if (m === null) { if (e.clientY < this.renderer.kbTop) this.onEmptyTap(); return; }
    this.onKeyTap(m);
  }
  wheel(e) {
    e.preventDefault();
    const vp = this.viewport, W = this.renderer.width;
    if (e.ctrlKey || e.metaKey || (Math.abs(e.deltaY) > Math.abs(e.deltaX) && !e.shiftKey)) vp.setZoomAbout(vp.zoom * Math.exp(-e.deltaY * .005), e.clientX, W);
    else vp.panByPixels(e.deltaX || e.deltaY, W);
  }
}
