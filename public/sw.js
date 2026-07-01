const CACHE_NAME = 'logistik-pro-v1';

// Archivos críticos para funcionar 100% offline
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './styles.css',
    './app.js',
    './db.js',
    './manifest.json'
];

// Instalación: Cachear assets estáticos
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
        .then(cache => {
            console.log('[Service Worker] Cacheando assets pre-determinados');
            return cache.addAll(ASSETS_TO_CACHE);
        })
    );
});

// Activación: Limpiar caches antiguas
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheName !== CACHE_NAME) {
                        console.log('[Service Worker] Eliminando cache antigua:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
});

// Fetch: Estrategia Network First con Offline Fallback para mayor integridad
self.addEventListener('fetch', event => {
    // Excluir llamadas a API si existieran externamente
    if (event.request.url.includes('/api/')) return;

    event.respondWith(
        fetch(event.request)
        .then(networkResponse => {
            // Actualizar la cache dinámicamente si hay conexión
            return caches.open(CACHE_NAME).then(cache => {
                cache.put(event.request, networkResponse.clone());
                return networkResponse;
            });
        })
        .catch(() => {
            // Si la red falla, retornar la respuesta desde la Cache
            return caches.match(event.request).then(cachedResponse => {
                if (cachedResponse) {
                    return cachedResponse;
                }
                // Fallback para navegación de HTML (SPA)
                if (event.request.headers.get('accept').includes('text/html')) {
                    return caches.match('./index.html');
                }
            });
        })
    );
});
