import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  apiRequest,
  fetchPatientSetup,
  setStoredTokens,
  syncAllPendingSessions,
} from '../services/api';
import { getPendingSessions } from '../utils/offlineStore';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('aitacare_user') || 'null');
    } catch {
      return null;
    }
  });
  const [patient, setPatient] = useState(null);
  const [gamePack, setGamePack] = useState(null);
  const [setupCompleted, setSetupCompleted] = useState(false);
  const [loadingSetup, setLoadingSetup] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [patientLocked, setPatientLocked] = useState(
    () => localStorage.getItem('aitacare_patient_locked') === 'true'
  );

  const lockPatientMode = useCallback(() => {
    localStorage.setItem('aitacare_patient_locked', 'true');
    setPatientLocked(true);
  }, []);

  const unlockCaregiverMode = useCallback(
    (pin) => {
      const expected = patient?.caregiver_pin || '1234';
      if (String(pin).trim() === String(expected).trim()) {
        localStorage.setItem('aitacare_patient_locked', 'false');
        setPatientLocked(false);
        return true;
      }
      return false;
    },
    [patient]
  );

  const refreshPendingCount = useCallback(async () => {
    const list = await getPendingSessions();
    setPendingSyncCount(list.length);
  }, []);

  const refreshPatientData = useCallback(async () => {
    if (!localStorage.getItem('aitacare_tokens')) return;
    setLoadingSetup(true);
    try {
      const res = await fetchPatientSetup();
      setSetupCompleted(Boolean(res.setup_completed));
      setPatient(res.patient || null);
      setGamePack(res.game_pack || null);
    } catch (err) {
      console.warn('Could not load patient setup:', err.message);
    } finally {
      setLoadingSetup(false);
    }
  }, []);

  const syncOfflineQueue = useCallback(async () => {
    const res = await syncAllPendingSessions();
    await refreshPendingCount();
    if (res.synced > 0) {
      await refreshPatientData();
    }
    return res;
  }, [refreshPatientData, refreshPendingCount]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncOfflineQueue();
    };
    const handleOffline = () => setIsOnline(false);
    const handleAuthExpired = () => {
      setUser(null);
      setPatient(null);
      setGamePack(null);
      setSetupCompleted(false);
      setPatientLocked(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('aitacare:auth_expired', handleAuthExpired);
    refreshPendingCount();
    if (user) {
      refreshPatientData();
    }
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('aitacare:auth_expired', handleAuthExpired);
    };
  }, [user, refreshPatientData, refreshPendingCount, syncOfflineQueue]);

  const login = useCallback(async (email, password) => {
    const res = await apiRequest('/auth/login/', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredTokens(res.tokens);
    localStorage.setItem('aitacare_user', JSON.stringify(res.user));
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await apiRequest('/auth/register/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredTokens(res.tokens);
    localStorage.setItem('aitacare_user', JSON.stringify(res.user));
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    setStoredTokens(null);
    localStorage.removeItem('aitacare_user');
    setUser(null);
    setPatient(null);
    setGamePack(null);
    setSetupCompleted(false);
  }, []);

  const value = useMemo(
    () => ({
      user,
      patient,
      gamePack,
      setupCompleted,
      loadingSetup,
      isOnline,
      pendingSyncCount,
      patientLocked,
      lockPatientMode,
      unlockCaregiverMode,
      setPatient,
      setGamePack,
      setSetupCompleted,
      login,
      register,
      logout,
      refreshPatientData,
      refreshPendingCount,
      syncOfflineQueue,
    }),
    [
      user,
      patient,
      gamePack,
      setupCompleted,
      loadingSetup,
      isOnline,
      pendingSyncCount,
      patientLocked,
      lockPatientMode,
      unlockCaregiverMode,
      login,
      register,
      logout,
      refreshPatientData,
      refreshPendingCount,
      syncOfflineQueue,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
