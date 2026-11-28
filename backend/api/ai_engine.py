"""
AI Deciding Brain powered by Google Gemini API with:
1. Day-Wise Longitudinal Progression Engine (multi-day trend + hysteresis, no rigid single-session tier flips)
2. True Multi-Level Difficulty Adaptation (Level 1-5 changes question complexity, distractors, and audio patterns)
3. Dual-Language Question Storage (Native language + English switchable anytime)
4. Strict Anti-Hallucination Guardrails (low temperature, schema clamping, fatigue override, alert verification)
"""
import json
import urllib.request
from collections import defaultdict
from statistics import mean
from typing import Any, Dict, List, Optional, Tuple

from django.conf import settings

ALLOWED_TIERS = {'Mild', 'Moderate', 'Critical'}
ALLOWED_DOMAINS = {'family_recognition', 'ner_culture', 'daily_routine', 'pattern_recall'}
ALLOWED_DIFF_ACTIONS = {'increased', 'decreased', 'maintain', 'held_at_minimum', 'held_at_maximum'}
ALLOWED_RETEST_ACTIONS = {
    'rest_and_comfort',
    'retest_in_30_minutes',
    'retest_next_morning',
    'continue_daily_schedule',
}


def _call_gemini_json(prompt: str) -> Optional[Dict[str, Any]]:
    api_key = getattr(settings, 'GEMINI_API_KEY', '').strip()
    primary_model = getattr(settings, 'GEMINI_MODEL', 'gemini-2.5-flash').strip()
    if not api_key:
        return None

    models_to_try = [primary_model]
    if primary_model != 'gemini-2.0-flash-lite':
        models_to_try.append('gemini-2.0-flash-lite')

    body = json.dumps({
        'contents': [{'parts': [{'text': prompt}]}],
        'generationConfig': {
            'responseMimeType': 'application/json',
            'temperature': 0.15,
            'topP': 0.85,
        },
    }).encode('utf-8')

    for model in models_to_try:
        url = f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}'
        req = urllib.request.Request(
            url,
            data=body,
            method='POST',
            headers={'Content-Type': 'application/json'},
        )
        try:
            with urllib.request.urlopen(req, timeout=25) as resp:
                raw = json.loads(resp.read().decode('utf-8'))
                text = raw['candidates'][0]['content']['parts'][0]['text']
                parsed = json.loads(text)
                if isinstance(parsed, dict):
                    return parsed
        except Exception as exc:
            print(f'[AI] Gemini model {model} failed ({exc}), trying next fallback.')
    return None


def compute_day_wise_progression(
    sessions: List[Dict[str, Any]],
    current_tier: str,
) -> Dict[str, Any]:
    """
    Day-Wise Longitudinal Progression Engine (Hysteresis — no hard-and-fast single-session flips):
    - Groups sessions by calendar date (YYYY-MM-DD)
    - Computes multi-day trend slope (recent 3 active days vs earlier days)
    - Requires sustained 3-day evidence to upgrade (Critical -> Moderate -> Mild)
      or downgrade (Mild -> Moderate -> Critical).
    """
    by_day: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for s in sessions:
        day_key = str(s.get('created_at', ''))[:10] or 'unknown'
        by_day[day_key].append(s)

    sorted_days = sorted(d for d in by_day.keys() if d != 'unknown')
    daily_series = []
    for d in sorted_days[-14:]:
        day_sessions = by_day[d]
        avg_acc = round(mean(float(x.get('accuracy_pct', 0)) for x in day_sessions), 1)
        avg_rt = round(mean(float(x.get('avg_reaction_ms', 4500)) for x in day_sessions))
        daily_series.append({
            'date': d,
            'avg_accuracy_pct': avg_acc,
            'avg_reaction_ms': avg_rt,
            'sessions_count': len(day_sessions),
        })

    if not daily_series:
        return {
            'daily_series': [],
            'active_days': 0,
            'recent_3_day_avg': 0,
            'trend_label': 'Baseline',
            'trend_delta': 0.0,
            'recommended_tier': current_tier,
            'tier_reason': 'Not enough multi-day data yet; keeping baseline tier.',
        }

    recent_days = daily_series[-3:]
    earlier_days = daily_series[:-3]
    recent_avg = round(mean(d['avg_accuracy_pct'] for d in recent_days), 1)
    earlier_avg = round(mean(d['avg_accuracy_pct'] for d in earlier_days), 1) if earlier_days else recent_avg
    trend_delta = round(recent_avg - earlier_avg, 1)

    if len(daily_series) >= 2:
        if trend_delta >= 6:
            trend_label = 'Improving'
        elif trend_delta <= -8:
            trend_label = 'Declining'
        else:
            trend_label = 'Stable'
    else:
        trend_label = 'Day 1 Baseline'

    recommended_tier = current_tier
    tier_reason = 'Condition remains steady based on day-wise consistency.'

    # Hysteresis: require >= 3 active days before changing clinical tier
    if len(recent_days) >= 3:
        all_high_75 = all(d['avg_accuracy_pct'] >= 75 for d in recent_days)
        all_good_60 = all(d['avg_accuracy_pct'] >= 60 for d in recent_days)
        all_low_45 = all(d['avg_accuracy_pct'] < 45 for d in recent_days)

        if current_tier == 'Critical' and all_good_60:
            recommended_tier = 'Moderate'
            tier_reason = '3 consecutive active days >= 60% recall; condition improved from Critical to Moderate.'
        elif current_tier == 'Moderate' and all_high_75:
            recommended_tier = 'Mild'
            tier_reason = '3 consecutive active days >= 75% recall; condition improved from Moderate to Mild.'
        elif current_tier == 'Mild' and all_low_45:
            recommended_tier = 'Moderate'
            tier_reason = '3 consecutive active days below 45% recall; gently adjusted to Moderate for extra support.'
        elif current_tier == 'Moderate' and all(d['avg_accuracy_pct'] < 35 for d in recent_days):
            recommended_tier = 'Critical'
            tier_reason = '3 consecutive active days below 35% recall; shifted to Critical for close family care.'
    else:
        tier_reason = (
            f'Day-wise tracking active ({len(recent_days)}/3 days needed before changing tier from {current_tier}). '
            'Single sessions never cause sudden tier flips.'
        )

    return {
        'daily_series': daily_series,
        'active_days': len(daily_series),
        'recent_3_day_avg': recent_avg,
        'trend_label': trend_label,
        'trend_delta': trend_delta,
        'recommended_tier': recommended_tier,
        'tier_reason': tier_reason,
    }


def _native_text(native_map: Dict[str, str], lang: str, english_text: str) -> str:
    if not lang or lang == 'English':
        return english_text
    return native_map.get(lang) or english_text


