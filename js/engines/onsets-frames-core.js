/**
 * Magenta Onsets and Frames core (@magenta/music, global `mm`). MAIN THREAD ONLY: Magenta's API takes a Web Audio
 * AudioBuffer, which does not exist in Workers. Input: mono Float32 at 16 kHz (window length = x.length).
 * Reports notes still sounding within LAG_S of the end of the window.
 */
(function (g) {
  const MAGENTA_URL = 'https://cdn.jsdelivr.net/npm/@magenta/music@1.23.1';
  const RATE = 16000, LAG_S = 0.15;
  let oaf = null;
  g.PianoCores = g.PianoCores || {};
  g.PianoCores['onsets-frames'] = {
    async init({ base }) {
      if (typeof g.AudioBuffer === 'undefined') throw Error('needs Web Audio (main thread only)');
      await g.PianoCommon.loadLib(MAGENTA_URL);
      oaf = new g.mm.OnsetsAndFrames(base + 'onsets_frames_uni'); await oaf.initialize();
      return {};
    },
    async detect(x, { confidence }) {
      const windowS = x.length / RATE;
      const buf = new g.AudioBuffer({ length: x.length, sampleRate: RATE }); buf.copyToChannel(x, 0);
      const seq = await oaf.transcribeFromAudioBuffer(buf);               // NoteSequence {notes:[{pitch,startTime,endTime,velocity}]}
      const minVel = confidence * 0.6;                                    // heuristic: "confidence" slider -> minimum velocity
      const s = new Set();
      for (const n of seq.notes || []) if (n.endTime >= windowS - LAG_S && n.startTime <= windowS && (n.velocity || 127) >= minVel) s.add(n.pitch);
      return [...s];
    },
  };
})(self);
