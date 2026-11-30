/**
 * ui.js — all DOM chrome: start overlay, auto-hiding toolbar, highlight panel, settings panel.
 * Reads/writes Config; reports user intent through constructor callbacks. Canvas drawing is NOT here (Renderer).
 *
 * Public API used by main.js / PointerInput:
 *   highlightMode (bool), settingsOpen (bool)
 *   toggleToolbar(), applyHighlight(midi), setModelStatus(text), showMeter(reading|null)
 */
import { HIGHLIGHT_COLORS } from './config.js';
import { NOTE_NAMES, noteName } from './music.js';

const $ = id => document.getElementById(id);

export class Ui {
  /** @param {Config} config  @param {{onStart:()=>Promise, onResetZoom:()=>void, engines:[string,string][]}} cb  engines = [id, label] pairs */
  constructor(config, cb) {
    this.config = config; this.cb = cb;
    this.highlightMode = false; this.single = true; this.color = HIGHLIGHT_COLORS[4];
    this.timer = null;
    this._wire();
  }
  get settingsOpen() { return $('pSt').classList.contains('o'); }

  // ---- toolbar & panels
  toggleToolbar() { $('bar').classList.contains('h') ? this._showBar() : this._hideBar(); }
  _showBar() { $('bar').classList.remove('h'); clearTimeout(this.timer); }
  _hideBar() { if (this.highlightMode || this.settingsOpen) return; $('bar').classList.add('h'); this._closePanels(); }
  _closePanels() { ['pHl', 'pSt'].forEach(id => $(id).classList.remove('o')); ['bHl', 'bSt'].forEach(id => $(id).classList.remove('on')); this.highlightMode = false; }
  _togglePanel(panel, button) {
    const open = !$(panel).classList.contains('o'); this._closePanels();
    if (open) { $(panel).classList.add('o'); $(button).classList.add('on'); }
    return open;
  }
  _wire() {
    const c = this.config;
    $('bHl').onclick = () => { if (this._togglePanel('pHl', 'bHl')) { this.highlightMode = true; this._renderHighlights(); } };
    $('bSt').onclick = () => { if (this._togglePanel('pSt', 'bSt')) { $('a4').value = c.a4; $('mlth').value = c.confidence; } };
    $('bZ').onclick = () => this.cb.onResetZoom();
    $('bFs').onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else { await document.documentElement.requestFullscreen(); try { await screen.orientation.lock('landscape'); } catch (e) {} }
      } catch (e) {}
    };
    $('a4').onchange = e => { if (!c.setA4(parseFloat(e.target.value))) e.target.value = c.a4; };
    $('mlth').oninput = e => c.setConfidence(+e.target.value);
    $('mK').onclick = () => { this.single = true; this._renderHighlights(); };
    $('mN').onclick = () => { this.single = false; this._renderHighlights(); };
    $('clr').onclick = () => { if (confirm('Remove all highlights?')) { c.clearHighlights(); this._renderHighlights(); } };
    const begin = () => { $('start').remove(); this._showBar(); this.timer = setTimeout(() => this._hideBar(), 3500); };
    $('go').onclick = async () => { await this.cb.onStart(); begin(); };
    $('skip').onclick = e => { e.preventDefault(); begin(); };
    addEventListener('keydown', e => { if (e.key === 'Escape') this._closePanels(); });
    const eng = $('eng'); this.cb.engines.forEach(([id, label]) => eng.add(new Option(label, id))); eng.value = c.engine;
    $('wk').checked = c.useWorker; $('wk').onchange = () => { c.setUseWorker($('wk').checked); location.reload(); };
    eng.onchange = () => { c.setEngine(eng.value); location.reload(); };   // engines bring their own ML libraries, so reload
  }

  // ---- highlight panel
  /** A key was tapped while in highlight mode: apply the selected colour (or erase). */
  applyHighlight(midi) {
    const scope = this.single ? 'key' : 'note', id = this.single ? midi : midi % 12;
    if (this.color === 'x') this.config.removeHighlight(scope, id); else this.config.setHighlight(scope, id, this.color);
    this._renderHighlights();
  }
  _renderHighlights() {
    $('mK').classList.toggle('on', this.single); $('mN').classList.toggle('on', !this.single);
    $('sw').innerHTML = HIGHLIGHT_COLORS.map(c => `<i data-c="${c}" class="${c === this.color ? 's' : ''}" style="background:${c}"></i>`).join('')
      + `<i data-c="x" class="${this.color === 'x' ? 's' : ''}" style="background:#333">⌫</i>`;
    $('sw').querySelectorAll('i').forEach(i => i.onclick = () => { this.color = i.dataset.c; this._renderHighlights(); });
    const rows = this.config.highlightList();
    $('list').innerHTML = rows.length
      ? rows.map(r => `<div class="row"><span class="dot" style="background:${r.color}"></span><b>${r.scope === 'note' ? 'Every ' + NOTE_NAMES[r.id] : noteName(+r.id)}</b><button data-s="${r.scope}" data-i="${r.id}">Delete</button></div>`).join('')
      : '<small>No highlights yet.</small>';
    $('list').querySelectorAll('button').forEach(b => b.onclick = () => { this.config.removeHighlight(b.dataset.s, b.dataset.i); this._renderHighlights(); });
  }

  // ---- settings panel
  setModelStatus(text) { $('mls').textContent = text; }
  setSoundStatus(text) { $('sns').textContent = text; }
  /** @param {{note,hz,cents,a4Hint}|null} r reading from TuningMeter */
  showMeter(r) {
    if (!r) { $('big').textContent = '–'; $('hz').textContent = 'Listening for a clear note…'; return; }
    $('big').textContent = r.note;
    $('hz').textContent = `${r.hz.toFixed(1)} Hz · ${r.cents >= 0 ? '+' : ''}${r.cents.toFixed(0)} cents · A4 would be ${r.a4Hint.toFixed(1)} Hz`;
    $('nd').style.left = (50 + Math.max(-50, Math.min(50, r.cents)) * .94) + '%';
  }
}
