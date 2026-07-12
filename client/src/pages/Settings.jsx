import { useState } from 'react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

export default function Settings() {
  const { user, refreshUser, logout } = useAuth();
  const [disconnecting, setDisconnecting] = useState(false);
  const [message, setMessage] = useState(null);

  async function handleDisconnect() {
    setDisconnecting(true);
    setMessage(null);
    try {
      await api.post('/linkedin/disconnect');
      await refreshUser();
      setMessage({ type: 'success', text: 'LinkedIn account disconnected.' });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Could not disconnect LinkedIn.',
      });
    } finally {
      setDisconnecting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-2xl font-semibold text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">Manage your account and connections.</p>

        {message && (
          <div
            className={`mt-6 rounded-md px-4 py-3 text-sm ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-red-50 text-red-600'
            }`}
          >
            {message.text}
          </div>
        )}

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-medium text-slate-500">LinkedIn Connection</h2>
          <p className="mt-2 text-sm text-slate-600">
            Status:{' '}
            <span className="font-medium">
              {user?.linkedin_connected ? 'Connected' : 'Not connected'}
            </span>
          </p>
          {user?.linkedin_connected && (
            <button
              onClick={handleDisconnect}
              disabled={disconnecting}
              className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-100 disabled:opacity-60"
            >
              {disconnecting ? 'Disconnecting...' : 'Disconnect LinkedIn'}
            </button>
          )}
        </section>

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-medium text-slate-500">Session</h2>
          <p className="mt-2 text-sm text-slate-600">Sign out of your account on this device.</p>
          <button
            onClick={logout}
            className="mt-4 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Log out
          </button>
        </section>
      </main>
    </div>
  );
}
