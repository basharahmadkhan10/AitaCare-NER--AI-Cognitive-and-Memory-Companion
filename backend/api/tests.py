import uuid
from django.test import SimpleTestCase
from rest_framework.test import APIClient

from .ai_engine import sanitize_session_ai_decision
from .db import get_collection
from .forms import ClinicalNoteForm


class NERDementiaCareBackendTests(SimpleTestCase):
    def setUp(self):
        self.client = APIClient()
        self.test_email = f'ananya.{uuid.uuid4().hex[:8]}@example.com'

    def test_full_auth_setup_ai_brain_and_alerts_flow(self):
        res = self.client.get('/api/patient/setup/')
        self.assertEqual(res.status_code, 401)

        reg = self.client.post(
            '/api/auth/register/',
            {
                'name': 'Ananya Bora',
                'email': self.test_email,
                'password': 'StrongPassword123',
                'phone': '+919876543210',
            },
            format='json',
        )
        self.assertEqual(reg.status_code, 201)
        token = reg.data['tokens']['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        setup_res = self.client.post(
            '/api/patient/setup/',
            {
                'name': 'Aita (Grandmother)',
                'age': 76,
                'gender': 'Female',
                'state': 'Assam',
                'district': 'Jorhat',
                'primary_language': 'Assamese',
                'past_occupation': 'Handloom Weaver & Homemaker',
                'forgetfulness_freq': 'frequent',
                'disorientation_level': 'moderate',
                'communication_difficulty': 'mild',
                'daily_independence': 'needs_reminders',
                'sleep_disturbance': 'mild',
                'wandering_risk': True,
                'connected_family_emails': ['son@example.com', 'daughter@example.com'],
                'daily_routine': [
                    {'time': '07:00 AM', 'task': 'Morning Lal Cha & Walk'},
                    {'time': '09:00 AM', 'task': 'Morning Blood Pressure Medicine'},
                ],
                'family_members': [
                    {'id': 'f1', 'name': 'Rohan', 'relation': 'Grandson', 'note': 'Lives in Guwahati'}
                ],
            },
            format='json',
        )
        self.assertEqual(setup_res.status_code, 200)
        self.assertTrue(setup_res.data['patient']['setup_completed'])
        self.assertIn(setup_res.data['ai_baseline']['criticality_tier'], ('Moderate', 'Critical'))

        sync_id = f'offline-sync-{uuid.uuid4().hex[:6]}'
        good_session = self.client.post(
            '/api/games/session/',
            {
                'client_session_id': sync_id,
                'game_type': 'ner_culture',
                'accuracy_pct': 95,
                'avg_reaction_ms': 3200,
                'consecutive_wrong': 0,
                'hints_used': 0,
                'fatigue_reported': False,
                'difficulty_played': 2,
            },
            format='json',
        )
        self.assertEqual(good_session.status_code, 201)
        self.assertTrue(good_session.data['ai_decision']['alert_triggered'])
        self.assertEqual(good_session.data['alert_sent']['alert_type'], 'extraordinary_performance')
        self.assertIn('son@example.com', good_session.data['alert_sent']['recipients'])

        dup_session = self.client.post(
            '/api/games/session/',
            {
                'client_session_id': sync_id,
                'game_type': 'ner_culture',
                'accuracy_pct': 95,
            },
            format='json',
        )
        self.assertEqual(dup_session.status_code, 200)
        self.assertTrue(dup_session.data['deduplicated'])

        hard_session = self.client.post(
            '/api/games/session/',
            {
                'client_session_id': f'offline-sync-{uuid.uuid4().hex[:6]}',
                'game_type': 'family_memory',
                'accuracy_pct': 30,
                'avg_reaction_ms': 9500,
                'consecutive_wrong': 3,
                'hints_used': 3,
                'fatigue_reported': True,
                'difficulty_played': 3,
            },
            format='json',
        )
        self.assertEqual(hard_session.status_code, 201)
        decision = hard_session.data['ai_decision']
        self.assertTrue(decision['frustration_guard'])
        self.assertEqual(decision['retest_decision']['action'], 'rest_and_comfort')
        self.assertFalse(decision['retest_decision']['should_retest'])

        dash = self.client.get('/api/dashboard/progression/')
        self.assertEqual(dash.status_code, 200)
        self.assertGreaterEqual(dash.data['summary']['total_sessions'], 2)


