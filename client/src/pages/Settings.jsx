import { Sparkles, Clock3, Gauge, Bell, Palette } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppShell from '../components/layout/AppShell';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import SectionHeader from '../components/ui/SectionHeader';
import ComingSoon from '../components/ui/ComingSoon';
import Banner from '../components/ui/Banner';
import { useAuth } from '../context/AuthContext';
import { useLinkedInConnection } from '../hooks/useLinkedInConnection';

export default function Settings() {
  const { user, logout } = useAuth();
  const { disconnecting, message, disconnect } = useLinkedInConnection();

  return (
    <AppShell title="Settings">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Settings</h1>
      <p className="mt-1 text-sm text-slate-500">Manage your account, connections, and future preferences.</p>

      <Banner message={message} className="mt-6" />

      <div className="mt-6 space-y-8">
        {/* Account */}
        <section>
          <SectionHeader title="Account" description="Your LinkedPilot login details." />
          <Card className="mt-4">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-400">Name</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{user?.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Email</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{user?.email}</dd>
              </div>
            </dl>
          </Card>
        </section>

        {/* LinkedIn */}
        <section>
          <SectionHeader title="LinkedIn" description="Your connected publishing destination." />
          <Card className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-600">
                Status:{' '}
                <span className="font-medium text-slate-900">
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
              <p className="mt-4 text-sm text-slate-500">
                Connect your LinkedIn account from the{' '}
                <Link to="/dashboard" className="font-medium text-linkedin hover:underline">
                  Dashboard
                </Link>{' '}
                to start publishing.
              </p>
            )}
          </Card>
        </section>

        {/* Future configuration */}
        <section>
          <SectionHeader title="AI & scheduling preferences" description="Coming soon to every workspace." />
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ComingSoon icon={Sparkles} title="AI prompt" description="Set a default style and tone for AI-generated posts." />
            <ComingSoon icon={Clock3} title="Business hours" description="Only publish during hours you choose." />
            <ComingSoon icon={Gauge} title="Posting frequency" description="Cap how many posts go out per day or week." />
            <ComingSoon icon={Bell} title="Notifications" description="Get notified about publishes, failures, and retries." />
          </div>
        </section>

        <section>
          <SectionHeader title="Appearance" description="Personalize how LinkedPilot looks." />
          <div className="mt-4">
            <ComingSoon icon={Palette} title="Appearance" description="Theme and layout options are on the roadmap." />
          </div>
        </section>

        {/* Session */}
        <section>
          <SectionHeader title="Session" />
          <Card className="mt-4">
            <p className="text-sm text-slate-600">Sign out of your account on this device.</p>
            <Button variant="secondary" className="mt-4" onClick={logout}>
              Log out
            </Button>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
