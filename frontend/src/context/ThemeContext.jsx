import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getAuthToken } from '../utils/api';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => localStorage.getItem('gate_cs_theme') || 'dark');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      document.body.className = 'bg-slate-950 text-slate-100 antialiased';
    } else {
      root.classList.remove('dark');
      document.body.className = 'bg-slate-50 text-slate-900 antialiased';
    }
    localStorage.setItem('gate_cs_theme', theme);
  }, [theme]);

  async function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (getAuthToken()) {
      try {
        await apiFetch('/profile/settings', {
          method: 'PUT',
          body: JSON.stringify({ theme: next }),
        });
      } catch {
        // Ignore if not logged in yet
      }
    }
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
