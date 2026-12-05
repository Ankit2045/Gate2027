# GATE CS PYQ — Extraction & Validation Report (Phase 1E)

## 1. Executive Summary

- **Total source PDFs processed:** 33 (`24` in `CS/`, `9` in `CS_sol/`)
- **Total distinct exam papers / sessions:** 30 (spanning GATE 2007 to GATE 2026)
- **Total canonical questions extracted:** 1985
- **Duplicate question handling:** 0 duplicate `question_id` entries in canonical bank; `CS/2013_CS.pdf` Codes B, C, and D (195 shuffled duplicate entries) were verified against Code A (vocabulary Jaccard 0.858–0.897) and excluded from canonical question counts.
- **Questions with verified official answer keys:** 1495 (75.3%) across 23 sessions (2012, 2014–2016, 2017 CS-2, 2018–2026)
- **Questions without answer keys (`NOT_AVAILABLE`):** 490 (24.7%) across 7 sessions (`2007_CS`, `2008_CS`, `2009_CS`, `2010_CS`, `2011_CS`, `2013_CS`, `2017_CS1`) — strictly marked `NOT_AVAILABLE`, never guessed.
- **Questions with detailed prose solutions:** 0 (all 9 files in `CS_sol/` are official GATE Final Answer Key tables; `detailed_solution` is stored as `null` / `NOT_AVAILABLE`, ready to be populated later).
- **Diagram / figure / table image crops generated:** 729 PNG files stored in `data/diagrams/`
- **Classification confidence:** `HIGH` = 1423 (71.7%), `MEDIUM` = 435 (21.9%), `LOW` = 127 (6.4%)
- **Questions flagged for manual review (`MEDIUM` + `LOW`):** 562 (exported in `MANUAL_REVIEW.csv`)

## 2. Question Breakdown by Type, Section & Marks

- **By Section:** CS = 1715, General Aptitude (GA) = 270
- **By Type:** MCQ = 1363, MSQ = 160, NAT = 462
- **By Marks:** 1-mark = 870, 2-mark = 1115

## 3. Per-Paper / Per-Session Extraction Summary

| Paper Key | Year | Session | Source PDF | Total Qs | MCQ | MSQ | NAT | Official Keys | Unverified | Diagram Crops |
| :--- | :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `2007_CS` | 2007 | Single | `CS/2007_CS.pdf` | 85 | 85 | 0 | 0 | 0 | 85 | 22 |
| `2008_CS` | 2008 | Single | `CS/2008_CS.pdf` | 85 | 85 | 0 | 0 | 0 | 85 | 18 |
| `2009_CS` | 2009 | Single | `CS/2009_CS.pdf` | 60 | 60 | 0 | 0 | 0 | 60 | 29 |
| `2010_CS` | 2010 | Single | `CS/2010_CS.pdf` | 65 | 65 | 0 | 0 | 0 | 65 | 27 |
| `2011_CS` | 2011 | Single | `CS/2011_CS.pdf` | 65 | 65 | 0 | 0 | 0 | 65 | 22 |
| `2012_CS` | 2012 | Single | `CS/2012_CS.pdf` | 65 | 65 | 0 | 0 | 65 | 0 | 20 |
| `2013_CS` | 2013 | Single | `CS/2013_CS.pdf` | 65 | 65 | 0 | 0 | 0 | 65 | 19 |
| `2014_CS1` | 2014 | CS-1 | `CS/2014_CS.pdf` | 65 | 40 | 0 | 25 | 65 | 0 | 26 |
| `2014_CS2` | 2014 | CS-2 | `CS/2014_CS.pdf` | 65 | 42 | 0 | 23 | 65 | 0 | 19 |
| `2014_CS3` | 2014 | CS-3 | `CS/2014_CS.pdf` | 65 | 47 | 0 | 18 | 65 | 0 | 26 |
| `2015_CS1` | 2015 | CS-1 | `CS/2015_CS.pdf` | 65 | 45 | 0 | 20 | 65 | 0 | 22 |
| `2015_CS2` | 2015 | CS-2 | `CS/2015_CS.pdf` | 65 | 43 | 0 | 22 | 65 | 0 | 21 |
| `2015_CS3` | 2015 | CS-3 | `CS/2015_CS.pdf` | 65 | 45 | 0 | 20 | 65 | 0 | 19 |
| `2016_CS1` | 2016 | CS-1 | `CS/2016_CS.pdf` | 65 | 39 | 0 | 26 | 65 | 0 | 21 |
| `2016_CS2` | 2016 | CS-2 | `CS/2016_CS.pdf` | 65 | 38 | 0 | 27 | 65 | 0 | 23 |
| `2017_CS1` | 2017 | CS-1 | `CS/2017_CS1.pdf` | 65 | 45 | 0 | 20 | 0 | 65 | 29 |
| `2017_CS2` | 2017 | CS-2 | `CS/2017_CS2.pdf` | 65 | 45 | 0 | 20 | 65 | 0 | 23 |
| `2018_CS` | 2018 | Single | `CS/2018_CS.pdf` | 65 | 41 | 0 | 24 | 65 | 0 | 32 |
| `2019_CS` | 2019 | Single | `CS/2019_CS.pdf` | 65 | 41 | 0 | 24 | 65 | 0 | 27 |
| `2020_CS` | 2020 | Single | `CS/2020_CS.pdf` | 65 | 42 | 0 | 23 | 65 | 0 | 29 |
| `2021_CS1` | 2021 | CS-1 | `CS/2021_CS.pdf` | 65 | 34 | 13 | 18 | 65 | 0 | 25 |
| `2021_CS2` | 2021 | CS-2 | `CS/2021_CS.pdf` | 65 | 34 | 13 | 18 | 65 | 0 | 29 |
| `2022_CS` | 2022 | Single | `CS/2022_CS.pdf` | 65 | 32 | 15 | 18 | 65 | 0 | 30 |
| `2023_CS` | 2023 | Single | `CS/2023_CS.pdf` | 65 | 34 | 15 | 16 | 65 | 0 | 29 |
| `2024_CS1` | 2024 | CS-1 | `CS/2024_CS1.pdf` | 65 | 29 | 20 | 16 | 65 | 0 | 16 |
| `2024_CS2` | 2024 | CS-2 | `CS/2024_CS2.pdf` | 65 | 32 | 18 | 15 | 65 | 0 | 22 |
| `2025_CS1` | 2025 | CS-1 | `CS/2025_CS1.pdf` | 65 | 30 | 13 | 22 | 65 | 0 | 27 |
| `2025_CS2` | 2025 | CS-2 | `CS/2025_CS2.pdf` | 65 | 32 | 18 | 15 | 65 | 0 | 27 |
| `2026_CS1` | 2026 | CS-1 | `CS/2026_CS1.pdf` | 65 | 28 | 24 | 13 | 65 | 0 | 24 |
| `2026_CS2` | 2026 | CS-2 | `CS/2026_CS2.pdf` | 65 | 35 | 11 | 19 | 65 | 0 | 26 |

