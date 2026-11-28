# AitaCare NER — AI Cognitive Gaming & Memory Companion

An **offline-first, culturally personalized AI cognitive gaming and memory assistance platform** designed for elderly dementia patients and their families in the **North Eastern Region (NER)** of India (Assam, Meghalaya, Nagaland, Manipur, Mizoram, Tripura, Arunachal Pradesh, and Sikkim).

---

## 1. Why This Project Exists (Problem Statement & Root-Cause Philosophy)

Dementia care tools built globally fail elderly patients in North East India for four root reasons:
1. **Cultural & Linguistic Disconnect**: Standard apps use English and Western references. Elderly patients connect best with familiar memories—Assam tea, Bihu, Majuli, Muga silk, Til Pitha, folk instruments, and their own family faces.
2. **Specialist & Connectivity Gaps**: Geriatricians and memory clinics are concentrated in major hubs (e.g., Guwahati, Shillong). Remote/hill districts face intermittent internet, requiring **offline-first** operation.
3. **Caregiver Burnout & Delayed Detection**: Families often mistake early dementia for normal aging and lack structured daily cognitive engagement or trend visibility.
4. **Patient Frustration & Choice Overload**: Unstructured game menus confuse dementia patients, and static difficulty tests cause anxiety when fatigued. A dementia platform must **guide the patient step-by-step**, **adapt gently**, and never over-test a tired elder.

---

## 2. Core Functionality (What & How)

### A. In-Depth Setup Mode (Caregiver Onboarding)
- **Step 1 — NER & Life Roots**: Captures patient name, age, NER state, **Primary Language (`Assamese`, `Nepali`, or `English`)** with full end-to-end native + English support, and past occupation.
- **Step 2 — Root-Cause Clinical Signals**: Captures forgetfulness frequency, disorientation level, communication difficulty, daily independence, sleep disturbance, and wandering risk.
- **Step 3 — Daily Life & AM/PM Routines**: Custom AM/PM routine builder (used for live alarms and the Daily Life Quiz), favorite foods, folk music, and calming cues.
- **Step 4 — Family Photos, Real Voice & Alerts**:
  - Uploads compressed family photos to **ImageKit.io CDN** (displayed full-frame with `object-fit: contain` so faces are never cropped).
  - Records **real family voice messages** via browser `MediaRecorder` API.
  - Collects **all connected family emails** for **Mailtrap SMTP** alerts and sets a **4-digit Caregiver Unlock PIN**.

### B. Isolated Patient Mode (Caregiver PIN-Locked & Guided)
- Clicking **"Hand to Patient"** hides Caregiver Dashboard, Setup Mode, and Logout behind the **Caregiver PIN**.
- **Mandatory Guided Multi-Domain Training (Step 1 $\rightarrow$ Step 2 $\rightarrow$ Step 3 $\rightarrow$ Step 4)**:
  - Patients are guided sequentially through all cognitive domains with clear transition cards (`Continue to Step 2 →`) so they never repeat a single game or skew their score:
    1. **NER Cultural & Heritage Quiz (8 Questions)** — Gemini-generated + Level 1–5 calibrated cultural bank.
    2. **Apno Ko Pehchano — Family Memory** — Scales dynamically to uploaded family photos with 4 shuffled options and hidden relation until hint is requested.
    3. **My Daily Life Quiz (8 Questions)** — Personalized to the patient's own routines, favorite foods, music, and past occupation.
    4. **Folk Tone & Memory Quiz (5 Questions)** — Linked to 4 distinct offline Web Audio instrument sounds (Deep Dhol Drum, Bamboo Flute, High Temple Bell, Morning Bird Chirp) scaling from 1-note to 5-note sequences across Levels 1–5.
  - **Combined Fair Scoring**: Only after completing all mandatory domains is the combined overall average and 4-domain breakdown (`domain_scores`) submitted for AI evaluation.
  - **Randomized Option Positions**: Correct answers are dynamically distributed across `A, B, C, D` (`distribute_options`) to eliminate predictable answer patterns.
- **Accessibility & Bilingual Support**:
  - **Bilingual Toggle (`Native` / `English`)**: Switches UI, daily routine tasks, and all quiz questions/options instantaneously.
  - **English Read-Aloud TTS**: `Listen Question`, `Auto-Read`, and routine speaker buttons appear in **English mode** (using Indian English `en-IN`), while personal recorded family voice notes always play in any mode.
  - **Live AM/PM Routine Alarms** (automatic popup at scheduled times), **Family Memory Book**, and **"I Feel Confused / Calm Me" SOS Modal** (1-tap `tel:` call to caregiver).

### C. Caregiver AI Dashboard & Mailtrap Alerts
- **Every-3-Test Condition Evaluation**: Evaluates `Criticality Tier` (`Mild` / `Moderate` / `Critical`) across every **3 completed training tests** (3-test rolling recall average), preventing erratic single-session flips.
- **True Multi-Level Adaptation (Levels 1–5)**: Scales difficulty (`±1` max per session) with elder-friendly thresholds (`accuracy >= 80%`, `hints <= 4`, `avg_rt <= 15s` advances level; `accuracy >= 80%` is protected from dropping).
- **Test-Wise Recall Progress (%)**: Interactive SVG chart displaying `T1`, `T2`, `T3`... score dots, `%` labels, and level-played badges.
- **Async Mailtrap Email Reports & Paginated History**:
  - Dispatches clinical performance emails in a background thread on every training session (zero HTTP delay).
  - Dashboard shows the **2 latest alerts** with `Prev` / `Next` pagination + a **"Show Full History"** scrollable modal.
