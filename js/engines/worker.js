/**
 * Worker entry point (classic worker). One worker hosts one engine core.
 * Messages in : {id, type:'init', base, engine, opts} | {id, type:'detect', audio:Float32Array, opts}
 * Messages out: {id, ok:true, info} | {id, ok:true, notes:number[]} | {id, ok:false, error}
 */
self.window = self;   // some browser libraries expect `window`
let core = null;
self.onmessage = async e => {
  const m = e.data;
  try {
    if (m.type === 'init') {
      importScripts(m.base + 'js/engines/common.js', m.base + 'js/engines/' + m.engine + '-core.js');
      core = self.PianoCores[m.engine];
      self.postMessage({ id: m.id, ok: true, info: await core.init(m.opts) });
    } else self.postMessage({ id: m.id, ok: true, notes: await core.detect(m.audio, m.opts) });
  } catch (err) { self.postMessage({ id: m.id, ok: false, error: String(err && err.message || err) }); }
};
