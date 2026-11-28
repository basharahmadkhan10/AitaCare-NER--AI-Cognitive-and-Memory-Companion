import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bell,
  Brain,
  FileText,
  Gamepad2,
  Mail,
  MapPin,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  WifiOff,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const TYPING_PHRASES = [
  "Remembering Assam's Roots.",
  'Supporting NER Elders.',
  'Keeping Families Close.',
  'Offline-First AI Care.',
];

const NER_STATE_DATA = {
  Assam: {
    lang: 'Assamese & Bodo',
    culture: 'Rongali Bihu, Pepa, Assam Lal Cha & Handloom',
    tip: 'Morning tea-time cognitive recall & folk rhythm cues.',
  },
  Meghalaya: {
    lang: 'Khasi & Garo',
    culture: 'Khasi Mandarin, Wangala & Living Root Heritage',
    tip: 'Hill-friendly offline caching & local language voice prompts.',
  },
  Nagaland: {
    lang: 'Nagamese & Ao',
    culture: 'Hornbill Heritage, Bamboo Craft & Folk Chants',
    tip: 'Familiar festival & community memory cards.',
  },
  Manipur: {
    lang: 'Manipuri (Meiteilon)',
    culture: 'Loktak Lake, Traditional Handloom & Classical Music',
    tip: 'Visual family photo book + gentle evening calming cues.',
  },
  Mizoram: {
    lang: 'Mizo',
    culture: 'Cheraw Bamboo Dance, Community Choirs & Hills',
    tip: 'Musical tone-pattern recall tailored to rhythmic memory.',
  },
  Tripura: {
    lang: 'Kokborok & Bengali',
    culture: 'Cane Craft, Garia Puja & Home Gardens',
    tip: 'Daily routine sequencer anchored to familiar home habits.',
  },
  'Arunachal Pradesh': {
    lang: 'Nyishi, Adi & English',
    culture: 'Losar, Solung & Himalayan Nature',
    tip: 'Low-bandwidth offline play with auto-sync when connected.',
  },
  Sikkim: {
    lang: 'Nepali & Bhutia',
    culture: 'Losar Prayer Flags, Cardamom & Mountain Peace',
    tip: 'Calm, high-contrast UI designed for weak eyesight.',
  },
};

function useTypingEffect(phrases) {
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const current = phrases[phraseIdx];
    const speed = deleting ? 32 : 58;

    const timer = setTimeout(() => {
      if (!deleting && charIdx < current.length) {
        setCharIdx((c) => c + 1);
      } else if (!deleting && charIdx === current.length) {
        setTimeout(() => setDeleting(true), 1400);
      } else if (deleting && charIdx > 0) {
        setCharIdx((c) => c - 1);
      } else {
        setDeleting(false);
        setPhraseIdx((p) => (p + 1) % phrases.length);
      }
    }, speed);

    return () => clearTimeout(timer);
  }, [charIdx, deleting, phraseIdx, phrases]);

  return phrases[phraseIdx].slice(0, charIdx);
}

