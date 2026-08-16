import {
  generateCaptionFromImage,
  generateCaptionFromVideo,
  rewriteCaption as svcRewrite,
  adaptForPlatform as svcAdapt,
  analyzePost as svcAnalyze,
  optimizeContent as svcOptimize,
  generateDashboardInsight as svcDashboardInsight,
} from '../services/aiService.js';
import supabaseAdmin from '../config/supabaseAdmin.js';
import { redisConnection } from '../queue/postQueue.js';

/* ── Helpers ── */

/**
 * Logs token usage to ai_usage table.
 */
async function logUsage(userId, tokensUsed, feature) {
  if (!userId || !tokensUsed) return;
  const { error } = await supabaseAdmin.from('ai_usage').insert({
    user_id: userId,
    tokens_used: tokensUsed,
    feature,
  });
  if (error) {
    console.error('[aiController] Failed to log ai_usage:', error.message);
  }
}

/**
 * Resolves the authenticated user id from the Bearer token, the same way
 * getDashboardInsight does. Used only for ai_usage attribution on the
 * Publish-page AI endpoints below — a missing/invalid token simply means no
 * usage record is written (logUsage already no-ops on a falsy userId),
 * matching these endpoints' existing behavior of not gating generation on
 * auth. Deliberately duplicated rather than shared with getDashboardInsight
 * so that function's code path is not touched.
 */
async function getAuthenticatedUserId(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (!error && data?.user) return data.user.id;
  }
  return null;
}

/* ── Dashboard-insight cache/generation lock ──
 * Prevents concurrent requests (React StrictMode double-invoke, rapid
 * remounts, multiple tabs) from each calling Gemini when the 6h cache is
 * stale. Reuses the Redis connection already provisioned for BullMQ
 * (backend/src/queue/postQueue.js) — no new infrastructure. */

const DASHBOARD_LOCK_TTL_MS = 20000;      // safety TTL — well above a Gemini round trip
const DASHBOARD_LOCK_POLL_INTERVAL_MS = 400;
const DASHBOARD_LOCK_POLL_TIMEOUT_MS = 8000;

// Only delete the lock if it still holds the token we set — avoids a request
// deleting a lock that a *different* request acquired after ours expired.
const RELEASE_LOCK_SCRIPT = `
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
else
  return 0
end
`;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Formats a raw ai_insights row into the API response shape.
 * Shared by the fresh-cache fast path and the "waited for another
 * request's generation" path so both return identical shapes.
 */
function formatCachedInsight(row) {
  const suggestion = row.suggestion || '';
  const periodIdx = suggestion.indexOf('. ');
  const insightText = periodIdx !== -1 ? suggestion.slice(0, periodIdx + 1) : suggestion;
  const recommendationText = periodIdx !== -1 ? suggestion.slice(periodIdx + 2) : '';

  const hashtagsStr = row.hashtags || '';
  const hashtagsArr = hashtagsStr.split(' ').filter((h) => h.startsWith('#'));

  return {
    insight: insightText,
    recommendation: recommendationText,
    hashtags: hashtagsArr,
    best_platform: null,
    cached: true,
  };
}

async function getLatestInsightRow(userId) {
  const { data } = await supabaseAdmin
    .from('ai_insights')
    .select('*')
    .eq('user_id', userId)
    .eq('insight_type', 'performance')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();
  return data || null;
}

/**
 * Tries to become the single request allowed to call Gemini for this user.
 * Returns { status: 'acquired' | 'busy' | 'unavailable', lockKey?, token? }.
 * 'unavailable' means Redis itself errored — callers should fail open
 * (generate anyway) rather than break the dashboard over a lock outage.
 */
async function tryAcquireDashboardLock(userId) {
  const lockKey = `lock:dashboard-insight:${userId}`;
  const token = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try {
    const result = await redisConnection.set(lockKey, token, 'PX', DASHBOARD_LOCK_TTL_MS, 'NX');
    if (result === 'OK') return { status: 'acquired', lockKey, token };
    return { status: 'busy' };
  } catch (err) {
    console.error('[aiController] Dashboard-insight lock unavailable, proceeding without it:', err.message);
    return { status: 'unavailable' };
  }
}

