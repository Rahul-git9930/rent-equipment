import { createContext, useContext, useEffect, useState } from 'react';
import api from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('agrisetu_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api.get('/auth/me')
      .then(({ data }) => {
        setUser(data.user);
        setAuthError('');
      })
      .catch((error) => {
        if ([401, 403].includes(error.response?.status)) {
          localStorage.removeItem('agrisetu_token');
          return;
        }
        setAuthError('Could not restore your session. Check your connection and reload to try again.');
      })
      .finally(() => setLoading(false));
  }, []);

  function establishSession(data) {
    localStorage.setItem('agrisetu_token', data.token);
    setUser(data.user);
    setAuthError('');
  }

  function logout() {
    localStorage.removeItem('agrisetu_token');
    setUser(null);
    setAuthError('');
  }

  return <AuthContext.Provider value={{ user, loading, authError, establishSession, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
