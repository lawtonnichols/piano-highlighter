/**
 * renderer.js — draws everything on the canvas each frame: trail bars (scrolling upward, DDR-style) above,
 * the 88-key piano below. Read-only with respect to app state: it consumes Config (highlight colours),
 * PressTracker (pressed keys + trails), Viewport (zoom/pan) and KeyLayout (key geometry).
 * Also answers hit-tests: hit(x, y) -> MIDI note under a screen point.
 */
import { isBlack, noteName, FIRST_MIDI, LAST_MIDI, BLACK_KEY_HEIGHT, BLACK_KEY_WIDTH } from './music.js';

const TRAIL_SPEED = 90;   // pixels per second

export class Renderer {
  constructor(canvas, { config, layout, tracker, viewport }) {
    Object.assign(this, { canvas, config, layout, tracker, viewport });
    this.g = canvas.getContext('2d');
    addEventListener('resize', () => this.resize()); this.resize();
  }
  resize() {
    const dpr = devicePixelRatio || 1;
    this.width = innerWidth; this.height = innerHeight;
    this.canvas.width = this.width * dpr; this.canvas.height = this.height * dpr;
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.kbH = Math.min(Math.max(this.height * .3, 100), 240);     // keyboard height in px
    this.kbTop = this.height - this.kbH;                          // y where the keyboard starts
    document.documentElement.style.setProperty('--ph', (this.kbTop - 60) + 'px');   // max panel height
  }
  /** MIDI note under screen point (x, y), or null when above the keyboard / between keys. */
  hit(x, y) {
    if (y < this.kbTop) return null;
    const wx = x / this.viewport.unit(this.width) + this.viewport.offset;
    return this.layout.keyAt(wx, y < this.kbTop + this.kbH * BLACK_KEY_HEIGHT);
  }
  /** Highlight colour as rgba(), or a per-pitch-class hue when the key isn't highlighted. */
  _color(m, a) {
    const h = this.config.highlightFor(m);
    if (h) { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)); return `rgba(${r},${g},${b},${a})`; }
    return `hsla(${(m % 12) * 30},90%,60%,${a})`;
  }
  draw(now) {
    const { g, width: W, height: H, kbTop, kbH, layout, viewport, tracker, config } = this;
    const u = viewport.unit(W), X = m => (layout.x(m) - viewport.offset) * u;
    g.fillStyle = '#0f1115'; g.fillRect(0, 0, W, H);

    // --- trails: a bar per press; fades as it scrolls up
    tracker.pruneTrails(now, kbTop / TRAIL_SPEED * 1000);
    for (const t of tracker.trails) {
      const x = X(t.m) + 1, w = layout.width(t.m) * u - 2; if (x + w < 0 || x > W) continue;
      const yb = kbTop - ((t.t1 ? now - t.t1 : 0) / 1000) * TRAIL_SPEED;
      const yt = Math.min(kbTop - ((now - t.t0) / 1000) * TRAIL_SPEED, yb - Math.max(6, Math.min(w, 24)));
      g.globalAlpha = Math.max(0, 1 - (kbTop - yb) / kbTop);
      const gr = g.createLinearGradient(0, yb, 0, yt); gr.addColorStop(0, this._color(t.m, 1)); gr.addColorStop(1, this._color(t.m, .15));
      g.fillStyle = gr; g.beginPath(); g.roundRect(x, yt, w, yb - yt, 3); g.fill();
    }
    g.globalAlpha = 1;

    // --- white keys, then black keys on top. Pressed = darker shadow (white) / lighter + shadow (black).
    for (let m = FIRST_MIDI; m <= LAST_MIDI; m++) {
      if (isBlack(m)) continue; const x = X(m); if (x + u < 0 || x > W) continue;
      const h = config.highlightFor(m), p = tracker.isPressed(m, now);
      g.fillStyle = h || '#f4f3ee'; g.fillRect(x, kbTop, u, kbH);
      if (p) { const s = g.createLinearGradient(0, kbTop, 0, kbTop + kbH); s.addColorStop(0, 'rgba(0,0,0,.65)'); s.addColorStop(.5, 'rgba(0,0,0,.3)'); s.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = s; g.fillRect(x, kbTop, u, kbH); }
      g.strokeStyle = '#777'; g.lineWidth = 1; g.strokeRect(x + .5, kbTop + .5, u - 1, kbH - 1);
      if (m % 12 === 0 || h) { g.fillStyle = h ? '#000a' : '#778'; g.font = Math.max(9, Math.min(14, u * .38)) + 'px system-ui'; g.textAlign = 'center'; g.fillText(noteName(m), x + u / 2, kbTop + kbH - 8); }
    }
    for (let m = FIRST_MIDI + 1; m <= LAST_MIDI; m++) {
      if (!isBlack(m)) continue; const x = X(m), w = BLACK_KEY_WIDTH * u; if (x + w < 0 || x > W) continue;
      const h = config.highlightFor(m), p = tracker.isPressed(m, now), bh = kbH * BLACK_KEY_HEIGHT, b2 = bh - (p ? 3 : 0);
      g.fillStyle = h || '#16181d'; g.fillRect(x, kbTop, w, b2);
      if (!h) { const s = g.createLinearGradient(0, kbTop, 0, kbTop + bh); s.addColorStop(0, p ? '#6b7482' : '#2c3038'); s.addColorStop(1, p ? '#aab3c2' : '#101216'); g.fillStyle = s; g.fillRect(x, kbTop, w, b2); }
      else if (p) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, kbTop, w, b2); }
      if (p) { const s = g.createLinearGradient(0, kbTop, 0, kbTop + bh * .5); s.addColorStop(0, 'rgba(0,0,0,.6)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(x, kbTop, w, bh * .5); }
      g.strokeStyle = '#000'; g.strokeRect(x + .5, kbTop + .5, w - 1, bh - 1);
    }
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, kbTop - 3, W, 3);
  }
}
