/// <reference lib="webworker" />
declare const self: ServiceWorkerGlobalScope & typeof globalThis

// SyncEvent is not in TS types yet — define it manually
interface SyncEvent extends ExtendableEvent {
  readonly tag: string
  readonly lastChance: boolean
}

declare global {
  interface ServiceWorkerGlobalScopeEventMap {
    'sync': SyncEvent
  }
}

import { clientsClaim } from 'workbox-core'
import { precacheAndRoute } from 'workbox-precaching'
import { registerRoute } from 'workbox-routing'
import { NetworkFirst, NetworkOnly } from 'workbox-strategies'
import { API_CACHE, isConfidential, mayKeep } from './lib/apiCache'
import { replayPendingRequests } from './lib/syncManager'

// One time only (30/11/2026, the move to a new server): pages still running the old app are refreshed, so
// nobody is left calling the old server. The marker stops it happening again on later updates, which would
// refresh pages while people are using them. For another such move, change the marker's name.
const REFRESH_MARKER = 'refreshed-2026-11-30'
let replacingOldApp = false

// ✅ Controlled activation — skip waiting on install only, then claim clients
self.addEventListener('install', () => {
  // An app is already active only when this is an update, not a first visit
  replacingOldApp = Boolean(self.registration.active)
  self.skipWaiting()
})

const refreshOldPagesOnce = async () => {
  if (await caches.has(REFRESH_MARKER)) return
  await caches.open(REFRESH_MARKER)
  if (!replacingOldApp) return
  const pages = await self.clients.matchAll({ type: 'window' })
  // Not awaited: a page being reloaded waits for this worker to finish activating
  for (const page of pages) void page.navigate(page.url).catch(() => undefined)
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      // ✅ Take control of all open tabs immediately after activation
      clientsClaim(),
      // ✅ Purge old caches on every new SW activation
      caches.keys().then((keys) =>
        Promise.all(
          keys
            .filter((key) => ![API_CACHE, REFRESH_MARKER].includes(key))
            .map((key) => caches.delete(key))
        )
      ),
    ]).then(refreshOldPagesOnce)
  )
})

// Precache all assets injected by vite-plugin-pwa
precacheAndRoute(self.__WB_MANIFEST)

// ✅ Auth endpoints — NEVER cache, always hit the network directly
registerRoute(
  ({ url }) =>
    url.href.startsWith(import.meta.env.VITE_API_URL) &&
    url.pathname.includes('/auth/'),
  new NetworkOnly()
)

// Confidential Correspondence — always the network, never a saved copy (this must stay above the route below)
registerRoute(
  ({ url }) =>
    url.href.startsWith(import.meta.env.VITE_API_URL) &&
    isConfidential(url.pathname),
  new NetworkOnly()
)

// ✅ All other API routes — NetworkFirst with cache fallback
registerRoute(
  ({ url }) =>
    url.href.startsWith(import.meta.env.VITE_API_URL) &&
    !url.pathname.includes('/auth/'),
  new NetworkFirst({
    cacheName: API_CACHE,
    networkTimeoutSeconds: 10,
    plugins: [
      {
        cacheKeyWillBeUsed: async ({ request }) => request.url,
        cacheWillUpdate: async ({ response }) => (mayKeep(response) ? response : null),
      },
    ],
  })
)

// Background sync
self.addEventListener('sync', (event: SyncEvent) => {
  if (event.tag === 'sync-pending-requests') {
    event.waitUntil(replayPendingRequests())
  }
})

// Push notifications
self.addEventListener('push', (event: PushEvent) => {
  const data = event.data?.json() ?? { title: 'New message', body: '' }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icon/pwa-192.png',
    })
  )
})