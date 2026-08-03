import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-surface">
        <span className="flex h-9 w-9 animate-pulse items-center justify-center rounded-lg bg-linkedin text-sm font-bold text-white">
          L
        </span>
        <p className="text-sm text-slate-400">Loading LinkedPilot...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
