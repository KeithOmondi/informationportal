import { api } from "../api/axios"

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

/**
 * Whether this device allows notifications. Safari on an iPhone has no `Notification` at all unless the portal was
 * added to the Home Screen, and reading it there stops the whole app (a blank page): always ask through here.
 */
export const notificationPermission = (): NotificationPermission =>
  'Notification' in window ? Notification.permission : 'default'

export async function subscribeToPush(): Promise<PushSubscription | null> {
  try {
    if (!('Notification' in window) || !('PushManager' in window)) return null

    // 👇 guard: stop if VAPID key is missing
    if (!VAPID_PUBLIC_KEY) {
      console.warn('⚠️ VITE_VAPID_PUBLIC_KEY is not set — skipping push subscription')
      return null
    }

    const permission = await Notification.requestPermission()
    if (permission !== 'granted') {
      console.warn('Notification permission denied')
      return null
    }

    const reg = await navigator.serviceWorker.ready

    const subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    })

    await sendSubscriptionToServer(subscription)
    return subscription
  } catch (error) {
    console.error('Failed to subscribe to push:', error)
    return null
  }
}

async function sendSubscriptionToServer(subscription: PushSubscription) {
  await api.post('/notifications/subscribe', subscription.toJSON())
}