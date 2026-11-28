from django.urls import path
from . import views

urlpatterns = [
    path('health/', views.health_check, name='health_check'),
    path('auth/register/', views.register_caregiver, name='register_caregiver'),
    path('auth/login/', views.login_caregiver, name='login_caregiver'),
    path('auth/refresh/', views.refresh_token_view, name='refresh_token'),
    path('patient/setup/', views.patient_setup_view, name='patient_setup'),
    path('patient/voice/', views.update_voice_profile_view, name='update_voice_profile'),
    path('media/upload/', views.upload_media_view, name='upload_media'),
    path('games/session/', views.submit_game_session, name='submit_game_session'),
    path('dashboard/progression/', views.progression_dashboard, name='progression_dashboard'),
]
