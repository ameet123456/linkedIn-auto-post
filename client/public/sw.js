// Minimal push-only service worker. Payload is always
// { title, body, url? } — kept short and clear on the server side.
//
// Deliberately no icon/badge here: showNotification() fetches those images
// before it can display anything, and a large/slow-to-load image can cause
// the whole call to silently fail on some Chrome versions. Title + body is
// enough and can never be blocked by an image fetch.
self.addEventListener('push', (event) => {
  let data = { title: 'LINKED', body: '' };
  try {
    if (event.data) data = event.data.json();
  } catch (e) {
    // ignore malformed payloads
  }

  event.waitUntil(
    self.registration.showNotification(data.title || 'LINKED', {
      body: data.body || '',
      data: { url: data.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          client.navigate(url);
          return client.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(url);
    })
  );
});