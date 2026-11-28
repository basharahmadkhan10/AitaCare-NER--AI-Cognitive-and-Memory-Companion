/**
 * 3 Distinct Voice & Accent Profiles for Elder-Friendly Speech Synthesis
 * (100% free & unlimited via browser Web Speech API).
 *
 * Native language fallback chain for reminders:
 *   1. Exact native voice (ne-NP, as-IN, etc.) if device has it
 *   2. Script-based fallback (Hindi hi-IN for Devanagari; Bengali bn-IN for Meitei/Bodo)
 *   3. Any Indian English (en-IN) — patient still hears the native-language words
 *   4. Any English voice as last resort
 */
export const VOICE_PROFILES = [
  {
    id: 'indian_calm',
    label: 'Indian Accent – Calm & Warm',
    lang: 'en-IN',
    pitch: 1.0,
    rate: 0.84,
    keywords: ['en-in', 'india', 'ravi', 'prabhat', 'neerja', 'heera', 'lekha'],
  },
  {
    id: 'british_gentle',
    label: 'British Accent – Clear & Gentle',
    lang: 'en-GB',
    pitch: 1.06,
    rate: 0.82,
    keywords: ['en-gb', 'uk', 'british', 'george', 'hazel', 'sonia', 'libby', 'daniel'],
  },
  {
    id: 'deep_slow',
    label: 'Deep Relaxed – Extra Slow Pace',
    lang: 'en-US',
    pitch: 0.78,
    rate: 0.76,
    keywords: ['en-us', 'david', 'mark', 'alex', 'zira', 'us'],
  },
];

// Script-based fallback map — when exact native voice is unavailable,
// use a voice that can read the same script/Unicode block cleanly.
const NATIVE_FALLBACK_CHAIN = {
  'ne': ['ne', 'hi'],               // Nepali -> Hindi (Devanagari script)
  'as': ['as', 'bn', 'hi'],         // Assamese -> Bengali -> Hindi
  'bn': ['bn', 'as', 'hi'],         // Bengali/Meitei
  'hi': ['hi'],                     // Hindi
  'bo': ['hi'],                     // Bodo -> Hindi
};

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

/**
 * Speak text using the selected voice profile.
 * @param {string} text - Text to speak
 * @param {string} profileId - One of the VOICE_PROFILES ids
 * @param {string|null} overrideLangCode - BCP-47 code for native language (e.g. 'ne-NP', 'as-IN')
 *
 * Voice selection priority:
 *   1. Exact match for overrideLangCode (e.g. ne-NP)
 *   2. Script-family fallback voices (hi-IN for Nepali Devanagari, bn-IN for Assamese, etc.)
 *   3. Profile keyword match (english-accented voices from VOICE_PROFILES)
 *   4. Any English voice (last resort — text still sounds native even with English accent)
 */
// Active utterance reference to prevent Chromium garbage collection bug (which causes "interrupted" error)
let activeUtterance = null;

export function speakWithProfile(text, profileId, overrideLangCode) {
  if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  // Unpause if stuck
  if (window.speechSynthesis.paused) {
    window.speechSynthesis.resume();
  }

  // Cancel prior utterance
  window.speechSynthesis.cancel();

  // Clean special punctuation like '।', emojis, or symbols that crash or confuse certain SAPI speech engines
  const cleanedText = String(text)
    .replace(/[।]/g, '. ')
    .replace(/[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[↑↓→🥁🔔🐦🎶🎋🎵⛈🌿🍵🗣️🏡⏰]/gu, '')
    .trim();

  if (!cleanedText) return;

  const profile = VOICE_PROFILES.find((v) => v.id === profileId) || VOICE_PROFILES[0];
  const utter = new SpeechSynthesisUtterance(cleanedText);
  utter.pitch = profile.pitch;
  utter.rate = profile.rate;

  const voices = window.speechSynthesis.getVoices() || [];
  let matched = null;

  if (overrideLangCode && voices.length > 0) {
    const prefix = overrideLangCode.toLowerCase().split('-')[0];

    // Step 1: Exact language match (e.g. 'ne-NP', 'as-IN')
    matched = voices.find((v) => v.lang.toLowerCase() === overrideLangCode.toLowerCase());

    // Step 2: Language prefix match (e.g. 'ne-*')
    if (!matched) {
      matched = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    }

    // Step 3: Script-family fallback (e.g. Hindi 'hi-IN' for Nepali, 'bn-IN' for Assamese)
    if (!matched) {
      const chain = NATIVE_FALLBACK_CHAIN[prefix] || ['hi', 'bn'];
      for (const fallbackPrefix of chain) {
        matched = voices.find((v) => v.lang.toLowerCase().startsWith(fallbackPrefix));
        if (matched) break;
      }
    }

    // Step 4: Any Indian voice on the device (e.g. Microsoft Heera, Google हिन्दी, etc.)
    if (!matched) {
      matched = voices.find((v) =>
        v.lang.toLowerCase().includes('in') ||
        v.name.toLowerCase().includes('india') ||
        v.name.toLowerCase().includes('hindi')
      );
    }
  }

  // Step 5: Fallback to profile voice or default available voice
  if (!matched && voices.length > 0) {
    matched =
      voices.find((v) =>
        profile.keywords.some((kw) => `${v.name} ${v.lang}`.toLowerCase().includes(kw))
      ) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
      voices.find((v) => v.default) ||
      voices[0];
  }

  if (matched) {
    utter.voice = matched;
    utter.lang = matched.lang;
  } else if (overrideLangCode) {
    utter.lang = overrideLangCode;
  } else {
    utter.lang = profile.lang;
  }

  // Prevent Garbage Collection cutting off speech midway in Chrome ("interrupted" error)
  activeUtterance = utter;

  utter.onend = () => {
    activeUtterance = null;
  };

  utter.onerror = (e) => {
    // 'interrupted' or 'canceled' are standard when user clicks another action or pauses
    if (e.error !== 'interrupted' && e.error !== 'canceled') {
      console.warn('[AitaCare TTS] Speech synthesis notice:', e.error);
    }
    activeUtterance = null;
  };

  // Small 40ms delay before speak ensures Chrome finishes cancel() and audio hardware initializes cleanly
  setTimeout(() => {
    try {
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore
    }
  }, 40);
}
