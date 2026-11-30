/** Engine: Spotify Basic Pitch (inference in js/engines/basic-pitch-core.js). Needs ./model.json + .bin beside index.html. */
import { CoreDetector } from './core-detector.js';

export class BasicPitchDetector extends CoreDetector {
  constructor(config, mic) {
    super(config, mic, { engine: 'basic-pitch', name: 'Basic Pitch', rate: 22050, samples: 43844, everyMs: 120 });   // 43844 = model input length
    this.setupHelp = 'Serve this folder over http (python3 -m http.server) with model.json and group1-shard1of1.bin beside index.html.';
  }
}
