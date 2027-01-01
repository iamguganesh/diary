// Revalidate only the public app shell, never intercept Supabase requests.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
const shell = new Set(['diary.js','tools.js','install.js','updates.js','manifest.webmanifest']
  .map(file => new URL(file, self.registration.scope).pathname));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (shell.has(url.pathname)) {
    event.respondWith(fetch(request, {cache:'no-cache'}));
    return;
  }
  if (request.mode !== 'navigate' || url.origin + url.pathname !== self.registration.scope) return;
  event.respondWith(fetch(request, {cache:"no-cache"}).catch(() => new Response(
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>My Diary</title><main style="margin:3rem auto;max-width:24rem;padding:1rem;font:18px system-ui;color:#17263d"><h1>My Diary</h1><p>Connect to the internet to open your private diary.</p><a href="./">Try again</a></main>',
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});