## 4. Subject-Wise Classification Summary

| Primary Subject | Questions | Share (%) |
| :--- | :---: | :---: |
| Engineering Mathematics | 424 | 21.4% |
| General Aptitude | 270 | 13.6% |
| Programming and Data Structures | 236 | 11.9% |
| Theory of Computation | 169 | 8.5% |
| Digital Logic | 146 | 7.4% |
| Computer Organization and Architecture | 146 | 7.4% |
| Algorithms | 138 | 7.0% |
| Computer Networks | 138 | 7.0% |
| Operating Systems | 128 | 6.4% |
| Databases | 120 | 6.0% |
| Compiler Design | 70 | 3.5% |

## 5. Topic-Wise Classification Breakdown

| Primary Subject | Primary Topic | Questions |
| :--- | :--- | :---: |
| Algorithms | Graph Algorithms | 39 |
| Algorithms | Time and Space Complexity | 30 |
| Algorithms | Greedy Algorithms | 26 |
| Algorithms | Searching and Sorting | 21 |
| Algorithms | Complexity Analysis | 11 |
| Algorithms | Dynamic Programming | 11 |
| Compiler Design | Parsing | 23 |
| Compiler Design | Intermediate Code Generation | 17 |
| Compiler Design | Lexical Analysis | 11 |
| Compiler Design | Runtime Environments | 8 |
| Compiler Design | Syntax Directed Translation | 7 |
| Compiler Design | Code Optimization | 4 |
| Computer Networks | TCP and UDP | 37 |
| Computer Networks | IP Addressing | 35 |
| Computer Networks | Routing | 15 |
| Computer Networks | Data Link Layer | 14 |
| Computer Networks | Application Layer | 13 |
| Computer Networks | MAC | 10 |
| Computer Networks | Network Security | 9 |
| Computer Networks | Network Models | 5 |
| Computer Organization and Architecture | Cache | 51 |
| Computer Organization and Architecture | Pipelining | 29 |
| Computer Organization and Architecture | I/O Organization | 26 |
| Computer Organization and Architecture | Addressing Modes | 15 |
| Computer Organization and Architecture | Memory Hierarchy | 11 |
| Computer Organization and Architecture | Instruction Set Architecture | 8 |
| Computer Organization and Architecture | CPU Organization | 6 |
| Databases | Relational Model | 34 |
| Databases | SQL | 27 |
| Databases | Normalization | 21 |
| Databases | Transactions | 16 |
| Databases | Indexing | 11 |
| Databases | ER Model | 7 |
| Databases | Relational Algebra | 4 |
| Digital Logic | Boolean Algebra | 46 |
| Digital Logic | Number Systems | 40 |
| Digital Logic | Sequential Circuits | 29 |
| Digital Logic | Combinational Circuits | 27 |
| Digital Logic | Logic Gates | 4 |
| Engineering Mathematics | Discrete Mathematics | 265 |
| Engineering Mathematics | Calculus | 54 |
| Engineering Mathematics | Linear Algebra | 54 |
| Engineering Mathematics | Probability and Statistics | 51 |
| General Aptitude | Quantitative Aptitude | 151 |
| General Aptitude | Verbal Aptitude | 62 |
| General Aptitude | Analytical Aptitude | 34 |
| General Aptitude | Spatial Aptitude | 23 |
| Operating Systems | Virtual Memory | 40 |
| Operating Systems | CPU Scheduling | 24 |
| Operating Systems | Synchronization | 19 |
| Operating Systems | Processes and Threads | 16 |
| Operating Systems | Deadlocks | 16 |
| Operating Systems | File Systems | 7 |
| Operating Systems | Memory Management | 6 |
| Programming and Data Structures | C Programming | 128 |
| Programming and Data Structures | Trees | 63 |
| Programming and Data Structures | Hashing | 22 |
| Programming and Data Structures | Stacks | 9 |
| Programming and Data Structures | Queues | 6 |
| Programming and Data Structures | Linked Lists | 5 |
| Programming and Data Structures | Arrays | 3 |
| Theory of Computation | Context-Free Grammars | 72 |
| Theory of Computation | Finite Automata | 43 |
| Theory of Computation | Regular Expressions | 27 |
| Theory of Computation | Turing Machines | 13 |
| Theory of Computation | Decidability | 7 |
| Theory of Computation | Pushdown Automata | 7 |

