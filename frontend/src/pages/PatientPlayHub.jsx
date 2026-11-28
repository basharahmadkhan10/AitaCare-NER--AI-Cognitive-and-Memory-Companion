import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Clock,
  Compass,
  Gamepad2,
  Heart,
  Music,
  PhoneCall,
  Sparkles,
  Users,
  Volume2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { submitGameSessionSmart } from '../services/api';
import { getPatientLabels } from '../utils/nerTranslations';
import {
  FamilyMemoryGame,
  KBCQuizGame,
} from '../components/NERGames';

function formatCurrentTimeAMPM() {
  const now = new Date();
  let hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${period}`;
}

export default function PatientPlayHub() {
  const { patient, gamePack, refreshPatientData, refreshPendingCount } = useAuth();
  const [activeGame, setActiveGame] = useState(null);
  const [lastResult, setLastResult] = useState(null);
  const [showMemoryBook, setShowMemoryBook] = useState(false);
  const [showCalmModal, setShowCalmModal] = useState(false);
  const [activeAlarm, setActiveAlarm] = useState(null);
  const triggeredAlarmsRef = useRef(new Set());

  const labels = useMemo(
    () => getPatientLabels(patient?.primary_language),
    [patient?.primary_language]
  );

  const speakReminder = useCallback((text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.85;
      utter.pitch = 1.0;
      window.speechSynthesis.speak(utter);
    }
  }, []);

  const routineReminders = useMemo(
    () => gamePack?.routine_steps || patient?.daily_routine || [],
    [gamePack, patient]
  );
  const familyCards = useMemo(
    () => gamePack?.family_cards || patient?.family_members || [],
    [gamePack, patient]
  );
  const difficulty = patient?.current_difficulty || 2;

  // Live AM/PM Routine & Medicine Alarm Watcher
  useEffect(() => {
    if (!routineReminders.length) return;
    const checkAlarms = () => {
      const nowStr = formatCurrentTimeAMPM();
      const todayKey = new Date().toDateString();
      for (const item of routineReminders) {
        if (item.time === nowStr) {
          const alarmKey = `${todayKey}_${item.time}_${item.task}`;
          if (!triggeredAlarmsRef.current.has(alarmKey)) {
            triggeredAlarmsRef.current.add(alarmKey);
            setActiveAlarm(item);
            speakReminder(`Gentle reminder for ${item.time}. It is time for ${item.task}.`);
            break;
          }
        }
      }
    };
    checkAlarms();
    const timer = setInterval(checkAlarms, 20000);
    return () => clearInterval(timer);
  }, [routineReminders, speakReminder]);

  const playFamilyVoice = useCallback(
    (member) => {
      if (member.audio_note) {
        const audio = new Audio(member.audio_note);
        audio.play().catch(() => {});
      } else {
        speakReminder(`This is ${member.name}, your ${member.relation}. ${member.note || ''}`);
      }
    },
    [speakReminder]
  );

  const handleGameComplete = useCallback(
    async (payload) => {
      setActiveGame(null);
      const res = await submitGameSessionSmart(payload);
      await refreshPendingCount();
      if (res.queuedOffline) {
        setLastResult({
          offline: true,
          accuracy_pct: payload.accuracy_pct,
          message: 'Saved offline safely! Will sync to AI & family alerts when internet returns.',
        });
      } else {
        setLastResult({
          offline: false,
          accuracy_pct: payload.accuracy_pct,
          ai_decision: res.data.ai_decision,
          alert_sent: res.data.alert_sent,
        });
        refreshPatientData();
      }
    },
    [refreshPatientData, refreshPendingCount]
  );

  if (!patient) {
    return (
      <div className="container">
        <div className="card">Please complete Setup Mode first.</div>
      </div>
    );
  }

  return (
    <div className="container">
      <div
        className="card"
        style={{
          background: 'linear-gradient(135deg, #0891b2 0%, #06b6d4 100%)',
          color: '#fff',
          marginBottom: 20,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.6rem' }}>
              {labels.greeting}, {patient.name}
            </h1>
            <p style={{ margin: '6px 0 0', opacity: 0.92 }}>
              {patient.state} • Language: {patient.primary_language} • AI Adaptive Level {difficulty}/5
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              style={{ background: '#fff', color: 'var(--primary-dark)' }}
              onClick={() => setShowMemoryBook((v) => !v)}
            >
              <BookOpen size={18} /> {showMemoryBook ? labels.hideMemoryBook : labels.openMemoryBook}
            </button>
            <button
              type="button"
              className="btn"
              style={{ background: '#fef3c7', color: '#92400e' }}
              onClick={() => {
                setShowCalmModal(true);
                speakReminder(
                  `You are safe at home, ${patient.name}. Take a slow deep breath. ${patient.calming_cues || ''}`
                );
              }}
            >
              <Heart size={18} /> {labels.calmMeBtn}
            </button>
          </div>
        </div>
      </div>

      {activeAlarm && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 60,
            padding: 16,
          }}
        >
          <div className="card" style={{ maxWidth: 440, width: '100%', textAlign: 'center' }}>
            <Bell size={40} color="var(--primary)" />
            <h2 style={{ margin: '10px 0 6px' }}>Gentle Routine Reminder</h2>
            <p style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--primary)', margin: '4px 0' }}>
              {activeAlarm.time}
            </p>
            <p style={{ fontSize: '1.15rem', marginBottom: 18 }}>{activeAlarm.task}</p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => setActiveAlarm(null)}
              >
                Okay, Got It
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => speakReminder(`Time for ${activeAlarm.task}`)}
              >
                <Volume2 size={18} /> Repeat
              </button>
            </div>
          </div>
        </div>
      )}

      {showCalmModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 60,
            padding: 16,
          }}
        >
          <div className="card" style={{ maxWidth: 460, width: '100%', textAlign: 'center' }}>
            <Heart size={36} color="var(--primary)" />
            <h2 style={{ margin: '8px 0' }}>You Are Safe at Home, {patient.name}</h2>
            {familyCards[0]?.photo && (
              <img
                src={familyCards[0].photo}
                alt={familyCards[0].name}
                referrerPolicy="no-referrer"
                style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 16, marginBottom: 10 }}
              />
            )}
            <p style={{ background: 'var(--surface-soft)', padding: 12, borderRadius: 12, fontWeight: 600 }}>
              Calming Comfort: {patient.calming_cues || 'Deep breaths, warm tea, and family memories'}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 14 }}>
              {patient.caregiver_phone && (
                <a
                  href={`tel:${patient.caregiver_phone}`}
                  className="btn btn-primary btn-lg"
                  style={{ textDecoration: 'none' }}
                >
                  <PhoneCall size={18} /> Call Caregiver ({patient.caregiver_phone})
                </a>
              )}
              <button
                type="button"
                className="btn btn-outline btn-lg"
                onClick={() => setShowCalmModal(false)}
              >
                I Feel Better
              </button>
            </div>
          </div>
        </div>
      )}

      {lastResult && (
        <div className="card" style={{ marginBottom: 20, borderColor: 'var(--primary)', background: 'var(--surface-soft)' }}>
          <h3 style={{ margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={20} color="var(--primary)" /> Session Complete — {lastResult.accuracy_pct}% Recall
          </h3>
          {lastResult.offline ? (
            <p style={{ margin: 0 }}>{lastResult.message}</p>
          ) : (
            <div style={{ fontSize: '0.95rem' }}>
              <p style={{ margin: '4px 0' }}>
                <strong>AI Brain Decision:</strong> Difficulty adjusted to{' '}
                <strong>Level {lastResult.ai_decision?.next_difficulty}/5</strong> (
                {lastResult.ai_decision?.difficulty_action}).
              </p>
              <p style={{ margin: '4px 0' }}>
                <strong>Retest Guidance:</strong> {lastResult.ai_decision?.retest_decision?.reason}
              </p>
              {lastResult.alert_sent && (
                <p style={{ margin: '6px 0 0', color: 'var(--primary-dark)', fontWeight: 700 }}>
                  Mailtrap Family Alert dispatched ({lastResult.alert_sent.alert_type}) to{' '}
                  {lastResult.alert_sent.recipients?.join(', ')}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {showMemoryBook && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h2 style={{ marginTop: 0 }}>{labels.openMemoryBook}</h2>
          <div className="grid-3">
            {familyCards.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>No family photos added yet. Add them in Setup Mode.</p>
            ) : (
              familyCards.map((m) => (
                <div key={m.id} className="card" style={{ background: 'var(--surface-soft)', padding: 14 }}>
                  {m.photo && (
                    <img
                      src={m.photo}
                      alt={m.name}
                      referrerPolicy="no-referrer"
                      style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 10, marginBottom: 8 }}
                    />
                  )}
                  <strong style={{ fontSize: '1.1rem' }}>{m.name}</strong>
                  <div style={{ color: 'var(--primary)', fontWeight: 600 }}>{m.relation}</div>
                  <p style={{ margin: '4px 0 8px', fontSize: '0.9rem' }}>{m.note}</p>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ width: '100%' }}
                    onClick={() => playFamilyVoice(m)}
                  >
                    <Volume2 size={16} /> {m.audio_note ? 'Play Family Voice' : 'Hear Voice Note'}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeGame ? (
        <div className="card">
          <button
            type="button"
            className="btn btn-outline"
            style={{ marginBottom: 16 }}
            onClick={() => setActiveGame(null)}
          >
            <ArrowLeft size={17} /> {labels.backToGames}
          </button>
          {activeGame === 'culture' && (
            <KBCQuizGame
              title="NER Cultural & Heritage Quiz (20 Questions)"
              gameType="ner_culture"
              questions={gamePack?.culture_quiz || []}
              difficulty={difficulty}
              labels={labels}
              onComplete={handleGameComplete}
            />
          )}
          {activeGame === 'family' && (
            <FamilyMemoryGame
              familyCards={familyCards}
              difficulty={difficulty}
              onComplete={handleGameComplete}
            />
          )}
          {activeGame === 'routine' && (
            <KBCQuizGame
              title="My Daily Life Quiz (20 Questions)"
              gameType="daily_routine"
              questions={gamePack?.routine_quiz || []}
              difficulty={difficulty}
              labels={labels}
              onComplete={handleGameComplete}
            />
          )}
          {activeGame === 'pattern' && (
            <KBCQuizGame
              title="Folk Tone & Memory Quiz (20 Questions)"
              gameType="folk_pattern"
              questions={gamePack?.pattern_quiz || []}
              difficulty={difficulty}
              labels={labels}
              onComplete={handleGameComplete}
            />
          )}
        </div>
      ) : (
        <div className="grid-2">
          <div className="card">
            <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Gamepad2 size={22} color="var(--primary)" /> {labels.gamesHeading}
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button
                type="button"
                className="option-card"
                onClick={() => setActiveGame('culture')}
              >
                <span className="option-badge" style={{ background: 'var(--bg-subtle)', color: 'var(--primary-dark)', borderColor: 'transparent' }}>
                  <Compass size={18} />
                </span>
                <span>NER Cultural Quiz (20 Questions)</span>
              </button>
              <button
                type="button"
                className="option-card"
                onClick={() => setActiveGame('family')}
              >
                <span className="option-badge" style={{ background: 'var(--bg-subtle)', color: 'var(--primary-dark)', borderColor: 'transparent' }}>
                  <Users size={18} />
                </span>
                <span>Apno Ko Pehchano (Family Memory)</span>
              </button>
              <button
                type="button"
                className="option-card"
                onClick={() => setActiveGame('routine')}
              >
                <span className="option-badge" style={{ background: 'var(--bg-subtle)', color: 'var(--primary-dark)', borderColor: 'transparent' }}>
                  <Clock size={18} />
                </span>
                <span>My Daily Life Quiz (20 Questions)</span>
              </button>
              <button
                type="button"
                className="option-card"
                onClick={() => setActiveGame('pattern')}
              >
                <span className="option-badge" style={{ background: 'var(--bg-subtle)', color: 'var(--primary-dark)', borderColor: 'transparent' }}>
                  <Music size={18} />
                </span>
                <span>Folk Tone &amp; Memory Quiz (20 Questions)</span>
              </button>
            </div>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bell size={22} color="var(--accent)" /> {labels.companionHeading}
            </h2>
            <p style={{ color: 'var(--muted)', marginTop: 0 }}>
              Tap any reminder to hear it spoken gently (alarms also pop up automatically at AM/PM times):
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {routineReminders.length === 0 ? (
                <p style={{ color: 'var(--muted)' }}>No routine alarms added yet.</p>
              ) : (
                routineReminders.map((r, i) => (
                  <button
                    key={`${r.time}-${i}`}
                    type="button"
                    className="btn btn-outline"
                    style={{ justifyContent: 'space-between', textAlign: 'left' }}
                    onClick={() => speakReminder(`Gentle reminder for ${r.time}. It is time for ${r.task}.`)}
                  >
                    <span>
                      <strong>{r.time}</strong> — {r.task}
                    </span>
                    <Volume2 size={18} color="var(--primary)" />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
