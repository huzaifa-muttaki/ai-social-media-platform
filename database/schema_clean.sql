-- ============================================================================
-- AI Social Media Manager — clean schema for a FRESH Supabase project
-- ============================================================================
-- Source of truth: the backend code under backend/src.
-- Every column below is read or written by application code. Historical
-- migrations from schema.sql (the `users` table, trailing ALTERs) are omitted.
--
-- Run this top-to-bottom in the Supabase SQL Editor. Objects are ordered so
-- that no table references one that does not exist yet.
--
-- NOT handled by SQL — do this in the Dashboard afterwards:
--   Storage -> create bucket `post-media` and mark it PUBLIC.
--   Meta fetches media by URL, so a private bucket breaks publishing.
-- ============================================================================


-- ─── Shared trigger function ────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


-- ============================================================================
-- profiles — mirror of auth.users; the root of every ownership chain.
-- Must be created first: social_accounts, posts and ai_* all reference it.
-- ============================================================================

CREATE TABLE public.profiles (
  id             uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email          text,
  full_name      text,
  avatar_url     text,
  email_verified boolean DEFAULT false,
  created_at     timestamptz DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- Tightened vs schema.sql, which used WITH CHECK (true) and let any
-- authenticated user insert a row for any other user. The signup trigger
-- below is SECURITY DEFINER, so it still bypasses this policy.
CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);


-- Auto-create a profile row when a user signs up.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, email_verified, created_at)
  VALUES (new.id, new.email, new.email_confirmed_at IS NOT NULL, now())
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- Mirror email confirmation back onto the profile.
CREATE OR REPLACE FUNCTION public.sync_email_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.profiles
  SET email_verified = true
  WHERE id = new.id;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_email_verified ON auth.users;
CREATE TRIGGER on_email_verified
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  WHEN (new.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.sync_email_verification();


-- ============================================================================
-- social_accounts — connected Facebook Pages / Instagram Business accounts.
-- page_access_token is folded in here (schema.sql added it via a later ALTER);
-- publishService and analyticsService both require it.
-- ============================================================================

CREATE TABLE public.social_accounts (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform          text NOT NULL CHECK (platform IN ('facebook','instagram')),
  account_id        text,
  username          text,
  profile_picture   text,
  access_token      text,
  page_access_token text,
  token_expiry      timestamptz,
  created_at        timestamptz DEFAULT now(),

  -- Required by metaAuthController's upsert(..., { onConflict: 'account_id' }).
  -- Must be on account_id ALONE — a composite UNIQUE(user_id, account_id)
  -- would not satisfy that ON CONFLICT target.
  -- Consequence: a given Page/IG account can belong to only one profile.
  CONSTRAINT social_accounts_account_id_key UNIQUE (account_id)
);

ALTER TABLE public.social_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own social accounts"
  ON public.social_accounts FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own social accounts"
  ON public.social_accounts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own social accounts"
  ON public.social_accounts FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own social accounts"
  ON public.social_accounts FOR DELETE
  USING (auth.uid() = user_id);


-- ============================================================================
-- account_insights — cached Meta metrics, one row per social account.
-- Columns match what analyticsService writes and analyticsController selects.
-- ============================================================================

CREATE TABLE public.account_insights (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  social_account_id uuid REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  followers         integer,
  likes             integer,
  comments          integer,
  impressions       integer,
  reach             integer,
  profile_views     integer,   -- Instagram only
  posts_count       integer,   -- Instagram media_count
  engagement_rate   numeric,   -- read by the Analytics page; not yet written
  fetched_at        timestamptz DEFAULT now(),

  -- Required by analyticsService's
  -- upsert(..., { onConflict: 'social_account_id' }). Without this the
  -- 6-hourly sync fails and duplicate rows accumulate.
  CONSTRAINT account_insights_social_account_id_key UNIQUE (social_account_id)
);

ALTER TABLE public.account_insights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view insights for their own accounts"
  ON public.account_insights FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.social_accounts sa
      WHERE sa.id = social_account_id
        AND sa.user_id = auth.uid()
    )
  );


-- ============================================================================
-- posts — platform-agnostic content. Media lives in the `media` table;
-- schema.sql's unused posts.media_url column is intentionally dropped.
-- ============================================================================

CREATE TABLE public.posts (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  content      text,
  status       text DEFAULT 'draft'
               CHECK (status IN ('draft','scheduled','published','failed')),
  scheduled_at timestamptz,
  created_at   timestamptz DEFAULT now(),
  updated_at   timestamptz DEFAULT now()
);