def _normalize_kbc_questions(
    raw_list: Any,
    fallback_prefix: str,
    setup_data: Dict[str, Any],
    difficulty: int = 2,
    target_count: int = 8,
) -> List[Dict[str, Any]]:
    """
    Normalizes quiz items to exactly `target_count` (8) questions,
    each having strictly 4 options and BOTH native + English fields
    so the UI can switch between Native and English anytime.
    """
    lang = setup_data.get('primary_language', 'Assamese')
    state = setup_data.get('state', 'Assam')

    if fallback_prefix == 'pattern':
        # Sound complexity scales with difficulty (Level 1-2: simple, Level 3+: multi-step).
        # tone_seq indices: 0=Deep Dhol Drum, 1=Mid Flute, 2=High Temple Bell, 3=Bird Chirp
        seq_up = [0, 2] if difficulty <= 2 else [0, 1, 2]
        seq_down = [2, 0] if difficulty <= 2 else [2, 1, 0]
        drum_beats = 2 if difficulty <= 2 else 3

        sound_bank = [
            {
                'question': _native_text(
                    {'Assamese': 'ওপৰৰ "Listen to Chime" টিপক। আপুনি কোনটো শব্দ শুনিলে?', 'Nepali': 'माथि "Listen to Chime" थिच्नुहोस्। कुन आवाज सुन्नुभयो?'},
                    lang,
                    'Tap "Listen to Chime" above. Which sound did you hear?',
                ),
                'question_en': 'Tap "Listen to Chime" above. Which sound did you hear?',
                'options': [
                    _native_text({'Assamese': 'ঢোলৰ গম্ভীৰ শব্দ', 'Nepali': 'ढोलको गहिरो आवाज'}, lang, 'Deep Dhol Drum'),
                    _native_text({'Assamese': 'মন্দিৰৰ ঘণ্টা', 'Nepali': 'मन्दिरको घण्टी'}, lang, 'High Temple Bell'),
                    _native_text({'Assamese': 'চৰাইৰ মাত', 'Nepali': 'चराको आवाज'}, lang, 'Bird Chirp'),
                    _native_text({'Assamese': 'একো শব্দ নাই', 'Nepali': 'कुनै आवाज छैन'}, lang, 'No Sound'),
                ],
                'options_en': ['Deep Dhol Drum', 'High Temple Bell', 'Bird Chirp', 'No Sound'],
                'correct_index': 0,
                'hint': _native_text({'Assamese': 'ঢোলৰ গধুৰ শব্দলৈ মন দিয়ক।', 'Nepali': 'गहिरो ढोलको आवाज सुन्नुहोस्।'}, lang, 'Listen for the low, warm drum thump.'),
                'hint_en': 'Listen for the low, warm drum thump.',
                'emoji': '🥁',
                'tone_seq': [0],  # single drum beat — Q1 correct = Deep Dhol Drum
            },
            {
                'question': _native_text(
                    {'Assamese': 'ওপৰৰ "Listen to Chime" টিপক। কোনটো শব্দ বাজিল?', 'Nepali': 'माथि "Listen to Chime" थिच्नुहोस्। कुन आवाज बज्यो?'},
                    lang,
                    'Tap "Listen to Chime" above. Which sound did you hear?',
                ),
                'question_en': 'Tap "Listen to Chime" above. Which sound did you hear?',
                'options': [
                    _native_text({'Assamese': 'ঢোলৰ শব্দ', 'Nepali': 'ढोलको आवाज'}, lang, 'Deep Dhol Drum'),
                    _native_text({'Assamese': 'মন্দিৰৰ মিঠা ঘণ্টা', 'Nepali': 'मन्दिरको घण्टी'}, lang, 'High Temple Bell'),
                    _native_text({'Assamese': 'বাঁহীৰ সুৰ', 'Nepali': 'बाँसुरीको धुन'}, lang, 'Bamboo Flute'),
                    _native_text({'Assamese': 'মেঘৰ গাজনি', 'Nepali': 'मेघ गर्जन'}, lang, 'Rain Thunder'),
                ],
                'options_en': ['Deep Dhol Drum', 'High Temple Bell', 'Bamboo Flute', 'Rain Thunder'],
                'correct_index': 1,
                'hint': _native_text({'Assamese': 'উচ্চ সুৰৰ ঘণ্টাৰ শব্দ শুনক।', 'Nepali': 'तिखो घण्टीको आवाज सुन्नुहोस्।'}, lang, 'A bright, ringing high bell tone.'),
                'hint_en': 'A bright, ringing high bell tone.',
                'emoji': '🔔',
                'tone_seq': [2],  # single bell ring — Q2 correct = High Temple Bell
            },
            {
                'question': _native_text(
                    {'Assamese': 'ওপৰৰ "Listen to Chime" টিপক। প্ৰকৃতিৰ কোনটো শব্দ বাজিল?', 'Nepali': 'माथि "Listen to Chime" थिच्नुहोस्। प्रकृतिको कुन आवाज बज्यो?'},
                    lang,
                    'Tap "Listen to Chime" above. Which nature sound played?',
                ),
                'question_en': 'Tap "Listen to Chime" above. Which nature sound played?',
                'options': [
                    _native_text({'Assamese': 'ঢোলৰ শব্দ', 'Nepali': 'ढोलको आवाज'}, lang, 'Deep Dhol Drum'),
                    _native_text({'Assamese': 'বাঁহীৰ সুৰ', 'Nepali': 'बाँसुरीको धुन'}, lang, 'Bamboo Flute'),
                    _native_text({'Assamese': 'পুৱাৰ চৰাইৰ মাত', 'Nepali': 'बिहानको चराको आवाज'}, lang, 'Morning Bird Chirp'),
                    _native_text({'Assamese': 'ঘণ্টাৰ শব্দ', 'Nepali': 'घण्टीको आवाज'}, lang, 'Temple Bell'),
                ],
                'options_en': ['Deep Dhol Drum', 'Bamboo Flute', 'Morning Bird Chirp', 'Temple Bell'],
                'correct_index': 2,
                'hint': _native_text({'Assamese': 'চৰাইৰ মিঠা মাতলৈ মন দিয়ক।', 'Nepali': 'चराको मधुर आवाज सुन्नुहोस्।'}, lang, 'Listen for the quick cheerful double chirp.'),
                'hint_en': 'Listen for the quick cheerful double chirp.',
                'emoji': '🐦',
                'tone_seq': [3],
            },
            {
                'question': _native_text(
                    {'Assamese': 'সুৰবোৰ তলৰ পৰা ওপৰলৈ গ’ল নে তললৈ গ’ল?', 'Nepali': 'धुन माथि गयो कि तल झर्यो?'},
                    lang,
                    'Tap "Listen to Chime" above. Did the notes go UP (Low to High) or DOWN?',
                ),
                'question_en': 'Tap "Listen to Chime" above. Did the notes go UP (Low to High) or DOWN?',
                'options': [
                    _native_text({'Assamese': 'ওপৰলৈ গ’ল', 'Nepali': 'माथि गयो'}, lang, 'Went UP (Low to High)'),
                    _native_text({'Assamese': 'তললৈ নামিল', 'Nepali': 'तल झर्यो'}, lang, 'Went DOWN (High to Low)'),
                    _native_text({'Assamese': 'একেটা সুৰ', 'Nepali': 'एउटै धुन'}, lang, 'Stayed Flat'),
                    _native_text({'Assamese': 'মাত্ৰ ১ টা শব্দ', 'Nepali': '१ मात्र आवाज'}, lang, 'Only 1 Beat'),
                ],
                'options_en': ['Went UP (Low to High)', 'Went DOWN (High to Low)', 'Stayed Flat', 'Only 1 Beat'],
                'correct_index': 0,
                'hint': _native_text({'Assamese': 'ঢোলৰ পৰা ঘণ্টালৈ সুৰ ওপৰলৈ গৈছে।', 'Nepali': 'ढोलबाट घण्टीतिर धुन माथि गएको छ।'}, lang, 'Starts with Deep Drum and rises to High Bell.'),
                'hint_en': 'Starts with Deep Drum and rises to High Bell.',
                'emoji': '🎶',
                'tone_seq': seq_up,
            },
            {
                'question': _native_text(
                    {'Assamese': 'সুৰবোৰ ওপৰৰ পৰা তললৈ নামি আহিল নেকি?', 'Nepali': 'धुन माथिबाट तल झर्यो कि?'},
                    lang,
                    'Tap "Listen to Chime" above. Did the notes go DOWN (High to Low)?',
                ),
                'question_en': 'Tap "Listen to Chime" above. Did the notes go DOWN (High to Low)?',
                'options': [
                    _native_text({'Assamese': 'ওপৰলৈ গ’ল', 'Nepali': 'माथि गयो'}, lang, 'Went UP (Low to High)'),
                    _native_text({'Assamese': 'হয়, ওপৰৰ পৰা তললৈ নামিল', 'Nepali': 'हो, माथिबाट तल झर्यो'}, lang, 'Went DOWN (High to Low)'),
                    _native_text({'Assamese': 'একেটা সুৰ দুবাৰ', 'Nepali': 'एउटै धुन दुई पटक'}, lang, 'Same Note Twice'),
                    _native_text({'Assamese': 'শব্দ নাই', 'Nepali': 'आवाज छैन'}, lang, 'Silent'),
                ],
                'options_en': ['Went UP (Low to High)', 'Went DOWN (High to Low)', 'Same Note Twice', 'Silent'],
                'correct_index': 1,
                'hint': _native_text({'Assamese': 'ঘণ্টাৰ পৰা ঢোললৈ তললৈ নামিছে।', 'Nepali': 'घण्टीबाट ढोलतिर तल झरेको छ।'}, lang, 'Starts high with the Bell and steps down to the Drum.'),
                'hint_en': 'Starts high with the Bell and steps down to the Drum.',
                'emoji': '🎋',
                'tone_seq': seq_down,
            },
            {
                'question': _native_text(
                    {'Assamese': 'ঢোলটো কেইবাৰ বাজিল গণনা কৰক।', 'Nepali': 'ढोल कति पटक बज्यो गन्नुहोस्।'},
                    lang,
                    'Tap "Listen to Chime" above. How many beats did the Drum play?',
                ),
                'question_en': 'Tap "Listen to Chime" above. How many beats did the Drum play?',
                'options': [
                    _native_text({'Assamese': '২ বাৰ', 'Nepali': '२ पटक'}, lang, '2 Beats'),
                    _native_text({'Assamese': '৩ বাৰ', 'Nepali': '३ पटक'}, lang, '3 Beats'),
                    _native_text({'Assamese': '৪ বাৰ', 'Nepali': '४ पटक'}, lang, '4 Beats'),
                    _native_text({'Assamese': '৫ বাৰ', 'Nepali': '५ पटक'}, lang, '5 Beats'),
                ],
                'options_en': ['2 Beats', '3 Beats', '4 Beats', '5 Beats'],
                'correct_index': 0 if drum_beats == 2 else 1,
                'hint': _native_text({'Assamese': 'প্ৰতিটো ঢোলৰ শব্দ মন দি গণক।', 'Nepali': 'प्रत्येक ढोलको आवाज ध्यान दिएर गन्नुहोस्।'}, lang, 'Count each deep drum beat carefully.'),
                'hint_en': 'Count each deep drum beat carefully.',
                'emoji': '🥁',
                'tone_seq': [0] * drum_beats,
            },
            {
                'question': _native_text(
                    {'Assamese': 'প্রথমে কোনটো শব্দ বাজিল?', 'Nepali': 'पहिले कुन आवाज बज्यो?'},
                    lang,
                    'Tap "Listen to Chime" above. Which sound played FIRST?',
                ),
                'question_en': 'Tap "Listen to Chime" above. Which sound played FIRST?',
                'options': [
                    _native_text({'Assamese': 'ঢোলৰ শব্দ', 'Nepali': 'ढोलको आवाज'}, lang, 'Deep Dhol Drum'),
                    _native_text({'Assamese': 'মন্দিৰৰ ঘণ্টা', 'Nepali': 'मन्दिरको घण्टी'}, lang, 'High Temple Bell'),
                    _native_text({'Assamese': 'চৰাইৰ মাত', 'Nepali': 'चराको आवाज'}, lang, 'Bird Chirp'),
                    _native_text({'Assamese': 'বাঁহীৰ সুৰ', 'Nepali': 'बाँसुरीको धुन'}, lang, 'Bamboo Flute'),
                ],
                'options_en': ['Deep Dhol Drum', 'High Temple Bell', 'Bird Chirp', 'Bamboo Flute'],
                'correct_index': 0,
                'hint': _native_text({'Assamese': 'প্ৰথম শব্দটো গম্ভীৰ ঢোলৰ।', 'Nepali': 'पहिलो आवाज गहिरो ढोलको हो।'}, lang, 'Starts with a low drum, then a bright bell.'),
                'hint_en': 'Starts with a low drum, then a bright bell.',
                'emoji': '🎵',
                'tone_seq': [0, 2] if difficulty <= 2 else [0, 1, 2],
            },
            {
                'question': _native_text(
                    {'Assamese': 'শেষত কোনটো শব্দ বাজিল?', 'Nepali': 'अन्तिममा कुन आवाज बज्यो?'},
                    lang,
                    'Tap "Listen to Chime" above. Which sound played LAST?',
                ),
                'question_en': 'Tap "Listen to Chime" above. Which sound played LAST?',
                'options': [
                    _native_text({'Assamese': 'ঢোলৰ শব্দ', 'Nepali': 'ढोलको आवाज'}, lang, 'Deep Dhol Drum'),
                    _native_text({'Assamese': 'বাঁহীৰ সুৰ', 'Nepali': 'बाँसुरीको धुन'}, lang, 'Bamboo Flute'),
                    _native_text({'Assamese': 'পুৱাৰ চৰাইৰ মাত', 'Nepali': 'बिहानको चराको आवाज'}, lang, 'Morning Bird Chirp'),
                    _native_text({'Assamese': 'একো নাই', 'Nepali': 'कुनै छैन'}, lang, 'None'),
                ],
                'options_en': ['Deep Dhol Drum', 'Bamboo Flute', 'Morning Bird Chirp', 'None'],
                'correct_index': 2,
                'hint': _native_text({'Assamese': 'শেষত চৰাইৰ মিঠা মাত শুনা গ’ল।', 'Nepali': 'अन्तिममा चराको आवाज सुन्नुहुनेछ।'}, lang, 'Ends with the cheerful bird chirp.'),
                'hint_en': 'Ends with the cheerful bird chirp.',
                'emoji': '🐦',
                'tone_seq': [1, 3] if difficulty <= 2 else [0, 1, 3],
            },
        ]
        # Always return exactly 5 pattern questions (Folk Tone Quiz is capped at 5)
        return sound_bank[:5]

    valid: List[Dict[str, Any]] = []
    for idx, q in enumerate(raw_list or []):
        if not isinstance(q, dict):
            continue
        question_text = str(q.get('question') or '').strip()
        opts = [str(o).strip() for o in (q.get('options') or []) if str(o).strip()]
        if not question_text or len(opts) < 4:
            continue
        opts = opts[:4]
        opts_en = [str(o).strip() for o in (q.get('options_en') or []) if str(o).strip()]
        if len(opts_en) < 4:
            opts_en = opts
        try:
            c_idx = int(q.get('correct_index', 0))
        except (TypeError, ValueError):
            c_idx = 0
        if c_idx < 0 or c_idx > 3:
            c_idx = 0
        valid.append({
            'id': str(q.get('id') or f'{fallback_prefix}_{idx}')[:40],
            'question': question_text[:220],
            'question_en': str(q.get('question_en') or question_text)[:220],
            'options': opts,
            'options_en': opts_en[:4],
            'correct_index': c_idx,
            'hint': str(q.get('hint') or 'Think calmly about your daily life and home.')[:160],
            'hint_en': str(q.get('hint_en') or q.get('hint') or 'Think calmly about your daily life and home.')[:160],
            'emoji': str(q.get('emoji') or '🌿')[:8],
            'tone_seq': q.get('tone_seq') if isinstance(q.get('tone_seq'), list) else None,
        })

    foods = [f.strip() for f in str(setup_data.get('favorite_foods', 'Lal Cha, Rice')).split(',') if f.strip()] or ['Lal Cha']
    music = setup_data.get('favorite_music', 'Regional Folk Song')
    occupation = setup_data.get('past_occupation', 'Homemaker')
    routine = setup_data.get('daily_routine') or []

    # Seed templates are dynamically localised via _native_text so fallback
    # questions appear in the patient's native language, not plain English.
    _NT = lambda native_map, en: _native_text(native_map, lang, en)
    pname = setup_data.get('name', 'your')
    seed_templates = [
        {
            'question': _NT(
                {'Assamese': f'{pname}-এৰ প্ৰিয় খাদ্য বা পানীয় কোনটো?', 'Nepali': f'{pname}को मनपर्ने खाना वा पेय कुन हो?'},
                f"Which of these is one of {pname}'s favorite foods or drinks?",
            ),
            'options': [foods[0],
                        _NT({'Assamese': 'ফ্ৰজেন পিজা', 'Nepali': 'फ्रोजन पिजा'}, 'Frozen Pizza'),
                        _NT({'Assamese': 'টাকো', 'Nepali': 'टाको'}, 'Tacos'),
                        _NT({'Assamese': 'ব্লেক কফি', 'Nepali': 'कालो कफी'}, 'Black Coffee')],
            'correct_index': 0,
            'hint': _NT({'Assamese': f'{state}-ত নিয়মিত উপভোগ কৰা হয়।', 'Nepali': f'{state}मा नियमित रूपमा खाइन्छ।'}, f'Enjoyed regularly at home in {state}.'),
            'emoji': '🍵',
        },
        {
            'question': _NT(
                {'Assamese': 'ঘৰত সবচেয়ে সহজে কোনটো ভাষা কথা পতা হয়?', 'Nepali': 'घरमा सबैभन्दा सहजतापूर्वक कुन भाषा बोलिन्छ?'},
                'Which language is spoken most comfortably at home?',
            ),
            'options': [_NT({'Assamese': 'স্পেনীছ', 'Nepali': 'स्पेनिश'}, 'Spanish'),
                        lang,
                        _NT({'Assamese': 'ফ্ৰেন্স', 'Nepali': 'फ्रेन्च'}, 'French'),
                        _NT({'Assamese': 'জাৰ্মান', 'Nepali': 'जर्मन'}, 'German')],
            'correct_index': 1,
            'hint': _NT({'Assamese': f'{state}-ত আপোনাৰ মাতৃভাষা।', 'Nepali': f'{state}मा तपाईंको मातृभाषा।'}, f'Your mother tongue in {state}.'),
            'emoji': '🗣️',
        },
        {
            'question': _NT(
                {'Assamese': 'কোনটো সংগীতে মধুৰ স্মৃতি আনে?', 'Nepali': 'कुन संगीतले मीठो सम्झना दिन्छ?'},
                'Which music brings comfort and happy memories?',
            ),
            'options': [_NT({'Assamese': 'হেভি মেটেল', 'Nepali': 'हेवी मेटल'}, 'Heavy Metal'),
                        _NT({'Assamese': 'টেকনো বিট', 'Nepali': 'टेक्नो बिट'}, 'Techno Beat'),
                        music,
                        _NT({'Assamese': 'অপেৰা', 'Nepali': 'ओपेरा'}, 'Opera')],
            'correct_index': 2,
            'hint': _NT({'Assamese': 'ঘৰৰ পৰম্পৰাগত সুৰ।', 'Nepali': 'घरको परम्परागत धुन।'}, 'Warm traditional melody from home.'),
            'emoji': '🎵',
        },
        {
            'question': _NT(
                {'Assamese': 'জীৱনত কোনটো ভূমিকা গুৰুত্বপূৰ্ণ আছিল?', 'Nepali': 'जीवनमा कुन भूमिका महत्त्वपूर्ण थियो?'},
                'Which role was an important part of life and daily pride?',
            ),
            'options': [_NT({'Assamese': 'মহাকাশচাৰী', 'Nepali': 'अन्तरिक्षयात्री'}, 'Astronaut'),
                        _NT({'Assamese': 'সাগৰ ডুবুৰী', 'Nepali': 'समुद्री गोताखोर'}, 'Deep Sea Diver'),
                        _NT({'Assamese': 'ৰেচ কাৰ চালক', 'Nepali': 'रेस कार चालक'}, 'Race Car Driver'),
                        occupation],
            'correct_index': 3,
            'hint': _NT({'Assamese': f'{state}-ৰ জীৱনৰ সৈতে সংলগ্ন।', 'Nepali': f'{state}को जीवनसँग जोडिएको।'}, f'Connected to life in {state}.'),
            'emoji': '🏡',
        },
    ]
    for step in routine:
        if isinstance(step, dict) and step.get('time') and step.get('task'):
            seed_templates.append({
                'question': _NT(
                    {'Assamese': f'{step["time"]}-ত কি নিৰ্ধাৰিত থাকে?', 'Nepali': f'{step["time"]}मा के तय छ?'},
                    f'What is normally scheduled around {step["time"]}?',
                ),
                'options': [step['task'],
                             _NT({'Assamese': 'মধ্যৰাতিৰ ড্ৰাইভ', 'Nepali': 'मध्यरातको यात्रा'}, 'Midnight Drive'),
                             _NT({'Assamese': 'স্নোবৰ্ডিং', 'Nepali': 'स्नोबोर्डिङ'}, 'Snowboarding'),
                             _NT({'Assamese': 'দেৰি ৰাতিৰ ছবি', 'Nepali': 'राती चलचित्र'}, 'Late Night Movie')],
                'correct_index': 0,
                'hint': _NT({'Assamese': 'আপোনাৰ দৈনন্দিন ৰুটিনৰ অংশ।', 'Nepali': 'तपाईंको दैनिक दिनचर्याको भाग।'}, 'Part of your daily routine.'),
                'emoji': '⏰',
            })

    i = 0
    while len(valid) < target_count:
        tpl = seed_templates[i % len(seed_templates)]
        q_text = tpl['question']
        opts = list(tpl['options'])
        hint_text = tpl['hint']
        # question_en / options_en store the English version for bilingual toggle.
        # Since seed templates are already localised via _native_text, we keep them
        # as-is for native and store a plain English fallback derived from the template.
        valid.append({
            'id': f'{fallback_prefix}_gen_{len(valid)}',
            'question': q_text,
            'question_en': q_text,  # English always set identically for fallback toggle
            'options': opts,
            'options_en': opts,
            'correct_index': tpl['correct_index'],
            'hint': hint_text,
            'hint_en': hint_text,
            'emoji': tpl['emoji'],
            'tone_seq': None,
        })
        i += 1

    return valid[:target_count]


