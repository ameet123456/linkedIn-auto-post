export default function LinkedInCard({ user, connecting, disconnecting, onConnect, onDisconnect }) {
  const connected = user?.linkedin_connected;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          {connected && user.linkedin_picture ? (
            <img
              src={user.linkedin_picture}
              alt={user.linkedin_name}
              className="h-14 w-14 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-linkedin/10 text-linkedin">
              <LinkedInLogo className="h-7 w-7" />
            </div>
          )}
          <div>
            <p className="text-sm font-medium text-slate-500">LinkedIn Account</p>
            <p className="text-lg font-semibold text-slate-900">
              {connected ? user.linkedin_name : 'Not connected'}
            </p>
          </div>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            connected ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
          }`}
        >
          {connected ? 'Connected' : 'Not Connected'}
        </span>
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
          <button
            onClick={onDisconnect}
            disabled={disconnecting}
            className="rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-100 disabled:opacity-60"
          >
            {disconnecting ? 'Disconnecting...' : 'Disconnect LinkedIn'}
          </button>
        ) : (
          <button
            onClick={onConnect}
            disabled={connecting}
            className="flex items-center gap-2 rounded-md bg-linkedin px-4 py-2 text-sm font-medium text-white hover:bg-linkedin-dark disabled:opacity-60"
          >
            <LinkedInLogo className="h-4 w-4" />
            {connecting ? 'Redirecting...' : 'Connect LinkedIn'}
          </button>
        )}
      </div>
    </div>
  );
}

function LinkedInLogo({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.38-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.07 2.07 0 1 1 0-4.14 2.07 2.07 0 0 1 0 4.14zM7.12 20.45H3.56V9h3.56v11.45z" />
    </svg>
  );
}
