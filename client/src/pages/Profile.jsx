import { Link } from 'react-router-dom';
import LinkedInIcon from '../components/ui/LinkedInIcon';
import AppShell from '../components/layout/AppShell';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Avatar from '../components/ui/Avatar';
import { useAuth } from '../context/AuthContext';

export default function Profile() {
  const { user } = useAuth();
  const connected = user?.linkedin_connected;

  return (
    <AppShell title="Profile">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-neutral-100">Profile</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-neutral-500">Your application profile and connected LinkedIn profile.</p>

      <div className="mt-6 space-y-6">
        <section>
          <Card>
            <h2 className="text-sm font-medium text-slate-500 dark:text-neutral-500">Application Account</h2>
            <div className="mt-4 flex min-w-0 items-center gap-4">
              <Avatar name={user?.name} size="xl" />
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold text-slate-900 dark:text-neutral-100">{user?.name}</p>
                <p className="text-sm text-slate-500 dark:text-neutral-500">{user?.email}</p>
                <p className="mt-1 text-xs text-slate-400 dark:text-neutral-600">
                  Member since {user?.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}
                </p>
              </div>
            </div>
          </Card>
        </section>

        <section>
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-slate-500 dark:text-neutral-500">LinkedIn Profile</h2>
              <Badge tone={connected ? 'emerald' : 'slate'}>{connected ? 'Connected' : 'Not Connected'}</Badge>
            </div>

            {connected ? (
              <div className="mt-4 flex min-w-0 items-center gap-4">
                <Avatar src={user.linkedin_picture} name={user.linkedin_name} size="xl" />
                <div className="min-w-0">
                  <p className="truncate text-lg font-semibold text-slate-900 dark:text-neutral-100">{user.linkedin_name}</p>
                  {user.linkedin_email && <p className="text-sm text-slate-500 dark:text-neutral-500">{user.linkedin_email}</p>}
                  <p className="mt-1 text-xs text-slate-400 dark:text-neutral-600">LinkedIn ID: {user.linkedin_id}</p>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-center gap-2 text-sm text-slate-500 dark:text-neutral-500">
                  <LinkedInIcon className="h-4 w-4 text-slate-400 dark:text-neutral-600" />
                  You haven't connected your LinkedIn account yet.
                </p>
                <Link
                  to="/dashboard"
                  className="rounded-lg bg-linkedin dark:bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-linkedin-dark hover:dark:bg-blue-500"
                >
                  Connect on Dashboard
                </Link>
              </div>
            )}
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
