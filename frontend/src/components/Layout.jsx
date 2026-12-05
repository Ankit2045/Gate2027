import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Target,
  FileCheck2,
  Search,
  RotateCcw,
  BookOpen,
  CalendarDays,
  BarChart3,
  User,
  Settings,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  GraduationCap,
  Users,
  BookMarked,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const BASE_NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/practice', label: 'Practice', icon: Target },
  { to: '/cuet', label: 'CUET Practice', icon: BookMarked, onlyPaper: 'XH-C2' },
  { to: '/tests', label: 'Tests', icon: FileCheck2 },
  { to: '/explorer', label: 'PYQ Explorer', icon: Search },
  { to: '/revision', label: 'Revision', icon: RotateCcw },
  { to: '/syllabus', label: 'Syllabus', icon: BookOpen },
  { to: '/study-log', label: 'Study Log', icon: CalendarDays },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/friends', label: 'Friend Progress', icon: Users },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const navItems = BASE_NAV_ITEMS.filter((item) => !item.onlyPaper || item.onlyPaper === user?.paper_code);

  function handleLogout() {
    logout();
    navigate('/auth');
  }

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div>
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              {user?.paper_code === 'XH-C2' ? 'GATE XH-C2 2027' : 'GATE CS 2027'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {user?.paper_code === 'XH-C2' ? 'English • PYQ & Prep' : 'CS & IT • PYQ & Prep'}
            </div>
          </div>
        </div>

        <nav className="mt-3 px-3 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/70">
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate text-slate-900 dark:text-white">
              {user?.full_name || user?.username || 'Ankit'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">@{user?.username}</div>
          </div>
          <button
            onClick={toggleTheme}
            title="Toggle Dark / Light Mode"
            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-[80vw] h-full z-10">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30">
          <button onClick={() => setMobileOpen(true)} className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700">
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <span className="text-sm font-bold">GATE CS 2027</span>
          <button onClick={toggleTheme} className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700">
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        <main className="flex-1 p-4 md:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
