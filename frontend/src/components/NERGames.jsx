import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HelpCircle, PauseCircle, Sparkles, Volume2 } from 'lucide-react';
import { speakWithProfile } from '../utils/voiceProfiles';

function playInstrumentSound(soundId) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (soundId === 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.35);
      gain.gain.setValueAtTime(0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    } else if (soundId === 1) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    } else if (soundId === 2) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
    } else {
      [0, 0.16].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1100, now + offset);
        osc.frequency.exponentialRampToValueAtTime(1550, now + offset + 0.11);
        gain.gain.setValueAtTime(0.22, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.12);
      });
    }
  } catch {
    // Ignore audio errors on restricted devices
  }
}

// Re-add OPTION_LABELS for UI visual badges
const OPTION_LABELS = ['A', 'B', 'C', 'D'];
const NATIVE_OPTION_PREFIXES = {
  English: ['Option A', 'Option B', 'Option C', 'Option D'],
  Assamese: ['বিকল্প ১', 'বিকল্প ২', 'বিকল্প ৩', 'বিকল্প ৪'],
  Nepali: ['विकल्प १', 'विकल्प २', 'विकल्प ३', 'विकल्प ४'],
  Bodo: ['थाखो १', 'थाखो २', 'थाखो ३', 'थाखो ४'],
  'Manipuri (Meiteilon)': ['অপ্সন ১', 'অপ্সন ২', 'অপ্সন ৩', 'অপ্সন ৪'],
  Khasi: ['Jingjied A', 'Jingjied B', 'Jingjied C', 'Jingjied D'],
  Mizo: ['Thlan tur A', 'Thlan tur B', 'Thlan tur C', 'Thlan tur D'],
};

const DISTRACTOR_NAMES = [
  'Rohan',
  'Ananya',
  'Bikash',
  'Mitali',
  'Pranjal',
  'Niharika',
  'Dipankar',
  'Kangkan',
];

/**
 * Reusable 20-Question KBC-Style Cognitive Quiz Engine
 * Neutral elevated Option Cards (A, B, C, D) + Distinct Cyan Helping Toolbar.
 */
