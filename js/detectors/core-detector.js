/**
 * core-detector.js — NoteDetector that delegates inference to an engine core (js/engines/<engine>-core.js).
 * Picks WorkerHost (background thread) when allowed (config.useWorker, engine.workerCapable, Worker support),
 * and falls back to InlineHost (main thread) if the worker can't start or only gets a slow CPU backend.
 * Options: engine id, name, rate+samples (audio window given to the core), everyMs, idleRatio, workerCapable.
 */
import { NoteDetector } from './note-detector.js';
import { InlineHost, WorkerHost } from './hosts.js';

export class CoreDetector extends NoteDetector {
  constructor(config, mic, { engine, rate, samples, workerCapable = true, ...base }) {
    super(config, mic, base);
    Object.assign(this, { engine, rate, samples, workerCapable });
  }
  async _load() {
    const root = new URL('../../', import.meta.url).href, wanted = this.workerCapable && this.config.useWorker && typeof Worker !== 'undefined';
    let host = null, info = null, why = '';
    if (wanted) {
      try {
        host = new WorkerHost(this.engine, root); info = await host.init({});
        if (info && info.backend === 'cpu') throw Error('no GPU backend in worker');
      } catch (e) { if (host) host.terminate(); host = null; why = e.message; }
    }
    if (!host) { host = new InlineHost(this.engine, root); info = await host.init({ base: root }); }
    this.host = host;
    this.info = host.label + (info && info.backend ? ', ' + info.backend : '') + (wanted && why ? '; worker unavailable: ' + why : '');
  }
  async _detect() {
    const x = this.audioWindow(this.rate, this.samples);
    return new Set(await this.host.detect(x, { confidence: this.config.confidence, prev: [...this.notes] }));
  }
}
