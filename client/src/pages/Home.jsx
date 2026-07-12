import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-white to-slate-50">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-6">
        <span className="text-lg font-semibold text-slate-900">
          Linked<span className="text-linkedin">Connect</span>
        </span>
        <div className="flex gap-3">
          {user ? (
            <Link
              to="/dashboard"
              className="rounded-md bg-linkedin px-4 py-2 text-sm font-medium text-white hover:bg-linkedin-dark"
            >
              Go to Dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-md px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-md bg-linkedin px-4 py-2 text-sm font-medium text-white hover:bg-linkedin-dark"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="mx-auto flex max-w-3xl flex-1 flex-col items-center justify-center px-6 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Connect your LinkedIn account securely
        </h1>
        <p className="mt-4 max-w-xl text-lg text-slate-600">
          Create an account, link your LinkedIn profile with OAuth 2.0, and
          view your connected profile — all in one simple dashboard.
        </p>
        <div className="mt-8 flex gap-4">
          {!user && (
            <Link
              to="/register"
              className="rounded-md bg-linkedin px-6 py-3 text-sm font-semibold text-white hover:bg-linkedin-dark"
            >
              Get started
            </Link>
          )}
          <Link
            to={user ? '/dashboard' : '/login'}
            className="rounded-md border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            {user ? 'Dashboard' : 'I already have an account'}
          </Link>
        </div>
      </main>

      <footer className="py-6 text-center text-xs text-slate-400">
        Phase 1 — Account &amp; LinkedIn Connection
      </footer>
    </div>
  );
}