## 6. Known Extraction Edge Cases & Quality Notes

1. **Degraded scans & OCR artifacts (2007–2011, 2014 watermarked pages):**
   - `2010_CS.pdf` is a lower-contrast scan; 14 question boundaries required fallback splitting after `(D)` and 11 MCQs could not split all `(A)-(D)` markers into structured option fields (their full OCR text remains intact in `question_text`, and visual snapshots are attached where applicable).
   - `2014_CS.pdf` has diagonal watermarks (`GATE 2014`) across some pages; `2014_CS1` (6), `2014_CS2` (15), `2014_CS3` (8) used fallback splits, and 2 watermark-obscured stems were recovered from the native PDF text layer.
2. **Image-based questions & answer key extraction (2015, 2017, 2019–2021):**
   - `2015_CS.pdf` stores all question bodies/options as embedded images. All 195 questions across CS-1, CS-2, and CS-3 were extracted via Apple Vision OCR, NAT answers via embedded `Correct Answer :` text, and all 133 MCQ answers via pixel-level detection of the green `✔` icon (verified 180/180, 172/172, 180/180 marks with 0 errors).
   - `2017_CS1.pdf` has no answer key included in the file (`NOT_AVAILABLE`), whereas `2017_CS2.pdf`, `2018_CS.pdf`, `2019_CS.pdf`, `2020_CS.pdf`, and `2021_CS.pdf` include embedded official answer keys.
3. **Native vs OCR hybrid extraction (2016, 2018, 2022–2026):**
   - Native PDFKit text was used on single-question pages for maximum symbol fidelity, automatically switching to Apple Vision OCR on pages where the PDF stream placed `Q.n` or `(A)(B)(C)(D)` labels out of reading order (e.g., `2016 P24`, `2026_CS1 P23/24/44/46`, `2026_CS2 P22/39/40/41`).
4. **Non-core historical topics (2007–2015):**
   - A small set of older GATE questions covering Software Engineering (SRS, COCOMO, cyclomatic complexity, testing, cohesion/coupling) and Web Basics (HTML `<base>`) were retained without discarding and mapped under `Programming and Data Structures` (`Software Engineering & Web Basics` concept tag).
5. **Generated machine-readable & review files:**
   - `QUESTIONS.json` — Complete structured question bank (1,985 records)
   - `SUBJECT_TOPIC_MAPPING.csv` — Full subject/topic/subtopic/concept mapping
   - `MANUAL_REVIEW.csv` — 562 `MEDIUM`/`LOW` confidence items for optional human verification
   - `FILE_INVENTORY.md` — Complete inventory of all 33 source PDFs
   - `data/diagrams/*.png` — 729 cropped visual diagram/table/circuit snapshots
