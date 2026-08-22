import { getPublicKey, saveSubscription, removeSubscription } from '../api/pushApi';

export function isPushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window;
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

async function registerServiceWorker() {
  return navigator.serviceWorker.register('/sw.js');
}

/** Current subscription state for this browser/device, or null. */
export async function getCurrentSubscription() {
  if (!isPushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration('/sw.js');
  if (!registration) return null;
  return registration.pushManager.getSubscription();
}

/** Requests permission (if needed), subscribes this device, and saves it server-side. */
export async function enablePush() {
  if (!isPushSupported()) throw new Error('Push notifications are not supported on this browser.');

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Notification permission was not granted.');

  const registration = await registerServiceWorker();
  await navigator.serviceWorker.ready;

  const { data } = await getPublicKey();
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(data.publicKey),
  });

  await saveSubscription(subscription.toJSON());
  return subscription;
}

/** Unsubscribes this device both locally and server-side. */
export async function disablePush() {
  const subscription = await getCurrentSubscription();
  if (!subscription) return;
  const endpoint = subscription.endpoint;
  await subscription.unsubscribe();
  await removeSubscription(endpoint);
}
