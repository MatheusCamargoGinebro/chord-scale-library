/**
 * Service Worker — Network-First with Safe Offline Cache Fallback
 * Serves fresh HTML/CSS/JS when online, matches cached assets ignoring
 * cache-busting query strings (?v=...) when offline, and only falls back
 * to index.html for navigation requests (never for JS/CSS/JSON).
 */

const CACHE_NAME = 'chord-scale-library-v33';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './css/variables.css',
  './css/layout.css',
  './css/components.css',
  './css/modules.css',
  './data/music-theory.json',
  './data/chords.json',
  './data/scales.json',
  './data/progressions.json',
  './js/app.js',
  './js/core/sanitize.js',
  './js/core/theory.js',
  './js/core/chordEngine.js',
  './js/core/scaleEngine.js',
  './js/core/harmonyAI.js',
  './js/core/storage.js',
  './js/audio/audioEngine.js',
  './js/audio/rhythmEngine.js',
  './js/ui/icons.js',
  './js/ui/dialogModal.js',
  './js/ui/playbackBar.js',
  './js/ui/strummingEditor.js',
  './js/ui/tabEditor.js',
  './js/ui/chordSheet.js',
  './js/ui/globalSearch.js',
  './js/ui/tunerModal.js',
  './js/ui/fretboard.js',
  './js/ui/chordDiagram.js',
  './js/ui/circleOfFifths.js',
  './js/ui/exportTools.js',
  './js/modules/modChords.js',
  './js/modules/modFretboard.js',
  './js/modules/modScales.js',
  './js/modules/modModes.js',
  './js/modules/modArpeggios.js',
  './js/modules/modComparator.js',
  './js/modules/modProgressions.js',
  './js/modules/modTrainer.js',
  './js/modules/modFavorites.js',
  './js/modules/modComposer.js',
  './js/modules/modJam.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Only intercept same-origin HTTP(S) requests; leave cross-origin (e.g. Google Fonts)
  // and extension schemes untouched so offline HTML fallbacks never pollute them.
  if (url.origin !== self.location.origin || (url.protocol !== 'http:' && url.protocol !== 'https:')) {
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {})
          );
        }
        return res;
      })
      .catch(async () => {
        const exact = await caches.match(req);
        if (exact) return exact;
        const stripped = await caches.match(req, { ignoreSearch: true });
        if (stripped) return stripped;
        if (req.mode === 'navigate') {
          const shell = await caches.match('./index.html', { ignoreSearch: true });
          if (shell) return shell;
        }
        return new Response('Offline', {
          status: 503,
          statusText: 'Service Unavailable',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      })
  );
});
