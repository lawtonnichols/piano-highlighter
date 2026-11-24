/**
 * mic-input.js — audio plumbing shared by the detector and tuner.
 *  AudioHub  : lazily-created single AudioContext (browsers require a user gesture before audio starts).
 *  MicInput  : microphone stream exposed two ways:
 *     .analyser  -> AnalyserNode for spectrum (used by TuningMeter)
 *     .buffer    -> rolling Float32Array of the latest `seconds` of raw samples (used by BasicPitchDetector)
 */
export class AudioHub {
  get ctx() { return this._ctx || (this._ctx = new AudioContext()); }
}

export class MicInput {
  constructor(hub, seconds = 2.3) {
    this.hub = hub; this.seconds = seconds;
    this.ready = false; this.analyser = null; this.buffer = null; this.filled = 0; this.sampleRate = 48000;
  }
  /** Ask for the microphone. Must be called from a user gesture. @returns {Promise<boolean>} */
  async start() {
    try {
      const ctx = this.hub.ctx; await ctx.resume();
      // Processing is switched off: echo cancellation/noise suppression/AGC distort piano notes.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const src = ctx.createMediaStreamSource(stream);
      this.sampleRate = ctx.sampleRate;
      const an = this.analyser = ctx.createAnalyser(); an.fftSize = 32768; an.smoothingTimeConstant = .3; an.minDecibels = -110;
      src.connect(an);
      this.buffer = new Float32Array(Math.ceil(this.sampleRate * this.seconds));
      const sp = ctx.createScriptProcessor(4096, 1, 1);   // deprecated but universally supported; avoids worklet/CSP issues
      sp.onaudioprocess = e => {
        const d = e.inputBuffer.getChannelData(0), n = d.length, B = this.buffer;
        B.copyWithin(0, n); B.set(d, B.length - n);        // newest samples at the end
        this.filled = Math.min(this.filled + n, B.length);
      };
      src.connect(sp); sp.connect(ctx.destination);        // output is silent; connection keeps the node running
      this.ready = true; return true;
    } catch (e) { alert('Microphone unavailable: ' + e.message); return false; }
  }
  /** Root-mean-square loudness of the most recent `seconds` of audio. */
  rms(seconds) {
    const q = this.buffer.subarray(this.buffer.length - Math.floor(this.sampleRate * seconds));
    let e = 0; for (let i = 0; i < q.length; i++) e += q[i] * q[i];
    return Math.sqrt(e / q.length);
  }
}
