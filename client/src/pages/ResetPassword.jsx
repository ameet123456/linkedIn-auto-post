import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/axios';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Banner from '../components/ui/Banner';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage(null);

    if (password !== confirmPassword) {
      setMessage({ type: 'error', text: 'Passwords do not match.' });
      return;
    }
    if (password.length < 6) {
      setMessage({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      setMessage({ type: 'success', text: 'Password reset. Redirecting to log in...' });
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Something went wrong. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="w-full max-w-sm animate-slide-up rounded-2xl border border-slate-200 bg-white p-8 shadow-soft">
        <Link to="/" className="mb-6 inline-flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-linkedin text-sm font-bold text-white">
            L
          </span>
          <span className="text-base font-semibold text-slate-900">
            Linked<span className="text-linkedin">Pilot</span>
          </span>
        </Link>

        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Reset your password</h1>
        <p className="mt-1 text-sm text-slate-500">Choose a new password for your account.</p>

        <Banner message={message} className="mt-4" />

        {!token ? (
          <p className="mt-6 text-sm text-slate-500">
            This link is missing its reset token. Please use the link from your email, or{' '}
            <Link to="/forgot-password" className="font-medium text-linkedin hover:underline">
              request a new one
            </Link>
            .
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Input
              label="New password"
              type="password"
              name="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="new-password"
            />
            <Input
              label="Confirm new password"
              type="password"
              name="confirmPassword"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="new-password"
            />
            <Button type="submit" fullWidth loading={loading}>
              {loading ? 'Resetting...' : 'Reset password'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
