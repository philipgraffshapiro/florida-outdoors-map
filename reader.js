'use strict';
const encoded = new TextEncoder();
const scope = new URL(self.registration.scope);
const route = scope.pathname + 'r/';
const oldPhotos = 'https://philipgraffshapiro.github.io/florida-field-guide-site/destination-media/';
const types = {html:'text/html; charset=utf-8', css:'text/css; charset=utf-8', js:'text/javascript; charset=utf-8',
  json:'application/json', webp:'image/webp', gz:'application/gzip', txt:'text/plain; charset=utf-8'};

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

async function digest(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), value => value.toString(16).padStart(2, '0')).join('');
}
function unavailable(status = 404) {
  return new Response('This link cannot open the guide.', {status, headers:{'Cache-Control':'no-store', 'Content-Type':'text/plain; charset=utf-8'}});
}
async function openFile(token, name) {
  try {
    const raw = Uint8Array.from(atob(token.replaceAll('-', '+').replaceAll('_', '/') + '='), ch => ch.charCodeAt(0));
    const fileName = encoded.encode(name);
    const [edition, id, key] = await Promise.all([
      digest(raw), digest(fileName), crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
    ]);
    const url = new URL('files/' + edition.slice(0, 24) + '/' + id + '.bin', scope);
    const cache = name === 'index.html' || name === 'site-assets.json' ? 'no-cache' : 'default';
    const file = await fetch(url, {cache, credentials:'omit', referrerPolicy:'no-referrer'});
    if (!file.ok) return unavailable(file.status === 404 ? 404 : 503);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:bytes.subarray(0,12), additionalData:fileName}, key, bytes.subarray(12));
    let body = new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'));
    if (name.startsWith('data/') && name.endsWith('.json')) {
      const catalog = await new Response(body).text();
      body = catalog.replaceAll(oldPhotos, new URL('r/' + token + '/destination-media/', scope).href);
    }
    const type = types[name.split('.').pop()] || 'application/octet-stream';
    return new Response(body, {headers:{'Content-Type':type, 'Cache-Control':'no-store', 'Referrer-Policy':'no-referrer', 'X-Content-Type-Options':'nosniff'}});
  } catch {
    return unavailable();
  }
}
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(route)) return;
  const match = /^([A-Za-z0-9_-]{43})\/(.+)$/.exec(url.pathname.slice(route.length));
  event.respondWith(match && event.request.method === 'GET' ? openFile(match[1], match[2]) : unavailable());
});