async function releaseDashboardLock(lock) {
  if (!lock || lock.status !== 'acquired') return;
  try {
    await redisConnection.eval(RELEASE_LOCK_SCRIPT, 1, lock.lockKey, lock.token);
  } catch (err) {
    console.error('[aiController] Dashboard-insight lock release failed (will self-expire):', err.message);
  }
}

/**
 * Called when another request is already generating. Polls briefly for its
 * result instead of ever calling Gemini itself. Returns a formatted
 * response, or null if the winner didn't finish within the poll window.
 */
async function waitForFreshInsight(userId, since) {
  const deadline = Date.now() + DASHBOARD_LOCK_POLL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await sleep(DASHBOARD_LOCK_POLL_INTERVAL_MS);
    const row = await getLatestInsightRow(userId);
    if (row && new Date(row.created_at) > since) {
      return formatCachedInsight(row);
    }
  }
  return null;
}

/* ── Handlers ── */

export const listModels = async (req, res) => {
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`
    );
    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error('[aiController] listModels error:', error);
    res.status(500).json({ error: error.message || 'Failed to list models' });
  }
};

export const generateCaption = async (req, res) => {
  try {
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'No media file provided. Please upload an image or video.' });
    }

    const { buffer, mimetype, originalname } = file;
    let result;

    if (mimetype.startsWith('image/')) {
      result = await generateCaptionFromImage(buffer, mimetype);
    } else if (mimetype.startsWith('video/')) {
      result = await generateCaptionFromVideo(buffer, originalname);
    } else {
      return res.status(400).json({ error: 'Unsupported file type. Please upload an image or video.' });
    }

    // Log usage
    const userId = await getAuthenticatedUserId(req);
    await logUsage(userId, result.tokensUsed, 'caption');

    return res.status(200).json({
      caption: result.caption,
      hashtags: result.hashtags,
    });
  } catch (error) {
    console.error('[aiController] generateCaption error:', error);
    return res.status(500).json({
      error: error.message || 'Failed to generate caption. Please try again.',
    });
  }
};

export const rewriteCaptionHandler = async (req, res) => {
  try {
    const { caption, tone, variant } = req.body;
    if (!caption) return res.status(400).json({ error: 'caption is required' });
    const result = await svcRewrite(caption, tone || 'balanced', variant || null);

    const userId = await getAuthenticatedUserId(req);
    await logUsage(userId, result.tokensUsed, 'rewrite');

    return res.status(200).json({ caption: result.caption });
  } catch (error) {
    console.error('[aiController] rewriteCaption error:', error);
    return res.status(500).json({ error: error.message || 'Failed to rewrite caption' });
  }
};

export const adaptForPlatformHandler = async (req, res) => {
  try {
    const { caption, platform } = req.body;
    if (!caption) return res.status(400).json({ error: 'caption is required' });
    if (!platform) return res.status(400).json({ error: 'platform is required' });
    const result = await svcAdapt(caption, platform);

    const userId = await getAuthenticatedUserId(req);
    await logUsage(userId, result.tokensUsed, 'adapt');

    return res.status(200).json({ caption: result.caption });
  } catch (error) {
    console.error('[aiController] adaptForPlatform error:', error);
    return res.status(500).json({ error: error.message || 'Failed to adapt caption' });
  }
};

export const analyzePostHandler = async (req, res) => {
  try {
    const { caption, hashtags } = req.body;
    if (!caption) return res.status(400).json({ error: 'caption is required' });
    const result = await svcAnalyze(caption, hashtags || '');

    const userId = await getAuthenticatedUserId(req);
    await logUsage(userId, result.tokensUsed, 'analyze');

    // Strip tokensUsed from response
    const { tokensUsed: _t, ...responseData } = result;
    return res.status(200).json(responseData);
  } catch (error) {
    console.error('[aiController] analyzePost error:', error);
    return res.status(500).json({ error: error.message || 'Failed to analyze post' });
  }
};

export const optimizeContentHandler = async (req, res) => {
  try {
    const { caption, hashtags, context, platform } = req.body;
    if (!caption) return res.status(400).json({ error: 'caption is required' });
    const result = await svcOptimize(caption, hashtags || '', context || '', platform || 'all');

    const userId = await getAuthenticatedUserId(req);
    await logUsage(userId, result.tokensUsed, 'optimize');

    // Strip tokensUsed from response
    const { tokensUsed: _t, ...responseData } = result;
    return res.status(200).json(responseData);
  } catch (error) {
    console.error('[aiController] optimizeContent error:', error);
    return res.status(500).json({ error: error.message || 'Failed to optimize content' });
  }
};

export const getDashboardInsight = async (req, res) => {
  try {
    // Extract user_id from auth header (Bearer token → verify via supabase) or body
    const authHeader = req.headers.authorization;
    let userId = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      const { data, error } = await supabaseAdmin.auth.getUser(token);
      if (!error && data?.user) {
        userId = data.user.id;
      }
    }

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const force = req.query.force === 'true';

    // Check cache — look for a recent 'performance' insight (< 6 hours old).
    // Read-only, so no lock needed — this is the common case and never
    // touches Gemini.
    if (!force) {
      const cachedInsight = await getLatestInsightRow(userId);

      if (cachedInsight) {
        const createdAt = new Date(cachedInsight.created_at);
        const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000);

        if (createdAt > sixHoursAgo) {
          return res.status(200).json(formatCachedInsight(cachedInsight));
        }
      }
    }

    // No fresh cache (or an explicit refresh was requested) — only one
    // concurrent request for this user may actually call Gemini.
    const requestStartedAt = new Date();
    const lock = await tryAcquireDashboardLock(userId);

    if (lock.status === 'busy') {
      // Someone else is already generating — wait for their result instead
      // of calling Gemini ourselves.
      const waited = await waitForFreshInsight(userId, requestStartedAt);
      if (waited) return res.status(200).json(waited);

      // Timed out waiting. Fall back to whatever exists rather than
      // generating a second time.
      const fallback = await getLatestInsightRow(userId);
      if (fallback) return res.status(200).json(formatCachedInsight(fallback));
      return res.status(200).json({ error: 'Insight is still generating. Please try again in a moment.' });
    }

    try {
      // Fetch social accounts for user
      const { data: accounts, error: accountsError } = await supabaseAdmin
        .from('social_accounts')
        .select('id, platform, username')
        .eq('user_id', userId);

      if (accountsError) {
        console.error('[aiController] getDashboardInsight — accounts fetch error:', accountsError.message);
        return res.status(500).json({ error: 'Failed to fetch account data' });
      }

      if (!accounts || accounts.length === 0) {
        return res.status(200).json({ error: 'No analytics data yet. Please sync your accounts first.' });
      }

      // Fetch latest account_insights for each account
      const accountInsightsArray = [];
      for (const account of accounts) {
        const { data: insight } = await supabaseAdmin
          .from('account_insights')
          .select('followers, likes, comments, impressions, reach, posts_count, fetched_at')
          .eq('social_account_id', account.id)
          .order('fetched_at', { ascending: false })
          .limit(1)
          .single();

        if (insight) {
          accountInsightsArray.push({
            platform: account.platform,
            username: account.username,
            followers: insight.followers,
            likes: insight.likes,
            comments: insight.comments,
            impressions: insight.impressions,
            reach: insight.reach,
            posts_count: insight.posts_count,
          });
        }
      }

      if (accountInsightsArray.length === 0) {
        return res.status(200).json({ error: 'No analytics data yet. Please sync your accounts first.' });
      }

      // Generate insight from Gemini — the only call site in this handler,
      // reachable only by the request holding the lock (or, if Redis itself
      // is unavailable, the sole request that got this far).
      const result = await svcDashboardInsight(accountInsightsArray);

      // Store in ai_insights
      const suggestionText = `${result.insight} ${result.recommendation}`;
      const hashtagsText = result.hashtags.join(' ');

      await supabaseAdmin.from('ai_insights').insert({
        user_id: userId,
        suggestion: suggestionText,
        hashtags: hashtagsText,
        insight_type: 'performance',
        tokens_used: result.tokensUsed,
      });

      // Log usage — exactly once per actual generation
      await logUsage(userId, result.tokensUsed, 'dashboard_insight');

      return res.status(200).json({
        insight: result.insight,
        recommendation: result.recommendation,
        hashtags: result.hashtags,
        best_platform: result.best_platform,
        cached: false,
      });
    } finally {
      await releaseDashboardLock(lock);
    }
  } catch (error) {
    console.error('[aiController] getDashboardInsight error:', error);
    return res.status(500).json({ error: error.message || 'Failed to generate dashboard insight' });
  }
};
