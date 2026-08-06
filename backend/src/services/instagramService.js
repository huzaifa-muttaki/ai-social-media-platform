import axios from 'axios';

// Instagram API with Instagram Login (Business Login).
const IG_OAUTH_BASE = 'https://api.instagram.com';
const IG_GRAPH_BASE = 'https://graph.instagram.com';

// Env is read at call time (during a request), by which point server.js has
// already run dotenv.config() at boot — so we never re-initialize dotenv here.
export const InstagramService = {
  /**
   * Step 1: Exchange the authorization code for a short-lived Instagram User token.
   * Returns { access_token, user_id, permissions }.
   */
  async exchangeCodeForToken(code) {
    try {
      const params = new URLSearchParams();
      params.append('client_id', process.env.INSTAGRAM_APP_ID);
      params.append('client_secret', process.env.INSTAGRAM_APP_SECRET);
      params.append('grant_type', 'authorization_code');
      params.append('redirect_uri', process.env.INSTAGRAM_REDIRECT_URI);
      params.append('code', code);

      const response = await axios.post(`${IG_OAUTH_BASE}/oauth/access_token`, params, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      return response.data;
    } catch (error) {
      console.error('Instagram: Error exchanging code for token', error.response?.data || error.message);
      throw new Error('Failed to exchange Instagram OAuth code');
    }
  },

  /**
   * Step 2: Exchange the short-lived token for a long-lived one (60 days).
   * Returns { access_token, token_type, expires_in }.
   */
  async getLongLivedToken(shortLivedToken) {
    try {
      const response = await axios.get(`${IG_GRAPH_BASE}/access_token`, {
        params: {
          grant_type: 'ig_exchange_token',
          client_secret: process.env.INSTAGRAM_APP_SECRET,
          access_token: shortLivedToken,
        },
      });
      return response.data;
    } catch (error) {
      console.error('Instagram: Error getting long-lived token', error.response?.data || error.message);
      throw new Error('Failed to upgrade to long-lived Instagram token');
    }
  },

  /**
   * Step 3: Fetch the Instagram user's profile.
   * Returns { user_id, username, account_type, profile_picture_url }.
   */
  async getProfile(accessToken) {
    try {
      const response = await axios.get(`${IG_GRAPH_BASE}/me`, {
        params: {
          fields: 'user_id,username,account_type,profile_picture_url',
          access_token: accessToken,
        },
      });
      return response.data;
    } catch (error) {
      console.error('Instagram: Error fetching profile', error.response?.data || error.message);
      throw new Error('Failed to fetch Instagram profile');
    }
  },
};
