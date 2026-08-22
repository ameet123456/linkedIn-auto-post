import Sidebar from './Sidebar';
import TopBar from './TopBar';
import MobileBottomNav from './MobileBottomNav';
import { useTheme } from '../../context/ThemeContext';

export default function AppShell({ title, children }) {
  const { theme } = useTheme();

  return (
    <div className={theme === 'dark' ? 'dark' : ''}>
      <div className="min-h-screen bg-surface dark:bg-black">
        <Sidebar />
        <div className="lg:pl-60">
          <TopBar title={title} />
          <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-10">{children}</main>
        </div>
        <MobileBottomNav />
      </div>
    </div>
  );
}
