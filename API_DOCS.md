# GATE CS 2027 — Backend REST API Documentation

Base URL: `http://localhost:4000/api`  
Authentication: Bearer JWT (`Authorization: Bearer <token>`) required on all routes except `/api/health`, `/api/auth/setup-status`, `/api/auth/setup`, `/api/auth/register`, `/api/auth/login`, and `/api/diagrams/*`.

---

## 1. Health & Auth (`/api/auth`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | No | Service health & timezone check |
| `GET` | `/api/auth/setup-status` | No | Returns `{ initialized: boolean }` |
| `POST` | `/api/auth/setup` | No | First-time setup creating initial user (`Ankit`), profile, settings, and syllabus rows |
| `POST` | `/api/auth/register` | No | Multi-user registration endpoint |
| `POST` | `/api/auth/login` | No | Authenticates username/password with `bcrypt` and returns signed JWT |
| `GET` | `/api/auth/me` | Yes | Returns current authenticated user, profile summary, and settings |
| `POST` | `/api/auth/change-password` | Yes | Updates password after verifying `currentPassword` |

---

## 2. Profile & Settings (`/api/profile`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/profile` | Returns full profile, computed `total_study_hours`, privacy flags, and user settings |
| `PUT` | `/api/profile` | Updates profile fields (`full_name`, `avatar_url`, `gate_year`, `branch`, `target_marks`, `target_institute`, `daily_study_target_hours`, `prep_start_date`, `privacy_*`) |
| `PUT` | `/api/profile/settings` | Updates `theme` (`dark`/`light`), `default_revision_intervals`, `timezone` |

---

## 3. Question Bank & PYQ Explorer (`/api/questions`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/questions/meta` | Returns all `subjects`, `topics`, `subtopics`, `concepts`, `years`, and `sessions` |
| `GET` | `/api/questions` | Server-side filtered, paginated list of PYQs. Query params: `subjectId`, `topicId`, `subtopicId`, `conceptId`, `year`, `yearFrom`, `yearTo`, `session`, `paperKey`, `questionType`, `marks`, `difficulty`, `attemptStatus`, `correctness`, `hasSolution`, `answerStatus`, `bookmarkedOnly`, `mode`, `search`, `page`, `limit`, `shuffle` |
| `GET` | `/api/questions/:id` | Single question detail plus complete `practice_attempts` history for current user |
| `GET` | `/api/diagrams/:filename` | Static PNG snapshots for questions with diagrams/figures/tables |

---

## 4. Practice Tracking (`/api/practice`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/practice/sessions` | Starts a practice session (`{ mode, filters }`) |
| `POST` | `/api/practice/sessions/:id/end` | Marks a practice session ended |
| `POST` | `/api/practice/attempts` | Submits an answer (`{ questionId, sessionId, selectedAnswer, timeTakenSeconds, markedForReview }`). Appends immutable attempt row, updates `question_user_status`, auto-adds mistakes/review items to `revisions` |
| `POST` | `/api/practice/bookmarks/toggle` | Toggles bookmark for `{ questionId }` and adds to `important_pyqs` revision queue |
| `PATCH` | `/api/practice/status/:questionId` | Manually sets question mastery status (`unattempted`, `attempted`, `correct`, `incorrect`, `needs_revision`, `mastered`) without altering attempt history |

---

## 5. Tests, CBT Sessions & Attempt History (`/api/tests`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/tests` | Lists all tests (previous-year, full mock, subject-wise, topic-wise, custom) with grouped attempts & best score |
| `POST` | `/api/tests/create` | Builds a new custom/mock/subject/topic test from the MongoDB question bank |
| `GET` | `/api/tests/:testId` | Returns test metadata and all user attempts grouped under that test |
| `POST` | `/api/tests/:testId/start` | Starts a new `test_attempts` row (or resumes existing `in_progress` attempt) |
| `GET` | `/api/tests/attempts/:attemptId/session` | Loads active CBT exam questions (without leaking official answers) and saved responses/timer |
| `PUT` | `/api/tests/attempts/:attemptId/response` | Autosaves response, palette state, question time delta, and remaining countdown timer |
| `POST` | `/api/tests/attempts/:attemptId/submit` | Scores attempt using official GATE marking rules in a DB transaction and creates an immutable `test_reports` record |
| `GET` | `/api/tests/reports/:attemptId` | Fetches individual immutable test report + question-by-question review |
| `GET` | `/api/tests/:testId/compare` | Compares all submitted attempts of a test (score/accuracy/time deltas, improved/weakened subjects, fixed & repeatedly wrong questions) |

---

## 6. Revision, Syllabus, Study Log, Notes & Dashboard

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/revision` | Lists spaced-repetition queue (filterable by `category`) and `revision_history` |
| `POST` | `/api/revision/add` | Manually adds a question to revision |
| `POST` | `/api/revision/:revisionId/mark-revised` | Logs revision to `revision_history` and computes `next_due_at` |
| `PATCH` | `/api/revision/:revisionId` | Updates revision category, interval, notes, or archive flag |
| `GET` | `/api/syllabus` | Returns all 11 subjects, topics, lecture counts, PYQ counts, and completion % |
| `PUT` | `/api/syllabus/topic/:topicId` | Updates topic status, lecture counts, notes, formula sheet, important concepts |
| `GET` | `/api/study-logs` | Returns study logs, daily/weekly/monthly/avg hours, and 16-week heatmap data |
| `POST` | `/api/study-logs` | Adds a new study session entry (supports multiple entries per day) |
| `DELETE` | `/api/study-logs/:id` | Deletes a study log entry |
| `GET` | `/api/notes` | Lists personal notes |
| `POST` | `/api/notes` | Creates a note |
| `DELETE` | `/api/notes/:id` | Deletes a note |
| `GET` | `/api/dashboard` | Aggregates overall KPIs, 11 subject cards, 7 dynamic chart series, and recent activity |
