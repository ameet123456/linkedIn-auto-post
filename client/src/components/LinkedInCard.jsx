import LinkedInIcon from './ui/LinkedInIcon';
import Card from './ui/Card';
import Badge from './ui/Badge';
import Button from './ui/Button';
import Avatar from './ui/Avatar';

export default function LinkedInCard({ user, connecting, disconnecting, onConnect, onDisconnect }) {
  const connected = user?.linkedin_connected;

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-4">
          {connected ? (
            <Avatar src={user.linkedin_picture} name={user.linkedin_name} size="lg" />
          ) : (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-linkedin-light text-linkedin">
              <LinkedInIcon className="h-7 w-7" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-500">LinkedIn Account</p>
            <p className="truncate text-lg font-semibold text-slate-900">
              {connected ? user.linkedin_name : 'Not connected'}
            </p>
          </div>
        </div>

        <Badge tone={connected ? 'emerald' : 'slate'}>{connected ? 'Connected' : 'Not Connected'}</Badge>
      </div>

      {connected && (
        <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
          {user.linkedin_email && (
            <div>
              <dt className="text-slate-400">Email on LinkedIn</dt>
              <dd className="font-medium text-slate-700">{user.linkedin_email}</dd>
            </div>
          )}
          <div>
            <dt className="text-slate-400">LinkedIn Member ID</dt>
            <dd className="font-medium text-slate-700">{user.linkedin_id}</dd>
          </div>
          {user.token_expiry && (
            <div>
              <dt className="text-slate-400">Access token expires</dt>
              <dd className="font-medium text-slate-700">
                {new Date(user.token_expiry).toLocaleString()}
              </dd>
            </div>
          )}
        </dl>
      )}

      <div className="mt-5">
        {connected ? (
          <Button variant="danger-ghost" onClick={onDisconnect} loading={disconnecting}>
            Disconnect LinkedIn
          </Button>
        ) : (
          <Button icon={LinkedInIcon} onClick={onConnect} loading={connecting}>
            {connecting ? 'Redirecting...' : 'Connect LinkedIn'}
          </Button>
        )}
      </div>
    </Card>
  );
}
