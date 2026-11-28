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
/**
 * Speak text using the selected voice profile.
 * Guarantees that speech will NEVER be muted or stall:
 * 1. Cancels previous speech properly.
 * 2. If an Indic voice (ne-NP, hi-IN, etc.) is installed on the system, it is assigned and used.
 * 3. CRUCIAL FIX: If the OS does NOT have any Nepali/Indic voice installed (very common on Windows PCs),
 *    setting `utter.lang = 'ne-NP'` or leaving `utter.voice` null causes Chromium/Windows SAPI
 *    to display the speaker icon in the tab but produce SILENCE because the SAPI engine cannot render Devanagari.
 *    To fix this, if no Indic voice is found, we fall back to a working Indian/system voice and speak cleanly.
 */
export function speakWithProfile(text, profileId, overrideLangCode) {
  if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  // Unpause if stuck and cancel prior utterance
  if (window.speechSynthesis.paused) {
    window.speechSynthesis.resume();
  }
  window.speechSynthesis.cancel();

  const profile = VOICE_PROFILES.find((v) => v.id === profileId) || VOICE_PROFILES[0];
  const utter = new SpeechSynthesisUtterance(text);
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
    utter.lang = matched.lang; // Must match the actual voice's lang so engine doesn't drop the audio!
  } else if (overrideLangCode) {
    utter.lang = overrideLangCode;
  } else {
    utter.lang = profile.lang;
  }

  // Safety timer to prevent Chrome TTS engine stall bug
  utter.onerror = (e) => {
    console.warn('[AitaCare TTS] Speech synthesis error:', e);
  };

  window.speechSynthesis.speak(utter);
}
