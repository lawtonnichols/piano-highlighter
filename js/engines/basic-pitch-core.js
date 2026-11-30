/**
 * Basic Pitch inference core (Spotify, TensorFlow.js). Classic script: runs in a Worker or on the main thread.
 * CORE CONTRACT: register self.PianoCores[id] = { async init({base}) -> info, async detect(Float32Array, {confidence, prev}) -> number[] }
 * Input audio: mono Float32, 43844 samples at 22.05 kHz (already tuning-compensated by NoteDetector.audioWindow).
 */
(function (g) {
  const TFJS_URL = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
  const LAG_FRAMES = 6;   // read frames this far before the end (~70 ms): the newest frames lack future context
  let model = null;
  g.PianoCores = g.PianoCores || {};
  g.PianoCores['basic-pitch'] = {
    async init({ base }) {
      await g.PianoCommon.loadLib(TFJS_URL); await g.tf.ready();
      model = await g.tf.loadGraphModel(base + 'model.json');
      return { backend: g.tf.getBackend() };
    },
    async detect(x, { confidence, prev }) {
      const tf = g.tf, input = tf.tensor(x, [1, x.length, 1]);
      const out = await model.executeAsync(input); input.dispose();
      const r = [];   // 88-wide outputs: "note" and "onset" (contour is 264 wide and ignored)
      for (const o of (Array.isArray(out) ? out : [out])) {
        if (o.shape[o.shape.length - 1] === 88) r.push({ d: await o.data(), nf: o.shape[o.shape.length - 2] });
        o.dispose();
      }
      if (r.length < 2) throw Error('unexpected model outputs');
      // "note" frames stay active through a held note; "onset" only spikes, so it has the smaller total.
      const sum = d => { let s = 0; for (let i = 0; i < d.length; i++) s += d[i]; return s; };
      const note = sum(r[0].d) >= sum(r[1].d) ? r[0] : r[1];
      const hi = Math.max(0, note.nf - LAG_FRAMES), lo = Math.max(0, hi - 3), th = confidence / 100, was = new Set(prev), notes = [];
      for (let i = 0; i < 88; i++) {
        let v = 0; for (let t = lo; t <= hi; t++) v = Math.max(v, note.d[t * 88 + i]);
        if (v >= (was.has(21 + i) ? th * .7 : th)) notes.push(21 + i);   // hysteresis: easier to stay on than to turn on
      }
      return notes;
    },
  };
})(self);
