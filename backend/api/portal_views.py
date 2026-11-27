import uuid
from datetime import datetime, timezone
from functools import wraps

from django.shortcuts import redirect, render

from .auth import verify_password
from .db import get_collection
from .forms import ClinicalNoteForm, PortalLoginForm, RegionalPreferenceForm


def require_portal_session(view_func):
    @wraps(view_func)
    def wrapper(request, *args, **kwargs):
        if not request.session.get('portal_user'):
            return redirect('portal_login')
        return view_func(request, *args, **kwargs)
    return wrapper


def portal_login_view(request):
    """Django Portal Login backed by MongoDB Atlas `users` + signed-cookie sessions."""
    if request.session.get('portal_user'):
        return redirect('portal_home')

    error = ''
    if request.method == 'POST':
        form = PortalLoginForm(request.POST)
        if form.is_valid():
            email = form.cleaned_data['email'].strip().lower()
            password = form.cleaned_data['password']
            user = get_collection('users').find_one({'email': email})
            if user and verify_password(password, user.get('password_hash', '')):
                request.session['portal_user'] = {
                    'id': user['id'],
                    'name': user['name'],
                    'email': user['email'],
                }
                return redirect('portal_home')
            error = 'Invalid email or password.'
    else:
        form = PortalLoginForm()

    return render(request, 'portal/login.html', {'form': form, 'error': error})


def portal_logout_view(request):
    request.session.flush()
    return redirect('portal_login')


@require_portal_session
def portal_home_view(request):
    """
    100% MongoDB Atlas-backed Django Portal:
    - Reads patients & clinical_notes from MongoDB Atlas
    - Tracks visits in Django Session & state filter in Cookies
    - Handles ClinicalNoteForm with POST-Redirect-GET & CSRF
    """
    portal_user = request.session['portal_user']
    visit_count = request.session.get('portal_visit_count', 0) + 1
    request.session['portal_visit_count'] = visit_count

    preferred_state = request.COOKIES.get('ner_preferred_state', 'All')

    if request.method == 'POST':
        if 'preferred_state' in request.POST:
            pref_form = RegionalPreferenceForm(request.POST)
            if pref_form.is_valid():
                chosen = pref_form.cleaned_data['preferred_state']
                response = redirect('portal_home')
                response.set_cookie('ner_preferred_state', chosen, max_age=60 * 60 * 24 * 30)
                return response
            note_form = ClinicalNoteForm()
        else:
            note_form = ClinicalNoteForm(request.POST)
            if note_form.is_valid():
                note_doc = {
                    'id': str(uuid.uuid4()),
                    'author_name': portal_user['name'],
                    'author_email': portal_user['email'],
                    'clinic_name': note_form.cleaned_data.get('clinic_name', ''),
                    'mongo_patient_id': note_form.cleaned_data['mongo_patient_id'],
                    'patient_name': note_form.cleaned_data['patient_name'],
                    'severity_flag': note_form.cleaned_data['severity_flag'],
                    'observation': note_form.cleaned_data['observation'],
                    'created_at': datetime.now(timezone.utc).isoformat(),
                }
                get_collection('clinical_notes').insert_one(note_doc)
                return redirect('portal_home')
            pref_form = RegionalPreferenceForm(initial={'preferred_state': preferred_state})
    else:
        note_form = ClinicalNoteForm()
        pref_form = RegionalPreferenceForm(initial={'preferred_state': preferred_state})

    patients_raw = list(get_collection('patients').find())
    if preferred_state != 'All':
        patients = [p for p in patients_raw if p.get('state') == preferred_state]
    else:
        patients = patients_raw

    notes = list(get_collection('clinical_notes').find())[-15:]
    notes.reverse()

    return render(
        request,
        'portal/home.html',
        {
            'portal_user': portal_user,
            'patients': patients,
            'notes': notes,
            'note_form': note_form,
            'pref_form': pref_form,
            'preferred_state': preferred_state,
            'visit_count': visit_count,
            'last_viewed_patient': request.session.get('last_viewed_patient', 'None'),
        },
    )


@require_portal_session
def portal_patient_detail_view(request, patient_id):
    patient = get_collection('patients').find_one({'id': patient_id})
    if not patient:
        return render(request, 'portal/error.html', {'code': 404, 'message': 'Patient not found in MongoDB Atlas.'}, status=404)

    request.session['last_viewed_patient'] = patient.get('name', patient_id)
    sessions = list(get_collection('sessions').find({'patient_id': patient_id}))
    alerts = list(get_collection('alerts').find({'patient_id': patient_id}))

    return render(
        request,
        'portal/patient_detail.html',
        {
            'portal_user': request.session['portal_user'],
            'patient': patient,
            'sessions': sessions[-15:],
            'alerts': list(reversed(alerts[-10:])),
        },
    )


@require_portal_session
def portal_alerts_by_year_view(request, year):
    all_alerts = list(get_collection('alerts').find())
    filtered = [a for a in all_alerts if str(a.get('created_at', '')).startswith(str(year))]
    return render(
        request,
        'portal/alerts_year.html',
        {
            'portal_user': request.session['portal_user'],
            'year': year,
            'alerts': list(reversed(filtered)),
        },
    )


def custom_404_view(request, exception=None):
    return render(request, 'portal/error.html', {'code': 404, 'message': 'Page not found.'}, status=404)


def custom_500_view(request):
    return render(request, 'portal/error.html', {'code': 500, 'message': 'Internal server error.'}, status=500)
