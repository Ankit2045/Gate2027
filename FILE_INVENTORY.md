# GATE CS PYQ & Solutions — File Inventory

Generated during **Phase 1A** after recursive inspection of the workspace folders `CS/` and `CS_sol/` (and verification of `CS.zip` and `2026/`).

## Summary

- **Total PDF files inspected:** 33 (24 in `CS/`, 9 in `CS_sol/`)
- **Other workspace items:**
  - `CS.zip` (65,593,084 bytes) — archive matching the 24 PDFs already extracted in `CS/`.
  - `2026/` — empty directory.
- **Duplicate files (exact byte/SHA-256 match):** 0
- **Files containing multiple sessions or duplicate booklet codes:**
  - `CS/2013_CS.pdf` contains 4 Booklet Codes (`Code A`, `Code B`, `Code C`, `Code D`) of the same 65-question GATE 2013 exam (Codes B/C/D are shuffled question-order duplicates of Code A).
  - `CS/2014_CS.pdf` contains 3 distinct sessions (`CS-1` / Set-1, `CS-2` / Set-2, `CS-3` / Set-3) plus embedded official answer keys.
  - `CS/2015_CS.pdf` contains 3 distinct sessions (`CS-1` / 7th Feb Shift 1, `CS-2` / 7th Feb Shift 2, `CS-3` / 8th Feb Shift 1) with embedded correct answers (green checkmarks for MCQs, numeric answers for NATs).
  - `CS/2016_CS.pdf` contains 2 distinct sessions (`CS-1` / Set-1, `CS-2` / Set-2) plus embedded official answer keys.
  - `CS/2021_CS.pdf` contains 2 distinct sessions (`CS-1` / Set-1, `CS-2` / Set-2) plus embedded official answer keys (also duplicated in `CS_sol/cs_merged_2021.pdf`).
- **Distinct canonical exam papers/sessions discovered:** 30 sessions across 2007–2026.

---

## 1. Question Papers (`CS/`)

