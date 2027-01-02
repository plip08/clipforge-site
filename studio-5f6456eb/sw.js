/* Cockpit NeonBounce : fonctionne aussi sans réseau.
   - data.json et history.json : réseau d'abord, dernière copie si hors ligne.
   - la page, l'icône et le manifeste : pareil (jamais une vieille page avec des données récentes).
   Les appels à l'API GitHub (clé, actions) et les vidéos ne passent jamais par ici. */
const CACHE = "nb-cockpit-v5";
const SHELL = ["./", "index.html", "icon.png", "manifest.webmanifest"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const isData = p => /\/(data|history)\.json$/.test(p);
const isShell = p => p.endsWith("/") || /\/(index\.html|icon\.png|manifest\.webmanifest)$/.test(p);

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const path = url.pathname;

  if (isData(path)) {
    const key = url.origin + path; // sans le ?t=… anti-cache
    e.respondWith(
      fetch(req, { cache: "no-cache" }).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
        return res;
      }).catch(() => caches.match(key).then(r => r || Response.error()))
    );
    return;
  }

  if (isShell(path)) { // réseau d'abord aussi : la page et les données restent toujours du même âge
    // no-cache : on redemande toujours a GitHub Pages (sinon le cache HTTP garde l'ancienne page 10 min)
    e.respondWith(fetch(req, { cache: "no-cache" }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
  }
});
