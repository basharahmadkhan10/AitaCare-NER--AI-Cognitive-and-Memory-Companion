from django import forms


class PortalLoginForm(forms.Form):
    email = forms.EmailField(
        widget=forms.EmailInput(attrs={'class': 'input', 'placeholder': 'Caregiver Email'}),
    )
    password = forms.CharField(
        widget=forms.PasswordInput(attrs={'class': 'input', 'placeholder': 'Password'}),
    )


class ClinicalNoteForm(forms.Form):
    clinic_name = forms.CharField(
        max_length=120,
        required=False,
        widget=forms.TextInput(attrs={'class': 'input', 'placeholder': 'NER Clinic / Hub (optional)'}),
    )
    mongo_patient_id = forms.CharField(
        max_length=100,
        widget=forms.TextInput(attrs={'class': 'input', 'placeholder': 'MongoDB Patient ID'}),
    )
    patient_name = forms.CharField(
        max_length=120,
        widget=forms.TextInput(attrs={'class': 'input', 'placeholder': 'Patient Name'}),
    )
    severity_flag = forms.ChoiceField(
        choices=[('Normal', 'Normal'), ('Watch', 'Watch'), ('Urgent', 'Urgent')],
        widget=forms.Select(attrs={'class': 'input'}),
    )
    observation = forms.CharField(
        widget=forms.Textarea(attrs={'class': 'input', 'rows': 3, 'placeholder': 'Daily observation...'}),
    )

    def clean_observation(self):
        obs = (self.cleaned_data.get('observation') or '').strip()
        if len(obs) < 10:
            raise forms.ValidationError('Observation must be at least 10 characters long.')
        return obs


class RegionalPreferenceForm(forms.Form):
    preferred_state = forms.ChoiceField(
        choices=[
            ('All', 'All NER States'),
            ('Assam', 'Assam'),
            ('Meghalaya', 'Meghalaya'),
            ('Nagaland', 'Nagaland'),
            ('Manipur', 'Manipur'),
            ('Mizoram', 'Mizoram'),
            ('Tripura', 'Tripura'),
            ('Arunachal Pradesh', 'Arunachal Pradesh'),
            ('Sikkim', 'Sikkim'),
        ],
        widget=forms.Select(attrs={'class': 'input'}),
    )
