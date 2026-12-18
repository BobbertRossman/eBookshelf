// eBookshelf offline support. The app files are saved on install; pdf.js character
// maps (only needed for some Asian-language PDFs) are saved the first time they're used.
const VERSION = '7b1eb5b4c7'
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
    "index.html",
    "manifest.webmanifest",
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

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()))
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
    if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return
    event.respondWith((async () => {
        const cache = await caches.open(CACHE)
        // the page itself: try the network first so updates arrive, fall back offline
        if (req.mode === 'navigate') {
            try {
                const res = await fetch(req)
                if (res.ok) cache.put('./index.html', res.clone())
                return res
            } catch {
                return (await cache.match('./index.html')) || Response.error()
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
