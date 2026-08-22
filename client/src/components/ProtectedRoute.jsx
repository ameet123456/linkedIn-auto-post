import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-surface">
        <img src="/brand/linked-logo-mark.png" alt="LINKED" className="h-8 w-auto animate-pulse" />
        <p className="text-sm text-slate-400">Loading LINKED...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
