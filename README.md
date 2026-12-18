# Recall

**Practice. Remember. Improve.**

Recall is an open-source, offline-first MCQ practice application built with React Native and Expo.

Import your own study materials, turn them into practice questions, take mock tests, and track your performance — without depending on cloud services or sharing your study data.

> Your questions. Your progress. Your device.

## 🎨 Design & App Preview

Explore the app design and visual direction:

[View Recall App Design](https://chatgpt.com/s/m_6b2512ad9c6481918e01ffb642581486)

## ✨ Vision

Recall aims to make personal exam preparation simple, private, and accessible.

Unlike online quiz platforms, Recall is designed around local-first learning. Your documents, question banks, practice sessions, and results stay on your device.

## 🚀 Planned Features

### 📚 Document Import

Import study materials and build your personal question bank.

Supported document formats:

- PDF
- DOCX
- ODT
- XLSX
- CSV
- TXT

### 📝 Practice Modes

**Practice Mode**
- Answer questions one at a time.
- Get immediate feedback.
- See the correct answer and explanation when available.
- Navigate between questions.

**Test Mode**
- Simulate an exam.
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

- Practice history
- Previous test results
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
| SQLite | Local structured storage |
| Expo Document Picker | Document selection |

Browser-compatible alternatives will be used where native functionality is unavailable.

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

Recall is designed to support Android builds through Expo Application Services (EAS).

Android APK generation can be performed using cloud builds without requiring a local Android Studio installation.

## 🗺️ Roadmap

- [ ] Initialize Expo + React Native + TypeScript project
- [ ] Build application navigation and dashboard
- [ ] Implement document import
- [ ] Extract questions from supported formats
- [ ] Create and manage question banks
- [ ] Implement Practice Mode
- [ ] Implement Test Mode
- [ ] Add scoring and result summaries
- [ ] Implement local data persistence
- [ ] Add practice history and progress tracking
- [ ] Add dark and light themes
- [ ] Test offline functionality
- [ ] Prepare Android APK builds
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
