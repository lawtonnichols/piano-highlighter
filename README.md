# Piano Listener

Web app for piano instructors: an 88-key on-screen piano that listens through the microphone, shows pressed keys
(shadow + DDR-style trails rising above them), lets the instructor highlight keys, and copes with out-of-tune pianos.
No build step: plain ES modules, canvas, and TensorFlow.js (loaded from a CDN `<script>` as global `tf`).

## Run it
1. Put the Basic Pitch model files **`model.json`** and **`group1-shard1of1.bin`** (Spotify `basic-pitch-ts` repo, `model/` folder, Apache 2.0) in this folder, next to `index.html`.
2. `python3 -m http.server` in this folder, then open `http://localhost:8000/` (localhost may use the microphone; `file://` will not work).
3. TensorFlow.js and the piano samples are fetched from CDNs (internet needed).

## Layout (one class per concern)
| File | Class | Responsibility |
|---|---|---|
| `js/main.js` | – | Composition root: builds the objects, wires them, runs the frame loop. No logic. |
| `js/config.js` | `Config` | Persistent settings in localStorage (A4, confidence, worker toggle, highlights). Zoom is never saved. |
| `js/music.js` | `Tuning`, `KeyLayout` | Pure maths: MIDI ↔ Hz using the user's A4, key geometry/hit-testing. |
| `js/mic-input.js` | `AudioHub`, `MicInput` | One shared `AudioContext`; mic as `analyser` (spectrum) and a rolling raw-sample `buffer`. |
| `js/detectors/note-detector.js` | `NoteDetector` | **Base class/contract** for engines: timing loop, silence skip, errors, A4-compensated `audioWindow()`. |
| `js/detectors/core-detector.js` | `CoreDetector` | `NoteDetector` that delegates inference to an engine *core* via a host (worker preferred, main-thread fallback). |
| `js/detectors/hosts.js` | `WorkerHost`, `InlineHost` | Where a core runs: background Web Worker (audio transferred) or the page thread. |
| `js/detectors/basic-pitch.js` | `BasicPitchDetector` | The engine definition (name, audio window size, timing). |
| `js/engines/*-core.js` | – | Classic scripts with the actual inference; run in a Worker or on the page. Contract in `basic-pitch-core.js`. |
| `js/engines/worker.js`, `common.js` | – | Worker entry/message protocol; shared `loadLib`. |
| `js/script-loader.js` | `loadScript` | Loads a classic script on demand (used by `InlineHost`). |
| `js/tuner.js` | `TuningMeter` | Spectrum-peak tuning meter for the settings page only (not used for detection). |
| `js/press-tracker.js` | `PressTracker` | Merges heard notes, held pointers and afterglow into "is key pressed"; stores trail bars. |
| `js/synth.js` | `Synth` | Plays a clicked note; `play()` returns `{release()}` (press-down start, damper fade on release). Samples if loaded, else oscillators. |
| `js/sample-bank.js` | `SampleBank` | Loads Salamander Grand Piano mp3s (30 files, CC BY 3.0, hosted for Tone.js) and picks the nearest sample. |
| `js/viewport.js` | `Viewport` | Zoom/pan state. |
| `js/renderer.js` | `Renderer` | Canvas drawing (trails, keys, shadows) and `hit(x,y)`. Read-only over app state. |
| `js/pointer-input.js` | `PointerInput` | Mouse/touch/wheel: play on down, pan, pinch, tap-empty-space. |
| `js/ui.js` | `Ui` | Start overlay, auto-hiding toolbar, highlight panel, settings panel. |
| `index.html`, `css/style.css` | – | Markup (element ids are used by `ui.js`) and styling. |

### Data flow
```
MicInput.buffer ──> NoteDetector (engine).notes ──> PressTracker ──> Renderer
PointerInput ──> Synth (sound) + PressTracker.hold/release (visual) ; key taps ──> Ui.applyHighlight ──> Config
MicInput.analyser ──> TuningMeter ──> Ui.showMeter (only while settings are open)
Config (a4, confidence, highlights) is read live by Tuning, Synth, the detector, Renderer, Ui.
```

## Conventions
- Notes are **MIDI numbers** 21..108 everywhere (A0..C8, A4 = 69). Use `noteName()` only for display.
- Classes receive their dependencies in the constructor; don't import singletons or use globals (except `tf`).
- Changing a setting? Add a field + setter to `Config` (it saves itself), then read it where needed.
- Tune constants live at the top of the file that uses them (e.g. `RUN_EVERY_MS`, `LAG_FRAMES`, `TRAIL_SPEED`).

## Recipes
- **Add a setting**: field/setter in `config.js` → control in `index.html` → wire in `Ui._wire()`.
- **Change the look of keys/trails**: `Renderer.draw()` / `_color()` only.
- **Swap or add a detection engine**: write `js/engines/<id>-core.js` (contract in `basic-pitch-core.js`) and a small `CoreDetector` subclass in `detectors/`, then construct it in `main.js`. (A registry + settings dropdown existed when there were two engines; re-add one if you want several again.)
- **New pointer gesture**: `PointerInput` (call new behaviour through constructor callbacks).
- **Change the sound**: `Synth.play()`.

## Gotchas
- **A4 tuning direction** (`NoteDetector.audioWindow`, shared by all engines): audio is resampled as if sampled at `rate * 440 / A4`, so a flat piano is *sped up* to sound like A440 to the model. Inverting it doubles the error.
- Basic Pitch returns two 88-wide outputs (note, onset); the "note" one is chosen as the output with the larger total activation. If keys only flash at press time, that guess is wrong.
- The model reads ~70 ms behind the newest audio (`LAG_FRAMES`) for accuracy, so detection lags real time slightly.
- Speech/singing can still trigger notes (the model is trained on music). Silence below `SILENCE_RMS` skips the model entirely.
- `ScriptProcessorNode` is deprecated but used on purpose (works everywhere, no worklet file needed).
- **Web Workers**: Basic Pitch runs in a worker (checkbox in Settings). If the worker can't start, or TF.js only gets its slow CPU backend there, the detector silently falls back to the main thread (the status line says which). If you ever decide workers aren't worth it, `BasicPitchDetector` + `basic-pitch-core.js` can be collapsed into one main-thread class and `hosts.js`, `worker.js`, `common.js`, `core-detector.js` deleted.
- **Piano sounds** use the Salamander Grand Piano samples (Alexander Holm, CC BY 3.0 — keep the attribution). They stream from tonejs.github.io at startup; offline, the oscillator voice is used.
- Engine cores must stay classic scripts (no `import`), because Workers load them with `importScripts`.
