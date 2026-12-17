# IELTS & English Placement Test — Telegram Mini App (TMA)

A portfolio-grade Telegram Mini App for English & IELTS placement testing (30 progressive questions across A1–C1, weighted scoring, anti-cheat protection, and lead generation with course booking), localized in Uzbek with English test content.

## Project Structure

```text
ielts-placement-tma/
├── frontend/                  # React + Vite + Tailwind CSS + @twa-dev/sdk
│   ├── src/
│   │   ├── components/
│   │   │   ├── WelcomeScreen.jsx
│   │   │   ├── QuizScreen.jsx
│   │   │   ├── ResultScreen.jsx
│   │   │   ├── AdminPanel.jsx
│   │   │   └── StudentReviewModal.jsx
│   │   ├── data/
│   │   │   ├── questions.js       # 96 unique questions (32 per tier)
│   │   │   └── defaultCourses.js  # Sample A1–C1 course groups
│   │   ├── services/
│   │   │   ├── storage.js         # Isolated localStorage CRUD (Supabase-ready)
│   │   │   └── telegram.js        # Telegram WebApp SDK & haptic helpers
│   │   ├── utils/
│   │   │   ├── quizBuilder.js     # Progressive selection & option shuffling
│   │   │   └── scoring.js         # Weighted scoring, CEFR/IELTS mapping, phone validation
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── .env.example
│   ├── package.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── vite.config.js
│   └── vercel.json
└── bot/                       # Node.js ESM + grammY + dotenv
    ├── index.js
    ├── package.json
    └── .env.example
```

## Setup & Deployment

### 1. Frontend (Vercel)
1. Copy `frontend/.env.example` to `frontend/.env` and set `VITE_ADMIN_ID` to your numeric Telegram ID.
2. In `frontend/`, install dependencies and build or deploy directly to Vercel (Root Directory: `frontend`):
   ```bash
   cd frontend
   npm install
   npm run build
   ```

### 2. Telegram Bot (Node.js)
1. Copy `bot/.env.example` to `bot/.env` and fill in `BOT_TOKEN` and your deployed `WEBAPP_URL`.
2. Install dependencies and start the bot:
   ```bash
   cd bot
   npm install
   npm start
   ```
