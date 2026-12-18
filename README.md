# Recall

**Practice. Remember. Improve.**

Recall is an open-source, offline-first MCQ practice application built with React Native and Expo.
Created by [Aman Sagar](https://amansagar.in).

Import your own study materials, turn them into practice questions, take mock tests, and track your performance — without depending on cloud services or sharing your study data.

> Your questions. Your progress. Your device.

## 🎨 Design & App Preview

Explore the app design and visual direction:

[View Recall App Design](https://chatgpt.com/s/m_6b2512ad9c6481918e01ffb642581486)

## ✨ Vision

Recall aims to make personal exam preparation simple, private, and accessible.

Unlike online quiz platforms, Recall is designed around local-first learning. Your documents, question banks, practice sessions, and results stay on your device.

## 🚀 Features

### 📚 Document Import

Import study materials and build your personal question bank.

Supported document formats:

- PDF (text-based; web build for now)
- DOCX
- ODT
- XLSX
- CSV
- TXT, or pasted text

The importer finds numbered questions, options, inline answers (`Answer: B`, starred options), explanations and separate answer keys (`1. B 2. C`, even on later pages). Answers are matched by question number. **It never guesses:** missing answers, conflicts between an inline answer and the key, and ambiguous answers are flagged in an editable preview. Questions without a verified answer are left out of practice and tests until you fix them.

### 📝 Practice Modes

**Practice Mode**
- Answer questions one at a time.
- Get immediate feedback.
- See the correct answer and explanation when available.
- Navigate between questions.

**Test Mode**
- Simulate an exam with a question count and a countdown timer.
- Question palette and mark-for-review; auto-submit when time runs out.
- Answer questions without immediate feedback.
- Review answers after submission.
- View your final score and performance.

### 📊 Scoring System

Recall uses a simple marking scheme:

| Answer | Marks |
|---|---:|
| Correct | +1 |
| Incorrect | -0.5 |
| Unattempted | 0 |

Results include:
- Total marks
- Correct answers
- Incorrect answers
- Unattempted questions
- Accuracy percentage

### 📈 Progress Tracking

- Practice history, filterable by question bank
- Previous test results, with review filters (incorrect, unanswered, bookmarked, marked)
- Performance summaries
- Question review
- Track improvement over time

### 🔒 Privacy First

- Offline-first architecture.
- Local data storage.
- No mandatory accounts.
- No cloud synchronization.
- No third-party analytics.
- No external AI APIs required.
- Your study materials are not uploaded to a server.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React Native | Cross-platform application |
| Expo | Development and Android builds |
| TypeScript | Type safety |
| Expo Router | Navigation |
| Panel UI (`panelui-native`) | UI components, gray light/dark theme |
| SQLite (`expo-sqlite`) | Local storage on Android |
| IndexedDB | Local storage in the browser |
| Expo Document Picker | Document selection |
| pdf.js, mammoth, JSZip, SheetJS, Papa Parse | On-device document parsing |

## 💻 Development

### Requirements

- Node.js (LTS)
- npm
- VS Code
- Chrome or another modern browser

Android Studio is not required for normal development.

### Installation

```bash
git clone https://github.com/AmanSagar0607/Recall.git

cd Recall

npm install
```

### Run in the browser

```bash
npx expo start --web
```

Open the local URL displayed in your terminal.

### Run the development server

```bash
npx expo start
```

## 📱 Android Builds

Android builds use Expo Application Services (EAS) cloud builds; Android Studio is not required. Package: `com.amansagar.recall`. The app requests no extra Android permissions.

```bash
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build -p android --profile preview     # installable APK
npx eas-cli@latest build -p android --profile production  # AAB for Google Play
```

### Known limitations

- Scanned (image-only) PDFs are detected and rejected; there is no OCR.
- PDF import currently works in the web build only. On Android, use DOCX, ODT, XLSX, CSV or TXT for now.

## 🗺️ Roadmap

- [x] Initialize Expo + React Native + TypeScript project
- [x] Build application navigation and dashboard
- [x] Implement document import
- [x] Extract questions from supported formats
- [x] Create and manage question banks
- [x] Implement Practice Mode
- [x] Implement Test Mode
- [x] Add scoring and result summaries
- [x] Implement local data persistence
- [x] Add practice history and progress tracking
- [x] Add dark and light themes
- [ ] Test offline functionality
- [x] Prepare Android APK builds
- [ ] Publish first stable release

## 🔐 Data & Privacy

Privacy is a core design principle.

Recall is intended to work without an account or backend. Imported documents, question banks, and practice results should remain on the user's device.

The application should not transmit personal study data to external services.

## 🤝 Contributing

Contributions, bug reports, feature suggestions, and improvements are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Submit a pull request with a clear description.

Please keep contributions aligned with Recall's privacy-first and offline-first principles.

## 📄 License

This project is licensed under the MIT License.

## ⭐ Support

If you find Recall useful, consider giving the repository a star.

**Recall — Practice. Remember. Improve.**
