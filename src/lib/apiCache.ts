// The server replies the service worker keeps on this device, so the portal still works on a poor connection.
// Shared by the service worker (src/sw.ts) and the app. No browser-only or worker-only code here.

/** Change the number to make every device throw away what it has saved: the worker deletes all other names. */
export const API_CACHE = 'api-cache-v3'

/** Confidential Correspondence: the list, with its titles, and every page. Never kept on a device. */
export const isConfidential = (pathname: string): boolean => /\/view-docs(\/|$)/.test(pathname)

/** Whether a reply may be kept. The caching library ignores "no-store" by itself, so it is checked here. */
export const mayKeep = (response: Response): boolean =>
  response.status === 200 && !/no-store/i.test(response.headers.get('Cache-Control') ?? '')

/** Forgets every saved reply, so the next person to sign in on this device never sees the last one's. */
export async function clearSavedReplies(): Promise<void> {
  try {
    if ('caches' in globalThis) await caches.delete(API_CACHE)
  } catch {
    // Storage can be switched off in the browser; then there is nothing saved either
  }
}
