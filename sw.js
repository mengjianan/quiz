const V = "sw-v41";
const CORE = ["./", "index.html", "manifest.json", "icon-hamster.svg", "favicon.svg",
  "icon-hamster-192.png", "icon-hamster-512.png", "apple-touch-icon.png",
  "vendor/katex/katex.min.js", "vendor/katex/katex.min.css"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function stale(e, req, fallback) {
  const ca = await caches.open(V);
  const hit = await ca.match(req);
  const net = fetch(req, { cache: "no-store" }).then(resp => {
    if (resp && resp.ok) ca.put(req, resp.clone());
    return resp;
  });
  if (hit) {
    e.waitUntil(net.catch(() => {}));
    return hit;
  }
  try {
    return await net;
  } catch (err) {
    return (await ca.match(req)) || (fallback ? await ca.match(fallback) : null) || Response.error();
  }
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    e.respondWith(stale(e, req, "index.html"));
    return;
  }

  if (/\.(png|jpg|jpeg|webp|gif|svg)$/.test(url.pathname) || /\.woff2$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(r => r || fetch(req).then(resp => {
        const c = resp.clone();
        caches.open(V).then(ca => ca.put(req, c));
        return resp;
      }))
    );
    return;
  }

  if (url.pathname.includes("/vendor/katex/")) {
    e.respondWith(
      caches.match(req).then(r => r || fetch(req).then(resp => {
        const c = resp.clone();
        caches.open(V).then(ca => ca.put(req, c));
        return resp;
      }))
    );
    return;
  }

  e.respondWith(stale(e, req));
});