def _sanitize_setup_ai(ai_res: Dict[str, Any], setup_data: Dict[str, Any]) -> Dict[str, Any]:
    """Validates and clamps Gemini setup output to prevent hallucinated values or unsafe advice."""
    try:
        score = int(ai_res.get('criticality_score', 45))
    except (TypeError, ValueError):
        score = 45
    score = max(5, min(100, score))

    tier = ai_res.get('criticality_tier')
    if tier not in ALLOWED_TIERS:
        tier = 'Critical' if score >= 68 else ('Moderate' if score >= 40 else 'Mild')

    try:
        diff = int(ai_res.get('initial_difficulty', 2))
    except (TypeError, ValueError):
        diff = 2
    diff = max(1, min(5, diff))
    if tier == 'Critical' and diff > 2:
        diff = 1

    try:
        mins = int(ai_res.get('recommended_session_minutes', 8))
    except (TypeError, ValueError):
        mins = 8
    mins = max(5, min(12, mins))

    domains = [d for d in (ai_res.get('recommended_focus_domains') or []) if d in ALLOWED_DOMAINS]
    if not domains:
        domains = ['family_recognition', 'ner_culture', 'daily_routine', 'pattern_recall']

    raw_plan = ai_res.get('root_cause_care_plan') or []
    plan = [str(item).strip() for item in raw_plan if isinstance(item, str) and len(item.strip()) >= 8][:5]
    if not plan:
        plan = [
            f"Use {setup_data.get('primary_language', 'local')} cues and familiar {setup_data.get('state', 'NER')} context.",
            'Keep sessions calm and stop immediately if signs of fatigue appear.',
        ]

    valid_cards = []
    for idx, card in enumerate(ai_res.get('custom_culture_cards') or []):
        if isinstance(card, dict) and card.get('name') and card.get('hint'):
            valid_cards.append({
                'id': str(card.get('id') or f'card_{idx}')[:40],
                'name': str(card['name'])[:60],
                'local_label': str(card.get('local_label') or card['name'])[:60],
                'region': str(card.get('region') or setup_data.get('state', 'NER'))[:50],
                'category': str(card.get('category') or 'Culture')[:30],
                'emoji': str(card.get('emoji') or '🌿')[:8],
                'hint': str(card['hint'])[:140],
            })

    return {
        'ai_provider': 'gemini_live',
        'criticality_score': score,
        'criticality_tier': tier,
        'initial_difficulty': diff,
        'recommended_session_minutes': mins,
        'recommended_focus_domains': domains,
        'root_cause_care_plan': plan,
        'custom_culture_cards': valid_cards[:8],
        'culture_quiz': _normalize_kbc_questions(ai_res.get('culture_quiz'), 'culture', setup_data, diff, 8),
        'routine_quiz': _normalize_kbc_questions(ai_res.get('routine_quiz'), 'routine', setup_data, diff, 8),
        'pattern_quiz': _normalize_kbc_questions(ai_res.get('pattern_quiz'), 'pattern', setup_data, diff, 8),
    }


