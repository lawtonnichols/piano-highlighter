/**
 * music.js — pure music/keyboard maths. No DOM, no audio.
 * Notes are MIDI numbers: 21 (A0) .. 108 (C8), the 88 piano keys. A4 = 69.
 */
export const FIRST_MIDI = 21, LAST_MIDI = 108;
export const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
export const isBlack = m => [1, 3, 6, 8, 10].includes(m % 12);
export const noteName = m => NOTE_NAMES[m % 12] + (Math.floor(m / 12) - 1);   // 60 -> "C4"

/** Converts between notes and Hz using the user's A4 (config.a4). */
export class Tuning {
  constructor(config) { this.config = config; }
  freq(midi) { return this.config.a4 * 2 ** ((midi - 69) / 12); }
  /** Fractional MIDI number of a frequency (e.g. 69.2 = 20 cents above A4). */
  midiFloat(hz) { return 69 + 12 * Math.log2(hz / this.config.a4); }
}

export const WHITE_KEY_COUNT = 52;
export const BLACK_KEY_WIDTH = 0.6;    // in white-key widths
export const BLACK_KEY_HEIGHT = 0.62;  // fraction of the keyboard height

/** Geometry of the keyboard in "white-key units": white key i spans x = i .. i+1. */
export class KeyLayout {
  constructor() {
    this.whiteIndex = {};
    let n = 0;
    for (let m = FIRST_MIDI; m <= LAST_MIDI; m++) if (!isBlack(m)) this.whiteIndex[m] = n++;
  }
  /** Left edge of a key. */
  x(m) { return isBlack(m) ? this.whiteIndex[m - 1] + 1 - BLACK_KEY_WIDTH / 2 : this.whiteIndex[m]; }
  width(m) { return isBlack(m) ? BLACK_KEY_WIDTH : 1; }
  /** MIDI note at keyboard x (white-key units). inBlackZone = pointer is in the upper part where black keys sit. */
  keyAt(wx, inBlackZone) {
    if (inBlackZone) for (let m = FIRST_MIDI + 1; m <= LAST_MIDI; m++) if (isBlack(m) && wx >= this.x(m) && wx <= this.x(m) + BLACK_KEY_WIDTH) return m;
    const i = Math.floor(wx);
    for (let m = FIRST_MIDI; m <= LAST_MIDI; m++) if (!isBlack(m) && this.whiteIndex[m] === i) return m;
    return null;
  }
}
