import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      return data.user;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await fetchMe();
      setLoading(false);
    })();
  }, [fetchMe]);

  // The server sets an HttpOnly cookie on register/login/logout — the
  // frontend never reads, stores, or sends the JWT itself. `withCredentials`
  // on the shared axios instance (api/axios.js) is what makes the browser
  // attach/receive that cookie automatically on every request.
  async function register(name, email, password) {
    const { data } = await api.post('/auth/register', { name, email, password });
    setUser(data.user);
    return data;
  }

  async function login(email, password) {
    const { data } = await api.post('/auth/login', { email, password });
    setUser(data.user);
    return data;
  }

  async function logout() {
    try {
      await api.post('/auth/logout'); // clears the HttpOnly cookie server-side
    } finally {
      setUser(null);
    }
  }

  async function resendVerification() {
    const { data } = await api.post('/auth/resend-verification');
    return data;
  }

  async function changePassword(currentPassword, newPassword) {
    const { data } = await api.patch('/auth/change-password', { currentPassword, newPassword });
    return data;
  }

  const value = {
    user,
    setUser,
    loading,
    register,
    login,
    logout,
    refreshUser: fetchMe,
    resendVerification,
    changePassword,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