| Filename | Type | Year | Paper Code | Session(s) | Pages | Text Extraction Method | Answer Key / Solution Availability | Extraction Status | Notes / Parsing Observations |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| `CS/2007_CS.pdf` | PDF | 2007 | CS | Single | 21 | Apple Vision OCR (220 DPI) | `NOT_AVAILABLE` | OCR Complete | Scanned PDF (0 embedded text chars). Old 85-question / 150-mark pattern. |
| `CS/2008_CS.pdf` | PDF | 2008 | CS | Single | 18 | Apple Vision OCR (220 DPI) | `NOT_AVAILABLE` | OCR Complete | Scanned PDF (0 embedded text chars). Old 85-question / 150-mark pattern. |
| `CS/2009_CS.pdf` | PDF | 2009 | CS | Single | 14 | Apple Vision OCR (220 DPI) | `NOT_AVAILABLE` | OCR Complete | Scanned PDF (0 embedded text chars). 60-question / 100-mark pattern. |
| `CS/2010_CS.pdf` | PDF | 2010 | CS | Single | 23 | Apple Vision OCR (220 DPI) | `NOT_AVAILABLE` | OCR Complete | Scanned PDF (0 embedded text chars). Pages 17–23 are blank rough-work sheets. 65 Qs. |
| `CS/2011_CS.pdf` | PDF | 2011 | CS | Single | 17 | Apple Vision OCR (220 DPI) | `NOT_AVAILABLE` | OCR Complete | Scanned PDF (0 embedded text chars). 65 Qs (55 CS + 10 GA). |
| `CS/2012_CS.pdf` | PDF | 2012 | CS | Single (Code A) | 19 | PDFKit Native Text + Page PNGs | Embedded Official Key (P18–P19, Codes A–D) | Text Extracted | 65 Qs + Official Answer Key included at end. |
| `CS/2013_CS.pdf` | PDF | 2013 | CS | Single (Codes A, B, C, D) | 60 | PDFKit Native Text + Page PNGs | `NOT_AVAILABLE` | Text Extracted | Contains 4 Booklet Codes (A, B, C, D) of the same 65 questions; Codes B/C/D flagged as shuffled duplicates of Code A. |
| `CS/2014_CS.pdf` | PDF | 2014 | CS | CS-1, CS-2, CS-3 | 67 | PDFKit Native Text + Page PNGs | Embedded Official Keys (P22, P45, P67) | Text Extracted | 3 distinct sessions (Set-1/GA-7, Set-2/GA-8, Set-3/GA-9), 65 Qs each (195 total). |
| `CS/2015_CS.pdf` | PDF | 2015 | CS | CS-1, CS-2, CS-3 | 79 | Apple Vision OCR + Color Mark Detection | Embedded Official Answers (NAT text + green `✔` icons) | OCR Complete | Questions/options are embedded images; metadata/NAT keys are text; 3 shifts (195 Qs total). |
| `CS/2016_CS.pdf` | PDF | 2016 | CS | CS-1, CS-2 | 45 | PDFKit Native Text + Page PNGs | Embedded Official Keys (P21–P22, P44–P45) | Text Extracted | 2 distinct sessions (Set-1/GA-5, Set-2/GA-6), 65 Qs each (130 total). |
| `CS/2017_CS1.pdf` | PDF | 2017 | CS | CS-1 (Session 1) | 27 | Apple Vision OCR (220 DPI) | `NOT_AVAILABLE` | OCR Complete | Questions/options are embedded images (11th Feb 2017 Session 1). No answer key in PDF. |
| `CS/2017_CS2.pdf` | PDF | 2017 | CS | CS-2 (Session 2) | 27 | Apple Vision OCR (220 DPI) | Embedded Official Key (P26–P27) | OCR Complete | Questions/options are embedded images (11th Feb 2017 Session 2) + Answer Key table at end. |
| `CS/2018_CS.pdf` | PDF | 2018 | CS | Single (GA Set-3) | 26 | PDFKit Native Text + Page PNGs | Embedded Official Key (P25–P26) | Text Extracted | 65 Qs + Official Answer Key at end. |
| `CS/2019_CS.pdf` | PDF | 2019 | CS | Single (Set-2) | 19 | Apple Vision OCR (220 DPI) | Embedded Official Key (P17–P19) | OCR Complete | Scanned PDF (0 embedded text chars). 65 Qs + Official Answer Key at end. |
| `CS/2020_CS.pdf` | PDF | 2020 | CS | Single | 18 | Apple Vision OCR (Q) + PDFKit Text (Keys) | Embedded Official Key (P17–P18) | OCR + Text Complete | Questions rendered as images; Answer Key table on P17–P18 has selectable text. |
| `CS/2021_CS.pdf` | PDF | 2021 | CS | CS-1, CS-2 | 91 | Apple Vision OCR (220 DPI) | Embedded Keys (P42–P44, P89–P91) + `CS_sol/cs_merged_2021.pdf` | OCR Complete | Scanned PDF containing CS-1 (P1–P44) and CS-2 (P45–P91), 65 Qs each (130 total). |
| `CS/2022_CS.pdf` | PDF | 2022 | CS | Single | 41 | PDFKit Native Text + Page PNGs | `CS_sol/cs_2022.pdf` | Text Extracted | 65 Qs (10 GA + 55 CS). |
| `CS/2023_CS.pdf` | PDF | 2023 | CS | Single | 69 | PDFKit Native Text + Page PNGs | `CS_sol/CS_ANS_GATE2023.pdf` | Text Extracted | 65 Qs (10 GA + 55 CS). |
| `CS/2024_CS1.pdf` | PDF | 2024 | CS | CS-1 (Set 1) | 36 | PDFKit Native Text + Page PNGs | `CS_sol/CS1FinalAnswerKey_2024.pdf` | Text Extracted | 65 Qs (10 GA + 55 CS). |
| `CS/2024_CS2.pdf` | PDF | 2024 | CS | CS-2 (Set 2) | 40 | PDFKit Native Text + Page PNGs | `CS_sol/CS2FinalAnswerKey_2024.pdf` | Text Extracted | 65 Qs (10 GA + 55 CS). |
| `CS/2025_CS1.pdf` | PDF | 2025 | CS | CS-1 | 64 | PDFKit Native Text + Page PNGs | `CS_sol/CS1_Keys_2025.pdf` | Text Extracted | 65 Qs (10 GA + 55 CS). |
| `CS/2025_CS2.pdf` | PDF | 2025 | CS | CS-2 | 48 | PDFKit Native Text + Page PNGs | `CS_sol/CS2_Keys_2025.pdf` | Text Extracted | 65 Qs (10 GA + 55 CS). |
| `CS/2026_CS1.pdf` | PDF | 2026 | CS | CS-1 | 46 | PDFKit Native Text + Page PNGs | `CS_sol/CS1_Keys_2026.pdf` | Text Extracted | 65 Qs (10 GA + 55 CS). |
| `CS/2026_CS2.pdf` | PDF | 2026 | CS | CS-2 | 42 | PDFKit Native Text + Page PNGs | `CS_sol/CS2_Keys_2026.pdf` | Text Extracted | 65 Qs (10 GA + 55 CS). |

