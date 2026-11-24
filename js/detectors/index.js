/**
 * detectors/index.js — registry of note-detection engines. To add one: write a NoteDetector subclass,
 * import it here and add an entry. The settings dropdown is built from this list automatically.
 */
import { BasicPitchDetector } from './basic-pitch.js';
import { OnsetsFramesDetector } from './onsets-frames.js';

export const ENGINES = {
  'basic-pitch': { label: 'Basic Pitch (Spotify)', create: (c, m) => new BasicPitchDetector(c, m) },
  'onsets-frames': { label: 'Onsets and Frames (Magenta)', create: (c, m) => new OnsetsFramesDetector(c, m) },
};
export function createDetector(id, config, mic) { return (ENGINES[id] || ENGINES['basic-pitch']).create(config, mic); }