export const KBCQuizGame = memo(function KBCQuizGame({
  title,
  gameType,
  questions,
  difficulty,
  labels,
  voiceProfile,
  uiLang,
  primaryLanguage,
  onComplete,
}) {
  const targetCount = gameType === 'folk_pattern' ? 5 : 8;
  const quizList = useMemo(() => (questions || []).slice(0, targetCount), [questions, targetCount]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [wrongStreak, setWrongStreak] = useState(0);
  const [maxWrong, setMaxWrong] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [autoRead, setAutoRead] = useState(false);
  const startRef = useRef(Date.now());

  const currentQ = quizList[index];

  const displayQuestion = useMemo(() => {
    if (!currentQ) return '';
    return uiLang === 'english' ? (currentQ.question_en || currentQ.question) : currentQ.question;
  }, [currentQ, uiLang]);

  const displayOptions = useMemo(() => {
    if (!currentQ) return [];
    const opts = uiLang === 'english' ? (currentQ.options_en || currentQ.options) : currentQ.options;
    return (opts || []).slice(0, 4);
  }, [currentQ, uiLang]);

  const displayHint = useMemo(() => {
    if (!currentQ) return '';
    return uiLang === 'english' ? (currentQ.hint_en || currentQ.hint) : currentQ.hint;
  }, [currentQ, uiLang]);

  const speakQuestion = useCallback(
    (qObj) => {
      if (!qObj) return;
      const qText = uiLang === 'english' ? (qObj.question_en || qObj.question) : qObj.question;
      const opts = (uiLang === 'english' ? (qObj.options_en || qObj.options) : qObj.options) || [];
      const prefixes = (uiLang !== 'english' && NATIVE_OPTION_PREFIXES[primaryLanguage])
        ? NATIVE_OPTION_PREFIXES[primaryLanguage]
        : NATIVE_OPTION_PREFIXES.English;

      // Clean emojis and extra punctuation from options for crystal-clear TTS pronunciation
      const cleanOpts = opts.slice(0, 4).map((o, i) => {
        const textStr = String(o || '').replace(/[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[↑↓→🥁🔔🐦🎶🎋🎵⛈🌿🍵🗣️🏡⏰]/gu, '').trim();
        return `${prefixes[i]}, ${textStr}`;
      });
      const optsText = cleanOpts.join('। ');

      let langCode = 'en-IN';
      if (uiLang !== 'english') {
        const langMap = {
          Assamese: 'as-IN',
          Nepali: 'ne-NP',
          Bodo: 'hi-IN',
          'Manipuri (Meiteilon)': 'bn-IN',
          Khasi: 'en-IN',
          Mizo: 'en-IN',
        };
        langCode = langMap[primaryLanguage] || 'hi-IN';
      }
      speakWithProfile(`${qText}। ${optsText}`, voiceProfile, langCode);
    },
    [primaryLanguage, uiLang, voiceProfile]
  );

  useEffect(() => {
    if (autoRead && currentQ) {
      speakQuestion(currentQ);
    }
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [autoRead, currentQ, speakQuestion]);

  const handlePlayChime = useCallback(() => {
    if (!currentQ?.tone_seq?.length) return;
    currentQ.tone_seq.forEach((soundId, idx) => {
      setTimeout(() => {
        playInstrumentSound(soundId);
      }, idx * 600);
    });
  }, [currentQ]);

  const handleChoose = useCallback(
    (optIdx) => {
      if (selectedIdx !== null || !currentQ) return;
      setSelectedIdx(optIdx);
      const isRight = optIdx === currentQ.correct_index;

      if (isRight) {
        playInstrumentSound(2);
        setScore((s) => s + 1);
        setWrongStreak(0);
      } else {
        playInstrumentSound(0);
        setWrongStreak((w) => {
          const nw = w + 1;
          setMaxWrong((m) => Math.max(m, nw));
          return nw;
        });
      }

      setTimeout(() => {
        setSelectedIdx(null);
        setShowHint(false);
        if (index + 1 >= quizList.length) {
          const total = quizList.length;
          const finalScore = isRight ? score + 1 : score;
          onComplete({
            game_type: gameType,
            accuracy_pct: Math.round((finalScore / Math.max(1, total)) * 100),
            avg_reaction_ms: Math.round((Date.now() - startRef.current) / Math.max(1, total)),
            consecutive_wrong: isRight ? maxWrong : Math.max(maxWrong, wrongStreak + 1),
            hints_used: hintsUsed,
            fatigue_reported: false,
            difficulty_played: difficulty,
          });
        } else {
          setIndex((i) => i + 1);
        }
      }, 950);
    },
    [currentQ, difficulty, gameType, hintsUsed, index, maxWrong, onComplete, quizList.length, score, selectedIdx, wrongStreak]
  );

  if (!currentQ) {
    return (
      <div style={{ textAlign: 'center', padding: 24 }}>
        <h3>No Questions Ready Yet</h3>
        <p style={{ color: 'var(--muted)' }}>
          Please save Setup Mode once so Gemini AI can generate your 8 customized questions.
        </p>
      </div>
    );
  }

  const progressPct = Math.round(((index + 1) / quizList.length) * 100);

  return (
    <div style={{ maxWidth: 740, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.3rem' }}>{title}</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: '0.92rem' }}>
            {labels?.questionLabel || 'Question'} <strong>{index + 1}</strong> {labels?.ofLabel || 'of'} <strong>{quizList.length}</strong> • {labels?.scoreLabel || 'Score'}: <strong>{score}</strong>
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() =>
            onComplete({
              game_type: gameType,
              accuracy_pct: Math.round((score / Math.max(1, index + 1)) * 100),
              avg_reaction_ms: 8500,
              consecutive_wrong: maxWrong,
              hints_used: hintsUsed,
              fatigue_reported: true,
              difficulty_played: difficulty,
            })
          }
        >
          <PauseCircle size={18} /> {labels?.restNow || 'Rest Now'}
        </button>
      </div>

      <div style={{ height: 7, background: 'var(--surface-soft)', borderRadius: 99, marginBottom: 18, overflow: 'hidden' }}>
        <div
          style={{
            height: '100%',
            width: `${progressPct}%`,
            background: 'var(--primary)',
            borderRadius: 99,
            transition: 'width 0.25s ease',
          }}
        />
      </div>

      <div className="card" style={{ background: 'var(--surface-soft)', marginBottom: 18, textAlign: 'center' }}>
        <h3 style={{ margin: '0 0 12px', fontSize: '1.25rem', lineHeight: 1.4 }}>{displayQuestion}</h3>

        {currentQ.tone_seq && (
          <button type="button" className="btn btn-help-cyan" onClick={handlePlayChime}>
            <Volume2 size={18} /> Listen to Chime
          </button>
        )}

        {showHint && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 10,
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Sparkles size={16} color="var(--primary)" /> {displayHint}
          </div>
        )}
      </div>

      {/* 4 Neutral Elevated Answer Cards — Visually Distinct from Cyan Help Buttons */}
      <div className="grid-2" style={{ marginBottom: 18 }}>
        {displayOptions.map((opt, optIdx) => {
          const isChosen = selectedIdx === optIdx;
          const isCorrect = optIdx === currentQ.correct_index;

          let stateClass = '';
          if (selectedIdx !== null) {
            if (isCorrect) stateClass = 'is-correct';
            else if (isChosen) stateClass = 'is-wrong';
          }

          return (
            <button
              key={optIdx}
              type="button"
              disabled={selectedIdx !== null}
              onClick={() => handleChoose(optIdx)}
              className={`option-card ${stateClass}`}
            >
              <span className="option-badge">{OPTION_LABELS[optIdx]}</span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>

      {/* Dedicated Helping Toolbar — Audio buttons available when English is selected */}
      <div className="help-toolbar">
        <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--primary-dark)' }}>
          Need Help?
        </span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {uiLang === 'english' && (
            <>
              <button
                type="button"
                className="btn btn-help-cyan"
                onClick={() => speakQuestion(currentQ)}
              >
                <Volume2 size={17} /> {labels?.listenQuestion || 'Listen Question'}
              </button>
              <button
                type="button"
                className="btn btn-help-cyan"
                onClick={() => setAutoRead((v) => !v)}
              >
                {autoRead ? (labels?.autoReadOn || 'Auto-Read: ON') : (labels?.autoReadOff || 'Auto-Read: OFF')}
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-help-cyan"
            disabled={showHint || selectedIdx !== null}
            onClick={() => {
              setShowHint(true);
              setHintsUsed((h) => h + 1);
            }}
          >
            <HelpCircle size={17} /> {labels?.gentleHint || 'Gentle Hint'}
          </button>
        </div>
      </div>
    </div>
  );
});

export const FamilyMemoryGame = memo(function FamilyMemoryGame({
  familyCards,
  difficulty,
  onComplete,
}) {
  const cards = useMemo(() => familyCards || [], [familyCards]);

  const [index, setIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongStreak, setWrongStreak] = useState(0);
  const [maxWrong, setMaxWrong] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showHintForCurrent, setShowHintForCurrent] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const startRef = useRef(Date.now());

  const currentCard = cards[index];

  const options = useMemo(() => {
    if (!currentCard) return [];
    const others = cards
      .filter((c) => c.id !== currentCard.id)
      .map((c) => ({ id: c.id, name: c.name }));

    const usedNames = new Set([currentCard.name.toLowerCase(), ...others.map((o) => o.name.toLowerCase())]);
    for (const dName of DISTRACTOR_NAMES) {
      if (others.length + 1 >= 4) break;
      if (!usedNames.has(dName.toLowerCase())) {
        others.push({ id: `dist_${dName}`, name: dName });
        usedNames.add(dName.toLowerCase());
      }
    }

    const combined = [{ id: currentCard.id, name: currentCard.name }, ...others.slice(0, 3)];
    for (let i = combined.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [combined[i], combined[j]] = [combined[j], combined[i]];
    }
    return combined;
  }, [cards, currentCard]);

  const handleAnswer = useCallback(
    (chosen) => {
      if (selectedId !== null) return;
      setSelectedId(chosen.id);
      const isRight = chosen.id === currentCard.id;
      if (isRight) {
        playInstrumentSound(2);
        setCorrectCount((c) => c + 1);
        setWrongStreak(0);
        setFeedback(`Yes! That is ${currentCard.name} (${currentCard.relation}).`);
      } else {
        playInstrumentSound(0);
        setWrongStreak((w) => {
          const nw = w + 1;
          setMaxWrong((m) => Math.max(m, nw));
          return nw;
        });
        setFeedback(`Gentle reminder: This is ${currentCard.name} — your ${currentCard.relation}.`);
      }

      setTimeout(() => {
        setFeedback('');
        setSelectedId(null);
        setShowHintForCurrent(false);
        if (index + 1 >= cards.length) {
          const total = cards.length;
          const finalCorrect = isRight ? correctCount + 1 : correctCount;
          onComplete({
            game_type: 'family_memory',
            accuracy_pct: Math.round((finalCorrect / total) * 100),
            avg_reaction_ms: Math.round((Date.now() - startRef.current) / total),
            consecutive_wrong: isRight ? maxWrong : Math.max(maxWrong, wrongStreak + 1),
            hints_used: hintsUsed,
            fatigue_reported: false,
            difficulty_played: difficulty,
          });
        } else {
          setIndex((i) => i + 1);
        }
      }, 1100);
    },
    [cards.length, correctCount, currentCard, difficulty, hintsUsed, index, maxWrong, onComplete, selectedId, wrongStreak]
  );

  if (!currentCard) {
    return (
      <div style={{ textAlign: 'center', padding: 24 }}>
        <h3>No Family Photos Uploaded Yet</h3>
        <p style={{ color: 'var(--muted)' }}>
          Please add family member photos in Setup Mode to play this personalized memory game.
        </p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', textAlign: 'center' }}>
      <h2 style={{ margin: '0 0 4px', fontSize: '1.3rem' }}>Apno Ko Pehchano (Family Memory)</h2>
      <p style={{ color: 'var(--muted)', marginTop: 0, fontSize: '0.92rem' }}>
        Who is this loved one? • Person {index + 1} of {cards.length}
      </p>

      <div className="card" style={{ marginBottom: 18, background: 'var(--surface-soft)' }}>
        {currentCard.photo ? (
          <img
            src={currentCard.photo}
            alt="Guess this family member"
            referrerPolicy="no-referrer"
            style={{
              width: 220,
              height: 220,
              objectFit: 'contain',
              background: 'var(--surface, #f8fafc)',
              borderRadius: 14,
              marginBottom: 12,
              margin: '0 auto',
              display: 'block',
            }}
          />
        ) : (
          <div style={{ fontSize: '3.5rem', marginBottom: 8 }}>👤</div>
        )}
        {showHintForCurrent ? (
          <div style={{ marginTop: 6, color: 'var(--primary)', fontWeight: 600 }}>
            Hint: Your {currentCard.relation}{currentCard.note ? ` — "${currentCard.note}"` : ''}
          </div>
        ) : (
          <div style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>
            Select option A, B, C, or D below
          </div>
        )}
      </div>

      {feedback && (
        <div style={{ background: 'var(--bg-subtle)', padding: 12, borderRadius: 10, marginBottom: 14, fontWeight: 600 }}>
          {feedback}
        </div>
      )}

      {/* 4 Neutral Option Cards */}
      <div className="grid-2" style={{ marginBottom: 16 }}>
        {options.map((opt, optIdx) => {
          let stateClass = '';
          if (selectedId !== null) {
            if (opt.id === currentCard.id) stateClass = 'is-correct';
            else if (opt.id === selectedId) stateClass = 'is-wrong';
          }
          return (
            <button
              key={opt.id}
              type="button"
              disabled={selectedId !== null}
              className={`option-card ${stateClass}`}
              onClick={() => handleAnswer(opt)}
            >
              <span className="option-badge">{OPTION_LABELS[optIdx]}</span>
              <span>{opt.name}</span>
            </button>
          );
        })}
      </div>

      {/* Cyan Helping Button */}
      <div className="help-toolbar" style={{ justifyContent: 'center' }}>
        <button
          type="button"
          className="btn btn-help-cyan"
          onClick={() => {
            if (!showHintForCurrent) {
              setShowHintForCurrent(true);
              setHintsUsed((h) => h + 1);
            }
          }}
        >
          <HelpCircle size={18} /> Show Gentle Hint (Relation &amp; Note)
        </button>
      </div>
    </div>
  );
});
