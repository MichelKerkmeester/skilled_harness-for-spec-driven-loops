// The page: it shows the choices of the prompt its link names and posts an
// answer with that choice's single-use token, or it subscribes this device
// with the link the host printed. The link code rides in the fragment, which
// a browser never sends in a request line or a Referer, and the page clears
// it from the address bar once it is read; it leaves the page only in the
// subscribe body.
'use strict';

const status = (text) => { document.getElementById('status').textContent = text; };

async function post(path, body) {
  const response = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit' });
  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  return { status: response.status, data };
}

function keyBytes(base64url) {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (base64url.length % 4)) % 4);
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

async function showPrompt(ref) {
  const { status: code, data } = await post('/api/prompt', { ref });
  if (code !== 200) {
    status('This prompt is already answered or has expired.');
    return;
  }
  document.getElementById('prompt').hidden = false;
  document.getElementById('subscribe').hidden = true;
  document.getElementById('prompt-title').textContent = data.title;
  // The question and its context, as the other channels show them; set as text, never as markup.
  document.getElementById('prompt-detail').textContent = data.detail || '';
  const holder = document.getElementById('choices');
  for (const choice of data.choices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = choice.label;
    button.addEventListener('click', async () => {
      for (const other of holder.querySelectorAll('button')) other.disabled = true;
      const answer = await post('/api/answer', { itemId: data.itemId, choice: choice.choice, token: choice.token });
      status(answer.data.reply || answer.data.error || 'The answer was not taken.');
    });
    holder.appendChild(button);
  }
}

// The code from the link the host printed, or from that link pasted in, which
// a home-screen page needs because it opens at its own start address.
let linkCode = '';

function codeFrom(text) {
  const at = text.indexOf('#link=');
  return (at === -1 ? text : text.slice(at + 6)).trim();
}

async function subscribe() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    status('This browser cannot take push notices. On an iPhone, add the page to the home screen first.');
    return;
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    status('Notices are not allowed for this page.');
    return;
  }
  const registration = await navigator.serviceWorker.register('/sw.js');
  const key = await fetch('/api/key', { credentials: 'omit' }).then((response) => response.json());
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key.publicKey) });
  const { data } = await post('/api/subscribe', {
    conversation: document.getElementById('conversation').value.trim(),
    code: linkCode || codeFrom(document.getElementById('link').value),
    subscription: subscription.toJSON(),
  });
  status(data.reply || data.error || 'The device was not subscribed.');
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('enable').addEventListener('click', () => { subscribe().catch((error) => status(String(error))); });
  const fragment = location.hash.slice(1);
  if (fragment.startsWith('link=')) {
    linkCode = fragment.slice(5);
    history.replaceState(null, '', location.pathname);
    document.getElementById('link-field').hidden = true;
    status('Link read. Turn on notices to finish.');
  } else if (fragment !== '') {
    showPrompt(fragment).catch((error) => status(String(error)));
  }
});
