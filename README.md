# Aurora Health

An AI-powered, gamified mobile health and wellness tracking application built with React Native, Expo, and Firebase. Designed to help users monitor hydration, nutrition, sleep cycles, and daily habits with real-time cloud synchronization and interactive analytics.

---

## Features

- **Holistic Wellness Tracking:** Log and monitor daily hydration, nutrition/meals, sleep schedules, and personal habits.
- **AI Health Companion & Insights:** Personalized health insights, multimodal image/document analysis, and voice-to-text logging powered by the Groq API (`openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, and `whisper-large-v3-turbo`), with local caching via AsyncStorage.
- **Real-Time Cloud Sync & Auth:** Serverless backend using Firebase Authentication and Cloud Firestore with offline persistence.
- **Gamification & Streak Engine:** Custom React Context-based streak tracking with midnight reset handling, milestone achievement badges, and smart client-side notifications.
- **Interactive Analytics:** Dark-mode UI featuring custom charts and consistency visualizations powered by `react-native-gifted-charts`.

---

## Tech Stack

- **Mobile Framework:** React Native (`0.81.5`), Expo (`~54.0.0`), Expo Router (`~6.0.24`), TypeScript
- **Styling:** NativeWind (`^4.2.5`), Tailwind CSS, Expo Linear Gradient
- **State & Local Persistence:** React Context API, AsyncStorage
- **Backend & Database:** Firebase (`^9.23.0` — Firestore & Authentication)
- **AI Integration:** Groq API (`openai/gpt-oss-120b` for text/JSON, `qwen/qwen3.8-27b` for vision, `whisper-large-v3-turbo` for voice)
- **Data Visualization:** `react-native-gifted-charts`, `react-native-svg`
- **Build & CI/CD:** Expo Application Services (EAS)

---

## Getting Started

### Prerequisites
- Node.js (LTS recommended)
- Expo CLI / Expo Go app (or Android Emulator / iOS Simulator)

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Swaroop-2000/Aurora-Health.git
   cd Aurora-Health
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Create a `.env` file in the root directory and add your Firebase and Groq API credentials. *(Note: `.env` is gitignored and not included in this repository.)*

4. **Start the development server:**
   ```bash
   npx expo start
   ```
