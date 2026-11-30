/** Shared helper for engine cores (classic script so it works in a Worker via importScripts AND on the page). */
self.PianoCommon = {
  /** Load a classic library script from a URL (importScripts in workers, <script> on the main thread). */
  loadLib(src) {
    return new Promise((resolve, reject) => {
      if (typeof importScripts === 'function') { try { importScripts(src); resolve(); } catch (e) { reject(e); } return; }
      const s = document.createElement('script'); s.src = src; s.onload = resolve; s.onerror = () => reject(Error('could not load ' + src));
      document.head.appendChild(s);
    });
  },
};
