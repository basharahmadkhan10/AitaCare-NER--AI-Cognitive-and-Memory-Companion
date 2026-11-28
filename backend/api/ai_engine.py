"""
AI Deciding Brain powered by Google Gemini API with strict Anti-Hallucination
Guardrails:
1. Low-temperature (0.15) grounded prompting (strictly input-bound, no medical diagnoses).
2. Deterministic post-response schema & range validation.
3. Clinical safety invariants (prevents erratic difficulty jumps, false Mailtrap alerts,
   and unsafe retesting during fatigue).
"""
import json
import urllib.request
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

    # Free-tier resilient model cascade (falls back to deterministic engine if quota/network fails)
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


def _native_text(native_map: Dict[str, str], lang: str, english_text: str) -> str:
    if not lang or lang == 'English':
        return english_text
    return native_map.get(lang) or english_text


def _normalize_kbc_questions(
    raw_list: Any,
    fallback_prefix: str,
    setup_data: Dict[str, Any],
    target_count: int = 8,
) -> List[Dict[str, Any]]:
    """
    Ensures every KBC quiz has exactly `target_count` (20) questions
    and every question has strictly 4 options (A, B, C, D).
    """
    valid: List[Dict[str, Any]] = []
    for idx, q in enumerate(raw_list or []):
        if not isinstance(q, dict):
            continue
        question_text = str(q.get('question') or '').strip()
        opts = [str(o).strip() for o in (q.get('options') or []) if str(o).strip()]
        if not question_text or len(opts) < 4:
            continue
        opts = opts[:4]
        try:
            c_idx = int(q.get('correct_index', 0))
        except (TypeError, ValueError):
            c_idx = 0
        if c_idx < 0 or c_idx > 3:
            c_idx = 0
        valid.append({
            'id': str(q.get('id') or f'{fallback_prefix}_{idx}')[:40],
            'question': question_text[:220],
            'options': opts,
            'correct_index': c_idx,
            'hint': str(q.get('hint') or 'Think calmly about your daily life and home.')[:160],
            'emoji': str(q.get('emoji') or '🌿')[:8],
            'tone_seq': q.get('tone_seq') if isinstance(q.get('tone_seq'), list) else None,
        })

    # If Gemini returned fewer than 20, synthesize grounded variations from patient's own context
    state = setup_data.get('state', 'Assam')
    lang = setup_data.get('primary_language', 'Assamese')
    foods = [f.strip() for f in str(setup_data.get('favorite_foods', 'Lal Cha, Rice')).split(',') if f.strip()] or ['Lal Cha']
    music = setup_data.get('favorite_music', 'Regional Folk Song')
    occupation = setup_data.get('past_occupation', 'Homemaker')
    routine = setup_data.get('daily_routine') or []

    lang = setup_data.get('primary_language', 'Assamese')
    state = setup_data.get('state', 'Assam')

    if fallback_prefix == 'pattern':
        # Every question in Folk Tone & Memory KBC is directly linked to a distinct audio pattern:
        # 0 = Deep Drum, 1 = Bamboo Flute, 2 = High Bell, 3 = Bird Chirp
        sound_bank = [
            {
                'question': _native_text(
                    {'Assamese': 'ওপৰৰ "Listen to Chime" টিপক। আপুনি কোনটো শব্দ শুনিলে?', 'Nepali': 'माथि "Listen to Chime" थिच्नुहोस्। कुन आवाज सुन्नुभयो?'},
                    lang,
                    'Tap "Listen to Chime" above. Which sound did you hear?',
                ),
                'options': [
                    _native_text({'Assamese': 'ঢোলৰ গম্ভীৰ শব্দ', 'Nepali': 'मादल/ढोलको गहिरो आवाज'}, lang, 'Deep Dhol Drum'),
                    _native_text({'Assamese': 'মন্দিৰৰ ঘণ্টা', 'Nepali': 'मन्दिरको घण्टी'}, lang, 'High Temple Bell'),
                    _native_text({'Assamese': 'চৰাইৰ মাত', 'Nepali': 'चराको आवाज'}, lang, 'Bird Chirp'),
                    _native_text({'Assamese': 'একো শব্দ নাই', 'Nepali': 'कुनै आवाज छैन'}, lang, 'No Sound'),
                ],
                'correct_index': 0,
                'hint': _native_text({'Assamese': 'ঢোলৰ গধুৰ শব্দলৈ মন দিয়ক।', 'Nepali': 'गहिरो ढोलको आवाज सुन्नुहोस्।'}, lang, 'Listen for the low, warm drum thump.'),
                'emoji': '🥁',
                'tone_seq': [0, 0],
            },
            {
                'question': _native_text(
                    {'Assamese': 'ওপৰৰ "Listen to Chime" টিপক। কোনটো শব্দ বাজিল?', 'Nepali': 'माथि "Listen to Chime" थिच्नुहोस्। कुन आवाज बज्यो?'},
                    lang,
                    'Tap "Listen to Chime" above. Which sound did you hear?',
                ),
                'options': [
                    _native_text({'Assamese': 'ঢোলৰ শব্দ', 'Nepali': 'ढोलको आवाज'}, lang, 'Deep Dhol Drum'),
                    _native_text({'Assamese': 'মন্দিৰৰ মিঠা ঘণ্টা', 'Nepali': 'मन्दिरको घण्टी'}, lang, 'High Temple Bell'),
                    _native_text({'Assamese': 'বাঁহীৰ সুৰ', 'Nepali': 'बाँसुरीको धुन'}, lang, 'Bamboo Flute'),
                    _native_text({'Assamese': 'মেঘৰ গাজনি', 'Nepali': 'मेघ गर्जन'}, lang, 'Rain Thunder'),
                ],
                'correct_index': 1,
                'hint': _native_text({'Assamese': 'উচ্চ সুৰৰ ঘণ্টাৰ শব্দ শুনক।', 'Nepali': 'तिखो घण्टीको आवाज सुन्नुहोस्।'}, lang, 'A bright, ringing high bell tone.'),
                'emoji': '🔔',
                'tone_seq': [2, 2],
            },
            {
                'question': _native_text(
                    {'Assamese': 'ওপৰৰ "Listen to Chime" টিপক। প্ৰকৃতিৰ কোনটো শব্দ বাজিল?', 'Nepali': 'माथि "Listen to Chime" थिच्नुहोस्। प्रकृतिको कुन आवाज बज्यो?'},
                    lang,
                    'Tap "Listen to Chime" above. Which nature sound played?',
                ),
                'options': [
                    _native_text({'Assamese': 'ঢোলৰ শব্দ', 'Nepali': 'ढोलको आवाज'}, lang, 'Deep Dhol Drum'),
                    _native_text({'Assamese': 'বাঁহীৰ সুৰ', 'Nepali': 'बाँसुरीको धुन'}, lang, 'Bamboo Flute'),
                    _native_text({'Assamese': 'পুৱাৰ চৰাইৰ মাত', 'Nepali': 'बिहानको चराको आवाज'}, lang, 'Morning Bird Chirp'),
                    _native_text({'Assamese': 'ঘণ্টাৰ শব্দ', 'Nepali': 'घण्टीको आवाज'}, lang, 'Temple Bell'),
                ],
                'correct_index': 2,
                'hint': _native_text({'Assamese': 'চৰাইৰ মিঠা মাতলৈ মন দিয়ক।', 'Nepali': 'चराको मधुर आवाज सुन्नुहोस्।'}, lang, 'Listen for the quick cheerful double chirp.'),
                'emoji': '🐦',
                'tone_seq': [3],
            },
            {
                'question': _native_text(
                    {'Assamese': 'সুৰবোৰ ওপৰলৈ (তলৰ পৰা ওপৰলৈ) গ’ল নে তললৈ গ’ল?', 'Nepali': 'धुन माथि गयो कि तल झर्यो?'},
                    lang,
                    'Tap "Listen to Chime" above. Did the notes go UP (Low to High) or DOWN?',
                ),
                'options': [
                    _native_text({'Assamese': 'ওপৰলৈ গ’ল', 'Nepali': 'माथि गयो'}, lang, 'Went UP (Low to High)'),
                    _native_text({'Assamese': 'তললৈ নামিল', 'Nepali': 'तल झर्यो'}, lang, 'Went DOWN (High to Low)'),
                    _native_text({'Assamese': 'একেটা সুৰ', 'Nepali': 'एउटै धुन'}, lang, 'Stayed Flat'),
                    _native_text({'Assamese': 'মাত্ৰ ১ টা শব্দ', 'Nepali': '१ मात्र आवाज'}, lang, 'Only 1 Beat'),
                ],
                'correct_index': 0,
                'hint': _native_text({'Assamese': 'ঢোলৰ পৰা ঘণ্টালৈ সুৰ ওপৰলৈ গৈছে।', 'Nepali': 'ढोलबाट घण्टीतिर धुन माथि गएको छ।'}, lang, 'Starts with Deep Drum and rises to High Bell.'),
                'emoji': '🎶',
                'tone_seq': [0, 1, 2],
            },
            {
                'question': _native_text(
                    {'Assamese': 'সুৰবোৰ ওপৰৰ পৰা তললৈ নামি আহিল নেকি?', 'Nepali': 'धुन माथिबाट तल झर्यो कि?'},
                    lang,
                    'Tap "Listen to Chime" above. Did the notes go DOWN (High to Low)?',
                ),
                'options': [
                    _native_text({'Assamese': 'ওপৰলৈ গ’ল', 'Nepali': 'माथि गयो'}, lang, 'Went UP (Low to High)'),
                    _native_text({'Assamese': 'হয়, ওপৰৰ পৰা তললৈ নামিল', 'Nepali': 'हो, माथिबाट तल झर्यो'}, lang, 'Went DOWN (High to Low)'),
                    _native_text({'Assamese': 'একেটা সুৰ দুবাৰ', 'Nepali': 'एउटै धुन दुई पटक'}, lang, 'Same Note Twice'),
                    _native_text({'Assamese': 'শব্দ নাই', 'Nepali': 'आवाज छैन'}, lang, 'Silent'),
                ],
                'correct_index': 1,
                'hint': _native_text({'Assamese': 'ঘণ্টাৰ পৰা ঢোললৈ তললৈ নামিছে।', 'Nepali': 'घण्टीबाट ढोलतिर तल झरेको छ।'}, lang, 'Starts high with the Bell and steps down to the Drum.'),
                'emoji': '🎋',
                'tone_seq': [2, 1, 0],
            },
            {
                'question': _native_text(
                    {'Assamese': 'ঢোলটো কেইবাৰ বাজিল গণনা কৰক।', 'Nepali': 'ढोल कति पटक बज्यो गन्नुहोस्।'},
                    lang,
                    'Tap "Listen to Chime" above. How many beats did the Drum play?',
                ),
                'options': [
                    _native_text({'Assamese': '২ বাৰ', 'Nepali': '२ पटक'}, lang, '2 Beats'),
                    _native_text({'Assamese': '৩ বাৰ', 'Nepali': '३ पटक'}, lang, '3 Beats'),
                    _native_text({'Assamese': '৪ বাৰ', 'Nepali': '४ पटक'}, lang, '4 Beats'),
                    _native_text({'Assamese': '৫ বাৰ', 'Nepali': '५ पटक'}, lang, '5 Beats'),
                ],
                'correct_index': 1,
                'hint': _native_text({'Assamese': 'প্ৰতিটো ঢোলৰ শব্দ মন দি গণক।', 'Nepali': 'प्रत्येक ढोलको आवाज ध्यान दिएर गन्नुहोस्।'}, lang, 'Count each deep drum beat carefully.'),
                'emoji': '🥁',
                'tone_seq': [0, 0, 0],
            },
        ]
        # Build 20 sound-linked questions (preserving any Gemini questions that actually have valid tone_seq)
        sound_valid = [q for q in valid if q.get('tone_seq')]
        idx = 0
        while len(sound_valid) < target_count:
            tpl = sound_bank[idx % len(sound_bank)]
            sound_valid.append({
                'id': f'pattern_sound_{len(sound_valid)}',
                'question': tpl['question'],
                'options': list(tpl['options']),
                'correct_index': tpl['correct_index'],
                'hint': tpl['hint'],
                'emoji': tpl['emoji'],
                'tone_seq': list(tpl['tone_seq']),
            })
            idx += 1
        return sound_valid[:target_count]

    seed_templates = [
        {
            'question': f'Which of these is one of {setup_data.get("name", "your")} favorite foods or drinks?',
            'options': [foods[0], 'Frozen Pizza', 'Tacos', 'Espresso Shot'],
            'correct_index': 0,
            'hint': f'Enjoyed regularly at home in {state}.',
            'emoji': '🍵',
        },
        {
            'question': f'Which language is spoken most comfortably at home?',
            'options': ['Spanish', lang, 'French', 'German'],
            'correct_index': 1,
            'hint': f'Your mother tongue in {state}.',
            'emoji': '🗣️',
        },
        {
            'question': f'Which music brings comfort and happy memories?',
            'options': ['Heavy Metal', 'Techno Beat', music, 'Opera'],
            'correct_index': 2,
            'hint': 'Warm traditional melody from home.',
            'emoji': '🎵',
        },
        {
            'question': f'Which role was an important part of life and daily pride?',
            'options': ['Astronaut', 'Deep Sea Diver', 'Race Car Driver', occupation],
            'correct_index': 3,
            'hint': f'Connected to life in {state}.',
            'emoji': '🏡',
        },
    ]
    for step in routine:
        if isinstance(step, dict) and step.get('time') and step.get('task'):
            seed_templates.append({
                'question': f'What is normally scheduled around {step["time"]}?',
                'options': [step['task'], 'Midnight Drive', 'Snowboarding', 'Late Night Movie'],
                'correct_index': 0,
                'hint': 'Part of your daily routine.',
                'emoji': '⏰',
            })

    i = 0
    while len(valid) < target_count:
        tpl = seed_templates[i % len(seed_templates)]
        valid.append({
            'id': f'{fallback_prefix}_gen_{len(valid)}',
            'question': tpl['question'],
            'options': list(tpl['options']),
            'correct_index': tpl['correct_index'],
            'hint': tpl['hint'],
            'emoji': tpl['emoji'],
            'tone_seq': tpl.get('tone_seq'),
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
        'culture_quiz': _normalize_kbc_questions(ai_res.get('culture_quiz'), 'culture', setup_data, 8),
        'routine_quiz': _normalize_kbc_questions(ai_res.get('routine_quiz'), 'routine', setup_data, 8),
        'pattern_quiz': _normalize_kbc_questions(ai_res.get('pattern_quiz'), 'pattern', setup_data, 8),
    }


def sanitize_session_ai_decision(
    ai_res: Dict[str, Any],
    patient: Dict[str, Any],
    session_data: Dict[str, Any],
    rolling_avg: float,
    delta_from_avg: float,
) -> Tuple[Dict[str, Any], Optional[Dict[str, Any]]]:
    """
    Anti-Hallucination & Clinical Safety Guardrail for session decisions:
    - Enforces +/-1 max difficulty step per session
    - Overrides unsafe retest recommendations during fatigue/repeated errors
    - Blocks false-positive Mailtrap alerts that contradict actual accuracy metrics
    """
    guardrail_notes: List[str] = []
    accuracy = float(session_data.get('accuracy_pct', 0))
    consecutive_wrong = int(session_data.get('consecutive_wrong', 0))
    hints_used = int(session_data.get('hints_used', 0))
    fatigue_reported = bool(session_data.get('fatigue_reported', False))
    current_diff = int(patient.get('current_difficulty', 2))
    current_tier = patient.get('criticality_tier', 'Moderate')

    # 1. Difficulty step-size guardrail (+/-1 max)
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

    # 2. Retest safety guardrail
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

    # 3. Tier validation
    new_tier = ai_res.get('updated_criticality_tier')
    if new_tier not in ALLOWED_TIERS:
        new_tier = current_tier

    # 4. Mailtrap Alert anti-hallucination guardrail (block contradictory alerts)
    alert_payload = ai_res.get('alert_payload')
    if isinstance(alert_payload, dict):
        a_type = alert_payload.get('alert_type')
        if a_type == 'extraordinary_performance' and (accuracy < 85 or hints_used > 1):
            alert_payload = None
            guardrail_notes.append('Blocked false extraordinary_performance alert (accuracy < 85% or hints > 1).')
        elif a_type == 'critical_decline' and (accuracy >= 60 and consecutive_wrong < 3):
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
    else:
        alert_payload = None

    sanitized_decision = {
        'ai_provider': ai_res.get('ai_provider', 'gemini_live'),
        'previous_difficulty': current_diff,
        'next_difficulty': next_diff,
        'difficulty_action': diff_action,
        'frustration_guard': frustration_guard,
        'rolling_average_pct': round(rolling_avg, 1),
        'delta_from_average': delta_from_avg,
        'updated_criticality_tier': new_tier,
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
    """
    Uses Gemini AI with strict grounding and post-validation to evaluate
    patient criticality and generate custom NER cultural game cards.
    """
    prompt = f"""
You are a cautious geriatric dementia support AI for North East India (NER).
STRICT GROUNDING RULES:
- ONLY use facts, names, state, district, language, and symptoms explicitly present in the Patient Data below.
- NEVER invent medical diagnoses, prescriptions, medications, or fabricated personal details.
- Frame care plans as supportive caregiver guidance only.

Return ONLY valid JSON with these exact keys:
- "criticality_score": integer 5..100
- "criticality_tier": one of "Mild", "Moderate", "Critical"
- "initial_difficulty": integer 1..5 (1 for Critical, 2 for Moderate, 3 for Mild)
- "recommended_session_minutes": integer 5..12
- "recommended_focus_domains": array of strings from ["family_recognition", "ner_culture", "daily_routine", "pattern_recall"]
- "root_cause_care_plan": array of 3-4 concise, practical care recommendations grounded strictly in the provided profile
- "custom_culture_cards": array of 6 culturally authentic memory cards specific to {setup_data.get('state', 'Assam')} and {setup_data.get('primary_language', 'Assamese')}. Each item MUST have: "id", "name", "local_label", "region", "category", "emoji", "hint".
- "culture_quiz": array of 8 engaging multiple-choice questions about {setup_data.get('state', 'Assam')}, NER festivals, local food, nature, and {setup_data.get('primary_language', 'Assamese')} culture. Each MUST have: "question", "options" (exactly 4 distinct choices), "correct_index" (0..3), "hint", "emoji".
- "routine_quiz": array of 8 gentle multiple-choice questions based on the patient's daily_routine, favorite_foods, favorite_music, and past_occupation. Each MUST have: "question", "options" (exactly 4 distinct choices), "correct_index" (0..3), "hint", "emoji".
- "pattern_quiz": array of 8 cognitive memory & sound/pattern questions for NER elders. Each MUST have: "question", "options" (exactly 4 distinct choices), "correct_index" (0..3), "hint", "emoji".

PURE LANGUAGE RULE (CRITICAL):
- The patient's chosen primary language is "{setup_data.get('primary_language', 'Assamese')}".
- Write EVERY "question", EVERY item in "options", and EVERY "hint" in culture_quiz and routine_quiz PURELY in {setup_data.get('primary_language', 'Assamese')}.
- If primary_language is "English", write everything purely in clear, simple English (no other language).
- If primary_language is a regional NER language (e.g., Assamese, Nepali, Khasi, Mizo, Manipuri, Bodo), write purely in that chosen language.

Patient Data:
{json.dumps(setup_data, default=str)}
"""
    ai_res = _call_gemini_json(prompt)
    if ai_res and isinstance(ai_res.get('custom_culture_cards'), list) and len(ai_res['custom_culture_cards']) >= 2:
        sanitized = _sanitize_setup_ai(ai_res, setup_data)
        if len(sanitized['custom_culture_cards']) >= 2:
            return sanitized

    # Deterministic fallback when GEMINI_API_KEY is missing or response invalid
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
    lang = setup_data.get('primary_language', 'Local Language')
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
        'culture_quiz': _normalize_kbc_questions([], 'culture', setup_data, 8),
        'routine_quiz': _normalize_kbc_questions([], 'routine', setup_data, 8),
        'pattern_quiz': _normalize_kbc_questions([], 'pattern', setup_data, 8),
    }


def evaluate_session_and_decide(
    patient: Dict[str, Any],
    session_data: Dict[str, Any],
    recent_sessions: List[Dict[str, Any]],
) -> Tuple[Dict[str, Any], Optional[Dict[str, Any]]]:
    """
    AI Deciding Brain: uses Gemini AI + strict anti-hallucination guardrails
    to decide difficulty adjustments, retest timing, and Mailtrap family alerts.
    """
    accuracy = float(session_data.get('accuracy_pct', 0))
    avg_rt = float(session_data.get('avg_reaction_ms', 5000))
    consecutive_wrong = int(session_data.get('consecutive_wrong', 0))
    hints_used = int(session_data.get('hints_used', 0))
    fatigue_reported = bool(session_data.get('fatigue_reported', False))
    current_diff = int(patient.get('current_difficulty', 2))
    current_tier = patient.get('criticality_tier', 'Moderate')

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
- "updated_criticality_tier": one of "Mild", "Moderate", "Critical"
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
- Rolling Avg Accuracy: {rolling_avg:.1f}%
- Latest Session: accuracy={accuracy}%, avg_reaction_ms={avg_rt}, consecutive_wrong={consecutive_wrong}, hints_used={hints_used}, fatigue_reported={fatigue_reported}
"""
    ai_res = _call_gemini_json(prompt)
    if ai_res and 'next_difficulty' in ai_res and 'retest_decision' in ai_res:
        ai_res['ai_provider'] = 'gemini_live'
        return sanitize_session_ai_decision(ai_res, patient, session_data, rolling_avg, delta_from_avg)

    # Deterministic safety fallback when GEMINI_API_KEY is not configured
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

    new_tier = current_tier
    alert_payload = None
    if accuracy >= 90 and hints_used == 0 and (len(past_accuracies) == 0 or delta_from_avg >= 10 or current_diff >= 3):
        if current_tier == 'Moderate' and rolling_avg >= 80:
            new_tier = 'Mild'
        alert_payload = {
            'alert_type': 'extraordinary_performance',
            'title': 'Extraordinary Cognitive Performance!',
            'summary': f"{patient.get('name')} achieved {accuracy:.0f}% accuracy with zero hints at Level {current_diff}/5.",
            'recommendations': [
                'Celebrate this milestone warmly with the patient.',
                f'Difficulty adapted to Level {next_diff}/5.',
                'Continue daily routine and family photo conversations.',
            ],
        }
    elif accuracy < 40 or (delta_from_avg <= -22 and len(past_accuracies) >= 2) or consecutive_wrong >= 4:
        if current_tier == 'Mild':
            new_tier = 'Moderate'
        elif current_tier == 'Moderate' and accuracy < 35:
            new_tier = 'Critical'
        alert_payload = {
            'alert_type': 'critical_decline',
            'title': 'Critical Cognitive Attention Needed',
            'summary': f"{patient.get('name')} scored {accuracy:.0f}% with {consecutive_wrong} consecutive wrong answers.",
            'recommendations': [
                retest_decision['reason'],
                'Check hydration, sleep quality, and medication adherence.',
                'Share progression report with your physician if decline persists.',
            ],
        }

    return {
        'ai_provider': 'fallback_no_gemini_key',
        'previous_difficulty': current_diff,
        'next_difficulty': next_diff,
        'difficulty_action': difficulty_action,
        'frustration_guard': frustration_guard,
        'rolling_average_pct': round(rolling_avg, 1),
        'delta_from_average': delta_from_avg,
        'updated_criticality_tier': new_tier,
        'retest_decision': retest_decision,
        'alert_triggered': alert_payload is not None,
        'hallucination_guard_applied': False,
        'guardrail_notes': [],
    }, alert_payload


def build_customized_game_pack(patient: Dict[str, Any]) -> Dict[str, Any]:
    """Builds the game pack purely from user-uploaded family data and AI-generated 20-question KBC quizzes."""
    return {
        'difficulty': int(patient.get('current_difficulty', 2)),
        'patient_name': patient.get('name'),
        'primary_language': patient.get('primary_language', 'Assamese'),
        'state': patient.get('state', 'Assam'),
        'family_cards': patient.get('family_members', []),
        'culture_cards': patient.get('custom_culture_cards', []),
        'culture_quiz': (patient.get('culture_quiz') or _normalize_kbc_questions([], 'culture', patient, 8))[:8],
        'routine_quiz': (patient.get('routine_quiz') or _normalize_kbc_questions([], 'routine', patient, 8))[:8],
        'pattern_quiz': (patient.get('pattern_quiz') or _normalize_kbc_questions([], 'pattern', patient, 8))[:8],
        'routine_steps': patient.get('daily_routine', []),
        'calming_cues': patient.get('calming_cues', ''),
    }