CREATE TRIGGER update_posts_updated_at
  BEFORE UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own posts"
  ON public.posts FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own posts"
  ON public.posts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own posts"
  ON public.posts FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own posts"
  ON public.posts FOR DELETE
  USING (auth.uid() = user_id);


-- ============================================================================
-- post_targets — one row per (post, account) delivery, each with its own
-- status so a partial publish is recorded per platform.
-- `platform` is included here; postController writes it and only falls back
-- to a platform-less insert when the column is missing.
-- ============================================================================

CREATE TABLE public.post_targets (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id           uuid REFERENCES public.posts(id) ON DELETE CASCADE,
  social_account_id uuid REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  platform          text,
  status            text DEFAULT 'pending'
                    CHECK (status IN ('pending','published','failed')),
  published_at      timestamptz,
  error_message     text,
  created_at        timestamptz DEFAULT now(),

  UNIQUE (post_id, social_account_id)
);

ALTER TABLE public.post_targets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own post targets"
  ON public.post_targets FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.id = post_id AND p.user_id = auth.uid()
    )
  );


-- ============================================================================
-- media — uploaded images/videos. `url` is the public Supabase Storage URL
-- that Meta fetches; `storage_path` is the bucket path for cleanup.
-- ============================================================================

CREATE TABLE public.media (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id      uuid REFERENCES public.posts(id) ON DELETE CASCADE,
  url          text NOT NULL,
  type         text DEFAULT 'image' CHECK (type IN ('image','video')),
  storage_path text,
  created_at   timestamptz DEFAULT now()
);

ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own media"
  ON public.media FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.id = post_id AND p.user_id = auth.uid()
    )
  );


-- ============================================================================
-- ai_insights — cached dashboard insight. aiController reads it back filtered
-- on insight_type and writes hashtags/insight_type/tokens_used, none of which
-- existed in schema.sql.
-- ============================================================================

CREATE TABLE public.ai_insights (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  suggestion   text,
  hashtags     text,
  insight_type text,
  tokens_used  integer,
  created_at   timestamptz DEFAULT now()
);

ALTER TABLE public.ai_insights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own ai insights"
  ON public.ai_insights FOR SELECT
  USING (auth.uid() = user_id);


-- ============================================================================
-- ai_usage — Gemini token accounting. Written by aiController.logUsage().
-- Absent from schema.sql entirely.
-- ============================================================================

CREATE TABLE public.ai_usage (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  tokens_used integer,
  feature     text,
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own ai usage"
  ON public.ai_usage FOR SELECT
  USING (auth.uid() = user_id);


-- ============================================================================
-- Indexes
-- ----------------------------------------------------------------------------
-- Primary keys and UNIQUE constraints already provide indexes, so
-- account_insights(social_account_id) and post_targets(post_id,
-- social_account_id) are deliberately not re-indexed here.
-- ============================================================================

-- Publish page and analytics both list a user's accounts on every load.
CREATE INDEX idx_social_accounts_user ON public.social_accounts(user_id);

-- Drafts/calendar queries filter by user, usually with status.
CREATE INDEX idx_posts_user           ON public.posts(user_id);
CREATE INDEX idx_posts_status_sched   ON public.posts(status, scheduled_at);

-- publishService fetches targets by post; cascade deletes scan by account.
CREATE INDEX idx_post_targets_post    ON public.post_targets(post_id);
CREATE INDEX idx_post_targets_account ON public.post_targets(social_account_id);

-- Every publish fetches a post's media.
CREATE INDEX idx_media_post           ON public.media(post_id);

-- Dashboard cache lookup: newest row per user for a given insight_type.
CREATE INDEX idx_ai_insights_user     ON public.ai_insights(user_id, insight_type, created_at DESC);
CREATE INDEX idx_ai_usage_user        ON public.ai_usage(user_id, created_at DESC);


-- ============================================================================
-- Backfill — only matters if auth.users already has rows (e.g. you enabled
-- auth before running this). Harmless on a truly empty project.
-- ============================================================================

INSERT INTO public.profiles (id, email, email_verified, created_at)
SELECT au.id, au.email, au.email_confirmed_at IS NOT NULL, au.created_at
FROM auth.users au
LEFT JOIN public.profiles p ON p.id = au.id
WHERE p.id IS NULL;
