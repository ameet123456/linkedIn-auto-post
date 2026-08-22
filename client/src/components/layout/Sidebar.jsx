import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, PenSquare, FileText, BarChart3, Workflow, Settings, HelpCircle } from 'lucide-react';

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/compose', label: 'Compose', icon: PenSquare },
  { to: '/my-posts', label: 'My Posts', icon: FileText },
  { to: '/ai-auto-post', label: 'AI Auto Post', icon: Workflow },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar() {
  const location = useLocation();

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 shrink-0 flex-col border-r border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 lg:flex">
      <Link to="/dashboard" className="flex items-center px-6 py-6">
        <img src="/brand/linked-logo-mark.png" alt="LINKED" className="h-6 w-auto" />
      </Link>

      <nav className="flex-1 space-y-1 px-3" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const isActive = location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-200 ${
                isActive
                  ? 'bg-linkedin-light dark:bg-neutral-800 text-linkedin dark:text-neutral-300'
                  : 'text-slate-600 dark:text-neutral-400 hover:bg-slate-50 hover:dark:bg-neutral-900 hover:text-slate-900 hover:dark:text-neutral-100'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="px-3 pb-6">
        <a
          href="mailto:support@linked.app"
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-500 dark:text-neutral-500 hover:bg-slate-50 hover:dark:bg-neutral-900 hover:text-slate-900 hover:dark:text-neutral-100"
        >
          <HelpCircle className="h-5 w-5" aria-hidden="true" />
          Help
        </a>
      </div>
    </aside>
  );
}
