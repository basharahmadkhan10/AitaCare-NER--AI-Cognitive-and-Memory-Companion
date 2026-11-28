import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, HeartHandshake, Mail, Printer, RefreshCw, Settings, TrendingUp, Volume2 } from 'lucide-react';
import { fetchProgressionDashboard, saveVoiceProfile } from '../services/api';
import { VOICE_PROFILES, getSavedVoiceProfileId, speakWithProfile } from '../utils/voiceProfiles';

export default function CaregiverDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [voiceId, setVoiceId] = useState(() => getSavedVoiceProfileId());
  const [voiceSavedMsg, setVoiceSavedMsg] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchProgressionDashboard();
      setData(res);
      if (res?.patient?.voice_profile) {
        setVoiceId(res.patient.voice_profile);
        localStorage.setItem('aitacare_voice_profile', res.patient.voice_profile);
      }
    } catch (err) {
      setError(err.message || 'Could not load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleVoiceChange = useCallback(async (newId) => {
    setVoiceId(newId);
    setVoiceSavedMsg('');
    try {
      await saveVoiceProfile(newId);
      setVoiceSavedMsg('Voice preference saved.');
    } catch {
      setVoiceSavedMsg('Saved locally.');
    }
  }, []);

  const chartPoints = useMemo(() => {
    const sessions = data?.sessions || [];
    if (sessions.length === 0) return '';
    const w = 520;
    const h = 140;
    return sessions
      .map((s, idx) => {
        const x = sessions.length === 1 ? w / 2 : (idx / (sessions.length - 1)) * (w - 40) + 20;
        const y = h - (Math.min(100, Math.max(0, s.accuracy_pct)) / 100) * (h - 30) - 15;
        return `${x},${y}`;
      })
      .join(' ');
  }, [data]);

  if (loading) {
    return (
      <div className="container">
        <div className="card">Loading patient overview...</div>
      </div>
    );
  }

  if (error || !data?.patient) {
    return (
      <div className="container">
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Setup Required</h2>
          <p>{error || 'Please complete Setup Mode first.'}</p>
          <Link to="/setup" className="btn btn-primary">
            Open Setup Mode
          </Link>
        </div>
      </div>
    );
  }

  const { patient, summary, sessions, alerts } = data;
  const tierClass =
    summary.criticality_tier === 'Critical'
      ? 'badge-critical'
      : summary.criticality_tier === 'Moderate'
      ? 'badge-moderate'
      : 'badge-mild';

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>
            Patient Care Overview — {patient.name}
          </h1>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>
            {patient.age ? `${patient.age} yrs • ` : ''}{patient.state}{patient.district ? ` (${patient.district})` : ''} • Language: {patient.primary_language}
          </p>
        </div>
        <div className="no-print" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={16} /> Print / Save Doctor Report
          </button>
          <button type="button" className="btn btn-outline" onClick={loadDashboard}>
            <RefreshCw size={16} /> Refresh
          </button>
          <Link to="/setup" className="btn btn-outline">
            <Settings size={16} /> Edit Setup
          </Link>
        </div>
      </div>

      {/* Essential Patient Metrics Only */}
      <div className="grid-3" style={{ marginBottom: 20 }}>
        <div className="card">
          <div style={{ color: 'var(--muted)', fontSize: '0.88rem', fontWeight: 600 }}>Current Condition</div>
          <div style={{ marginTop: 10 }}>
            <span className={`badge ${tierClass}`} style={{ fontSize: '1rem', height: 34, padding: '0 14px' }}>
              {summary.criticality_tier}
            </span>
          </div>
        </div>

        <div className="card">
          <div style={{ color: 'var(--muted)', fontSize: '0.88rem', fontWeight: 600 }}>Current Game Level</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: 'var(--primary)', marginTop: 4 }}>
            Level {summary.current_difficulty} / 5
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
            Adjusted automatically to prevent stress
          </div>
        </div>

        <div className="card">
          <div style={{ color: 'var(--muted)', fontSize: '0.88rem', fontWeight: 600 }}>Average Recall Score</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: 'var(--accent)', marginTop: 4 }}>
            {summary.average_accuracy_pct}%
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
            Across {summary.total_sessions} completed sessions
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        {/* Next Care Step + Voice & Accent Selector */}
        <div className="card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <HeartHandshake size={20} color="var(--primary)" /> Care Guidance &amp; Voice Setting
          </h3>
          {summary.last_retest_decision ? (
            <p style={{ margin: '0 0 14px', background: 'var(--surface-soft)', padding: 12, borderRadius: 10 }}>
              {summary.last_retest_decision.reason}
            </p>
          ) : (
            <p style={{ color: 'var(--muted)', margin: '0 0 14px' }}>
              No sessions played yet. Guidance will appear after the first session.
            </p>
          )}

          <div className="no-print" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
            <label className="label">Patient Voice &amp; Accent (3 Options)</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                value={voiceId}
                onChange={(e) => handleVoiceChange(e.target.value)}
                style={{ flex: '1 1 220px' }}
              >
                {VOICE_PROFILES.map((vp) => (
                  <option key={vp.id} value={vp.id}>
                    {vp.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-help-cyan"
                onClick={() =>
                  speakWithProfile(
                    `Namaskar ${patient.name}. This is how your daily reminders and questions will sound.`,
                    voiceId
                  )
                }
              >
                <Volume2 size={16} /> Test Voice
              </button>
            </div>
            {voiceSavedMsg && (
              <div style={{ fontSize: '0.82rem', color: 'var(--primary)', marginTop: 6, fontWeight: 600 }}>
                {voiceSavedMsg}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrendingUp size={20} color="var(--primary)" /> Day-Wise Recall Progress (%)
          </h3>
          {summary.day_wise_summary && (
            <p style={{ fontSize: '0.86rem', color: 'var(--muted)', margin: '0 0 10px' }}>
              <strong>{summary.day_wise_summary.trend_label}</strong> across{' '}
              <strong>{summary.day_wise_summary.active_days}</strong> day(s) — {summary.day_wise_summary.tier_reason}
            </p>
          )}
          {sessions.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>No sessions recorded yet.</p>
          ) : (
            <svg viewBox="0 0 520 140" style={{ width: '100%', height: 140, background: 'var(--surface-soft)', borderRadius: 10 }}>
              <polyline
                fill="none"
                stroke="#0891b2"
                strokeWidth="3"
                points={chartPoints}
              />
            </svg>
          )}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={20} color="var(--primary)" /> Daily Care Plan
          </h3>
          <ul style={{ paddingLeft: 18, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {(patient.root_cause_care_plan || []).map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Mail size={20} color="var(--accent)" /> Family Email Alerts
          </h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: 0 }}>
            Connected Family: {(patient.connected_family_emails || []).join(', ') || 'None'}
          </p>
          {alerts.length === 0 ? (
            <p style={{ color: 'var(--muted)', margin: 0 }}>
              No alerts sent yet. Alerts notify all family emails on major progress or sudden decline.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 260, overflowY: 'auto' }}>
              {alerts.map((a) => (
                <div
                  key={a.id}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: 'var(--surface-soft)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <strong>{a.title}</strong>
                  <p style={{ margin: '4px 0', fontSize: '0.9rem' }}>{a.summary}</p>
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Sent to: {(a.recipients || []).join(', ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
