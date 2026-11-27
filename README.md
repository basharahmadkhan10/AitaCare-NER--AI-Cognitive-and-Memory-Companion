# AitaCare NER — AI Cognitive Gaming & Memory Companion

An **offline-first, culturally personalized AI cognitive gaming and memory assistance platform** designed for elderly dementia patients and their families in the **North Eastern Region (NER)** of India (Assam, Meghalaya, Nagaland, Manipur, Mizoram, Tripura, Arunachal Pradesh, and Sikkim).

---

## 1. Why This Project Exists (Problem Statement & Root-Cause Philosophy)

Dementia care tools built globally fail elderly patients in North East India for four root reasons:
1. **Cultural & Linguistic Disconnect**: Standard apps use English and Western references. Elderly patients connect best with familiar memories—Assam tea, Bihu, Hornbill, Loktak, Khasi mandarin, folk songs, and their own family faces.
2. **Specialist & Connectivity Gaps**: Geriatricians and memory clinics are concentrated in major hubs (e.g., Guwahati, Shillong). Remote/hill districts face intermittent internet, requiring **offline-first** operation.
3. **Caregiver Burnout & Delayed Detection**: Families often mistake early dementia for normal aging and lack structured daily cognitive engagement or trend visibility.
4. **Patient Frustration**: Static difficulty tests cause anxiety when a patient is fatigued. A dementia platform must **adapt gently** and never over-test a tired elder.

---

## 2. Core Functionality (What & How)

### A. In-Depth Setup Mode (Caregiver Onboarding)
- **Step 1 — NER & Life Roots**: Captures patient name, age, NER state, primary mother tongue, and past occupation.
- **Step 2 — Root-Cause Clinical Signals**: Captures forgetfulness frequency, disorientation level, communication difficulty, daily independence, sleep disturbance, and wandering risk.
- **Step 3 — Daily Life & AM/PM Routines**: Custom AM/PM routine builder (used for live alarms and the Daily Life KBC quiz), favorite foods, folk music, and calming cues.
- **Step 4 — Family Photos, Real Voice & Alerts**:
  - Uploads compressed family photos to **ImageKit.io CDN**.
  - Records **real family voice messages** via browser `MediaRecorder` API.
  - Collects **all connected family emails** for **Mailtrap SMTP** alerts and sets a **4-digit Caregiver Unlock PIN**.

### B. Isolated Patient Mode (Caregiver PIN-Locked)
- Clicking **"Hand to Patient"** hides Caregiver Dashboard, Setup Mode, and Logout behind the **Caregiver PIN**.
- **4 Culturally Tailored KBC-Style Games** (4 mandatory options `A, B, C, D` + `50-50 Lifeline` + `Gentle Hint` + `Rest Now`):
  1. **NER Cultural & Heritage KBC (20 Questions)** — Gemini-generated from the patient's state & language.
  2. **My Daily Life KBC (20 Questions)** — Generated from the patient's own routines, foods, and past role.
  3. **Folk Tone & Memory KBC (20 Questions)** — Linked to 4 distinct offline Web Audio instrument sounds (Deep Dhol Drum, Bamboo Flute, High Temple Bell, Morning Bird Chirp).
  4. **Apno Ko Pehchano (Family KBC)** — Scales dynamically to uploaded family photos with 4 shuffled options and hidden relation until hint is requested.
- **Accessibility & Safety**:
  - **Read-Aloud TTS** (`Listen Question` & `Auto-Read` toggle) for weak eyesight.
  - **Localized UI Labels** (Assamese, Nepali, Khasi, Mizo, Manipuri, Bodo, English).
  - **Live AM/PM Routine Alarms** (automatic popup + spoken reminder at scheduled times).
  - **Family Memory Book** (plays real recorded family voices).
  - **"I Feel Confused / Calm Me" SOS Modal** (calming cues, family photo, and 1-tap `tel:` call to caregiver).

### C. Caregiver AI Dashboard & Mailtrap Alerts
- Displays **Criticality Tier** (`Mild` / `Moderate` / `Critical`), **Adaptive Difficulty** (`1–5`), **SVG Progression Chart**, **AI Retest Guidance**, **Root-Cause Care Plan**, and **Mailtrap Alert Log**.
- **1-Click Printable / PDF Doctor Report** (`@media print` A4 formatting).
- **Dual-Purpose Email Alerts (Mailtrap SMTP)** sent to **all** connected family emails on both **Extraordinary Performance** and **Critical Decline**.

---

## 3. System Architecture

```mermaid
flowchart LR
    UI["React 19 + Vite UI\n(Light/Dark, Lazy Routes, Memoized)"]
    IDB["IndexedDB + Network-First SW\n(Offline Queue & Cache)"]
    API["Django REST API\n(PyJWT Auth, CORS)"]
    AI["AI Deciding Brain\n(Gemini 2.5 Flash + Guardrails)"]
    MDB["MongoDB Atlas\n(Primary Cloud DB)"]
    IK["ImageKit.io CDN\n(Family Photos)"]
    MT["Mailtrap SMTP\n(Family Email Alerts)"]

    UI <--> IDB
    UI <--> API
    API <--> AI
    API <--> MDB
    API --> IK
    API --> MT
```

### Why This Architecture?
- **React + Vite + `IndexedDB` + Network-First Service Worker**: Ensures zero-latency rendering (`React.memo`, `useMemo`, `useCallback`, `React.lazy`), works offline in hilly NER areas, and syncs queued sessions automatically with `client_session_id` deduplication.
- **Django + PyMongo (No SQLite)**: Pure cloud-native MongoDB Atlas persistence (`DATABASES = {}`, `signed_cookies` sessions) with zero local database files.
- **Django Clinical Portal (`/portal/`)**: Complements the React SPA by demonstrating Django URL params, `re_path` regex routes, DTL template inheritance, Django Forms + CSRF + `POST-Redirect-GET` validation, and session/cookie state.

