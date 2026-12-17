# IELTS & English Placement Test — Telegram Mini App (TMA)

A portfolio-grade Telegram Mini App for English & IELTS placement testing (30 progressive questions across A1–C1, weighted scoring, anti-cheat protection, and lead generation with course booking), localized in Uzbek with English test content.

## Project Structure

```text
ielts-placement-tma/
├── frontend/                  # React + Vite + Tailwind CSS + @twa-dev/sdk + Supabase
│   ├── src/
│   │   ├── components/
│   │   │   ├── WelcomeScreen.jsx
│   │   │   ├── QuizScreen.jsx
│   │   │   ├── ResultScreen.jsx
│   │   │   ├── AdminPanel.jsx
│   │   │   └── StudentReviewModal.jsx
│   │   ├── data/
│   │   │   ├── questions.js       # 96 unique questions (32 per tier)
│   │   │   └── defaultCourses.js  # Sample A1–C1 course groups (auto-seeded)
│   │   ├── services/
│   │   │   ├── supabase.js        # Supabase client & isSupabaseConfigured guard
│   │   │   ├── storage.js         # Async Supabase CRUD + localStorage session/anti-repeat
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

## Supabase Database Setup

Run the following SQL in your Supabase SQL Editor to create the required tables:

```sql
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  level text not null,
  course_name text not null,
  teacher_name text not null,
  teacher_info text default '',
  days text not null,
  time text not null,
  seats integer not null default 0
);

create table if not exists public.results (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null,
  telegram_username text,
  telegram_id text,
  phone text,
  raw_score integer not null,
  weighted_score integer not null,
  cefr_level text not null,
  ielts_band text not null,
  selected_course_id uuid references public.courses(id) on delete set null,
  selected_course_info jsonb,
  category_scores jsonb not null default '{}'::jsonb,
  answers jsonb not null default '[]'::jsonb
);

create table if not exists public.custom_questions (
  id uuid primary key default gen_random_uuid(),
  tier integer not null,
  category text not null,
  passage text,
  question text not null,
  options jsonb not null,
  correct_index integer not null
);
```

> Note: Configure appropriate Row Level Security (RLS) policies in Supabase for your Mini App (or enable anon read/insert/update policies matching your security model). When `courses` is empty, the app automatically seeds it with sample A1–C1 groups on first load.

## Setup & Deployment

### 1. Frontend (Vercel)
1. Copy `frontend/.env.example` to `frontend/.env` and set:
   - `VITE_ADMIN_ID` (your numeric Telegram ID)
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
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
