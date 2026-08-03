import { useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

/**
 * Wraps the existing `/linkedin/connect` and `/linkedin/disconnect`
 * endpoints. No new API surface — this only centralizes the
 * connecting/disconnecting state and messaging that Dashboard and
 * Settings both need.
 */
export function useLinkedInConnection() {
  const { refreshUser } = useAuth();
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [message, setMessage] = useState(null);

  async function connect() {
    setConnecting(true);
    setMessage(null);
    try {
      const { data } = await api.get('/linkedin/connect');
      window.location.href = data.url; // full-page redirect to LinkedIn
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Could not start LinkedIn connection.' });
      setConnecting(false);
    }
  }

  async function disconnect() {
    setDisconnecting(true);
    setMessage(null);
    try {
      await api.post('/linkedin/disconnect');
      await refreshUser();
      setMessage({ type: 'success', text: 'LinkedIn account disconnected.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Could not disconnect LinkedIn.' });
    } finally {
      setDisconnecting(false);
    }
  }

  return { connecting, disconnecting, message, setMessage, connect, disconnect };
}
