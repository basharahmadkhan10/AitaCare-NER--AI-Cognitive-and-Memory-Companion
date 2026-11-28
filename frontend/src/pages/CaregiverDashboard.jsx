import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ChevronLeft, ChevronRight, HeartHandshake, Mail, Printer, RefreshCw, Settings, TrendingUp, Volume2, X } from 'lucide-react';
import { fetchProgressionDashboard, saveVoiceProfile } from '../services/api';
import { VOICE_PROFILES, getSavedVoiceProfileId, speakWithProfile } from '../utils/voiceProfiles';

export default function CaregiverDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [voiceId, setVoiceId] = useState(() => getSavedVoiceProfileId());
  const [voiceSavedMsg, setVoiceSavedMsg] = useState('');
  const [alertPage, setAlertPage] = useState(0);
  const [showAlertModal, setShowAlertModal] = useState(false);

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

  const chartCoords = useMemo(() => {
    const sessions = data?.sessions || [];
    if (sessions.length === 0) return [];
    const w = 520;
    const h = 150;
    return sessions.map((s, idx) => {
      const x = sessions.length === 1 ? w / 2 : (idx / (sessions.length - 1)) * (w - 70) + 35;
      const acc = Math.round(Math.min(100, Math.max(0, s.accuracy_pct || 0)));
      const y = h - 28 - (acc / 100) * (h - 54);
      return { x, y, acc, label: `T${idx + 1}` };
    });
  }, [data]);

  const chartPoints = useMemo(
    () => chartCoords.map((p) => `${p.x},${p.y}`).join(' '),
    [chartCoords]
  );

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
          <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: 8 }}>
            {summary.day_wise_summary?.tier_reason || `Evaluated dynamically after every 3 training tests (Total sessions: ${summary.total_sessions || 0})`}
          </div>
        </div>

        <div className="card">
          <div style={{ color: 'var(--muted)', fontSize: '0.88rem', fontWeight: 600 }}>Current Game Level</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: 'var(--primary)', marginTop: 4 }}>
            Level {summary.current_difficulty} / 5
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: 4 }}>
            {({
              1: 'Gentle Direct Recall (Obvious Options)',
              2: 'Familiar Everyday Heritage',
              3: 'Contextual Regional Recall',
              4: 'Multi-Step Temporal & Reasoning',
              5: 'Advanced Heritage & Working Memory',
            })[summary.current_difficulty] || 'Adaptive Cognitive Level'}
          </div>
          {sessions.length > 0 && sessions[sessions.length - 1]?.ai_decision?.previous_difficulty != null && (
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary-dark)', marginTop: 6 }}>
              Last Test: Level {sessions[sessions.length - 1].ai_decision.previous_difficulty} → Level {sessions[sessions.length - 1].ai_decision.next_difficulty} ({sessions[sessions.length - 1].ai_decision.difficulty_action?.replace(/_/g, ' ')})
            </div>
          )}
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
            <TrendingUp size={20} color="var(--primary)" /> Test-Wise Recall Progress (%)
          </h3>
          {summary.day_wise_summary && (
            <p style={{ fontSize: '0.86rem', color: 'var(--muted)', margin: '0 0 10px' }}>
              <strong>{summary.day_wise_summary.trend_label}</strong> across{' '}
              <strong>{summary.total_sessions || sessions.length}</strong> test(s) — {summary.day_wise_summary.tier_reason}
            </p>
          )}
          {sessions.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>No tests recorded yet.</p>
          ) : (
            <svg viewBox="0 0 520 150" style={{ width: '100%', height: 150, background: 'var(--surface-soft)', borderRadius: 10 }}>
              <line x1="25" y1="26" x2="495" y2="26" stroke="var(--border)" strokeDasharray="4 4" />
              <line x1="25" y1="74" x2="495" y2="74" stroke="var(--border)" strokeDasharray="4 4" />
              <line x1="25" y1="122" x2="495" y2="122" stroke="var(--border)" />
              {chartCoords.length >= 2 && (
                <polyline
                  fill="none"
                  stroke="#0891b2"
                  strokeWidth="3"
                  points={chartPoints}
                />
              )}
              {chartCoords.map((pt) => (
                <g key={pt.label}>
                  <circle cx={pt.x} cy={pt.y} r="5.5" fill="#0891b2" stroke="#fff" strokeWidth="2" />
                  <text
                    x={pt.x}
                    y={pt.y - 10}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="var(--text)"
                  >
                    {pt.acc}%
                  </text>
                  <text
                    x={pt.x}
                    y={140}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="var(--muted)"
                  >
                    {pt.label}
                  </text>
                </g>
              ))}
            </svg>
          )}
          {sessions.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
              {sessions.slice(-6).map((s, idx) => (
                <span
                  key={s.id || idx}
                  className="badge"
                  style={{
                    background: 'var(--surface-soft)',
                    border: '1px solid var(--border)',
                    color: 'var(--text)',
                    fontSize: '0.76rem',
                  }}
                >
                  T{Math.max(1, sessions.length - Math.min(6, sessions.length) + idx + 1)}: {Math.round(s.accuracy_pct)}% (Lv {s.difficulty_played || 2})
                </span>
              ))}
            </div>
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Mail size={20} color="var(--accent)" /> Family Email Alerts & Reports ({alerts.length})
            </h3>
            {alerts.length > 2 && (
              <button
                type="button"
                className="btn btn-outline"
                style={{ fontSize: '0.8rem', padding: '3px 10px' }}
                onClick={() => setShowAlertModal(true)}
              >
                Show Full History ({alerts.length})
              </button>
            )}
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: 0 }}>
            Connected Family: {(patient.connected_family_emails || []).join(', ') || 'None'}
          </p>
          {alerts.length === 0 ? (
            <p style={{ color: 'var(--muted)', margin: 0 }}>
              No alerts sent yet. Alerts notify all family emails on major progress or sudden decline.
            </p>
          ) : (
            <div>
              {/* Show exactly 2 latest alerts at a time with clean pagination */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: 180 }}>
                {alerts.slice(alertPage * 2, alertPage * 2 + 2).map((a) => (
                  <div
                    key={a.id}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      background: 'var(--surface-soft)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong>{a.title}</strong>
                      <span className="badge badge-mild" style={{ fontSize: '0.72rem' }}>
                        {a.alert_type === 'extraordinary_performance' ? 'Milestone' : (a.alert_type === 'critical_decline' ? 'Attention' : 'Session Report')}
                      </span>
                    </div>
                    <p style={{ margin: '4px 0', fontSize: '0.88rem' }}>{a.summary}</p>
                    <div style={{ fontSize: '0.76rem', color: 'var(--muted)', display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                      <span>Sent to: {(a.recipients || []).join(', ') || 'Connected Family'}</span>
                      <span>{a.created_at ? new Date(a.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination controls for 2-at-a-time view */}
              {alerts.length > 2 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                  <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                    Showing {alertPage * 2 + 1}–{Math.min(alertPage * 2 + 2, alerts.length)} of {alerts.length}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="nav-btn"
                      disabled={alertPage === 0}
                      onClick={() => setAlertPage((p) => Math.max(0, p - 1))}
                      style={{ padding: '4px 8px', borderRadius: 6 }}
                    >
                      <ChevronLeft size={16} /> Prev
                    </button>
                    <button
                      type="button"
                      className="nav-btn"
                      disabled={(alertPage + 1) * 2 >= alerts.length}
                      onClick={() => setAlertPage((p) => p + 1)}
                      style={{ padding: '4px 8px', borderRadius: 6 }}
                    >
                      Next <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Full Mail History Modal with Scrollable View */}
      {showAlertModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            backdropFilter: 'blur(3px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
          onClick={() => setShowAlertModal(false)}
        >
          <div
            className="card"
            style={{
              maxWidth: 580,
              width: '100%',
              maxHeight: '80vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Mail size={20} color="var(--accent)" /> Complete Mail & Alert History ({alerts.length})
              </h3>
              <button
                type="button"
                className="nav-btn"
                onClick={() => setShowAlertModal(false)}
                style={{ padding: 4 }}
              >
                <X size={20} />
              </button>
            </div>
            <div style={{ overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 4 }}>
              {alerts.map((a, idx) => (
                <div
                  key={a.id || idx}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: 'var(--surface-soft)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: '0.95rem' }}>{a.title}</strong>
                    <span className="badge badge-mild" style={{ fontSize: '0.72rem' }}>
                      {a.alert_type === 'extraordinary_performance' ? 'Milestone' : (a.alert_type === 'critical_decline' ? 'Attention' : 'Session Report')}
                    </span>
                  </div>
                  <p style={{ margin: '6px 0', fontSize: '0.88rem', color: 'var(--text)' }}>{a.summary}</p>
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
                    <span>To: {(a.recipients || []).join(', ') || 'Connected Family'}</span>
                    <span>{a.created_at ? new Date(a.created_at).toLocaleString() : ''}</span>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ textAlign: 'right', marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setShowAlertModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
