import {
  getCachedData,
  getPendingSessions,
  queueOfflineSession,
  removePendingSession,
  setCachedData,
} from '../utils/offlineStore';

function normalizeApiBase(rawUrl) {
  const base = (rawUrl || 'http://127.0.0.1:8000/api').trim().replace(/\/+$/, '');
  return base.endsWith('/api') ? base : `${base}/api`;
}

const API_BASE = normalizeApiBase(import.meta.env.VITE_API_URL);

function getStoredTokens() {
  try {
    return JSON.parse(localStorage.getItem('aitacare_tokens') || 'null');
  } catch {
    return null;
  }
}

export function setStoredTokens(tokens) {
  if (tokens) {
    localStorage.setItem('aitacare_tokens', JSON.stringify(tokens));
  } else {
    localStorage.removeItem('aitacare_tokens');
  }
}

async function refreshAccessToken() {
  const tokens = getStoredTokens();
  if (!tokens?.refresh) return null;
  const res = await fetch(`${API_BASE}/auth/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh: tokens.refresh }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  setStoredTokens(data.tokens);
  return data.tokens.access;
}

export async function apiRequest(path, options = {}) {
  const tokens = getStoredTokens();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (tokens?.access) {
    headers.Authorization = `Bearer ${tokens.access}`;
  }

  let res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401 && tokens?.refresh) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      headers.Authorization = `Bearer ${newAccess}`;
      res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    } else {
      localStorage.removeItem('aitacare_tokens');
      localStorage.removeItem('aitacare_user');
      localStorage.removeItem('aitacare_patient_locked');
      window.dispatchEvent(new Event('aitacare:auth_expired'));
    }
  } else if (res.status === 401) {
    localStorage.removeItem('aitacare_tokens');
    localStorage.removeItem('aitacare_user');
    localStorage.removeItem('aitacare_patient_locked');
    window.dispatchEvent(new Event('aitacare:auth_expired'));
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

export async function fetchPatientSetup() {
  try {
    const data = await apiRequest('/patient/setup/');
    await setCachedData('patient_setup', data);
    return data;
  } catch (err) {
    const cached = await getCachedData('patient_setup');
    if (cached && !navigator.onLine) {
      return { ...cached, fromOfflineCache: true };
    }
    throw err;
  }
}

export async function savePatientSetup(payload) {
  const data = await apiRequest('/patient/setup/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  await setCachedData('patient_setup', {
    setup_completed: true,
    patient: data.patient,
    game_pack: data.game_pack,
  });
  return data;
}

export async function submitGameSessionSmart(sessionPayload) {
  const payloadWithId = {
    ...sessionPayload,
    client_session_id:
      sessionPayload.client_session_id ||
      `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    played_at: sessionPayload.played_at || new Date().toISOString(),
  };

  if (!navigator.onLine) {
    await queueOfflineSession(payloadWithId);
    return { queuedOffline: true, payload: payloadWithId };
  }

  try {
    const data = await apiRequest('/games/session/', {
      method: 'POST',
      body: JSON.stringify(payloadWithId),
    });
    return { queuedOffline: false, data };
  } catch {
    await queueOfflineSession(payloadWithId);
    return { queuedOffline: true, payload: payloadWithId };
  }
}

export async function syncAllPendingSessions() {
  if (!navigator.onLine) return { synced: 0, remaining: (await getPendingSessions()).length };
  const pending = await getPendingSessions();
  let synced = 0;
  for (const item of pending) {
    try {
      await apiRequest('/games/session/', {
        method: 'POST',
        body: JSON.stringify(item),
      });
      await removePendingSession(item.client_session_id);
      synced += 1;
    } catch {
      break;
    }
  }
  const remaining = (await getPendingSessions()).length;
  return { synced, remaining };
}

export async function uploadFamilyPhoto(fileDataUri, fileName) {
  return apiRequest('/media/upload/', {
    method: 'POST',
    body: JSON.stringify({ file_data: fileDataUri, file_name: fileName }),
  });
}

export async function saveVoiceProfile(voiceProfile) {
  localStorage.setItem('aitacare_voice_profile', voiceProfile);
  return apiRequest('/patient/voice/', {
    method: 'POST',
    body: JSON.stringify({ voice_profile: voiceProfile }),
  });
}

export async function fetchProgressionDashboard() {
  try {
    const data = await apiRequest('/dashboard/progression/');
    await setCachedData('progression_dashboard', data);
    return data;
  } catch (err) {
    const cached = await getCachedData('progression_dashboard');
    if (cached) return { ...cached, fromOfflineCache: true };
    throw err;
  }
}
