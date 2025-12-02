const express = require('express');
const { buildAuthorizeUrl, exchangeCodeForToken, airtableClient } = require('../config/airtable');
const User = require('../models/User');
const { issueAuthToken } = require('../middleware/auth');

const router = express.Router();

router.get('/airtable', (req, res) => {
  const state = Math.random().toString(36).slice(2);
  // In a real app you would persist state in session or db; for this assignment we just pass it through.
  const url = buildAuthorizeUrl(state);
  res.redirect(url);
});

router.get('/airtable/callback', async (req, res) => {
  const { code, error } = req.query;
  if (error) {
    console.error('Airtable OAuth error', error);
    return res.status(400).send('OAuth error');
  }
  if (!code) {
    return res.status(400).send('Missing code');
  }

  try {
    const tokenData = await exchangeCodeForToken(code);
    const { access_token, refresh_token, expires_in } = tokenData;

    const client = airtableClient(access_token);
    const whoamiRes = await client.get('/meta/whoami');
    const profile = whoamiRes.data;

    const airtableUserId = profile.id || profile.user?.id;

    let user = await User.findOne({ airtableUserId });
    if (!user) {
      user = new User({
        airtableUserId,
        email: profile.email || profile.user?.email,
        name: profile.name || profile.user?.name,
      });
    }

    user.accessToken = access_token;
    user.refreshToken = refresh_token;
    user.tokenExpiresAt = expires_in ? new Date(Date.now() + expires_in * 1000) : null;
    user.lastLoginAt = new Date();
    await user.save();

    const jwtToken = issueAuthToken(user);

    res.cookie('auth_token', jwtToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    const redirect = process.env.FRONTEND_URL || 'http://localhost:5173';
    res.redirect(redirect);
  } catch (e) {
    console.error('OAuth callback error', e.response?.data || e);
    res.status(500).send('OAuth callback failed');
  }
});

router.get('/me', async (req, res) => {
  // simple profile check using auth middleware upstream (optional)
  res.json({ ok: true });
});

module.exports = router;