---

## 2. Answer Keys & Solutions (`CS_sol/`)

> **Important Note:** All 9 PDFs in `CS_sol/` are **Official GATE Final Answer Key tables** (containing Q.No., Session, Question Type, Section, Key/Range, and Marks). None of the files in `CS_sol/` contain worked prose explanations/solutions; therefore, `detailed_solution` will be stored as `null` / `NOT_AVAILABLE` in the schema (ready to be populated later) rather than fabricating unofficial explanations.

| Filename | Type | Year | Paper Code | Session(s) | Pages | Extraction Method | Content Type | Status |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| `CS_sol/cs_merged_2021.pdf` | PDF | 2021 | CS | CS-1, CS-2 | 6 | Apple Vision OCR (220 DPI) | Official Answer Keys (65 Qs × 2 sessions) | OCR Complete |
| `CS_sol/cs_2022.pdf` | PDF | 2022 | CS | Single | 2 | PDFKit Native Text | Official Answer Key (65 Qs) | Text Extracted |
| `CS_sol/CS_ANS_GATE2023.pdf` | PDF | 2023 | CS | Single | 2 | PDFKit Native Text | Official Answer Key (65 Qs) | Text Extracted |
| `CS_sol/CS1FinalAnswerKey_2024.pdf` | PDF | 2024 | CS | CS-1 | 2 | PDFKit Native Text | Official Final Answer Key (65 Qs) | Text Extracted |
| `CS_sol/CS2FinalAnswerKey_2024.pdf` | PDF | 2024 | CS | CS-2 | 2 | PDFKit Native Text | Official Final Answer Key (65 Qs) | Text Extracted |
| `CS_sol/CS1_Keys_2025.pdf` | PDF | 2025 | CS | CS-1 | 2 | PDFKit Native Text | Official Answer Key (65 Qs) | Text Extracted |
| `CS_sol/CS2_Keys_2025.pdf` | PDF | 2025 | CS | CS-2 | 2 | PDFKit Native Text | Official Answer Key (65 Qs) | Text Extracted |
| `CS_sol/CS1_Keys_2026.pdf` | PDF | 2026 | CS | CS-1 | 2 | PDFKit Native Text | Official Answer Key (65 Qs) | Text Extracted |
| `CS_sol/CS2_Keys_2026.pdf` | PDF | 2026 | CS | CS-2 | 2 | PDFKit Native Text | Official Answer Key (65 Qs) | Text Extracted |
