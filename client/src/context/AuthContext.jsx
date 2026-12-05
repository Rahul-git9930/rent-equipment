import { createContext, useContext, useEffect, useState } from 'react';
import api from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('agrisetu_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api.get('/auth/me')
      .then(({ data }) => setUser(data.user))
      .catch(() => localStorage.removeItem('agrisetu_token'))
      .finally(() => setLoading(false));
  }, []);

  function establishSession(data) {
    localStorage.setItem('agrisetu_token', data.token);
    setUser(data.user);
  }

  function logout() {
    localStorage.removeItem('agrisetu_token');
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, loading, establishSession, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
