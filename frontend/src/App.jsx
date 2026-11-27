import React, { Suspense, lazy, useCallback, useState } from 'react';
import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import {
  Brain,
  CloudOff,
  Gamepad2,
  LayoutDashboard,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  Unlock,
  Wifi,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import SplashLoader from './components/SplashLoader';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const SetupWizard = lazy(() => import('./pages/SetupWizard'));
const PatientPlayHub = lazy(() => import('./pages/PatientPlayHub'));
const CaregiverDashboard = lazy(() => import('./pages/CaregiverDashboard'));

function TopBar() {
  const {
    user,
    setupCompleted,
    isOnline,
    pendingSyncCount,
    patientLocked,
    lockPatientMode,
    unlockCaregiverMode,
    syncOfflineQueue,
    logout,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const handleSync = useCallback(() => {
    syncOfflineQueue();
  }, [syncOfflineQueue]);

  const handleUnlockSubmit = useCallback(
    (e) => {
      e.preventDefault();
      if (unlockCaregiverMode(pinInput)) {
        setShowUnlockModal(false);
        setPinInput('');
        setPinError('');
      } else {
        setPinError('Incorrect Caregiver PIN');
      }
    },
    [pinInput, unlockCaregiverMode]
  );

  if (!user || !setupCompleted) return null;

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <img src="/logo.jpg" alt="AitaCare NER" style={{ width: 32, height: 32, borderRadius: 8, objectFit: 'cover' }} />
          <span>AitaCare NER</span>
        </div>

        <nav className="nav-links">
          <NavLink to="/" end className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`}>
            <Gamepad2 size={16} /> Patient Mode
          </NavLink>

          {!patientLocked && (
            <>
              <NavLink to="/dashboard" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`}>
                <LayoutDashboard size={16} /> Caregiver AI
              </NavLink>
              <NavLink to="/setup" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`}>
                <Settings size={16} /> Setup Mode
              </NavLink>
              {setupCompleted && (
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: '7px 12px', fontSize: '0.85rem' }}
                  onClick={lockPatientMode}
                >
                  <Lock size={14} /> Hand to Patient
                </button>
              )}
            </>
          )}

          {patientLocked && (
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '7px 12px', fontSize: '0.82rem' }}
              onClick={() => setShowUnlockModal(true)}
            >
              <Unlock size={14} /> Caregiver Unlock
            </button>
          )}

          <span className={`badge ${isOnline ? 'badge-online' : 'badge-offline'}`}>
            {isOnline ? <Wifi size={13} /> : <CloudOff size={13} />}
            {isOnline ? 'Online' : 'Offline Mode'}
          </span>

          {pendingSyncCount > 0 && isOnline && (
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '6px 10px', fontSize: '0.82rem' }}
              onClick={handleSync}
            >
              <RefreshCw size={14} /> Sync {pendingSyncCount}
            </button>
          )}

          <button type="button" className="nav-btn" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            {theme === 'light' ? 'Dark' : 'Light'}
          </button>

          {!patientLocked && (
            <button type="button" className="nav-btn" onClick={logout}>
              <LogOut size={16} /> Logout
            </button>
          )}
        </nav>
      </header>

      {showUnlockModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 50,
            padding: 16,
          }}
        >
          <form onSubmit={handleUnlockSubmit} className="card" style={{ maxWidth: 360, width: '100%' }}>
            <h3 style={{ marginTop: 0 }}>Caregiver / Family Unlock</h3>
            <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginTop: 0 }}>
              Enter your Caregiver PIN (default: 1234) to access Dashboard &amp; Setup Mode.
            </p>
            {pinError && (
              <div style={{ background: '#fef3c7', color: '#92400e', padding: 8, borderRadius: 8, marginBottom: 10 }}>
                {pinError}
              </div>
            )}
            <input
              className="input"
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter PIN"
              autoFocus
              style={{ marginBottom: 12 }}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                Unlock
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setShowUnlockModal(false);
                  setPinError('');
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

function ProtectedRoute({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/auth" replace />;
  return children;
}

function CaregiverOnlyRoute({ children }) {
  const { user, patientLocked } = useAuth();
  if (!user) return <Navigate to="/auth" replace />;
  if (patientLocked) return <Navigate to="/" replace />;
  return children;
}

function HomeRouter() {
  const { user, setupCompleted, loadingSetup, patientLocked } = useAuth();
  if (!user) return <LandingPage />;
  if (loadingSetup) {
    return (
      <div className="container">
        <div className="card">Loading patient profile...</div>
      </div>
    );
  }
  if (patientLocked) return <PatientPlayHub />;
  return setupCompleted ? <PatientPlayHub /> : <SetupWizard />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="app-shell">
            <TopBar />
            <Suspense fallback={<SplashLoader />}>
              <Routes>
                <Route path="/home" element={<LandingPage />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/" element={<HomeRouter />} />
                <Route
                  path="/setup"
                  element={
                    <CaregiverOnlyRoute>
                      <SetupWizard />
                    </CaregiverOnlyRoute>
                  }
                />
                <Route
                  path="/dashboard"
                  element={
                    <CaregiverOnlyRoute>
                      <CaregiverDashboard />
                    </CaregiverOnlyRoute>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </div>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
