-- GATE CS 2027 Preparation Platform — Initial Relational Schema
-- Engine: MySQL 8+ (InnoDB, utf8mb4)

CREATE DATABASE IF NOT EXISTS gate_cs_2027
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE gate_cs_2027;

-- 1. Users (multi-user ready)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(64) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Profiles
CREATE TABLE IF NOT EXISTS profiles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL DEFAULT 'Ankit Singh',
  avatar_url VARCHAR(500) NULL,
  gate_year INT NOT NULL DEFAULT 2027,
  branch VARCHAR(120) NOT NULL DEFAULT 'Computer Science and Information Technology',
  target_marks VARCHAR(32) NOT NULL DEFAULT '70+ marks',
  target_institute VARCHAR(120) NOT NULL DEFAULT 'IIT Roorkee',
  daily_study_target_hours DECIMAL(4,2) NOT NULL DEFAULT 6.00,
  prep_start_date DATE NOT NULL DEFAULT '2026-12-05',
  privacy_share_progress TINYINT(1) NOT NULL DEFAULT 0,
  privacy_share_tests TINYINT(1) NOT NULL DEFAULT 0,
  privacy_share_study_logs TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. User Settings
CREATE TABLE IF NOT EXISTS user_settings (
  user_id INT PRIMARY KEY,
  theme ENUM('dark', 'light') NOT NULL DEFAULT 'dark',
  default_revision_intervals_json JSON NOT NULL,
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Future Friend System Architecture
CREATE TABLE IF NOT EXISTS friendships (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  friend_id INT NOT NULL,
  status ENUM('pending', 'accepted', 'rejected', 'blocked') NOT NULL DEFAULT 'pending',
  requested_by INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_friendship_pair (user_id, friend_id),
  CONSTRAINT fk_friend_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_friend_target FOREIGN KEY (friend_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. Subjects
CREATE TABLE IF NOT EXISTS subjects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  slug VARCHAR(120) NOT NULL UNIQUE,
  sort_order INT NOT NULL DEFAULT 0,
  is_ga TINYINT(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB;

-- 6. Topics
CREATE TABLE IF NOT EXISTS topics (
  id INT AUTO_INCREMENT PRIMARY KEY,
  subject_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(150) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_topic_subject (subject_id, name),
  CONSTRAINT fk_topics_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. Subtopics
CREATE TABLE IF NOT EXISTS subtopics (
  id INT AUTO_INCREMENT PRIMARY KEY,
  topic_id INT NOT NULL,
  name VARCHAR(180) NOT NULL,
  slug VARCHAR(180) NOT NULL,
  UNIQUE KEY uq_subtopic_topic (topic_id, name),
  CONSTRAINT fk_subtopics_topic FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. Concepts (Tags)
CREATE TABLE IF NOT EXISTS concepts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL UNIQUE,
  slug VARCHAR(150) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- 9. Questions (Canonical PYQ Bank)
CREATE TABLE IF NOT EXISTS questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  question_uid VARCHAR(64) NOT NULL UNIQUE,
  year INT NOT NULL,
  paper_code VARCHAR(16) NOT NULL DEFAULT 'CS',
  session VARCHAR(24) NOT NULL DEFAULT 'Single',
  paper_key VARCHAR(32) NOT NULL,
  section ENUM('CS', 'GA') NOT NULL DEFAULT 'CS',
  original_q_no INT NOT NULL,
  paper_q_order INT NOT NULL,
  question_type ENUM('MCQ', 'MSQ', 'NAT') NOT NULL,
  marks TINYINT NOT NULL,
  negative_marks DECIMAL(6,4) NOT NULL DEFAULT 0.0000,
  difficulty ENUM('easy', 'medium', 'hard') NOT NULL DEFAULT 'medium',
  common_data_context TEXT NULL,
  question_text LONGTEXT NOT NULL,
  subject_id INT NOT NULL,
  topic_id INT NOT NULL,
  subtopic_id INT NULL,
  classification_confidence ENUM('HIGH', 'MEDIUM', 'LOW') NOT NULL DEFAULT 'HIGH',
  needs_manual_review TINYINT(1) NOT NULL DEFAULT 0,
  has_visual_element TINYINT(1) NOT NULL DEFAULT 0,
  diagram_ref VARCHAR(255) NULL,
  source_pdf VARCHAR(255) NOT NULL,
  source_pages VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_q_year (year),
  INDEX idx_q_paper_key (paper_key, paper_q_order),
  INDEX idx_q_subject_topic (subject_id, topic_id),
  INDEX idx_q_type_marks (question_type, marks),
  CONSTRAINT fk_q_subject FOREIGN KEY (subject_id) REFERENCES subjects(id),
  CONSTRAINT fk_q_topic FOREIGN KEY (topic_id) REFERENCES topics(id),
  CONSTRAINT fk_q_subtopic FOREIGN KEY (subtopic_id) REFERENCES subtopics(id)
) ENGINE=InnoDB;

-- 10. Question Options (MCQ / MSQ)
CREATE TABLE IF NOT EXISTS question_options (
  id INT AUTO_INCREMENT PRIMARY KEY,
  question_id INT NOT NULL,
  option_label ENUM('A', 'B', 'C', 'D') NOT NULL,
  option_text TEXT NOT NULL,
  UNIQUE KEY uq_q_opt (question_id, option_label),
  CONSTRAINT fk_qopt_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 11. Question Concept Tags (Many-to-Many)
CREATE TABLE IF NOT EXISTS question_tags (
  question_id INT NOT NULL,
  concept_id INT NOT NULL,
  PRIMARY KEY (question_id, concept_id),
  CONSTRAINT fk_qtag_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
  CONSTRAINT fk_qtag_concept FOREIGN KEY (concept_id) REFERENCES concepts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 12. Question Answers
CREATE TABLE IF NOT EXISTS question_answers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  question_id INT NOT NULL UNIQUE,
  correct_answer VARCHAR(120) NOT NULL,
  answer_status ENUM('VERIFIED_OFFICIAL', 'UNVERIFIED', 'NOT_AVAILABLE') NOT NULL DEFAULT 'NOT_AVAILABLE',
  answer_key_ref VARCHAR(255) NULL,
  is_official TINYINT(1) NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_qans_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 13. Question Solutions (Ready for future detailed explanations)
CREATE TABLE IF NOT EXISTS question_solutions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  question_id INT NOT NULL UNIQUE,
  detailed_solution LONGTEXT NULL,
  concept_explanation TEXT NULL,
  solution_status ENUM('AVAILABLE', 'NOT_AVAILABLE') NOT NULL DEFAULT 'NOT_AVAILABLE',
  source_ref VARCHAR(255) NULL,
  is_official TINYINT(1) NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_qsol_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 14. Per-User Question Status (Aggregated current mastery without losing attempt history)
CREATE TABLE IF NOT EXISTS question_user_status (
  user_id INT NOT NULL,
  question_id INT NOT NULL,
  status ENUM('unattempted', 'attempted', 'correct', 'incorrect', 'needs_revision', 'mastered') NOT NULL DEFAULT 'unattempted',
  attempt_count INT NOT NULL DEFAULT 0,
  correct_count INT NOT NULL DEFAULT 0,
  incorrect_count INT NOT NULL DEFAULT 0,
  last_attempted_at DATETIME NULL,
  PRIMARY KEY (user_id, question_id),
  INDEX idx_qus_status (user_id, status),
  CONSTRAINT fk_qus_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_qus_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 15. Practice Sessions
CREATE TABLE IF NOT EXISTS practice_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  mode VARCHAR(64) NOT NULL DEFAULT 'custom',
  filters_json JSON NULL,
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at DATETIME NULL,
  questions_attempted INT NOT NULL DEFAULT 0,
  questions_correct INT NOT NULL DEFAULT 0,
  INDEX idx_ps_user (user_id, started_at),
  CONSTRAINT fk_ps_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 16. Practice Attempts (Immutable Append-Only History)
CREATE TABLE IF NOT EXISTS practice_attempts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  session_id INT NULL,
  question_id INT NOT NULL,
  selected_answer VARCHAR(120) NULL,
  correct_answer_snapshot VARCHAR(120) NOT NULL,
  is_correct TINYINT(1) NULL,
  marks_awarded DECIMAL(6,4) NULL,
  time_taken_seconds INT NOT NULL DEFAULT 0,
  marked_for_review TINYINT(1) NOT NULL DEFAULT 0,
  bookmarked_at_attempt TINYINT(1) NOT NULL DEFAULT 0,
  attempted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pa_user_date (user_id, attempted_at),
  INDEX idx_pa_user_q (user_id, question_id),
  CONSTRAINT fk_pa_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_pa_session FOREIGN KEY (session_id) REFERENCES practice_sessions(id) ON DELETE SET NULL,
  CONSTRAINT fk_pa_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 17. Bookmarks
CREATE TABLE IF NOT EXISTS bookmarks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  question_id INT NOT NULL,
  note TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bookmark (user_id, question_id),
  CONSTRAINT fk_bm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_bm_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 18. Tests (Definitions — separate from attempts)
CREATE TABLE IF NOT EXISTS tests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  created_by INT NULL,
  title VARCHAR(200) NOT NULL,
  category ENUM('full_mock', 'previous_year', 'subject_wise', 'topic_wise', 'custom') NOT NULL,
  year INT NULL,
  session VARCHAR(24) NULL,
  paper_key VARCHAR(32) NULL,
  duration_minutes INT NOT NULL DEFAULT 180,
  total_marks DECIMAL(6,2) NOT NULL DEFAULT 100.00,
  question_count INT NOT NULL DEFAULT 65,
  config_json JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_test_paper_key (paper_key),
  INDEX idx_tests_cat (category, year),
  CONSTRAINT fk_tests_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 19. Test Questions
CREATE TABLE IF NOT EXISTS test_questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  test_id INT NOT NULL,
  question_id INT NOT NULL,
  question_order INT NOT NULL,
  section_name VARCHAR(32) NOT NULL DEFAULT 'CS',
  marks_override TINYINT NULL,
  negative_marks_override DECIMAL(6,4) NULL,
  UNIQUE KEY uq_tq_order (test_id, question_order),
  UNIQUE KEY uq_tq_q (test_id, question_id),
  CONSTRAINT fk_tq_test FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE,
  CONSTRAINT fk_tq_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 20. Test Attempts (Supports multiple attempts grouped under one test)
CREATE TABLE IF NOT EXISTS test_attempts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  test_id INT NOT NULL,
  user_id INT NOT NULL,
  attempt_number INT NOT NULL,
  status ENUM('in_progress', 'submitted', 'abandoned') NOT NULL DEFAULT 'in_progress',
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  submitted_at DATETIME NULL,
  elapsed_seconds INT NOT NULL DEFAULT 0,
  remaining_seconds INT NOT NULL,
  current_question_order INT NOT NULL DEFAULT 1,
  last_saved_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_test_attempt_num (test_id, user_id, attempt_number),
  INDEX idx_ta_user (user_id, test_id, status),
  CONSTRAINT fk_ta_test FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE,
  CONSTRAINT fk_ta_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 21. Test Responses
CREATE TABLE IF NOT EXISTS test_responses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  attempt_id INT NOT NULL,
  question_id INT NOT NULL,
  selected_answer VARCHAR(120) NULL,
  palette_state ENUM('not_visited', 'not_answered', 'answered', 'marked_review', 'answered_marked_review') NOT NULL DEFAULT 'not_visited',
  time_spent_seconds INT NOT NULL DEFAULT 0,
  is_correct TINYINT(1) NULL,
  marks_obtained DECIMAL(6,4) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_tr_attempt_q (attempt_id, question_id),
  CONSTRAINT fk_tr_attempt FOREIGN KEY (attempt_id) REFERENCES test_attempts(id) ON DELETE CASCADE,
  CONSTRAINT fk_tr_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 22. Test Reports (Immutable Historical Snapshots)
CREATE TABLE IF NOT EXISTS test_reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  attempt_id INT NOT NULL UNIQUE,
  test_id INT NOT NULL,
  user_id INT NOT NULL,
  total_marks DECIMAL(6,2) NOT NULL,
  marks_obtained DECIMAL(7,2) NOT NULL,
  negative_marks_deducted DECIMAL(7,2) NOT NULL DEFAULT 0.00,
  correct_count INT NOT NULL DEFAULT 0,
  incorrect_count INT NOT NULL DEFAULT 0,
  unattempted_count INT NOT NULL DEFAULT 0,
  marked_review_count INT NOT NULL DEFAULT 0,
  accuracy_pct DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  time_taken_seconds INT NOT NULL DEFAULT 0,
  subject_breakdown_json JSON NOT NULL,
  topic_breakdown_json JSON NOT NULL,
  generated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_rep_user_test (user_id, test_id, generated_at),
  CONSTRAINT fk_rep_attempt FOREIGN KEY (attempt_id) REFERENCES test_attempts(id) ON DELETE CASCADE,
  CONSTRAINT fk_rep_test FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE,
  CONSTRAINT fk_rep_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 23. Syllabus Progress
CREATE TABLE IF NOT EXISTS syllabus_progress (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  subject_id INT NOT NULL,
  topic_id INT NOT NULL,
  status ENUM('not_started', 'learning', 'completed', 'pyqs_completed', 'revision_completed', 'test_completed') NOT NULL DEFAULT 'not_started',
  important_concepts TEXT NULL,
  formula_sheet TEXT NULL,
  notes TEXT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sp_user_topic (user_id, topic_id),
  CONSTRAINT fk_sp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sp_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_sp_topic FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 24. Lecture Progress (Tracked separately from PYQ mastery)
CREATE TABLE IF NOT EXISTS lecture_progress (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  subject_id INT NOT NULL,
  topic_id INT NOT NULL,
  total_lectures INT NOT NULL DEFAULT 0,
  completed_lectures INT NOT NULL DEFAULT 0,
  lecture_source VARCHAR(150) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_lp_user_topic (user_id, topic_id),
  CONSTRAINT fk_lp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_lp_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_lp_topic FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 25. Revisions
CREATE TABLE IF NOT EXISTS revisions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  question_id INT NOT NULL,
  category ENUM('weak_concepts', 'repeated_mistakes', 'important_pyqs', 'formula_revision', 'previously_incorrect', 'due_for_revision') NOT NULL DEFAULT 'important_pyqs',
  interval_days INT NOT NULL DEFAULT 3,
  revision_count INT NOT NULL DEFAULT 0,
  last_revised_at DATETIME NULL,
  next_due_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_rev_user_q (user_id, question_id),
  INDEX idx_rev_due (user_id, is_active, next_due_at),
  CONSTRAINT fk_rev_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_rev_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 26. Revision History
CREATE TABLE IF NOT EXISTS revision_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  revision_id INT NOT NULL,
  user_id INT NOT NULL,
  question_id INT NOT NULL,
  revised_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  confidence_rating TINYINT NOT NULL DEFAULT 3,
  notes TEXT NULL,
  INDEX idx_rh_user_date (user_id, revised_at),
  CONSTRAINT fk_rh_rev FOREIGN KEY (revision_id) REFERENCES revisions(id) ON DELETE CASCADE,
  CONSTRAINT fk_rh_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_rh_q FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 27. Study Logs (Multiple entries per day supported)
CREATE TABLE IF NOT EXISTS study_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  log_date DATE NOT NULL,
  subject_id INT NULL,
  topic_id INT NULL,
  duration_minutes INT NOT NULL DEFAULT 0,
  lectures_completed INT NOT NULL DEFAULT 0,
  pyqs_attempted INT NOT NULL DEFAULT 0,
  pyqs_correct INT NOT NULL DEFAULT 0,
  tests_attempted INT NOT NULL DEFAULT 0,
  revisions_completed INT NOT NULL DEFAULT 0,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sl_user_date (user_id, log_date),
  CONSTRAINT fk_sl_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sl_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
  CONSTRAINT fk_sl_topic FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 28. Notes
CREATE TABLE IF NOT EXISTS notes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  subject_id INT NULL,
  topic_id INT NULL,
  question_id INT NULL,
  title VARCHAR(200) NOT NULL,
  content LONGTEXT NOT NULL,
  note_type ENUM('general', 'formula', 'mistake', 'concept') NOT NULL DEFAULT 'general',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_notes_user (user_id, note_type),
  CONSTRAINT fk_notes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_notes_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
  CONSTRAINT fk_notes_topic FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE SET NULL,
  CONSTRAINT fk_notes_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE SET NULL
) ENGINE=InnoDB;
