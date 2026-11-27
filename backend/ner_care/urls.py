from django.urls import include, path

handler404 = 'api.portal_views.custom_404_view'
handler500 = 'api.portal_views.custom_500_view'

urlpatterns = [
    path('api/', include('api.urls')),
    path('portal/', include('api.portal_urls')),
]
