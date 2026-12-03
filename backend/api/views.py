import uuid
from datetime import datetime, timezone

from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .ai_engine import (
    analyze_initial_criticality,
    build_customized_game_pack,
    compute_day_wise_progression,
    evaluate_session_and_decide,
    generate_quizzes_for_difficulty,
)
from .auth import create_tokens, decode_token, hash_password, require_auth, verify_password
from .db import get_collection, mongo_manager
from .imagekit_service import upload_image_to_imagekit
from .mailtrap_service import send_family_alert


@api_view(['GET'])
def health_check(request):
    try:
        db = mongo_manager.get_db()
        db.command('ping')
        return Response({
            'status': 'ok',
            'service': 'NER Dementia Care AI Platform',
            'mongodb_atlas_connected': True,
            'storage_mode': 'mongodb_atlas',
        })
    except Exception as exc:
        return Response(
            {
                'status': 'error',
                'service': 'NER Dementia Care AI Platform',
                'mongodb_atlas_connected': False,
                'error': str(exc),
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )


@api_view(['POST'])
def register_caregiver(request):
    data = request.data
    name = (data.get('name') or '').strip()
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''
    phone = (data.get('phone') or '').strip()

    if not name or not email or len(password) < 6:
        return Response(
            {'error': 'Name, valid email, and password (min 6 chars) are required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    users_col = get_collection('users')
    if users_col.find_one({'email': email}):
        return Response(
            {'error': 'An account with this email already exists.'},
            status=status.HTTP_409_CONFLICT,
        )

    user_id = str(uuid.uuid4())
    user_doc = {
        'id': user_id,
        'name': name,
        'email': email,
        'phone': phone,
        'password_hash': hash_password(password),
        'role': 'caregiver',
        'created_at': datetime.now(timezone.utc).isoformat(),
    }
    users_col.insert_one(dict(user_doc))

    tokens = create_tokens(user_id, email, name)
    return Response(
        {
            'user': {'id': user_id, 'name': name, 'email': email, 'phone': phone},
            'tokens': tokens,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
def login_caregiver(request):
    data = request.data
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''

    users_col = get_collection('users')
    user = users_col.find_one({'email': email})
    if not user or not verify_password(password, user.get('password_hash', '')):
        return Response(
            {'error': 'Invalid email or password.'},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    tokens = create_tokens(user['id'], user['email'], user['name'])
    return Response({
        'user': {
            'id': user['id'],
            'name': user['name'],
            'email': user['email'],
            'phone': user.get('phone', ''),
        },
        'tokens': tokens,
    })


@api_view(['POST'])
def refresh_token_view(request):
    refresh = request.data.get('refresh') or ''
    payload = decode_token(refresh, expected_type='refresh')
    if not payload:
        return Response({'error': 'Invalid refresh token.'}, status=status.HTTP_401_UNAUTHORIZED)

    user = get_collection('users').find_one({'id': payload['sub']})
    if not user:
        return Response({'error': 'User not found.'}, status=status.HTTP_401_UNAUTHORIZED)

    tokens = create_tokens(user['id'], user['email'], user['name'])
    return Response({'tokens': tokens})


@api_view(['GET', 'POST'])
@require_auth
def patient_setup_view(request):
    """
    GET: Fetch the caregiver's patient profile + customized game pack.
    POST: Complete or update Setup Mode (in-depth patient details, photos, daily life,
          connected family emails) and run AI initial criticality analysis.
    """
    caregiver_id = request.auth_user['id']
    patients_col = get_collection('patients')

    if request.method == 'GET':
        patient = patients_col.find_one({'caregiver_id': caregiver_id})
        if not patient:
            return Response({'setup_completed': False, 'patient': None})
        patient_clean = {k: v for k, v in patient.items() if k != '_id'}
        return Response({
            'setup_completed': True,
            'patient': patient_clean,
            'game_pack': build_customized_game_pack(patient_clean),
        })

    data = request.data
    name = (data.get('name') or '').strip()
    if not name:
        return Response({'error': 'Patient name is required.'}, status=status.HTTP_400_BAD_REQUEST)

    ai_baseline = analyze_initial_criticality(data)
    existing = patients_col.find_one({'caregiver_id': caregiver_id})
    patient_id = existing['id'] if existing else str(uuid.uuid4())

    family_emails = data.get('connected_family_emails', [])
    if isinstance(family_emails, str):
        family_emails = [e.strip() for e in family_emails.split(',') if e.strip()]
    if request.auth_user['email'] not in family_emails:
        family_emails.append(request.auth_user['email'])

    patient_doc = {
        'id': patient_id,
        'caregiver_id': caregiver_id,
        'name': name,
        'age': int(data.get('age') or 70),
        'gender': data.get('gender', 'Female'),
        'state': data.get('state', 'Assam'),
        'district': data.get('district', ''),
        'primary_language': data.get('primary_language', 'Assamese'),
        'secondary_language': data.get('secondary_language', 'English'),
        'education_level': data.get('education_level', 'Primary'),
        'past_occupation': data.get('past_occupation', 'Farming / Homemaker'),
        'forgetfulness_freq': data.get('forgetfulness_freq', 'occasional'),
        'disorientation_level': data.get('disorientation_level', 'mild'),
        'communication_difficulty': data.get('communication_difficulty', 'none'),
        'daily_independence': data.get('daily_independence', 'needs_reminders'),
        'sleep_disturbance': data.get('sleep_disturbance', 'none'),
        'wandering_risk': bool(data.get('wandering_risk', False)),
        'medical_conditions': data.get('medical_conditions', []),
        'favorite_foods': data.get('favorite_foods', 'Assam Tea, Rice, Local Fruits'),
        'favorite_music': data.get('favorite_music', 'Bihu / Regional Folk Songs'),
        'calming_cues': data.get('calming_cues', 'Family photos and gentle folk songs'),
        'daily_routine': data.get('daily_routine', []),
        'family_members': data.get('family_members', []),
        'connected_family_emails': family_emails,
        'caregiver_phone': (data.get('caregiver_phone') or request.auth_user.get('phone') or '').strip(),
        'caregiver_pin': str(data.get('caregiver_pin') or '1234').strip()[:8],
        'voice_profile': data.get('voice_profile', 'indian_calm'),
        'criticality_score': ai_baseline['criticality_score'],
        'criticality_tier': ai_baseline['criticality_tier'],
        'current_difficulty': ai_baseline['initial_difficulty'],
        'recommended_session_minutes': ai_baseline['recommended_session_minutes'],
        'recommended_focus_domains': ai_baseline['recommended_focus_domains'],
        'root_cause_care_plan': ai_baseline['root_cause_care_plan'],
        'custom_culture_cards': ai_baseline.get('custom_culture_cards', []),
        'culture_quiz': ai_baseline.get('culture_quiz', []),
        'routine_quiz': ai_baseline.get('routine_quiz', []),
        'pattern_quiz': ai_baseline.get('pattern_quiz', []),
        'ai_provider': ai_baseline.get('ai_provider', 'gemini_live'),
        'setup_completed': True,
        'updated_at': datetime.now(timezone.utc).isoformat(),
    }

    patients_col.update_one({'caregiver_id': caregiver_id}, {'$set': dict(patient_doc)}, upsert=True)

    initial_alert = None
    if ai_baseline['criticality_tier'] == 'Critical':
        initial_alert = send_family_alert(
            patient=patient_doc,
            alert_type='critical_decline',
            title='Initial Setup: High Criticality Baseline Detected',
            summary=(
                f"Setup completed for {name}. AI baseline criticality is {ai_baseline['criticality_score']}/100 "
                f"({ai_baseline['criticality_tier']}). Difficulty has been set to gentle Level 1/5."
            ),
            recommendations=ai_baseline['root_cause_care_plan'],
            metrics={
                'accuracy_pct': 'Baseline',
                'difficulty_level': ai_baseline['initial_difficulty'],
                'criticality_tier': ai_baseline['criticality_tier'],
            },
        )

    return Response(
        {
            'patient': patient_doc,
            'ai_baseline': ai_baseline,
            'game_pack': build_customized_game_pack(patient_doc),
            'initial_alert': initial_alert,
        },
        status=status.HTTP_200_OK,
    )


@api_view(['POST'])
@require_auth
def submit_game_session(request):
    """
    Records a game session (supports offline-queued sync via client_session_id),
    runs AI Deciding Brain, updates patient difficulty/tier, and dispatches
    Mailtrap alerts to all connected family members when triggered.
    """
    caregiver_id = request.auth_user['id']
    patients_col = get_collection('patients')
    sessions_col = get_collection('sessions')

    patient = patients_col.find_one({'caregiver_id': caregiver_id})
    if not patient:
        return Response({'error': 'Complete patient setup first.'}, status=status.HTTP_404_NOT_FOUND)

    data = request.data
    client_session_id = data.get('client_session_id')
    if client_session_id:
        existing_session = sessions_col.find_one({'client_session_id': client_session_id})
        if existing_session:
            clean = {k: v for k, v in existing_session.items() if k != '_id'}
            return Response({'session': clean, 'deduplicated': True})

    recent_sessions = list(sessions_col.find({'patient_id': patient['id']}))
    ai_decision, alert_payload = evaluate_session_and_decide(patient, data, recent_sessions)

    session_doc = {
        'id': str(uuid.uuid4()),
        'client_session_id': client_session_id,
        'patient_id': patient['id'],
        'caregiver_id': caregiver_id,
        'game_type': data.get('game_type', 'ner_culture'),
        'accuracy_pct': float(data.get('accuracy_pct', 0)),
        'avg_reaction_ms': float(data.get('avg_reaction_ms', 4000)),
        'consecutive_wrong': int(data.get('consecutive_wrong', 0)),
        'hints_used': int(data.get('hints_used', 0)),
        'fatigue_reported': bool(data.get('fatigue_reported', False)),
        'difficulty_played': int(data.get('difficulty_played', patient.get('current_difficulty', 2))),
        'domain_scores': data.get('domain_scores') if isinstance(data.get('domain_scores'), dict) else None,
        'ai_decision': ai_decision,
        'created_at': data.get('played_at') or datetime.now(timezone.utc).isoformat(),
    }
    sessions_col.insert_one(dict(session_doc))

    # Update patient adaptive state & regenerate level-calibrated quizzes if difficulty changed
    update_fields = {
        'current_difficulty': ai_decision['next_difficulty'],
        'criticality_tier': ai_decision['updated_criticality_tier'],
        'last_retest_decision': ai_decision['retest_decision'],
        'day_wise_summary': ai_decision.get('day_wise_summary'),
        'updated_at': datetime.now(timezone.utc).isoformat(),
    }
    next_diff = ai_decision['next_difficulty']
    if next_diff != patient.get('current_difficulty'):
        adapted_quizzes = generate_quizzes_for_difficulty(patient, next_diff)
        if adapted_quizzes:
            update_fields.update(adapted_quizzes)
            update_fields[f'culture_quiz_lvl_{next_diff}'] = adapted_quizzes.get('culture_quiz', [])
            update_fields[f'routine_quiz_lvl_{next_diff}'] = adapted_quizzes.get('routine_quiz', [])
            update_fields[f'pattern_quiz_lvl_{next_diff}'] = adapted_quizzes.get('pattern_quiz', [])

    patients_col.update_one({'id': patient['id']}, {'$set': update_fields})

    # Dispatch Mailtrap email report on EVERY training session
    report_title = (
        alert_payload.get('title')
        if alert_payload
        else f"Completed {session_doc['game_type'].replace('_', ' ').title()} ({session_doc['accuracy_pct']:.0f}% Recall)"
    )
    report_type = (
        alert_payload.get('alert_type')
        if alert_payload
        else ('extraordinary_performance' if session_doc['accuracy_pct'] >= 80 else 'training_session')
    )
    domain_scores = session_doc.get('domain_scores')
    domain_note = ''
    if domain_scores:
        parts = [f"{k.replace('_', ' ').title()}: {v:.0f}%" for k, v in domain_scores.items()]
        domain_note = ' Domain breakdown — ' + ', '.join(parts) + '.'

    report_summary = (
        alert_payload.get('summary')
        if alert_payload
        else f"{patient.get('name')} completed a session with {session_doc['accuracy_pct']:.0f}% recall accuracy and {session_doc['avg_reaction_ms']/1000:.1f}s average reaction time.{domain_note}"
    )
    report_recommendations = (
        alert_payload.get('recommendations')
        if alert_payload
        else [
            ai_decision.get('retest_decision', {}).get('reason', 'Continue supportive daily routine.'),
            f"Next session calibrated to Difficulty Level {ai_decision['next_difficulty']}/5.",
            'Maintain gentle hydration and comforting daily activities.',
        ]
    )

    alert_doc = send_family_alert(
        patient=patient,
        alert_type=report_type,
        title=report_title,
        summary=report_summary,
        recommendations=report_recommendations,
        metrics={
            'game_type': session_doc['game_type'],
            'accuracy_pct': session_doc['accuracy_pct'],
            'avg_reaction_sec': round(session_doc['avg_reaction_ms'] / 1000, 1),
            'difficulty_level': ai_decision['next_difficulty'],
            'previous_difficulty': patient.get('current_difficulty', 2),
            'criticality_tier': ai_decision['updated_criticality_tier'],
        },
        caregiver_email=request.auth_user.get('email', ''),
    )

    return Response(
        {
            'session': session_doc,
            'ai_decision': ai_decision,
            'alert_sent': alert_doc,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(['GET'])
@require_auth
def progression_dashboard(request):
    """Returns progression history, domain averages, AI retest state, and Mailtrap alert logs."""
    caregiver_id = request.auth_user['id']
    patient = get_collection('patients').find_one({'caregiver_id': caregiver_id})
    if not patient:
        return Response({'error': 'Patient profile not found.'}, status=status.HTTP_404_NOT_FOUND)

    sessions = get_collection('sessions').find({'patient_id': patient['id']})
    alerts = get_collection('alerts').find({'patient_id': patient['id']}).sort('created_at', -1)

    clean_sessions = [{k: v for k, v in s.items() if k != '_id'} for s in sessions]
    clean_alerts = [{k: v for k, v in a.items() if k != '_id'} for a in alerts]
    clean_patient = {k: v for k, v in patient.items() if k != '_id'}

    total_sessions = len(clean_sessions)
    avg_accuracy = (
        round(sum(s['accuracy_pct'] for s in clean_sessions) / total_sessions, 1)
        if total_sessions > 0
        else 0
    )

    day_wise = compute_day_wise_progression(clean_sessions, clean_patient.get('criticality_tier', 'Moderate'))

    return Response({
        'patient': clean_patient,
        'summary': {
            'total_sessions': total_sessions,
            'average_accuracy_pct': avg_accuracy,
            'current_difficulty': clean_patient.get('current_difficulty', 2),
            'criticality_tier': clean_patient.get('criticality_tier', 'Moderate'),
            'last_retest_decision': clean_patient.get('last_retest_decision'),
            'day_wise_summary': day_wise,
        },
        'sessions': clean_sessions[-20:],
        'alerts': clean_alerts,
    })


@api_view(['POST'])
@require_auth
def upload_media_view(request):
    """
    Uploads family member photos to ImageKit.io CDN and returns the public URL.
    """
    file_data = request.data.get('file_data') or ''
    file_name = (request.data.get('file_name') or f'family_{uuid.uuid4().hex[:8]}.jpg').strip()
    if not file_data:
        return Response({'error': 'file_data (base64 data URI) is required.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        uploaded = upload_image_to_imagekit(file_data, file_name)
        return Response(uploaded, status=status.HTTP_201_CREATED)
    except ValueError as exc:
        return Response({'error': str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
    except Exception as exc:
        return Response({'error': str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


@api_view(['POST'])
@require_auth
def update_voice_profile_view(request):
    """Updates the preferred TTS voice & accent profile from Caregiver Dashboard."""
    caregiver_id = request.auth_user['id']
    voice_profile = (request.data.get('voice_profile') or 'indian_calm').strip()
    get_collection('patients').update_one(
        {'caregiver_id': caregiver_id},
        {'$set': {'voice_profile': voice_profile, 'updated_at': datetime.now(timezone.utc).isoformat()}},
    )
    return Response({'voice_profile': voice_profile})
