import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';

export default function Profile() {
  const { user } = useAuth();
  const connected = user?.linkedin_connected;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-2xl font-semibold text-slate-900">Profile</h1>
        <p className="mt-1 text-sm text-slate-500">
          Your application profile and connected LinkedIn profile.
        </p>

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-medium text-slate-500">Application Account</h2>
          <div className="mt-4 flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-linkedin/10 text-xl font-semibold text-linkedin">
              {user?.name?.[0]?.toUpperCase()}
            </div>
            <div>
              <p className="text-lg font-semibold text-slate-900">{user?.name}</p>
              <p className="text-sm text-slate-500">{user?.email}</p>
              <p className="mt-1 text-xs text-slate-400">
                Member since {user?.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}
              </p>
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-slate-500">LinkedIn Profile</h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                connected ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
              }`}
            >
              {connected ? 'Connected' : 'Not Connected'}
            </span>
          </div>

          {connected ? (
            <div className="mt-4 flex items-center gap-4">
              {user.linkedin_picture ? (
                <img
                  src={user.linkedin_picture}
                  alt={user.linkedin_name}
                  className="h-16 w-16 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-xl font-semibold text-slate-500">
                  {user.linkedin_name?.[0]?.toUpperCase()}
                </div>
              )}
              <div>
                <p className="text-lg font-semibold text-slate-900">{user.linkedin_name}</p>
                {user.linkedin_email && (
                  <p className="text-sm text-slate-500">{user.linkedin_email}</p>
                )}
                <p className="mt-1 text-xs text-slate-400">LinkedIn ID: {user.linkedin_id}</p>
              </div>
            </div>
          ) : (
            <div className="mt-4 text-sm text-slate-500">
              You haven't connected your LinkedIn account yet. Go to the{' '}
              <a href="/dashboard" className="font-medium text-linkedin hover:underline">
                Dashboard
              </a>{' '}
              to connect it.
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
