import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Sparkles,
  PenLine,
  CalendarClock,
  Send,
  KeyRound,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import api from '../api/axios';
import LinkedInIcon from '../components/ui/LinkedInIcon';
import { useAuth } from '../context/AuthContext';

const DEMO_PROMPT_EXAMPLE = 'How AI is changing software development for students';
const DEMO_MAX_LENGTH = 500;

const HOW_IT_WORKS = [
  { title: 'Create', description: 'Start from a prompt. AI drafts a complete post — hook, body, and CTA.' },
  { title: 'Review', description: 'Edit the content until it sounds exactly like you.' },
  { title: 'Schedule', description: 'Queue it for the time your audience is actually online.' },
  { title: 'Publish', description: 'It goes out to your connected LinkedIn account automatically.' },
];

const TECHNOLOGY = ['React', 'Node.js', 'Express', 'MongoDB', 'Gemini', 'Groq', 'LinkedIn API'];

const GATEWAY_FLOW = [
  { label: 'Request', note: 'From the demo, Compose, or the automated pipeline' },
  { label: 'AI Gateway', note: 'One internal interface — callers never know which provider answered' },
  { label: 'Gemini Key 1 → Key 2', note: 'Tried first; a rate-limited key cools down and yields to the other' },
  { label: 'Groq', note: 'Fallback once both Gemini credentials are unavailable' },
  { label: 'Structured post', note: 'Normalized to one common shape regardless of provider' },
  { label: 'Renderer', note: 'Deterministic formatting into the final LinkedIn text' },
];

const ROADMAP = [
  { title: 'Content intelligence', description: 'Learning from how published posts actually perform on LinkedIn.' },
  { title: 'Multi-user reliability', description: 'Deeper isolation and observability as more accounts come online.' },
  { title: 'More AI providers', description: 'Additional credentials in the gateway for even more resilience.' },
  { title: 'X support', description: 'Publishing to X alongside LinkedIn.' },
  { title: 'Smarter automation', description: 'Tighter, more topical automated generation.' },
];

function Logo({ className = 'h-7' }) {
  return <img src="/brand/linked-logo-mark.png" alt="LINKED" className={`${className} w-auto`} />;
}

