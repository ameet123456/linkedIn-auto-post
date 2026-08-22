import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, PenSquare, FileText, BarChart3, User } from 'lucide-react';

const MOBILE_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/my-posts', label: 'Posts', icon: FileText },
  { to: '/compose', label: 'Compose', icon: PenSquare, primary: true },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/profile', label: 'Profile', icon: User },
];

export default function MobileBottomNav() {
  const location = useLocation();

  return (
    <nav
      className="pb-safe fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-slate-200 dark:border-neutral-800 bg-white/95 dark:bg-black/90 backdrop-blur lg:hidden"
      aria-label="Bottom navigation"
    >
      {MOBILE_ITEMS.map((item) => {
        const isActive = location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
        const Icon = item.icon;

        if (item.primary) {
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-label={item.label}
              className="-mt-5 flex flex-col items-center justify-center gap-1"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-linkedin dark:bg-blue-600 text-white shadow-soft-lg">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
            </Link>
          );
        }

        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={isActive ? 'page' : undefined}
            className={`flex min-w-[64px] flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium ${
              isActive ? 'text-linkedin dark:text-neutral-300' : 'text-slate-500 dark:text-neutral-500'
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
