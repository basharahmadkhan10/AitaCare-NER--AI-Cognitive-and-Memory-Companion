/**
 * 4 Male/Female Accent Voice Profiles for Elder-Friendly Speech Synthesis.
 * Caregivers can switch profiles directly from Caregiver Dashboard.
 */
export const VOICE_PROFILES = [
  {
    id: 'indian_female_calm',
    label: 'Indian Female — Calm & Warm',
    lang: 'en-IN',
    pitch: 1.08,
    rate: 0.84,
    keywords: ['neerja', 'heera', 'lekha', 'veena', 'female', 'woman', 'en-in', 'hi-in'],
  },
  {
    id: 'indian_male_warm',
    label: 'Indian Male — Steady & Clear',
    lang: 'en-IN',
    pitch: 0.86,
    rate: 0.85,
    keywords: ['prabhat', 'ravi', 'hemant', 'male', 'man', 'en-in'],
  },
  {
    id: 'british_female_soft',
    label: 'British Female — Soft & Slow',
    lang: 'en-GB',
    pitch: 1.05,
    rate: 0.8,
    keywords: ['libby', 'sonia', 'hazel', 'serena', 'kate', 'en-gb'],
  },
  {
    id: 'neutral_male_deep',
    label: 'Neutral Male — Deep & Slow',
    lang: 'en-US',
    pitch: 0.82,
    rate: 0.82,
    keywords: ['daniel', 'george', 'david', 'mark', 'alex', 'en-gb', 'en-us'],
  },
];

export function getSavedVoiceProfileId(patientVoice) {
  return patientVoice || localStorage.getItem('aitacare_voice_profile') || 'indian_female_calm';
}

export function speakWithProfile(text, profileId, overrideLangCode) {
  if (!text || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();

  const profile = VOICE_PROFILES.find((v) => v.id === profileId) || VOICE_PROFILES[0];
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = overrideLangCode || profile.lang;
  utter.pitch = profile.pitch;
  utter.rate = profile.rate;

  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length > 0) {
    const matched =
      voices.find((v) =>
        profile.keywords.some((kw) => `${v.name} ${v.lang}`.toLowerCase().includes(kw))
      ) || voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (matched) utter.voice = matched;
  }

  window.speechSynthesis.speak(utter);
}
