import { useEffect, useState } from 'react';
import { isPushSupported, getCurrentSubscription, enablePush, disablePush } from '../utils/push';

export function usePushNotifications() {
  const [supported, setSupported] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (!isPushSupported()) {
      setSupported(false);
      setLoading(false);
      return;
    }
    getCurrentSubscription()
      .then((sub) => setEnabled(Boolean(sub)))
      .finally(() => setLoading(false));
  }, []);

  async function enable() {
    setBusy(true);
    setMessage(null);
    try {
      await enablePush();
      setEnabled(true);
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Could not enable notifications.' });
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setMessage(null);
    try {
      await disablePush();
      setEnabled(false);
    } catch (err) {
      setMessage({ type: 'error', text: 'Could not disable notifications.' });
    } finally {
      setBusy(false);
    }
  }

  return { supported, enabled, loading, busy, message, enable, disable };
}
