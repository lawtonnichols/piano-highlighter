/**
 * script-loader.js — loads a classic <script> on demand. Each detector loads only the ML library it needs,
 * so two different TensorFlow.js versions (Basic Pitch vs Magenta) are never on the page together.
 */
export function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = () => reject(Error('could not load ' + src));
    document.head.appendChild(s);
  });
}
