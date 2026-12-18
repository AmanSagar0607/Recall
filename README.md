<div align="center">

<img src="assets/images/icon.png" width="112" alt="Recall logo" />

# Recall

### Practice. Remember. Improve.

An open-source, offline-first MCQ practice app for Android and the web.<br>
Import your own study material, practise, take timed mock tests, and track your progress, all on your device.

[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)](https://docs.expo.dev/)
[![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black)](https://reactnative.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Platforms](https://img.shields.io/badge/platforms-Android%20%7C%20Web-3f3f46)](#-getting-started)
[![License: MIT](https://img.shields.io/badge/license-MIT-52525b)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-71717a)](#-contributing)

[Features](#-features) · [Getting started](#-getting-started) · [Android APK](#-android-apk) · [How import works](#-how-import-works) · [Roadmap](#%EF%B8%8F-roadmap) · [Contributing](#-contributing)

</div>

---

> **Your questions. Your progress. Your device.**
> No account, no backend, no analytics, no AI services. Imported documents are read on your device and never uploaded.

## ✨ Features

| | |
|---|---|
| 📥 **Import anything** | PDF (text-based), DOCX, ODT, XLSX, CSV, TXT, or pasted text |
| 🔑 **Answer keys, done right** | Inline answers, starred options and separate answer keys (even on later pages), matched by question number |
| 🚩 **Never guesses** | Missing answers, conflicts between an inline answer and the key, and ambiguous answers are flagged for you to check in an editable preview |
| 🎯 **Practice mode** | One question at a time, instant feedback, explanations and bookmarks. Practise all, unseen, wrong or bookmarked questions |
| ⏱️ **Mock tests** | Choose the question count and time limit. Countdown, question palette, mark for review, auto-submit |
| 🧮 **Negative marking** | Correct **+1**, incorrect **−0.5**, unanswered **0**, the same in every mode |
| 📊 **Review and history** | Filter results by incorrect, unanswered, bookmarked or marked. Per-bank stats and session history |
| 🌗 **Gray light and dark themes** | Built with [Panel UI](https://panelui.dev). Follows the system theme or your choice. Keyboard shortcuts on web, and answer states that don't rely on colour alone |
| 🔒 **Local storage** | SQLite on Android, IndexedDB in the browser, behind one small storage interface |

## 🎨 Design

[View the Recall app design](https://chatgpt.com/s/m_6b2512ad9c6481918e01ffb642581486)

## 🚀 Getting started

**Requirements:** Node.js LTS and npm. Android Studio is **not** required.

```bash
git clone https://github.com/AmanSagar0607/Recall.git
cd Recall
npm install          # also copies pdf.js into public/pdfjs
npx expo start --web # open the printed URL in Chrome
```

| Command | What it does |
|---|---|
| `npx expo start` | Dev server (web, Expo Go, dev builds) |
| `npx expo start --web` | Run in the browser |
| `npx tsc --noEmit` | Type-check |
| `npx expo lint` | Lint |
| `npx expo-doctor` | Check dependencies and config |

**Web keyboard shortcuts in sessions:** `1–9` / `A–H` answer · `←` `→` move · `S` bookmark · `M` mark for review

## 📱 Android APK

APKs are built in the cloud with [EAS Build](https://docs.expo.dev/build/introduction/). No local Android SDK is needed.

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview     # installable APK
npx eas-cli@latest build -p android --profile production  # AAB for Google Play
```

Open the build link on your phone and install the APK. Android may ask you to allow installs from your browser.

- **Package:** `com.amansagar.recall`
- **Permissions:** none beyond the defaults. Files are opened through the system file picker.

## 🧠 How import works

```
document ──► text / rows ──► questions + options ──► answers ──► preview ──► question bank
              (on device)      numbering, A–H, (a)    inline ✓    you fix the
                                                      key ✓       flagged ones
                                                      conflict ⚠
```

1. **Extract** text on the device (pdf.js, mammoth, JSZip, SheetJS, Papa Parse).
2. **Detect** numbered questions, options (`A)`, `(b)`, `c.`) and explanations.
3. **Resolve** answers from inline `Answer:` lines, starred options, or an answer-key section (`1. B 2. C`, `1-A`) matched by question number. Numbering that restarts per section is handled too.
4. **Flag** anything uncertain. A question without a verified answer is saved, but it is left out of practice and tests until you choose one.

Spreadsheets work with columns like `No, Question, Option A … Option D, Answer, Explanation`. A sheet with only `No` and `Answer` columns is used as an answer key.

## 🗂️ Project structure

```
src/
├─ app/                 # Expo Router screens
│  ├─ (tabs)/           # Home, Library, History, Settings
│  ├─ import.tsx        # Import and preview
│  ├─ bank/[id].tsx     # Bank details, practice and test setup
│  ├─ practice/[id].tsx # Practice mode
│  ├─ test/[id].tsx     # Timed mock test
│  └─ results/[id].tsx  # Score and review
├─ components/          # Shared UI (Panel UI based)
└─ lib/
   ├─ parse/            # Document readers and the MCQ parser
   ├─ db.ts             # IndexedDB (web)
   ├─ db.native.ts      # SQLite (Android)
   ├─ scoring.ts        # +1 / −0.5 / 0 marking
   └─ store.tsx         # App state and persistence
```

## ⚠️ Known limitations

- Scanned (image-only) PDFs are detected and rejected. There is no OCR.
- PDF import currently works in the web build only. On Android, use DOCX, ODT, XLSX, CSV or TXT for now.

## 🗺️ Roadmap

- [x] Expo + React Native + TypeScript setup
- [x] Navigation, dashboard and library
- [x] Document import and MCQ extraction
- [x] Answer-key matching and conflict flags
- [x] Practice mode and timed mock tests
- [x] Scoring, results and review
- [x] Local persistence (SQLite / IndexedDB)
- [x] History and per-bank progress
- [x] Light and dark themes
- [x] Android APK builds with EAS
- [ ] Focus timer for study sessions
- [ ] Opening animation and app logo
- [ ] PDF import on Android
- [ ] Offline OCR for scanned PDFs
- [ ] First stable release

## 🤝 Contributing

Contributions, bug reports and ideas are welcome.

1. Fork the repo and create a branch: `git checkout -b feat/your-idea`
2. Make your change, then run `npx tsc --noEmit` and `npx expo lint`
3. Open a pull request with a clear description and screenshots for UI changes

Please keep changes in line with Recall's principles: **offline-first, private by default, no tracking.**

## 📄 License

[MIT](LICENSE) © 2026 [Aman Sagar](https://amansagar.in)

<div align="center">

**Recall: Practice. Remember. Improve.**<br>
If Recall helps you study, consider giving it a ⭐

</div>
