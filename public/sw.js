// Service worker: deixa o jogo funcionando offline.
// Ao mudar arquivos do app, aumente a VERSION para forçar atualização.
const VERSION = 'v15';
const CACHE = `outra-vida-${VERSION}`;
const SHELL = [
  './', 'index.html', 'styles.css', 'data.js', 'app.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'modulos/personalidade.js', 'modulos/sociedade.js', 'modulos/familia.js', 'modulos/financas.js', 'modulos/jogo.js',
  'modulos/destino.js', 'modulos/arcos.js', 'modulos/encruzilhadas.js', 'modulos/palco.js', 'modulos/vidadodia.js',
  'modulos/dinastia.js', 'modulos/origens.js', 'modulos/promessas.js', 'modulos/redencao.js', 'modulos/mundo.js', 'modulos/cenas.js',
  'modulos/deus.js', 'modulos/deus-ui.js',
  'modulos/palco-ui.js', 'modulos/lendas-ui.js', 'modulos/destino-ui.js', 'modulos/tempo.js', 'investir.css', 'tokens.css', 'ui-modulos.css',
  'modulos/balanco.js', 'modulos/previdencia.js', 'modulos/testamento.js', 'modulos/crises.js', 'modulos/leao.js', 'modulos/oportunidade.js', 'modulos/golpes.js', 'modulos/historia.js', 'modulos/obra.js', 'modulos/ranking.js', 'modulos/casal.js', 'modulos/presente.js', 'modulos/liga.js', 'modulos/amigos.js', 'modulos/temporeal.js', 'modulos/backup.js', 'modulos/luxo.js', 'modulos/leiloes.js', 'modulos/epocas.js', 'modulos/album.js', 'modulos/seguros.js', 'modulos/avatar.js', 'modulos/carreira2.js', 'modulos/familia2.js', 'modulos/empresa2.js', 'modulos/balanco-ui.js', 'modulos/investir.js', 'modulos/investir-ui.js', 'modulos/fase4-ui.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Rede primeiro (pega versões novas), cache se estiver offline
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    } catch (_) {
      return (await c.match(req, { ignoreSearch: true })) || (await c.match('index.html'));
    }
  })());
});
