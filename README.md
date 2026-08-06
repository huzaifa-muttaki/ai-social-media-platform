# SocialAI — AI Social Media Management Platform

Plan, create, schedule, and analyze social media content across Facebook and
Instagram from one workspace — with AI assistance for captions, hashtags, and
performance insights.

---

## Overview

SocialAI is a full-stack web app that connects a user's Meta (Facebook Page /
Instagram Business) accounts and lets them compose posts once and publish them
to multiple platforms — immediately or on a schedule. Google Gemini powers the
AI features (caption/hashtag generation from images and video, rewriting,
platform adaptation, and dashboard insights). Scheduled publishing runs through
a Redis-backed job queue.

The interface is a monochrome, theme-aware (light / OLED-dark) design where
color is reserved for meaning — platform brand icons and a gold accent that
marks AI features.

## Features

- **Multi-platform publishing** — compose once, fan out to Facebook & Instagram
- **Scheduling** — queue posts for future publishing (BullMQ + Redis) or publish now
- **AI content tools (Gemini)** — captions & hashtags from images/video, rewrite,
  tone/platform adaptation, virality analysis, and content optimization
- **AI dashboard insights** — performance summaries generated from account analytics
- **Analytics** — followers, impressions, reach, likes, and comments per account,
  synced from the Meta Graph API on a schedule
- **Account management** — connect / disconnect Meta accounts via OAuth
- **Media handling** — image & video uploads with Supabase Storage
- **Auth** — email/password and Google sign-in via Supabase Auth

## Screenshots

> _Add screenshots or a short demo GIF here (dashboard in light & dark, compose
> screen, analytics)._

| Dashboard | Compose | Analytics |
| --- | --- | --- |
| _screenshot_ | _screenshot_ | _screenshot_ |

## Tech Stack

**Frontend**
- React 19 + TypeScript + Vite
- React Router 7
- Recharts (charts), TipTap (editor), lucide-react (icons)
- Supabase JS client

**Backend**
- Node.js + Express 5 (ES modules)
- Supabase (Postgres, Auth, Storage)
- BullMQ + ioredis on Upstash Redis (job queue)
- Google Gemini (`@google/generative-ai`)
- Meta Graph API (OAuth, publishing, insights)
- fluent-ffmpeg (video frame extraction), multer (uploads), node-cron (analytics sync)

## Architecture

```
frontend (React/Vite)  ──HTTP──▶  backend (Express)  ──▶  Supabase (DB/Auth/Storage)
        │                              │                    Meta Graph API
        └── Supabase Auth (browser)    ├──▶ Gemini (AI)
                                       └──▶ Upstash Redis ──▶ BullMQ worker ──▶ publish
```

- **Fan-out model:** a `posts` row is platform-agnostic content; each
  `post_targets` row is one delivery to one connected account with its own
  status — this is what lets a single post publish to multiple platforms.
- **Two publish paths:** *publish-now* calls the publish service synchronously;
  *scheduled* enqueues a delayed BullMQ job that the worker processes later.
  Both share the same publishing service.
- **Analytics:** a cron job periodically pulls metrics from the Meta Graph API
  and caches them in Postgres; the dashboard reads the cache.

See `database/schema_clean.sql` for the full data model.

## Getting Started

### Prerequisites

- Node.js 18+
- A **Supabase** project (Postgres + Auth + Storage)
- An **Upstash Redis** instance
- A **Meta** app configured for Facebook Login for Business
- A **Google Gemini** API key

### 1. Clone & install

```bash
git clone <your-repo-url>
cd ai-social-media-manager-main

# backend
cd backend && npm install

# frontend
cd ../frontend && npm install
```

### 2. Configure environment variables

Copy the example files and fill in your own values:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### 3. Set up the database & storage

- Run `database/schema_clean.sql` in the Supabase SQL editor.
- Create a **public** Storage bucket named `post-media` (Meta fetches media by URL).

### 4. Run

```bash
# backend API (starts the analytics cron + publish worker in-process)
cd backend && npm run dev

# optional: run the publish worker as a separate process
npm run worker

# frontend
cd frontend && npm run dev
```

The frontend runs on `http://localhost:5173` and the API on
`http://localhost:5000` by default.

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description |
| --- | --- |
| `PORT` | API port (default 5000) |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_KEY` | Supabase **service role** key (server-only) |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis URL |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis token |
| `GEMINI_API_KEY` | Google Gemini API key |
| `META_APP_ID` | Meta app ID |
| `META_APP_SECRET` | Meta app secret |
| `META_REDIRECT_URI` | OAuth callback URL (`.../api/auth/meta/callback`) |
| `META_CONFIG_ID` | Meta Login-for-Business configuration ID |

### Frontend (`frontend/.env`)

| Variable | Description |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase publishable (anon) key |
| `VITE_API_URL` | Backend API base URL |

## Future Roadmap

- Additional platforms (LinkedIn, X, YouTube, TikTok, Threads)
- Real engagement inbox (comments & messages)
- Carousel / multi-image publishing
- Team collaboration & roles
- Configurable frontend redirect URLs for production deployments

## License

ISC
