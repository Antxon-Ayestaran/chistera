// Deja la app guardada en el móvil para abrirla sin cobertura. Con internet, manda siempre la versión de la web.
const C = 'chistera-app', FUERA = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(C);
  await c.addAll(['./', 'usuarios.json'].map(u => new Request(u, {cache: 'reload'})));
  await Promise.all(['manifest.json', 'icono.png', 'icono-192.png'].map(u => c.add(u).catch(() => {}))); // si falta alguno, la app funciona igual
  await Promise.all(FUERA.map(u => fetch(u, {mode: 'cors'}).then(r => r.ok && c.put(u, r)).catch(() => {}))); // sin esto solo faltan las manos en 3D
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('chistera-') && k !== C) await caches.delete(k);
  await self.clients.claim();
})()));
const espera = ms => new Promise((_, no) => setTimeout(() => no(new Error('lento')), ms));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  const mia = u.origin === location.origin && u.pathname.startsWith(new URL('./', location.href).pathname);
  if (mia && u.searchParams.has('fresco')) return; // buscar actualizaciones: siempre directo a la red
  if (mia) { // primero la red, pero sin hacer esperar más de 4 segundos
    const k = r.mode === 'navigate' || u.pathname.endsWith('/index.html') ? './' : r;
    e.respondWith((async () => {
      const c = await caches.open(C);
      const red = (r.mode === 'navigate' ? fetch(u.href.split('#')[0], {cache: 'no-cache'}) : fetch(r)).then(x => { if (x.ok) e.waitUntil(c.put(k, x.clone())); return x; });
      try { const x = await Promise.race([red, espera(4000)]); if (x.ok) return x; return (await c.match(k)) || x; } catch { return (await c.match(k, {ignoreSearch: true})) || red; }
    })());
  } else if (/(^|\.)(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname))
    e.respondWith((async () => { const c = await caches.open(C), g = await c.match(r.url); if (g) return g; const x = await fetch(r); if (x.ok || x.type === 'opaque') e.waitUntil(c.put(r.url, x.clone())); return x; })());
});