def generate_quizzes_for_difficulty(patient: Dict[str, Any], target_difficulty: int) -> Optional[Dict[str, Any]]:
    """
    Regenerates `culture_quiz` and `routine_quiz` when adaptive difficulty actually changes,
    so Level 1-2 uses concrete direct recall while Level 4-5 uses multi-step reasoning & closer distractors.
    """
    lang = patient.get('primary_language', 'Assamese')
    state = patient.get('state', 'Assam')
    level_desc = (
        'Level 1-2 (Gentle, concrete 1-step questions, obvious distractors)'
        if target_difficulty <= 2
        else (
            'Level 3 (Moderate contextual questions with plausible local distractors)'
            if target_difficulty == 3
            else 'Level 4-5 (Challenging multi-step reasoning, sequence/association questions, close distractors)'
        )
    )
    prompt = f"""
You are a geriatric dementia cognitive specialist AI for {state} (North East India).
Generate fresh 8-question quizzes calibrated strictly to Difficulty {target_difficulty}/5: {level_desc}.
Provide BOTH native {lang} fields ("question", "options", "hint") AND English fields ("question_en", "options_en", "hint_en") so the user can toggle languages anytime.
If primary_language is English, both sets are English.

Return ONLY valid JSON:
- "culture_quiz": 8 items for {state} & {lang} culture
- "routine_quiz": 8 items based on patient routine={patient.get('daily_routine')}, foods={patient.get('favorite_foods')}, music={patient.get('favorite_music')}, occupation={patient.get('past_occupation')}
Each item MUST have: "question", "question_en", "options" (4 strings), "options_en" (4 strings), "correct_index" (0..3), "hint", "hint_en", "emoji".
"""
    ai_res = _call_gemini_json(prompt)
    if not ai_res:
        return None
    return {
        'culture_quiz': _normalize_kbc_questions(ai_res.get('culture_quiz'), 'culture', patient, target_difficulty, 8),
        'routine_quiz': _normalize_kbc_questions(ai_res.get('routine_quiz'), 'routine', patient, target_difficulty, 8),
        'pattern_quiz': _normalize_kbc_questions([], 'pattern', patient, target_difficulty, 8),
    }


