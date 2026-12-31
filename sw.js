// Only handle the diary launch page. Never store account data or photos.
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.mode !== 'navigate' || request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin + url.pathname !== self.registration.scope) return;
  event.respondWith(fetch(request).catch(() => new Response(
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>My Diary</title><main style="margin:3rem auto;max-width:24rem;padding:1rem;font:18px system-ui;color:#17263d"><h1>My Diary</h1><p>Connect to the internet to open your private diary.</p><a href="./">Try again</a></main>',
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});
