import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Banner from '../components/ui/Banner';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage(null);
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setMessage({ type: 'success', text: data.message });
      setSubmitted(true);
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

        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Forgot your password?</h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter your email and we'll send you a link to reset it.
        </p>

        <Banner message={message} className="mt-4" />

        {!submitted && (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Input
              label="Email"
              type="email"
              name="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />
            <Button type="submit" fullWidth loading={loading}>
              {loading ? 'Sending...' : 'Send reset link'}
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-500">
          Remembered it after all?{' '}
          <Link to="/login" className="font-medium text-linkedin hover:underline">
            Back to log in
          </Link>
        </p>
      </div>
    </div>
  );
}