class SyllabusPortalTests(SimpleTestCase):
    def setUp(self):
        self.email = f'portal.{uuid.uuid4().hex[:8]}@example.com'
        self.client.post(
            '/api/auth/register/',
            {'name': 'Portal Staff', 'email': self.email, 'password': 'StaffPassword123'},
        )

    def test_mongo_portal_forms_session_cookies_and_regex_urls(self):
        bad_form = ClinicalNoteForm(
            data={
                'clinic_name': 'Guwahati Hub',
                'mongo_patient_id': 'p123',
                'patient_name': 'Aita',
                'severity_flag': 'Normal',
                'observation': 'short',
            }
        )
        self.assertFalse(bad_form.is_valid())

        login_res = self.client.post(
            '/portal/login/',
            {'email': self.email, 'password': 'StaffPassword123'},
        )
        self.assertEqual(login_res.status_code, 302)

        home_res = self.client.get('/portal/')
        self.assertEqual(home_res.status_code, 200)
        self.assertEqual(self.client.session['portal_visit_count'], 1)

        cookie_res = self.client.post('/portal/', {'preferred_state': 'Assam'})
        self.assertEqual(cookie_res.status_code, 302)
        self.assertEqual(cookie_res.cookies['ner_preferred_state'].value, 'Assam')

        note_res = self.client.post(
            '/portal/',
            {
                'clinic_name': 'Guwahati Hub',
                'mongo_patient_id': 'p123',
                'patient_name': 'Aita',
                'severity_flag': 'Watch',
                'observation': 'Remembered all family names during evening tea.',
            },
        )
        self.assertEqual(note_res.status_code, 302)
        self.assertIsNotNone(get_collection('clinical_notes').find_one({'patient_name': 'Aita'}))

        alerts_res = self.client.get('/portal/alerts/2026/')
        self.assertEqual(alerts_res.status_code, 200)


class AIHallucinationGuardTests(SimpleTestCase):
    def test_sanitizer_blocks_hallucinated_jumps_alerts_and_unsafe_retest(self):
        hallucinated_llm_output = {
            'next_difficulty': 5,
            'difficulty_action': 'increased',
            'frustration_guard': False,
            'updated_criticality_tier': 'InvalidTier',
            'retest_decision': {
                'should_retest': True,
                'action': 'retest_in_30_minutes',
                'wait_hours': 0.5,
                'reason': 'Retest now',
            },
            'alert_payload': {
                'alert_type': 'extraordinary_performance',
                'title': 'Great job',
                'summary': '100% score',
                'recommendations': ['Keep going'],
            },
        }
        patient = {'name': 'Aita', 'current_difficulty': 2, 'criticality_tier': 'Moderate'}
        session_data = {
            'accuracy_pct': 35,
            'consecutive_wrong': 3,
            'hints_used': 2,
            'fatigue_reported': True,
        }

        decision, alert = sanitize_session_ai_decision(
            hallucinated_llm_output, patient, session_data, rolling_avg=60.0, delta_from_avg=-25.0
        )
        self.assertTrue(decision['hallucination_guard_applied'])
        self.assertLessEqual(decision['next_difficulty'], 2)
        self.assertFalse(decision['retest_decision']['should_retest'])
        self.assertEqual(decision['retest_decision']['action'], 'rest_and_comfort')
        self.assertEqual(decision['updated_criticality_tier'], 'Moderate')
        self.assertIsNone(alert)

from .ai_engine import compute_day_wise_progression


class DayWiseProgressionTests(SimpleTestCase):
    def test_hysteresis_requires_three_active_days_before_tier_change(self):
        # Single high session should NOT immediately upgrade Moderate -> Mild
        one_day = [{'accuracy_pct': 92, 'created_at': '2026-11-26T10:00:00Z'}]
        res_1 = compute_day_wise_progression(one_day, 'Moderate')
        self.assertEqual(res_1['recommended_tier'], 'Moderate')

        # 3 consecutive active days >= 75% SHOULD upgrade Moderate -> Mild
        three_days = [
            {'accuracy_pct': 80, 'created_at': '2026-11-26T10:00:00Z'},
            {'accuracy_pct': 84, 'created_at': '2026-11-27T10:00:00Z'},
            {'accuracy_pct': 88, 'created_at': '2026-11-28T10:00:00Z'},
        ]
        res_3 = compute_day_wise_progression(three_days, 'Moderate')
        self.assertEqual(res_3['recommended_tier'], 'Mild')
        self.assertEqual(res_3['active_days'], 3)