export default function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const typedText = useTypingEffect(TYPING_PHRASES);

  const [activeTab, setActiveTab] = useState('patient');
  const [selectedState, setSelectedState] = useState('Assam');
  const [simMode, setSimMode] = useState('extraordinary');

  const stateInfo = useMemo(() => NER_STATE_DATA[selectedState], [selectedState]);

  const simResult = useMemo(() => {
    if (simMode === 'struggling') {
      return {
        badge: 'Frustration Guard Active',
        difficulty: 'Lowered: Level 2 -> Level 1',
        retest: 'Do NOT retest now — 4h Rest & Family Photos recommended',
        mail: 'Mailtrap Critical Alert sent to all connected family emails',
      };
    }
    return {
      badge: 'Extraordinary Milestone',
      difficulty: 'Adapted: Level 2 -> Level 3',
      retest: 'No retest needed — Continue normal daily routine',
      mail: 'Mailtrap Positive Milestone email sent to all family members',
    };
  }, [simMode]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <img src="/logo.jpg" alt="AitaCare NER" style={{ width: 32, height: 32, borderRadius: 8, objectFit: 'cover' }} />
          <span>AitaCare NER</span>
        </div>
        <div className="nav-links">
          <button type="button" className="nav-btn" onClick={toggleTheme}>
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            {theme === 'light' ? 'Dark' : 'Light'}
          </button>
          <Link to="/auth" className="nav-btn">
            Sign In
          </Link>
          <Link to="/auth?mode=register" className="btn btn-primary" style={{ minHeight: 38, padding: '8px 16px' }}>
            Get Started <ArrowRight size={16} />
          </Link>
        </div>
      </header>

      <main className="container">
        {/* Hero Section with Live Typing */}
        <section style={{ textAlign: 'center', maxWidth: 820, margin: '24px auto 44px' }}>
          <span className="badge badge-online" style={{ marginBottom: 14 }}>
            <Sparkles size={14} /> Built for North East India (NER) Elders &amp; Families
          </span>
          <h1 style={{ fontSize: 'clamp(1.85rem, 3.8vw, 2.75rem)', margin: '0 0 12px', letterSpacing: '-0.02em', lineHeight: 1.25 }}>
            AI Cognitive Care &amp; Memory Companion
            <br />
            <span style={{ color: 'var(--primary)', display: 'inline-block', minHeight: '1.25em' }}>
              {typedText}
              <span className="typing-cursor" />
            </span>
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: '1.08rem', maxWidth: 660, margin: '0 auto 24px' }}>
            Culturally rooted memory games, real family voice notes, offline-first alarms,
            and an AI Deciding Brain that alerts connected family members via Mailtrap—built from the root up.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/auth?mode=register" className="btn btn-primary btn-lg">
              Start Family Setup <ArrowRight size={18} />
            </Link>
            <Link to="/auth" className="btn btn-outline btn-lg">
              Caregiver Sign In
            </Link>
          </div>
        </section>

        {/* Interactive Role Switcher */}
        <section className="card" style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>How AitaCare NER Helps Everyone</h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`interactive-pill ${activeTab === 'patient' ? 'active' : ''}`}
                onClick={() => setActiveTab('patient')}
              >
                For Elders (Patient Mode)
              </button>
              <button
                type="button"
                className={`interactive-pill ${activeTab === 'caregiver' ? 'active' : ''}`}
                onClick={() => setActiveTab('caregiver')}
              >
                For Families (Caregiver AI)
              </button>
              <button
                type="button"
                className={`interactive-pill ${activeTab === 'doctor' ? 'active' : ''}`}
                onClick={() => setActiveTab('doctor')}
              >
                For Clinics &amp; Doctors
              </button>
            </div>
          </div>

          {activeTab === 'patient' && (
            <div className="grid-3">
              <div className="card" style={{ background: 'var(--surface-soft)', boxShadow: 'none' }}>
                <Gamepad2 size={24} color="var(--primary)" />
                <h3 style={{ margin: '10px 0 6px', fontSize: '1.05rem' }}>20-Question Memory Games</h3>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.92rem' }}>
                  Familiar NER culture, daily routine, sound patterns, and uploaded family photos with Read-Aloud voice &amp; Cyan help buttons.
                </p>
              </div>
              <div className="card" style={{ background: 'var(--surface-soft)', boxShadow: 'none' }}>
                <Bell size={24} color="var(--primary)" />
                <h3 style={{ margin: '10px 0 6px', fontSize: '1.05rem' }}>Live AM/PM Alarms &amp; Voice</h3>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.92rem' }}>
                  Automatic medicine &amp; routine popups plus real voice messages recorded by family members during Setup.
                </p>
              </div>
              <div className="card" style={{ background: 'var(--surface-soft)', boxShadow: 'none' }}>
                <ShieldCheck size={24} color="var(--primary)" />
                <h3 style={{ margin: '10px 0 6px', fontSize: '1.05rem' }}>PIN-Locked &amp; Calm SOS</h3>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.92rem' }}>
                  Caregiver PIN isolates Patient Mode from settings, with a 1-tap &quot;Calm Me / Call Caregiver&quot; button.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'caregiver' && (
            <div className="grid-3">
              <div className="card" style={{ background: 'var(--surface-soft)', boxShadow: 'none' }}>
                <Brain size={24} color="var(--primary)" />
                <h3 style={{ margin: '10px 0 6px', fontSize: '1.05rem' }}>AI Criticality &amp; Retest Brain</h3>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.92rem' }}>
                  Analyzes root-cause setup details, adapts difficulty by ±1 step, and prevents unsafe retests during fatigue.
                </p>
              </div>
              <div className="card" style={{ background: 'var(--surface-soft)', boxShadow: 'none' }}>
                <Mail size={24} color="var(--primary)" />
                <h3 style={{ margin: '10px 0 6px', fontSize: '1.05rem' }}>Mailtrap Family Alerts</h3>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.92rem' }}>
                  Emails all connected family members automatically on extraordinary progress or critical decline.
                </p>
              </div>
              <div className="card" style={{ background: 'var(--surface-soft)', boxShadow: 'none' }}>
                <WifiOff size={24} color="var(--primary)" />
                <h3 style={{ margin: '10px 0 6px', fontSize: '1.05rem' }}>Offline-First for Hills</h3>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.92rem' }}>
                  Games and reminders work seamlessly offline via IndexedDB and auto-sync to MongoDB Atlas when back online.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'doctor' && (
            <div className="grid-2">
              <div className="card" style={{ background: 'var(--surface-soft)', boxShadow: 'none' }}>
                <Activity size={24} color="var(--primary)" />
                <h3 style={{ margin: '10px 0 6px', fontSize: '1.05rem' }}>Longitudinal Progression Tracking</h3>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.92rem' }}>
                  Track recall accuracy, reaction latency, and criticality tier shifts over weeks—not just a single clinic visit.
                </p>
              </div>
              <div className="card" style={{ background: 'var(--surface-soft)', boxShadow: 'none' }}>
                <FileText size={24} color="var(--primary)" />
                <h3 style={{ margin: '10px 0 6px', fontSize: '1.05rem' }}>1-Click Printable Doctor Report</h3>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.92rem' }}>
                  Export a clean A4 summary of AI trends, root-cause care plans, and alerts for regional neurologists.
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Interactive NER State Explorer + Live AI Simulator */}
        <div className="grid-2">
          <section className="card">
            <h2 style={{ margin: '0 0 8px', fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <MapPin size={20} color="var(--primary)" /> Interactive NER State Explorer
            </h2>
            <p style={{ color: 'var(--muted)', margin: '0 0 14px', fontSize: '0.92rem' }}>
              Click any North East state to preview how Gemini AI customizes care:
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
              {Object.keys(NER_STATE_DATA).map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`interactive-pill ${selectedState === st ? 'active' : ''}`}
                  onClick={() => setSelectedState(st)}
                >
                  {st}
                </button>
              ))}
            </div>
            <div style={{ background: 'var(--surface-soft)', padding: 14, borderRadius: 12, border: '1px solid var(--border)' }}>
              <div><strong>Languages:</strong> {stateInfo.lang}</div>
              <div style={{ margin: '6px 0' }}><strong>Cultural Roots:</strong> {stateInfo.culture}</div>
              <div style={{ color: 'var(--primary)', fontWeight: 600 }}>{stateInfo.tip}</div>
            </div>
          </section>

          <section className="card">
            <h2 style={{ margin: '0 0 8px', fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Brain size={20} color="var(--primary)" /> Live AI Deciding Brain Simulator
            </h2>
            <p style={{ color: 'var(--muted)', margin: '0 0 14px', fontSize: '0.92rem' }}>
              Test how our anti-hallucination AI reacts to patient session outcomes:
            </p>
            <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`interactive-pill ${simMode === 'extraordinary' ? 'active' : ''}`}
                onClick={() => setSimMode('extraordinary')}
              >
                Simulate 95% Score (0 Hints)
              </button>
              <button
                type="button"
                className={`interactive-pill ${simMode === 'struggling' ? 'active' : ''}`}
                onClick={() => setSimMode('struggling')}
              >
                Simulate Fatigue &amp; 3 Errors
              </button>
            </div>
            <div style={{ background: 'var(--surface-soft)', padding: 14, borderRadius: 12, border: '1px solid var(--border)' }}>
              <span className={`badge ${simMode === 'struggling' ? 'badge-moderate' : 'badge-mild'}`} style={{ marginBottom: 8 }}>
                {simResult.badge}
              </span>
              <div style={{ margin: '4px 0' }}><strong>Difficulty:</strong> {simResult.difficulty}</div>
              <div style={{ margin: '4px 0' }}><strong>Retest Brain:</strong> {simResult.retest}</div>
              <div style={{ margin: '4px 0' }}><strong>Family Notification:</strong> {simResult.mail}</div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
