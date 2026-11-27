import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Brain, Lock, Mail, Moon, Phone, Sun, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState(() =>
    searchParams.get('mode') === 'register' ? 'register' : 'login'
  );
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  useEffect(() => {
    if (searchParams.get('mode') === 'register') {
      setMode('register');
    }
  }, [searchParams]);

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }, []);

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      setError('');
      setSubmitting(true);
      try {
        if (mode === 'login') {
          await login(form.email, form.password);
          navigate('/app');
        } else {
          await register(form);
          // Immediately shifts into Setup Mode in the same split-screen layout
          navigate('/setup');
        }
      } catch (err) {
        setError(err.message || 'Authentication failed');
      } finally {
        setSubmitting(false);
      }
    },
    [form, login, mode, navigate, register]
  );

  return (
    <div className="split-page">
      {/* Left Side: Form */}
      <div className="split-left">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link to="/" className="nav-btn" style={{ paddingLeft: 0 }}>
            <ArrowLeft size={16} /> Back to Home
          </Link>
          <button type="button" className="nav-btn" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          </button>
        </div>

        <div style={{ maxWidth: 400, width: '100%', margin: '24px auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <img
              src="/logo.jpg"
              alt="AitaCare NER Logo"
              style={{
                width: 56,
                height: 56,
                borderRadius: 14,
                objectFit: 'cover',
                marginBottom: 8,
                border: '1px solid var(--border)',
              }}
            />
            <div style={{ fontWeight: 700, fontSize: '1.15rem' }}>AitaCare NER</div>
          </div>

          <h1 style={{ margin: '0 0 6px', fontSize: '1.65rem' }}>
            {mode === 'login' ? 'Welcome back' : 'Create Caregiver Account'}
          </h1>
          <p style={{ margin: '0 0 22px', color: 'var(--muted)', fontSize: '0.94rem' }}>
            {mode === 'login'
              ? 'Sign in to manage patient cognitive games and AI alerts.'
              : 'Step 1 of onboarding — next, set up your loved one’s profile.'}
          </p>

          {error && (
            <div
              style={{
                background: '#fef3c7',
                color: '#92400e',
                padding: '10px 14px',
                borderRadius: 10,
                marginBottom: 16,
                fontSize: '0.9rem',
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {mode === 'register' && (
              <>
                <div>
                  <label className="label">Caregiver Full Name</label>
                  <div className="input-icon-wrap">
                    <User size={17} />
                    <input
                      className="input"
                      name="name"
                      value={form.name}
                      onChange={handleChange}
                      placeholder="e.g., Ananya Bora"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="label">Phone Number (Optional)</label>
                  <div className="input-icon-wrap">
                    <Phone size={17} />
                    <input
                      className="input"
                      name="phone"
                      value={form.phone}
                      onChange={handleChange}
                      placeholder="+91 98765 43210"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="label">Email Address</label>
              <div className="input-icon-wrap">
                <Mail size={17} />
                <input
                  className="input"
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@email.com"
                  required
                />
              </div>
            </div>

            <div>
              <label className="label">Password (min 6 characters)</label>
              <div className="input-icon-wrap">
                <Lock size={17} />
                <input
                  className="input"
                  type="password"
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  minLength={6}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-lg" style={{ marginTop: 6 }} disabled={submitting}>
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Log In'
                : 'Create Account & Start Setup'}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 20, fontSize: '0.92rem', color: 'var(--muted)' }}>
            {mode === 'login' ? (
              <>
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => setMode('register')}
                  style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: 700, cursor: 'pointer', padding: 0 }}
                >
                  Register now
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: 700, cursor: 'pointer', padding: 0 }}
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </div>

        <div style={{ fontSize: '0.8rem', color: 'var(--muted)', textAlign: 'center' }}>
          AitaCare NER • MongoDB Atlas &amp; Offline-First Protected
        </div>
      </div>

      {/* Right Side: Hero Panel */}
      <div className="split-right">
        <div style={{ maxWidth: 440 }}>
          <h2 style={{ fontSize: '2.35rem', lineHeight: 1.2, margin: '0 0 16px', letterSpacing: '-0.02em' }}>
            {mode === 'login'
              ? 'Welcome back to a calmer way of caring.'
              : 'Every memory preserved is a bond kept alive.'}
          </h2>
          <p style={{ fontSize: '1.05rem', opacity: 0.9, lineHeight: 1.6, margin: 0 }}>
            {mode === 'login'
              ? 'Every session you track helps our AI adapt cognitive games and keep your whole family informed.'
              : 'After creating your account, we will guide you through a quick 4-step Setup in this exact same space.'}
          </p>
        </div>
      </div>
    </div>
  );
}
