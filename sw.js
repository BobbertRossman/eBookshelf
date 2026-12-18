// eBookshelf offline support. The app files are saved on install; pdf.js character
// maps (only needed for some Asian-language PDFs) are saved the first time they're used.
const VERSION = 'd64cd1e073'
const CACHE = `shelf-${VERSION}`
const CORE = [
    "./",
    "apple-touch-icon.png",
    "favicon.png",
    "fonts/atkinson-hyperlegible-latin-400-italic.woff2",
    "fonts/atkinson-hyperlegible-latin-400-normal.woff2",
    "fonts/atkinson-hyperlegible-latin-700-normal.woff2",
    "fonts/fonts.css",
    "fonts/instrument-sans-latin-400-normal.woff2",
    "fonts/instrument-sans-latin-500-normal.woff2",
    "fonts/instrument-sans-latin-600-normal.woff2",
    "fonts/literata-latin-standard-italic.woff2",
    "fonts/literata-latin-standard-normal.woff2",
    "icon-192.png",
    "icon-512.png",
    "icon-maskable-512.png",
    "manifest.webmanifest",
    "pdfjs/build/pdf.min.js",
    "pdfjs/build/pdf.min.mjs",
    "pdfjs/build/pdf.worker.min.mjs",
    "pdfjs/standard_fonts/FoxitDingbats.pfb",
    "pdfjs/standard_fonts/FoxitFixed.pfb",
    "pdfjs/standard_fonts/FoxitFixedBold.pfb",
    "pdfjs/standard_fonts/FoxitFixedBoldItalic.pfb",
    "pdfjs/standard_fonts/FoxitFixedItalic.pfb",
    "pdfjs/standard_fonts/FoxitSerif.pfb",
    "pdfjs/standard_fonts/FoxitSerifBold.pfb",
    "pdfjs/standard_fonts/FoxitSerifBoldItalic.pfb",
    "pdfjs/standard_fonts/FoxitSerifItalic.pfb",
    "pdfjs/standard_fonts/FoxitSymbol.pfb",
    "pdfjs/standard_fonts/LICENSE_FOXIT",
    "pdfjs/standard_fonts/LICENSE_LIBERATION",
    "pdfjs/standard_fonts/LiberationSans-Bold.ttf",
    "pdfjs/standard_fonts/LiberationSans-BoldItalic.ttf",
    "pdfjs/standard_fonts/LiberationSans-Italic.ttf",
    "pdfjs/standard_fonts/LiberationSans-Regular.ttf",
    "pdfjs/web/pdf_viewer.css"
]

// Some servers (Tailscale's file sharing among them) answer index.html with a
// redirect to the folder. A redirected response can't be handed back for a page
// load, so keep a clean copy instead.
const clean = async res => res.redirected
    ? new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers })
    : res

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE)
        await Promise.all(CORE.map(async url => {
            const res = await fetch(url, { cache: 'no-cache' })
            if (!res.ok) throw new Error(`Couldn't save ${url} for offline use`)
            await cache.put(url, await clean(res))
        }))
        await self.skipWaiting()
    })())
})

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        for (const key of await caches.keys())
            if (key.startsWith('shelf-') && key !== CACHE) await caches.delete(key)
        await self.clients.claim()
    })())
})

self.addEventListener('fetch', event => {
    const req = event.request
    // only eBookshelf's own files; never Calibre-Web pages or downloads on the same server
    if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return
    if (req.headers.has('authorization') || new URL(req.url).pathname.includes('/opds')) return
    event.respondWith((async () => {
        const cache = await caches.open(CACHE)
        // the page itself: always ask GitHub for the latest (skipping the browser's
        // 10-minute HTTP cache), and fall back to the saved copy when offline
        if (req.mode === 'navigate') {
            try {
                const res = await fetch(req, { cache: 'no-cache' })
                if (res.ok && res.type !== 'opaqueredirect') cache.put('./', await clean(res.clone()))
                return res
            } catch {
                return (await cache.match('./')) || Response.error()
            }
        }
        const hit = await cache.match(req, { ignoreSearch: true })
        if (hit) return hit
        try {
            const res = await fetch(req)
            if (res.ok) cache.put(req, res.clone())
            return res
        } catch {
            return Response.error()
        }
    })())
})