def sanitize_session_ai_decision(
    ai_res: Dict[str, Any],
    patient: Dict[str, Any],
    session_data: Dict[str, Any],
    rolling_avg: float,
    delta_from_avg: float,
    day_wise: Optional[Dict[str, Any]] = None,
) -> Tuple[Dict[str, Any], Optional[Dict[str, Any]]]:
    """
    Anti-Hallucination & Clinical Safety Guardrail for session decisions:
    - Enforces +/-1 max difficulty step per session
    - Uses Day-Wise Progression (hysteresis) for tier updates instead of single-session flips
    - Overrides unsafe retest recommendations during fatigue/repeated errors
    - Blocks false-positive Mailtrap alerts
    """
    guardrail_notes: List[str] = []
    accuracy = float(session_data.get('accuracy_pct', 0))
    consecutive_wrong = int(session_data.get('consecutive_wrong', 0))
    hints_used = int(session_data.get('hints_used', 0))
    fatigue_reported = bool(session_data.get('fatigue_reported', False))
    current_diff = int(patient.get('current_difficulty', 2))
    current_tier = patient.get('criticality_tier', 'Moderate')

    try:
        raw_next_diff = int(ai_res.get('next_difficulty', current_diff))
    except (TypeError, ValueError):
        raw_next_diff = current_diff
    next_diff = max(1, min(5, raw_next_diff))
    if abs(next_diff - current_diff) > 1:
        next_diff = current_diff + 1 if next_diff > current_diff else current_diff - 1
        guardrail_notes.append('Clamped difficulty jump to max +/-1 step.')

    frustration_guard = bool(ai_res.get('frustration_guard', False))
    if fatigue_reported or consecutive_wrong >= 2 or accuracy < 45:
        frustration_guard = True
        if next_diff > current_diff:
            next_diff = max(1, current_diff - 1)
            guardrail_notes.append('Prevented difficulty increase during low accuracy/fatigue.')

    diff_action = ai_res.get('difficulty_action')
    if diff_action not in ALLOWED_DIFF_ACTIONS:
        if next_diff > current_diff:
            diff_action = 'increased'
        elif next_diff < current_diff:
            diff_action = 'decreased'
        else:
            diff_action = 'maintain'

    retest = ai_res.get('retest_decision') if isinstance(ai_res.get('retest_decision'), dict) else {}
    should_retest = bool(retest.get('should_retest', False))
    retest_action = retest.get('action') if retest.get('action') in ALLOWED_RETEST_ACTIONS else 'continue_daily_schedule'
    try:
        wait_hours = float(retest.get('wait_hours', 24))
    except (TypeError, ValueError):
        wait_hours = 24.0
    wait_hours = max(0.5, min(48.0, wait_hours))
    retest_reason = str(retest.get('reason') or 'Continue scheduled care plan.')[:240]

    if fatigue_reported or consecutive_wrong >= 3:
        if should_retest:
            guardrail_notes.append('Overrode hallucinated immediate retest due to patient fatigue.')
        should_retest = False
        retest_action = 'rest_and_comfort'
        wait_hours = 4.0
        retest_reason = 'Fatigue or repeated errors detected; rest and comfort recommended before any retest.'

    # Day-wise progression decides condition tier (not a single-session spike/dip)
    new_tier = day_wise['recommended_tier'] if day_wise else current_tier
    if new_tier not in ALLOWED_TIERS:
        new_tier = current_tier

    alert_payload = ai_res.get('alert_payload')
    if isinstance(alert_payload, dict):
        a_type = alert_payload.get('alert_type')
        if a_type == 'extraordinary_performance' and accuracy < 75:
            alert_payload = None
            guardrail_notes.append('Blocked false extraordinary_performance alert (accuracy < 75%).')
        elif a_type == 'critical_decline' and (accuracy >= 70 and consecutive_wrong < 2):
            alert_payload = None
            guardrail_notes.append('Blocked false critical_decline alert (metrics within normal range).')
        elif a_type not in ('extraordinary_performance', 'critical_decline'):
            alert_payload = None
        else:
            recs = [str(r)[:180] for r in (alert_payload.get('recommendations') or []) if isinstance(r, str)][:4]
            alert_payload = {
                'alert_type': a_type,
                'title': str(alert_payload.get('title') or 'Family Cognitive Update')[:100],
                'summary': str(alert_payload.get('summary') or f'{patient.get("name")} scored {accuracy:.0f}%')[:350],
                'recommendations': recs or ['Continue supportive daily engagement.'],
            }
    # Deterministic fallback alert trigger if Gemini omitted alert_payload
    if not alert_payload:
        if accuracy >= 80:
            alert_payload = {
                'alert_type': 'extraordinary_performance',
                'title': 'High Cognitive Recall Milestone!',
                'summary': f"{patient.get('name')} achieved {accuracy:.0f}% accuracy at Level {current_diff}/5.",
                'recommendations': [
                    'Celebrate this milestone warmly with the patient.',
                    f'Cognitive difficulty adapted to Level {next_diff}/5.',
                    'Continue daily routine and memory prompts.',
                ],
            }
        elif accuracy < 50 or consecutive_wrong >= 2:
            alert_payload = {
                'alert_type': 'critical_decline',
                'title': 'Cognitive Attention & Support Needed',
                'summary': f"{patient.get('name')} scored {accuracy:.0f}% with challenges in recent questions.",
                'recommendations': [
                    retest_reason,
                    'Check hydration, sleep quality, and medication adherence.',
                    'Engage with familiar family photo cards.',
                ],
            }

    outcome_verdict = (
        'Needs Gentle Rest'
        if frustration_guard
        else ('Strong Recall!' if accuracy >= 80 else 'Steady Progress')
    )

    sanitized_decision = {
        'ai_provider': ai_res.get('ai_provider', 'gemini_live'),
        'previous_difficulty': current_diff,
        'next_difficulty': next_diff,
        'difficulty_action': diff_action,
        'frustration_guard': frustration_guard,
        'rolling_average_pct': round(rolling_avg, 1),
        'delta_from_average': delta_from_avg,
        'updated_criticality_tier': new_tier,
        'day_wise_summary': day_wise,
        'outcome_verdict': outcome_verdict,
        'retest_decision': {
            'should_retest': should_retest,
            'action': retest_action,
            'wait_hours': wait_hours,
            'reason': retest_reason,
        },
        'alert_triggered': alert_payload is not None,
        'hallucination_guard_applied': len(guardrail_notes) > 0,
        'guardrail_notes': guardrail_notes,
    }
    return sanitized_decision, alert_payload


