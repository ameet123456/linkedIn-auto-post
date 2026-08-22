import api from './axios';

export function getPublicKey() {
  return api.get('/user/push/public-key');
}

export function saveSubscription(subscription) {
  return api.post('/user/push/subscribe', { subscription });
}

export function removeSubscription(endpoint) {
  return api.post('/user/push/unsubscribe', { endpoint });
}
