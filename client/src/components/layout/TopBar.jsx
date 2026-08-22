import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Bell, ChevronDown, LogOut, User as UserIcon, Settings as SettingsIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../ui/Avatar';

export default function TopBar({ title }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleSearch(e) {
    e.preventDefault();
    navigate(query.trim() ? `/my-posts?q=${encodeURIComponent(query.trim())}` : '/my-posts');
  }

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    navigate('/login');
  }

  return (
    <header className="sticky top-0 z-20 flex items-center border-b border-slate-200 dark:border-neutral-800 bg-white/95 dark:bg-black/90 px-4 py-3.5 backdrop-blur sm:px-6 lg:px-8">
  <div className="flex shrink-0 items-center">
    {title && (
      <h1 className="hidden text-base font-semibold text-slate-900 dark:text-neutral-100 lg:block">
        {title}
      </h1>
    )}
  </div>
      <div className="mx-6 flex-1">
    <form onSubmit={handleSearch} className="relative max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-neutral-600" />

      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search posts, hashtags..."
        aria-label="Search posts"
        className="w-full rounded-full border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-600 focus:border-linkedin focus:dark:border-neutral-700 focus:bg-white focus:dark:bg-neutral-950 focus:outline-none focus:ring-1 focus:ring-linkedin focus:dark:ring-neutral-600"
      />
    </form>
  </div>
  <div className="ml-auto flex shrink-0 items-center gap-3">

      <button
      type="button"
      aria-label="Notifications"
      className="hidden rounded-full p-2 text-slate-400 dark:text-neutral-600 hover:bg-slate-100 hover:dark:bg-neutral-800 hover:text-slate-600 hover:dark:text-neutral-400 sm:flex"
    >
      <Bell className="h-5 w-5" />
    </button>

      <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        className="flex items-center gap-2 rounded-full p-1 hover:bg-slate-100 hover:dark:bg-neutral-800"
      >
        <Avatar src={user?.linkedin_picture} name={user?.name} size="sm" />
        <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 dark:text-neutral-600 sm:block" />
      </button>

        {menuOpen && (
          <div
            role="menu"
            className="absolute right-0 top-full mt-2 w-52 animate-scale-in rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-1.5 shadow-soft-lg"
          >
            <div className="px-3 py-2">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-neutral-100">{user?.name}</p>
              <p className="truncate text-xs text-slate-500 dark:text-neutral-500">{user?.email}</p>
            </div>
            <div className="my-1 h-px bg-slate-100 dark:bg-neutral-800" />
            <button
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                navigate('/profile');
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-600 dark:text-neutral-400 hover:bg-slate-50 hover:dark:bg-neutral-900"
            >
              <UserIcon className="h-4 w-4" /> Profile
            </button>
            <button
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                navigate('/settings');
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-600 dark:text-neutral-400 hover:bg-slate-50 hover:dark:bg-neutral-900"
            >
              <SettingsIcon className="h-4 w-4" /> Settings
            </button>
            <div className="my-1 h-px bg-slate-100 dark:bg-neutral-800" />
            <button
              role="menuitem"
              onClick={handleLogout}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 dark:text-red-400 hover:bg-red-50 hover:dark:bg-red-950/40"
            >
              <LogOut className="h-4 w-4" /> Log out
            </button>
          </div>
        )}
      </div>
      </div>
    </header>
  );
}
