/**
 * main.js — composition root. Creates each class once, connects them, runs the frame loop.
 * No logic lives here; to add a feature, put it in the class that owns the concern (see README.md).
 *
 * Data flow:  MicInput -> BasicPitchDetector.notes -> PressTracker -> Renderer
 *             PointerInput -> Synth (sound) + PressTracker (pressed look) / Ui (highlights)
 *             MicInput.analyser -> TuningMeter -> Ui (settings meter)
 */
import { Config } from './config.js';
import { Tuning, KeyLayout } from './music.js';
import { AudioHub, MicInput } from './mic-input.js';
import { createDetector, ENGINES } from './detectors/index.js';
import { TuningMeter } from './tuner.js';
import { PressTracker } from './press-tracker.js';
import { SampleBank } from './sample-bank.js';
import { Synth } from './synth.js';
import { Viewport } from './viewport.js';
import { Renderer } from './renderer.js';
import { PointerInput } from './pointer-input.js';
import { Ui } from './ui.js';

const canvas = document.getElementById('c');
const config = new Config(), tuning = new Tuning(config), layout = new KeyLayout();
const hub = new AudioHub(), mic = new MicInput(hub, 4);   // 4 s rolling buffer (engines use the newest 2-3 s)
const detector = createDetector(config.engine, config, mic), tuner = new TuningMeter(mic, tuning);
const bank = new SampleBank(hub);
const tracker = new PressTracker(), synth = new Synth(hub, tuning, bank), viewport = new Viewport();
const renderer = new Renderer(canvas, { config, layout, tracker, viewport });
const ui = new Ui(config, { onStart: () => mic.start(), onResetZoom: () => viewport.reset(), engines: Object.entries(ENGINES).map(([id, e]) => [id, e.label]) });
new PointerInput(canvas, {
  renderer, viewport, synth, tracker,
  isHighlightMode: () => ui.highlightMode,
  onKeyTap: m => { if (ui.highlightMode) ui.applyHighlight(m); },
  onEmptyTap: () => ui.toggleToolbar(),
});

detector.onStatus = t => ui.setModelStatus(t);
bank.onStatus = t => ui.setSoundStatus(t);
detector.load(); bank.load();   // both load in the background; the synth falls back to oscillators until samples arrive

(function frame(now) {
  tracker.update(detector.notes, now);
  renderer.draw(now);
  if (ui.settingsOpen) ui.showMeter(tuner.read());   // spectrum analysis only runs while the meter is visible
  requestAnimationFrame(frame);
})(performance.now());
