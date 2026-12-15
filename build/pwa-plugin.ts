import { createHash } from 'node:crypto';
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

function listFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listFiles(p));
    else out.push(p);
  }
  return out;
}

/**
 * Oflayn rejim (PWA): build vaqtida service worker yaratiladi.
 * Barcha build fayllari (JS, CSS, rasm, public/) oldindan keshlanadi — birinchi ochilishdan keyin
 * ilova internetsiz to'liq ishlaydi. Keshi versiyasi fayllar ro'yxati xeshidan olinadi (yangi build — yangi kesh).
 */
export function pwaPlugin(): Plugin {
  let publicDir = '';
  return {
    name: 'kimyolab-pwa',
    apply: 'build',
    enforce: 'post',
    configResolved(c) { publicDir = c.publicDir; },
    generateBundle(_, bundle) {
      const pub = publicDir ? listFiles(publicDir).map((f) => relative(publicDir, f).split(sep).join('/')) : [];
      const files = [...new Set(['index.html', ...Object.keys(bundle), ...pub])].filter((f) => f !== 'sw.js' && !f.endsWith('.map')).sort();
      const version = createHash('sha256').update(files.join('\n')).update(JSON.stringify(Object.values(bundle).map((b) => ('code' in b ? b.code.length : 0)))).digest('hex').slice(0, 12);
      const sw = `/* KimyoLab 3D service worker — avtomatik yaratilgan */
const CACHE = 'kimyolab-${version}';
const FILES = ${JSON.stringify(['./', ...files.map((f) => './' + f)])};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('kimyolab-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('./index.html', { ignoreSearch: true, ignoreVary: true })));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(req)));
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
    },
  };
}
