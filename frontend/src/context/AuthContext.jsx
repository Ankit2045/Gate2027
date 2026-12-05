import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getAuthToken, setAuthToken } from '../utils/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initialized, setInitialized] = useState(true);
  const [loading, setLoading] = useState(true);

  async function checkAuth() {
    setLoading(true);
    try {
      const setup = await apiFetch('/auth/setup-status');
      setInitialized(setup.initialized);

      if (!setup.initialized) {
        setUser(null);
        setLoading(false);
        return;
      }

      const token = getAuthToken();
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }

      const me = await apiFetch('/auth/me');
      setUser(me.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    checkAuth();
    const onExpired = () => setUser(null);
    window.addEventListener('gate-auth-expired', onExpired);
    return () => window.removeEventListener('gate-auth-expired', onExpired);
  }, []);

  async function login(username, password) {
    const res = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setAuthToken(res.token, true);
    await checkAuth();
  }

  async function setupAccount(payload) {
    const res = await apiFetch('/auth/setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token, true);
    setInitialized(true);
    await checkAuth();
  }

  async function registerAccount(payload) {
    const res = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token, true);
    setInitialized(true);
    await checkAuth();
  }

  function logout() {
    setAuthToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, initialized, loading, login, setupAccount, registerAccount, logout, refreshAuth: checkAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
