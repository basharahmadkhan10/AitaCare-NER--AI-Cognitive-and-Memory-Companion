from django.urls import path, re_path
from . import portal_views

urlpatterns = [
    path('', portal_views.portal_home_view, name='portal_home'),
    path('login/', portal_views.portal_login_view, name='portal_login'),
    path('logout/', portal_views.portal_logout_view, name='portal_logout'),
    path('patient/<str:patient_id>/', portal_views.portal_patient_detail_view, name='portal_patient_detail'),
    re_path(r'^alerts/(?P<year>[0-9]{4})/$', portal_views.portal_alerts_by_year_view, name='portal_alerts_year'),
]