---

## 4. AI Deciding Brain & Anti-Hallucination Guardrails

LLMs in healthcare can hallucinate unsafe advice or erratic numbers. We enforce a **3-layer defense** in `backend/api/ai_engine.py`:
1. **Low-Temperature Grounded Prompting (`temperature: 0.15`)**: Constrains Gemini to only reference facts and metrics provided in the input JSON and forbids inventing diagnoses or medications.
2. **Post-Response Schema & Range Sanitization**: Clamps `criticality_score` (`5–100`), `difficulty` (`1–5`), and enforces a **`±1` max difficulty step per session**.
3. **Clinical Safety Invariants**:
   - **Fatigue Override**: If `fatigue_reported` is true or `consecutive_wrong >= 3`, the system overrides any unsafe LLM retest suggestion and enforces `rest_and_comfort` (`should_retest = False`).
   - **Alert Truthfulness Check**: Blocks false `extraordinary_performance` emails if `accuracy < 85%` or `hints_used > 1`, and blocks false `critical_decline` emails if metrics are normal.

---

## 5. MongoDB Atlas Database Schema

| Collection | Purpose | Key Fields |
| :--- | :--- | :--- |
| `users` | Caregiver accounts | `id`, `name`, `email`, `phone`, `password_hash`, `role`, `created_at` |
| `patients` | Setup profile, AI baseline, custom quizzes | `id`, `caregiver_id`, `name`, `age`, `state`, `primary_language`, `criticality_score`, `criticality_tier`, `current_difficulty`, `caregiver_pin`, `caregiver_phone`, `daily_routine[]`, `family_members[]` (with ImageKit `photo` & `audio_note`), `connected_family_emails[]`, `culture_quiz[]`, `routine_quiz[]`, `pattern_quiz[]` |
| `sessions` | Gameplay & AI decisions | `id`, `client_session_id` (offline dedup), `patient_id`, `game_type`, `accuracy_pct`, `avg_reaction_ms`, `consecutive_wrong`, `hints_used`, `fatigue_reported`, `ai_decision{}` |
| `alerts` | Mailtrap notification audit | `id`, `patient_id`, `alert_type`, `title`, `summary`, `recommendations[]`, `recipients[]`, `delivery_status`, `created_at` |
| `clinical_notes` | Django Portal notes | `id`, `author_name`, `author_email`, `clinic_name`, `mongo_patient_id`, `patient_name`, `severity_flag`, `observation`, `created_at` |

---

## 6. Presentation Q&A (Ready-to-Use "Why" Answers)

- **Q: Why MongoDB Atlas instead of SQLite/PostgreSQL?**
  - *A:* Patient profiles are deeply nested and evolving (dynamic family member cards, custom daily routines, 20-question AI-generated quiz arrays, and varied AI decision payloads). MongoDB Atlas stores these documents natively without rigid schema migrations and scales cleanly in the cloud.
- **Q: Why separate Answer Cards (neutral) from Help Buttons (Cyan)?**
  - *A:* Elderly dementia patients often suffer from visual-cognitive overload. Separating neutral A/B/C/D answer cards from a dedicated Cyan "Need Help?" toolbar prevents elders from accidentally tapping lifelines as answers.
- **Q: How do you prevent AI hallucinations?**
  - *A:* Low temperature (`0.15`), strict JSON schema parsing, `±1` difficulty clamping, mandatory rest overrides on fatigue, and metric-verified Mailtrap alert gating.
- **Q: Why does offline mode matter for NER?**
  - *A:* Many districts in North East India experience unstable mobile networks. `IndexedDB` caches the patient's games, photos, and routines locally, queues completed sessions, and auto-syncs with idempotent `client_session_id` keys once online.

---

## 7. Current Limitations & Future Enhancements

### Current Limitations
- **Speech Synthesis Accent**: Browser `Web Speech API` voice quality depends on the device's OS language packs (some regional NER dialects have limited native TTS voices).
- **Audio Storage Size**: Recorded family voice notes are stored as compressed base64 data URIs in MongoDB; very long recordings (>30s) increase document size.
- **Sandbox Email**: Currently configured with Mailtrap Sandbox SMTP for safe testing rather than a production domain mailer.

### Future Enhancements
1. **Custom NER Voice Models**: Integrate regional Indic TTS/ASR models (e.g., AI4Bharat / Bhashini) for authentic Assamese, Khasi, Mizo, and Manipuri speech.
2. **Cloud Audio CDN**: Offload family voice recordings to ImageKit/S3 alongside photos.
3. **Clinician Multi-Patient Portal**: Allow regional hospitals (e.g., NEIGRIHMS, GMCH) to monitor cohorts of patients under consent.
4. **Wearable & Wandering Geofence Alerts**: Integrate smartwatch step/sleep data and GPS safe-zone alerts.

---

## 8. Local Setup & Running

### Backend (`backend/`)
```powershell
cd backend
python -m venv venv
.\venv\Scripts\pip.exe install django djangorestframework django-cors-headers pymongo dnspython pyjwt python-dotenv certifi
# Copy backend/.env.example to backend/.env and add MONGODB_URI, GEMINI_API_KEY, IMAGEKIT_*, MAILTRAP_*
.\venv\Scripts\python.exe manage.py runserver
```

### Frontend (`frontend/`)
```powershell
cd frontend
npm install
npm run dev
```

### Verification Tests
```powershell
cd backend
.\venv\Scripts\python.exe manage.py test api
cd ..\frontend
npm run build
```
