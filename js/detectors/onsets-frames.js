/**
 * Engine: Magenta Onsets and Frames (inference in js/engines/onsets-frames-core.js). Main thread only
 * (Magenta needs Web Audio objects), so idleRatio makes it rest 2x as long as each analysis took, leaving the UI time.
 * Needs the ./onsets_frames_uni/ checkpoint folder beside index.html. Sliding window length: WINDOW_S.
 */
import { CoreDetector } from './core-detector.js';

const RATE = 16000, WINDOW_S = 1.5;

export class OnsetsFramesDetector extends CoreDetector {
  constructor(config, mic) {
    super(config, mic, { engine: 'onsets-frames', name: 'Onsets and Frames', rate: RATE, samples: Math.round(RATE * WINDOW_S), everyMs: 250, idleRatio: 2, workerCapable: false });
    this.setupHelp = 'Put the onsets_frames_uni checkpoint folder next to index.html and serve over http (see README).';
  }
}
