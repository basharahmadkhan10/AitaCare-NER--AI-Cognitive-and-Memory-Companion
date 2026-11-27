import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Brain, Mail, Printer, RefreshCw, Settings, TrendingUp } from 'lucide-react';
import { fetchProgressionDashboard } from '../services/api';

export default function CaregiverDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchProgressionDashboard();
      setData(res);
    } catch (err) {
      setError(err.message || 'Could not load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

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
        <div className="card">Loading AI Caregiver Dashboard...</div>
      </div>
    );
  }

  if (error || !data?.patient) {
    return (
      <div className="container">
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Setup Required</h2>
          <p>{error || 'Please complete Setup Mode to activate AI tracking.'}</p>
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
            AI Caregiver & Progression Dashboard — {patient.name}
          </h1>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>
            {patient.state} ({patient.district || 'NER'}) • {patient.primary_language} •{' '}
            {data.fromOfflineCache ? 'Showing Offline Cached Snapshot' : 'Live Synced'}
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

      <div className="grid-3" style={{ marginBottom: 20 }}>
        <div className="card">
          <div style={{ color: 'var(--muted)', fontSize: '0.88rem', fontWeight: 600 }}>AI Criticality Tier</div>
          <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className={`badge ${tierClass}`} style={{ fontSize: '1rem', padding: '6px 14px' }}>
              {summary.criticality_tier}
            </span>
            <span style={{ fontWeight: 700, color: 'var(--muted)' }}>
              Baseline {patient.criticality_score}/100
            </span>
          </div>
        </div>

        <div className="card">
          <div style={{ color: 'var(--muted)', fontSize: '0.88rem', fontWeight: 600 }}>Adaptive Game Difficulty</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: 'var(--primary)', marginTop: 4 }}>
            Level {summary.current_difficulty} / 5
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
            Auto-tuned by AI Deciding Brain
          </div>
        </div>

        <div className="card">
          <div style={{ color: 'var(--muted)', fontSize: '0.88rem', fontWeight: 600 }}>Average Recall Accuracy</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: 'var(--accent)', marginTop: 4 }}>
            {summary.average_accuracy_pct}%
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
            Across {summary.total_sessions} cognitive sessions
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Brain size={20} color="var(--primary)" /> AI Retest & Decision Brain
          </h3>
          {summary.last_retest_decision ? (
            <div>
              <span
                className={`badge ${summary.last_retest_decision.should_retest ? 'badge-moderate' : 'badge-mild'}`}
                style={{ marginBottom: 8 }}
              >
                Action: {summary.last_retest_decision.action}
              </span>
              <p style={{ margin: '6px 0' }}>{summary.last_retest_decision.reason}</p>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--muted)' }}>
                Recommended wait window: {summary.last_retest_decision.wait_hours} hour(s)
              </p>
            </div>
          ) : (
            <p style={{ color: 'var(--muted)', margin: 0 }}>
              Play the first cognitive session in Patient Mode to activate real-time AI retest decisions.
            </p>
          )}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrendingUp size={20} color="var(--primary)" /> Progression Trend (Accuracy %)
          </h3>
          {sessions.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>No sessions recorded yet.</p>
          ) : (
            <svg viewBox="0 0 520 140" style={{ width: '100%', height: 140, background: 'var(--surface-soft)', borderRadius: 10 }}>
              <polyline
                fill="none"
                stroke="#1f6f5b"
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
            <Activity size={20} color="var(--primary)" /> Root-Cause Care Plan
          </h3>
          <ul style={{ paddingLeft: 18, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {(patient.root_cause_care_plan || []).map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Mail size={20} color="var(--accent)" /> Mailtrap Family Alert Log
          </h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: 0 }}>
            Connected Family: {(patient.connected_family_emails || []).join(', ') || 'None'}
          </p>
          {alerts.length === 0 ? (
            <p style={{ color: 'var(--muted)', margin: 0 }}>
              No alerts triggered yet. Alerts fire automatically on extraordinary performance or critical decline.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 260, overflowY: 'auto' }}>
              {alerts.map((a) => (
                <div
                  key={a.id}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: a.alert_type === 'extraordinary_performance' ? '#ecfdf5' : '#fef2f2',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong>{a.title}</strong>
                    <span className="badge badge-mild">{a.delivery_status}</span>
                  </div>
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
