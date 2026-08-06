import express from 'express';
import { initiateMetaOAuth, handleMetaCallback } from '../controllers/metaAuthController.js';
import { initiateInstagramOAuth, handleInstagramCallback } from '../controllers/instagramAuthController.js';

const router = express.Router();

router.get('/meta', initiateMetaOAuth);
router.get('/meta/callback', handleMetaCallback);

// Instagram Business Login — Milestone 1: authorization redirect.
router.get('/instagram', initiateInstagramOAuth);
// Instagram Business Login — Milestone 2: OAuth callback.
router.get('/instagram/callback', handleInstagramCallback);

export default router;
