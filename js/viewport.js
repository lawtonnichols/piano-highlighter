/**
 * viewport.js — zoom and pan state of the keyboard. Not persisted: every page load shows all 52 white keys.
 * `offset` is the left edge in white-key units; `zoom` 1 = whole keyboard. Pixel width is passed in
 * where needed so this class never touches the DOM.
 */
import { WHITE_KEY_COUNT } from './music.js';
const MAX_ZOOM = 8;

export class Viewport {
  constructor() { this.zoom = 1; this.offset = 0; }
  get span() { return WHITE_KEY_COUNT / this.zoom; }          // visible width in white-key units
  unit(widthPx) { return widthPx / this.span; }               // pixels per white key
  clamp() { this.zoom = Math.min(MAX_ZOOM, Math.max(1, this.zoom)); this.offset = Math.min(WHITE_KEY_COUNT - this.span, Math.max(0, this.offset)); }
  /** Set zoom while keeping the keyboard point under screen x `cx` fixed. */
  setZoomAbout(zoom, cx, widthPx) {
    const wx = cx / this.unit(widthPx) + this.offset;
    this.zoom = zoom; this.clamp();
    this.offset = wx - cx / this.unit(widthPx); this.clamp();
  }
  panByPixels(dx, widthPx) { this.offset += dx / this.unit(widthPx); this.clamp(); }
  reset() { this.zoom = 1; this.offset = 0; }
}