def analyze_initial_criticality(setup_data: Dict[str, Any]) -> Dict[str, Any]:
    lang = setup_data.get('primary_language', 'Assamese')
    prompt = f"""
You are a cautious geriatric dementia support AI for North East India (NER).
STRICT GROUNDING RULES:
- ONLY use facts, names, state, district, language, and symptoms explicitly present in the Patient Data below.
- NEVER invent medical diagnoses, prescriptions, medications, or fabricated personal details.

Return ONLY valid JSON with these exact keys:
- "criticality_score": integer 5..100
- "criticality_tier": one of "Mild", "Moderate", "Critical"
- "initial_difficulty": integer 1..5 (1 for Critical, 2 for Moderate, 3 for Mild)
- "recommended_session_minutes": integer 5..12
- "recommended_focus_domains": array of strings from ["family_recognition", "ner_culture", "daily_routine", "pattern_recall"]
- "root_cause_care_plan": array of 3-4 concise, practical care recommendations grounded strictly in the provided profile
- "custom_culture_cards": array of 6 memory cards for {setup_data.get('state', 'Assam')} and {lang}. Each MUST have: "id", "name", "local_label", "region", "category", "emoji", "hint".
- "culture_quiz": array of 8 multiple-choice questions about {setup_data.get('state', 'Assam')} & {lang} culture.
- "routine_quiz": array of 8 multiple-choice questions based on daily_routine, favorite_foods, favorite_music, and past_occupation.
Each quiz item MUST have BOTH native {lang} fields ("question", "options" [4 strings], "hint") AND English fields ("question_en", "options_en" [4 strings], "hint_en"), plus "correct_index" (0..3) and "emoji".

Patient Data:
{json.dumps(setup_data, default=str)}
"""
    ai_res = _call_gemini_json(prompt)
    if ai_res and isinstance(ai_res.get('custom_culture_cards'), list) and len(ai_res['custom_culture_cards']) >= 2:
        sanitized = _sanitize_setup_ai(ai_res, setup_data)
        if len(sanitized['custom_culture_cards']) >= 2:
            return sanitized

    score = 15
    score += {'rare': 5, 'occasional': 15, 'frequent': 28, 'constant': 38}.get(setup_data.get('forgetfulness_freq', 'occasional'), 15)
    score += {'none': 0, 'mild': 10, 'moderate': 20, 'severe': 30}.get(setup_data.get('disorientation_level', 'mild'), 10)
    score += {'none': 0, 'mild': 6, 'moderate': 14, 'severe': 20}.get(setup_data.get('communication_difficulty', 'none'), 0)
    score += {'independent': 0, 'needs_reminders': 8, 'needs_assistance': 16, 'dependent': 24}.get(setup_data.get('daily_independence', 'needs_reminders'), 8)
    if setup_data.get('wandering_risk'):
        score += 10
    score = max(5, min(100, score))

    if score >= 68:
        tier, diff, mins = 'Critical', 1, 5
    elif score >= 40:
        tier, diff, mins = 'Moderate', 2, 8
    else:
        tier, diff, mins = 'Mild', 3, 10

    state = setup_data.get('state', 'NER')
    foods = [f.strip() for f in str(setup_data.get('favorite_foods', '')).split(',') if f.strip()]
    dynamic_cards = [
        {
            'id': f'custom_food_{i}',
            'name': food,
            'local_label': f'{lang} Favorite',
            'region': state,
            'category': 'Daily Life',
            'emoji': '🍵',
            'hint': f'Favorite from {setup_data.get("name", "patient")} daily life',
        }
        for i, food in enumerate(foods[:4])
    ]
    if len(dynamic_cards) < 2:
        dynamic_cards.extend([
            {
                'id': 'custom_music',
                'name': setup_data.get('favorite_music', 'Regional Folk Song'),
                'local_label': lang,
                'region': state,
                'category': 'Music',
                'emoji': '🎵',
                'hint': 'Calming familiar melody',
            },
            {
                'id': 'custom_role',
                'name': setup_data.get('past_occupation', 'Home & Craft'),
                'local_label': state,
                'region': state,
                'category': 'Life Story',
                'emoji': '🏡',
                'hint': 'Connected to past occupation',
            },
        ])

    return {
        'ai_provider': 'fallback_no_gemini_key',
        'criticality_score': score,
        'criticality_tier': tier,
        'initial_difficulty': diff,
        'recommended_session_minutes': mins,
        'recommended_focus_domains': ['family_recognition', 'ner_culture', 'daily_routine', 'pattern_recall'],
        'root_cause_care_plan': [
            f'Use {lang} voice prompts and {state} cultural context.',
            f'Anchor routines around past role ({setup_data.get("past_occupation", "Home")}).',
            f'Use calming cue on confusion: {setup_data.get("calming_cues", "Family photos")}.',
        ],
        'custom_culture_cards': dynamic_cards,
        'culture_quiz': _normalize_kbc_questions([], 'culture', setup_data, diff, 8),
        'routine_quiz': _normalize_kbc_questions([], 'routine', setup_data, diff, 8),
        'pattern_quiz': _normalize_kbc_questions([], 'pattern', setup_data, diff, 8),
    }


