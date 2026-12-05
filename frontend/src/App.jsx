import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Layout from './components/Layout';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import PracticePage from './pages/PracticePage';
import TestsPage from './pages/TestsPage';
import TestExamPage from './pages/TestExamPage';
import TestReportPage from './pages/TestReportPage';
import TestComparePage from './pages/TestComparePage';
import ExplorerPage from './pages/ExplorerPage';
import RevisionPage from './pages/RevisionPage';
import SyllabusPage from './pages/SyllabusPage';
import StudyLogPage from './pages/StudyLogPage';
import AnalyticsPage from './pages/AnalyticsPage';
import FriendProgressPage from './pages/FriendProgressPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300 text-sm">
        Initializing GATE CS 2027 Workspace...
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/auth" element={user ? <Navigate to="/" replace /> : <AuthPage />} />
      <Route path="/" element={user ? <Layout /> : <Navigate to="/auth" replace />}>
        <Route index element={<DashboardPage />} />
        <Route path="practice" element={<PracticePage key="gate-practice" />} />
        <Route path="cuet" element={<PracticePage key="cuet-practice" fixedPaperCode="CUET-ENG" />} />
        <Route path="tests" element={<TestsPage />} />
        <Route path="tests/attempt/:attemptId" element={<TestExamPage />} />
        <Route path="tests/report/:attemptId" element={<TestReportPage />} />
        <Route path="tests/:testId/compare" element={<TestComparePage />} />
        <Route path="explorer" element={<ExplorerPage />} />
        <Route path="revision" element={<RevisionPage />} />
        <Route path="syllabus" element={<SyllabusPage />} />
        <Route path="study-log" element={<StudyLogPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="friends" element={<FriendProgressPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
