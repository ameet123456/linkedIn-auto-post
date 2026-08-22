const linkedinService = require('../services/linkedin.service');
const userService = require('../services/user.service');
const authService = require('../services/auth.service');
const logger = require('../utils/logger');

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

/**
 * GET /api/linkedin/connect
 * Requires an authenticated app user. Returns the LinkedIn authorization
 * URL the frontend should redirect the browser to.
 */
async function connect(req, res) {
  if (!process.env.LINKEDIN_CLIENT_ID || !process.env.LINKEDIN_CLIENT_SECRET) {
    return res.status(500).json({
      success: false,
      message: 'LinkedIn OAuth is not configured on the server yet. Set LINKEDIN_CLIENT_ID / LINKEDIN_CLIENT_SECRET in server/.env',
    });
  }

  try {
    const state = await linkedinService.createOAuthState(req.user.id);
    const url = linkedinService.buildAuthorizationUrl(state);
    return res.json({ success: true, url });
  } catch (err) {
    logger.error('LinkedIn connect error:', err);
    return res.status(500).json({ success: false, message: 'Could not start LinkedIn connection. Please try again.' });
  }
}

/**
 * GET /api/linkedin/callback
 * LinkedIn redirects here with ?code & ?state. This route is hit directly
 * by the browser (not by our frontend's fetch/axios), so on completion we
 * redirect back into the React app rather than returning JSON.
 */
async function callback(req, res) {
  const { code, error, error_description, state } = req.query;

  if (error) {
    return res.redirect(`${CLIENT_URL}/dashboard?linkedin_error=${encodeURIComponent(error_description || error)}`);
  }

  if (!code || !state) {
    return res.redirect(`${CLIENT_URL}/dashboard?linkedin_error=${encodeURIComponent('Missing authorization code or state.')}`);
  }

  const stateRow = await linkedinService.consumeOAuthState(state);
  if (!stateRow) {
    return res.redirect(`${CLIENT_URL}/dashboard?linkedin_error=${encodeURIComponent('Invalid or expired authorization state. Please try connecting again.')}`);
  }

  try {
    const tokenData = await linkedinService.exchangeCodeForToken(code);
    const profile = await linkedinService.fetchLinkedInProfile(tokenData.access_token);

    await userService.saveLinkedInConnection(stateRow.user_id, profile, tokenData);

    return res.redirect(`${CLIENT_URL}/dashboard?linkedin_success=1`);
  } catch (err) {
    logger.error('LinkedIn callback error:', err.response?.data || err.message);
    return res.redirect(`${CLIENT_URL}/dashboard?linkedin_error=${encodeURIComponent('Failed to connect your LinkedIn account. Please try again.')}`);
  }
}

/**
 * POST /api/linkedin/disconnect
 */
async function disconnect(req, res) {
  try {
    const user = await userService.disconnectLinkedIn(req.user.id);
    return res.json({
      success: true,
      message: 'LinkedIn account disconnected.',
      user: authService.toPublicUser(user),
    });
  } catch (err) {
    logger.error('LinkedIn disconnect error:', err);
    return res.status(500).json({ success: false, message: 'Could not disconnect your LinkedIn account.' });
  }
}

module.exports = { connect, callback, disconnect };