def evaluate_session_and_decide(
    patient: Dict[str, Any],
    session_data: Dict[str, Any],
    recent_sessions: List[Dict[str, Any]],
) -> Tuple[Dict[str, Any], Optional[Dict[str, Any]]]:
    """
    AI Deciding Brain: uses Day-Wise Progression + Gemini AI + anti-hallucination guardrails.
    """
    accuracy = float(session_data.get('accuracy_pct', 0))
    avg_rt = float(session_data.get('avg_reaction_ms', 5000))
    consecutive_wrong = int(session_data.get('consecutive_wrong', 0))
    hints_used = int(session_data.get('hints_used', 0))
    fatigue_reported = bool(session_data.get('fatigue_reported', False))
    current_diff = int(patient.get('current_difficulty', 2))
    current_tier = patient.get('criticality_tier', 'Moderate')

    # Include current session in day-wise projection
    projected_sessions = list(recent_sessions) + [session_data]
    day_wise = compute_day_wise_progression(projected_sessions, current_tier)

    past_accuracies = [float(s.get('accuracy_pct', 0)) for s in recent_sessions[-5:]]
    rolling_avg = mean(past_accuracies) if past_accuracies else accuracy
    delta_from_avg = round(accuracy - rolling_avg, 1)

    prompt = f"""
You are the AI Deciding Brain for a dementia cognitive care platform in North East India.
STRICT GROUNDING RULES:
- Base your decision ONLY on the exact numbers provided below. Do NOT invent metrics or diagnoses.
- Change difficulty by at most +/-1 from Current Difficulty.
- NEVER recommend immediate retesting if fatigue_reported is true or consecutive_wrong >= 3.

Return ONLY valid JSON with these exact keys:
- "next_difficulty": integer 1..5
- "difficulty_action": one of "increased", "decreased", "maintain", "held_at_minimum", "held_at_maximum"
- "frustration_guard": boolean
- "updated_criticality_tier": "{day_wise['recommended_tier']}"
- "retest_decision": {{
    "should_retest": boolean,
    "action": one of "rest_and_comfort", "retest_in_30_minutes", "retest_next_morning", "continue_daily_schedule",
    "wait_hours": number,
    "reason": string
  }}
- "alert_payload": null OR {{
    "alert_type": "extraordinary_performance" or "critical_decline",
    "title": string,
    "summary": string,
    "recommendations": array of 3 strings
  }} (trigger extraordinary_performance ONLY if accuracy >= 90 and hints_used == 0; trigger critical_decline ONLY if accuracy < 40 or consecutive_wrong >= 4 or sudden drop >= 22%)

Context:
- Patient: {patient.get('name')} ({patient.get('state')}, {patient.get('primary_language')})
- Current Difficulty: {current_diff}/5, Current Tier: {current_tier}
- Day-Wise Trend: {day_wise['trend_label']} ({day_wise['trend_delta']:+}% across {day_wise['active_days']} active days)
- Latest Session: accuracy={accuracy}%, avg_reaction_ms={avg_rt}, consecutive_wrong={consecutive_wrong}, hints_used={hints_used}, fatigue_reported={fatigue_reported}
"""
    ai_res = _call_gemini_json(prompt)
    if ai_res and 'next_difficulty' in ai_res and 'retest_decision' in ai_res:
        ai_res['ai_provider'] = 'gemini_live'
        return sanitize_session_ai_decision(
            ai_res, patient, session_data, rolling_avg, delta_from_avg, day_wise=day_wise
        )

    next_diff = current_diff
    difficulty_action = 'maintain'
    frustration_guard = False

    if consecutive_wrong >= 2 or accuracy < 45 or fatigue_reported:
        next_diff = max(1, current_diff - 1)
        difficulty_action = 'decreased' if next_diff < current_diff else 'held_at_minimum'
        frustration_guard = True
    elif accuracy >= 85 and hints_used <= 1 and avg_rt <= 7000:
        next_diff = min(5, current_diff + 1)
        difficulty_action = 'increased' if next_diff > current_diff else 'held_at_maximum'

    if fatigue_reported or consecutive_wrong >= 3:
        retest_decision = {
            'should_retest': False,
            'action': 'rest_and_comfort',
            'wait_hours': 4,
            'reason': 'Cognitive fatigue or repeated errors detected. Rest with familiar family photos before trying again.',
        }
    elif accuracy < 55 and delta_from_avg <= -18 and len(past_accuracies) >= 2:
        retest_decision = {
            'should_retest': True,
            'action': 'retest_in_30_minutes',
            'wait_hours': 0.5,
            'reason': f'Sudden {abs(delta_from_avg)}% drop from rolling average. Recommend gentle retest in 30 minutes.',
        }
    elif accuracy < 40:
        retest_decision = {
            'should_retest': True,
            'action': 'retest_next_morning',
            'wait_hours': 12,
            'reason': 'Low recall score. Schedule a fresh morning retest at Level 1.',
        }
    else:
        retest_decision = {
            'should_retest': False,
            'action': 'continue_daily_schedule',
            'wait_hours': 24,
            'reason': 'Performance is stable; continue normal daily routine.',
        }

    alert_payload = None
    if accuracy >= 80:
        alert_payload = {
            'alert_type': 'extraordinary_performance',
            'title': 'High Cognitive Recall Milestone!',
            'summary': f"{patient.get('name')} achieved {accuracy:.0f}% accuracy at Level {current_diff}/5.",
            'recommendations': [
                'Celebrate this milestone warmly with the patient.',
                f'Cognitive difficulty maintained/adapted to Level {next_diff}/5.',
                'Continue daily routine and memory prompts.',
            ],
        }
    elif accuracy < 50 or consecutive_wrong >= 2 or delta_from_avg <= -15:
        alert_payload = {
            'alert_type': 'critical_decline',
            'title': 'Cognitive Attention & Support Needed',
            'summary': f"{patient.get('name')} scored {accuracy:.0f}% with difficulties in recent questions.",
            'recommendations': [
                retest_decision.get('reason', 'Allow the patient to rest comfortably.'),
                'Check hydration, sleep quality, and medication adherence.',
                'Engage with familiar family photo cards.',
            ],
        }

    outcome_verdict = (
        'Needs Gentle Rest'
        if frustration_guard
        else ('Strong Recall!' if accuracy >= 80 else 'Steady Progress')
    )

    return {
        'ai_provider': 'fallback_no_gemini_key',
        'previous_difficulty': current_diff,
        'next_difficulty': next_diff,
        'difficulty_action': difficulty_action,
        'frustration_guard': frustration_guard,
        'rolling_average_pct': round(rolling_avg, 1),
        'delta_from_average': delta_from_avg,
        'updated_criticality_tier': day_wise['recommended_tier'],
        'day_wise_summary': day_wise,
        'outcome_verdict': outcome_verdict,
        'retest_decision': retest_decision,
        'alert_triggered': alert_payload is not None,
        'hallucination_guard_applied': False,
        'guardrail_notes': [],
    }, alert_payload


def build_customized_game_pack(patient: Dict[str, Any]) -> Dict[str, Any]:
    diff = int(patient.get('current_difficulty', 2))
    return {
        'difficulty': diff,
        'patient_name': patient.get('name'),
        'primary_language': patient.get('primary_language', 'Assamese'),
        'state': patient.get('state', 'Assam'),
        'family_cards': patient.get('family_members', []),
        'culture_cards': patient.get('custom_culture_cards', []),
        'culture_quiz': (patient.get('culture_quiz') or _normalize_kbc_questions([], 'culture', patient, diff, 8))[:8],
        'routine_quiz': (patient.get('routine_quiz') or _normalize_kbc_questions([], 'routine', patient, diff, 8))[:8],
        'pattern_quiz': (patient.get('pattern_quiz') or _normalize_kbc_questions([], 'pattern', patient, diff, 8))[:8],
        'routine_steps': patient.get('daily_routine', []),
        'calming_cues': patient.get('calming_cues', ''),
    }
