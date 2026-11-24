# Piano Listener

Web app for piano instructors: an 88-key on-screen piano that listens through the microphone, shows pressed keys
(shadow + DDR-style trails rising above them), lets the instructor highlight keys, and copes with out-of-tune pianos.
No build step: plain ES modules, canvas, and TensorFlow.js (loaded from a CDN `<script>` as global `tf`).

## Run it
1. Put the model files for the engine you want in this folder (next to `index.html`):
   - **Basic Pitch** (default): `model.json` + `group1-shard1of1.bin` (Spotify `basic-pitch-ts` repo, `model/` folder, Apache 2.0).
   - **Onsets and Frames**: the Magenta checkpoint folder `onsets_frames_uni/` (all files, incl. `weights_manifest.json`), from `https://storage.googleapis.com/magentadata/js/checkpoints/transcription/onsets_frames_uni`.
2. `python3 -m http.server` in this folder, then open `http://localhost:8000/` (localhost may use the microphone; `file://` will not work).
3. Pick the engine in Settings (the page reloads). ML libraries are fetched from jsDelivr on demand (internet needed).

## Layout (one class per concern)
| File | Class | Responsibility |
|---|---|---|
| `js/main.js` | – | Composition root: builds the objects, wires them, runs the frame loop. No logic. |
| `js/config.js` | `Config` | Persistent settings in localStorage (A4, engine, confidence, highlights). Zoom is never saved. |
| `js/music.js` | `Tuning`, `KeyLayout` | Pure maths: MIDI ↔ Hz using the user's A4, key geometry/hit-testing. |
| `js/mic-input.js` | `AudioHub`, `MicInput` | One shared `AudioContext`; mic as `analyser` (spectrum) and a rolling raw-sample `buffer`. |
| `js/detectors/note-detector.js` | `NoteDetector` | **Base class/contract** for engines: timing loop, silence skip, errors, A4-compensated `audioWindow()`. |
| `js/detectors/basic-pitch.js` | `BasicPitchDetector` | Engine: Spotify Basic Pitch (TF.js). |
| `js/detectors/onsets-frames.js` | `OnsetsFramesDetector` | Engine: Magenta Onsets and Frames on a sliding window. |
| `js/detectors/index.js` | `ENGINES`, `createDetector` | Registry; the settings dropdown is built from it. |
| `js/script-loader.js` | `loadScript` | Loads a CDN script on demand (engines never share a page). |
| `js/tuner.js` | `TuningMeter` | Spectrum-peak tuning meter for the settings page only (not used for detection). |
| `js/press-tracker.js` | `PressTracker` | Merges heard notes, held pointers and afterglow into "is key pressed"; stores trail bars. |
| `js/synth.js` | `Synth` | Plays a clicked note; `play()` returns `{release()}` (press-down start, damper fade on release). |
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
- **Add a detection engine**: subclass `NoteDetector` (implement `_load()` and `_detect()`; the header comment explains the contract), then add it to `ENGINES` in `detectors/index.js`. Nothing else changes.
- **New pointer gesture**: `PointerInput` (call new behaviour through constructor callbacks).
- **Change the sound**: `Synth.play()`.

## Gotchas
- **A4 tuning direction** (`NoteDetector.audioWindow`, shared by all engines): audio is resampled as if sampled at `rate * 440 / A4`, so a flat piano is *sped up* to sound like A440 to the model. Inverting it doubles the error.
- Basic Pitch returns two 88-wide outputs (note, onset); the "note" one is chosen as the output with the larger total activation. If keys only flash at press time, that guess is wrong.
- The model reads ~70 ms behind the newest audio (`LAG_FRAMES`) for accuracy, so detection lags real time slightly.
- Speech/singing can still trigger notes (the model is trained on music). Silence below `SILENCE_RMS` skips the model entirely.
- `ScriptProcessorNode` is deprecated but used on purpose (works everywhere, no worklet file needed).
- **Onsets and Frames** is built for whole recordings; here it runs on a sliding 1.5 s window (`WINDOW_S` in `onsets-frames.js`) (slower, more lag than Basic Pitch). Its "confidence" mapping is a heuristic (slider × 0.6 = minimum note velocity). Magenta.js is unmaintained and bundles an old TensorFlow.js, which is why engines load their own libraries and a page runs one engine only.
