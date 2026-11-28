import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, HeartHandshake, Mic, Moon, Plus, Square, Sun, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { savePatientSetup, uploadFamilyPhoto } from '../services/api';

const NER_STATES = [
  'Assam',
  'Meghalaya',
  'Nagaland',
  'Manipur',
  'Mizoram',
  'Tripura',
  'Arunachal Pradesh',
  'Sikkim',
];

const NER_LANGUAGES = [
  'Assamese',
  'Bodo',
  'Khasi',
  'Mizo',
  'Manipuri (Meiteilon)',
  'Nagamese',
  'Nepali',
  'Kokborok',
  'English',
];

export default function SetupWizard() {
  const { user, patient, setupCompleted, setPatient, setGamePack, setSetupCompleted } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState(() => ({
    name: patient?.name || '',
    age: patient?.age || '',
    gender: patient?.gender || 'Female',
    state: patient?.state || '',
    district: patient?.district || '',
    primary_language: patient?.primary_language || '',
    secondary_language: patient?.secondary_language || '',
    education_level: patient?.education_level || '',
    past_occupation: patient?.past_occupation || '',
    forgetfulness_freq: patient?.forgetfulness_freq || 'occasional',
    disorientation_level: patient?.disorientation_level || 'mild',
    communication_difficulty: patient?.communication_difficulty || 'none',
    daily_independence: patient?.daily_independence || 'needs_reminders',
    sleep_disturbance: patient?.sleep_disturbance || 'none',
    wandering_risk: patient?.wandering_risk || false,
    favorite_foods: patient?.favorite_foods || '',
    favorite_music: patient?.favorite_music || '',
    calming_cues: patient?.calming_cues || '',
    connected_family_emails: (patient?.connected_family_emails || []).join(', '),
    caregiver_phone: patient?.caregiver_phone || user?.phone || '',
    caregiver_pin: patient?.caregiver_pin || '',
    daily_routine: patient?.daily_routine || [],
    family_members: patient?.family_members || [],
  }));

  const [newMember, setNewMember] = useState({ name: '', relation: '', note: '', photo: '', audio_note: '' });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [recordingAudio, setRecordingAudio] = useState(false);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const [newRoutine, setNewRoutine] = useState({ hour: '07', minute: '00', period: 'AM', task: '', audio_note: '' });
  const [recordingRoutineAudio, setRecordingRoutineAudio] = useState(false);
  const routineRecorderRef = useRef(null);
  const routineAudioChunksRef = useRef([]);

  const updateField = useCallback((e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  }, []);

  const handlePhotoUpload = useCallback((e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const maxW = 480;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUri = canvas.toDataURL('image/jpeg', 0.82);
        try {
          const uploaded = await uploadFamilyPhoto(dataUri, file.name);
          setNewMember((prev) => ({ ...prev, photo: uploaded.url }));
        } catch {
          // Fallback to compressed data URI if offline or ImageKit key not yet set
          setNewMember((prev) => ({ ...prev, photo: dataUri }));
        } finally {
          setUploadingPhoto(false);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }, []);

  const startVoiceRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          setNewMember((prev) => ({ ...prev, audio_note: reader.result }));
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingAudio(true);
    } catch {
      setError('Microphone permission is needed to record a family voice message.');
    }
  }, []);

  const stopVoiceRecording = useCallback(() => {
    if (mediaRecorderRef.current && recordingAudio) {
      mediaRecorderRef.current.stop();
      setRecordingAudio(false);
    }
  }, [recordingAudio]);

  const addFamilyMember = useCallback(() => {
    if (!newMember.name.trim() || !newMember.relation.trim()) return;
    setForm((prev) => ({
      ...prev,
      family_members: [
        ...prev.family_members,
        { ...newMember, id: `fam_${Date.now()}` },
      ],
    }));
    setNewMember({ name: '', relation: '', note: '', photo: '', audio_note: '' });
  }, [newMember]);

  const removeFamilyMember = useCallback((id) => {
    setForm((prev) => ({
      ...prev,
      family_members: prev.family_members.filter((m) => m.id !== id),
    }));
  }, []);

  const startRoutineRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      routineAudioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) routineAudioChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(routineAudioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          setNewRoutine((prev) => ({ ...prev, audio_note: reader.result }));
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((t) => t.stop());
      };
      routineRecorderRef.current = recorder;
      recorder.start();
      setRecordingRoutineAudio(true);
    } catch {
      setError('Microphone permission is needed to record a reminder in your language.');
    }
  }, []);

  const stopRoutineRecording = useCallback(() => {
    if (routineRecorderRef.current && recordingRoutineAudio) {
      routineRecorderRef.current.stop();
      setRecordingRoutineAudio(false);
    }
  }, [recordingRoutineAudio]);

  const addRoutineStep = useCallback(() => {
    if (!newRoutine.task.trim()) return;
    const formattedTime = `${newRoutine.hour}:${newRoutine.minute} ${newRoutine.period}`;
    setForm((prev) => ({
      ...prev,
      daily_routine: [
        ...prev.daily_routine,
        { time: formattedTime, task: newRoutine.task.trim(), audio_note: newRoutine.audio_note || '' },
      ],
    }));
    setNewRoutine((p) => ({ ...p, task: '', audio_note: '' }));
  }, [newRoutine]);

  const removeRoutineStep = useCallback((idx) => {
    setForm((prev) => ({
      ...prev,
      daily_routine: prev.daily_routine.filter((_, i) => i !== idx),
    }));
  }, []);

  const handleNextStep = useCallback(() => {
    setError('');
    if (step === 1) {
      if (!form.name.trim() || !form.age || !form.state || !form.primary_language) {
        setError('Please fill all mandatory fields (*) before continuing: Name, Age, NER State, and Primary Language.');
        return;
      }
    }
    setStep((s) => Math.min(4, s + 1));
  }, [form.age, form.name, form.primary_language, form.state, step]);

  const handleSubmit = useCallback(async () => {
    setError('');
    if (!form.caregiver_pin.trim() || form.caregiver_pin.trim().length < 4) {
      setError('Please set a mandatory Caregiver Unlock PIN (at least 4 digits).');
      return;
    }
    setSaving(true);
    try {
      let finalFamily = [...form.family_members];
      if (newMember.name.trim() || newMember.photo) {
        finalFamily.push({
          ...newMember,
          name: newMember.name.trim() || 'Family Member',
          relation: newMember.relation.trim() || 'Loved One',
          id: `fam_${Date.now()}`,
        });
      }
      const res = await savePatientSetup({
        ...form,
        family_members: finalFamily,
        age: Number(form.age),
      });
      setPatient(res.patient);
      setGamePack(res.game_pack);
      setSetupCompleted(true);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Could not save setup');
    } finally {
      setSaving(false);
    }
  }, [form, navigate, newMember, setGamePack, setPatient, setSetupCompleted]);

  const stepProgress = useMemo(() => (step / 4) * 100, [step]);

  const stepSummary = useMemo(() => {
    if (step === 1) {
      return {
        title: `Grounding in ${form.state || 'North East India'} roots`,
        desc: 'Gemini AI uses the patient’s state, mother tongue, and life role to generate culturally familiar memory quiz questions.',
      };
    }
    if (step === 2) {
      return {
        title: 'Calibrating AI Criticality & Difficulty',
        desc: 'These clinical signals set the starting difficulty (Level 1–3) and activate our anti-hallucination fatigue guard.',
      };
    }
    if (step === 3) {
      return {
        title: 'Building AM/PM Alarms & Daily Life Quiz',
        desc: 'Scheduled times trigger gentle voice reminders automatically and power the personalized Daily Life Memory game.',
      };
    }
    return {
      title: 'Connecting Family Voices, Photos & Alerts',
      desc: 'Photos upload to ImageKit CDN, family voices play in the Memory Book, and Mailtrap alerts notify all connected emails.',
    };
  }, [form.state, step]);

  const wizardContent = (
    <div style={{ width: '100%', maxWidth: setupCompleted ? 820 : 620, margin: '0 auto' }}>
      {!setupCompleted && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <Link to="/" className="nav-btn" style={{ paddingLeft: 0 }}>
            <ArrowLeft size={16} /> Back to Home
          </Link>
          <button type="button" className="nav-btn" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          </button>
        </div>
      )}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.45rem' }}>Setup Mode — In-Depth Patient Profile</h1>
            <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: '0.92rem' }}>
              Step {step} of 4 • AI uses these roots to customize games, difficulty & family alerts
            </p>
          </div>
          <HeartHandshake size={28} color="var(--primary)" />
        </div>

        <div style={{ height: 8, background: 'var(--surface-soft)', borderRadius: 99, marginBottom: 22 }}>
          <div
            style={{
              height: '100%',
              width: `${stepProgress}%`,
              background: 'var(--primary)',
              borderRadius: 99,
              transition: 'width 0.25s ease',
            }}
          />
        </div>

        {error && (
          <div style={{ background: '#fef3c7', color: '#92400e', padding: 12, borderRadius: 10, marginBottom: 14 }}>
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="grid-2">
            <div>
              <label className="label">Patient Name / Nickname <span style={{ color: 'var(--danger)' }}>*</span></label>
              <input className="input" name="name" value={form.name} onChange={updateField} placeholder="e.g., Aita / Koka" required />
            </div>
            <div>
              <label className="label">Age <span style={{ color: 'var(--danger)' }}>*</span></label>
              <input className="input" type="number" name="age" value={form.age} onChange={updateField} placeholder="e.g., 72" min={45} max={110} required />
            </div>
            <div>
              <label className="label">NER State <span style={{ color: 'var(--danger)' }}>*</span></label>
              <select name="state" value={form.state} onChange={updateField} required>
                <option value="">Select State...</option>
                {NER_STATES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">District / Town / Village (Optional)</label>
              <input className="input" name="district" value={form.district} onChange={updateField} placeholder="e.g., Jorhat, Shillong, Imphal" />
            </div>
            <div>
              <label className="label">Primary Language <span style={{ color: 'var(--danger)' }}>*</span></label>
              <select name="primary_language" value={form.primary_language} onChange={updateField} required>
                <option value="">Select Language...</option>
                {NER_LANGUAGES.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Past Occupation / Life Role (Optional)</label>
              <input className="input" name="past_occupation" value={form.past_occupation} onChange={updateField} placeholder="e.g., Teacher, Weaver, Farmer" />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="grid-2">
            <div>
              <label className="label">Forgetfulness Frequency</label>
              <select name="forgetfulness_freq" value={form.forgetfulness_freq} onChange={updateField}>
                <option value="rare">Rare (occasional misplacing)</option>
                <option value="occasional">Occasional (repeats questions)</option>
                <option value="frequent">Frequent (forgets recent events/names)</option>
                <option value="constant">Constant (needs continuous cues)</option>
              </select>
            </div>
            <div>
              <label className="label">Time & Place Disorientation</label>
              <select name="disorientation_level" value={form.disorientation_level} onChange={updateField}>
                <option value="none">None</option>
                <option value="mild">Mild (confuses dates/days)</option>
                <option value="moderate">Moderate (confuses evening/morning)</option>
                <option value="severe">Severe (unfamiliar with home rooms)</option>
              </select>
            </div>
            <div>
              <label className="label">Communication Difficulty</label>
              <select name="communication_difficulty" value={form.communication_difficulty} onChange={updateField}>
                <option value="none">None</option>
                <option value="mild">Mild (word-finding pauses)</option>
                <option value="moderate">Moderate (short sentences)</option>
                <option value="severe">Severe (mostly gestures/simple words)</option>
              </select>
            </div>
            <div>
              <label className="label">Daily Routine Independence</label>
              <select name="daily_independence" value={form.daily_independence} onChange={updateField}>
                <option value="independent">Independent</option>
                <option value="needs_reminders">Needs Gentle Reminders</option>
                <option value="needs_assistance">Needs Physical Assistance</option>
                <option value="dependent">Fully Dependent</option>
              </select>
            </div>
            <div>
              <label className="label">Sleep Disturbance</label>
              <select name="sleep_disturbance" value={form.sleep_disturbance} onChange={updateField}>
                <option value="none">Restful Sleep</option>
                <option value="mild">Mild Night Waking</option>
                <option value="severe">Severe / Sundowning Restlessness</option>
              </select>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingTop: 22 }}>
              <input
                type="checkbox"
                id="wandering_risk"
                name="wandering_risk"
                checked={form.wandering_risk}
                onChange={updateField}
                style={{ width: 20, height: 20 }}
              />
              <label htmlFor="wandering_risk" style={{ fontWeight: 600 }}>
                History or Risk of Wandering Outside
              </label>
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="grid-2">
              <div>
                <label className="label">Favorite Local Foods / Drinks (Optional)</label>
                <input className="input" name="favorite_foods" value={form.favorite_foods} onChange={updateField} placeholder="e.g., Lal Cha, Pitha, Oranges" />
              </div>
              <div>
                <label className="label">Favorite Folk Music / Culture (Optional)</label>
                <input className="input" name="favorite_music" value={form.favorite_music} onChange={updateField} placeholder="e.g., Bihu, Khasi Folk" />
              </div>
            </div>
            <div>
              <label className="label">What Calms Them Down During Confusion? (Optional)</label>
              <input className="input" name="calming_cues" value={form.calming_cues} onChange={updateField} placeholder="e.g., Family photos and warm tea" />
            </div>

            <div style={{ background: 'var(--surface-soft)', padding: 14, borderRadius: 12 }}>
              <label className="label">Daily Life Routine (Select AM/PM Time &amp; Task)</label>
              <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                <select
                  style={{ width: 82 }}
                  value={newRoutine.hour}
                  onChange={(e) => setNewRoutine((p) => ({ ...p, hour: e.target.value }))}
                >
                  {['01','02','03','04','05','06','07','08','09','10','11','12'].map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
                <select
                  style={{ width: 82 }}
                  value={newRoutine.minute}
                  onChange={(e) => setNewRoutine((p) => ({ ...p, minute: e.target.value }))}
                >
                  {['00', '15', '30', '45'].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <select
                  style={{ width: 86 }}
                  value={newRoutine.period}
                  onChange={(e) => setNewRoutine((p) => ({ ...p, period: e.target.value }))}
                >
                  <option value="AM">AM</option>
                  <option value="PM">PM</option>
                </select>
                <input
                  className="input"
                  style={{ flex: '2 1 220px' }}
                  placeholder="Daily Task (e.g. Morning Tea)"
                  value={newRoutine.task}
                  onChange={(e) => setNewRoutine((p) => ({ ...p, task: e.target.value }))}
                />
                {recordingRoutineAudio ? (
                  <button type="button" className="btn btn-accent" onClick={stopRoutineRecording}>
                    <Square size={17} /> Stop
                  </button>
                ) : (
                  <button type="button" className="btn btn-outline" onClick={startRoutineRecording}>
                    <Mic size={17} /> {newRoutine.audio_note ? 'Re-record Voice' : 'Record Voice (In Person Language)'}
                  </button>
                )}
                <button type="button" className="btn btn-primary" onClick={addRoutineStep}>
                  <Plus size={18} /> Add
                </button>
              </div>
              {newRoutine.audio_note && (
                <div style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 10 }}>
                  <audio controls src={newRoutine.audio_note} style={{ flex: 1, height: 34 }} />
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                    onClick={() => setNewRoutine((p) => ({ ...p, audio_note: '' }))}
                  >
                    Clear
                  </button>
                </div>
              )}
              {form.daily_routine.map((r, idx) => (
                <div
                  key={`${r.time}-${idx}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    background: 'var(--surface)',
                    padding: '8px 12px',
                    borderRadius: 8,
                    marginBottom: 6,
                  }}
                >
                  <span>
                    <strong>{r.time}</strong> — {r.task}
                    {r.audio_note && <span className="badge badge-online" style={{ marginLeft: 8 }}>Voice Recorded</span>}
                  </span>
                  <button type="button" className="nav-btn" onClick={() => removeRoutineStep(idx)}>
                    <Trash2 size={16} color="var(--danger)" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="grid-2">
              <div>
                <label className="label">
                  Connected Family Emails (Mailtrap AI Alerts sent to ALL listed emails)
                </label>
                <input
                  className="input"
                  name="connected_family_emails"
                  value={form.connected_family_emails}
                  onChange={updateField}
                  placeholder="son@example.com, daughter@example.com"
                />
              </div>
              <div>
                <label className="label">
                  Caregiver Phone (For 1-Tap SOS Call in Patient Mode)
                </label>
                <input
                  className="input"
                  name="caregiver_phone"
                  value={form.caregiver_phone}
                  onChange={updateField}
                  placeholder="+91 98765 43210"
                />
              </div>
              <div>
                <label className="label">
                  Caregiver Unlock PIN <span style={{ color: 'var(--danger)' }}>*</span> (4+ digits, protects Setup &amp; Dashboard)
                </label>
                <input
                  className="input"
                  name="caregiver_pin"
                  value={form.caregiver_pin}
                  onChange={updateField}
                  maxLength={8}
                  placeholder="Enter 4-digit PIN (e.g., 1234)"
                  required
                />
              </div>
            </div>

            <div style={{ background: 'var(--surface-soft)', padding: 14, borderRadius: 12 }}>
              <label className="label">Upload Family Photos (Used in "Apno Ko Pehchano" Memory Game)</label>
              <div className="grid-2" style={{ marginBottom: 10 }}>
                <input
                  className="input"
                  placeholder="Family Member Name (e.g., Rohan)"
                  value={newMember.name}
                  onChange={(e) => setNewMember((p) => ({ ...p, name: e.target.value }))}
                />
                <input
                  className="input"
                  placeholder="Relation (e.g., Grandson)"
                  value={newMember.relation}
                  onChange={(e) => setNewMember((p) => ({ ...p, relation: e.target.value }))}
                />
                <input
                  className="input"
                  placeholder="Warm Memory Note (e.g., Lives in Guwahati)"
                  value={newMember.note}
                  onChange={(e) => setNewMember((p) => ({ ...p, note: e.target.value }))}
                />
                <label className="btn btn-outline" style={{ cursor: 'pointer' }}>
                  <Upload size={18} /> {uploadingPhoto ? 'Uploading to ImageKit...' : newMember.photo ? 'Photo Ready' : 'Upload Photo'}
                  <input type="file" accept="image/*" hidden onChange={handlePhotoUpload} disabled={uploadingPhoto} />
                </label>
                {recordingAudio ? (
                  <button type="button" className="btn btn-accent" onClick={stopVoiceRecording}>
                    <Square size={18} /> Stop Recording
                  </button>
                ) : (
                  <button type="button" className="btn btn-outline" onClick={startVoiceRecording}>
                    <Mic size={18} /> {newMember.audio_note ? 'Re-record Voice (Optional)' : 'Record Voice (Optional)'}
                  </button>
                )}
              </div>
              {newMember.audio_note && (
                <div style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 10 }}>
                  <audio controls src={newMember.audio_note} style={{ flex: 1, height: 36 }} />
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ padding: '6px 10px', fontSize: '0.82rem' }}
                    onClick={() => setNewMember((prev) => ({ ...prev, audio_note: '' }))}
                  >
                    Clear Audio
                  </button>
                </div>
              )}
              <button type="button" className="btn btn-primary" onClick={addFamilyMember}>
                <Plus size={18} /> Add Family Member Card
              </button>

              {newMember.photo && (
                <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 10 }}>
                  <img
                    src={newMember.photo}
                    alt="Preview"
                    style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 10, border: '2px solid var(--primary)' }}
                  />
                  <span style={{ fontSize: '0.85rem', color: 'var(--primary)', fontWeight: 600 }}>
                    Photo uploaded! Fill Name &amp; Relation and click &quot;Add Family Member Card&quot; (or Complete Setup).
                  </span>
                </div>
              )}

              <div className="grid-3" style={{ marginTop: 14 }}>
                {form.family_members.map((m) => (
                  <div key={m.id} className="card" style={{ padding: 12 }}>
                    {m.photo && (
                      <img
                        src={m.photo}
                        alt={m.name}
                        style={{
                          width: '100%',
                          height: 180,
                          maxHeight: 180,
                          objectFit: 'contain',
                          background: 'var(--surface-soft, #f1f5f9)',
                          borderRadius: 10,
                          marginBottom: 8,
                        }}
                      />
                    )}
                    <div style={{ fontWeight: 700 }}>{m.name}</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--primary)' }}>{m.relation}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{m.note}</div>
                    <button
                      type="button"
                      className="nav-btn"
                      style={{ marginTop: 6, padding: '4px 8px' }}
                      onClick={() => removeFamilyMember(m.id)}
                    >
                      <Trash2 size={14} color="var(--danger)" /> Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24 }}>
          <button
            type="button"
            className="btn btn-outline"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
          >
            Back
          </button>

          {step < 4 ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleNextStep}
            >
              Next Step
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-accent btn-lg"
              disabled={saving || !form.name.trim()}
              onClick={handleSubmit}
            >
              <CheckCircle2 size={20} />
              {saving ? 'Analyzing with AI...' : 'Complete Setup & Run AI Analysis'}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (!setupCompleted) {
    return (
      <div className="split-page">
        <div className="split-left" style={{ justifyContent: 'flex-start', overflowY: 'auto' }}>
          {wizardContent}
        </div>
        <div className="split-right">
          <div style={{ maxWidth: 440 }}>
            <span className="badge badge-online" style={{ marginBottom: 14 }}>
              Onboarding • Step {step} of 4
            </span>
            <h2 style={{ fontSize: '2.1rem', lineHeight: 1.2, margin: '0 0 14px' }}>
              {stepSummary.title}
            </h2>
            <p style={{ fontSize: '1.05rem', opacity: 0.9, lineHeight: 1.6, margin: '0 0 24px' }}>
              {stepSummary.desc}
            </p>
            <div style={{ background: 'rgba(255,255,255,0.12)', borderRadius: 12, padding: 14, fontSize: '0.92rem' }}>
              <div><strong>Caregiver:</strong> {user?.name || 'Family Member'}</div>
              <div><strong>Patient:</strong> {form.name || 'Not entered yet'}</div>
              <div><strong>Region:</strong> {form.state || 'Select NER State'} ({form.primary_language || 'Language'})</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <div className="container">{wizardContent}</div>;
}
