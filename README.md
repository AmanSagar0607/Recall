# Recall

Offline MCQ practice for Android, built with Expo SDK 58, React Native, Expo Router and [Panel UI](https://panelui.dev). Created by Aman Sagar ([amansagar.in](https://amansagar.in)).

Everything runs on the device: no account, backend, cloud sync, analytics or external APIs. Imported files are never uploaded.

## Features

- **Import** PDF (text-based), DOCX, ODT, XLSX, CSV, TXT or pasted text. The importer finds question numbers, options (A–H, `(a)`, `(1)`), inline answers (`Answer: B`, `Ans. (b)`, starred options), explanations and separate answer keys (`1. B 2. C`, even on later pages or per section). Answers are matched by question number.
- **Never guesses.** Missing answers, inline-vs-key conflicts and ambiguous answers are flagged in the import preview. Every question can be edited before saving. Questions without a verified answer are left out of practice and tests.
- **Practice:** one question at a time, instant feedback with the correct answer and explanation, bookmarks, restart. Sets: all, not attempted, got wrong, bookmarked.
- **Mock test:** choose question count and duration, countdown timer, question palette, mark for review, submit confirmation, auto-submit at time-out.
- **Scoring** (shared by both modes): correct +1, incorrect −0.5, unanswered 0.
- **Results and review** with filters (incorrect, unanswered, correct, bookmarked, marked), **history** with per-bank stats, light/dark/system theme.
- **Storage:** SQLite (`expo-sqlite`) on Android, IndexedDB in the browser, behind one interface (`src/lib/db*.ts`).

## Develop (web preview in Chrome)

```bash
npm install          # also copies pdf.js into public/pdfjs
npx expo start --web
```

Web keyboard shortcuts in sessions: `1–9` / `A–H` answer, `←` `→` move, `S` bookmark (practice), `M` mark for review (test).

Spreadsheets: columns like `No, Question, Option A … Option D, Answer, Explanation`. A sheet with only `No` + `Answer` is used as an answer key.

## Android APK (EAS cloud build, no Android Studio)

```bash
npm i -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview     # APK
eas build -p android --profile production  # AAB for Play Store
```

Package: `com.amansagar.recall`. No extra Android permissions are requested; documents are picked through the system file picker.

## Limitations

- Scanned (image-only) PDFs are detected and rejected. There is no OCR.
- PDF import currently works in the web build only. On Android, convert PDFs to DOCX/TXT for now.