function scrollToId(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function DemoSection() {
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function handleGenerate(e) {
    e.preventDefault();
    const trimmed = topic.trim();
    if (!trimmed) {
      setError('Enter a topic to generate an example post.');
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const { data } = await api.post('/demo/generate', { topic: trimmed });
      setResult(data.post);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not generate an example right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="demo" className="mx-auto max-w-3xl px-6 py-20">
      <div className="text-center">
        <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">Try LINKED</h2>
        <p className="mt-3 text-neutral-600">
          Create better LinkedIn posts without starting from a blank page.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="mt-8 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
        <label htmlFor="demo-topic" className="sr-only">
          What do you want to post about?
        </label>
        <textarea
          id="demo-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value.slice(0, DEMO_MAX_LENGTH))}
          placeholder="What do you want to post about?"
          rows={3}
          maxLength={DEMO_MAX_LENGTH}
          className="w-full resize-none rounded-xl border border-neutral-200 px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
        />
        <div className="mt-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setTopic(DEMO_PROMPT_EXAMPLE)}
            className="text-xs font-medium text-neutral-500 underline-offset-2 hover:text-brand hover:underline"
          >
            Try a demo prompt
          </button>
          <span className="text-xs text-neutral-400">{topic.length}/{DEMO_MAX_LENGTH}</span>
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {loading ? 'Generating…' : 'Generate example'}
        </button>
      </form>

      {result && (
        <div className="mt-6 animate-fade-in rounded-2xl border border-neutral-200 bg-white p-6">
          <div className="space-y-3 text-sm leading-relaxed text-neutral-800">
            <p className="font-semibold text-neutral-950">{result.hook}</p>
            {result.body.split('\n').filter(Boolean).map((para, i) => (
              <p key={i} className="text-neutral-700">{para}</p>
            ))}
            <p className="font-medium text-neutral-900">{result.cta}</p>
            {Array.isArray(result.hashtags) && result.hashtags.length > 0 && (
              <p className="text-brand">{result.hashtags.map((h) => `#${h}`).join(' ')}</p>
            )}
          </div>

          <div className="mt-6 flex flex-col items-center gap-3 border-t border-neutral-100 pt-5 text-center">
            <p className="text-sm text-neutral-600">Want to publish your own?</p>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-lg bg-neutral-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
            >
              Create your account <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-white text-neutral-900 antialiased">
      {/* Navigation */}
      <header className="sticky top-0 z-20 border-b border-neutral-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-8 text-sm font-medium text-neutral-600 md:flex">
            <button onClick={() => scrollToId('demo')} className="hover:text-neutral-950">Product</button>
            <button onClick={() => scrollToId('how-it-works')} className="hover:text-neutral-950">How it works</button>
            <button onClick={() => scrollToId('technology')} className="hover:text-neutral-950">Technology</button>
            <button onClick={() => scrollToId('roadmap')} className="hover:text-neutral-950">Roadmap</button>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Link to="/dashboard" className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="hidden rounded-lg px-3.5 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 sm:inline-block">
                  Log in
                </Link>
                <button
                  onClick={() => scrollToId('demo')}
                  className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark"
                >
                  Try LINKED
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto flex max-w-3xl flex-col items-center px-6 pb-12 pt-16 text-center sm:pt-24">
          <h1 className="text-4xl font-bold tracking-tight text-neutral-950 sm:text-5xl">LINKED</h1>
          <p className="mt-3 text-lg text-neutral-600">AI-assisted LinkedIn publishing.</p>
          <p className="mt-1 text-2xl font-medium tracking-tight text-neutral-800 sm:text-3xl">
            Create. Review. Schedule. Publish.
          </p>
          <p className="mt-5 max-w-xl text-neutral-500">
            Draft a post from a prompt, review it in your own voice, and publish straight to your
            connected LinkedIn account — without starting from a blank page every time.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => scrollToId('demo')}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-6 py-3 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Try LINKED <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => scrollToId('how-it-works')}
              className="rounded-lg border border-neutral-300 px-6 py-3 text-sm font-semibold text-neutral-700 hover:bg-neutral-50"
            >
              See how it works
            </button>
          </div>
        </section>

        {/* Try LINKED demo */}
        <DemoSection />

        {/* How it works */}
        <section id="how-it-works" className="border-y border-neutral-200 bg-neutral-50/60 py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="mx-auto max-w-xl text-center">
              <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">How it works</h2>
            </div>
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {HOW_IT_WORKS.map((step, i) => (
                <div key={step.title} className="rounded-2xl border border-neutral-200 bg-white p-6">
                  <span className="text-sm font-semibold text-brand">0{i + 1}</span>
                  <h3 className="mt-2 text-base font-semibold text-neutral-950">{step.title}</h3>
                  <p className="mt-1.5 text-sm text-neutral-500">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Product preview */}
        <section className="mx-auto max-w-6xl px-6 py-20">
          <div className="mx-auto max-w-xl text-center">
            <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">Product preview</h2>
            <p className="mt-3 text-neutral-500">
              A conceptual look at the authenticated workflow — prompt, AI draft, editor, LinkedIn preview,
              then schedule or publish. This is a static showcase, not a live embedded editor.
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-4xl overflow-hidden rounded-2xl border border-neutral-200 bg-white">
            <div className="flex items-center gap-1.5 border-b border-neutral-100 px-4 py-3">
              <span className="h-2.5 w-2.5 rounded-full bg-neutral-200" />
              <span className="h-2.5 w-2.5 rounded-full bg-neutral-200" />
              <span className="h-2.5 w-2.5 rounded-full bg-neutral-200" />
            </div>
            <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-medium text-neutral-400">
                  <PenLine className="h-3.5 w-3.5" /> Editor
                </div>
                <div className="space-y-2 rounded-xl border border-neutral-200 p-4">
                  <div className="h-2.5 w-full rounded bg-neutral-100" />
                  <div className="h-2.5 w-5/6 rounded bg-neutral-100" />
                  <div className="h-2.5 w-2/3 rounded bg-neutral-100" />
                </div>
                <div className="flex gap-2">
                  <span className="rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white">Publish Now</span>
                  <span className="rounded-lg border border-neutral-200 px-4 py-2 text-xs font-semibold text-neutral-500">Schedule</span>
                </div>
              </div>
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-neutral-400">
                  <LinkedInIcon className="h-3.5 w-3.5" /> LinkedIn preview
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <span className="h-8 w-8 rounded-full bg-neutral-200" />
                  <div className="space-y-1.5">
                    <div className="h-2.5 w-24 rounded bg-neutral-200" />
                    <div className="h-2 w-16 rounded bg-neutral-200" />
                  </div>
                </div>
                <div className="mt-3 space-y-2">
                  <div className="h-2.5 w-full rounded bg-neutral-200" />
                  <div className="h-2.5 w-4/5 rounded bg-neutral-200" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Technology */}
        <section id="technology" className="border-y border-neutral-200 bg-neutral-50/60 py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="mx-auto max-w-xl text-center">
              <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">Technology</h2>
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {TECHNOLOGY.map((tech) => (
                <span key={tech} className="rounded-full border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-700">
                  {tech}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* AI reliability */}
        <section className="mx-auto max-w-4xl px-6 py-20">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              <ShieldCheck className="h-3.5 w-3.5" /> AI Gateway
            </span>
            <h2 className="mt-4 text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
              Not tied to one AI credential
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-neutral-500">
              Every AI request — from this demo, the authenticated app, or the automated pipeline — goes
              through one gateway that knows how to fail over between providers.
            </p>
          </div>

          <div className="mt-10 space-y-3">
            {GATEWAY_FLOW.map((step, i) => (
              <div key={step.label} className="flex items-start gap-4 rounded-xl border border-neutral-200 bg-white p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-xs font-semibold text-white">
                  {i + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold text-neutral-900">{step.label}</p>
                  <p className="mt-0.5 text-sm text-neutral-500">{step.note}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-neutral-400">
            <KeyRound className="h-3.5 w-3.5" /> No credentials are ever exposed to the browser or this page.
          </p>
        </section>

        {/* Development story */}
        <section className="border-y border-neutral-200 bg-neutral-50/60 py-20">
          <div className="mx-auto max-w-3xl px-6 text-center">
            <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">Development story</h2>
            <p className="mt-4 text-neutral-600">
              LINKED started as automated publishing, then grew an AI content engine on top of it.
              Controlled, review-before-publish generation came next, followed by a shift toward
              multi-provider AI reliability instead of depending on a single credential.
            </p>
          </div>
        </section>

        {/* What failed */}
        <section className="mx-auto max-w-3xl px-6 py-20">
          <h2 className="text-center text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
            What we learned
          </h2>
          <div className="mt-8 space-y-4">
            <div className="rounded-xl border border-neutral-200 p-5">
              <p className="text-sm font-semibold text-neutral-900">Single-provider AI quota limits</p>
              <p className="mt-1 text-sm text-neutral-500">
                Relying on one Gemini credential meant a single rate limit (HTTP 429) could stall
                generation entirely — this is what motivated the AI Gateway's multi-credential fallback.
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200 p-5">
              <p className="text-sm font-semibold text-neutral-900">AI image generation was unreliable</p>
              <p className="mt-1 text-sm text-neutral-500">
                Early experiments with generated cover images were inconsistent enough that image
                generation was dropped. It is not part of the current product.
              </p>
            </div>
          </div>
        </section>

        {/* Roadmap */}
        <section id="roadmap" className="border-t border-neutral-200 bg-neutral-50/60 py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="mx-auto max-w-xl text-center">
              <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">Roadmap</h2>
              <p className="mt-3 text-neutral-500">Future direction — not yet implemented.</p>
            </div>
            <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {ROADMAP.map((item) => (
                <div key={item.title} className="rounded-2xl border border-dashed border-neutral-300 bg-white p-6">
                  <h3 className="text-sm font-semibold text-neutral-900">{item.title}</h3>
                  <p className="mt-1.5 text-sm text-neutral-500">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-3xl px-6 py-20 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">Try LINKED</h2>
          <p className="mt-3 text-neutral-500">Create your first AI-assisted LinkedIn post.</p>
          <div className="mt-6">
            <button
              onClick={() => scrollToId('demo')}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-6 py-3 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Try LINKED <Send className="h-4 w-4" />
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <div className="flex flex-col items-start justify-between gap-8 sm:flex-row">
            <Logo className="h-6" />
            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
              <div>
                <p className="text-sm font-semibold text-neutral-950">Product</p>
                <ul className="mt-3 space-y-2 text-sm text-neutral-500">
                  <li><button onClick={() => scrollToId('demo')} className="hover:text-neutral-900">Try LINKED</button></li>
                  <li><button onClick={() => scrollToId('how-it-works')} className="hover:text-neutral-900">How it works</button></li>
                </ul>
              </div>
              <div>
                <p className="text-sm font-semibold text-neutral-950">Company</p>
                <ul className="mt-3 space-y-2 text-sm text-neutral-500">
                  <li><button onClick={() => scrollToId('roadmap')} className="hover:text-neutral-900">Roadmap</button></li>
                </ul>
              </div>
              <div>
                <p className="text-sm font-semibold text-neutral-950">Social</p>
                <ul className="mt-3 flex gap-3 text-neutral-400">
                  <li><LinkedInIcon className="h-4 w-4" /></li>
                </ul>
              </div>
            </div>
          </div>
          <p className="mt-10 text-xs text-neutral-400">© {new Date().getFullYear()} LINKED. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
