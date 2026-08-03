import { Link } from 'react-router-dom';
import {
  Sparkles,
  CalendarClock,
  Send,
  Repeat,
  BarChart3,
  ArrowRight,
  Check,
} from 'lucide-react';
import LinkedInIcon from '../components/ui/LinkedInIcon';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    icon: Sparkles,
    title: 'AI Generation',
    description: 'Turn a rough idea into a publish-ready LinkedIn post in your own voice.',
  },
  {
    icon: CalendarClock,
    title: 'Scheduling',
    description: 'Queue posts for the exact time your audience is most active.',
  },
  {
    icon: Send,
    title: 'Publishing',
    description: 'Posts go out straight to LinkedIn — no copy-pasting, no missed windows.',
  },
  {
    icon: Repeat,
    title: 'Automation',
    description: 'Failed posts retry automatically and your queue recovers itself.',
  },
  {
    icon: BarChart3,
    title: 'Analytics',
    description: 'See what is resonating, coming soon to every workspace.',
  },
];

const STEPS = [
  { title: 'Generate', description: 'Start from a prompt and let AI draft your post.' },
  { title: 'Schedule', description: 'Pick a time, or let business-hour scheduling choose one.' },
  { title: 'Publish', description: 'LinkedPilot posts it to your connected LinkedIn account.' },
  { title: 'Analyze', description: 'Track performance as analytics rolls out.' },
];

