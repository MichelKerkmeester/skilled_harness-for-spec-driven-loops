// The service worker shows each push as a notice and opens its link on a tap.
// A push carries a title and a link and nothing else, so a notice never shows
// a question, and the answer buttons live on the page the link opens.
'use strict';

self.addEventListener('push', (event) => {
  let notice = { title: 'Skilled bots', url: '/' };
  try {
    const data = event.data ? event.data.json() : null;
    if (data && typeof data.title === 'string' && typeof data.url === 'string') notice = data;
  } catch {
    // A body that is not the expected JSON still shows the plain notice.
  }
  event.waitUntil(self.registration.showNotification(notice.title, { data: { url: notice.url } }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data && event.notification.data.url ? event.notification.data.url : '/', self.location.origin);
  // Only a link to this page opens, so a tampered notice cannot send the phone elsewhere.
  if (url.origin !== self.location.origin) return;
  event.waitUntil(self.clients.openWindow(url.href));
});