- **1-Click Printable / PDF Doctor Report** (`@media print` A4 formatting).

---

## 3. System Architecture

```mermaid
flowchart LR
    UI["React 19 + Vite UI\n(Guided Training, Bilingual, Memoized)"]
    IDB["IndexedDB + Network-First SW\n(Offline Queue & Cache)"]
    API["Django REST API\n(PyJWT Auth, Auto-401 Cleanup)"]
    AI["AI Deciding Brain\n(Gemini + Level 1-5 Banks + Guardrails)"]
    MDB["MongoDB Atlas\n(Primary Cloud DB)"]
    IK["ImageKit.io CDN\n(Family Photos)"]
    MT["Mailtrap SMTP\n(Async Background Alerts)"]

    UI <--> IDB
    UI <--> API
    API <--> AI
    API <--> MDB
    API --> IK
    API --> MT
```

### Why This Architecture?
- **React + Vite + `IndexedDB` + Network-First Service Worker**: Ensures zero-latency rendering (`React.memo`, `useMemo`, `useCallback`, `React.lazy`), works completely offline in hilly NER areas, and auto-syncs queued sessions with idempotent `client_session_id` deduplication when back online.
- **Live Offline Proof**: Turning on Chrome DevTools **Offline** mode (or disabling Wi-Fi) switches the topbar badge to `Offline Mode`; all quizzes, Web Audio tones, and cached family photos keep working smoothly via IndexedDB and auto-sync to MongoDB Atlas + Mailtrap upon reconnection.
- **Django + PyMongo (No SQLite)**: Pure cloud-native MongoDB Atlas persistence (`DATABASES = {}`, `signed_cookies` sessions) with zero local database files.

---

## 4. AI Deciding Brain & Anti-Hallucination Guardrails

LLMs in healthcare can hallucinate unsafe advice or erratic numbers. We enforce a **3-layer defense** in `backend/api/ai_engine.py`:
1. **Low-Temperature Grounded Prompting (`temperature: 0.15`)**: Constrains Gemini to only reference facts and metrics provided in the input JSON and forbids inventing diagnoses or medications.
2. **Post-Response Schema & Range Sanitization**: Clamps `criticality_score` (`5–100`), `difficulty` (`1–5`), enforces **`±1` max difficulty step per session**, and blocks any difficulty decrease when `accuracy >= 80%`.
3. **Clinical Safety Invariants & Deterministic Level Banks**:
   - **Fatigue Override**: If `fatigue_reported` is true, `accuracy < 45%`, or `consecutive_wrong >= 4` with `accuracy < 70%`, the system enforces gentle step-down and `rest_and_comfort`.
   - **Deterministic Level 1–5 Question Banks (`backend/api/question_banks.py`)**: Guarantees distinct, difficulty-calibrated questions and distributed options even if Gemini API quota is reached.

---

## 5. MongoDB Atlas Database Schema

| Collection | Purpose | Key Fields |
| :--- | :--- | :--- |
| `users` | Caregiver accounts | `id`, `name`, `email`, `phone`, `password_hash`, `role`, `created_at` |
| `patients` | Setup profile, AI baseline, level quizzes | `id`, `caregiver_id`, `name`, `age`, `state`, `primary_language`, `criticality_score`, `criticality_tier`, `current_difficulty`, `caregiver_pin`, `caregiver_phone`, `daily_routine[]`, `family_members[]` (with ImageKit `photo` & `audio_note`), `connected_family_emails[]`, `culture_quiz_lvl_{1..5}[]`, `routine_quiz_lvl_{1..5}[]`, `pattern_quiz_lvl_{1..5}[]` |
| `sessions` | Gameplay & AI decisions | `id`, `client_session_id` (offline dedup), `patient_id`, `game_type`, `accuracy_pct`, `avg_reaction_ms`, `difficulty_played`, `domain_scores{}`, `consecutive_wrong`, `hints_used`, `fatigue_reported`, `ai_decision{}` |
| `alerts` | Mailtrap notification audit | `id`, `patient_id`, `alert_type`, `title`, `summary`, `recommendations[]`, `recipients[]`, `delivery_status`, `created_at` |
| `clinical_notes` | Django Portal notes | `id`, `author_name`, `author_email`, `clinic_name`, `mongo_patient_id`, `patient_name`, `severity_flag`, `observation`, `created_at` |

---

## 6. Presentation Q&A (Ready-to-Use "Why" Answers)

- **Q: Why mandatory sequential 4-game training instead of picking 1 game?**
  - *A:* Dementia patients may get confused choosing from a menu or repeatedly play one familiar game, skewing their cognitive score. Mandatory guided training evaluates all domains fairly and computes a combined average.
- **Q: How is patient condition updated?**
  - *A:* Every **3 completed training tests** determine the updated condition tier (`Mild` / `Moderate` / `Critical`) using the 3-test average recall, preventing false tier flips from a single session.
- **Q: How do you prove offline-first support?**
  - *A:* Set Chrome DevTools Network to **Offline** (or turn off Wi-Fi). The app stays 100% playable using IndexedDB (`aitacare_ner_offline_db`) and Web Audio synthesis, queues the completed training locally, and auto-syncs to MongoDB Atlas + Mailtrap when internet returns.
- **Q: How do you prevent AI hallucinations?**
  - *A:* Low temperature (`0.15`), strict JSON schema clamping, `±1` difficulty clamping, high-recall drop protection (`>= 80%`), and deterministic Level 1–5 fallback banks.

---

## 7. Local Setup & Running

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
