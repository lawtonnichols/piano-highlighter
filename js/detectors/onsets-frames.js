/**
 * onsets-frames.js — Google Magenta "Onsets and Frames" piano transcription (@magenta/music, global `mm`).
 * It is built for whole recordings, so we run it on a sliding window of the last WINDOW_S seconds and report
 * the notes that are still sounding near the end of that window (within LAG_S).
 * Uses the unidirectional ("uni") checkpoint, the one meant for low latency. Download that checkpoint folder
 * into ./onsets_frames_uni/ (see README). The library is loaded from a CDN on demand.
 *
 * NOTE: the Magenta bundle ships its own old TensorFlow.js, so this engine and Basic Pitch must not share a
 * page. main.js only creates one engine per page load (switching engines reloads the page).
 */
import { NoteDetector } from './note-detector.js';
import { loadScript } from '../script-loader.js';

const MAGENTA_URL = 'https://cdn.jsdelivr.net/npm/@magenta/music@1.23.1';
const CHECKPOINT_URL = './onsets_frames_uni';
const RATE = 16000, WINDOW_S = 1.5, LAG_S = 0.15;

export class OnsetsFramesDetector extends NoteDetector {
  constructor(config, mic) {
    super(config, mic, { name: 'Onsets and Frames', everyMs: 250 });   // heavier model: analyse less often
    this.setupHelp = 'Put the onsets_frames_uni checkpoint folder next to index.html and serve over http (see README).';
  }
  async _load() {
    if (typeof mm === 'undefined') await loadScript(MAGENTA_URL);
    this.oaf = new mm.OnsetsAndFrames(CHECKPOINT_URL); await this.oaf.initialize();
  }
  async _detect() {
    const x = this.audioWindow(RATE, RATE * WINDOW_S);                       // tuning-compensated, 16 kHz mono
    const buf = new AudioBuffer({ length: x.length, sampleRate: RATE }); buf.copyToChannel(x, 0);
    const seq = await this.oaf.transcribeFromAudioBuffer(buf);               // NoteSequence {notes:[{pitch,startTime,endTime,velocity}]}
    const minVel = this.config.confidence * 0.6;                             // heuristic: "confidence" slider -> minimum velocity
    const s = new Set();
    for (const n of seq.notes || []) {
      if (n.endTime >= WINDOW_S - LAG_S && n.startTime <= WINDOW_S && (n.velocity || 127) >= minVel) s.add(n.pitch);
    }
    return s;
  }
}
