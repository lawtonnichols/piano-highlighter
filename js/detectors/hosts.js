/**
 * hosts.js — where an engine core runs. Both hosts expose the same interface:
 *   label (string), async init(opts) -> info, async detect(Float32Array, opts) -> number[] (MIDI notes)
 * InlineHost runs the core on the page's main thread; WorkerHost runs it in a background Web Worker
 * (audio is transferred, not copied) so heavy inference can't block drawing or touch input.
 */
import { loadScript } from '../script-loader.js';

export class InlineHost {
  constructor(engine, base) { this.engine = engine; this.base = base; this.label = 'main thread'; }
  async init(opts) {
    await loadScript(this.base + 'js/engines/common.js'); await loadScript(this.base + 'js/engines/' + this.engine + '-core.js');
    this.core = self.PianoCores[this.engine]; return this.core.init(opts);
  }
  detect(x, opts) { return this.core.detect(x, opts); }
}

export class WorkerHost {
  constructor(engine, base) {
    this.engine = engine; this.base = base; this.label = 'background thread'; this.n = 0; this.pending = new Map();
    this.w = new Worker(base + 'js/engines/worker.js');
    this.w.onmessage = e => { const { id, ok, error, ...rest } = e.data, p = this.pending.get(id); if (!p) return; this.pending.delete(id); ok ? p.res(rest) : p.rej(Error(error)); };
    this.w.onerror = e => { const err = Error('worker error: ' + (e.message || 'failed to start')); this.pending.forEach(p => p.rej(err)); this.pending.clear(); };
  }
  _call(msg, transfer = []) { return new Promise((res, rej) => { const id = ++this.n; this.pending.set(id, { res, rej }); this.w.postMessage({ id, ...msg }, transfer); }); }
  async init(opts) { return (await this._call({ type: 'init', base: this.base, engine: this.engine, opts: { ...opts, base: this.base } })).info; }
  async detect(x, opts) { return (await this._call({ type: 'detect', audio: x, opts }, [x.buffer])).notes; }
  terminate() { this.w.terminate(); }
}
