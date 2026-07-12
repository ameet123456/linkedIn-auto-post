import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import LinkedInCard from '../components/LinkedInCard';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

export default function Dashboard() {
  const { user, refreshUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [banner, setBanner] = useState(null);

  // Handle redirect back from the LinkedIn OAuth callback
  useEffect(() => {
    const success = searchParams.get('linkedin_success');
    const error = searchParams.get('linkedin_error');

    if (success) {
      setBanner({ type: 'success', text: 'LinkedIn account connected successfully!' });
      refreshUser();
    } else if (error) {
      setBanner({ type: 'error', text: error });
    }

    if (success || error) {
      searchParams.delete('linkedin_success');
      searchParams.delete('linkedin_error');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleConnect() {
    setConnecting(true);
    setBanner(null);
    try {
      const { data } = await api.get('/linkedin/connect');
      window.location.href = data.url; // full-page redirect to LinkedIn
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Could not start LinkedIn connection.',
      });
      setConnecting(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    setBanner(null);
    try {
      await api.post('/linkedin/disconnect');
      await refreshUser();
      setBanner({ type: 'success', text: 'LinkedIn account disconnected.' });
    } catch (err) {
      setBanner({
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
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Welcome back, {user?.name}. Manage your account and LinkedIn connection below.
        </p>

        {banner && (
          <div
            className={`mt-6 rounded-md px-4 py-3 text-sm ${
              banner.type === 'success'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-red-50 text-red-600'
            }`}
          >
            {banner.text}
          </div>
        )}

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-medium text-slate-500">Account</h2>
          <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-400">Name</dt>
              <dd className="font-medium text-slate-800">{user?.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Email</dt>
              <dd className="font-medium text-slate-800">{user?.email}</dd>
            </div>
          </dl>
        </section>

        <section className="mt-6">
          <LinkedInCard
            user={user}
            connecting={connecting}
            disconnecting={disconnecting}
            onConnect={handleConnect}
            onDisconnect={handleDisconnect}
          />
        </section>
      </main>
    </div>
  );
}
