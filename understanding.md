 Social Media Management SaaS - Complete Setup Log

## 1. Project Initialization

### Backend

* Created Express.js backend
* Installed required packages
* Configured environment variables (.env)
* Created routes
* Created controllers
* Created services folder
* Added middleware
* Added worker system

### Frontend

* React + Vite
* TypeScript
* React Router
* Dashboard layout
* Sidebar
* Authentication pages

---

# 2. Supabase

## Created

* New Supabase Project
* Generated Project URL
* Generated anon key
* Generated service role key

## Enabled

* Email Authentication
* Email confirmation
* Password Reset

## Database

Created tables for

* users
* social_accounts
* scheduled_posts
* analytics
* ai_history
* media_uploads

## Storage

Created bucket(s) for

* uploaded images
* uploaded videos

## Added to backend

```
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

Configured

```
supabaseClient.ts
```

Used for

* Authentication
* Database
* Storage

---

# 3. Redis (Upstash)

Created

Upstash Redis Database

Copied

* REST URL
* REST Token

Added

```
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

Backend

Configured

```
publishWorker.js
```

Purpose

* Queue scheduled posts
* Process jobs
* Background publishing

---

# 4. Meta Developer Platform

Created

Meta Developer Account

Created

Developer App

App Name

```
Social media management
```

Business Portfolio

Created

```
MH Innovations
```

Linked App

to

Business Portfolio

---

# 5. Meta Use Cases

Added

Instagram API

Configured

Instagram API with Facebook Login

Added

Facebook Login for Business

---

# 6. Facebook Login Configuration

Created

Login Configuration

Configuration ID

```
1369898031185309
```

Backend

```
META_CONFIG_ID=
```

---

# 7. Meta Permissions

Initially only had

```
business_management
pages_show_list
```

Later added

```
instagram_basic
instagram_content_publish
instagram_manage_insights
pages_read_engagement
pages_manage_posts
```

Discovered

The Login Configuration permissions are separate from the App permissions.

Spent hours debugging because the configuration only contained

```
business_management
pages_show_list
```

Eventually edited the correct Login Configuration.

---

# 8. Facebook Page

Created / Used

```
Dhikryarabbi
```

Connected Page

to

Business Portfolio

---

# 9. Instagram

Converted account into

Professional Business Account

Connected

Instagram

↓

Facebook Page

↓

Business Portfolio

Verified

Instagram appeared under

Business Assets

Connected Assets

---

# 10. OAuth Debugging

Discovered

```
config_id
```

overrides

```
scope
```

Verified

Backend used

```
1369898031185309
```

Added diagnostics

```
/me/permissions
```

Found

```
instagram_basic = false
```

Eventually discovered

Wrong Login Configuration permissions.

Fixed configuration.

Re-authorized application.

Instagram finally connected successfully.

---

# 11. Meta Tokens

Backend Flow

```
Authorization Code

↓

Short-lived Token

↓

Long-lived Token

↓

Facebook Pages

↓

Instagram Business Account

↓

Saved into Supabase
```

---

# 12. Google Gemini

Created

Google AI Studio API Key

Added

```
GEMINI_API_KEY=
```

Backend

```
aiService.js
```

Initially used

```
gemini-2.5-flash
```

Google removed model.

Received

404

Updated model

```
gemini-flash-latest
```

Gemini started working.

AI features

* Caption Generation
* Hashtags
* Image Analysis
* Video Analysis

---

# 13. FFmpeg

Installed

FFmpeg

Backend uses

```
fluent-ffmpeg
```

Purpose

Extract frames from videos

↓

Send frames to Gemini

↓

Generate captions

---

# 14. Scheduler

Created

Redis Queue

Worker

```
publishWorker.js
```

Flow

User schedules post

↓

Saved into Supabase

↓

Redis Queue

↓

Worker

↓

Meta API

↓

Published automatically

---

# 15. Environment Variables

Backend

```
SUPABASE_URL

SUPABASE_SERVICE_ROLE_KEY

SUPABASE_ANON_KEY

UPSTASH_REDIS_REST_URL

UPSTASH_REDIS_REST_TOKEN

META_APP_ID

META_APP_SECRET

META_CONFIG_ID

META_REDIRECT_URI

GEMINI_API_KEY
```

---

# 16. Current Features Working

✅ User Authentication

✅ Dashboard

✅ Facebook Login

✅ Instagram Login

✅ Meta OAuth

✅ Long-lived Tokens

✅ Supabase

✅ Redis

✅ Scheduled Posts

✅ Automatic Publishing

✅ Gemini AI

✅ Image Analysis

✅ Video Analysis

---

# 17. Current Work

UI redesign

Planned

* New color palette
* Dark mode
* Light mode
* Modern animations
* Scroll reveal effects
* About page
* Contact page
* Better dashboard
* Responsive redesign

---

