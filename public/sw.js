self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.mode !== 'navigate' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(fetch(request).catch(() => new Response(`<!doctype html>
    <html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Laprakin | Koneksi terputus</title>
      <style>body{margin:0;min-height:100vh;display:grid;place-items:center;padding:1.25rem;box-sizing:border-box;background:#0a0a0f;color:#f5f5f7;font:16px system-ui}main{max-width:24rem}a{display:inline-block;margin-top:.5rem;color:#a9c5ff}</style>
    </head><body><main><h1>Koneksi terputus</h1><p>Sambungkan kembali ke internet untuk membuka Laprakin.</p>
      <a href="">Coba lagi</a></main></body></html>`, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  })));
});
