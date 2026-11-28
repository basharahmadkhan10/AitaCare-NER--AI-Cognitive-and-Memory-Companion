/**
 * 3 Distinct Voice & Accent Profiles for Elder-Friendly Speech Synthesis
 * (100% free & unlimited via browser Web Speech API).
 */
export const VOICE_PROFILES = [
  {
    id: 'indian_calm',
    label: 'Indian Accent — Calm & Warm',
    lang: 'en-IN',
    pitch: 1.0,
    rate: 0.84,
    keywords: ['en-in', 'india', 'ravi', 'prabhat', 'neerja', 'heera', 'lekha'],
  },
  {
    id: 'british_gentle',
    label: 'British Accent — Clear & Gentle',
    lang: 'en-GB',
    pitch: 1.06,
    rate: 0.82,
    keywords: ['en-gb', 'uk', 'british', 'george', 'hazel', 'sonia', 'libby', 'daniel'],
  },
  {
    id: 'deep_slow',
    label: 'Deep Relaxed — Extra Slow Pace',
    lang: 'en-US',
    pitch: 0.78,
    rate: 0.76,
    keywords: ['en-us', 'david', 'mark', 'alex', 'zira', 'us'],
  },
];

// Preload browser voices asynchronously when supported
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

export function getSavedVoiceProfileId(patientVoice) {
  const saved = patientVoice || localStorage.getItem('aitacare_voice_profile');
  if (VOICE_PROFILES.some((v) => v.id === saved)) return saved;
  return 'indian_calm';
}

export function speakWithProfile(text, profileId, overrideLangCode) {
  if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();

  const profile = VOICE_PROFILES.find((v) => v.id === profileId) || VOICE_PROFILES[0];
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = overrideLangCode || profile.lang;
  utter.pitch = profile.pitch;
  utter.rate = profile.rate;

  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length > 0) {
    let matched = null;
    if (overrideLangCode) {
      const prefix = overrideLangCode.toLowerCase().split('-')[0];
      matched =
        voices.find((v) => v.lang.toLowerCase() === overrideLangCode.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
        // Devanagari fallback (Hindi voice reads Nepali script cleanly on Windows/Android)
        (prefix === 'ne' ? voices.find((v) => v.lang.toLowerCase().startsWith('hi')) : null);
    }
    if (!matched) {
      matched =
        voices.find((v) =>
          profile.keywords.some((kw) => `${v.name} ${v.lang}`.toLowerCase().includes(kw))
        ) || voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    }
    if (matched) utter.voice = matched;
  }

  window.speechSynthesis.speak(utter);
}
