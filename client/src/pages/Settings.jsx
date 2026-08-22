import { Sparkles, Clock3, Gauge, Sun, Moon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../components/layout/AppShell';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import SectionHeader from '../components/ui/SectionHeader';
import ComingSoon from '../components/ui/ComingSoon';
import Banner from '../components/ui/Banner';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLinkedInConnection } from '../hooks/useLinkedInConnection';
import { usePushNotifications } from '../hooks/usePushNotifications';

export default function Settings() {
  const { user, logout } = useAuth();
  const { disconnecting, message, disconnect } = useLinkedInConnection();

  return (
    <AppShell title="Settings">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-neutral-100">Settings</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-neutral-500">Manage your account, connections, and future preferences.</p>

      <Banner message={message} className="mt-6" />

      <div className="mt-6 space-y-8">
        {/* Account */}
        <section>
          <SectionHeader title="Account" description="Your LINKED login details." />
          <Card className="mt-4">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-400 dark:text-neutral-600">Name</dt>
                <dd className="mt-0.5 font-medium text-slate-800 dark:text-neutral-200">{user?.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400 dark:text-neutral-600">Email</dt>
                <dd className="mt-0.5 font-medium text-slate-800 dark:text-neutral-200">{user?.email}</dd>
              </div>
            </dl>
          </Card>
        </section>

        {/* Security */}
        <section>
          <SectionHeader title="Security" description="Update the password used to log in." />
          <Card className="mt-4">
            <ChangePasswordForm />
          </Card>
        </section>

        {/* LinkedIn */}
        <section>
          <SectionHeader title="LinkedIn" description="Your connected publishing destination." />
          <Card className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-600 dark:text-neutral-400">
                Status:{' '}
                <span className="font-medium text-slate-900 dark:text-neutral-100">
                  {user?.linkedin_connected ? 'Connected' : 'Not connected'}
                </span>
              </p>
              <Badge tone={user?.linkedin_connected ? 'emerald' : 'slate'}>
                {user?.linkedin_connected ? 'Connected' : 'Not Connected'}
              </Badge>
            </div>
            {user?.linkedin_connected ? (
              <Button variant="danger-ghost" className="mt-4" onClick={disconnect} loading={disconnecting}>
                Disconnect LinkedIn
              </Button>
            ) : (
              <p className="mt-4 text-sm text-slate-500 dark:text-neutral-500">
                Connect your LinkedIn account from the{' '}
                <Link to="/dashboard" className="font-medium text-linkedin dark:text-neutral-300 hover:underline">
                  Dashboard
                </Link>{' '}
                to start publishing.
              </p>
            )}
          </Card>
        </section>

        {/* Notifications */}
        <section>
          <SectionHeader title="Notifications" description="Get a push notification for publishes, failures, and schedules." />
          <Card className="mt-4">
            <NotificationsToggle />
          </Card>
        </section>

        {/* Future configuration */}
        <section>
          <SectionHeader title="AI & scheduling preferences" description="Coming soon to every workspace." />
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <AiAutomationToggle />
            <ComingSoon icon={Clock3} title="Business hours" description="Only publish during hours you choose." />
            <ComingSoon icon={Gauge} title="Posting frequency" description="Cap how many posts go out per day or week." />
          </div>
        </section>

        <section>
          <SectionHeader title="Appearance" description="Personalize how LINKED looks on this device." />
          <div className="mt-4">
            <AppearanceToggle />
          </div>
        </section>

        {/* Session */}
        <section>
          <SectionHeader title="Session" />
          <Card className="mt-4">
            <p className="text-sm text-slate-600 dark:text-neutral-400">Sign out of your account on this device.</p>
            <Button variant="secondary" className="mt-4" onClick={logout}>
              Log out
            </Button>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}

function ChangePasswordForm() {
  const { changePassword } = useAuth();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage(null);

    if (form.newPassword !== form.confirmPassword) {
      setMessage({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    if (form.newPassword.length < 6) {
      setMessage({ type: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }

    setBusy(true);
    try {
      const data = await changePassword(form.currentPassword, form.newPassword);
      setMessage({ type: 'success', text: data.message });
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Could not change your password.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Banner message={message} />
      <Input
        label="Current password"
        type="password"
        name="currentPassword"
        required
        value={form.currentPassword}
        onChange={handleChange}
        autoComplete="current-password"
      />
      <Input
        label="New password"
        type="password"
        name="newPassword"
        required
        value={form.newPassword}
        onChange={handleChange}
        autoComplete="new-password"
      />
      <Input
        label="Confirm new password"
        type="password"
        name="confirmPassword"
        required
        value={form.confirmPassword}
        onChange={handleChange}
        autoComplete="new-password"
      />
      <Button type="submit" loading={busy}>
        Change password
      </Button>
    </form>
  );
}

function AiAutomationToggle() {
  const { user, refreshUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const enabled = !!user?.ai_automation_enabled;

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      await api.post('/user/ai-automation', { enabled: !enabled });
      await refreshUser();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update this setting.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-neutral-800 text-slate-400 dark:text-neutral-600">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </span>
        <Badge tone={enabled ? 'emerald' : 'slate'}>{enabled ? 'On' : 'Off'}</Badge>
      </div>
      <p className="mt-4 text-sm font-semibold text-slate-800 dark:text-neutral-200">AI automation</p>
      <p className="mt-1 text-sm text-slate-500 dark:text-neutral-500">Let AI generate and schedule LinkedIn posts for you automatically.</p>
      <Button variant={enabled ? 'danger-ghost' : 'primary'} size="sm" className="mt-4" onClick={toggle} loading={busy}>
        {enabled ? 'Turn off' : 'Turn on'}
      </Button>
      {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </Card>
  );
}

function AppearanceToggle() {
  const { theme, setTheme } = useTheme();

  const OPTIONS = [
    { key: 'light', label: 'Light', icon: Sun, description: 'Default, bright interface.' },
    { key: 'dark', label: 'Dark', icon: Moon, description: 'True black, easy on the eyes.' },
  ];

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-neutral-800 text-slate-400 dark:text-neutral-600">
          {theme === 'dark' ? <Moon className="h-5 w-5" aria-hidden="true" /> : <Sun className="h-5 w-5" aria-hidden="true" />}
        </span>
      </div>
      <p className="mt-4 text-sm font-semibold text-slate-800 dark:text-neutral-200">Theme</p>
      <p className="mt-1 text-sm text-slate-500 dark:text-neutral-500">
        Only affects the app itself — the public homepage always stays light.
      </p>

      <div role="radiogroup" aria-label="Theme" className="mt-4 grid grid-cols-2 gap-3">
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const selected = theme === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTheme(opt.key)}
              className={`flex flex-col items-start gap-2 rounded-xl border px-4 py-3 text-left transition-colors duration-200 ${
                selected
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-black'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="text-sm font-medium">{opt.label}</span>
              <span
                className={`text-xs ${
                  selected ? 'text-white/70 dark:text-black/60' : 'text-slate-400 dark:text-neutral-600'
                }`}
              >
                {opt.description}
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

function NotificationsToggle() {
  const { supported, enabled, loading, busy, message, enable, disable } = usePushNotifications();

  if (!supported) {
    return <p className="text-sm text-slate-500 dark:text-neutral-500">Push notifications aren't supported on this browser.</p>;
  }
  if (loading) {
    return <p className="text-sm text-slate-400 dark:text-neutral-600">Checking notification status...</p>;
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600 dark:text-neutral-400">
          Status: <span className="font-medium text-slate-900 dark:text-neutral-100">{enabled ? 'On' : 'Off'}</span>
        </p>
        <Badge tone={enabled ? 'emerald' : 'slate'}>{enabled ? 'Enabled' : 'Disabled'}</Badge>
      </div>
      <Button
        variant={enabled ? 'danger-ghost' : 'primary'}
        className="mt-4"
        onClick={enabled ? disable : enable}
        loading={busy}
      >
        {enabled ? 'Turn off notifications' : 'Enable notifications'}
      </Button>
      {message && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{message.text}</p>}
    </div>
  );
}
