import { InstagramService } from '../services/instagramService.js';
import supabaseAdmin from '../config/supabaseAdmin.js';

// Instagram API with Instagram Login (Business Login) scopes — Milestone 1.
const INSTAGRAM_SCOPES = [
  'instagram_business_basic',
  'instagram_business_content_publish',
];

// Frontend base URL for post-OAuth redirects (matches the Facebook flow).
const FRONTEND_URL = 'http://localhost:5173';

/**
 * GET /api/auth/instagram
 *
 * Milestone 1 — initiation only.
 * Redirects a logged-in user to the official Instagram Business Login
 * authorization dialog. The callback and token exchange are intentionally
 * NOT implemented yet.
 *
 * Env is read from the already-loaded process.env at request time — dotenv is
 * initialized once by server.js at boot, so this controller does not (and must
 * not) re-initialize dotenv or read env at module load, which would run before
 * server.js's dotenv.config() and see undefined values.
 *
 * State: we reuse the same mechanism as the Facebook flow — a JSON-encoded
 * { user_id, platform } string — so a future callback can recover which
 * logged-in user initiated the connection.
 */
export const initiateInstagramOAuth = (req, res) => {
  const { user_id } = req.query;

  if (!user_id) {
    return res.status(400).send('Missing user_id parameter');
  }

  const INSTAGRAM_APP_ID = process.env.INSTAGRAM_APP_ID;
  const INSTAGRAM_REDIRECT_URI = process.env.INSTAGRAM_REDIRECT_URI;

  if (!INSTAGRAM_APP_ID || !INSTAGRAM_REDIRECT_URI) {
    console.error('[instagramAuth] Missing INSTAGRAM_APP_ID or INSTAGRAM_REDIRECT_URI in env');
    return res.status(500).send('Instagram login is not configured');
  }

  const state = JSON.stringify({ user_id, platform: 'instagram' });
  const scopes = INSTAGRAM_SCOPES.join(',');

  const authUrl =
    'https://www.instagram.com/oauth/authorize' +
    `?client_id=${INSTAGRAM_APP_ID}` +
    `&redirect_uri=${encodeURIComponent(INSTAGRAM_REDIRECT_URI)}` +
    '&response_type=code' +
    `&scope=${encodeURIComponent(scopes)}` +
    `&state=${encodeURIComponent(state)}`;

  res.redirect(authUrl);
};

/**
 * GET /api/auth/instagram/callback
 *
 * Milestone 2 — Instagram Business Login callback.
 * Exchanges the authorization code for tokens, fetches the profile, and upserts
 * the account into the existing social_accounts table with platform='instagram'.
 * Independent of the Facebook flow; touches no publishing/analytics logic.
 */
export const handleInstagramCallback = async (req, res) => {
  const { code, state, error, error_description } = req.query;

  // 1. User denied access (Instagram returns error params on the callback)
  if (error) {
    console.error('Instagram OAuth Error:', error, error_description);
    return res.redirect(`${FRONTEND_URL}/accounts?error=${error}`);
  }

  if (!code || !state) {
    console.error('[instagramAuth] Missing code or state parameter');
    return res.status(400).send('Missing code or state parameter');
  }

  try {
    // 2. Recover the user_id from the state we set during initiation
    const { user_id } = JSON.parse(state);
    if (!user_id) {
      console.error('[instagramAuth] Missing user_id in state');
      return res.status(400).send('Missing user_id in state');
    }

    // 3. Exchange the code for a short-lived token
    const shortLived = await InstagramService.exchangeCodeForToken(code);
    const shortLivedToken = shortLived.access_token;

    // 4. Upgrade to a long-lived token (60 days)
    const tokenData = await InstagramService.getLongLivedToken(shortLivedToken);
    const longLivedToken = tokenData.access_token;

    const expiryDate = tokenData.expires_in
      ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
      : new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString();

    // 5. Fetch the Instagram profile
    const profile = await InstagramService.getProfile(longLivedToken);

    // 6. Upsert into the existing social_accounts table.
    //    page_access_token is null — Instagram Login accounts use the IG User
    //    token directly (there is no Facebook Page token). Publishing/analytics
    //    are intentionally unchanged in this milestone.
    const igAccount = {
      user_id,
      platform: 'instagram',
      account_id: String(profile.user_id),
      username: profile.username,
      profile_picture: profile.profile_picture_url || null,
      access_token: longLivedToken,
      page_access_token: null,
      token_expiry: expiryDate,
    };

    const { error: upsertError } = await supabaseAdmin
      .from('social_accounts')
      .upsert(igAccount, { onConflict: 'account_id' })
      .select()
      .single();

    if (upsertError) {
      console.error('Supabase: Instagram Save Error', upsertError.message, upsertError.details, upsertError.hint);
      return res.redirect(`${FRONTEND_URL}/accounts?error=server_error`);
    }

    // 7. Success — redirect back to the frontend
    return res.redirect(`${FRONTEND_URL}/accounts?connected=true&platform=instagram`);

  } catch (err) {
    console.error('Instagram Callback Error Caught:', err.message);
    if (err.response) {
      console.error('API Response Error Data:', JSON.stringify(err.response.data, null, 2));
    }
    return res.redirect(`${FRONTEND_URL}/accounts?error=server_error`);
  }
};