const FAQS = [
  {
    q: 'Do I need a LinkedIn Developer account?',
    a: 'No. You connect your LinkedIn profile once through a secure OAuth flow and LinkedPilot handles the rest.',
  },
  {
    q: 'What happens if a scheduled post fails to publish?',
    a: "It's marked as failed with the reason shown, and you can retry it in one click from My Posts.",
  },
  {
    q: 'Can I edit a post after scheduling it?',
    a: 'Yes — edit the content, image, or time right up until it publishes, or cancel the schedule to move it back to drafts.',
  },
  {
    q: 'Is my LinkedIn account ever posted to without my review?',
    a: 'Only posts you create, generate, and schedule yourself. You are always in control of what goes out and when.',
  },
];

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-surface text-slate-900">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <span className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-linkedin text-sm font-bold text-white">
            L
          </span>
          <span className="text-base font-semibold text-slate-900">
            Linked<span className="text-linkedin">Pilot</span>
          </span>
        </span>
        <div className="flex items-center gap-2">
          {user ? (
            <Link
              to="/dashboard"
              className="rounded-lg bg-linkedin px-4 py-2 text-sm font-semibold text-white hover:bg-linkedin-dark"
            >
              Go to Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-linkedin px-4 py-2 text-sm font-semibold text-white hover:bg-linkedin-dark"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero */}
      <main>
        <section className="mx-auto flex max-w-4xl flex-col items-center px-6 pb-16 pt-12 text-center sm:pt-20">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-linkedin-light px-3 py-1 text-xs font-semibold text-linkedin">
            <Sparkles className="h-3.5 w-3.5" /> AI-assisted publishing
          </span>
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Write, schedule, and publish LinkedIn posts on autopilot
          </h1>
          <p className="mt-4 max-w-xl text-lg text-slate-600">
            LinkedPilot connects to your LinkedIn account and keeps a steady, on-brand posting
            cadence going — without you living in the compose box.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 rounded-lg bg-linkedin px-6 py-3 text-sm font-semibold text-white hover:bg-linkedin-dark"
            >
              {user ? 'Go to Dashboard' : 'Get started free'} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to={user ? '/compose' : '/login'}
              className="rounded-lg border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              {user ? 'Write a post' : 'I already have an account'}
            </Link>
          </div>

          {/* Screenshot placeholder — a stylised mock of the compose screen */}
          <div className="mt-14 w-full animate-fade-in rounded-2xl border border-slate-200 bg-white p-3 shadow-soft-lg">
            <div className="flex items-center gap-1.5 border-b border-slate-100 px-2 pb-3">
              <span className="h-2.5 w-2.5 rounded-full bg-red-300" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
            </div>
            <div className="grid grid-cols-1 gap-4 p-5 text-left sm:grid-cols-2">
              <div className="space-y-3">
                <div className="h-3 w-24 rounded bg-slate-100" />
                <div className="space-y-2 rounded-xl border border-slate-200 p-4">
                  <div className="h-2.5 w-full rounded bg-slate-100" />
                  <div className="h-2.5 w-5/6 rounded bg-slate-100" />
                  <div className="h-2.5 w-2/3 rounded bg-slate-100" />
                </div>
                <div className="flex gap-2">
                  <span className="rounded-lg bg-linkedin px-4 py-2 text-xs font-semibold text-white">Publish Now</span>
                  <span className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-500">Schedule</span>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2">
                  <span className="h-8 w-8 rounded-full bg-linkedin-light" />
                  <div className="space-y-1.5">
                    <div className="h-2.5 w-24 rounded bg-slate-200" />
                    <div className="h-2 w-16 rounded bg-slate-200" />
                  </div>
                </div>
                <div className="mt-3 space-y-2">
                  <div className="h-2.5 w-full rounded bg-slate-200" />
                  <div className="h-2.5 w-4/5 rounded bg-slate-200" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto max-w-6xl px-6 py-16">
          <div className="mx-auto max-w-xl text-center">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Everything you need to stay consistent
            </h2>
            <p className="mt-3 text-slate-600">
              One connected account, one queue, zero missed posting windows.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft transition-shadow duration-200 hover:shadow-soft-lg"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-linkedin-light text-linkedin">
                  <f.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-slate-900">{f.title}</h3>
                <p className="mt-1.5 text-sm text-slate-500">{f.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="border-y border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-6">
            <div className="mx-auto max-w-xl text-center">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">How it works</h2>
              <p className="mt-3 text-slate-600">From idea to published post in four steps.</p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, i) => (
                <div key={step.title} className="relative rounded-2xl border border-slate-200 p-6">
                  <span className="text-sm font-semibold text-linkedin">0{i + 1}</span>
                  <h3 className="mt-2 text-base font-semibold text-slate-900">{step.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-500">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing preview */}
        <section className="mx-auto max-w-6xl px-6 py-16">
          <div className="mx-auto max-w-xl text-center">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Simple pricing</h2>
            <p className="mt-3 text-slate-600">Plans are being finalized — sign up free to get early access.</p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-3">
            {[
              { name: 'Free', price: '$0', blurb: 'Manual publishing & scheduling' },
              { name: 'Pro', price: '—', blurb: 'AI generation & automation' },
              { name: 'Enterprise', price: '—', blurb: 'Teams & advanced controls' },
            ].map((plan) => (
              <div key={plan.name} className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-soft">
                <p className="text-sm font-semibold text-slate-500">{plan.name}</p>
                <p className="mt-2 text-3xl font-bold text-slate-900">{plan.price}</p>
                <p className="mt-2 text-sm text-slate-500">{plan.blurb}</p>
                <span className="mt-5 inline-block rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-400">
                  Coming Soon
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-2xl px-6">
            <h2 className="text-center text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Frequently asked questions
            </h2>
            <div className="mt-8 divide-y divide-slate-200">
              {FAQS.map((faq) => (
                <details key={faq.q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-slate-800">
                    {faq.q}
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-90" />
                  </summary>
                  <p className="mt-2 text-sm text-slate-500">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-4xl px-6 py-16 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Ready to keep LinkedIn on autopilot?
          </h2>
          <div className="mt-6">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 rounded-lg bg-linkedin px-6 py-3 text-sm font-semibold text-white hover:bg-linkedin-dark"
            >
              {user ? 'Go to Dashboard' : 'Get started free'} <Check className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">Company</p>
              <ul className="mt-3 space-y-2 text-sm text-slate-500">
                <li>About</li>
                <li>Careers</li>
              </ul>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Product</p>
              <ul className="mt-3 space-y-2 text-sm text-slate-500">
                <li>Features</li>
                <li>Pricing</li>
              </ul>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Legal</p>
              <ul className="mt-3 space-y-2 text-sm text-slate-500">
                <li>Privacy</li>
                <li>Terms</li>
              </ul>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Social</p>
              <ul className="mt-3 flex gap-3 text-slate-400">
                <li>
                  <LinkedInIcon className="h-4 w-4" />
                </li>
              </ul>
            </div>
          </div>
          <p className="mt-10 text-xs text-slate-400">© {new Date().getFullYear()} LinkedPilot. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
