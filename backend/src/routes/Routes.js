import express from 'express';
import authRoutes from './authRoutes.js';
import postRoutes from './postRoutes.js';
import aiRoutes from './aiRoutes.js';
import analyticsRoutes from './analyticsRoutes.js';
import socialRoutes from './socialRoutes.js';

const router = express.Router();

// Mounted by server.js at "/api", so every path below is prefixed with /api.

// /api/auth/meta, /api/auth/meta/callback — Meta OAuth handshake.
// NOTE: /api/auth/meta/callback must match META_REDIRECT_URI in .env
router.use('/auth', authRoutes);

// /api/social/facebook/pages, /api/social/accounts/:id — connected account management
router.use('/social', socialRoutes);

// /api/posts, /api/posts/:id, /api/posts/publish-now
router.use('/posts', postRoutes);

// /api/ai/generate-caption, /rewrite, /adapt, /analyze, /optimize, /dashboard-insight, /models
router.use('/ai', aiRoutes);

// /api/analytics/insights, /api/analytics/refresh/:accountId
router.use('/analytics', analyticsRoutes);

export default router;
