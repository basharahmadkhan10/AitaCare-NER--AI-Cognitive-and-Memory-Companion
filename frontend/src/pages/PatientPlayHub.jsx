import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Gamepad2,
  Heart,
  Lock,
  Music,
  PhoneCall,
  Play,
  Sparkles,
  Users,
  Volume2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { submitGameSessionSmart } from '../services/api';
import { formatReminderSpeech, getPatientLabels, translateRoutineTask } from '../utils/nerTranslations';
import { getSavedVoiceProfileId, speakWithProfile } from '../utils/voiceProfiles';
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
  const [roundResults, setRoundResults] = useState({});
  const [stepTransition, setStepTransition] = useState(null);
  const [submittingFull, setSubmittingFull] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [showMemoryBook, setShowMemoryBook] = useState(false);
  const [showCalmModal, setShowCalmModal] = useState(false);
  const [activeAlarm, setActiveAlarm] = useState(null);
  const [uiLang, setUiLang] = useState(() => localStorage.getItem('aitacare_ui_lang') || 'native'); // 'native' | 'english'
  const triggeredAlarmsRef = useRef(new Set());

  const handleUiLangChange = useCallback((mode) => {
    setUiLang(mode);
    localStorage.setItem('aitacare_ui_lang', mode);
  }, []);

  const labels = useMemo(
    () => getPatientLabels(uiLang === 'english' ? 'English' : patient?.primary_language),
    [patient?.primary_language, uiLang]
  );

  const voiceProfile = useMemo(
    () => getSavedVoiceProfileId(patient?.voice_profile),
    [patient?.voice_profile]
  );

  const speakReminder = useCallback(
    (text, forceLang) => {
      const langMode = forceLang || uiLang;
      let langCode;
      if (langMode === 'english') {
        langCode = 'en-IN';
      } else {
        const langMap = {
          Assamese: 'as-IN',
          Nepali: 'ne-NP',
          Bodo: 'hi-IN',
          'Manipuri (Meiteilon)': 'bn-IN',
          Khasi: 'en-IN',
          Mizo: 'en-IN',
        };
        // If patient chosen language is mapped, use it; otherwise fallback to Hindi for Indic scripts
        langCode = langMap[patient?.primary_language] || 'hi-IN';
      }
      speakWithProfile(text, voiceProfile, langCode);
    },
    [patient?.primary_language, uiLang, voiceProfile]
  );

  const playRoutineAudio = useCallback(
    (item) => {
      // In English mode: speaks standard clear English reminder
      // In Native mode: plays personal recorded voice if available
      if (item.audio_note) {
        const audio = new Audio(item.audio_note);
        audio.play().catch(() => {});
      } else if (uiLang === 'english') {
        const speechText = `Gentle reminder for ${item.time}. It is time for ${item.task}.`;
        speakWithProfile(speechText, voiceProfile, 'en-IN');
      }
    },
    [uiLang, voiceProfile]
  );

  const routineReminders = useMemo(
    () => patient?.daily_routine || gamePack?.routine_steps || [],
    [gamePack, patient]
  );
  const familyCards = useMemo(
    () => patient?.family_members || gamePack?.family_cards || [],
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
            playRoutineAudio(item);
            break;
          }
        }
      }
    };
    checkAlarms();
    const timer = setInterval(checkAlarms, 20000);
    return () => clearInterval(timer);
  }, [playRoutineAudio, routineReminders]);

  const playFamilyVoice = useCallback(
    (member) => {
      if (member.audio_note) {
        const audio = new Audio(member.audio_note);
        audio.play().catch(() => { });
      } else {
        speakReminder(`This is ${member.name}, your ${member.relation}. ${member.note || ''}`);
      }
    },
    [speakReminder]
  );

  const trainingSequence = useMemo(() => {
    const seq = ['culture'];
    if (familyCards.length > 0) seq.push('family');
    seq.push('routine', 'pattern');
    return seq;
  }, [familyCards.length]);

  const gameMeta = useMemo(
    () => ({
      culture: { title: labels.cultureGameTitle, icon: Compass, type: 'ner_culture' },
      family: { title: labels.familyGameTitle, icon: Users, type: 'family_recognition' },
      routine: { title: labels.routineGameTitle, icon: Clock, type: 'daily_routine' },
      pattern: { title: labels.patternGameTitle, icon: Music, type: 'folk_pattern' },
    }),
    [labels]
  );

  const nextPendingGame = useMemo(
    () => trainingSequence.find((key) => !roundResults[key]) || trainingSequence[0],
    [trainingSequence, roundResults]
  );

  const handleGameComplete = useCallback(
    async (payload) => {
      const finishedKey = activeGame;
      setActiveGame(null);
      if (!finishedKey) return;

      const updatedResults = { ...roundResults, [finishedKey]: payload };
      setRoundResults(updatedResults);

      const remainingGame = trainingSequence.find((k) => !updatedResults[k]);
      if (remainingGame) {
        setStepTransition({
          finishedKey,
          finishedScore: payload.accuracy_pct,
          completedCount: Object.keys(updatedResults).length,
          totalCount: trainingSequence.length,
          nextKey: remainingGame,
        });
        return;
      }

      // All mandatory games completed — compute combined fair average across all domains
      setStepTransition(null);
      setSubmittingFull(true);
      const allPayloads = trainingSequence.map((k) => updatedResults[k]);
      const avgAccuracy = Math.round(
        allPayloads.reduce((acc, item) => acc + Number(item.accuracy_pct || 0), 0) / allPayloads.length
      );
      const avgReactionMs = Math.round(
        allPayloads.reduce((acc, item) => acc + Number(item.avg_reaction_ms || 4000), 0) / allPayloads.length
      );
      const maxWrong = Math.max(...allPayloads.map((item) => Number(item.consecutive_wrong || 0)));
      const totalHints = allPayloads.reduce((acc, item) => acc + Number(item.hints_used || 0), 0);
      const anyFatigue = allPayloads.some((item) => Boolean(item.fatigue_reported));

      const domainScores = {};
      trainingSequence.forEach((k) => {
        domainScores[gameMeta[k].type] = Math.round(Number(updatedResults[k].accuracy_pct || 0));
      });

      const combinedPayload = {
        game_type: 'full_cognitive_training',
        accuracy_pct: avgAccuracy,
        avg_reaction_ms: avgReactionMs,
        consecutive_wrong: maxWrong,
        hints_used: totalHints,
        fatigue_reported: anyFatigue,
        difficulty_played: difficulty,
        domain_scores: domainScores,
      };

      const res = await submitGameSessionSmart(combinedPayload);
      setSubmittingFull(false);
      setRoundResults({});
      await refreshPendingCount();

      if (res.queuedOffline) {
        setLastResult({
          offline: true,
          accuracy_pct: avgAccuracy,
          domain_scores: domainScores,
          message: 'All 4 domains saved offline safely! Will sync to AI & family alerts when internet returns.',
        });
      } else {
        setLastResult({
          offline: false,
          accuracy_pct: avgAccuracy,
          domain_scores: domainScores,
          avg_reaction_sec: (avgReactionMs / 1000).toFixed(1),
          ai_decision: res.data.ai_decision,
          alert_sent: res.data.alert_sent,
        });
        refreshPatientData();
      }
    },
    [activeGame, difficulty, gameMeta, refreshPatientData, refreshPendingCount, roundResults, trainingSequence]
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
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            {patient.primary_language && patient.primary_language !== 'English' && (
              <div style={{ display: 'flex', background: 'rgba(255,255,255,0.2)', borderRadius: 999, padding: 3 }}>
                <button
                  type="button"
                  onClick={() => handleUiLangChange('native')}
                  style={{
                    border: 'none',
                    borderRadius: 999,
                    padding: '6px 12px',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    background: uiLang === 'native' ? '#fff' : 'transparent',
                    color: uiLang === 'native' ? 'var(--primary-dark)' : '#fff',
                  }}
                >
                  {patient.primary_language}
                </button>
                <button
                  type="button"
                  onClick={() => handleUiLangChange('english')}
                  style={{
                    border: 'none',
                    borderRadius: 999,
                    padding: '6px 12px',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    background: uiLang === 'english' ? '#fff' : 'transparent',
                    color: uiLang === 'english' ? 'var(--primary-dark)' : '#fff',
                  }}
                >
                  English
                </button>
              </div>
            )}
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
            <p style={{ fontSize: '1.15rem', marginBottom: 18 }}>
              {uiLang === 'english' ? activeAlarm.task : translateRoutineTask(activeAlarm.task, patient?.primary_language)}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => setActiveAlarm(null)}
              >
                Okay, Got It
              </button>
              {(uiLang === 'english' || activeAlarm.audio_note) && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => playRoutineAudio(activeAlarm)}
                >
                  <Volume2 size={18} /> Repeat
                </button>
              )}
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={20} color="var(--primary)" /> Session Outcome — {lastResult.accuracy_pct}% Recall
            </h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {!lastResult.offline && lastResult.ai_decision?.outcome_verdict && (
                <span className="badge badge-mild" style={{ fontSize: '0.88rem' }}>
                  {lastResult.ai_decision.outcome_verdict}
                </span>
              )}
              {!lastResult.offline && lastResult.ai_decision?.previous_difficulty != null &&
               lastResult.ai_decision?.next_difficulty != null &&
               lastResult.ai_decision.previous_difficulty !== lastResult.ai_decision.next_difficulty && (
                <span style={{
                  background: lastResult.ai_decision.next_difficulty > lastResult.ai_decision.previous_difficulty
                    ? 'linear-gradient(135deg,#06c97a,#04a862)' : 'linear-gradient(135deg,#f59e0b,#d97706)',
                  color: '#fff', borderRadius: 20, padding: '3px 12px', fontSize: '0.82rem', fontWeight: 700,
                }}>
                  Level {lastResult.ai_decision.previous_difficulty} →{' '}
                  Level {lastResult.ai_decision.next_difficulty}{' '}
                  {lastResult.ai_decision.next_difficulty > lastResult.ai_decision.previous_difficulty ? '↑ Harder!' : '↓ Easier'}
                </span>
              )}
            </div>
          </div>
          {lastResult.offline ? (
            <p style={{ margin: 0 }}>{lastResult.message}</p>
          ) : (
            <div>
              <div className="grid-3" style={{ gap: 12 }}>
                <div style={{ background: 'var(--surface)', padding: 12, borderRadius: 10, border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Response &amp; Level</div>
                  <div style={{ fontWeight: 700, marginTop: 2 }}>
                    {lastResult.avg_reaction_sec}s / question • Next Level {lastResult.ai_decision?.next_difficulty}/5
                  </div>
                </div>
                <div style={{ background: 'var(--surface)', padding: 12, borderRadius: 10, border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>3-Test Evaluation</div>
                  <div style={{ fontWeight: 700, marginTop: 2 }}>
                    {lastResult.ai_decision?.updated_criticality_tier || 'Evaluating'} • {lastResult.ai_decision?.day_wise_summary?.trend_label || 'Baseline'}
                  </div>
                </div>
                <div style={{ background: 'var(--surface)', padding: 12, borderRadius: 10, border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Next Care Step</div>
                  <div style={{ fontSize: '0.88rem', marginTop: 2 }}>
                    {lastResult.ai_decision?.retest_decision?.reason}
                  </div>
                </div>
              </div>
              {lastResult.domain_scores && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  {Object.entries(lastResult.domain_scores).map(([domain, score]) => (
                    <span key={domain} className="badge" style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}>
                      {domain.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}: <strong>{score}%</strong>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
          {lastResult.alert_sent && (
            <p style={{ margin: '10px 0 0', color: 'var(--primary-dark)', fontWeight: 700, fontSize: '0.9rem' }}>
              Family Email Alert sent ({lastResult.alert_sent.alert_type}) to {lastResult.alert_sent.recipients?.join(', ')}
            </p>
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
                <div key={m.id} className="card" style={{ background: 'var(--surface-soft)', padding: 14, overflow: 'hidden' }}>
                  {m.photo && (
                    <img
                      src={m.photo}
                      alt={m.name}
                      referrerPolicy="no-referrer"
                      style={{
                        width: '100%',
                        height: 200,
                        maxHeight: 200,
                        objectFit: 'contain',
                        background: 'var(--surface, #f1f5f9)',
                        borderRadius: 12,
                        marginBottom: 10,
                        display: 'block',
                      }}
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

      {stepTransition ? (
        <div className="card" style={{ textAlign: 'center', padding: 32, borderColor: 'var(--primary)', marginBottom: 20 }}>
          <CheckCircle2 size={44} color="#10b981" style={{ marginBottom: 10 }} />
          <h2 style={{ margin: '0 0 8px' }}>
            Step {stepTransition.completedCount} of {stepTransition.totalCount} Complete! ({stepTransition.finishedScore}% Recall)
          </h2>
          <p style={{ color: 'var(--muted)', maxWidth: 520, margin: '0 auto 20px' }}>
            Great job! Complete all {stepTransition.totalCount} guided activities so the AI can calculate your fair combined cognitive score.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={() => {
                const next = stepTransition.nextKey;
                setStepTransition(null);
                setActiveGame(next);
              }}
            >
              <Play size={18} /> Continue to Step {stepTransition.completedCount + 1}: {gameMeta[stepTransition.nextKey]?.title}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-lg"
              onClick={() => setStepTransition(null)}
            >
              Pause for Rest
            </button>
          </div>
        </div>
      ) : activeGame ? (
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
              title={labels.cultureGameTitle}
              gameType="ner_culture"
              questions={gamePack?.culture_quiz || []}
              difficulty={difficulty}
              labels={labels}
              voiceProfile={voiceProfile}
              uiLang={uiLang}
              primaryLanguage={patient.primary_language}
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
              title={labels.routineGameTitle}
              gameType="daily_routine"
              questions={gamePack?.routine_quiz || []}
              difficulty={difficulty}
              labels={labels}
              voiceProfile={voiceProfile}
              uiLang={uiLang}
              primaryLanguage={patient.primary_language}
              onComplete={handleGameComplete}
            />
          )}
          {activeGame === 'pattern' && (
            <KBCQuizGame
              title={labels.patternGameTitle}
              gameType="folk_pattern"
              questions={gamePack?.pattern_quiz || []}
              difficulty={difficulty}
              labels={labels}
              voiceProfile={voiceProfile}
              uiLang={uiLang}
              primaryLanguage={patient.primary_language}
              onComplete={handleGameComplete}
            />
          )}
        </div>
      ) : (
        <div className="grid-2">
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Gamepad2 size={22} color="var(--primary)" /> {labels.gamesHeading}
              </h2>
              <span className="badge badge-mild">
                {Object.keys(roundResults).length} / {trainingSequence.length} Done
              </span>
            </div>

            <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginTop: 0, marginBottom: 14 }}>
              All {trainingSequence.length} domains are played in order for a fair combined cognitive assessment.
            </p>

            <button
              type="button"
              className="btn btn-primary btn-lg"
              style={{ width: '100%', marginBottom: 16, justifyContent: 'center' }}
              disabled={submittingFull}
              onClick={() => setActiveGame(nextPendingGame)}
            >
              <Play size={18} />{' '}
              {submittingFull
                ? 'Calculating Combined AI Score...'
                : Object.keys(roundResults).length === 0
                ? `Start Daily Training (1 of ${trainingSequence.length})`
                : `Resume Step ${trainingSequence.indexOf(nextPendingGame) + 1} of ${trainingSequence.length}: ${gameMeta[nextPendingGame]?.title}`}
            </button>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {trainingSequence.map((key, idx) => {
                const meta = gameMeta[key];
                const Icon = meta.icon;
                const donePayload = roundResults[key];
                const isNext = key === nextPendingGame;
                const isLocked = !donePayload && !isNext;
                return (
                  <button
                    key={key}
                    type="button"
                    className="option-card"
                    disabled={isLocked || Boolean(donePayload)}
                    style={{
                      opacity: isLocked ? 0.55 : 1,
                      cursor: isNext ? 'pointer' : 'default',
                      borderColor: isNext ? 'var(--primary)' : donePayload ? '#10b981' : 'var(--border)',
                      justifyContent: 'space-between',
                    }}
                    onClick={() => isNext && setActiveGame(key)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span
                        className="option-badge"
                        style={{
                          background: donePayload ? '#ecfdf5' : 'var(--bg-subtle)',
                          color: donePayload ? '#059669' : 'var(--primary-dark)',
                          borderColor: 'transparent',
                        }}
                      >
                        {donePayload ? <CheckCircle2 size={18} /> : isLocked ? <Lock size={16} /> : <Icon size={18} />}
                      </span>
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--muted)' }}>
                          STEP {idx + 1} OF {trainingSequence.length}
                        </div>
                        <div>{meta.title}</div>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: donePayload ? '#059669' : isNext ? 'var(--primary)' : 'var(--muted)' }}>
                      {donePayload ? `${donePayload.accuracy_pct}% ✓` : isNext ? 'Next ▶' : 'Locked'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Bell size={22} color="var(--accent)" /> {labels.companionHeading}
              </h2>
            </div>
            <p style={{ color: 'var(--muted)', marginTop: 0 }}>
              {uiLang === 'english'
                ? 'Tap any reminder to hear audio prompt (alarms also pop up automatically):'
                : 'Daily routine schedule for the patient (switch to English above to enable audio read-aloud):'}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {routineReminders.length === 0 ? (
                <p style={{ color: 'var(--muted)' }}>No routine alarms added yet.</p>
              ) : (
                routineReminders.map((r, i) => {
                  const hasAudio = uiLang === 'english' || Boolean(r.audio_note);
                  return (
                    <button
                      key={`${r.time}-${i}`}
                      type="button"
                      className="btn btn-outline"
                      style={{ justifyContent: 'space-between', textAlign: 'left', cursor: hasAudio ? 'pointer' : 'default' }}
                      onClick={() => hasAudio && playRoutineAudio(r)}
                    >
                      <span>
                        <strong>{r.time}</strong> — {uiLang === 'english' ? r.task : translateRoutineTask(r.task, patient?.primary_language)}
                        {r.audio_note && (
                          <span className="badge badge-online" style={{ marginLeft: 8 }}>Voice</span>
                        )}
                      </span>
                      {hasAudio && (
                        <Volume2 size={18} color="var(--primary)" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
